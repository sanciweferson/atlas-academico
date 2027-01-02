-- ATLAS ACADEMICO V3.1 — PACOTE 21O.4A — EXCLUSIVO DO LABORATORIO
-- PROJETO AUTORIZADO: atlas-academico-testes (nxqmoafbxkifzwckqxxy).
-- NAO EXECUTAR EM PRODUCAO. Revisar antes de executar no SQL Editor.
-- Invalida SOMENTE o desafio especifico apos falha de envio; nao suspende,
-- nao exclui usuarios, nao muda status da solicitacao e nao reembolsa cota.
-- Um timeout do provedor pode significar entrega incerta: invalidar significa
-- que um codigo eventualmente entregue nao sera mais aceito.
-- PRE-REQUISITOS: 21F + 21I + 21O.1 aplicados no laboratorio.

BEGIN;

CREATE FUNCTION public.atlas_invalidate_delete_challenge_on_send_failure(
  p_user_id uuid,
  p_request_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $atlas$
DECLARE
  v_invalidated uuid;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_user_id IS NULL OR p_request_id IS NULL THEN
    RETURN false;
  END IF;

  -- A condicao por user_id + request_id impede invalidar codigos novos.
  -- O bloqueio implicito do UPDATE impede corrida com consumo simultaneo.
  UPDATE public.atlas_account_confirmation_challenges AS c
  SET invalidated_at = v_now,
      active_attempt_id = NULL
  WHERE c.user_id = p_user_id
    AND c.request_id = p_request_id
    AND c.purpose = 'delete_account'
    AND c.invalidated_at IS NULL
    AND c.consumed_at IS NULL
  RETURNING c.request_id INTO v_invalidated;

  RETURN v_invalidated IS NOT NULL;
END;
$atlas$;

-- Funcoes novas recebem EXECUTE para PUBLIC por padrao: revogar.
REVOKE ALL ON FUNCTION public.atlas_invalidate_delete_challenge_on_send_failure(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_invalidate_delete_challenge_on_send_failure(uuid, uuid)
  TO service_role;

COMMIT;

-- AUDITORIA SOMENTE LEITURA APOS APLICACAO (LABORATORIO):
-- SELECT p.proname, p.prosecdef,
--   has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
--   has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_exec,
--   has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_exec
-- FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
-- WHERE n.nspname = 'public'
--   AND p.proname = 'atlas_invalidate_delete_challenge_on_send_failure';
