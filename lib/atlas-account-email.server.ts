// ATLAS V3.1 — PACOTE 21H: adaptador de e-mail transacional, SOMENTE SERVIDOR.
// Nao importar em componentes client-side. Nao existe rota de envio neste pacote.
// Requer credenciais exclusivas do ambiente de testes antes de ser utilizado.
import "server-only"

const RESEND_ENDPOINT = "https://api.resend.com/emails"
const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type AtlasDeleteCodeEmail = {
  to: string
  code: string
  requestId: string
}

/**
 * So chamar apos gravar o desafio no banco e validar a sessao do usuario.
 * Nao marca o desafio como enviado: o chamador deve tratar falhas e repeticoes.
 * NUNCA expor codigo, email, chave ou resposta integral do provedor em logs.
 */
export async function sendAtlasDeleteCodeEmail({
  to,
  code,
  requestId,
}: AtlasDeleteCodeEmail): Promise<{ providerMessageId: string }> {
  if (!EMAIL_PATTERN.test(to) || to.length > 254 || !/^\d{6}$/.test(code) || !UUID_PATTERN.test(requestId)) {
    throw new Error("Parametros de envio invalidos")
  }

  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.ATLAS_ACCOUNT_EMAIL_FROM
  if (!apiKey || !apiKey.startsWith("re_") || !from || !EMAIL_PATTERN.test(from) || from.length > 254) {
    throw new Error("Provedor de e-mail de confirmacao nao configurado")
  }

  // Um mesmo requestId identifica uma tentativa de entrega. Reenvios reais
  // exigirao um novo desafio e uma politica propria de rate limiting.
  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `atlas-delete-${requestId}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Atlas Academico — codigo de confirmacao",
      text: `Recebemos um pedido para excluir sua conta do Atlas Academico.\n\nSeu codigo: ${code}\n\nValidade: 10 minutos.\n\nSe voce nao fez essa solicitacao, ignore este e-mail. Nunca compartilhe este codigo.`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  })

  if (!response.ok) {
    // Nao propagar o corpo do provedor, que pode conter dados confidenciais.
    throw new Error("Falha no envio do codigo de confirmacao")
  }
  const data: unknown = await response.json()
  if (!data || typeof data !== "object" || !("id" in data) || typeof data.id !== "string" || !data.id) {
    throw new Error("Resposta inesperada do provedor de e-mail")
  }
  return { providerMessageId: data.id }
}
