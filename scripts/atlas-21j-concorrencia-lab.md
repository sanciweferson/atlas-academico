# Atlas Academico V3.1 — Pacote 21J — teste de concorrencia (LAB)

**AMBIENTE UNICO: Supabase `atlas-academico-testes`.** NUNCA no Supabase principal.

Este roteiro usa duas conexoes distintas ao PostgreSQL e UM desafio sintetico temporario.
Nao envia emails, nao chama APIs e nao altera estado de exclusao de conta.
**Ponto importante:** o teste requer que haja pelo menos um usuario ficticio/de testes em `auth.users` no laboratorio. A fixture referencia seu UUID apenas para atender a FK; nao edita esse usuario.

**Nao execute o arquivo inteiro como um unico SQL.** Execute CADA bloco separadamente, seguindo a ordem. Se houver qualquer erro, pare e execute a limpeza quando a transacao tiver terminado.

## 0. Antes de comecar

- Confirme projeto `atlas-academico-testes` no topo do Supabase.
- Abra duas abas de navegador do SQL Editor, chamadas A e B. A primeira deve ficar visivel enquanto a segunda executar (use duas janelas lado a lado).
- O aviso `main / PRODUCTION` no Supabase pode ser o nome da branch de banco **dentro do projeto de testes**. A confirmacao essencial e o nome exato do PROJETO.
- Nao use o editor com sessoes de outra pessoa e nao copie tokens secretos.

## 1. Aba A: criar desafio sintetico e registrar uma tentativa

Execute o primeiro bloco isoladamente. **COPIE as colunas `request_id` e `user_id`**.

```sql
INSERT INTO public.atlas_account_confirmation_challenges
  (request_id, user_id, nonce, digest, expires_at)
SELECT gen_random_uuid(), u.id, repeat('8', 48), repeat('9', 64),
       clock_timestamp() + interval '10 minutes'
FROM auth.users AS u
ORDER BY u.created_at DESC
LIMIT 1
RETURNING request_id, user_id;
```

Esperado: **uma linha**. Se retornar zero linhas, NAO prossiga: nao ha usuario no laboratorio.

Agora substitua os dois UUIDs e execute o segundo bloco separadamente. **COPIE `attempt_id`**.

```sql
SELECT *
FROM public.atlas_claim_confirmation_attempt(
  'COLE_REQUEST_ID'::uuid,
  'COLE_USER_ID'::uuid
);
```

Esperado: **uma linha**, `attempt_number = 1`. Se nao aparecer, pare e limpe a fixture. Precisamos dos **tres UUIDs** para continuar.

## 2. Aba A: iniciar a transacao que segura o bloqueio por 20 segundos

Substitua **todos** os tres textos `COLE_...` pelos UUIDs da etapa 1, mantendo aspas simples. Prepare a aba B antes de clicar em Run na aba A.

**Execute o bloco INTEIRO, em uma unica operacao Run.** A primeira instrucao bloqueia a linha ate o COMMIT. O tempo de espera cria a janela de concorrencia.

```sql
BEGIN;

SELECT request_id
FROM public.atlas_account_confirmation_challenges
WHERE request_id = 'COLE_REQUEST_ID'::uuid
  AND user_id = 'COLE_USER_ID'::uuid
  AND nonce = repeat('8', 48)
  AND digest = repeat('9', 64)
FOR UPDATE;

SELECT pg_sleep(20);

DO $atlas_21j$
BEGIN
  IF public.atlas_consume_confirmation_attempt(
    'COLE_REQUEST_ID'::uuid,
    'COLE_USER_ID'::uuid,
    'COLE_ATTEMPT_ID'::uuid
  ) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'TESTE 21J FALHOU: consumo na aba A';
  END IF;
END;
$atlas_21j$;

COMMIT;
```

A aba A devera permanecer ocupada por cerca de 20 segundos. **Imediatamente** clique em Run na aba B (etapa 3), enquanto A ainda estiver em execucao. Se A terminar antes, o teste nao demonstrara concorrencia; limpe e reinicie com outro desafio.

## 3. Aba B: tentar reservar uma segunda tentativa DURANTE a transacao A

Substitua os dois UUIDs e execute enquanto A ainda estiver bloqueando a linha.

```sql
SELECT *
FROM public.atlas_claim_confirmation_attempt(
  'COLE_REQUEST_ID'::uuid,
  'COLE_USER_ID'::uuid
);
```

**Esperado:** a aba B fica bloqueada enquanto a A mantiver o bloqueio e depois retorna **zero linhas**. Isso mostra que a tentativa concorrente nao foi concedida apos o consumo.

**Limites do teste:** a interface do Supabase pode impor timeout ou nao oferecer duas conexoes independentes; nesse caso, o teste e **inconclusivo**, nao aprovado. O SQL Editor pode mostrar apenas a ultima mensagem, ocultando o tempo de espera. Nao conclua aprovacao com base apenas em `Success`.

## 4. Verificacao de estado (qualquer aba, depois de A e B terminarem)

```sql
SELECT attempts, consumed_at IS NOT NULL AS consumido,
       active_attempt_id IS NULL AS token_liberado
FROM public.atlas_account_confirmation_challenges
WHERE request_id = 'COLE_REQUEST_ID'::uuid
  AND user_id = 'COLE_USER_ID'::uuid
  AND nonce = repeat('8', 48)
  AND digest = repeat('9', 64);
```

Esperado: **uma linha**, `attempts = 1`, `consumido = true`, `token_liberado = true`. Se attempts=2, ou se uma aba der erro, reporte.

## 5. Limpeza obrigatoria da fixture

**Apenas depois de ambas as abas terminarem.** A condicao inclui os UUIDs, nonce e digest sinteticos, para nao excluir desafios reais. Execute e confira que retornou uma linha.

```sql
DELETE FROM public.atlas_account_confirmation_challenges
WHERE request_id = 'COLE_REQUEST_ID'::uuid
  AND user_id = 'COLE_USER_ID'::uuid
  AND nonce = repeat('8', 48)
  AND digest = repeat('9', 64)
RETURNING request_id;
```

Em seguida confirme `0`:

```sql
SELECT count(*) AS desafios_sinteticos_restantes
FROM public.atlas_account_confirmation_challenges
WHERE request_id = 'COLE_REQUEST_ID'::uuid
  AND user_id = 'COLE_USER_ID'::uuid
  AND nonce = repeat('8', 48)
  AND digest = repeat('9', 64);
```

Se a limpeza falhar, nao prossiga com mais testes. Informe a mensagem do erro.

## Escopo comprovado e nao comprovado

Se tudo passar, comprovamos **somente** um cenario concorrente de claim contra consume com bloqueio de linha, em duas conexoes. Nao comprova autenticacao da API, HMAC integrado, envio de email, isolamento interusuarios nem exclusao/recuperacao segura. O botao continua desativado.
