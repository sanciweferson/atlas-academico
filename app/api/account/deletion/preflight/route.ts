// ATLAS V3.1 — PACOTE 21L: preflight autenticado, SOMENTE LEITURA.
// Não gera códigos, não chama service_role, não altera banco, não envia e-mails.
// Não ativar exclusão a partir desta resposta. Falha fechada por padrão.
import { NextResponse } from "next/server"
import { getAtlasVerifiedUser } from "@/lib/atlas-account-auth-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  "Vary": "Cookie",
  "X-Content-Type-Options": "nosniff",
}

function inIsolatedLab(): boolean {
  const enabled = process.env.ATLAS_ACCOUNT_LAB_ENABLED === "true"
  const ref = process.env.ATLAS_ACCOUNT_LAB_PROJECT_REF
  const labUrl = process.env.ATLAS_ACCOUNT_LAB_SUPABASE_URL
  const appUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  // Uma habilitação explícita, URL canônica e correspondência obrigatória.
  // Essa checagem não substitui a revisão humana do ref e das credenciais.
  return enabled && typeof ref === "string" && /^[a-z0-9]{20}$/.test(ref) &&
    labUrl === `https://${ref}.supabase.co` && appUrl === labUrl
}

export async function GET() {
  // A rota não faz nenhuma consulta ao banco de produção quando o lab está inativo.
  if (!inIsolatedLab()) {
    return NextResponse.json({ available: false }, { status: 404, headers: HEADERS })
  }

  try {
    const user = await getAtlasVerifiedUser()
    if (!user) {
      return NextResponse.json({ authenticated: false, available: false }, { status: 401, headers: HEADERS })
    }
    // Sem identificador, endereço de e-mail ou token no corpo da resposta.
    // available=false: enviar e-mail, confirmação e exclusão ainda NÃO ativados.
    return NextResponse.json({ authenticated: true, available: false }, { status: 200, headers: HEADERS })
  } catch {
    return NextResponse.json({ available: false, error: "Falha na verificação de sessão." },
      { status: 503, headers: HEADERS })
  }
}
