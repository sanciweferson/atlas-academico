# Atlas V3.1 — Aula C00-0-0, adaptação desktop

## Objetivo
Reutilizar o visual desktop aprovado no HTML do Claude (cartões, aba, módulos e resumo), sem alterar navegação global, exercícios nem anotações.

## Arquivos
- `app/aula/[id]/page.tsx`: desvio *somente* para C00-0-0. Demais aulas mantidas.
- `app/aula/[id]/atlas-lesson-desktop.tsx`: interface visual, navegação de módulos e abas.
- `app/aula/[id]/atlas-lesson-desktop.module.css`: estilos locais e temas.

## Compatibilidade
- `Practice` e `LocalNotes` permanecem montados mesmo quando a aba está oculta; não alteramos a lógica desses componentes.
- Identificador `C00-0-0`, `questions` e ordenação preservados.
- Aba Avaliação mostra aviso, não calcula nota falsa.
- Os links da navegação usam os identificadores do currículo.
- O menu principal do Atlas e o layout global não são modificados.
- A responsividade nesta fase é básica; a versão mobile completa será ajustada depois da aprovação desktop.

## Limitações e próximos passos
- Testar visualmente em notebook e em modo foco.
- Testar abas, respostas, rascunhos, colagem bloqueada em Exercícios e liberada em Anotações.
- Auditoria de regressão com duas contas, visitante, troca de conta, importação e gabaritos.
- Revisar a acessibilidade das abas com navegação por teclado e, se necessário, implementar teclas de seta no padrão ARIA.
- Expandir conteúdo pedagógico somente após fontes verificadas e Prompt Mestre V1.0.

## Testes executados
Nenhum no ambiente do usuário. Esta documentação não afirma aprovação de build ou testes funcionais.
