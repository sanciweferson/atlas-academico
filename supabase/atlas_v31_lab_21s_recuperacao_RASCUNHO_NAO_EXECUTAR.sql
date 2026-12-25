-- ATLAS V3.1 — PACOTE 21S (RASCUNHO; NAO EXECUTAR AINDA)
-- Escopo pretendido: Supabase LAB nxqmoafbxkifzwckqxxy, nunca producao.
-- Nao executar antes de revisar o projeto, a rotina de recuperacao da API,
-- os bloqueios de dados/Storage e as politicas de autenticacao.
-- Esta funcao nao autentica o usuario; deve ser chamada somente pelo backend
-- apos auth.getUser() e uma prova apropriada de controle da conta.
-- Nunca aceitar o UUID informado pelo navegador como identidade confiavel.
-- Nao remove Auth, perfil, anotacoes, arquivos nem quaisquer dados do estudante.

BEGIN;

CREATE OR REPLACE FUNCTION public.atlas_recover_suspended_account(
  p_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_now timestamptz;
  v_updated uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN false;
  END IF;

  -- Mesma trava por usuario utilizada em 21P e na preparacao de desafio.
  -- Serializa recuperacao contra confirmacao e novos desafios.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 2101)
  );
  v_now := clock_timestamp();

  -- Recuperacao somente quando a suspensao ainda esta no prazo.
  -- Proibe reativar processing/failed ou contas com prazo ja encerrado.
  UPDATE public.atlas_account_deletion_requests AS r
  SET status = 'cancelled',
      scheduled_for = NULL,
      updated_at = v_now
  WHERE r.user_id = p_user_id
    AND r.status = 'suspended'
    AND r.scheduled_for IS NOT NULL
    AND r.scheduled_for > v_now
  RETURNING r.user_id INTO v_updated;

  IF v_updated IS NULL THEN
    RETURN false;
  END IF;

  -- Fecha quaisquer desafios remanescentes nao consumidos.
  -- A alteracao e atomica com o cancelamento acima.
  UPDATE public.atlas_account_confirmation_challenges AS c
  SET invalidated_at = v_now,
      active_attempt_id = NULL
  WHERE c.user_id = p_user_id
    AND c.consumed_at IS NULL
    AND c.invalidated_at IS NULL;

  RETURN true;
END;
$function$;

-- Em PostgreSQL, funcoes novas podem ser executaveis por PUBLIC por padrao.
-- Restringir qualquer chamada deste RPC ao backend com service_role.
REVOKE ALL ON FUNCTION public.atlas_recover_suspended_account(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_recover_suspended_account(uuid)
  TO service_role;

COMMIT;

-- PENDENCIAS ANTES DE EXECUTAR / HABILITAR:
-- [ ] Revisar funcao em LAB, owner, grants, testes de concorrencia e prazos.
-- [ ] Criar rota de recuperacao em LAB, com identidade obtida por auth.getUser().
-- [ ] Exigir prova recente de controle da conta (p.ex. reautenticacao/OTP).
-- [ ] Validar Origin, Fetch Metadata, payload, no-store e tratamento de erros.
-- [ ] Testar suspensao e recuperacao com conta descartavel, nunca conta real.
-- [ ] Confirmar bloqueio da conta suspensa em Storage e outros recursos.
-- [ ] Garantir que job de exclusao definitiva nao dispute com recuperacao;
--     ambos devem usar a mesma trava e revalidar status/prazo.
-- [ ] Nao executar o SQL 21P nem este 21S ate o ciclo estar implementado.
