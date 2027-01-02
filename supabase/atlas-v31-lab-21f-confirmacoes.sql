-- ATLAS ACADEMICO V3.1 — PACOTE 21F — SOMENTE LABORATORIO
-- DESTINO EXCLUSIVO: Supabase projeto atlas-academico-testes.
-- NAO EXECUTAR NA PRODUCAO. Revise o projeto no painel ANTES de colar.
-- Cria apenas estrutura de desafios; nao envia email, nao suspende nem exclui usuarios.
-- SQL transacional: se uma instrucao falhar, a transacao fica abortada.

BEGIN;

-- A tabela nao deve existir no laboratorio. Falhar em caso de duplicidade
-- evita aceitar estruturas antigas ou divergentes silenciosamente.
CREATE TABLE public.atlas_account_confirmation_challenges (
    request_id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    purpose text NOT NULL DEFAULT 'delete_account'
      CONSTRAINT atlas_confirmation_purpose_chk CHECK (purpose = 'delete_account'),
    nonce text NOT NULL
      CONSTRAINT atlas_confirmation_nonce_chk CHECK (nonce ~ '^[a-f0-9]{48}$'),
    digest text NOT NULL
      CONSTRAINT atlas_confirmation_digest_chk CHECK (digest ~ '^[a-f0-9]{64}$'),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    attempts integer NOT NULL DEFAULT 0
      CONSTRAINT atlas_confirmation_attempts_chk CHECK (attempts BETWEEN 0 AND 5),
    consumed_at timestamptz,
    invalidated_at timestamptz,
    last_attempt_at timestamptz,
    CONSTRAINT atlas_confirmation_valid_expiry_chk
      CHECK (expires_at > created_at AND expires_at <= created_at + interval '10 minutes'),
    CONSTRAINT atlas_confirmation_terminal_chk
      CHECK (consumed_at IS NULL OR invalidated_at IS NULL)
);

CREATE INDEX atlas_confirmation_user_created_idx
  ON public.atlas_account_confirmation_challenges(user_id, created_at DESC);
CREATE INDEX atlas_confirmation_expires_idx
  ON public.atlas_account_confirmation_challenges(expires_at);

ALTER TABLE public.atlas_account_confirmation_challenges ENABLE ROW LEVEL SECURITY;
-- Nenhuma policy de acesso anon/authenticated: todas as operacoes devem ser
-- autorizadas e feitas pelo servidor, em transacao, apos implementacao completa.
REVOKE ALL ON TABLE public.atlas_account_confirmation_challenges
  FROM PUBLIC, anon, authenticated;

COMMIT;

-- Conferencia SOMENTE DE LEITURA, depois de executar no laboratorio:
-- SELECT to_regclass('public.atlas_account_confirmation_challenges');
-- SELECT relrowsecurity FROM pg_class
--   WHERE oid = 'public.atlas_account_confirmation_challenges'::regclass;
-- SELECT grantee, privilege_type FROM information_schema.role_table_grants
--   WHERE table_schema='public' AND table_name='atlas_account_confirmation_challenges'
--   AND grantee IN ('PUBLIC','anon','authenticated');
