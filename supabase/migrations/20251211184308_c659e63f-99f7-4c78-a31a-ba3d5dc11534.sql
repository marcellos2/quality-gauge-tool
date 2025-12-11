-- Corrigir precisão do campo overall_score para permitir valores até 10
ALTER TABLE public.survey_responses 
ALTER COLUMN overall_score TYPE numeric(4,2);

-- Também corrigir o rating em survey_items para ter precisão adequada
ALTER TABLE public.survey_items 
ALTER COLUMN rating TYPE numeric(4,2);