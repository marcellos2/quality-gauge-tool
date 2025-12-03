-- Atualizar trigger para: apenas notas 1 e 2 são críticas (não 3)
CREATE OR REPLACE FUNCTION public.set_survey_item_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Comentário obrigatório para notas menores que 3
  NEW.is_comment_required := NEW.rating < 3;
  
  -- Crítico apenas para notas 1 e 2 (rating <= 2)
  NEW.is_critical := NEW.rating <= 2;
  
  -- Prazo de resolução baseado na criticidade
  IF NEW.is_critical THEN
    NEW.resolution_deadline := NOW() + INTERVAL '3 days';
  ELSE
    NEW.resolution_deadline := NOW() + INTERVAL '15 days';
  END IF;
  
  RETURN NEW;
END;
$$;