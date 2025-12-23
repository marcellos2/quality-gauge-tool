-- Atualizar a função para definir 15 dias de prazo para TODOS os itens que precisam de resolução
-- (tanto críticos quanto regulares) - temporário para período de férias

CREATE OR REPLACE FUNCTION public.set_survey_item_metadata()
RETURNS TRIGGER AS $$
BEGIN
  -- Comentário obrigatório para notas menores ou iguais a 6 (Regular e Ruim)
  NEW.is_comment_required := NEW.rating <= 6;
  
  -- Crítico apenas para Ruim (rating = 2.5)
  NEW.is_critical := NEW.rating <= 2.5;
  
  -- Prazo de resolução: 15 dias para TODOS (férias de final de ano)
  -- Anteriormente: crítico = 3 dias, regular = 15 dias
  IF NEW.is_critical THEN
    NEW.resolution_deadline := NOW() + INTERVAL '15 days';
  ELSIF NEW.rating = 6 THEN
    NEW.resolution_deadline := NOW() + INTERVAL '15 days';
  ELSE
    NEW.resolution_deadline := NULL;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;