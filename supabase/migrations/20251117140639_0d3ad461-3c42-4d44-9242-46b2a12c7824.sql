-- Ensure triggers exist for survey metadata
-- Trigger to set survey item metadata before insert
DROP TRIGGER IF EXISTS trg_set_survey_item_metadata ON public.survey_items;
CREATE TRIGGER trg_set_survey_item_metadata
BEFORE INSERT ON public.survey_items
FOR EACH ROW
EXECUTE FUNCTION public.set_survey_item_metadata();

-- Trigger to update survey response metadata after insert or update of items
DROP TRIGGER IF EXISTS trg_update_survey_response_metadata ON public.survey_items;
CREATE TRIGGER trg_update_survey_response_metadata
AFTER INSERT OR UPDATE ON public.survey_items
FOR EACH ROW
EXECUTE FUNCTION public.update_survey_response_metadata();