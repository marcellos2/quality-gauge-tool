-- Corrigir a precisão da coluna overall_score para suportar valores até 10.00
ALTER TABLE public.survey_responses 
ALTER COLUMN overall_score TYPE DECIMAL(4,2);

-- Recriar a função do trigger para ser mais robusta
CREATE OR REPLACE FUNCTION public.update_survey_response_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  critical_count INTEGER;
  avg_score DECIMAL(4,2);
BEGIN
  -- Count critical issues
  SELECT COUNT(*) INTO critical_count
  FROM public.survey_items
  WHERE survey_response_id = NEW.survey_response_id AND is_critical = true;
  
  -- Calculate average score with proper precision
  SELECT ROUND(AVG(rating)::numeric, 2) INTO avg_score
  FROM public.survey_items
  WHERE survey_response_id = NEW.survey_response_id;
  
  -- Update survey response
  UPDATE public.survey_responses
  SET 
    has_critical_issues = critical_count > 0,
    overall_score = COALESCE(avg_score, 0)
  WHERE id = NEW.survey_response_id;
  
  RETURN NEW;
END;
$function$;