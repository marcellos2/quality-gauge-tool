-- Fix RLS policies to allow anonymous survey submissions while protecting data access

-- Drop existing restrictive policies for survey_responses
DROP POLICY IF EXISTS "Quality team can view all responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Quality team can update responses" ON public.survey_responses;

-- Drop existing restrictive policies for survey_items
DROP POLICY IF EXISTS "Quality team can view all items" ON public.survey_items;
DROP POLICY IF EXISTS "Quality team can update items" ON public.survey_items;
DROP POLICY IF EXISTS "Allow authenticated users to update survey_items" ON public.survey_items;

-- Create new policies for survey_responses
-- Allow anonymous users to INSERT (submit surveys)
CREATE POLICY "Anyone can submit survey responses"
ON public.survey_responses
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Only quality_team and admin can SELECT (view data)
CREATE POLICY "Quality team and admin can view responses"
ON public.survey_responses
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'quality_team'::public.app_role) OR 
  public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- Only quality_team and admin can UPDATE
CREATE POLICY "Quality team and admin can update responses"
ON public.survey_responses
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'quality_team'::public.app_role) OR 
  public.has_role(auth.uid(), 'admin'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'quality_team'::public.app_role) OR 
  public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- Create new policies for survey_items
-- Allow anonymous users to INSERT (submit survey items)
CREATE POLICY "Anyone can submit survey items"
ON public.survey_items
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Only quality_team and admin can SELECT (view data)
CREATE POLICY "Quality team and admin can view items"
ON public.survey_items
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'quality_team'::public.app_role) OR 
  public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- Only quality_team and admin can UPDATE
CREATE POLICY "Quality team and admin can update items"
ON public.survey_items
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'quality_team'::public.app_role) OR 
  public.has_role(auth.uid(), 'admin'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'quality_team'::public.app_role) OR 
  public.has_role(auth.uid(), 'admin'::public.app_role)
);