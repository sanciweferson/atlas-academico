"use client"

import AtlasCodeExample from "@/components/atlas-code-example"
import styles from "./atlas-js-first-file-guide.module.css"

const indexHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Meu primeiro JavaScript</title>
  <script src="./script.js" defer></script>
</head>
<body>
  <h1>Meu primeiro projeto JavaScript</h1>
  <p>Abra o Console para ver o resultado.</p>
</body>
</html>`

const scriptJs = `// Minha primeira mensagem no Console.
console.log("Olá, JavaScript!");

// Primeiro cálculo: preço multiplicado pela quantidade.
const produto = "Caderno";
const preco = 12;
const quantidade = 3;
const total = preco * quantidade;

console.log("Produto:", produto);
console.log("Total:", total); // Total: 36`

export default function AtlasJsFirstFileGuide() {
  return (
    <section className={styles.guide} aria-labelledby="atlas-js-first-file-title">
      <div className={styles.intro}>
        <span className={styles.eyebrow}>Laboratório guiado • iniciante absoluto</span>
        <h2 id="atlas-js-first-file-title">Crie seu primeiro arquivo JavaScript, do zero</h2>
        <p>Você vai criar uma pasta e dois arquivos, conectar JavaScript ao HTML, executar o projeto no navegador e confirmar o resultado no Console. Não precisa instalar nenhuma biblioteca.</p>
      </div>

      <ol className={styles.steps}>
        <li>
          <h3>Crie uma pasta para o projeto</h3>
          <p>Abra o Visual Studio Code (VS Code). Escolha <strong>Arquivo → Abrir Pasta</strong> e crie ou selecione uma pasta chamada <code>meu-primeiro-js</code>. Essa pasta é para seu exercício, não para os arquivos internos do Atlas.</p>
        </li>
        <li>
          <h3>Crie o documento <code>index.html</code></h3>
          <p>No painel Explorador do VS Code, clique em <strong>Novo Arquivo</strong>, digite exatamente <code>index.html</code> e cole o código abaixo. Salve com <kbd>Ctrl</kbd> + <kbd>S</kbd>.</p>
          <AtlasCodeExample source={indexHtml} language="html" label="index.html — estrutura da página" />
          <p className={styles.help}>O elemento <code>&lt;script src="./script.js" defer&gt;</code> liga o HTML ao arquivo JavaScript que vamos criar. <code>defer</code> permite carregar o script sem bloquear o processamento inicial do HTML. A prévia HTML do Atlas é isolada e não executa scripts.</p>
        </li>
        <li>
          <h3>Crie o arquivo <code>script.js</code></h3>
          <p>Na <strong>mesma pasta</strong> do HTML, crie outro arquivo com o nome exato <code>script.js</code>. Cole o exemplo a seguir e salve novamente.</p>
          <AtlasCodeExample source={scriptJs} language="javascript" label="script.js — seu primeiro programa" />
          <p className={styles.help}><strong>Entenda o código:</strong> <code>console.log</code> escreve no Console; <code>const</code> declara variáveis que não serão reatribuídas; <code>preco * quantidade</code> calcula o total; <code>//</code> inicia um comentário.</p>
        </li>
        <li>
          <h3>Confira a estrutura dos arquivos</h3>
          <div className={styles.folder} aria-label="Estrutura da pasta do projeto">
            <span>📁 meu-primeiro-js/</span>
            <span>├── 📄 index.html</span>
            <span>└── 📄 script.js</span>
          </div>
          <p>Os dois arquivos devem ficar lado a lado. Verifique que os nomes não terminaram em <code>.txt</code>.</p>
        </li>
        <li>
          <h3>Abra a página e veja a execução</h3>
          <p>Abra <code>index.html</code> no navegador. Depois pressione <kbd>F12</kbd> (ou <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>J</kbd>, em navegadores compatíveis) e selecione a aba <strong>Console</strong>. Recarregue a página se necessário.</p>
          <div className={styles.console} role="note" aria-label="Exemplo de saída esperada no console">
            <strong>Console — resultado esperado</strong>
            <code>Olá, JavaScript!<br />Produto: Caderno<br />Total: 36</code>
          </div>
          <p className={styles.help}>As mensagens aparecem no <strong>Console de desenvolvimento</strong>, não no corpo da página. O valor 36 resulta de 12 × 3.</p>
        </li>
        <li>
          <h3>Faça sua primeira alteração</h3>
          <p>Mude o valor de <code>quantidade</code> no arquivo <code>script.js</code>. Salve, atualize o navegador e explique o que mudou. Depois altere o nome do produto e observe outra vez. Registre os resultados sem consultar um gabarito.</p>
        </li>
      </ol>

      <div className={styles.troubleshoot}>
        <h3>Se não aparecer nada no Console</h3>
        <p>Confira se ambos os arquivos foram salvos; se o nome é exatamente <code>script.js</code>; se ele está na mesma pasta de <code>index.html</code>; se o atributo <code>src</code> aponta para <code>./script.js</code>; e se você abriu a aba <strong>Console</strong> do navegador.</p>
      </div>
    </section>
  )
}
