# Manual de uso do Prisma (apresentação)

`Manual-do-Prisma.pptx` é o manual para quem **usa** o sistema, feito para abrir no
**Google Apresentações** (Arquivo › Abrir › Fazer upload) ou no PowerPoint. São 37
slides, com as telas de verdade do Prisma, círculos laranja numerados mostrando onde
clicar e o texto de cada número ao lado. Os textos seguem o
[`07-manual-completo.md`](../07-manual-completo.md).

| Parte | Para quem | O que tem |
|---|---|---|
| **1 · O dia a dia** | Analista | Entrar, conhecer a tela, Trabalho (canal, casos em aberto e concluídos, cartões, filtros, fila), selos de prazo, a faixa dos casos perto de vencer, trabalhar no caso, alterar status, excluir, cadastrar caso, reuniões da Mesa, Buscar Caso, Tabela de Corretoras |
| **2 · Para quem cobre o gestor** | Gestor e substituto | Importação (4 passos, várias colunas no mesmo campo e o que fazer com as repetidas), Produtividade RECC, controle de prazos, exportar relatório, Configurações (usuários, propostas repetidas, listas, painéis, sinalizadores) |
| **Problemas comuns** | Todos | Seis situações frequentes e o que fazer em cada uma |

Versão do sistema retratada: **2.07**. As fotos são da prévia (`Evolucao/previa/`),
com os dados fictícios de exemplo. O número da versão no rodapé dos slides sai do
código (`RECC_VERSAO`, em `Back-End/Entrada.gs`): escrito à mão, ele tinha ficado
parado na 1.81.

**O que mudou na 2.07:** um slide novo, "Importação 2/4: várias colunas no mesmo campo"; o filtro
Produto pelo nome, sem o código; Configurações › Painéis na largura toda da tela; e o item 6 de
"Conhecendo a tela", que chamava de "Data de hoje" a data do último registro da base.

**O que mudou na 2.06:** dois slides novos — "Importação 2/4: as propostas repetidas" e
"Configurações: propostas repetidas" (marcar várias e excluir de uma vez) —, o "Começar por" e
quantos casos cada analista leva nas opções do lote, o "Conferir de novo", os canais em que a
pessoa trabalha (um ou mais) nos dados dela, e as fotos de Configurações com o layout novo.

## Como regerar (quando as telas mudarem)

Os scripts em `gerador/` rodam no ambiente de desenvolvimento (Node com Playwright e
`pptxgenjs`; Python com Pillow):

1. `node capturar.js` — abre a prévia (gere-a antes: `node Evolucao/Testes/gerar-previa.js`),
   fotografa cada tela, três por vez, e anota onde fica cada item a circular (`alvos.json`).
   `node capturar.js id1,id2` refaz só algumas. "sem alvo" no log é um círculo que não achou o
   lugar dele: a tela mudou, e o seletor da foto precisa acompanhar.
2. `python recortar.py` — aproxima cada foto da região dos círculos (`zoom.json`).
3. `node gerar.js` — monta o `.pptx`: uma foto, os círculos e o texto por slide. Ele sai
   em `gerador/`; é só movê-lo para esta pasta, no lugar do anterior. As fotos,
   `alvos.json` e `zoom.json` são de trabalho e não se versionam.

Os círculos e os números são formas do próprio slide (não fazem parte da imagem):
dá para movê-los ou editá-los no Google Apresentações.
