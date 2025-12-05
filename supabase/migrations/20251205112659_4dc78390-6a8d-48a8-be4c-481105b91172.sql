-- Allow quality team and admin to delete survey items
CREATE POLICY "Quality team and admin can delete items" 
ON public.survey_items 
FOR DELETE 
USING (has_role(auth.uid(), 'quality_team'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Allow quality team and admin to delete survey responses
CREATE POLICY "Quality team and admin can delete responses" 
ON public.survey_responses 
FOR DELETE 
USING (has_role(auth.uid(), 'quality_team'::app_role) OR has_role(auth.uid(), 'admin'::app_role));