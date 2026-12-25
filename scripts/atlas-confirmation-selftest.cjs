/* ATLAS V3.1 — PACOTE 21G — TESTES LOCAIS, SEM BANCO E SEM E-MAIL */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = process.cwd();
const sourcePath = path.join(root, 'lib/atlas-account-confirmation.server.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = ts.transpileModule(source, {
  fileName: sourcePath,
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
});
const helper = new Module(sourcePath, module);
helper.filename = sourcePath;
helper.paths = Module._nodeModulePaths(path.dirname(sourcePath));
helper._compile(compiled.outputText, sourcePath);
const { createAtlasConfirmationChallenge: create, verifyAtlasConfirmationCode: verify, ATLAS_CONFIRMATION_TTL_MS: ttl } = helper.exports;

const user = '11111111-1111-4111-8111-111111111111';
const another = '22222222-2222-4222-8222-222222222222';
const request = '33333333-3333-4333-8333-333333333333';
const secret = 'atlas-local-test-only-' + 'a'.repeat(40); // Não usar em Vercel/Supabase!
const now = Date.UTC(2026, 10, 24, 12);
const { code, challenge } = create(user, request, secret, now);
assert.match(code, /^\d{6}$/);
assert.match(challenge.nonce, /^[a-f0-9]{48}$/);
assert.match(challenge.digest, /^[a-f0-9]{64}$/);
assert.equal(challenge.expiresAt, now + ttl);
assert.equal(verify(challenge, user, request, code, secret, now), true);
assert.equal(verify(challenge, user, request, code, secret, now + ttl - 1), true);
assert.equal(verify(challenge, user, request, code, secret, now + ttl), false);
assert.equal(verify(challenge, another, request, code, secret, now), false);
assert.equal(verify(challenge, user, another, code, secret, now), false);
assert.equal(verify(challenge, user, request, 'abc123', secret, now), false);
assert.equal(verify(challenge, user, request, '12345', secret, now), false);
assert.equal(verify(challenge, user, request, '1234567', secret, now), false);
assert.equal(verify({...challenge, nonce: '0'.repeat(48)}, user, request, code, secret, now), false);
assert.equal(verify({...challenge, digest: '0'.repeat(64)}, user, request, code, secret, now), false);
assert.throws(() => create(user, request, 'curto', now));
assert.throws(() => verify(challenge, user, request, code, 'curto', now));
assert.throws(() => create('', request, secret, now));
assert.throws(() => create(user, '', secret, now));
console.log('APROVADO: 18 verificações criptográficas locais — sem Supabase, rede ou exclusões.');
console.log('ATENCAO: uso unico e limite de tentativas dependem de transacoes do servidor e ainda NAO estao implementados.');
