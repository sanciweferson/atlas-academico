// ATLAS V3.1 LAB 21R — CONFIRM-CODE: DIAGNOSTICO NAO DESTRUTIVO.
// Esta rota NAO verifica HMAC, NAO consome codigo e NAO suspende contas.
// Status 409 (not_ready) mesmo com uma entrada bem formatada e sessao valida.
// NUNCA tratar este diagnostico como confirmacao de exclusao.
import "server-only"
import { NextResponse, type NextRequest } from "next/server"
import { getAtlasVerifiedUser } from "@/lib/atlas-account-auth-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const LAB_REF = "nxqmoafbxkifzwckqxxy"
const LAB_URL = `https://${LAB_REF}.supabase.co`
const LAB_ORIGIN = "http://localhost:3001"

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  "Vary": "Cookie, Origin",
  "X-Content-Type-Options": "nosniff",
}

function reply(status: number, state: string) {
  return NextResponse.json(
    { status: state, confirmed: false, available: false },
    { status, headers: RESPONSE_HEADERS },
  )
}

function inIsolatedLab(): boolean {
  return process.env.NODE_ENV === "development" &&
    process.env.ATLAS_ACCOUNT_LAB_ENABLED === "true" &&
    process.env.ATLAS_ACCOUNT_LAB_PROJECT_REF === LAB_REF &&
    process.env.ATLAS_ACCOUNT_LAB_SUPABASE_URL === LAB_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === LAB_URL &&
    process.env.ATLAS_ACCOUNT_LAB_APP_ORIGIN === LAB_ORIGIN
}

// Limite efetivo mesmo sem Content-Length. Nunca registrar o corpo recebido.
async function readCodeOnly(request: NextRequest): Promise<number | null> {
  const mime = request.headers.get("content-type")
  if (!mime || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(mime)) return 415

  const statedLength = request.headers.get("content-length")
  if (statedLength && (!/^\d+$/.test(statedLength) || Number(statedLength) > 64)) return 413
  if (!request.body) return 400

  const reader = request.body.getReader()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let raw = ""
  let bytes = 0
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

  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch {
    return 400
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return 400
  const payload = parsed as Record<string, unknown>
  if (Object.keys(payload).length !== 1 || !Object.prototype.hasOwnProperty.call(payload, "code") ||
      typeof payload.code !== "string" || !/^\d{6}$/.test(payload.code)) return 400
  return null
}

export async function POST(request: NextRequest) {
  if (!inIsolatedLab()) return reply(404, "unavailable")
  if (request.headers.get("origin") !== LAB_ORIGIN) return reply(403, "unavailable")
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin") return reply(403, "unavailable")

  const badPayload = await readCodeOnly(request)
  if (badPayload !== null) return reply(badPayload, "invalid_request")

  try {
    const user = await getAtlasVerifiedUser()
    if (!user) return reply(401, "unavailable")
    if (!user.email || !user.emailConfirmedAt) return reply(403, "unavailable")
    // Etapa diagnostica: NAO consulta desafios nem marca confirmacao.
    return reply(409, "not_ready")
  } catch {
    return reply(503, "unavailable")
  }
}
