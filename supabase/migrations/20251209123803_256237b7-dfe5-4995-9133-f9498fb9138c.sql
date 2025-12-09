-- Alterar coluna rating de integer para numeric para suportar valores decimais (2.5)
ALTER TABLE public.survey_items 
ALTER COLUMN rating TYPE numeric(4,2) USING rating::numeric(4,2);

-- Atualizar a função de trigger para usar os novos valores
CREATE OR REPLACE FUNCTION public.set_survey_item_metadata()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Comentário obrigatório para notas menores ou iguais a 6 (Regular e Ruim)
  NEW.is_comment_required := NEW.rating <= 6;
  
  -- Crítico apenas para Ruim (rating = 2.5)
  NEW.is_critical := NEW.rating <= 2.5;
  
  -- Prazo de resolução baseado na criticidade
  IF NEW.is_critical THEN
    NEW.resolution_deadline := NOW() + INTERVAL '3 days';
  ELSIF NEW.rating = 6 THEN
    NEW.resolution_deadline := NOW() + INTERVAL '15 days';
  ELSE
    NEW.resolution_deadline := NULL;
  END IF;
  
  RETURN NEW;
END;
$$;