// ATLAS V3.1 — 21O.3: preparacao + tentativa de envio, SOMENTE SERVIDOR / LAB.
// Ainda NAO importado por rota HTTP. Nenhuma operacao e habilitada por instalar este arquivo.
import "server-only"
import { createClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"
import { createAtlasConfirmationChallenge } from "@/lib/atlas-account-confirmation.server"
import { sendAtlasDeleteCodeEmail } from "@/lib/atlas-account-email.server"

const LAB_REF = "nxqmoafbxkifzwckqxxy"
const LAB_URL = `https://${LAB_REF}.supabase.co`
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type AtlasDeletePreparationResult =
  | { status: "sent" }
  | { status: "rate_limited" | "unavailable" | "invalid" }

function requireIsolatedLab() {
  const key = process.env.ATLAS_ACCOUNT_LAB_SERVICE_ROLE_KEY
  const secret = process.env.ATLAS_ACCOUNT_CONFIRMATION_SECRET
  const origin = process.env.ATLAS_ACCOUNT_LAB_APP_ORIGIN
  if (process.env.NODE_ENV !== "development" ||
      process.env.ATLAS_ACCOUNT_LAB_ENABLED !== "true" ||
      process.env.ATLAS_ACCOUNT_LAB_PROJECT_REF !== LAB_REF ||
      process.env.ATLAS_ACCOUNT_LAB_SUPABASE_URL !== LAB_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL !== LAB_URL ||
      origin !== "http://localhost:3001" ||
      !key || key === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      !secret || Buffer.byteLength(secret, "utf8") < 32 ||
      !process.env.RESEND_API_KEY || !process.env.ATLAS_ACCOUNT_EMAIL_FROM) {
    throw new Error("Preparacao de exclusao indisponivel neste ambiente")
  }
  return {
    client: createClient(LAB_URL, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
    secret,
  }
}

/**
 * Uso futuro SOMENTE apos a rota validar Origin, metodo, payload, CSRF e
 * obter a identidade via auth.getUser(). Nunca aceitar userId vindo do corpo.
 * Nao retornar codigo, requestId, email ou erros internos ao navegador.
 *
 * A transacao SQL reserva cota e grava o desafio. Enviar email e externo a
 * transacao: falha no provedor NAO desfaz a cota. A futura API deve responder
 * com erro generico e jamais considerar a solicitacao confirmada.
 * O fluxo de suspensao/recuperacao NAO esta implementado neste arquivo.
 */
export async function prepareAndSendAtlasDeleteChallengeInLab(
  verifiedUser: { id: string; email: string | null },
): Promise<AtlasDeletePreparationResult> {
  if (!UUID.test(verifiedUser.id) || !verifiedUser.email) {
    return { status: "invalid" }
  }
  const { client, secret } = requireIsolatedLab()
  const requestId = randomUUID()
  const { code, challenge } = createAtlasConfirmationChallenge(
    verifiedUser.id, requestId, secret,
  )
  const result = await client.rpc("atlas_prepare_delete_challenge", {
    p_user_id: verifiedUser.id,
    p_request_id: requestId,
    p_nonce: challenge.nonce,
    p_digest: challenge.digest,
    p_expires_at: new Date(challenge.expiresAt).toISOString(),
  })
  if (result.error) throw new Error("Falha ao preparar confirmacao de exclusao")
  if (result.data === "rate_limited" || result.data === "unavailable" || result.data === "invalid") {
    return { status: result.data }
  }
  if (result.data !== "created") throw new Error("Resposta inesperada ao preparar confirmacao")

  // Falha de envio (inclusive timeout): pode haver entrega incerta.
  // Invalida apenas o requestId desta tentativa, sem afetar desafio posterior.
  // A cota consumida nao e devolvida. Nenhum codigo ou email entra em logs.
  try {
    await sendAtlasDeleteCodeEmail({ to: verifiedUser.email, code, requestId })
  } catch {
    const invalidation = await client.rpc(
      "atlas_invalidate_delete_challenge_on_send_failure",
      {
        p_user_id: verifiedUser.id,
        p_request_id: requestId,
      },
    )
    // Nunca mascarar falha de invalidacao como sucesso.
    if (invalidation.error) {
      throw new Error("Falha no envio; nao foi possivel verificar a invalidacao")
    }
    if (invalidation.data !== true && invalidation.data !== false) {
      throw new Error("Falha no envio; resposta invalida da invalidacao")
    }
    // false pode indicar que o desafio ja foi invalidado ou substituido;
    // a resposta de envio nunca sera interpretada como sucesso.
    throw new Error("Falha no envio do codigo de confirmacao")
  }
  return { status: "sent" }
}
