-- Remove triggers duplicadas para evitar conflitos
DROP TRIGGER IF EXISTS set_survey_metadata_trigger ON public.survey_items;
DROP TRIGGER IF EXISTS update_survey_metadata_trigger ON public.survey_items;

-- Manter apenas as triggers com prefixo trg_
-- Verificar se as políticas INSERT estão funcionando corretamente
-- Recriar as políticas para garantir que funcionem com usuários anônimos

-- Drop and recreate INSERT policies to ensure they work
DROP POLICY IF EXISTS "Anyone can submit survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Anyone can submit survey items" ON public.survey_items;

-- Criar políticas permissivas para INSERT que funcionem sem autenticação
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