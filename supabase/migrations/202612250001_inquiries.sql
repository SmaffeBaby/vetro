BEGIN;

CREATE TABLE IF NOT EXISTS public.site_inquiry_templates (
  id text PRIMARY KEY CHECK (id = 'main'),
  templates jsonb CHECK (jsonb_typeof(templates) = 'object'),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.site_inquiry_templates (id) VALUES ('main') ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.site_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  details jsonb NOT NULL CHECK (jsonb_typeof(details) = 'object'),
  office_status text NOT NULL DEFAULT 'pending' CHECK (office_status IN ('pending', 'sent', 'failed', 'disabled')),
  visitor_status text NOT NULL CHECK (visitor_status IN ('pending', 'sent', 'failed', 'disabled', 'skipped'))
);
CREATE INDEX IF NOT EXISTS site_inquiries_recent ON public.site_inquiries (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS site_inquiries_unread ON public.site_inquiries (created_at DESC) WHERE read_at IS NULL;

ALTER TABLE public.site_inquiry_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_inquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_inquiries, public.site_inquiry_templates FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_inquiries TO service_role;
GRANT SELECT, UPDATE ON public.site_inquiry_templates TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
