-- ATLAS ACADEMICO V3.1 — PACOTE 21C.3 — RASCUNHO: NAO EXECUTAR
-- Este arquivo e DOCUMENTACAO DE PROJETO, nao uma migracao pronta.
-- NAO colar no Supabase SQL Editor: faltam desenho transacional,
-- envio de email, limites de taxa, API, testes de RLS e bloqueio da conta.
-- Nenhuma autorizacao de exclusao pode depender somente desta tabela.

-- Objetivo: guardar exclusivamente metadados da verificacao de identidade.
-- NAO guardar o codigo de 6 digitos em texto puro, email, senhas ou tokens.
-- O digest HMAC e calculado SOMENTE pelo servidor com segredo privado.
-- O request_id precisa ser aleatorio e criado pelo servidor.

create table if not exists public.atlas_account_confirmation_challenges (
  request_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null default 'delete_account'
    check (purpose = 'delete_account'),
  nonce text not null check (nonce ~ '^[a-f0-9]{48}$'),
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  consumed_at timestamptz,
  invalidated_at timestamptz,
  last_attempt_at timestamptz,
  constraint atlas_confirmation_valid_expiry
    check (expires_at > created_at and expires_at <= created_at + interval '10 minutes'),
  constraint atlas_confirmation_single_terminal_state
    check (consumed_at is null or invalidated_at is null)
);

create index if not exists atlas_confirmation_user_created_idx
  on public.atlas_account_confirmation_challenges (user_id, created_at desc);
create index if not exists atlas_confirmation_expires_idx
  on public.atlas_account_confirmation_challenges (expires_at);

alter table public.atlas_account_confirmation_challenges enable row level security;
revoke all on public.atlas_account_confirmation_challenges from public, anon, authenticated;
-- Nao criar policies para anon/authenticated.
-- A operacao administrativa sera exclusivamente server-side.

-- BLOQUEADORES PARA A FUTURA MIGRACAO (NAO IMPLEMENTADOS AQUI):
-- 1. Configurar privilegios minimos do executor servidor (nunca no browser).
-- 2. Gerar request_id UUID criptograficamente aleatorio e nonce exclusivo.
-- 3. Persistir desafio e autorizar envio de email com controle de falhas;
--    invalidar o desafio se o email nao for entregue, sem expor o codigo.
-- 4. Limitar solicitacoes por usuario/IP e impor cooldown de reenvio.
-- 5. Em cada verificacao, conferir auth.uid/identidade atual, prazo,
--    finalidade, uso anterior, invalidacao e tentativas, dentro de transacao.
-- 6. Contar tentativas erradas de forma atomica; impedir concorrencia,
--    replay, verificacao com requisicoes duplicadas e consumo repetido.
-- 7. A comparacao HMAC com segredo ocorre no servidor; jamais em SQL publico.
-- 8. Nao emitir sinal 'confirmado' ao cliente que sirva como autorizacao:
--    a operacao posterior deve consumir a confirmacao no mesmo limite
--    transacional do pedido de suspensao, ou com prova vinculada de uso unico.
-- 9. Projetar autorizacao RLS de profiles/lesson_notes para suspensao,
--    inclusive frente a JWTs ainda validos e acessos diretos ao Supabase.
-- 10. Revisar politica de retencao, backups, Storage, cron e testes antes
--     de executar qualquer SQL em producao.
