-- Add general feedback field to store free-text feedback per survey submission
ALTER TABLE public.survey_responses
ADD COLUMN IF NOT EXISTS general_feedback text;

-- Ensure survey item metadata is set automatically on insert/update
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_survey_item_metadata'
  ) THEN
    CREATE TRIGGER trg_set_survey_item_metadata
    BEFORE INSERT OR UPDATE ON public.survey_items
    FOR EACH ROW
    EXECUTE FUNCTION public.set_survey_item_metadata();
  END IF;
END
$$;

-- After inserting/updating items, update the parent survey_response metadata (overall score, critical flags)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_update_survey_response_metadata'
  ) THEN
    CREATE TRIGGER trg_update_survey_response_metadata
    AFTER INSERT OR UPDATE ON public.survey_items
    FOR EACH ROW
    EXECUTE FUNCTION public.update_survey_response_metadata();
  END IF;
END
$$;