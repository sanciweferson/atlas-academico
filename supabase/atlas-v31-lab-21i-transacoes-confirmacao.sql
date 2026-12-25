-- ATLAS ACADEMICO V3.1 — PACOTE 21I — LABORATORIO APENAS
-- Projeto exclusivo: atlas-academico-testes. NUNCA EXECUTAR EM PRODUCAO.
-- PRE-REQUISITO: tabela do Pacote 21F criada, sem alteracoes estruturais.
-- Acrescenta marcador de tentativa e duas funcoes transacionais para uso futuro
-- SOMENTE pelo backend autenticado via service_role. NAO envia email, NAO
-- ativa endpoints, NAO suspende nem exclui usuarios, NAO remove dados.
-- ATENCAO: service_role e segredo de servidor, nunca NEXT_PUBLIC nem navegador.
-- Em cada verificacao, chamar CLAIM antes de verificar HMAC no Node.
-- Se HMAC corresponder, chamar CONSUME com o token retornado pelo CLAIM.
-- Ambos devem validar user_id da sessao Auth no futuro backend.

BEGIN;

ALTER TABLE public.atlas_account_confirmation_challenges
  ADD COLUMN active_attempt_id uuid;

-- Tenta reservar exatamente UMA tentativa, em UPDATE atomico e bloqueado
-- pelo PostgreSQL. Cada tentativa substitui o token anterior, fazendo com
-- que confirmacoes atrasadas nao consigam consumir a tentativa atual.
-- Retorna digest/nonce APENAS ao backend privilegiado; nunca ao cliente.
CREATE FUNCTION public.atlas_claim_confirmation_attempt(
  p_request_id uuid,
  p_user_id uuid
)
RETURNS TABLE (
  attempt_id uuid,
  nonce text,
  digest text,
  expires_at timestamptz,
  attempt_number integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $atlas$
DECLARE
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_request_id IS NULL OR p_user_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE public.atlas_account_confirmation_challenges AS c
  SET attempts = c.attempts + 1,
      last_attempt_at = v_now,
      active_attempt_id = gen_random_uuid()
  WHERE c.request_id = p_request_id
    AND c.user_id = p_user_id
    AND c.purpose = 'delete_account'
    AND c.expires_at > v_now
    AND c.consumed_at IS NULL
    AND c.invalidated_at IS NULL
    AND c.attempts < 5
  RETURNING c.active_attempt_id, c.nonce, c.digest, c.expires_at, c.attempts;
END;
$atlas$;

-- Consome NO MAXIMO UMA VEZ, somente se o token da tentativa coincide.
-- Nao verifica HMAC: isso deve ocorrer no servidor ANTES desta chamada.
CREATE FUNCTION public.atlas_consume_confirmation_attempt(
  p_request_id uuid,
  p_user_id uuid,
  p_attempt_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $atlas$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_found uuid;
BEGIN
  IF p_request_id IS NULL OR p_user_id IS NULL OR p_attempt_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.atlas_account_confirmation_challenges AS c
  SET consumed_at = v_now, active_attempt_id = NULL
  WHERE c.request_id = p_request_id
    AND c.user_id = p_user_id
    AND c.purpose = 'delete_account'
    AND c.active_attempt_id = p_attempt_id
    AND c.attempts BETWEEN 1 AND 5
    AND c.expires_at > v_now
    AND c.consumed_at IS NULL
    AND c.invalidated_at IS NULL
  RETURNING c.request_id INTO v_found;

  RETURN v_found IS NOT NULL;
END;
$atlas$;

-- Postgres concede EXECUTE de novas funcoes a PUBLIC por padrao.
-- Por isso revogamos expressamente e liberamos so service_role.
REVOKE ALL ON FUNCTION public.atlas_claim_confirmation_attempt(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.atlas_consume_confirmation_attempt(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_claim_confirmation_attempt(uuid, uuid)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.atlas_consume_confirmation_attempt(uuid, uuid, uuid)
  TO service_role;

COMMIT;

-- APOS EXECUTAR NO LABORATORIO, USE A CONSULTA SOMENTE DE LEITURA:
-- SELECT column_name FROM information_schema.columns
-- WHERE table_schema='public' AND table_name='atlas_account_confirmation_challenges'
--   AND column_name='active_attempt_id';
-- SELECT p.proname, p.prosecdef,
--   has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
--   has_function_privilege('authenticated', p.oid, 'EXECUTE') AS usuario_exec,
--   has_function_privilege('service_role', p.oid, 'EXECUTE') AS servidor_exec
-- FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
-- WHERE n.nspname='public' AND p.proname IN
-- ('atlas_claim_confirmation_attempt','atlas_consume_confirmation_attempt');
-- RESULTADO ESPERADO: prose cdef=true, anon_exec=false, usuario_exec=false,
-- servidor_exec=true (sem espacos em 'prosecdef').
-- NAO TESTAR COM USUARIOS REAIS: testes de fluxo e autenticacao ainda pendentes.
