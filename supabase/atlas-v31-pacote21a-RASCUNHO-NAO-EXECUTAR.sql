-- ATLAS ACADÊMICO V3.1 — PACOTE 21A
-- RASCUNHO PARA REVISÃO: NÃO EXECUTAR NO BANCO DE PRODUÇÃO.
-- Nenhuma rota, tarefa agendada ou exclusão de conta é ativada por este arquivo.
-- Antes da migração: validar fluxo OTP, autorização server-side, RLS, cron,
-- limpeza de Storage, exportação e política de retenção de dados.

-- Tabela proposta de estados do processo, administrada somente pelo servidor.
-- NÃO adicionar políticas de leitura/escrita para authenticated ou anon.
create table if not exists public.atlas_account_deletion_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'cancelled', 'processing', 'failed')),
  requested_at timestamptz not null default now(),
  scheduled_for timestamptz not null,
  cancelled_at timestamptz,
  processing_started_at timestamptz,
  last_error_at timestamptz,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  updated_at timestamptz not null default now(),
  constraint atlas_account_deletion_timing check (scheduled_for >= requested_at)
);

alter table public.atlas_account_deletion_requests enable row level security;
revoke all on public.atlas_account_deletion_requests from anon, authenticated;

-- Observação: sem policies, papeis anon/authenticated não ganham acesso à tabela.
-- A função privilegiada do servidor precisará validar a identidade e o estado
-- do processo; o bloqueio dos dados existentes NÃO está implementado aqui.
-- Esta migração não deve ser aplicada isoladamente em produção.
