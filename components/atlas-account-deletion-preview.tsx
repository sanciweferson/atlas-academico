"use client"

// ATLAS V3.1 LAB — 21Q: MODAL LIGADO A SEND-CODE (FLAG DO SERVIDOR INALTERADA)
// Apenas ENVIO de codigo via rota protegida no LAB; nao confirma nem exclui contas.
import { useRef, useState } from "react"
import { ShieldAlert, Trash2 } from "lucide-react"
import { useAtlasLanguage } from "@/lib/atlas-i18n"

const labels = {
  "pt-BR": {
    security: "Conta e segurança", intro: "Gerencie a segurança da sua conta no Atlas Acadêmico.",
    title: "Excluir minha conta",
    body: "Quando disponível, a exclusão exigirá confirmação de identidade por e-mail. A conta será suspensa por 30 dias, com possibilidade de recuperação durante esse prazo.",
    action: "Solicitar exclusão",
    note: "Laboratório: o envio depende de autorização no servidor. Esta tela não suspende nem exclui contas.",
    dialogTitle: "Confirmar solicitação de exclusão",
    dialogBody: "Você pode testar a solicitação do código. O servidor do laboratório ainda bloqueia o envio real até a autorização da próxima etapa.",
    close: "Cancelar", next: "Solicitar código", sendingButton: "Solicitando...",
    sending: "Verificando a solicitação no laboratório...",
    sent: "O serviço aceitou o envio. Confira o e-mail da conta de testes. Nenhuma conta foi suspensa ou excluída.",
    blocked: "O envio ainda está desativado no laboratório. Nenhuma confirmação de exclusão foi realizada.",
    rateLimited: "Limite de solicitações atingido. Aguarde antes de tentar novamente.",
    authRequired: "Faça login com a conta de testes e tente novamente.",
    failed: "Não foi possível confirmar o envio. Evite repetir a solicitação imediatamente.",
  },
  en: {
    security: "Account and security", intro: "Manage the security of your Atlas Acadêmico account.",
    title: "Delete my account",
    body: "When available, account deletion will require email identity verification. The account will be suspended for 30 days, during which recovery will be possible.",
    action: "Request account deletion",
    note: "Lab: sending requires server authorization. This page does not suspend or delete accounts.",
    dialogTitle: "Confirm account deletion request",
    dialogBody: "You can test requesting a code. The lab server still blocks actual delivery until the next step is authorized.",
    close: "Cancel", next: "Request code", sendingButton: "Requesting...",
    sending: "Checking the request in the lab...",
    sent: "The service accepted the email request. Check the test account inbox. No account was suspended or deleted.",
    blocked: "Code delivery is still disabled in the lab. No account deletion was confirmed.",
    rateLimited: "Request limit reached. Wait before trying again.",
    authRequired: "Sign in with the test account and try again.",
    failed: "Could not confirm email delivery. Avoid repeating the request immediately.",
  },
  es: {
    security: "Cuenta y seguridad", intro: "Gestiona la seguridad de tu cuenta de Atlas Acadêmico.",
    title: "Eliminar mi cuenta",
    body: "Cuando esté disponible, la eliminación requerirá verificar la identidad por correo electrónico. La cuenta se suspenderá durante 30 días y podrá recuperarse en ese plazo.",
    action: "Solicitar eliminación",
    note: "Laboratorio: el envío necesita autorización del servidor. Esta pantalla no suspende ni elimina cuentas.",
    dialogTitle: "Confirmar solicitud de eliminación",
    dialogBody: "Puedes probar la solicitud del código. El servidor del laboratorio aún bloquea el envío real hasta su autorización.",
    close: "Cancelar", next: "Solicitar código", sendingButton: "Solicitando...",
    sending: "Comprobando la solicitud en el laboratorio...",
    sent: "El servicio aceptó el envío. Revisa el correo de la cuenta de prueba. Ninguna cuenta fue suspendida ni eliminada.",
    blocked: "El envío de códigos sigue desactivado en el laboratorio. No se confirmó ninguna eliminación.",
    rateLimited: "Se alcanzó el límite de solicitudes. Espera antes de volver a intentar.",
    authRequired: "Inicia sesión con la cuenta de prueba e inténtalo de nuevo.",
    failed: "No se pudo confirmar el envío. Evita repetir la solicitud inmediatamente.",
  },
} as const

type SendPhase = "idle" | "sending" | "sent" | "blocked" | "rateLimited" | "authRequired" | "failed"

export default function AtlasAccountDeletionPreview() {
  const { language } = useAtlasLanguage()
  const copy = labels[language]
  const dialogRef = useRef<HTMLDialogElement>(null)
  const busyRef = useRef(false)
  const [phase, setPhase] = useState<SendPhase>("idle")

  async function requestCode(): Promise<void> {
    if (busyRef.current || phase === "sent") return
    // Protecao adicional de interface; a seguranca real esta na API.
    if (window.location.origin !== "http://localhost:3001") {
      setPhase("blocked")
      return
    }
    busyRef.current = true
    setPhase("sending")
    try {
      const response = await fetch("/api/account/deletion/send-code", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store",
      })
      if (response.status === 200) {
        const payload: unknown = await response.json().catch(() => null)
        if (payload && typeof payload === "object" && "status" in payload && payload.status === "sent") {
          setPhase("sent")
        } else {
          setPhase("failed")
        }
      } else if (response.status === 404) {
        setPhase("blocked")
      } else if (response.status === 429) {
        setPhase("rateLimited")
      } else if (response.status === 401) {
        setPhase("authRequired")
      } else {
        setPhase("failed")
      }
    } catch {
      setPhase("failed")
    } finally {
      busyRef.current = false
    }
  }

  return (
    <section className="atlas-v31-account-delete-preview" aria-labelledby="atlas-v31-account-delete-preview-title">
      <div className="atlas-v31-account-delete-preview-heading">
        <ShieldAlert size={22} aria-hidden="true" />
        <div>
          <h2 id="atlas-v31-account-delete-preview-title">{copy.security}</h2>
          <p>{copy.intro}</p>
        </div>
      </div>
      <div className="atlas-v31-account-delete-preview-danger">
        <h3><Trash2 size={18} aria-hidden="true" /> {copy.title}</h3>
        <p>{copy.body}</p>
        <button type="button" onClick={() => { setPhase("idle"); dialogRef.current?.showModal() }}
          aria-haspopup="dialog" aria-controls="atlas-v31-delete-dialog"
          aria-describedby="atlas-v31-account-delete-preview-note">
          {copy.action}
        </button>
        <p className="atlas-v31-account-delete-preview-note" id="atlas-v31-account-delete-preview-note">
          {copy.note}
        </p>
      </div>
      <dialog ref={dialogRef} id="atlas-v31-delete-dialog"
        className="atlas-v31-delete-dialog"
        onCancel={(event) => { if (busyRef.current) event.preventDefault() }}
        aria-labelledby="atlas-v31-delete-dialog-title"
        aria-describedby="atlas-v31-delete-dialog-description">
        <div className="atlas-v31-delete-dialog-content">
          <h3 id="atlas-v31-delete-dialog-title">{copy.dialogTitle}</h3>
          <p id="atlas-v31-delete-dialog-description">{copy.dialogBody}</p>
          <p role="status" aria-live="polite" aria-atomic="true">{phase === "idle" ? "" : copy[phase]}</p>
          <div className="atlas-v31-delete-dialog-actions">
            <form method="dialog"><button type="submit" disabled={phase === "sending"}>{copy.close}</button></form>
            <button type="button" disabled={phase === "sending" || phase === "sent"}
              onClick={() => { void requestCode() }}>
              {phase === "sending" ? copy.sendingButton : copy.next}
            </button>
          </div>
        </div>
      </dialog>
    </section>
  )
}
