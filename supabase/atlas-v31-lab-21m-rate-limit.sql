-- ATLAS ACADEMICO V3.1 — PACOTE 21M — SOMENTE LABORATORIO
-- PROJETO EXCLUSIVO: atlas-academico-testes. NUNCA EXECUTAR EM PRODUCAO.
-- Rate limiting persistente POR USUARIO para FUTURA SOLICITACAO de codigo.
-- 3 solicitacoes por janela fixa de 1 hora (contada desde a primeira solicitacao).
-- Nao cria codigos, nao envia e-mails, nao suspende nem exclui contas.
-- A futura API deve autenticar via auth.getUser() antes da chamada, conferir
-- ambiente isolado e complementar com protecao por IP/anti-bot, CSRF e auditoria.
-- Execute apenas apos revisao no SQL Editor do projeto de testes.

BEGIN;

CREATE TABLE public.atlas_account_delete_request_limits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0
    CONSTRAINT atlas_delete_limit_count_chk CHECK (request_count BETWEEN 0 AND 3),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.atlas_account_delete_request_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_account_delete_request_limits
  FROM PUBLIC, anon, authenticated;

-- A chamada apenas reserva uma cota. Nao cria desafios nem altera status.
-- O UPSERT bloqueia atomicamente a linha por usuario e evita que chamadas
-- paralelas excedam o limite. Uma janela com mais de 1 hora e reiniciada.
CREATE FUNCTION public.atlas_reserve_delete_request_quota(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $atlas$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_count integer;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO public.atlas_account_delete_request_limits AS lim
    (user_id, window_started_at, request_count, updated_at)
  VALUES (p_user_id, v_now, 1, v_now)
  ON CONFLICT (user_id) DO UPDATE
  SET request_count = CASE
        WHEN lim.window_started_at <= v_now - interval '1 hour' THEN 1
        ELSE lim.request_count + 1
      END,
      window_started_at = CASE
        WHEN lim.window_started_at <= v_now - interval '1 hour'
          THEN v_now
        ELSE lim.window_started_at
      END,
      updated_at = v_now
  WHERE lim.window_started_at <= v_now - interval '1 hour'
     OR lim.request_count < 3
  RETURNING request_count INTO v_count;

  RETURN v_count IS NOT NULL;
END;
$atlas$;

REVOKE ALL ON FUNCTION public.atlas_reserve_delete_request_quota(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_reserve_delete_request_quota(uuid)
  TO service_role;

COMMIT;

-- Verificacao SOMENTE LEITURA, apos aplicacao NO LABORATORIO:
-- SELECT to_regclass('public.atlas_account_delete_request_limits');
-- SELECT p.proname, p.prosecdef,
--   has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
--   has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_exec,
--   has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_exec
-- FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
-- WHERE n.nspname='public' AND p.proname='atlas_reserve_delete_request_quota';
