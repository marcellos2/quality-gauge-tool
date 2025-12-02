-- Remove políticas INSERT duplicadas de survey_responses
DROP POLICY IF EXISTS "Anyone can submit surveys" ON public.survey_responses;

-- Remove políticas INSERT duplicadas de survey_items  
DROP POLICY IF EXISTS "Anyone can insert survey items" ON public.survey_items;

-- Verifica que as políticas corretas permanecem ativas:
-- ✓ "Anyone can submit survey responses" (anon, authenticated) em survey_responses
-- ✓ "Anyone can submit survey items" (anon, authenticated) em survey_items
-- ✓ Quality team e admin podem fazer SELECT e UPDATE em ambas as tabelas