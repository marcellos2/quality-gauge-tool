-- Remove the old constraint that limits rating to 0-5
ALTER TABLE public.survey_items DROP CONSTRAINT survey_items_rating_check;

-- Add new constraint allowing ratings from 0 to 10
ALTER TABLE public.survey_items ADD CONSTRAINT survey_items_rating_check CHECK (rating >= 0 AND rating <= 10);