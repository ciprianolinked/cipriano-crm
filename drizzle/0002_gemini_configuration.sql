-- Gemini settings only. Safe to run on existing environments; no records are changed.
CREATE TABLE IF NOT EXISTS public.ai_configuration (
  id text PRIMARY KEY DEFAULT 'default' NOT NULL,
  gemini_enabled boolean DEFAULT true NOT NULL,
  gemini_key_encrypted text,
  gemini_models jsonb DEFAULT '[]'::jsonb NOT NULL,
  last_test_at timestamptz,
  last_test_model text,
  updated_at timestamptz DEFAULT now() NOT NULL
);
