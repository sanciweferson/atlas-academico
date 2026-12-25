// ATLAS V3.1 — PACOTE 21T.1: recuperacao DIAGNOSTICA, SOMENTE LAB.
// Desativada por padrao. Nao consulta nem altera solicitacoes de exclusao.
// Nao valida prova recente, nao consome desafios e NAO recupera contas.
// Nenhuma chave service_role e utilizada nesta rota.
import "server-only"
import { NextResponse, type NextRequest } from "next/server"
import { getAtlasVerifiedUser } from "@/lib/atlas-account-auth-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const LAB_REF = "nxqmoafbxkifzwckqxxy"
const LAB_URL = `https://${LAB_REF}.supabase.co`
const LAB_ORIGIN = "http://localhost:3001"
const HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  "Vary": "Cookie, Origin",
  "X-Content-Type-Options": "nosniff",
}

function reply(status: number, state: string) {
  return NextResponse.json(
    { status: state, recovered: false, available: false },
    { status, headers: HEADERS },
  )
}

function enabledOnlyInLab(): boolean {
  return process.env.NODE_ENV === "development" &&
    process.env.ATLAS_ACCOUNT_LAB_ENABLED === "true" &&
    process.env.ATLAS_ACCOUNT_RECOVERY_DIAGNOSTIC_ENABLED === "true" &&
    process.env.ATLAS_ACCOUNT_LAB_PROJECT_REF === LAB_REF &&
    process.env.ATLAS_ACCOUNT_LAB_SUPABASE_URL === LAB_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === LAB_URL &&
    process.env.ATLAS_ACCOUNT_LAB_APP_ORIGIN === LAB_ORIGIN
}

// Aceita apenas {}, limitado a 64 bytes durante a leitura, inclusive quando
// Content-Length esta ausente. Nunca registra o conteudo nem identificadores.
async function validateEmptyPayload(request: NextRequest): Promise<number | null> {
  const mime = request.headers.get("content-type")
  if (!mime || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(mime)) return 415

  const length = request.headers.get("content-length")
  if (length && (!/^\d+$/.test(length) || Number(length) > 64)) return 413
  if (!request.body) return 400

  const reader = request.body.getReader()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let bytes = 0
  let raw = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > 64) {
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
  if (request.headers.get("origin") !== LAB_ORIGIN) return reply(403, "unavailable")
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin") return reply(403, "unavailable")

  const payloadError = await validateEmptyPayload(request)
  if (payloadError !== null) return reply(payloadError, "invalid_request")

  try {
    const user = await getAtlasVerifiedUser()
    if (!user) return reply(401, "unavailable")
    if (!user.email || !user.emailConfirmedAt) return reply(403, "unavailable")
    // Nenhuma consulta a status, RPC ou prova recente nesta fase.
    // Nunca interpretar este retorno como autorizacao de recuperacao.
    return reply(409, "not_ready")
  } catch {
    return reply(503, "unavailable")
  }
}
