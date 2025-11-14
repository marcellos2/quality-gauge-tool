-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create profiles table for quality team
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Quality team can view all profiles"
  ON public.profiles FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Create survey responses table
CREATE TABLE public.survey_responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  company TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'resolved')),
  overall_score DECIMAL(3,2),
  has_critical_issues BOOLEAN DEFAULT false
);

-- Enable RLS
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;

-- Survey responses policies
CREATE POLICY "Quality team can view all responses"
  ON public.survey_responses FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Quality team can update responses"
  ON public.survey_responses FOR UPDATE
  USING (auth.uid() IS NOT NULL);

-- Allow anonymous inserts for public survey submissions
CREATE POLICY "Anyone can submit surveys"
  ON public.survey_responses FOR INSERT
  WITH CHECK (true);

-- Create survey items table (individual questions/ratings)
CREATE TABLE public.survey_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  survey_response_id UUID NOT NULL REFERENCES public.survey_responses(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 0 AND rating <= 5),
  comment TEXT,
  is_critical BOOLEAN DEFAULT false,
  is_comment_required BOOLEAN DEFAULT false,
  resolution_deadline TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolution_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.survey_items ENABLE ROW LEVEL SECURITY;

-- Survey items policies
CREATE POLICY "Quality team can view all items"
  ON public.survey_items FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Quality team can update items"
  ON public.survey_items FOR UPDATE
  USING (auth.uid() IS NOT NULL);

-- Allow anonymous inserts for survey items
CREATE POLICY "Anyone can insert survey items"
  ON public.survey_items FOR INSERT
  WITH CHECK (true);

-- Create function to automatically set critical status and deadlines
CREATE OR REPLACE FUNCTION public.set_survey_item_metadata()
RETURNS TRIGGER AS $$
BEGIN
  -- Set if comment is required (less than half of max score which is 5)
  NEW.is_comment_required := NEW.rating < 3;
  
  -- Set critical status (0-3 is critical)
  NEW.is_critical := NEW.rating <= 3;
  
  -- Set resolution deadline based on criticality
  IF NEW.is_critical THEN
    NEW.resolution_deadline := NOW() + INTERVAL '3 days';
  ELSE
    NEW.resolution_deadline := NOW() + INTERVAL '15 days';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for survey items
CREATE TRIGGER set_survey_metadata_trigger
  BEFORE INSERT ON public.survey_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_survey_item_metadata();

-- Create function to update survey response metadata
CREATE OR REPLACE FUNCTION public.update_survey_response_metadata()
RETURNS TRIGGER AS $$
DECLARE
  critical_count INTEGER;
  avg_score DECIMAL(3,2);
BEGIN
  -- Count critical issues
  SELECT COUNT(*) INTO critical_count
  FROM public.survey_items
  WHERE survey_response_id = NEW.survey_response_id AND is_critical = true;
  
  -- Calculate average score
  SELECT AVG(rating) INTO avg_score
  FROM public.survey_items
  WHERE survey_response_id = NEW.survey_response_id;
  
  -- Update survey response
  UPDATE public.survey_responses
  SET 
    has_critical_issues = critical_count > 0,
    overall_score = avg_score
  WHERE id = NEW.survey_response_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger to update survey response
CREATE TRIGGER update_survey_metadata_trigger
  AFTER INSERT ON public.survey_items
  FOR EACH ROW
  EXECUTE FUNCTION public.update_survey_response_metadata();

-- Create function to handle new user signups
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for new users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();