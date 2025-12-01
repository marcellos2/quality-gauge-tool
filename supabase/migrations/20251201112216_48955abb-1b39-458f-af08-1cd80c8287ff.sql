-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'quality_team', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Update profiles RLS policies
DROP POLICY IF EXISTS "Quality team can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Quality team can view all profiles" 
ON public.profiles FOR SELECT 
USING (public.has_role(auth.uid(), 'quality_team') OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own profile" 
ON public.profiles FOR SELECT 
USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" 
ON public.profiles FOR UPDATE 
USING (auth.uid() = id);

-- Update survey_responses RLS policies
DROP POLICY IF EXISTS "Allow authenticated users to view survey_responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow public insert on survey_responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Anyone can submit surveys" ON public.survey_responses;
DROP POLICY IF EXISTS "Quality team can update responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Quality team can view all responses" ON public.survey_responses;

CREATE POLICY "Quality team can view all responses" 
ON public.survey_responses FOR SELECT 
USING (public.has_role(auth.uid(), 'quality_team') OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can submit surveys" 
ON public.survey_responses FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Quality team can update responses" 
ON public.survey_responses FOR UPDATE 
USING (public.has_role(auth.uid(), 'quality_team') OR public.has_role(auth.uid(), 'admin'));

-- Update survey_items RLS policies
DROP POLICY IF EXISTS "Allow authenticated users to update survey_items" ON public.survey_items;
DROP POLICY IF EXISTS "Allow authenticated users to view survey_items" ON public.survey_items;
DROP POLICY IF EXISTS "Allow public insert on survey_items" ON public.survey_items;
DROP POLICY IF EXISTS "Anyone can insert survey items" ON public.survey_items;
DROP POLICY IF EXISTS "Quality team can update items" ON public.survey_items;
DROP POLICY IF EXISTS "Quality team can view all items" ON public.survey_items;

CREATE POLICY "Quality team can view all items" 
ON public.survey_items FOR SELECT 
USING (public.has_role(auth.uid(), 'quality_team') OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can insert survey items" 
ON public.survey_items FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Quality team can update items" 
ON public.survey_items FOR UPDATE 
USING (public.has_role(auth.uid(), 'quality_team') OR public.has_role(auth.uid(), 'admin'));

-- Add RLS policies for user_roles table
CREATE POLICY "Users can view their own roles" 
ON public.user_roles FOR SELECT 
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can manage roles" 
ON public.user_roles FOR ALL 
USING (public.has_role(auth.uid(), 'admin'));