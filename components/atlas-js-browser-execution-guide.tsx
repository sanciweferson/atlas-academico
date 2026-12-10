"use client"

import AtlasCodeExample from "@/components/atlas-code-example"
import styles from "./atlas-js-first-file-guide.module.css"

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Como o navegador executa JavaScript</title>
  <script src="./script.js" defer></script>
</head>
<body>
  <h1 id="titulo">Olá, navegador!</h1>
  <p id="saida">Aguardando JavaScript...</p>
</body>
</html>`

const javascript = `// script.js: este código é executado pelo navegador.
console.log("1. O script começou");
console.log("Estado do documento:", document.readyState);

const titulo = document.querySelector("#titulo");
const saida = document.querySelector("#saida");

if (titulo && saida) {
  saida.textContent = "JavaScript encontrou o HTML!";
  console.log("2. Título:", titulo.textContent);
} else {
  console.warn("Os elementos ainda não foram encontrados.");
}

document.addEventListener("DOMContentLoaded", () => {
  console.log("3. DOMContentLoaded ocorreu");
});`

export default function AtlasJsBrowserExecutionGuide() {
  return (
    <section className={styles.guide} aria-labelledby="atlas-js-browser-guide-title">
      <div className={styles.intro}>
        <span className={styles.eyebrow}>Laboratório guiado • Aula 03</span>
        <h2 id="atlas-js-browser-guide-title">Como o navegador lê o HTML e executa JavaScript</h2>
        <p>Você vai criar dois arquivos, ver a ordem de execução, usar o Console e entender por que um elemento pode existir ou não quando o JavaScript tenta encontrá-lo. Faça cada etapa antes de avançar.</p>
      </div>
      <ol className={styles.steps}>
        <li>
          <h3>Crie a pasta do experimento</h3>
          <p>Abra o VS Code, crie uma pasta chamada <code>navegador-e-js</code> e coloque nela os arquivos <code>index.html</code> e <code>script.js</code>. Se ainda não souber criar arquivos, revise a Aula 02.</p>
          <div className={styles.folder} aria-label="Árvore de arquivos do experimento"><span>📁 navegador-e-js/</span><span>├── 📄 index.html</span><span>└── 📄 script.js</span></div>
        </li>
        <li>
          <h3>Escreva e salve o HTML</h3>
          <p>No arquivo <code>index.html</code>, copie o exemplo completo abaixo e salve com <kbd>Ctrl</kbd> + <kbd>S</kbd>. Observe que <code>defer</code> aparece na tag script que está no head. No body existem dois elementos com IDs diferentes.</p>
          <AtlasCodeExample source={html} language="html" label="index.html — estrutura e ligação com script.js" />
          <p className={styles.help}><strong>Entenda:</strong> <code>src</code> aponta para o arquivo JavaScript da mesma pasta. <code>defer</code> faz esse script clássico externo executar depois da análise do HTML e antes de <code>DOMContentLoaded</code>. O atributo não corrige erros de sintaxe.</p>
        </li>
        <li>
          <h3>Escreva o JavaScript com rastreamento</h3>
          <p>Copie o código abaixo para <code>script.js</code> e salve. As mensagens numeradas ajudam a observar a sequência. A condição <code>if (titulo &amp;&amp; saida)</code> evita acessar propriedades de um elemento que ainda não existe.</p>
          <AtlasCodeExample source={javascript} language="javascript" label="script.js — buscar elementos e acompanhar execução" />
          <p className={styles.help}><strong>Linha por linha:</strong> <code>console.log</code> registra informações; <code>document.readyState</code> indica o estado de carregamento; <code>querySelector</code> procura o ID; <code>textContent</code> altera o texto; <code>addEventListener</code> registra uma função para ser chamada quando ocorrer o evento.</p>
        </li>
        <li>
          <h3>Execute e observe duas saídas diferentes</h3>
          <p>Abra <code>index.html</code> no navegador. Na própria página, o parágrafo deve mudar para <strong>JavaScript encontrou o HTML!</strong>. Depois abra DevTools com <kbd>F12</kbd>, entre na aba <strong>Console</strong> e recarregue.</p>
          <div className={styles.console} role="note" aria-label="Exemplo de saída do console">
            <strong>Console — exemplo comum usando defer</strong>
            <code>1. O script começou</code>
            <code>Estado do documento: interactive</code>
            <code>2. Título: Olá, navegador!</code>
            <code>3. DOMContentLoaded ocorreu</code>
          </div>
          <p className={styles.help}><strong>Importante:</strong> o estado observado pode variar com o contexto de execução. O fundamental é registrar o que seu navegador exibiu e justificar a ordem. O evento <code>DOMContentLoaded</code> não significa que todas as imagens já terminaram de carregar.</p>
        </li>
        <li>
          <h3>Compare o mesmo código sem defer</h3>
          <p>Em <code>index.html</code>, troque temporariamente a abertura da tag por <code>&lt;script src="./script.js"&gt;</code> (sem <code>defer</code>). Salve e atualize. Como o script está no head, pode ser executado antes que o body seja analisado, e as buscas podem retornar <code>null</code>. O código protegido exibe um aviso em vez de falhar ao ler <code>textContent</code>.</p>
          <p className={styles.help}>Depois, <strong>restaure defer</strong>, salve, recarregue e compare as duas saídas. Registre em seu caderno: o que mudou? Por quê?</p>
        </li>
        <li>
          <h3>Conheça a diferença entre defer e async</h3>
          <p><code>defer</code> adia a execução do script clássico externo até a análise do documento terminar; quando há mais de um script deferido, sua ordem no HTML é preservada. <code>async</code> executa quando o recurso está disponível, sem garantir a ordem relativa ou a disponibilidade completa do DOM. Não troque um pelo outro sem entender a dependência dos elementos da página.</p>
        </li>
        <li>
          <h3>Aprenda a diferenciar três tipos de erro</h3>
          <p><strong>Erro de sintaxe:</strong> escrever <code>const = 4</code>, que não forma uma declaração válida. <strong>Erro de execução:</strong> chamar <code>funcaoInexistente()</code> com o código já iniciado. <strong>Erro lógico:</strong> usar <code>preco + quantidade</code> quando o objetivo era calcular <code>preco * quantidade</code>. Não coloque os exemplos propositalmente errados no arquivo principal durante o teste anterior.</p>
        </li>
        <li>
          <h3>Resolva um problema sem consultar respostas prontas</h3>
          <p>Altere o texto do parágrafo e o título da página por meio de JavaScript. Verifique o resultado na tela e no Console. Depois compare um script no head sem defer e um script com defer. Explique por escrito a diferença entre DOM, engine e evento DOMContentLoaded.</p>
          <p className={styles.help}><strong>Etapa final:</strong> quando compreender os exemplos, abra a aba <strong>Exercícios</strong> da aula e responda às nove questões. O guia não substitui a avaliação.</p>
        </li>
      </ol>
      <div className={styles.troubleshoot}>
        <h3>Se algo não funcionar</h3>
        <p>Confirme se os dois arquivos foram salvos na mesma pasta; se <code>src="./script.js"</code> aponta para o arquivo certo; se os IDs são <code>titulo</code> e <code>saida</code>; se não esqueceu as aspas, os parênteses ou o sinal de maior da tag. Verifique as mensagens do Console e o carregamento do script na aba Network. A prévia isolada de HTML/CSS do Atlas não executa JavaScript.</p>
      </div>
    </section>
  )
}
