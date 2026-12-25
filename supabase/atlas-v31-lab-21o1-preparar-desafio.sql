-- ATLAS ACADEMICO V3.1 — 21O.1 — APENAS LABORATORIO
-- NAO EXECUTAR NO SUPABASE DE PRODUCAO.
-- PRE-REQUISITOS: 21F, 21I e 21M aplicados em atlas-academico-testes.
-- Nao envia email, nao suspende nem exclui contas.
-- A API FUTURA deve autenticar via auth.getUser(), validar origem, e fixar o LAB.
-- user_id NUNCA pode vir do corpo do navegador.

BEGIN;

-- Funcao restrita ao service_role. Todas as escritas e reserva da cota ocorrem
-- na mesma transacao da chamada RPC. Uma falha SQL reverte tudo.
CREATE FUNCTION public.atlas_prepare_delete_challenge(
  p_user_id uuid,
  p_request_id uuid,
  p_nonce text,
  p_digest text,
  p_expires_at timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $atlas$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_status text;
  v_allowed boolean;
  v_expires_at timestamptz;
BEGIN
  IF p_user_id IS NULL OR p_request_id IS NULL OR
     p_nonce IS NULL OR p_nonce !~ '^[a-f0-9]{48}$' OR
     p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR
     p_expires_at IS NULL THEN
    RETURN 'invalid';
  END IF;

  -- Limita a validade ao menor prazo (HMAC do backend e prazo do banco).
  -- Margem de 5 segundos evita CHECK de expiração por deriva de relógio.
  v_expires_at := LEAST(p_expires_at, v_now + interval '9 minutes 55 seconds');
  IF v_expires_at <= v_now + interval '1 minute' THEN
    RETURN 'invalid';
  END IF;

  -- Serializa tentativas por usuario, inclusive se ainda nao houver linha.
  -- Colisoes de hash apenas serializam usuarios distintos, nao liberam acesso.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 2101)
  );

  SELECT r.status INTO v_status
  FROM public.atlas_account_deletion_requests AS r
  WHERE r.user_id = p_user_id
  FOR UPDATE;

  IF v_status IN ('suspended', 'processing', 'failed') THEN
    RETURN 'unavailable';
  END IF;

  -- Funcao 21M com UPSERT atomico, maximo 3 por janela fixa de 1h.
  SELECT public.atlas_reserve_delete_request_quota(p_user_id)
    INTO v_allowed;
  IF v_allowed IS DISTINCT FROM true THEN
    RETURN 'rate_limited';
  END IF;

  -- Invalida desafios antigos ANTES de publicar o novo. Nunca reutiliza UUID.
  UPDATE public.atlas_account_confirmation_challenges AS c
  SET invalidated_at = v_now, active_attempt_id = NULL
  WHERE c.user_id = p_user_id
    AND c.consumed_at IS NULL
    AND c.invalidated_at IS NULL;

  INSERT INTO public.atlas_account_deletion_requests AS r
    (user_id, status, requested_at, scheduled_for, updated_at)
  VALUES (p_user_id, 'pending_confirmation', v_now, NULL, v_now)
  ON CONFLICT (user_id) DO UPDATE
  SET status = 'pending_confirmation',
      requested_at = EXCLUDED.requested_at,
      scheduled_for = NULL,
      updated_at = EXCLUDED.updated_at;

  INSERT INTO public.atlas_account_confirmation_challenges
    (request_id, user_id, purpose, nonce, digest,
     created_at, expires_at, attempts)
  VALUES (p_request_id, p_user_id, 'delete_account', p_nonce, p_digest,
          v_now, v_expires_at, 0);

  RETURN 'created';
END;
$atlas$;

REVOKE ALL ON FUNCTION public.atlas_prepare_delete_challenge(
  uuid, uuid, text, text, timestamptz
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_prepare_delete_challenge(
  uuid, uuid, text, text, timestamptz
) TO service_role;

COMMIT;

-- APOS APLICAR APENAS NO LABORATORIO, AUDITAR SOMENTE LEITURA:
-- SELECT p.proname, p.prosecdef,
--   has_function_privilege('anon', p.oid, 'EXECUTE') anon_exec,
--   has_function_privilege('authenticated', p.oid, 'EXECUTE') user_exec,
--   has_function_privilege('service_role', p.oid, 'EXECUTE') service_exec
-- FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
-- WHERE n.nspname='public' AND p.proname='atlas_prepare_delete_challenge';
