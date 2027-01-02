-- ATLAS V3.1 — PACOTE 21P (RASCUNHO; NAO EXECUTAR AINDA)
-- Escopo: LABORATORIO apenas. NAO aplicar em producao.
-- A funcao abaixo e uma proposta para consumir um desafio valido e marcar
-- suspensao de 30 dias em UMA TRANSACAO do PostgreSQL.
-- AVISO: Ela NAO confere HMAC nem autentica o usuario: isso deve ocorrer
-- ANTES, exclusivamente no backend, apos auth.getUser() e RPC de claim.
-- NAO executar ate termos rotas testadas de recuperacao, bloqueio de acesso,
-- exclusao definitiva, testes de concorrencia e revisao de grants.

BEGIN;

CREATE OR REPLACE FUNCTION public.atlas_confirm_delete_and_suspend(
  p_request_id uuid,
  p_user_id uuid,
  p_attempt_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_now timestamptz;
  v_status text;
  v_consumed uuid;
  v_updated uuid;
BEGIN
  IF p_request_id IS NULL OR p_user_id IS NULL OR p_attempt_id IS NULL THEN
    RETURN false;
  END IF;

  -- A mesma trava por usuario usada por atlas_prepare_delete_challenge.
  -- Evita troca de desafio durante a confirmacao; ordem de bloqueios consistente.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 2101)
  );
  v_now := clock_timestamp();

  SELECT r.status INTO v_status
  FROM public.atlas_account_deletion_requests AS r
  WHERE r.user_id = p_user_id
  FOR UPDATE;

  IF v_status IS DISTINCT FROM 'pending_confirmation' THEN
    RETURN false;
  END IF;

  -- A verificacao HMAC bem-sucedida no backend nao basta por si so.
  -- A tentativa precisa ser a mesma que foi reservada no banco, ativa,
  -- dentro do prazo, nunca consumida ou invalidada.
  UPDATE public.atlas_account_confirmation_challenges AS c
  SET consumed_at = v_now,
      active_attempt_id = NULL
  WHERE c.request_id = p_request_id
    AND c.user_id = p_user_id
    AND c.purpose = 'delete_account'
    AND c.active_attempt_id = p_attempt_id
    AND c.attempts BETWEEN 1 AND 5
    AND c.expires_at > v_now
    AND c.consumed_at IS NULL
    AND c.invalidated_at IS NULL
  RETURNING c.request_id INTO v_consumed;

  IF v_consumed IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.atlas_account_deletion_requests AS r
  SET status = 'suspended',
      scheduled_for = v_now + interval '30 days',
      updated_at = v_now
  WHERE r.user_id = p_user_id
    AND r.status = 'pending_confirmation'
  RETURNING r.user_id INTO v_updated;

  -- Uma falha inesperada deve desfazer o consumo do desafio; nunca
  -- confirmar sem suspender.
  IF v_updated IS NULL THEN
    RAISE EXCEPTION 'Falha na transicao atomica de suspensao';
  END IF;

  RETURN true;
END;
$function$;

-- Postgres pode conceder EXECUTE a PUBLIC por padrao em funcoes novas.
-- A concessao deve ser explicitamente restrita ao backend privilegiado.
REVOKE ALL ON FUNCTION public.atlas_confirm_delete_and_suspend(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_confirm_delete_and_suspend(uuid, uuid, uuid)
  TO service_role;

COMMIT;

-- PENDENCIAS ANTES DE EXECUTAR:
-- [ ] Validar esquema, grants, privilegios do owner e SQL em transacao de teste.
-- [ ] Implementar endpoint de confirmacao com auth.getUser(), Origin e limite de payload.
-- [ ] Adaptar gateway HMAC para chamar esta RPC em vez de consumo isolado.
-- [ ] Selecionar desafio corrente no servidor (nunca confiar em userId do cliente).
-- [ ] Implementar e testar recuperacao segura durante os 30 dias.
-- [ ] Aplicar bloqueios tambem fora de profiles/lesson_notes (incluindo Storage).
-- [ ] Implementar job de exclusao definitiva idempotente, auditavel e seguro.
-- [ ] Testar falhas, duplicacoes, expiracao, concorrencia e isolamento LAB/PROD.
