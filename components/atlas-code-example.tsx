"use client"

import { useEffect, useState } from "react"
import { Check, ClipboardCopy, FileCode2 } from "lucide-react"
import styles from "./atlas-code-example.module.css"

type Language = "html" | "javascript" | "plain"

type Props = {
  source: string
  language?: Language
  label?: string
}

// Return React text nodes, never HTML strings: lesson content cannot inject markup.
function colorizeHtmlLine(line: string, key: number) {
  const fragments: React.ReactNode[] = []
  const token = /(<!--.*?(?:-->|$))|(<!DOCTYPE[^>]*>?)|(<\/?[a-zA-Z][^>]*>?)/gi
  let last = 0
  let match: RegExpExecArray | null
  let part = 0
  while ((match = token.exec(line)) !== null) {
    if (match.index > last) fragments.push(line.slice(last, match.index))
    const chunk = match[0]
    if (match[1]) fragments.push(<span className={styles.comment} key={`${key}-c-${part++}`}>{chunk}</span>)
    else if (match[2]) fragments.push(<span className={styles.doctype} key={`${key}-d-${part++}`}>{chunk}</span>)
    else {
      const tag = /^(<\/?)([\w:-]+)([\s\S]*?)(\/?>)$/.exec(chunk)
      if (!tag) fragments.push(chunk)
      else {
        fragments.push(<span className={styles.punctuation} key={`${key}-p-${part++}`}>{tag[1]}</span>)
        fragments.push(<span className={styles.tag} key={`${key}-t-${part++}`}>{tag[2]}</span>)
        const attrs = tag[3]
        const attrToken = /(\s+)([\w:-]+)(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+)/g
        let pos = 0
        let attribute: RegExpExecArray | null
        while ((attribute = attrToken.exec(attrs)) !== null) {
          if (attribute.index > pos) fragments.push(attrs.slice(pos, attribute.index))
          fragments.push(attribute[1])
          fragments.push(<span className={styles.attribute} key={`${key}-a-${part++}`}>{attribute[2]}</span>)
          fragments.push(attribute[3])
          fragments.push(<span className={styles.string} key={`${key}-s-${part++}`}>{attribute[4]}</span>)
          pos = attribute.index + attribute[0].length
        }
        if (pos < attrs.length) fragments.push(attrs.slice(pos))
        fragments.push(<span className={styles.punctuation} key={`${key}-e-${part++}`}>{tag[4]}</span>)
      }
    }
    last = token.lastIndex
  }
  if (last < line.length) fragments.push(line.slice(last))
  return fragments.length ? fragments : line
}

// Os três primeiros exemplos de HTML são mistos: marcação, explicações e árvores DOM.
// Mantemos o material original nos JSON; a versão exibida/copiada comenta apenas
// as linhas didáticas que não devem virar texto na página HTML.
type HtmlExample = "recipe" | "dom" | "document" | null
function exampleType(source: string): HtmlExample {
  if (source.startsWith("<!-- Passo 1: título e parágrafo -->")) return "recipe"
  if (source.startsWith("=== 1. HTML-fonte e a árvore (DOM) ===")) return "dom"
  if (source.startsWith("<!-- Esqueleto mínimo de um documento HTML -->")) return "document"
  return null
}

function comment(line: string) {
  // Evita fechar comentários HTML prematuramente com conteúdo eventual.
  return `<!-- ${line.replace(/-->/g, "-- >").replace(/<!--/g, "< !--")} -->`
}

function prepareHtml(source: string, kind: HtmlExample): { copy: string; preview: string } {
  const normalized = source.replace(/\r\n?/g, "\n")
  if (!kind) return { copy: normalized, preview: /<\/?[a-z][\s>]/i.test(normalized) ? normalized : "" }
  if (kind === "recipe") {
    const cut = normalized.indexOf("<!-- Anatomia de um elemento:")
    const preview = (cut >= 0 ? normalized.slice(0, cut) : normalized).trim()
    const lines = normalized.split("\n")
    let demo = false
    const copy = lines.map((line) => {
      if (line.startsWith("<!-- Incorreto:") || line.startsWith("<!-- Correto:")) {
        demo = true
        return line
      }
      if (demo && /^\s*<(?:p|h1)\b/.test(line)) return comment(line)
      return line
    }).join("\n")
    return { copy, preview }
  }
  if (kind === "dom") {
    const fragment = /<main>[\s\S]*?<\/main>/.exec(normalized)?.[0] ?? ""
    const copy = normalized.split("\n").map(line => {
      if (!line.trim()) return line
      if (/^\s*<(?:\/?main|\/?h1|\/?p)(?:\s|>)/.test(line)) return line
      return comment(line)
    }).join("\n")
    return { copy, preview: fragment }
  }
  const end = normalized.indexOf("</html>")
  const full = end >= 0 ? normalized.slice(0, end + "</html>".length) : ""
  const preview = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(full)?.[1] ?? ""
  // O último documento é intencionalmente incorreto: mantê-lo como exemplo,
  // mas comentado, para não produzir uma segunda árvore HTML ao copiar.
  const marker = "<!-- Incorreto:"
  const at = normalized.indexOf(marker, end >= 0 ? end : 0)
  if (at < 0) return { copy: normalized, preview }
  const head = normalized.slice(0, at)
  const tail = normalized.slice(at).split("\n").map(line => {
    if (/^\s*<(?:\/?html|\/?head|\/?h1)(?:\s|>)/.test(line)) return comment(line)
    return line
  }).join("\n")
  return { copy: head + tail, preview }
}

const previewCss = `
  :root { color-scheme: light; }
  *, *::before, *::after { box-sizing: border-box; }
  body { background:#f6f8fc; color:#1f2937; margin:0; padding:20px;
    font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif; }
  h1 { color:#174ea6; font-size:1.65rem; margin:0 0 12px; }
  h2 { color:#0f766e; font-size:1.2rem; margin:16px 0 8px; }
  p { margin:9px 0; }
  main, article, section { background:#fff; border:1px solid #dde5ef;
    padding:16px; border-radius:12px; }
  header { padding:16px; color:#fff; background:#ea580c; border-radius:10px 10px 0 0; }
  header h1 { color:#fff; }
  footer { background:#e5e7eb; color:#475569; padding:10px 16px; }
  a { color:#1d4ed8; text-underline-offset:3px; }
  ul,ol { padding-left:24px; }
  li { margin:5px 0; }
  table { border-collapse:collapse; background:#fff; }
  td,th { border:1px solid #94a3b8; padding:8px 12px; }
`

// Somente elementos HTML de apresentação. Nenhum atributo executável é copiado.
// A lista é propositalmente restrita; o código original permanece disponível para copiar.
const previewTags = new Set([
  "a", "abbr", "article", "aside", "b", "blockquote", "br", "button", "caption",
  "cite", "code", "dd", "del", "details", "dfn", "div", "dl", "dt", "em",
  "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4",
  "h5", "h6", "header", "hr", "i", "img", "input", "ins", "kbd", "label",
  "legend", "li", "main", "mark", "nav", "ol", "optgroup", "option", "output",
  "p", "pre", "q", "s", "samp", "section", "select", "small", "span", "strong",
  "sub", "summary", "sup", "table", "tbody", "td", "textarea", "tfoot", "th",
  "thead", "time", "tr", "u", "ul", "var"
])
const dropEntirely = new Set([
  "script", "style", "iframe", "object", "embed", "svg", "math", "link", "meta",
  "base", "template", "noscript", "portal", "frame", "frameset", "audio", "video", "source", "track"
])
const safeAttributes = new Set([
  "alt", "autocomplete", "checked", "class", "colspan", "datetime", "dir", "disabled",
  "for", "height", "id", "lang", "max", "maxlength", "min", "minlength", "multiple",
  "name", "open", "placeholder", "readonly", "required", "role", "rowspan", "scope",
  "selected", "size", "step", "title", "type", "value", "width"
])

function safeImageData(value: string): boolean {
  // Não libera http(s), javascript:, blob:, arquivos locais ou SVG inline.
  return value.length <= 16000 && /^data:image\/(?:svg\+xml|png|jpeg|gif|webp);?(?:base64,|,)/i.test(value)
}

function buildSafePreview(fragment: string, styled: boolean): string {
  // Executado somente no navegador, dentro do efeito abaixo.
  const parsed = new DOMParser().parseFromString(fragment, "text/html")
  const output = document.implementation.createHTMLDocument("Prévia Atlas")

  function sanitize(node: Node): Node | null {
    if (node.nodeType === Node.TEXT_NODE) return output.createTextNode(node.textContent ?? "")
    if (node.nodeType !== Node.ELEMENT_NODE) return null
    const original = node as Element
    const name = original.localName.toLowerCase()
    if (dropEntirely.has(name)) return null
    if (!previewTags.has(name)) {
      // Elementos desconhecidos não chegam ao iframe: conservamos apenas seu texto.
      return output.createTextNode(original.textContent ?? "")
    }
    const clean = output.createElement(name)
    for (const attr of Array.from(original.attributes)) {
      const key = attr.name.toLowerCase()
      if (key === "src" && name === "img" && safeImageData(attr.value)) {
        clean.setAttribute("src", attr.value)
      } else if (safeAttributes.has(key) || /^aria-[a-z0-9-]+$/.test(key)) {
        clean.setAttribute(key, attr.value)
      }
      // href, action, formaction, srcset, on*, style e outros atributos ativos não entram.
    }
    if (["input", "select", "textarea", "button", "option", "optgroup"].includes(name)) {
      clean.setAttribute("disabled", "")
    }
    // Um <form> continua visível, mas sem destino nem controles acionáveis.
    for (const child of Array.from(original.childNodes)) {
      const safe = sanitize(child)
      if (safe) clean.appendChild(safe)
    }
    return clean
  }

  const container = output.createElement("div")
  for (const child of Array.from(parsed.body.childNodes)) {
    const safe = sanitize(child)
    if (safe) container.appendChild(safe)
  }
  const css = styled ? previewCss : `:root { color-scheme: light; } body { margin: 12px; background: white; color: black; }`
  // CSP deve ser declarada antes dos estilos e da marcação de origem.
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'none'; connect-src 'none'; font-src 'none'; media-src 'none'; form-action 'none'; base-uri 'none'">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>${css}</style></head><body>${container.innerHTML}</body></html>`
}


// Colorização visual simples de JavaScript, sem avaliar o código nem inserir HTML.
// O estado normal do exemplo HTML e o pseudocódigo de C00 permanecem inalterados.
const jsKeywords = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while",
  "do", "switch", "case", "break", "continue", "new", "class", "extends",
  "this", "super", "import", "export", "default", "from", "as", "async", "await",
  "try", "catch", "finally", "throw", "typeof", "instanceof", "in", "of", "void",
  "delete", "yield", "static", "get", "set"
])
const jsLiterals = new Set(["true", "false", "null", "undefined", "NaN", "Infinity"])
const jsGlobals = new Set([
  "console", "document", "window", "globalThis", "Math", "Array", "Object", "JSON",
  "String", "Number", "Boolean", "Promise", "Set", "Map", "Date", "Error",
  "fetch", "setTimeout", "clearTimeout"
])
const jsParts = /\/\/[^\n]*|\/\*.*?(?:\*\/|$)|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b|=>|===|!==|==|!=|<=|>=|&&|\|\||\?\?|[+\-*/%=<>!?:]/g

function looksLikeJavaScript(source: string): boolean {
  return /\b(?:const|let|var|function|class|import|export|async|await|console|document|window)\b/.test(source)
}

function colorizeJavaScriptLine(line: string, index: number): React.ReactNode[] | string {
  const result: React.ReactNode[] = []
  let last = 0
  let token: RegExpExecArray | null
  let part = 0
  // Regex nova a cada linha, impedindo que lastIndex vaze entre exemplos.
  const lexer = new RegExp(jsParts.source, "g")
  while ((token = lexer.exec(line)) !== null) {
    const value = token[0]
    if (token.index > last) result.push(line.slice(last, token.index))
    let style: string | undefined
    if (value.startsWith("//") || value.startsWith("/*")) style = styles.jsComment
    else if (/^["'`]/.test(value)) style = styles.jsString
    else if (/^\d/.test(value) || jsLiterals.has(value)) style = styles.jsNumber
    else if (jsKeywords.has(value)) style = styles.jsKeyword
    else if (jsGlobals.has(value)) style = styles.jsBuiltin
    else if (/^[A-Za-z_$]/.test(value) && /^\s*\(/.test(line.slice(lexer.lastIndex))) style = styles.jsFunction
    else if (/^(?:=>|===|!==|==|!=|<=|>=|&&|\|\||\?\?|[+\-*/%=<>!?:])$/.test(value)) style = styles.jsOperator
    result.push(style ? <span key={`${index}-js-${part++}`} className={style}>{value}</span> : value)
    last = lexer.lastIndex
  }
  if (last < line.length) result.push(line.slice(last))
  return result.length ? result : line || " "
}

export default function AtlasCodeExample({ source, language = "plain", label }: Props) {
  const [message, setMessage] = useState("")
  const [styledPreview, setStyledPreview] = useState(true)
  const [previewDocument, setPreviewDocument] = useState("")
  const javascript = language === "javascript" || (language === "plain" && looksLikeJavaScript(source))
  const prepared = language === "html" ? prepareHtml(source, exampleType(source)) : { copy: source, preview: "" }
  const lines = prepared.copy.replace(/\r\n?/g, "\n").split("\n")
  useEffect(() => {
    if (!prepared.preview) {
      setPreviewDocument("")
      return
    }
    setPreviewDocument(buildSafePreview(prepared.preview, styledPreview))
  }, [prepared.preview, styledPreview])

  async function copyCode() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(prepared.copy)
      } else {
        const temporary = document.createElement("textarea")
        temporary.value = prepared.copy
        temporary.style.position = "fixed"
        temporary.style.left = "-9999px"
        document.body.appendChild(temporary)
        try {
          temporary.select()
          if (!document.execCommand("copy")) throw new Error("Copy unavailable")
        } finally {
          temporary.remove()
        }
      }
      setMessage("Código copiado!")
    } catch {
      setMessage("Não foi possível copiar. Selecione o código manualmente.")
    }
  }

  return (
    <div className={styles.box}>
      <div className={styles.header}>
        <span className={styles.heading}><FileCode2 size={16} aria-hidden="true" />{javascript && (!label || label === "Código — exemplo didático") ? "JavaScript — exemplo didático" : label ?? (language === "html" ? "HTML — exemplo didático" : "Código — exemplo didático")}</span>
        <button type="button" className={styles.copy} onClick={copyCode} aria-label="Copiar código do exemplo">
          {message === "Código copiado!" ? <Check size={16} aria-hidden="true" /> : <ClipboardCopy size={16} aria-hidden="true" />}
          <span>Copiar código</span>
        </button>
      </div>
      <div className={styles.status} role="status" aria-live="polite">{message}</div>
      <pre className={styles.pre} tabIndex={0} aria-label="Código do exemplo; role horizontalmente para ler linhas longas"><code>{lines.map((line, index) => (
        <span className={styles.line} key={index}>
          <span className={styles.gutter} aria-hidden="true">{index + 1}</span>
          <span className={styles.content}>{language === "html" ? colorizeHtmlLine(line, index) : javascript ? colorizeJavaScriptLine(line, index) : line || " "}</span>
        </span>
      ))}</code></pre>
      {prepared.preview && <section className={styles.previewSection} aria-label="Prévia visual do HTML">
        <div className={styles.previewHeader}>
          <strong>Prévia visual</strong>
          <div className={styles.previewControls} role="group" aria-label="Aparência da prévia">
            <button type="button" aria-pressed={!styledPreview} onClick={() => setStyledPreview(false)}>HTML padrão</button>
            <button type="button" aria-pressed={styledPreview} onClick={() => setStyledPreview(true)}>Com CSS</button>
          </div>
          <span>Links inativos • formulários desativados • scripts bloqueados</span>
        </div>
        <iframe
          className={styles.previewFrame}
          title="Resultado visual ilustrativo do código HTML"
          sandbox=""
          referrerPolicy="no-referrer"
          loading="lazy"
          srcDoc={previewDocument}
        />
        <p className={styles.previewHint}>A prévia usa estilos didáticos para facilitar a visualização; não representa o CSS da sua página.</p>
      </section>}
    </div>
  )
}


/** Separa a demonstração HTML das instruções da Aula M02-0-0. */
export function AtlasHtmlExerciseGuide({ source }: { source: string }) {
  const match = /<!DOCTYPE html>[\s\S]*?<\/html>/i.exec(source)
  if (!match) return <p>{source}</p>
  const before = source.slice(0, match.index).trim()
  const after = source.slice(match.index + match[0].length).trim()
  return <div className={styles.exerciseGuide}>
    {before && <p>{before}</p>}
    <AtlasCodeExample source={match[0]} language="html" label="marcacao.html — código para praticar" />
    {after && <p>{after}</p>}
  </div>
}
