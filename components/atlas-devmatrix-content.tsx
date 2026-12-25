"use client"

import AtlasCodeExample from "@/components/atlas-code-example"
import styles from "./atlas-devmatrix-content.module.css"
import importedData from "@/lib/atlas-devmatrix-import.json"

type Block =
  | { type: "paragraph" | "subheading" | "output"; text: string; label?: string }
  | { type: "code"; text: string; label?: string; output?: string }
  | { type: "list"; items: string[] }
  | { type: "table"; rows: string[][] }
type Section = { title: string; blocks: Block[] }
type Content = { title: string; source: string; sections: Section[] }

const imported = importedData.lessons as unknown as Record<string, Content>

export default function AtlasDevMatrixContent({ lessonId }: { lessonId: string }) {
  const doc = imported[lessonId]
  if (!doc) return null
  return (
    <section className={styles.root} aria-label={doc.source.startsWith("Atlas Acadêmico") ? "Conteúdo aprofundado do Atlas Acadêmico" : "Conteúdo aprofundado do DevMatrix"}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>{doc.source.startsWith("Atlas Acadêmico") ? "Conteúdo aprofundado • Atlas Acadêmico" : "Conteúdo aprofundado • DevMatrix integrado ao Atlas"}</span>
        <h2>{doc.title}</h2>
        <p>Estude cada explicação e seu respectivo exemplo antes de abrir a aba Exercícios.</p>
      </header>
      {doc.sections.map((section, si) => (
        <section key={si} className={styles.section}>
          <h3>{section.title}</h3>
          {section.blocks.map((block, bi) => {
            const key = `${si}-${bi}`
            if (block.type === "paragraph") return <p className={styles.text} key={key}>{block.text}</p>
            if (block.type === "subheading") return <h4 className={styles.subheading} key={key}>{block.text}</h4>
            if (block.type === "list") return <ul className={styles.list} key={key}>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
            if (block.type === "output") return <div className={styles.output} key={key}><span className={styles.outputLabel}>{block.label || "Resultado ilustrativo"}</span>{block.text}</div>
            if (block.type === "table") return <div className={styles.tableScroll} key={key}><table className={styles.table}><tbody>{block.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => i === 0 ? <th key={j}>{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>
            if (block.type === "code") return <div className={styles.codeWrap} key={key}>
              <AtlasCodeExample source={block.text} language="javascript" label={block.label || "Exemplo JavaScript"} />
              {block.output && <div className={styles.output}><span className={styles.outputLabel}>Console — saída ilustrativa</span>{block.output}</div>}
            </div>
            return null
          })}
        </section>
      ))}
      <p className={styles.source}>Origem do conteúdo: {doc.source}. Material integrado localmente. Os exercícios existentes do Atlas permanecem na aba Exercícios.</p>
    </section>
  )
}
