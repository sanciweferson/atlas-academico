// ATLAS V3.1 — PACOTE 21K: gateway criptografico do LABORATORIO.
// Sem rota publica; nao envia email, nao suspende nem exclui contas.
// Somente chamar apos autenticar a sessao com auth.getUser() e aplicar rate limiting.
import "server-only"
import { createClient } from "@supabase/supabase-js"
import { verifyAtlasConfirmationCode, type AtlasConfirmationChallenge } from "@/lib/atlas-account-confirmation.server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const CODE = /^\d{6}$/
const NONCE = /^[a-f0-9]{48}$/
const DIGEST = /^[a-f0-9]{64}$/

type ClaimRow = {
  attempt_id: string
  nonce: string
  digest: string
  expires_at: string
  attempt_number: number
}

function laboratoryClient() {
  const enabled = process.env.ATLAS_ACCOUNT_LAB_ENABLED
  const ref = process.env.ATLAS_ACCOUNT_LAB_PROJECT_REF
  const publicUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const labUrl = process.env.ATLAS_ACCOUNT_LAB_SUPABASE_URL
  const serviceKey = process.env.ATLAS_ACCOUNT_LAB_SERVICE_ROLE_KEY
  const secret = process.env.ATLAS_ACCOUNT_CONFIRMATION_SECRET

  // 21O.2: fixar projeto aprovado, sem confiar apenas em variaveis de ambiente.
  // Este gateway privilegiado ainda NAO deve ser acionado por rota publica.
  // Uma chave pertencente a outro projeto sera recusada pelo Supabase ao ser usada,
  // mas validacao definitiva requer um teste autenticado contra o LABORATORIO.
  const approvedRef = "nxqmoafbxkifzwckqxxy"
  const approvedUrl = `https://${approvedRef}.supabase.co`
  const safeLocalOrigin = process.env.ATLAS_ACCOUNT_LAB_APP_ORIGIN === "http://localhost:3001"
  if (process.env.NODE_ENV !== "development" || !safeLocalOrigin ||
      enabled !== "true" || ref !== approvedRef ||
      labUrl !== approvedUrl || publicUrl !== approvedUrl ||
      !serviceKey || serviceKey === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      !secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("Gateway de confirmacao indisponivel neste ambiente")
  }

  return {
    client: createClient(labUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
    secret,
  }
}

/**
 * Verifica uma unica tentativa, consumindo o limite mesmo para codigo incorreto.
 * A API futura DEVE obter userId da sessao confirmada por auth.getUser(),
 * nunca do JSON enviado pelo navegador. requestId nao e prova de identidade.
 * Nenhum erro de banco ou configuracao deve ser interpretado como sucesso.
 */
export async function verifyAtlasDeleteChallengeInLab(
  userId: string,
  requestId: string,
  code: string,
): Promise<boolean> {
  if (!UUID.test(userId) || !UUID.test(requestId) || !CODE.test(code)) return false
  const { client, secret } = laboratoryClient()
  const claim = await client.rpc("atlas_claim_confirmation_attempt", {
    p_request_id: requestId,
    p_user_id: userId,
  })
  if (claim.error) throw new Error("Falha ao reservar tentativa de confirmacao")
  if (!Array.isArray(claim.data) || claim.data.length !== 1) return false

  const row = claim.data[0] as Partial<ClaimRow>
  if (!row || typeof row.attempt_id !== "string" || !UUID.test(row.attempt_id) ||
      typeof row.nonce !== "string" || !NONCE.test(row.nonce) ||
      typeof row.digest !== "string" || !DIGEST.test(row.digest) ||
      typeof row.expires_at !== "string" ||
      !Number.isFinite(Date.parse(row.expires_at)) ||
      typeof row.attempt_number !== "number" || row.attempt_number < 1 || row.attempt_number > 5) {
    throw new Error("Resposta de desafio invalida")
  }
  const challenge: AtlasConfirmationChallenge = {
    userId,
    requestId,
    nonce: row.nonce,
    digest: row.digest,
    expiresAt: Date.parse(row.expires_at),
  }
  if (!verifyAtlasConfirmationCode(challenge, userId, requestId, code, secret)) return false

  const consume = await client.rpc("atlas_consume_confirmation_attempt", {
    p_request_id: requestId,
    p_user_id: userId,
    p_attempt_id: row.attempt_id,
  })
  if (consume.error) throw new Error("Falha ao consumir desafio de confirmacao")
  return consume.data === true
}
