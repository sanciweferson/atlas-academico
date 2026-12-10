"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Check, ClipboardCopy, Code2, Eye, RotateCcw } from "lucide-react"
import AtlasCodeExample from "./atlas-code-example"
import styles from "./atlas-code-playground.module.css"

type PlaygroundLanguage = "html" | "css"
type Props = { source: string; language: PlaygroundLanguage; lessonId: string }

const SAMPLE_HTML = `<main class="exemplo">
  <h1>Exemplo de interface</h1>
  <p>Este parágrafo recebe o estilo CSS.</p>
  <p class="alerta">Um aviso usando a classe alerta.</p>
  <p id="mensagem">Uma mensagem usando um ID.</p>
  <button class="botao" type="button">Botão demonstrativo</button>
</main>`

const SAMPLE_CSS = `/* CSS demonstrativo para visualizar a marcação */
body { font-family: system-ui, sans-serif; }
h1 { color: #2563eb; font-size: 1.6rem; }
p { line-height: 1.6; }
.exemplo { max-width: 680px; margin: auto; }
.alerta { color: #b45309; }`

// As três primeiras aulas usam blocos didáticos mistos (HTML, explicação e DOM).
// A fonte original permanece acessível abaixo dos painéis, sem mudança no JSON.
function extractHtmlSnippet(source: string): string {
  const text = source.replace(/\r\n?/g, "\n")
  if (text.startsWith("<!-- Passo 1: título e parágrafo -->")) {
    return text.split("<!-- Anatomia de um elemento:")[0].trim()
  }
  if (text.startsWith("=== 1. HTML-fonte e a árvore (DOM) ===")) {
    return /<main>[\s\S]*?<\/main>/.exec(text)?.[0] ?? "<main><p>Exemplo DOM</p></main>"
  }
  if (text.startsWith("<!-- Esqueleto mínimo de um documento HTML -->")) {
    const end = text.indexOf("</html>")
    if (end >= 0) return text.slice(0, end + 7)
  }
  return text
}

function highlightHtml(code: string): ReactNode[] {
  if (code.length > 30000) return [code]
  const parts: ReactNode[] = []
  let key = 0
  const append = (value: string, style?: string) => {
    if (value) parts.push(style ? <span className={style} key={key++}>{value}</span> : value)
  }
  let i = 0
  while (i < code.length) {
    const start = code.indexOf("<", i)
    if (start < 0) { append(code.slice(i)); break }
    append(code.slice(i, start))
    if (code.startsWith("<!--", start)) {
      const end = code.indexOf("-->", start + 4)
      const next = end < 0 ? code.length : end + 3
      append(code.slice(start, next), styles.comment)
      i = next
      continue
    }
    if (code.startsWith("<!", start)) {
      const end = code.indexOf(">", start + 2)
      const next = end < 0 ? code.length : end + 1
      append(code.slice(start, next), styles.keyword)
      i = next
      continue
    }
    const opening = /^<(\/?)([a-zA-Z][\w:-]*)/.exec(code.slice(start))
    if (!opening) { append("<"); i = start + 1; continue }
    append("<" + opening[1], styles.punctuation)
    append(opening[2], styles.htmlTag)
    let end = start + opening[0].length
    let quote = ""
    while (end < code.length) {
      const char = code[end]
      if (quote) { if (char === quote) quote = "" }
      else if (char === "'" || char === '"') quote = char
      else if (char === ">") break
      end++
    }
    const attrs = code.slice(start + opening[0].length, end)
    const chunks = attrs.match(/\s+|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|[^\s"'=\/>]+|[=\/]|./g) ?? []
    let isValue = false
    let attribute = ""
    for (const chunk of chunks) {
      if (/^\s+$/.test(chunk)) { append(chunk); continue }
      if (chunk === "=" || chunk === "/") {
        append(chunk, styles.punctuation)
        if (chunk === "=") isValue = true
      } else if (isValue) {
        append(chunk, attribute === "id" || attribute === "class" ? styles.htmlSpecial : styles.string)
        isValue = false
      } else {
        attribute = chunk.toLowerCase()
        append(chunk, attribute === "id" || attribute === "class" ? styles.htmlAttributeSpecial : styles.htmlAttribute)
      }
    }
    if (end < code.length) append(">", styles.punctuation)
    i = end < code.length ? end + 1 : end
  }
  return parts
}

const cssTokens = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|@[a-zA-Z_-][\w-]*|#[0-9a-fA-F]{3,8}(?![0-9a-fA-F])|(?:--[a-zA-Z_-][\w-]*|[a-zA-Z_-][\w-]*)(?=\s*:)|::?[a-zA-Z_-][\w-]*|\.[a-zA-Z_-][\w-]*|#[a-zA-Z_-][\w-]*|-?(?:\d+(?:\.\d+)?|\.\d+)(?:%|px|rem|em|vh|vw|svh|lvh|dvh|vmin|vmax|ch|ex|fr|deg|ms|s)?(?![\w-])|[a-zA-Z_-][\w-]*(?=\s*\()|!?important\b|[{};:(),]/g

function highlightCss(code: string): ReactNode[] {
  if (code.length > 30000) return [code]
  const parts: ReactNode[] = []
  let last = 0
  for (const hit of code.matchAll(cssTokens)) {
    const start = hit.index ?? 0
    if (start > last) parts.push(code.slice(last, start))
    const token = hit[0]
    const after = code.slice(start + token.length)
    let type = styles.cssSelector
    if (token.startsWith("/*")) type = styles.comment
    else if (token.startsWith("'") || token.startsWith('"')) type = styles.string
    else if (token.startsWith("@")) type = styles.keyword
    else if (/^#[0-9a-fA-F]{3,8}$/.test(token)) type = styles.cssValue
    else if (/^(?:--[a-zA-Z_-][\w-]*|[a-zA-Z_-][\w-]*)$/.test(token) && /^\s*:/.test(after)) type = styles.cssProperty
    else if (/^-?(?:\d|\.\d)/.test(token)) type = styles.cssValue
    else if (/^(?:var|calc|min|max|clamp|rgb|rgba|hsl|hsla|oklch|url|linear-gradient|color-mix)$/i.test(token)) type = styles.cssFunction
    else if (/^[{};:(),]$/.test(token)) type = styles.punctuation
    parts.push(<span className={type} key={start}>{token}</span>)
    last = start + token.length
  }
  if (last < code.length) parts.push(code.slice(last))
  return parts
}

const allowedTags = new Set([
  "main", "section", "article", "header", "footer", "nav", "aside", "div", "span",
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "br", "hr", "strong", "b",
  "em", "i", "small", "mark", "code", "pre", "blockquote", "q", "a", "ul", "ol", "li",
  "table", "thead", "tbody", "tfoot", "tr", "td", "th", "caption", "figure", "figcaption",
  "form", "fieldset", "legend", "label", "input", "textarea", "select", "option", "button",
  "details", "summary", "dl", "dt", "dd", "time", "sup", "sub"
])
const forbiddenTags = new Set([
  "script", "style", "iframe", "object", "embed", "link", "svg", "math", "base", "meta",
  "template", "noscript", "audio", "video", "img", "source", "picture", "portal"
])
const allowedAttrs = new Set([
  "id", "class", "title", "lang", "dir", "role", "type", "name", "value", "placeholder",
  "colspan", "rowspan", "scope", "for", "disabled", "checked", "selected", "readonly",
  "width", "height", "min", "max", "step"
])

function buildPreview(html: string, css: string): string {
  const input = new DOMParser().parseFromString(html, "text/html")
  const cleanDoc = document.implementation.createHTMLDocument("Prévia isolada Atlas")
  function sanitize(node: Node): Node | null {
    if (node.nodeType === Node.TEXT_NODE) return cleanDoc.createTextNode(node.textContent ?? "")
    if (node.nodeType !== Node.ELEMENT_NODE) return null
    const element = node as Element
    const tag = element.localName.toLowerCase()
    if (forbiddenTags.has(tag)) return null
    if (!allowedTags.has(tag)) return cleanDoc.createTextNode(element.textContent ?? "")
    const clean = cleanDoc.createElement(tag)
    for (const attr of Array.from(element.attributes)) {
      const key = attr.name.toLowerCase()
      if (allowedAttrs.has(key) || /^aria-[\w-]+$/.test(key)) clean.setAttribute(key, attr.value)
    }
    if (["input", "textarea", "select", "button", "option"].includes(tag)) clean.setAttribute("disabled", "")
    for (const child of Array.from(element.childNodes)) {
      const accepted = sanitize(child)
      if (accepted) clean.appendChild(accepted)
    }
    return clean
  }
  const container = cleanDoc.createElement("div")
  for (const child of Array.from(input.body.childNodes)) {
    const accepted = sanitize(child)
    if (accepted) container.appendChild(accepted)
  }
  // Neutraliza fechamento de <style> e qualquer outra marcação dentro do CSS.
  const safeCss = css.replace(/</g, "\\3C ")
  const baseCss = ":root{color-scheme:light}*,*::before,*::after{box-sizing:border-box}body{margin:0;padding:18px;background:#f8fafc;color:#172033;font:16px/1.5 system-ui,sans-serif}"
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; connect-src 'none'; img-src 'none'; font-src 'none'; media-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"><style>${baseCss}\n${safeCss}</style></head><body>${container.innerHTML}</body></html>`
}

function CodePanel({ language, value, onChange, copy, label }: {
  language: PlaygroundLanguage
  value: string
  onChange: (value: string) => void
  copy: () => void
  label: string
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  const colors = useRef<HTMLPreElement>(null)
  const gutter = useRef<HTMLPreElement>(null)
  const pieces = useMemo(() => language === "html" ? highlightHtml(value) : highlightCss(value), [value, language])
  const lines = value.split("\n").length
  function syncScroll() {
    if (!input.current) return
    if (colors.current) {
      colors.current.scrollTop = input.current.scrollTop
      colors.current.scrollLeft = input.current.scrollLeft
    }
    if (gutter.current) gutter.current.scrollTop = input.current.scrollTop
  }
  return <section className={styles.codePanel} aria-label={label}>
    <div className={styles.panelHeader}>
      <span className={styles.filename}><Code2 size={16} aria-hidden="true" />{language === "html" ? "exemplo.html" : "estilos.css"}</span>
      <button type="button" className={styles.copy} onClick={copy} aria-label={`Copiar ${language.toUpperCase()}`}><ClipboardCopy size={15} aria-hidden="true" />Copiar</button>
    </div>
    <div className={styles.editBody}>
      <pre ref={gutter} className={styles.gutter} aria-hidden="true">{Array.from({ length: Math.min(2500, lines) }, (_, i) => i + 1).join("\n")}</pre>
      <div className={styles.editSurface}>
        <pre ref={colors} className={styles.highlight} aria-hidden="true"><code>{pieces}{"\u200b"}</code></pre>
        <textarea
          ref={input}
          className={styles.textarea}
          aria-label={`Editar código ${language.toUpperCase()} do exemplo`}
          value={value}
          onChange={e => onChange(e.target.value)}
          onScroll={syncScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
        />
      </div>
    </div>
    <div className={styles.panelFooter}>{lines} {lines === 1 ? "linha" : "linhas"} · edição temporária</div>
  </section>
}

export default function AtlasCodePlayground({ source, language, lessonId }: Props) {
  const initialHtml = language === "html" ? extractHtmlSnippet(source) : SAMPLE_HTML
  const initialCss = language === "css" ? source : SAMPLE_CSS
  const [html, setHtml] = useState(initialHtml)
  const [css, setCss] = useState(initialCss)
  const [documentHtml, setDocumentHtml] = useState("")
  const [message, setMessage] = useState("")
  const oversized = html.length > 30000 || css.length > 30000

  useEffect(() => {
    if (oversized) { setDocumentHtml(""); return }
    setDocumentHtml(buildPreview(html, css))
  }, [html, css, oversized])

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      setMessage(`${label} copiado!`)
    } catch { setMessage("Não foi possível copiar automaticamente. Selecione o código no editor.") }
  }
  function reset() {
    setHtml(initialHtml)
    setCss(initialCss)
    setMessage("Exemplos restaurados. As respostas dos exercícios não foram alteradas.")
  }

  return <section className={styles.root} aria-label={`Playground HTML, CSS e resultado da aula ${lessonId}`}>
    <div className={styles.intro}>
      <div>
        <strong>HTML + CSS + Preview</strong>
        <p>Edite HTML e CSS nos painéis acima e observe o resultado no Preview abaixo. Este laboratório não executa JavaScript.</p>
        <p className={styles.origin}>{language === "css" ? "CSS original da aula · HTML ilustrativo criado para demonstrar os estilos" : "HTML extraído do exemplo da aula · CSS demonstrativo editável"}</p>
      </div>
      <button type="button" className={styles.reset} onClick={reset}><RotateCcw size={16} aria-hidden="true"/>Restaurar exemplo</button>
    </div>
    <div className={styles.grid}>
      <CodePanel language="html" label="Código HTML" value={html} onChange={setHtml} copy={() => void copy(html,"HTML")}/>
      <CodePanel language="css" label="Código CSS" value={css} onChange={setCss} copy={() => void copy(css,"CSS")}/>
      <section className={styles.previewPanel} aria-label="Resultado visual do HTML e CSS">
        <div className={styles.panelHeader}><span className={styles.filename}><Eye size={16} aria-hidden="true" />Preview</span><span className={styles.readOnly}>Renderização isolada</span></div>
        {oversized ? <p className={styles.limit} role="status">A prévia foi pausada porque um dos editores ultrapassou 30.000 caracteres. O texto permanece disponível.</p> : <iframe title="Prévia isolada do exemplo HTML e CSS" sandbox="" referrerPolicy="no-referrer" className={styles.previewFrame} srcDoc={documentHtml}/>}
        <div className={styles.panelFooter}>Sem scripts, links ativos ou conexões externas</div>
      </section>
    </div>
    <div role="status" aria-live="polite" className={styles.message}>{message.startsWith("HTML copiado") || message.startsWith("CSS copiado") ? <Check size={14} aria-hidden="true"/> : null}{message}</div>
    <p className={styles.note}>Edições servem apenas para explorar o exemplo nesta tela; não modificam o conteúdo da aula nem o armazenamento dos exercícios.</p>
    {language === "html" && <details className={styles.original}>
      <summary>Consultar o código original completo da aula</summary>
      <div className={styles.originalBody}><AtlasCodeExample source={source} language="html" label="Fonte original — referência da aula" /></div>
    </details>}
  </section>
}
