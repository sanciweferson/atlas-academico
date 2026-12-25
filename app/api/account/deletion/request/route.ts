// ATLAS V3.1 — PACOTE 21N: POST de diagnostico, SOMENTE LEITURA.
// Nao envia email, nao consome cota, nao cria solicitacao e nao suspende contas.
import "server-only"
import { NextResponse, type NextRequest } from "next/server"
import { getAtlasVerifiedUser } from "@/lib/atlas-account-auth-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  "Vary": "Cookie, Origin",
  "X-Content-Type-Options": "nosniff",
}

function fail(status: number) {
  return NextResponse.json({ available: false }, { status, headers: RESPONSE_HEADERS })
}

function safeLabConfiguration(): { origin: string } | null {
  // Protecao de configuracao, nao prova criptografica do projeto de destino.
  // Nao habilitar com URL de producao ou chave administrativa neste estágio.
  const ref = process.env.ATLAS_ACCOUNT_LAB_PROJECT_REF
  const labUrl = process.env.ATLAS_ACCOUNT_LAB_SUPABASE_URL
  const appSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const originText = process.env.ATLAS_ACCOUNT_LAB_APP_ORIGIN
  if (process.env.ATLAS_ACCOUNT_LAB_ENABLED !== "true" ||
      process.env.ATLAS_ACCOUNT_REQUEST_DIAGNOSTIC_ENABLED !== "true" ||
      !ref || !/^[a-z0-9]{20}$/.test(ref) ||
      labUrl !== `https://${ref}.supabase.co` ||
      appSupabaseUrl !== labUrl || !originText) return null

  try {
    const parsed = new URL(originText)
    // 21N.1: origem HTTP local permitida apenas no desenvolvimento isolado.
    // Em producao/preview, permanece obrigatorio HTTPS.
    const localDevOrigin = process.env.NODE_ENV === "development" &&
      ref === "nxqmoafbxkifzwckqxxy" &&
      originText === "http://localhost:3001" &&
      parsed.origin === "http://localhost:3001"
    const securePublicOrigin = parsed.protocol === "https:" &&
      parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1"
    if ((!localDevOrigin && !securePublicOrigin) ||
        parsed.username || parsed.password || parsed.pathname !== "/" ||
        parsed.search || parsed.hash || parsed.origin !== originText) return null
    return { origin: parsed.origin }
  } catch {
    return null
  }
}

export async function POST(request: NextRequest) {
  const lab = safeLabConfiguration()
  if (!lab) return fail(404)

  // Origin e obrigatorio; nao reconstruir a origem confiavel a partir do Host
  // ou de cabecalhos encaminhados pelo cliente.
  if (request.headers.get("origin") !== lab.origin) return fail(403)
  const fetchSite = request.headers.get("sec-fetch-site")
  if (fetchSite && fetchSite !== "same-origin") return fail(403)

  // JSON estrito; nao aceitamos userId, requestId ou qualquer dado do navegador.
  const contentType = request.headers.get("content-type")
  if (!contentType || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(contentType)) {
    return fail(415)
  }
  const length = request.headers.get("content-length")
  if (length && (!/^\d+$/.test(length) || Number(length) > 64)) return fail(413)

  let raw: string
  try {
    raw = await request.text()
  } catch {
    return fail(400)
  }
  if (Buffer.byteLength(raw, "utf8") > 64) return fail(413)
  // Somente {} (com espacos opcionais). Nenhum dado de usuario e aceito.
  if (!/^\s*\{\s*\}\s*$/.test(raw)) return fail(400)

  try {
    const user = await getAtlasVerifiedUser()
    if (!user) return fail(401)
    // Diagnostico sem dados pessoais e sem efeitos colaterais de negocio.
    return NextResponse.json(
      { authenticated: true, diagnostic: true, available: false },
      { status: 200, headers: RESPONSE_HEADERS },
    )
  } catch {
    return fail(503)
  }
}
