"use client"

import { useMemo, useRef, type ReactNode } from "react"
import styles from "./atlas-css-code-editor.module.css"

type Props = {
  language?: "css" | "html"
  id: string
  value: string
  onChange: (next: string) => void
  onPasteBlocked: () => void
  warningId?: string
}

// Colorização apenas visual: React escapa os textos. Não há HTML injetado,
// interpretador de CSS, preview automático nem execução do que o aluno digita.
const tokens = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|@[a-zA-Z_-][\w-]*|#[0-9a-fA-F]{3,8}(?![0-9a-fA-F])|(?:--[a-zA-Z_-][\w-]*|[a-zA-Z_-][\w-]*)(?=\s*:)|::?[a-zA-Z_-][\w-]*|\.[a-zA-Z_-][\w-]*|#[a-zA-Z_-][\w-]*|-?(?:\d+(?:\.\d+)?|\.\d+)(?:%|px|rem|em|vh|vw|svh|lvh|dvh|vmin|vmax|ch|ex|fr|deg|ms|s)?(?![\w-])|[a-zA-Z_-][\w-]*(?=\s*\()|!?important\b|[{};:(),]/g

function cssClass(token: string, after: string): string {
  if (token.startsWith("/*")) return styles.comment
  if (token.startsWith('"') || token.startsWith("'")) return styles.string
  if (token.startsWith("@")) return styles.atRule
  if (/^#[0-9a-fA-F]{3,8}$/.test(token)) return styles.colorValue
  if (/^(?:--[a-zA-Z_-][\w-]*|[a-zA-Z_-][\w-]*)$/.test(token) && /^\s*:/.test(after)) return styles.property
  if (/^::?[a-zA-Z_-]/.test(token) || /^[.#][a-zA-Z_-]/.test(token)) return styles.selector
  if (/^-?(?:\d|\.\d)/.test(token)) return styles.number
  if (/^(?:var|calc|min|max|clamp|rgb|rgba|hsl|hsla|oklch|url|linear-gradient|repeat|color-mix)$/i.test(token)) return styles.function
  if (/^!?important$/i.test(token)) return styles.important
  if (/^[{};:(),]$/.test(token)) return styles.punctuation
  return styles.selector
}

function syntax(value: string): ReactNode[] {
  // Evita tokenização excessiva em respostas gigantes sem cortar o texto exibido.
  if (value.length > 30000) return [value]
  const parts: ReactNode[] = []
  let cursor = 0
  for (const match of value.matchAll(tokens)) {
    const position = match.index ?? 0
    if (position > cursor) parts.push(value.slice(cursor, position))
    parts.push(<span className={cssClass(match[0], value.slice(position + match[0].length))} key={position}>{match[0]}</span>)
    cursor = position + match[0].length
  }
  if (cursor < value.length) parts.push(value.slice(cursor))
  return parts
}

// Syntax highlighting is visual only. Strings are rendered as React text nodes,
// never with dangerouslySetInnerHTML; students' code is never executed.
function syntaxHtml(value: string): ReactNode[] {
  if (value.length > 30000) return [value]
  const output: ReactNode[] = []
  let key = 0
  function append(text: string, cssClassName?: string) {
    if (!text) return
    output.push(cssClassName ? <span className={cssClassName} key={key++}>{text}</span> : text)
  }
  let position = 0
  while (position < value.length) {
    const tagStart = value.indexOf("<", position)
    if (tagStart < 0) { append(value.slice(position)); break }
    append(value.slice(position, tagStart))
    if (value.startsWith("<!--", tagStart)) {
      const close = value.indexOf("-->", tagStart + 4)
      const end = close === -1 ? value.length : close + 3
      append(value.slice(tagStart, end), styles.comment)
      position = end
      continue
    }
    if (value.startsWith("<!", tagStart) || value.startsWith("<?", tagStart)) {
      const close = value.indexOf(">", tagStart + 2)
      const end = close === -1 ? value.length : close + 1
      append(value.slice(tagStart, end), styles.htmlDoctype)
      position = end
      continue
    }
    const opening = /^<(\/?)([A-Za-z][\w:-]*)/.exec(value.slice(tagStart))
    if (!opening) { append("<"); position = tagStart + 1; continue }
    append("<" + opening[1], styles.htmlPunctuation)
    append(opening[2], styles.htmlTag)
    const contentStart = tagStart + opening[0].length
    let end = contentStart
    let quote: string | null = null
    while (end < value.length) {
      const ch = value[end]
      if (quote) {
        if (ch === quote) quote = null
      } else if (ch === '"' || ch === "'") {
        quote = ch
      } else if (ch === ">") break
      end++
    }
    const content = value.slice(contentStart, end)
    const segments = content.match(/\s+|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|[^\s"'=\/>]+|[=\/]|./g) ?? []
    let attribute = ""
    let awaitingValue = false
    for (const segment of segments) {
      if (/^\s+$/.test(segment)) { append(segment); continue }
      if (segment === "=") { append(segment, styles.htmlPunctuation); awaitingValue = true; continue }
      if (segment === "/") { append(segment, styles.htmlPunctuation); continue }
      if (awaitingValue) {
        append(segment, attribute === "class" || attribute === "id" ? styles.htmlSpecialValue : styles.htmlAttributeValue)
        awaitingValue = false
      } else {
        attribute = segment.toLowerCase()
        append(segment, attribute === "class" || attribute === "id" ? styles.htmlSpecialAttribute : styles.htmlAttribute)
      }
    }
    if (end < value.length) append(">", styles.htmlPunctuation)
    position = end < value.length ? end + 1 : end
  }
  return output
}

export default function AtlasCssCodeEditor({ id, value, onChange, onPasteBlocked, warningId, language = "css" }: Props) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const highlightedRef = useRef<HTMLPreElement>(null)
  const lineNumbersRef = useRef<HTMLDivElement>(null)
  const highlighted = useMemo(() => language === "html" ? syntaxHtml(value) : syntax(value), [language, value])
  const lineCount = value.split("\n").length

  function syncScroll() {
    const input = inputRef.current
    if (!input) return
    if (highlightedRef.current) {
      highlightedRef.current.scrollTop = input.scrollTop
      highlightedRef.current.scrollLeft = input.scrollLeft
    }
    if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = input.scrollTop
  }

  function preventPaste(inputType: string, preventDefault: () => void) {
    if (inputType === "insertFromPaste" || inputType === "insertFromDrop") {
      preventDefault()
      onPasteBlocked()
    }
  }

  return <div className={styles.editor}>
    <div className={styles.toolbar} aria-hidden="true">
      <span className={styles.fileIcon}>{language === "html" ? "</>" : "{ }"}</span>
      <strong>{language.toUpperCase()}</strong>
      <span className={styles.toolbarNote}>Editor de resposta · sem execução</span>
    </div>
    <div className={styles.body}>
      <div className={styles.lineNumbers} ref={lineNumbersRef} aria-hidden="true">
        <pre>{Array.from({ length: Math.min(3000, lineCount) }, (_, i) => i + 1).join("\n")}</pre>
      </div>
      <div className={styles.surface}>
        <pre ref={highlightedRef} aria-hidden="true" className={styles.syntax}>{highlighted}{"\u200b"}</pre>
        <textarea
          ref={inputRef}
          id={id}
          className={styles.input}
          aria-label={`Sua resposta em código ${language.toUpperCase()}`}
          aria-describedby={warningId}
          value={value}
          onChange={event => onChange(event.target.value)}
          onScroll={syncScroll}
          onPaste={event => { event.preventDefault(); onPasteBlocked() }}
          onDrop={event => { event.preventDefault(); onPasteBlocked() }}
          onBeforeInput={event => preventPaste((event.nativeEvent as InputEvent).inputType, () => event.preventDefault())}
          placeholder={language === "html" ? "<!-- Escreva seu HTML aqui -->" : "/* Escreva seu CSS aqui */"}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
        />
      </div>
    </div>
    <div className={styles.status} aria-hidden="true"><span>{language.toUpperCase()} · texto puro</span><span>{lineCount} {lineCount === 1 ? "linha" : "linhas"}</span></div>
  </div>
}
