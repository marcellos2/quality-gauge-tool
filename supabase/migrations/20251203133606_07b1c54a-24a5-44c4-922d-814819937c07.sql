-- Atribuir role de quality_team ao usuário qualidade@tecnoiso.com
INSERT INTO public.user_roles (user_id, role)
VALUES ('e101b56d-3625-449d-9cb7-258a97d06227', 'quality_team'::app_role)
ON CONFLICT (user_id, role) DO NOTHING;