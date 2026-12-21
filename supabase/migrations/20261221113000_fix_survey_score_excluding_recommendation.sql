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
  SELECT COUNT(*) INTO critical_count
  FROM public.survey_items
  WHERE survey_response_id = NEW.survey_response_id
    AND is_critical = true
    AND question_text NOT ILIKE '%satisfação geral%'
    AND question_text NOT ILIKE '%recomendaria%';

  SELECT ROUND(AVG(
    CASE rating
      WHEN 1 THEN 0
      WHEN 2 THEN 2.5
      WHEN 3 THEN 6
      WHEN 4 THEN 8
      WHEN 5 THEN 10
      ELSE rating
    END
  )::numeric, 2) INTO avg_score
  FROM public.survey_items
  WHERE survey_response_id = NEW.survey_response_id
    AND question_text NOT ILIKE '%satisfação geral%'
    AND question_text NOT ILIKE '%recomendaria%';

  UPDATE public.survey_responses
  SET
    has_critical_issues = critical_count > 0,
    overall_score = COALESCE(avg_score, 0)
  WHERE id = NEW.survey_response_id;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_survey_item_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.question_text ILIKE '%satisfação geral%'
     OR NEW.question_text ILIKE '%recomendaria%' THEN
    NEW.is_comment_required := false;
    NEW.is_critical := false;
    NEW.resolution_deadline := NULL;
  ELSE
    NEW.is_comment_required := NEW.rating <= 6;
    NEW.is_critical := NEW.rating IN (2, 2.5);

    IF NEW.is_critical OR NEW.rating = 6 THEN
      NEW.resolution_deadline := NOW() + INTERVAL '15 days';
    ELSE
      NEW.resolution_deadline := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

UPDATE public.survey_items
SET
  is_critical = CASE
    WHEN question_text ILIKE '%satisfação geral%'
      OR question_text ILIKE '%recomendaria%' THEN false
    WHEN rating IN (2, 2.5) THEN true
    ELSE false
  END,
  is_comment_required = CASE
    WHEN question_text ILIKE '%satisfação geral%'
      OR question_text ILIKE '%recomendaria%' THEN false
    ELSE rating <= 6
  END,
  resolution_deadline = CASE
    WHEN question_text ILIKE '%satisfação geral%'
      OR question_text ILIKE '%recomendaria%' THEN NULL
    ELSE resolution_deadline
  END
WHERE
  is_critical IS DISTINCT FROM CASE
    WHEN question_text ILIKE '%satisfação geral%'
      OR question_text ILIKE '%recomendaria%' THEN false
    WHEN rating IN (2, 2.5) THEN true
    ELSE false
  END
  OR is_comment_required IS DISTINCT FROM CASE
    WHEN question_text ILIKE '%satisfação geral%'
      OR question_text ILIKE '%recomendaria%' THEN false
    ELSE rating <= 6
  END
  OR (
    (question_text ILIKE '%satisfação geral%' OR question_text ILIKE '%recomendaria%')
    AND resolution_deadline IS NOT NULL
  );

UPDATE public.survey_responses AS response
SET
  has_critical_issues = EXISTS (
    SELECT 1
    FROM public.survey_items AS item
    WHERE item.survey_response_id = response.id
      AND item.is_critical
      AND item.question_text NOT ILIKE '%satisfação geral%'
      AND item.question_text NOT ILIKE '%recomendaria%'
  ),
  overall_score = COALESCE((
    SELECT ROUND(AVG(
    CASE item.rating
      WHEN 1 THEN 0
      WHEN 2 THEN 2.5
      WHEN 3 THEN 6
      WHEN 4 THEN 8
      WHEN 5 THEN 10
      ELSE item.rating
    END
  )::numeric, 2)
  FROM public.survey_items AS item
  WHERE item.survey_response_id = response.id
    AND item.question_text NOT ILIKE '%satisfação geral%'
    AND item.question_text NOT ILIKE '%recomendaria%'
  ), 0);
