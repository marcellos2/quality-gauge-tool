-- Enable public INSERT on survey_responses for the public survey form
CREATE POLICY "Allow public insert on survey_responses"
ON public.survey_responses
FOR INSERT
TO anon
WITH CHECK (true);

-- Enable public INSERT on survey_items for the public survey form
CREATE POLICY "Allow public insert on survey_items"
ON public.survey_items
FOR INSERT
TO anon
WITH CHECK (true);

-- Allow authenticated users to view all survey responses
CREATE POLICY "Allow authenticated users to view survey_responses"
ON public.survey_responses
FOR SELECT
TO authenticated
USING (true);

-- Allow authenticated users to view all survey items
CREATE POLICY "Allow authenticated users to view survey_items"
ON public.survey_items
FOR SELECT
TO authenticated
USING (true);

-- Allow authenticated users to update survey items (for resolution notes and dates)
CREATE POLICY "Allow authenticated users to update survey_items"
ON public.survey_items
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);