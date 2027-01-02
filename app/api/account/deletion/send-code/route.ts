// ATLAS V3.1 — PACOTE 21O.5: solicitacao de codigo SOMENTE NO LABORATORIO.
// Desativada por padrao via ATLAS_ACCOUNT_SEND_CODE_ENABLED (nao configurar agora).
// Nao suspende, nao recupera e NAO exclui contas. So usa auth.getUser().
import "server-only"
import { NextResponse, type NextRequest } from "next/server"
import { getAtlasVerifiedUser } from "@/lib/atlas-account-auth-server"
import { prepareAndSendAtlasDeleteChallengeInLab } from "@/lib/atlas-account-deletion-request.server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const LAB_REF = "nxqmoafbxkifzwckqxxy"
const LAB_URL = `https://${LAB_REF}.supabase.co`
const LAB_ORIGIN = "http://localhost:3001"

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  Vary: "Cookie, Origin",
  "X-Content-Type-Options": "nosniff",
}

function reply(status: number, statusText: string) {
  return NextResponse.json({ status: statusText }, { status, headers: RESPONSE_HEADERS })
}

function enabledOnlyInLab(): boolean {
  return process.env.NODE_ENV === "development" &&
    process.env.ATLAS_ACCOUNT_LAB_ENABLED === "true" &&
    process.env.ATLAS_ACCOUNT_SEND_CODE_ENABLED === "true" &&
    process.env.ATLAS_ACCOUNT_LAB_PROJECT_REF === LAB_REF &&
    process.env.ATLAS_ACCOUNT_LAB_SUPABASE_URL === LAB_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === LAB_URL &&
    process.env.ATLAS_ACCOUNT_LAB_APP_ORIGIN === LAB_ORIGIN
}

// Lê no máximo 64 bytes antes de interpretar o JSON: não carrega corpos
// arbitrariamente grandes na memória. A única entrada admitida é {}.
async function validateEmptyPayload(request: NextRequest): Promise<number | null> {
  const mime = request.headers.get("content-type")
  if (!mime || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(mime)) return 415

  const contentLength = request.headers.get("content-length")
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > 64)) return 413

  if (!request.body) return 400
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let total = 0
  let raw = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > 64) {
        await reader.cancel()
        return 413
      }
      raw += decoder.decode(value, { stream: true })
    }
    raw += decoder.decode()
  } catch {
    return 400
  } finally {
    reader.releaseLock()
  }
  return /^\s*\{\s*\}\s*$/.test(raw) ? null : 400
}

export async function POST(request: NextRequest) {
  if (!enabledOnlyInLab()) return reply(404, "unavailable")

  // Requer POST de mesma origem; nao confiar no Host informado pelo navegador.
  if (request.headers.get("origin") !== LAB_ORIGIN) return reply(403, "unavailable")
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin") return reply(403, "unavailable")

  const payloadError = await validateEmptyPayload(request)
  if (payloadError !== null) return reply(payloadError, "invalid_request")

  try {
    // A identidade vem SOMENTE do Supabase Auth; nao ha userId no payload.
    const verifiedUser = await getAtlasVerifiedUser()
    if (!verifiedUser) return reply(401, "unavailable")
    // Exigir email confirmado, nao somente email informado na sessao.
    if (!verifiedUser.email || !verifiedUser.emailConfirmedAt) {
      return reply(403, "unavailable")
    }

    const result = await prepareAndSendAtlasDeleteChallengeInLab(verifiedUser)
    if (result.status === "sent") return reply(200, "sent")
    if (result.status === "rate_limited") return reply(429, "rate_limited")
    return reply(409, "unavailable")
  } catch {
    // Nenhum segredo, email, codigo, UUID ou erro interno deve vazar ao cliente.
    return reply(503, "unavailable")
  }
}
