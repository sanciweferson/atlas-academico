"use strict";
// Atlas V3.1 - Pacote 21O.4C: TESTE LOCAL DE SIMULACAO.
// Nao le .env.local, nao conecta a Supabase/Resend, nao altera contas.
// Usa o compilador TypeScript instalado e mocks em memoria.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const LAB_REF = "nxqmoafbxkifzwckqxxy";
const LAB_URL = `https://${LAB_REF}.supabase.co`;
const ID = "11111111-1111-4111-8111-111111111111";
const MAIL = "estudante@example.test";
const SOURCE = path.join(__dirname, "..", "lib", "atlas-account-deletion-request.server.ts");
const tsSource = fs.readFileSync(SOURCE, "utf8");
if (!tsSource.includes("atlas_invalidate_delete_challenge_on_send_failure")) {
  throw new Error("MODULO NAO COMPATIVEL: tratamento de invalidacao ausente");
}
const compiled = ts.transpileModule(tsSource, {
  fileName: SOURCE,
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
});
if (compiled.diagnostics?.some(d => d.category === ts.DiagnosticCategory.Error)) {
  throw new Error("Falha na transpilacao do modulo em teste");
}

function createScenario(options = {}) {
  const config = { prepare: "created", sendFails: false, invalidation: true, ...options };
  const calls = [];
  const fakeEnv = {
    NODE_ENV: "development",
    ATLAS_ACCOUNT_LAB_ENABLED: "true",
    ATLAS_ACCOUNT_LAB_PROJECT_REF: LAB_REF,
    ATLAS_ACCOUNT_LAB_SUPABASE_URL: LAB_URL,
    ATLAS_ACCOUNT_LAB_APP_ORIGIN: "http://localhost:3001",
    NEXT_PUBLIC_SUPABASE_URL: LAB_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "PUBLIC_FAKE_FOR_TEST_ONLY",
    ATLAS_ACCOUNT_LAB_SERVICE_ROLE_KEY: "ADMIN_FAKE_FOR_TEST_ONLY",
    ATLAS_ACCOUNT_CONFIRMATION_SECRET: "X".repeat(48),
    RESEND_API_KEY: "FAKE_FOR_TEST_ONLY",
    ATLAS_ACCOUNT_EMAIL_FROM: "noreply@example.test",
    ...config.env,
  };

  function fakeRequire(name) {
    if (name === "server-only") return {};
    if (name === "node:crypto") return require("node:crypto");
    if (name === "@supabase/supabase-js") return {
      createClient(url, key) {
        assert.equal(url, LAB_URL, "URL incorreta no cliente administrativo simulado");
        assert.equal(key, "ADMIN_FAKE_FOR_TEST_ONLY", "chave inesperada no cliente simulado");
        return {
          async rpc(name, args) {
            calls.push({ name, args });
            if (name === "atlas_prepare_delete_challenge") {
              if (config.prepareThrows) throw new Error("Banco simulado indisponivel");
              return { data: config.prepare, error: config.prepareError ? { message: "simulado" } : null };
            }
            if (name === "atlas_invalidate_delete_challenge_on_send_failure") {
              if (config.invalidationThrows) throw new Error("Invalidacao simulada indisponivel");
              return {
                data: config.invalidation,
                error: config.invalidationError ? { message: "simulado" } : null,
              };
            }
            throw new Error(`RPC nao esperada: ${name}`);
          },
        };
      },
    };
    if (name === "@/lib/atlas-account-confirmation.server") return {
      createAtlasConfirmationChallenge(userId, requestId, secret) {
        assert.equal(userId, ID);
        assert.equal(secret.length, 48);
        return {
          code: "123456", // codigo ficticio, nunca enviado
          challenge: {
            nonce: "a".repeat(48),
            digest: "b".repeat(64),
            expiresAt: Date.now() + 9 * 60 * 1000,
          },
        };
      },
    };
    if (name === "@/lib/atlas-account-email.server") return {
      async sendAtlasDeleteCodeEmail(message) {
        calls.push({ name: "sendEmail", args: message });
        if (config.sendFails) throw new Error("Falha simulada no provedor");
        return { providerMessageId: "fake-message" };
      },
    };
    throw new Error(`Import inesperado: ${name}`);
  }

  // Modulo isolado em memoria: NUNCA usa process.env real ou require de rede.
  const exported = { exports: {} };
  const wrapper = vm.runInNewContext(
    `(function(require, module, exports, process, Buffer) {\n${compiled.outputText}\n})`,
    { Date, Error, Promise, String, Number, Object, Array, Boolean, RegExp, JSON, console },
    { filename: "atlas-deletion-request.transpiled.cjs", timeout: 2000 },
  );
  wrapper(fakeRequire, exported, exported.exports, { env: fakeEnv }, Buffer);
  const prepare = exported.exports.prepareAndSendAtlasDeleteChallengeInLab;
  assert.equal(typeof prepare, "function", "Funcao nao exportada");
  return { calls, prepare: () => prepare({ id: ID, email: MAIL }) };
}

const tests = [];
function test(label, fn) { tests.push({ label, fn }); }
function byName(calls, name) { return calls.filter(call => call.name === name); }

test("sucesso retorna sent e nao invalida desafio", async () => {
  const s = createScenario();
  const result = await s.prepare();
  assert.equal(result.status, "sent");
  assert.equal(byName(s.calls, "atlas_prepare_delete_challenge").length, 1);
  assert.equal(byName(s.calls, "sendEmail").length, 1);
  assert.equal(byName(s.calls, "atlas_invalidate_delete_challenge_on_send_failure").length, 0);
});

test("falha de e-mail invalida apenas o requestId criado e retorna erro", async () => {
  const s = createScenario({ sendFails: true });
  await assert.rejects(s.prepare(), /Falha no envio/);
  const prepared = byName(s.calls, "atlas_prepare_delete_challenge")[0].args;
  const email = byName(s.calls, "sendEmail")[0].args;
  const invalidated = byName(s.calls, "atlas_invalidate_delete_challenge_on_send_failure")[0].args;
  assert.equal(invalidated.p_user_id, ID);
  assert.equal(invalidated.p_request_id, prepared.p_request_id);
  assert.equal(invalidated.p_request_id, email.requestId);
  assert.equal(byName(s.calls, "atlas_invalidate_delete_challenge_on_send_failure").length, 1);
});

test("invalidacao retorna false: envio NAO e tratado como sucesso", async () => {
  const s = createScenario({ sendFails: true, invalidation: false });
  await assert.rejects(s.prepare(), /Falha no envio/);
});

test("erro retornado pela RPC de invalidacao falha fechado", async () => {
  const s = createScenario({ sendFails: true, invalidationError: true });
  await assert.rejects(s.prepare(), /nao foi possivel verificar a invalidacao/);
});

test("excecao na RPC de invalidacao tambem nao produz sucesso", async () => {
  const s = createScenario({ sendFails: true, invalidationThrows: true });
  await assert.rejects(s.prepare(), /Invalidacao simulada indisponivel/);
});

test("rate limit impede envio e invalidacao", async () => {
  const s = createScenario({ prepare: "rate_limited" });
  const result = await s.prepare();
  assert.equal(result.status, "rate_limited");
  assert.equal(byName(s.calls, "sendEmail").length, 0);
  assert.equal(byName(s.calls, "atlas_invalidate_delete_challenge_on_send_failure").length, 0);
});

test("falha na RPC de criacao impede envio", async () => {
  const s = createScenario({ prepareError: true });
  await assert.rejects(s.prepare(), /Falha ao preparar confirmacao/);
  assert.equal(byName(s.calls, "sendEmail").length, 0);
});

test("configuracao desativada impede qualquer chamada administrativa", async () => {
  const s = createScenario({ env: { ATLAS_ACCOUNT_LAB_ENABLED: "false" } });
  await assert.rejects(s.prepare(), /indisponivel neste ambiente/);
  assert.equal(s.calls.length, 0);
});

(async () => {
  let failures = 0;
  for (const { label, fn } of tests) {
    try {
      await fn();
      process.stdout.write(`OK: ${label}\n`);
    } catch (error) {
      failures++;
      process.stderr.write(`FALHA: ${label}: ${error.message}\n`);
    }
  }
  if (failures) {
    process.stderr.write(`REPROVADO: ${failures} de ${tests.length} testes falharam.\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`APROVADO: ${tests.length} testes locais simulados; zero rede, zero banco, zero e-mails.\n`);
  }
})().catch(() => { process.stderr.write("Erro inesperado no teste.\n"); process.exitCode = 1; });
