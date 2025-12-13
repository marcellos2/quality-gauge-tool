-- Remover políticas antigas de INSERT (que estão como RESTRICTIVE)
DROP POLICY IF EXISTS "Anyone can submit survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Anyone can submit survey items" ON public.survey_items;

-- Criar políticas de INSERT como PERMISSIVE (permitindo que qualquer um envie pesquisas)
CREATE POLICY "Anyone can submit survey responses" 
ON public.survey_responses 
FOR INSERT 
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Anyone can submit survey items" 
ON public.survey_items 
FOR INSERT 
TO anon, authenticated
WITH CHECK (true);