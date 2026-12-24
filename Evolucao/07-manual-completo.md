# Prisma — Manual completo

> Este é o manual técnico e de uso: a instalação passo a passo, cada tela,
> cada regra e o porquê. A apresentação do produto está no
> [README](../README.md).

**Sistema de gestão de casos sobre Google Planilhas e Google Apps Script.**
Sem servidor, sem banco de dados externo, sem custo de infraestrutura.

Desenvolvido por **Pelitero Labs**.

![O sistema em operação](imagens/sistema-tema-padrao.png)

> **Uma etapa só está pronta quando funciona, a suíte passa cinco vezes e
> está publicada aqui.** Etapa que fica na máquina de alguém não existe.

---

## O que é

**Prisma** é a plataforma, pensada para servir a diferentes operações de
atendimento. **RECC — Relacionamento Estratégico de Clientes e Corretores** é a
operação montada sobre ela, em Porto Seguro.

Nome, subtítulo, logo, cor e até os títulos do menu vivem na **aba `CONFIG` da
planilha**. Servir outra operação é trocar essas linhas, não é mexer em código.

O sistema atende dois canais de trabalho, e aceita uma terceira sem tocar em
código:

| Canal | Base | O que é |
|---|---|---|
| **RET** | `BASE_RET` | Retenção de clientes do VI |
| **Mesa Diamante** | `BASE_MESA` | Atendimento aos corretores de elite |
| **VG** | `BASE_VG` | Piloto de retenção Vida Empresarial |

O texto da última coluna é a **descrição** que aparece embaixo do nome no seletor de canal
(Etapa 94). Ela se edita em Configurações › Canais de trabalho.

### As telas

`Trabalho` · `Cadastrar Caso` · `Buscar Caso` · `Tabela de Corretoras` ·
`Importação` · `Produtividade RECC` · `Configurações`

Cada uma aparece — ou não — conforme o **nível de acesso** de quem entrou.

**Os nomes acima são só os de fábrica.** O administrador renomeia qualquer tela
em Configurações › Identidade, e o menu, o cabeçalho da página e o título da
janela passam a usar o nome novo. O que identifica a tela para o sistema é uma
CHAVE interna que nunca muda — por isso renomear não quebra rota, nível de
acesso nem endereço guardado. Três telas já trocaram de nome assim, sem que
nada quebrasse: `Dashboard` virou `Trabalho`, `Painel Analítico` virou
`Produtividade RECC` e `Tombamento` virou `Importação` — este último porque os
casos que entram por ali **são incorporados para serem tratados**, e "tombar"
dizia só que eles tinham mudado de lugar.

### Os quatro temas

Trocáveis a qualquer momento, guardados por usuário: **Padrão** (azul da
marca), **Rosa**, **Escuro** e **Brasil**.

| | | |
|---|---|---|
| ![Rosa](imagens/sistema-tema-rosa.png) | ![Escuro](imagens/sistema-tema-escuro.png) | ![Brasil](imagens/sistema-tema-brasil.png) |

---

## Como o repositório está organizado

```
Back-End/     os arquivos .gs — rodam no Apps Script, no servidor do Google
Front-End/    os arquivos .html — rodam no navegador de quem usa
Evolucao/     tudo que NÃO vai para o Apps Script
```

Os nomes das duas primeiras pastas são **etiquetas de destino**: elas dizem
para onde cada arquivo vai no editor do Apps Script. O que separa de verdade os
dois grupos é onde o código executa — `.gs` no Google, `.html` no navegador.

Dentro de `Evolucao/`:

| Caminho | O que é |
|---|---|
| [`01-arquitetura.md`](01-arquitetura.md) | O modelo de dados e **por que** cada decisão foi tomada |
| [`02-padrao-de-codigo.md`](02-padrao-de-codigo.md) | Como os nomes são escolhidos, e as exceções |
| [`03-manutencao.md`](03-manutencao.md) | Como mexer sem quebrar — leia antes de tocar em código |
| [`04-bugs-capturados.md`](04-bugs-capturados.md) | Todo defeito encontrado, com sintoma, causa e defesa |
| [`05-progresso.md`](05-progresso.md) | O estado de cada uma das 14 etapas |
| [`06-o-que-e-configuravel.md`](06-o-que-e-configuravel.md) | O que se ajusta pela tela, o que só na planilha e o que ainda não se ajusta |
| `Testes/` | A suíte: 2225 testes, que rodam no computador com `node` |
| `imagens/` | As telas |

---

## Instalação

São duas situações, e cada uma tem o seu caminho:

| Situação | O que fazer |
|---|---|
| **Primeira vez** — planilha nova, ninguém usando | os passos 1 a 7 abaixo |
| **Já está em uso** e saiu uma versão nova | [Atualizar uma instalação](#atualizar-uma-instalação-que-já-está-em-uso) |

### Primeira vez

1. **Crie uma planilha nova e vazia** no Google Planilhas e abra
   *Extensões › Apps Script*. O projeto que abre já nasce vinculado a ela.

2. **Confira o motor.** Em *Configurações do projeto*, deixe marcado **"Ativar
   o ambiente de execução do Chrome V8"**. Projeto novo já nasce assim; num
   projeto antigo, no motor legado, o Prisma não abre.

3. **Copie o código.** O projeto do Apps Script não tem pastas: as daqui são só
   organização do repositório. Escolha um dos três caminhos:

   **a) O caminho curto: três arquivos.** A pasta
   [`Evolucao/pacote/`](pacote/) tem o sistema inteiro junto:

   | Cole este | Num arquivo chamado | Que é |
   |---|---|---|
   | `Codigo.gs` | `Codigo` (arquivo **.gs**) | os 7 arquivos do servidor |
   | `Index.html` | `Index` (arquivo **HTML**) | o esqueleto, com as 7 telas dentro |
   | `SemAcesso.html` | `SemAcesso` (arquivo **HTML**) | a tela de acesso negado |

   Os três vêm **sem os comentários** (Etapa 62): metade do tamanho na colagem.
   A explicação de cada regra continua nos arquivos do repositório.

   Quem prefere copiar de uma planilha usa
   [`PGO-codigo-completo.xlsx`](pacote/PGO-codigo-completo.xlsx):
   uma aba por arquivo, e o losango ◆ no nome marca o que mudou na última
   versão.

   **b) Arquivo por arquivo**, quando você vai mexer no código. São **19
   arquivos**: os 7 de `Back-End/` e os 12 de `Front-End/`. A ordem não importa.

   | Servidor (7) | Responde |
   |---|---|
   | `Base.gs` | como o sistema fala com a planilha |
   | `Cadastros.gs` | quem traz o caso para dentro |
   | `Casos.gs` | o caso, do formulário à busca |
   | `Config.gs` | o que se ajusta sem programador |
   | `Entrada.gs` | quem entra e o que pode |
   | `Indicadores.gs` | os números |
   | `Instalacao.gs` | criar, atualizar e conferir a instalação |

   | Tela (12) | O que é |
   |---|---|
   | `Index.html` | o esqueleto, que manda incluir os outros |
   | `Estilos.html` | toda a aparência e os quatro temas |
   | `Comuns.html` | as peças que mais de uma tela usa |
   | `Aplicacao.html` | a ponte com o servidor e o roteador |
   | `Trabalho.html` … `Configuracoes.html` | uma por item do menu (7) |
   | `SemAcesso.html` | a tela de quem não está cadastrado |

   **c) Pelo terminal, com o `clasp`**, a ferramenta oficial do Google: os 19
   arquivos sobem de uma vez, e de novo a cada mudança.

   ```bash
   npm install -g @google/clasp
   clasp login
   clasp clone <id-do-projeto>   # o id está em Configurações do projeto
   # copie Back-End/*.gs e Front-End/*.html para a pasta clonada
   clasp push
   ```

   > **O nome do arquivo no Apps Script é o nome daqui sem a extensão**, com as
   > mesmas maiúsculas e sem acento: `Comuns.html` vira `Comuns`, `Index.html`
   > vira `Index`. O sistema inclui cada tela pelo nome — um arquivo com outro
   > nome é um arquivo que falta.

4. **Instale.** No editor, escolha **`instalarRECC`** na lista e clique em
   *Executar*. Ela cria as 18 abas, semeia o que o sistema precisa para abrir —
   os três canais (RET, Mesa Diamante, VG), o formulário de cada um, as listas,
   os cartões, os gráficos e os sinalizadores de prazo — e **cadastra você como
   o primeiro administrador**. As bases de caso, as corretoras e as SUSEPs
   bloqueadas nascem vazias.

   > Sem esse cadastro, ninguém entraria: o acesso é pelo e-mail conferido na
   > aba `USUARIOS`, e uma planilha nova tem essa aba vazia.
   >
   > A instalação **recusa** rodar sobre uma planilha que já tenha dado. É a
   > única rotina que cria estrutura; depois dela, nenhum caminho do sistema
   > cria, renomeia ou apaga aba por conta própria.

5. **O fuso do projeto.** No editor do Apps Script: *Configurações do projeto (a
   engrenagem) › Fuso horário › (GMT-03:00) Horário de Brasília - São Paulo*. O
   instalador acerta o fuso da planilha, mas o do projeto não se acerta por
   código — e fora de São Paulo toda data digitada recua um dia (Etapa 60). O
   `appsscript.json` do repositório já vem com o fuso certo.

6. **Publique.** *Implantar › Nova implantação › App da Web*:
   - **Executar como:** você.
   - **Quem pode acessar:** as pessoas da sua organização.

   > **O e-mail de quem acessa só chega ao sistema quando a pessoa está na
   > mesma organização do Google Workspace que publicou.** É uma regra do
   > Google, não do Prisma. Publicado por uma conta pessoal (@gmail.com), só o
   > dono é reconhecido: os outros veem a tela de acesso negado. Publique com
   > a conta da empresa.

7. **Confira.** Execute **`diagnosticoRECC`** no editor. São doze blocos — fuso,
   estrutura, sequências de Id, Ids repetidos, canais, campos, painéis,
   análises, sinalizadores, quem consegue configurar, a tela e os estilos — e
   cada problema vem com o que fazer. Ela só lê. A mesma conferência está em
   Configurações › Estrutura.

   > **Uma tela parada em "Lendo o cadastro…"** quase sempre é arquivo que
   > ficou para trás na cópia. `verificarEstruturaRECC` diz quais. Se nem o
   > editor ajudar, cole `Evolucao/conferir-projeto.gs` num arquivo novo e
   > execute **`oQueFaltaNoProjeto`**: ela não depende de nenhum outro arquivo
   > do Prisma. Depois, apague-a.

8. **Abra o sistema** pelo endereço da implantação, defina a senha de
   administrador em **Configurações › Identidade** e cadastre a equipe em
   **Configurações › Usuários** — cada pessoa com o seu canal e o seu nível de
   acesso.

### Atualizar uma instalação que já está em uso

1. **Cole os arquivos que mudaram** — na planilha de código, são as abas com
   ◆ — ou todos, se preferir. Nada se perde: o código não guarda dado.
2. **Execute `atualizarPGO` uma vez**, no editor. Ela traz para a planilha em
   uso o que a versão nova pede, **sem apagar nada** e sem mexer no que você
   já ajustou em Configurações. Pode rodar quantas vezes quiser: a segunda
   não muda nada. O laudo vem em três partes:
   - **FEITO** — o que ela mudou agora;
   - **DECISÃO SUA** — o que ela viu e deixou para você decidir, com o texto
     pronto para colar em Configurações;
   - **JÁ ESTAVA EM DIA** — o que ela conferiu e não precisou mexer.
3. **Execute `diagnosticoRECC`** para conferir o resto.

Até rodar o `atualizarPGO`, o sistema continua abrindo: o que é novo só
aparece depois. O que cada versão mudou está em
[`05-progresso.md`](05-progresso.md).

### Os nomes das colunas na planilha (versão 2.03)

A pedido do PO, a **BASE_RET**, a **BASE_MESA** e as listas **ANALISTAS_CENTRAL** e
**ANALISTAS_COBRANCA** passaram a ter, na linha 1, os nomes "de banco de dados" da planilha
de-para dele: `Valor_premio_retido`, `Data_reteve`, `Nome_segurado`, `Area_responsavel_caso`…

- **Na planilha**, o nome novo. **Dentro do Prisma** — telas, Configurações, filtros,
  exportação, as abas ANALISE_* —, o nome de sempre ("Nome do cliente", "valor do prêmio
  retido"). Por isso nada muda para quem usa as telas, e nada nas Configurações precisa ser
  refeito. A tabela das duas camadas é `RECC_NOMES_NOVOS_DAS_COLUNAS`, em `Base.gs`.
- **Os dois nomes acham a coluna**: escrever `Status_caso` ou `status` numa configuração dá no
  mesmo.
- **Na Mesa**, a última mudança de status e quem mudou usam os nomes da RET
  (`Data_ultimo_status`, `Colab_alteracao_status`), e as colunas **Mudar status em / para
  saíram**: a Mesa não tem mais a mudança de status agendada.
- **As listas de analistas** ficaram só com `Id`, `Nome_colab`, `Cargo_colab`, `_Ativo`,
  `_Visivel`, `_Excluido_em`, `_Excluido_por` e `_Origem` (Matricula e Equipe saíram).
- **Em todas as abas**, o carimbo da exclusão é `_Excluido_em` / `_Excluido_por`.
- **O VG não mudou.**
- **O rodapé** do menu passou a "Prisma - RECC" (Configurações › Identidade › Plataforma).

**Como aplicar na planilha em uso:**

1. **Faça uma cópia da planilha** (Arquivo › Fazer uma cópia) — é a sua volta, se precisar.
2. Cole as abas do código marcadas com ◆.
3. Rode **`atualizarPGO`** uma vez. O laudo lista, aba por aba, cada cabeçalho trocado
   ("nome do cliente → Nome_segurado"), e as colunas apagadas — dizendo se tinham dado.
4. Rodar de novo não muda nada ("as colunas já estavam com os nomes novos").

Até rodar o `atualizarPGO`, o Prisma funciona com os nomes antigos: a troca pode ser feita
num horário calmo. Os dados das linhas não são tocados — só a linha 1.

### A higienização da versão 2.05

Uma auditoria do sistema inteiro (pedido do PO): a análise automática do código (nenhuma
variável sem declaração, nenhuma chamada a função que não existe), as 109 funções que as telas
chamam conferidas uma a uma (todas checam a permissão), e a suíte rodada também no fuso de São
Paulo. O que mudou:

- **Texto que começa com "=" não vira fórmula** nas abas ANALISE_* nem na Agenda da Mesa. Um
  "=IMPORTXML(…)" digitado num caso poderia virar fórmula que manda dado da planilha para fora.
  Nas bases isso nunca aconteceu (as colunas de texto já tinham o formato de texto puro).
- **As rotinas do acionador não se chamam pela tela**: `arquivarBaseAgendada` (que era o
  "Arquivar agora" sem a senha), `arquivarAuditoriaAgendada`, `mudarStatusAgendados` e
  `atualizarAnalisesAgendadas`. O acionador e o editor continuam rodando-as.
- **As listas de nomes em ordem alfabética de verdade**: "Ângela" antes de "Bruno" (antes, o
  nome com acento na primeira letra ia para o fim).
- **As telas vão para o navegador sem os comentários do código**: 25% a menos a cada abertura
  (821 KB → 618 KB). O código continua comentado — sai só o que o navegador nunca usou.
- **Configurações › Cadastrar Caso** mostra, em "Cabeçalho na planilha", o nome escrito na
  planilha (`Nome_segurado`), e diz o nome de dentro.
- Saíram os textos de "Power BI" (não é usado) e o "PGO" que o usuário lia: agora é **Prisma**.

### As ferramentas do editor

Funções feitas para rodar no editor do Apps Script (*escolher na lista ›
Executar*). Pelo navegador, só um administrador consegue chamá-las.

| Função | Para quê | Mexe na planilha? |
|---|---|---|
| `instalarRECC` | instalar numa planilha vazia | cria tudo |
| `atualizarPGO` | trazer a versão nova para a planilha em uso | só acrescenta |
| `diagnosticoRECC` | conferir o sistema inteiro, com o que fazer em cada problema | não |
| `verificarEstruturaRECC` | conferir só as abas e os arquivos copiados | não |
| `normalizarBase` | dar Id às linhas digitadas direto na planilha | só a coluna Id |

E as que são para **acionadores de tempo** (*Acionadores › Adicionar
acionador*), e não para clicar: `arquivarAuditoriaAgendada` (mensal),
`atualizarAnalisesAgendadas` (no horário que a operação quiser) e
`mudarStatusAgendados` (de hora em hora — é ela que muda o status dos casos
agendados na importação). Todas obedecem às próprias regras mesmo se chamadas
fora de hora: o arquivamento só acontece de 2 em 2 meses, as análises só
regeram o que já está ligado, e o status só muda no caso cuja data chegou.

---

## Conferir a responsividade

```bash
node Evolucao/Testes/conferir-responsividade.js
```

Abre a prévia num navegador de verdade e percorre **as 7 telas em 12
larguras** — do monitor de 1600px ao celular de 320px — e, desde a 2.06, **cada
uma das 11 seções de Configurações com um item aberto**: 312 combinações, em meio
minuto. Procura a página rolar na horizontal, o elemento que escapou da janela **ou
do próprio cartão**, e um texto por cima de outro. Tabela dentro de uma caixa que
rola de propósito não conta: rolar a tabela é a solução, não o problema.

Precisa do Playwright, e por isso fica **fora** da suíte: `rodar.js` roda com
`node` puro, sem instalar nada, e essa promessa vale mais do que ter tudo num
comando só.

---

## A varredura geral

```bash
node Evolucao/Testes/varredura-geral.js          # o servidor, função por função
node Evolucao/Testes/clicar-com-base-suja.js     # a tela, com o servidor de verdade
```

Pedido do PO: "um teste em todo o sistema para capturar bugs, erros e quebras". A
suíte confere o que cada pedido prometeu; a varredura pergunta **e quando chega o
que ninguém esperava?** Ela descobre sozinha, no código, as **100 funções
públicas** do servidor e chama cada uma em três passadas:

| Passada | O que faz |
|---|---|
| **1. O inesperado** | Cada parâmetro, um de cada vez, recebe vazio, nulo, número, texto de 5.000 caracteres, `<script>`, fórmula, Id que não existe — chamado pelos **quatro níveis** de fábrica e por alguém **sem cadastro** |
| **2. A fundo** | As chamadas que a tela fez **de verdade** (gravadas do ponta a ponta e da prévia, em `chamadas-gravadas.json`) repetidas com **um campo estragado de cada vez** — é o que alcança o miolo das funções |
| **3. Volume** | Cada resposta de leitura com **5.000 casos** na RET e na Mesa: nenhuma pode passar de 500 KB, a lição dos 40 segundos |

Tudo roda numa base **suja**: data que não existe, texto em coluna de número,
fórmula, linha em branco, emoji, e um nome com código (`<img onerror=…>`). Conta
como defeito: **erro cru do JavaScript** ("Cannot read properties of null"),
resposta que não atravessa até a tela, resposta grande e **dado entregue a quem
não tem cadastro**. Recusar com recado em português é o certo, e não conta.

O `clicar-com-base-suja.js` abre o sistema de verdade sobre essa base e clica em
tudo, entrando em cada seção e canal: erro de página, erro cru do servidor,
`undefined`/`NaN` na tela — e confere que o código guardado num nome **aparece
escrito e nunca roda**. A parte que cabe no dia a dia (as funções como
administrador e sem cadastro, e as chamadas gravadas) está **dentro da suíte**:
uma função nova é varrida no dia em que nasce.

---

## Velocidade: a configuração guardada por 5 minutos

Relato dos analistas da Mesa e da RET: lentidão no Trabalho, no **Trabalhar no
caso** e no **Cadastrar caso**, com até 9 pessoas ao mesmo tempo, e o erro dos 40
segundos. Medido (Etapa 42): cada clique fazia de 30 a 60 idas à planilha, e a maior
parte era **reler a configuração** — CANAIS, CAMPOS, listas, prazos, usuários —, que
quase nunca muda. Com bases de 200 a 800 casos, a base em si pesa pouco.

O sistema passou a guardar a configuração no **cache do Apps Script por 5 minutos**,
para todas as pessoas. A planilha continua sendo a dona do dado:

| Você muda… | Quando vale |
|---|---|
| Pelas telas (Configurações, Usuários, `atualizarPGO`) | **Na hora**: salvar limpa o cache daquela aba |
| **Direto na planilha** (CONFIG, CANAIS, CAMPOS, CATALOGO, USUARIOS, SINALIZADORES ou PAINEIS) | Em **até 5 minutos** — ou na hora, em **Configurações › Estrutura › Aplicar mudanças da planilha agora** |

**A faixa "A planilha saiu do contrato — ver o laudo"** no alto de Configurações
segue a mesma regra (Etapa 88): o resumo da estrutura fica guardado por 5
minutos, e abrir Configurações deixou de conferir aba por aba a cada vez (~96
chamadas → 8, no simulador). Criar ou apagar coluna, mexer nos campos ou nos
canais, o `atualizarPGO` e o botão **Aplicar mudanças da planilha agora** fazem
valer na hora. A seção **Estrutura** e o diagnóstico leem sempre na hora — e o
que leem renova a faixa. Cabeçalho mudado à mão aparece na faixa em até 5
minutos (ou na hora, pelo botão ou abrindo a seção Estrutura).

As bases de casos, as corretoras e as SUSEPs bloqueadas **não** entram no cache:
mudam a cada clique. Se o cache do Google falhar, o sistema lê a planilha como
sempre leu — ele deixa a tela mais rápida, nunca a derruba.

Por clique (fora o primeiro depois de 5 minutos), contando todas as idas ao serviço:

| Ação | Antes | Agora |
|---|---|---|
| Abrir o Trabalho | 47 | 11 |
| Abrir o Trabalhar no caso (formulário + caso) | 27 + 31 | 6 + 10 |
| Salvar o Alterar status | 44 | 18 |
| Salvar o Cadastrar caso | 51 | 25 |

São números do simulador; o tempo real de cada ida no Google varia. Para conferir na
sua planilha, compare em **Apps Script › Execuções** a duração de `resumoDoCanal`,
`casoParaEditar`, `alterarSituacaoDoCaso` e `cadastrarCaso` antes e depois.

> **Atualizou o código e manteve o link?** Em *Implantar › Gerenciar implantações*,
> edite a implantação e escolha **Versão: Nova versão**. Sem isso, o link continua o
> mesmo, mas roda o código antigo.

## Rodar os testes

```bash
node Evolucao/Testes/rodar.js
```

2225 testes. O critério de aceite é **cinco execuções seguidas sem falha** —
rodar uma vez não detecta teste instável.

A suíte roda contra um Google Planilhas falso que **converte valores igual ao
de verdade**: numa célula de formato Geral, `'00000010'` vira `10` e
`'000000E1'` vira `0`. Há um teste dedicado só a provar que o simulador
realmente corrompe — sem ele, os outros não valeriam nada.

## Ver as telas sem publicar

```bash
node Evolucao/Testes/gerar-previa.js
```

Escreve `previa/sistema.html` e `previa/sem-acesso.html`, que abrem em qualquer
navegador. São montados pelo **mesmo código do servidor**; só a ponte com o
Google é substituída. Serve para conferir menu, temas e navegação sem publicar
a cada mudança.

---

## A visão do dia

Cartões e fila saem da **mesma lista**, já filtrada pelo alcance do nível — por
isso o número do cartão sempre bate com o que a fila mostra. Os filtros são os
campos que já são lista: nada escrito em código. São **até 6**, e o **Status vem
primeiro**; logo depois, os campos que dependem do status — na RET, o **Status
proposta**, que a operação criou fora do contrato (Etapa 44, pedido do PO). Quando
o canal **escolhe** os filtros em Configurações, cabem **até 7** (Etapa 93): na RET,
o 7º é o **Tipo de emissão** (PPW, Emissão manual, Salesforce, Kivida).

![O Trabalho](imagens/tela-trabalho.png)

### Sem período, em duas sub-abas (Etapa 84)

Pedido do PO: tirar o filtro de período do Trabalho e dividir a RET e a Mesa em
duas **sub-abas**. O VG fica sem sub-abas — só perdeu o período.

| Canal | Aba 1 | Aba 2 |
|---|---|---|
| **RET** | **Casos em aberto**: 1º **Aguardando transmissão** (o Retido cujo Status proposta ainda não é Transmitido nem Sem alteração — a regra do prazo), 2º **Pendente**, 3º **Contatando**, 4º **Não trabalhado**, 5º **Acompanhamento** | **Casos concluídos**: os demais |
| **Mesa Diamante** | **Casos em andamento**: Em andamento | **Casos concluídos**: os demais |

- **A ordem da aba 1** é a do PO: o status (a prioridade) e, dentro dele, **do mais
  antigo para o mais recente**. Caso **sem status** (o importado da Mesa, por
  exemplo) vai para a aba 1, **no fim**. A aba 2 vem do mais recente para o mais
  antigo.
- **A aba 1 olha a planilha toda**; a **aba 2**, os **5.000 concluídos mais recentes**
  (o teto do painel, `OPERACAO.LINHAS_DO_PAINEL`), com o aviso quando há mais. Para
  um caso mais antigo, a busca de texto procura na planilha toda.
- **Cada aba diz quantos casos tem**, ao lado do nome — com texto na busca, quantos
  a busca achou em cada uma, para saber se vale trocar de aba.
- **Os cartões são os da aba**: o total e um cartão por status (na aba 1, os da
  lista, na ordem; na aba 2, os que têm caso). Os **outros cartões de Painéis** —
  valor de um campo, coluna preenchida, finalizados na célula — continuam, contados
  nos casos da aba, e aparecem na aba onde contam algum caso. Clicar filtra a fila,
  como antes.
- **O filtro Status mostra só os status da aba.** Com um status só (a Mesa, na aba
  1), ele some — e volta sozinho se outro status entrar na aba.
- **As abas conversam**: o caso que muda de status muda de aba na próxima carga
  (trocar o status recarrega a fila).
- **A última aba aberta fica lembrada**, por canal, no navegador de cada pessoa.
- Na Mesa, a aba **Reuniões** (Etapa 79) fica na mesma linha das sub-abas.

**Tudo se ajusta em Configurações › Canais de trabalho**, em "Trabalho: sub-abas":
ligar ou desligar, o nome das abas, os **status da aba 1 em ordem** (subir, descer,
tirar, acrescentar) — cada um com um nome no cartão e, se quiser, uma condição
("fica até a coluna X ser…") — e a ordem das datas de cada aba. Em "Trabalho:
filtros", **quais campos viram filtro e em que ordem** (até 7); em branco, os de
sempre (até 6). Na RET: Status, Tentativas de contato, Status proposta, Analista, Canal de
origem, Produto e, desde a Etapa 93, **Tipo de emissão** — o
`atualizarPGO()` o põe no fim **uma vez só**, se achar na RET um campo de lista ligado
com esse nome; sem o campo, não mexe em nada e avisa.

**Velocidade.** A aba 1 lê a coluna do status (e a da condição) da planilha toda e
só as linhas da aba. Quando há muitos casos espalhados pela base, ela usa a
**leitura leve**: lê só as colunas de que os cartões, os filtros e a ordem precisam,
e inteiras só as linhas que vão para a tela — aí a fila abre com **20** casos (5, 10
e 20 na hora; 50, 100 e "Todos" vão ao servidor). Sem a leitura leve, os 100 de
sempre. Quem escolhe o caminho é a régua de custo do próprio teste de volume.

Tudo o que filtra mora numa **caixa branca, com o título "Filtros"** e, do lado
direito, **quantos casos estão sendo mostrados e de qual período**. É a mesma
caixa nas duas telas que filtram — Trabalho e Produtividade RECC —, desenhada
por uma peça só (`Moldura.caixaDeFiltros`). A contagem ao
lado do título é o que evita a leitura errada mais comum: um filtro esquecido
ligado, a tela com três casos, e ninguém entendendo por quê.

Cada filtro de lista aceita **várias opções** (Etapa 72, pedido do PO). O botão
abre a lista de marcar, com quantos casos do período cada opção tem; "Aplicar",
Esc ou um clique fora fecham a lista, e só então a tela vai ao servidor — uma
vez, com tudo o que foi marcado. Dentro do filtro vale **qualquer uma** das
opções marcadas; entre filtros, o caso precisa passar em **todos** (Status
"Pendente ou Retido" **e** Canal "Telefone"). O que está escolhido aparece em
etiquetas "Filtrando por", cada uma com o "×" que a tira. A mesma peça
(`FiltroMultiplo`) serve o Trabalho, a Produtividade RECC e o segmento da Tabela
de Corretoras.

**O filtro Produto usa só o nome** (versão 2.07, pedido do PO): a lista mostra
"VIDA INDIVIDUAL", sem o código na frente. A planilha guarda o código numa coluna e o
nome em outra, e até a 2.06 o filtro procurava os dois juntos numa coluna só — não
achava ninguém. Agora ele acha o caso que tem os dois, só o nome ou só o código. O
produto que está na planilha e não está na lista de Ajustes Gerais aparece no fim da
lista do filtro. Vale também na Produtividade RECC, no relatório exportado, nas Análises
e nas regras que usam o produto (o campo que só aparece com certo produto, o prazo que
para com ele). No cadastro e no caso, a escolha continua `1101 - VIDA INDIVIDUAL`.

O primeiro filtro é a **busca digitada**, do canal escolhido — pedido do PO.
Digite e aperte **Enter**: a fila e os cartões passam a contar só os casos em
que o termo aparece. Procura nas colunas que a fila mostra, nas **colunas da
busca** do canal (Configurações › Canais de trabalho) e, desde a Etapa 44, em
**todas as outras colunas do caso** — inclusive as criadas direto na planilha,
como o Status proposta: "aguardando transmissão" acha os casos. Nas colunas de
identificador (CPF, Id, protocolo) que entram só por essa regra, a busca vale
quando o termo parece número — senão "caso número 1" acharia o caso de Id
`0000000001`. Do mesmo jeito do Buscar Caso: sem acento, sem maiúscula, e o documento com ou sem pontuação —
`123.456.789-01` acha `12345678901`. A proposta inteira (`7-0000123`) também
acha. O "x" do campo limpa a busca na hora, e trocar de canal limpa junto com
os outros filtros. É uma ida ao servidor por Enter, e não uma por letra.

**A busca procura na planilha toda, de qualquer data** (Etapa 69, pedido do PO:
"os filtros de texto ficam condicionados à data, prejudicando a busca"). Com
texto digitado, a fila e os cartões mostram o que a busca
achou em toda a base do canal, e a caixa dos filtros diz "busca na planilha
toda, de qualquer data". Os **outros filtros continuam valendo** — o analista,
o status, o cartão clicado — e quem só vê os próprios casos continua vendo só os
seus. Com sub-abas, cada aba mostra o que a busca achou nela. Quem
procura é o localizador do Sheets (o mesmo da busca rápida, Etapa 63), que lê só
as linhas em que o texto aparece; com mais casos achados do que o painel lê de
uma vez (`OPERACAO.LINHAS_DO_PAINEL`), vêm os mais recentes e a tela avisa. Com
a busca rápida desligada, ela procura nas linhas mais recentes até esse teto.
Apagar o texto volta à aba como ela é.

O **período saiu do Trabalho** na Etapa 84 (ver acima). Ele continua na
Produtividade RECC.

**A fila mostra 5 casos de cara**, os mais recentes, em todos os canais. Logo
em cima da tabela, uma barra diz quantos aparecem e oferece o resto:
"Mostrando os 5 casos mais recentes de 37 · Mostrar **5 · 10 · 20 · Todos
(37)**". As opções são as do PO — 5, 10, 20, 50 e 100 —, **só até a
quantidade que existe**: com 12 casos aparecem 5, 10 e Todos (12); com 5 ou
menos, a barra nem aparece. Trocar é **na hora** até 100: a tela abre com os
**100 mais recentes** já na mão, e só mostra mais ou menos. **"Todos"**, quando
há mais de 100, vai buscar o resto no servidor ("Trazendo os N casos…"). Foi
assim que o Trabalho deixou de estourar os 40 segundos: a fila ia inteira, e com
5.000 casos no período a resposta tinha 6 MB — hoje a abertura tem uns 85 KB,
porque a fila também vai **compacta** (só os valores; a tela remonta). Os
cartões, os filtros, a busca e o **aviso de prazo** continuam olhando todos os
casos — o aviso lista até 100 e diz quantos são ao todo. **Não é filtro** — fica fora da
caixa de filtros, não muda os cartões, e a escolha continua valendo ao trocar
de canal ou limpar os filtros. As opções e o padrão moram em `Indicadores.gs`
(`RECC_OPCOES_DE_CASOS_NA_FILA` e `RECC_CASOS_NA_FILA`).

Quando a fila sai vazia, o recado diz **onde ela olhou** — "Nenhum caso em
'Casos em aberto'" —, ou que há casos mas nenhum passa pelos filtros.

A fila vem em **grupos**: várias colunas debaixo de um título só, com a
primeira em destaque. Um caso da RET tem trinta e cinco colunas — seis lado a
lado perdem o resto, e trinta e cinco não cabem.

Os destaques são os que a operação procura ao varrer a fila, a pedido do PO:

| Canal | Grupo | O destaque |
|---|---|---|
| RET | Dados da proposta | a **proposta inteira**, `7-0000123` (código e número juntos); depois apólice e produto. O protocolo saiu — "não é usado" — e continua na busca |
| RET | Dados cadastrais | o **telefone**; nome, CPF e e-mail logo abaixo |
| Mesa Diamante | Dados do caso | o **título do e-mail**; depois ramo e assunto |

A proposta inteira sai da **junção** de duas colunas: `Código origem da
proposta + número da proposta` junta as duas numa linha só, com hífen — e
pedaço vazio não deixa hífen solto.

**A fila se monta na tela, canal a canal**, em Configurações › Canais de
trabalho › Colunas da fila — sem escrever nada. Cada grupo é um cartão: dá
para renomear, subir e descer o grupo, acrescentar coluna, mudar a ordem das
linhas, tirar uma linha, **"+ juntar…"** outra coluna na mesma linha (e
separar de novo) e criar um grupo novo. A primeira linha de cada grupo leva a
etiqueta "destaque". Coluna que sumiu da aba aparece em vermelho, para ser
tirada. O que fica gravado na planilha (`CANAIS.ColunasDaFila`) é o mesmo
texto de sempre — o editor só lê e escreve esse texto, e por isso o que já
estava montado abre igual. O destaque não quebra linha, para dar para
varrer com o olho: título de e-mail longo aparece com "…". **Passar o cursor
por cima mostra o texto inteiro**, com o nome da coluna — a pedido do PO, e
igual nas três filas: Trabalho, Busca e o detalhamento da Produtividade RECC.

### Os cartões do Trabalho: clicar filtra

**Clicar num cartão mostra na fila exatamente os casos que ele conta**, de
qualquer tipo — status, valor de um campo ("Aguardando transmissão", do Status
proposta), "preenchida: X". Clicar de novo, ou no **Total**, volta a mostrar
tudo. O cartão ligado fica marcado, e os outros cartões continuam contando o
período inteiro: eles dizem o tamanho de cada pedaço, e a fila mostra o pedaço
escolhido. O único que não filtra é "finalizados na célula", que é conta e não
coluna — passar o cursor num cartão que filtra mostra "Filtrar a fila por…". Quem resolve é o servidor, pelo
**Id** do cartão: antes a tela mandava o título, e só o cartão de status filtrava.

**Filtrar não apaga a tela** (Etapa 88). Ao clicar num cartão, escolher um
filtro, buscar ou mudar o "Mostrar", os cartões e a fila **ficam na tela,
esmaecidos**, com o aviso **"Atualizando informações…"** no alto — e são
trocados de uma vez quando a resposta chega, no mesmo ponto da rolagem.
Esmaecidos porque ainda são os números do pedido anterior; os filtros não
esmaecem. Trocar de canal ou de sub-aba limpa a tela, como antes (os números de
uma não aparecem sob o nome da outra), e um erro também. Clicou duas vezes
seguidas: vale a última (Etapa 86).

**A consulta que passa de 8 segundos avisa** (Etapa 88), em qualquer tela, no
canto: *"A consulta está demorando mais que o normal. O Prisma continua
aguardando a resposta. Não é necessário clicar novamente."* O aviso sai quando
a resposta chega; se ela vier com erro, o erro toma o lugar dele. Importar,
diagnóstico e "Medir a velocidade" não mostram esse aviso: demoram de propósito.

**O cartão que perdeu o status não trava mais nada** (Etapa 44, achado 100). Se
um status muda de nome em Ajustes Gerais, os cartões que contavam esse status
**mudam junto** — e os de valor também, quando o item renomeado é da lista do
campo. Um cartão que ainda aponta para um status que não existe:

- **some do Trabalho**, em vez de mostrar zero e esvaziar a fila ao ser clicado;
- aparece **marcado em Configurações › Painéis**, dizendo o que sumiu, para ser
  trocado ou removido;
- **não impede de salvar** os outros: só o cartão novo ou alterado é conferido.

**Os 4 cartões da RET.** O `atualizarPGO()` monta, **uma vez só**, os cartões do
Trabalho da RET na ordem pedida pelo PO: **Total de casos, Aguardando
transmissão** (do Status proposta), **Pendente** e **Contatando**; os outros
saem. Ele só monta se o status Contatando, o campo Status proposta e o item
"Aguardando transmissão" existirem — faltando algum, não muda nada e o resultado
diz o que falta. Depois disso, quem manda é Configurações (a marca
`MIGRACAO.CARDS_DA_RET`, na `CONFIG`, impede que ele monte de novo).

### O SLA da Mesa Diamante

Cada caso da Mesa tem um **selo de SLA** embaixo da situação — pedido do PO:
*"6 horas úteis; a célula funciona das 08:15 às 18:30"*, de segunda a sexta,
e *"a SLA conta até a data da primeira resposta"*.

| O caso está | O selo diz |
|---|---|
| sem resposta, dentro do prazo | **No prazo · faltam 2h10** — em verde |
| sem resposta, fora do prazo | **Fora do prazo · 1h30 além** — em vermelho |
| respondido no prazo | **SLA cumprido · em 3h** — em verde |
| respondido fora do prazo | **SLA estourado · 7h15 além** — em vermelho |

O prazo **começa** na data e hora de entrada (sem a hora, na abertura daquele
dia; caso que chega às 20h ou no sábado começa a contar na próxima abertura) e
**para na primeira resposta** — na Mesa, as colunas "Data resposta" e "Hora
resposta" (sem a hora, vale o fim do expediente daquele dia). A finalização
não conta: respondido às 10h e finalizado no dia seguinte, o SLA é das 10h.
**Caso encerrado sem a primeira resposta** — decisão do PO — para no
encerramento: a mudança para o status final ou, sem ela, a data da
finalização; senão ficaria "fora do prazo" crescendo para sempre. Só conta o
que cai dentro do expediente, de segunda a sexta — sem feriados, porque o
sistema não tem mais a lista. Passado um expediente inteiro, o selo fala em
dias úteis, e a dica diz até onde o prazo foi contado.

Tudo é **configurável** em Configurações › Canais de trabalho: horas (zero
desliga), início e fim do expediente e as colunas da data e da hora da
primeira resposta. A RET e o VG nascem sem SLA, e o selo simplesmente não
aparece neles.

### Os sinalizadores de prazo

Pedido do PO: *"um sinalizador de caso, na aba Trabalho e na Produtividade
RECC"*. Cada canal pode ter **prazos** que o caso precisa cumprir, contados em
**dias ou horas úteis** (segunda a sexta, 08:15 às 18:30 — o mesmo relógio do
SLA da Mesa). O selo aparece embaixo da situação, ao lado do SLA:

| Cor | Quer dizer |
|---|---|
| **Verde** | dentro do prazo, com folga |
| **Amarelo** | dentro do prazo, mas faltando pouco — por padrão, o último dia |
| **Vermelho** | passou do prazo |

| Canal | O prazo | Conta desde | Amarelo |
|---|---|---|---|
| **RET** | **3 dias úteis** para o caso chegar a um desfecho. Não retido, pago, cancelado e sem sucesso de contato **param o relógio sozinhos**; o **Retido** só para quando o *Status proposta* for **Transmitido** ou **Sem alteração** | a **primeira mudança de status** — *Data da primeira mudança de status*, que o sistema carimba quando o caso sai de "Não trabalhado". Até lá, **prazo cheio** | no 3º dia útil |
| **Mesa** | **48 horas úteis** para o caso ser concluído. Para na **data e horário da finalização** que o analista informou; sem ela, quando o status vira Concluído (ou Concluído na mesa, ou Sem retorno) — Etapa 58 | **Data em andamento**, que o sistema carimba quando o caso entra no status Em andamento — o cadastrado pela tela já nasce assim; o **importado entra sem status** e começa quando alguém o põe em Em andamento | nas últimas 10 horas |
| **VG** | ainda não definido: a linha existe, **desligada**, para o PO preencher | — | — |

Na Mesa, **a finalização informada prevalece** (Etapa 58, pedido do PO): com a
*Data da finalização* e o *horário da finalização* preenchidos, o prazo para ali,
mesmo que o caso tenha sido salvo como concluído dias depois — e ajustar a
finalização depois muda o selo. Concluir pelo formulário digitando a finalização
guarda a data digitada; sem digitar, o carimbo põe a do salvamento.

Quando o caso chega a um status final, o relógio **para** e o selo mostra o
resultado — *cumprido em 1 dia útil e 1h* (verde) ou *estourado, 1 dia útil e 1h
além* (vermelho). Caso encerrado de antes dos carimbos, sem data de quando
fechou, **fica sem selo**: inventar vermelho em milhares de casos encerrados
ensinaria a ignorar o vermelho. O mesmo vale para o caso da Mesa que já estava
em andamento antes de o sistema carimbar o Em andamento: sem a data, sem selo
(a atualização diz quantos são, e a coluna se preenche na planilha).

**RET: o prazo só começa quando o caso muda de status.** Pedido do PO: *"a SLA
de 3 dias úteis da RET deve ser somente se o caso mudar de status. Casos não
trabalhados ficam com a SLA cheia"*. O caso em **Não trabalhado** mostra
*Prazo de retorno · prazo cheio, 3 dias úteis* — por mais antiga que seja a
recepção. Na primeira troca de status (pelo diálogo ou pelo formulário), o
sistema carimba a data e o relógio começa. As trocas seguintes não mexem nela,
nem voltar para "Não trabalhado": o prazo já começou. O caso cadastrado direto
num status de trabalho (*1º contato realizado*, por exemplo) começa no
cadastro. A importação não carimba: caso importado em "Não trabalhado" fica com
o prazo cheio. Na atualização, os casos que **já tinham saído** de "Não
trabalhado" ganham a data mais antiga que a própria linha guardava (a última
mudança de status ou o carimbo de qualquer status); quem não guardava data
nenhuma fica sem selo, e o laudo diz quantos são.

**A hora da finalização não se perde** (Etapa 80). O "Trabalhar no caso" mostra a
"Data da finalização" só com o dia; salvar o caso não apaga mais a hora que o
Concluído gravou. E o caso que já tinha perdido a hora — finalização à meia-noite,
sem "horário da finalização" — conta até a hora da última mudança de status do
mesmo dia, e não até o fim do expediente. Era isso que fazia o prazo de 48 horas
da Mesa mostrar o dobro do tempo.

**O Retido e o Status proposta.** Na RET, "Retido" é um desfecho, mas o caso só
termina quando a proposta chega ao fim do caminho. Enquanto o Status proposta
estiver em *Aguardando transmissão* (ou vazio), o relógio **segue correndo**:
amarelo no 3º dia, vermelho depois, e o analista aparece na Produtividade. Ao
escolher *Transmitido* ou *Sem alteração*, o sistema carimba o momento em
*Data do status proposta* e o prazo para ali — cumprido ou estourado. Trocar o
status de Retido para outro esvazia o Status proposta e o carimbo.

**O aviso dos casos perto de vencer.** Pedido do PO: *"todo canal que tiver com
a SLA próxima deve ter um pop-up sinalizando qual caso está próximo de
vencer"*. Ao entrar num canal do Trabalho, se algum caso estiver no **amarelo**
do sinalizador, uma **faixa** no alto da tela diz quantos são, e **Ver os casos**
abre a lista: o caso, o status, quanto falta e um botão **Trabalhar no caso** em
cada um. Desde a versão 1.90 (Etapa 90, decisão do PO) a janela não abre mais
sozinha: a faixa fica enquanto houver caso no amarelo. **Olha
todos os casos abertos da planilha, de qualquer data** (Etapa 70, pedido do PO):
antes ele só via o período da tela, e no começo do mês os casos do mês anterior
que continuavam abertos sumiam dele. Lê a coluna do status inteira e só as linhas
que ainda correm prazo — status não Final, vazio ou fora do catálogo, e o Retido
que espera a condição —, até o teto do painel (`OPERACAO.LINHAS_DO_PAINEL`), em
até 60 pedaços da planilha; passou disso, ficam as mais recentes. Com muitas
linhas abertas (Etapa 74), lê antes só as colunas do prazo — o status, a que liga
o prazo, a data em que ele começa e a da condição —, e inteiras só as linhas que
podem estar no amarelo: o aviso é o mesmo, lendo uma fração. Entram só os
casos que a pessoa enxerga (o alcance do nível vale aqui também), e os filtros
escolhidos continuam valendo.
O vermelho já venceu e não entra; o caso parado com prazo cheio também não.
Vale para **RET e Mesa Diamante**: na Mesa, o aviso traz os casos nas últimas
10 das 48 horas úteis. Canal sem sinalizador ligado (o VG, hoje) não abre aviso.

![O aviso dos casos perto de vencer](imagens/tela-aviso-de-prazo.png)

**Na Produtividade RECC**, o bloco **Controle de prazos** mostra quantos casos
estão no prazo, vencendo, fora e encerrados dentro e fora; o **nome de quem deixou
estourar**, de quem mais para quem menos; e a lista dos casos mais atrasados
(50, com "e mais N"). Na Mesa, o **SLA de 6 horas úteis** aparece no mesmo bloco,
com quantos casos estão dentro e quantos fora.

**Tudo se ajusta em Configurações › Sinalizadores** — prazo, unidade, quanto antes
o amarelo acende, a coluna que liga o prazo, de onde ele conta, o expediente e a
**condição de parada de um status** (qual status, qual coluna, quais valores e
em que coluna o sistema anota a data) —, sem programador. A tela recusa prazo
zero ligado, amarelo igual ou maior que o prazo, coluna que não existe, status
que o canal não tem e valor que a lista da coluna não tem. A planilha antiga ganha a aba, a coluna e os
três sinalizadores rodando `atualizarPGO()` uma vez.

### As três ações de cada caso

Cada linha da fila tem três ações, nesta ordem, **em todos os canais** — RET,
Mesa Diamante e VG —, a pedido do PO, e com o mesmo desenho no **Buscar Caso** (Etapa 96).
Desde a Etapa 93 (proposta C aprovada pelo PO), **"Trabalhar no caso"** fica em cima, cheio, e
embaixo **"Status"** e
**"Excluir"**, menores, lado a lado e **com texto** — antes eram só o desenho, e a
pessoa precisava passar o mouse para saber o que faziam:

| Ação | O que faz |
|---|---|
| **Trabalhar no caso** | Abre o caso por cima da fila, **já no formulário**, preenchido com o que está na planilha, **no centro da área de trabalho** — à direita do menu, aberto ou encolhido; no celular, no centro da tela. Fechar devolve a fila exatamente como estava. **Com alguma coisa mudada e não salva** (Etapa 87), fechar pelo X, pelo Esc, clicando fora ou pelo Fechar pergunta: "Você possui alterações não salvas. Deseja descartá-las?" — **Continuar editando** ou **Descartar alterações**. Sem mudança, fecha na hora |
| **Status** (embaixo, à esquerda) | O **Alterar status**: um diálogo só com o status — o gesto mais frequente da operação. Não passa pelo formulário inteiro, e por isso funciona mesmo num caso que veio da base antiga com a proposta ou a apólice pela metade. Desde a Etapa 93, o botão **gira e fica travado** enquanto o servidor busca os status (não abre dois); no diálogo, trocar o status mostra **"Carregando o que este status pede…"** e o **Salvar fica travado** até os campos do status chegarem — e o status não muda enquanto grava. Se os campos não chegam, aparece "Tentar de novo" e o Salvar continua travado |
| **Excluir** (embaixo, à direita) | Apaga o caso **definitivamente da planilha**. Antes, um **aviso de atenção** em vermelho: o foco nasce em *Cancelar*, Enter e Esc cancelam, e só o botão "Excluir definitivamente" apaga. O que havia no caso fica na auditoria |

![O caso aberto para trabalhar](imagens/tela-caso-em-modal.png)

**Não existe mais a tela de só ler o caso.** Era o "Ver detalhes", e o PO tirou:
"não tem necessidade do sistema apenas mostrar o caso". Quem abria um caso ia
trabalhar nele — eram dois cliques e uma ida a mais ao servidor para chegar ao
formulário. Com ela saíram o "Onde o caso está" e o "Histórico do caso"; as
datas de cada etapa **continuam gravadas na linha do caso** (Data do 1º
contato, Data do 2º contato…), que é de onde sai a produtividade da RET.

"Trabalhar no caso" e "Alterar status" aparecem só para quem tem a ação de
**editar** no nível de acesso — o servidor recusaria. A Busca, a Produtividade
RECC abrem o caso do mesmo jeito.

### Trabalhar no caso: abre com o que está gravado, e fecha quando salva

O formulário abre **já preenchido com o que está na planilha** — a
**Descrição** inclusive, os valores em R$ inclusive, e o zero inclusive: na RET, "retido R$ 0,00" quer
dizer *não retido*, que é diferente de *não preenchido*. Por um tempo esses
campos abriam em branco, e quem abrisse o caso para corrigir outra coisa
apagava o valor sem ver.

**A Descrição que não vinha.** O PO viu a Descrição abrir vazia no "Trabalhar no
caso". O campo se chama *descrição* em CAMPOS, e a coluna na planilha pode
estar escrita *Descrição* ou *DESCRIÇÃO*: gravar sempre achou a coluna (compara
sem maiúscula, acento e espaço), mas abrir para editar lia pelo nome exato e
voltava vazio — e salvar em seguida **apagava** o texto. Hoje o sistema lê
**pela grafia que está na planilha** em todo lugar que cita uma coluna: os campos
do formulário, as colunas que o canal declara (status, data de entrada,
finalização…), as dos sinalizadores e os carimbos de status. Escrever "Status"
na planilha onde a configuração diz "status" não quebra mais nada; o
`diagnosticoRECC` mostra a diferença como **atenção**, para ninguém se confundir. Todos
os canais editam a descrição deles: *descrição* na RET, *Obs* no VG. A Mesa
Diamante não tem coluna de descrição — crie o campo em Configurações ›
Cadastrar Caso, e ele abre e salva como os outros.

**Salvou, o modal fecha** e a fila volta já com o que mudou. Enquanto grava, o
botão mostra **três pontinhos** e nada do modal aceita clique — nem o X, nem o
Esc, nem o clique fora. Dois cliques gravariam duas vezes, e sair no meio
deixaria a gravação a caminho sem ninguém para ver o resultado.

Abrir a edição custava **três esperas em fila**: a tela de leitura (que até o
lápis pagava), o formulário do canal e os valores do caso. Hoje a leitura não
existe, as outras duas perguntas saem juntas, e o formulário do canal fica
guardado enquanto a página estiver aberta — do segundo caso em diante é **uma
viagem só**. O botão "Salvar alterações" nasce travado e destrava só com o
formulário preenchido, e se o caso não abrir, o motivo aparece no meio do
modal — e não um "Abrindo…" parado. Na edição, só o canal que confere bloqueio de
SUSEP consulta a SUSEP: na Mesa Diamante a corretora já está preenchida, e a
consulta só acrescentava espera.

---

## O cadastro de casos

O formulário **não está escrito no código**. Ele é montado a partir da aba
`CAMPOS` toda vez que a tela abre — campo criado em Configurações aparece
sozinho, e campo oculto para o nível de acesso nem chega ao navegador.

![A tela de cadastro](imagens/tela-cadastrar-caso.png)

**A tela fica numa coluna no centro da área de trabalho** — título, canais e
formulário, com 1080 px de largura, a pedido do PO. Antes o formulário ficava
encostado à esquerda, com um vazio à direita em monitor largo. Em tela menor,
ocupa a largura toda, como sempre.

**Os botões só aparecem com o formulário pronto.** Enquanto o formulário
carrega, "Cadastrar caso" e "Limpar" ficam escondidos — nos testes com a
equipe, quem via os botões achava que devia clicar. O `Ctrl`+`Enter` também
espera.

**O botão fica inativo até os campos obrigatórios estarem preenchidos** — os
marcados com `*` —, e ao passar o mouse ele diz por quê. O Enter e o
`Ctrl`+`Enter` passam pela mesma conferência: botão travado não é segurança se
sobra outra porta. Ao lado do botão, a tela diz **o que falta** — "Faltam 2
obrigatórios: Nome do cliente, Canal de origem" —, e as ações **ficam à vista
enquanto se rola o formulário** (Etapa 75).

Ao clicar, o botão vira **três pontinhos** e nenhum botão da tela aceita
clique até a resposta chegar — dois cliques gravariam dois casos. **Gravou, a
tela mostra o próximo passo** (Etapa 86), no lugar do formulário: "Caso N
cadastrado", com **Trabalhar no caso** (abre o caso recém-cadastrado — só para
quem pode editar), **Cadastrar outro caso** (o formulário limpo, no mesmo canal)
e **Ir para o Trabalho** (para quem vê o Trabalho). Nada abre sozinho.

**Com o formulário preenchido e não cadastrado** (Etapa 87), trocar de canal,
trocar entre Caso e Reunião (na Mesa) ou ir para outra tela — pelo menu, pela busca
do alto, pelo voltar do navegador ou pelo botão de recarregar a tela — faz a mesma
pergunta do "Trabalhar no caso". **Recarregar ou fechar a página** mostra o aviso do
próprio navegador (o texto é dele, e cada navegador escreve o seu). Nada fica guardado
no navegador: nem CPF, nem nome — decisão do PO. Até a 1.85,
gravar levava direto ao Trabalho, onde o caso novo nem sempre aparecia: na aba 1
ele entra no fim da ordem.

O selo da SUSEP é **consultado uma vez por SUSEP digitada** (Etapa 86): sair do
campo de novo, sem mudar, não consulta outra vez, e a resposta que chega depois de
a SUSEP ter sido trocada é descartada. Ele responde três coisas, e as três são informação: **liberada**
com o segmento, **bloqueada** com o motivo, ou **não encontrada** — que não é
erro, é uma corretora que o cadastro ainda não conhece.

E o selo faz mais uma coisa: **preenche o nome da corretora**. A resposta dele
já traz o nome, vindo do cadastro de Corretoras Diamante, então isso não custa
uma segunda ida ao servidor. Ele preenche quando o campo está vazio — ou
quando o que está nele foi este mesmo preenchimento. O que a pessoa digitou
por cima fica: escrever em cima de uma correção feita de propósito é pior que
não preencher.

**CPF ou CNPJ, na Mesa.** O campo do documento aceita os dois: a máscara é
de CPF até 11 dígitos e vira de CNPJ no 12º, e dá para **colar do jeito que
vier** — com pontos, barra, traço, até com "CNPJ:" na frente. A formatação é
só da tela: a planilha recebe **só os números** (`12345678000190`), na mesma
coluna de sempre (na planilha, `CPF_CNPJ` desde a 2.03) — nome de coluna é contrato com quem lê a planilha.
O servidor aceita 11 ou 14 dígitos e diz os dois no recado quando vem outro
tamanho. Na RET o CPF continua só CPF.

**As datas são o calendário do navegador**, nos formulários e no de/até dos
filtros. **A primeira data de cada formulário já vem com hoje** (a do
protocolo da RET, a de recepção da Mesa e a do protocolo do VG), e o
calendário **não deixa escolher depois de hoje** — o servidor recusa do mesmo
jeito. A exceção é o início da vigência do VG, que aceita o mês que vem. Por
uma rodada as datas foram texto com máscara dd/mm/aaaa; ficou ruim para os
analistas, e o PO pediu o calendário de volta. O calendário mostra a data no
formato do **idioma do navegador**: com o Chrome em português, dd/mm/aaaa —
num Chrome em inglês ele pede mm/dd/aaaa, e foi assim que uma analista gravou
10 de maio achando que era 5 de outubro. Dia que não existe — `31/02/2026` —
é recusado pelo servidor, em vez de virar 3 de março calado.

**A SUSEP tem letra**: `RET00J`. Todo campo que pede SUSEP aceita e guarda
exatamente o que foi colado — letra, dígito, caixa e pontuação. Só números
(`77777777`), só letras (`jamjamm`) ou os dois (`7dmd8gs`), qualquer que seja o
tipo ou a máscara escolhidos para o campo em Cadastrar Caso. Só o espaço
das pontas sai, e por um motivo concreto: quem copia de outra planilha traz
`" RET00J "` sem ver, o selo acha a corretora assim mesmo (ele compara
normalizado), e o estrago só aparece depois, no relatório ou na fórmula que cruza
pelo texto cru.

### A proposta repetida no mês

Na RET, ao digitar a proposta aparece um selo logo abaixo do campo, do mesmo
jeito que o da SUSEP: **vermelho** quando a mesma proposta já foi cadastrada
**no mesmo mês**, dizendo **com quem ela está** — "Já cadastrada em outubro de
2026: com Ana Martins (caso 0000000012, Pendente)" —, e verde quando não há
outra.

- **Sinaliza, não impede.** O cadastro segue: quem decide se é engano ou um
  segundo pedido do cliente é quem está atendendo.
- **O mês é o da data do caso**; com a data em branco, o de hoje. A mesma
  proposta em outro mês não acende — voltar meses depois é pedido novo.
- **Os dois pedaços precisam bater**: `7-0000123` e `58-0000123` são propostas
  diferentes.
- **Na edição, o próprio caso não conta** como repetição dele mesmo.
- Aparece só onde o formulário tem o campo da proposta — hoje, a RET. Não há
  configuração nova: canal sem proposta não tem o que repetir.

A conferência lê **só a coluna do número da proposta** e, depois, só as linhas
em que ele bateu — a mesma regra da busca, para não pesar numa base grande.

### Proposta e apólice: digitadas inteiras, gravadas em pedaços

A proposta vem com **um hífen** (`7-0000000` ou `58-0000000`) e a apólice com
**dois** (`12-1391-0000000`). Digita-se inteira, numa caixa só, e a planilha
recebe em **colunas separadas** — é o que os relatórios precisam. A nova proposta
segue a regra da proposta.

Abrir o caso de novo faz o caminho de volta: as colunas se juntam e o campo
mostra o valor inteiro. Vale também para o produto, que é escolhido como
`1101 - VIDA INDIVIDUAL` e gravado como código numa coluna e nome em outra.

Isso **tem de ser um lugar só** — e por um tempo não foi. A edição juntava a
proposta e o detalhe não; e o produto, nenhum dos dois juntava. O detalhe
mostrava `0000000` no lugar de `58-0000000`, e — pior — salvar um caso da RET
com produto era **recusado**, num campo que a pessoa nem tinha tocado.

### Um campo que aparece conforme outro

Pedido do PO: *"quando eu seleciono o status como retido, pago, cancelado, ou
quantos forem necessários, seja permitido gerar outro campo seletor"*. Foi assim
que nasceu o **Status proposta**, com os valores *Transmitido*, *Aguardando
transmissão* e *Sem alteração*.

O passo a passo, sem programador:

1. **Configurações › Ajustes Gerais** — crie a lista *Status proposta* e os três
   itens.
2. **Configurações › Cadastrar Caso › Criar campo** — *Status proposta*, tipo
   seletor (pede a senha de administrador, porque cria uma coluna na base).
3. No campo criado, escolha a **Lista de opções** *Status proposta* e, em
   **Quando este campo aparece**, *Só quando "Status" for…* — e marque Retido,
   Pago, Cancelado, ou quantos precisar. Salvar.

A partir daí o campo aparece no formulário **só** com esses status. Escondido,
ele não é cobrado (mesmo marcado como obrigatório) nem gravado. E se a pessoa
trocar o status para um que não o mostra, o valor é **esvaziado** — pelo
formulário ou pelo diálogo rápido de status. Abrir um caso antigo **não** apaga
nada: só a troca esvazia.

> Desde a Etapa 39, o diálogo rápido de **Alterar status** também pergunta: ao
> escolher o status, ele mostra os campos que aquele status faz aparecer (o
> Status proposta no Retido, a tentativa de contato no Sem sucesso…) e os que
> ficam obrigatórios nele, já com o valor que o caso tem. O que faltar é dito
> pelo nome, e o status não muda até estar completo.

A tela recusa o que faria o campo nunca aparecer: um valor que a lista do campo
que manda não tem, o campo mandando em si mesmo e dois campos que esperam um
pelo outro.

### Um campo que é obrigatório conforme outro

Pedido do PO: *"quando o status for preenchido como retido, o valor retido deve
ser obrigatório incluir"*. Em **Configurações › Cadastrar Caso**, cada campo tem,
abaixo de "Quando este campo aparece", o **Quando este campo é obrigatório**:
*Só quando "Obrigatório" estiver marcado* (o de sempre) ou *Só quando "Status"
for…* — e os valores, quantos forem.

O **Valor do prêmio retido** já vem assim de fábrica: aparece em **todos** os
status, e só é cobrado no **Retido**. Vale nas três portas:

| Porta | O que acontece no Retido sem o valor |
|---|---|
| **Cadastrar caso** | o asterisco aparece ao escolher Retido, e o botão fica travado até preencher |
| **Trabalhar no caso** | o asterisco aparece ao escolher Retido; salvar sem o valor é recusado com o nome do campo, e nada é gravado |
| **Alterar status** (o botão da fila do Trabalho) | o diálogo pede o valor ali mesmo; sem ele, diz "Para 'Retido', confira: Valor do prêmio retido — é obrigatório" e o status não muda |

O servidor confere de novo nas três — quem chamasse por fora da tela também
ouviria o recado. "Obrigatório" marcado continua valendo para todos os status.

### A opção da lista vai para a planilha como está escrita

Relato do PO: a **tentativa de contato** escolhida ("Caixa postal", e até o
"1ª tentativa" de fábrica) ia **em branco** para a planilha, pelo cadastro e pelo
Alterar status (achado 98). A coluna estava declarada como número; agora é texto.
E se um dia outra coluna tiver o mesmo engano, a gravação é **recusada com o nome
da coluna** — em vez de gravar vazio sem avisar.

### O desenho do caso aberto (Etapa 93, Estilo B)

O PO escolheu, entre dois estilos, o **"Cabeçalho-resumo + abas"**:

- **Em cima:** "CASO 0000000012 · RET" e, em destaque, o **nome do cliente**. Embaixo,
  os **cartões** do que mais se consulta: **Status** (com a cor do status),
  **Prazo** (o mesmo selo da fila, como "vence em 7h24"), **Analista** e **Proposta**.
  Só entra o que o caso tem. Os cartões mostram o caso **como estava ao abrir**:
  mudar o status no formulário só vale depois de salvar.
- **Abas:** **Dados do caso** (o formulário), **Linha do tempo** e **Da planilha**
  (as colunas que o formulário não pergunta), com o número de itens de cada uma.
  Aba vazia não aparece.
- **Seções numeradas** (1 Caso, 2 Cliente…) com o selo **"✓ completa"** ou
  **"1 obrigatório"**. Todas nascem **abertas**; um clique no título **recolhe**. Se
  salvar der erro, a seção com o problema reabre e a aba volta a ser a dos dados.
- **No pé:** "Falta 1 obrigatório: …" e **"Alterações não salvas"** quando algo mudou.

O nome e os cartões saem do **formulário que a pessoa vê**: campo oculto para o
nível não aparece no cabeçalho. O que o modal grava e confere **não mudou**.

### Trabalhar no caso traz tudo o que está preenchido

Um caso importado chega com valor em colunas que o formulário não pergunta: a
origem da importação, a data dela, os carimbos de contato. Elas aparecem
**na aba "Da planilha"** (até a 1.92, embaixo do formulário), atrás de um aviso: são as colunas que o formulário não
pergunta — as do sistema e as **suas**, escritas direto na planilha.

- **As suas se corrigem ali mesmo.** Pedido do PO: *"preciso ter a opção de editar
  esse modal, assim fica mais fácil caso algo fique fora de formato"*. A coluna sua
  com valor vira uma **caixa de texto**; o que você corrigir é gravado junto com o
  resto, em "Salvar alterações". Esvaziar apaga, como no campo do formulário.
- **As do sistema continuam só leitura.** Deixar reescrever "Quem mudou o status"
  ou uma data de status à mão faria a produtividade e os prazos dependerem do que
  alguém digitou, e não do que aconteceu. O servidor confere: coluna do sistema ou
  de campo mandada por fora é recusada, com o nome dela.

Para a coluna sua aparecer também no **cadastro** de casos novos, cadastre-a em
Configurações › Cadastrar Caso — aí ela vira campo do formulário.

Coluna **vazia** que ninguém declarou no formulário não entra — a BASE_RET tem
quase cinquenta colunas, e listar as vazias encheria a tela de travessões
escondendo justamente o que está preenchido. E campo **oculto para o nível**
também não aparece aí: escondido no formulário, escondido na leitura.

Abrir o caso **não lê a auditoria** — ela só servia ao histórico, que saiu com
a tela de leitura. O tamanho da trilha não pesa mais no clique.

---

## Achar um caso que a fila não mostra mais

O Trabalho abre no mês corrente — do dia 1 até hoje —, de propósito. Quando o cliente liga
citando um protocolo de abril, é aqui que se procura.

**A busca da barra superior** leva para cá: digite e aperte Enter, de qualquer
tela, e o Buscar Caso abre já procurando o termo. Antes a caixa estava lá e
não fazia nada. Quem não tem o Buscar Caso no menu não vê a caixa.

![A busca](imagens/tela-buscar-caso.png)

A tela existe sobre uma regra: **ler a coluna antes de ler as linhas**. Uma
base de 200 mil linhas por 39 colunas são 7,8 milhões de células — ler tudo
estoura o tempo do Apps Script. Lemos só as **colunas de busca** que o canal
declarou, anotamos em quais linhas o termo aparece, e só então lemos inteiras
as poucas que casaram.

A comparação **ignora máscara nos dois sentidos**: `123.456.789-01` acha
`12345678901` e vice-versa.

**Cada marcação procura na linha toda do caso** (Etapa 83, pedido do PO: "toda vez
que busco algum dado e não retorna nada"). RET procura na BASE_RET, Mesa Diamante
na BASE_MESA e VG na base dele — em **todas as colunas**, como a busca do Trabalho
(Etapa 44): o título do e-mail e o protocolo na Mesa, o telefone e o e-mail na RET.
É a mesma regra das duas buscas (`aplicarBusca_`): o mesmo termo acha os mesmos
casos. A tela diz "procura em todas as colunas de BASE_RET". As **colunas da busca**
do canal ficaram como reserva: valem quando o localizador está desligado ou não acha
nada na linha toda, e no histórico.

**Desde a Etapa 82, nem a coluna é lida inteira.** O localizador do próprio Sheets
(o mesmo da busca da fila, Etapa 63) aponta em quais linhas o termo aparece, e a
comparação de sempre confere só essas. Na aba ERROS do PO, cada busca gastava
~7,6 s lendo as colunas de busca. Duas exceções, de propósito: a coluna de data,
hora, número ou dinheiro continua sendo lida (o texto que a célula mostra não é o
valor comparado), e quando o localizador **não acha nada** no canal, as colunas são
lidas como antes — "nada encontrado" nunca depende só dele. `OPERACAO.BUSCA_RAPIDA`
= NAO na CONFIG volta tudo à leitura. O **histórico** também lê as linhas achadas
em blocos, e não mais uma ida à planilha de fora por linha. E quando há uma **planilha legada** apontada, ela
entra como uma origem a mais — lida como está, em leitura, sem prometer
edição do que não é caso do sistema.

### Pesquisar por (Etapa 89)

Pedido do PO: "as pesquisas operacionais mais frequentes utilizam apenas quatro
informações". Abaixo da caixa, o seletor **Pesquisar por**:

| Opção | Onde procura na BASE_RET |
|---|---|
| **Proposta** | `Código origem da proposta` + `número da proposta` — com ou sem hífen: `7-0000123`, `70000123` e `0000123` acham |
| **Nome do segurado** | `nome do cliente` (é o nome da coluna na RET) — sem acento, sem maiúscula |
| **Apólice** | `cod_sucursal` + `cod_ramo` + `Num_apolice` — o número sozinho **e** a apólice completa `12-1391-0000000` |
| **CPF** | `CPF` — com ou sem pontuação |
| **Busca rápida — os quatro campos** | os quatro acima. CPF, proposta e apólice comparam pelos dígitos quando o termo parece número |
| **Busca avançada — todas as colunas** | a busca de sempre (1.88), em todas as colunas — protocolo, e-mail, SUSEP, telefone… |

- **Vale só na BASE_RET.** Mesa, VG, o histórico e a base legada procuram como sempre,
  em qualquer opção, e as marcações de "Onde procurar" continuam valendo.
- **Nenhum registro antigo se perde:** procura até a última linha, e os testes acham os
  casos das linhas 10, 1.000, 10.000, 20.000 e 50.000 na RET, na Mesa, no VG, no
  histórico e na base legada. Mais de 100: mostra os 100 mais recentes e diz quantos achou.
- **A tela abre na busca avançada**, e o navegador lembra a última escolha de cada
  analista (só a opção, nenhum dado de caso). Na RET, o resultado diz onde procurou.
- **Por dentro:** lê só as colunas do campo (ou, numa base grande, usa o localizador só
  nelas), compara com a mesma regra da busca avançada e só lê inteiros os casos que vão
  para a tela. As permissões vêm antes do corte dos 100. Se uma coluna do campo sumir da
  planilha, a busca avançada responde, com aviso.

**Medir na planilha de verdade.** A aba ERROS registra cada busca com o nome da opção
(`buscarCasos · CPF`, `buscarCasos · Busca rápida — os quatro campos`; a avançada continua
`buscarCasos`), com o tempo lendo e procurando. Ela só registra o que passa do limite
(8 s). Para comparar num dia normal: em `CONFIG`, ponha `OPERACAO.SEGUNDOS_DA_CHAMADA_LENTA`
= `1`, faça as mesmas buscas em cada opção, leia a aba ERROS e volte o valor a `8` (ou
apague a linha). Rode também **Configurações › Estrutura › Medir a velocidade**: a ida
pequena e a aba inteira da BASE_RET dizem se a régua de custo (1 procura do localizador ≈
19 mil células) vale na sua planilha.

---

## O que a operação entregou — a Produtividade RECC

![A Produtividade RECC](imagens/tela-produtividade.png)

A tela abre pelos **cartões**, porque é o cartão que responde a pergunta: para a
RET, quantos **reteve**, quantos **não reteve**, quantos **já foram contatados**,
quantos estão **cadastrados** e quantos **pendentes**. O gráfico vem depois, e é
a explicação.

"Já contatados" sai do **carimbo**, e não do status de hoje. Um caso que passou
do "1º contato realizado" e hoje está em "Retido" continua tendo sido contatado
— contar pelo status diria zero, e a operação concluiria que ninguém ligou para
ninguém. A coluna de carimbo não esquece.

O carimbo não precisa vir de um status. O **item de uma lista** também carimba:
na RET, com o status "Contatando" e a lista de tentativas ao lado, "1ª tentativa
de contato sem sucesso" aponta para **Data do 1º contato** e "2ª tentativa…" para
**Data do 2º contato** — escolhidas num menu, em Ajustes Gerais. "Já contatados"
segue contando pela mesma coluna.

E o carimbo vale para **toda** porta: o diálogo de alterar status, o
formulário inteiro de "Trabalhar no caso" e o cadastro de um caso novo. Por um tempo só o
diálogo carimbava, e o mesmo caso na mesma situação ficava com data ou sem data
conforme onde a pessoa tivesse clicado — a conta ficava pela metade sem errar
em nada visível. É o achado 43.

**Esta tela é da EQUIPE, e não tem botão para trocar.** Quem quiser o número de
uma pessoa dentro da equipe usa o filtro de Analista — isso é recortar a equipe,
e não trocar de assunto.

**Quem vê a produtividade de quem é NÍVEL DE ACESSO**, com quatro respostas:

| Alcance | O que o nível vê aqui |
|---|---|
| **Bloqueado** | a tela não abre — some do menu |
| **Próprios** | só os casos da própria pessoa |
| **Equipe** | quem trabalha no mesmo canal que ela *(o padrão)* — com dois canais, a equipe do canal aberto |
| **Canal** | o canal inteiro, de todos os analistas |

Isso é **independente do "até onde enxerga"** do nível. Um analista com escopo
"próprios" e Produtividade em "equipe" vê a equipe **aqui** e continua vendo só
os casos dele na fila de trabalho: são duas perguntas diferentes — "o que eu
tenho para fazer" e "como a equipe está indo" —, e elas não precisam ter a mesma
resposta.

E **quais** canais aparecem continua sendo a lista de canais do nível: quem abre
só a RET e tem "o canal inteiro" vê a RET inteira, não a Mesa Diamante.

### Exportar relatório: os casos, uma linha cada

Na caixa de filtros, o botão **Exportar relatório** (Etapa 73, pedido do PO)
aparece para quem tem a permissão *exportar*. A caixa pede três escolhas:

1. **O período** — o do relatório, e não o da tela: abre igual ao da tela e muda
   sem mexer nela. Por data ou por mês, pela coluna de data do canal.
2. **Qual relatório** — os prontos (**Casos que vieram da Central**, **Todos os
   casos do período**, **Casos fora do prazo**, **Retidos e não retidos**), **Por
   uma coluna, à escolha** (um campo de lista e os valores que entram) ou **O que
   está filtrado na tela**. O canal só mostra os que fazem sentido para ele.
3. **As colunas do arquivo** — as da planilha, inclusive as que a operação criou.
   Abre com as da fila, e a escolha fica guardada para a próxima vez, por pessoa
   e por canal.

**Conferir** mostra o resumo — quantos casos, de quando a quando, qual recorte,
quantas colunas — e só então o botão vira **Exportar N casos**. Qualquer mudança
pede a conferência de novo: o que sai é sempre o que foi lido no resumo.

O arquivo é um CSV separado por ponto e vírgula, que o Excel em português abre
sem perguntar nada: uma linha por caso, data em dd/mm/aaaa, dinheiro como número,
e o CPF sem perder o zero à esquerda. "Baixar arquivo" entrega o arquivo; se o
navegador barrar o download, o texto fica logo abaixo para copiar. Cada exportação
entra na auditoria (`relatorio.exportar`). Quem só enxerga os próprios casos na
Produtividade exporta só os seus, e o campo oculto para o nível não sai no arquivo.
Exceção conhecida: no campo que ocupa mais de uma coluna (produto, proposta, apólice), só
uma delas some — está na lista do que espera decisão, em [`05-progresso.md`](05-progresso.md).

### O valor retido acumulado: três meses, dia a dia

Logo depois dos prêmios (Etapa 77, pedido do PO), três linhas: o mês atual e os
dois anteriores. Cada ponto é **quanto a equipe já tinha retido do dia 1 até
aquele dia** — a soma do "valor do prêmio retido" dos casos Retidos, pela "Data
reteve". É a pergunta "no dia 10 do mês passado já tínhamos quanto?", respondida
para os três meses de uma vez; a tabela embaixo dá o número de cada mês até o dia
de hoje.

Não segue o período de cima: o período é pela data de entrada do caso, e este
gráfico é pela data em que ele reteve. Na RET (Etapa 98), a retenção de um caso
recebido no mês anterior, feita até o 3º dia útil, entra no **último dia** do mês
anterior (ver "Em que mês o caso da RET conta"). Os filtros de lista valem — escolher um
analista mostra a curva dele. Conta o caso que **está** Retido: o que reteve e
depois mudou de status sai da soma.

**A coluna de %** (versão 2.01): a tabela embaixo do gráfico ganhou "**dezembro x este mês**" —
(mês atual − o mês) ÷ o mês, comparando **até o dia de hoje** de cada um, com uma casa decimal: "▲ acima
105,0%" em verde, "▼ abaixo 12,4%" em vermelho. O mês atual é a referência ("—"); o mês com R$ 0,00 até
aquele dia fica sem %.

### O mês dia a dia e a meta da equipe (RET)

Pedido do PO (versão 2.01), com a aba "Semanal" da planilha dele como modelo. Logo abaixo do retido
acumulado:

- **O calendário do mês**, de segunda a sexta, com o prêmio retido de cada dia útil (pela competência
  da 1.98: o retido até o 3º dia útil de um caso do mês anterior conta no mês anterior). Feriado aparece
  escrito; hoje vem destacado; os dias que ainda não chegaram ficam apagados.
- **A % pequena de cada dia** compara com o **mesmo dia do mês passado** ("▲ 16,4% vs 06/11"). Se aquele
  dia foi fim de semana ou feriado — ou é o dia 31 que o mês passado não teve —, vale o **último dia útil
  antes dele**, e a data dele aparece ao lado (o 01/12/2026 compara com 30/10, porque 01/11 foi domingo e
  02/11, Finados). Referência com R$ 0,00 fica "—". **Hoje também tem %**, e ela muda conforme os
  retidos do dia entram.
- **Os seis números**:

| Número | Conta |
|---|---|
| Resultado atual | a soma do mês até agora |
| Média por dia atual | o resultado ÷ os dias úteis **até hoje, contando hoje** |
| Média por dia para bater a meta | a meta ÷ os dias úteis do **mês inteiro** (fixa no mês) |
| Falta | a meta − o resultado ("Meta batida" quando passa) |
| Valor alvo | a **meta do mês do aviso no Chat** (Configurações › Canais de trabalho › RET) |
| Resultado previsto | a média atual × os dias úteis do mês |

- **Sempre a equipe inteira**: o filtro de analista não muda o quadro (a meta é da equipe). Quem só vê a
  própria produtividade não recebe o quadro. Sem a meta informada, a média para a meta, o que falta e o
  valor alvo saem, e o quadro diz onde informar.
- Usa os mesmos casos que o gráfico já leu: nenhuma ida a mais à planilha.

### A RET: os prêmios primeiro, a equipe por último

Pedido do PO para a Produtividade da RET (Etapa 46; os outros canais seguem como
estavam):

1. **Os cartões**, e **embaixo de cada status, a soma do prêmio anual** dos casos
   dele — "R$ 2.400,00 de prêmio anual". No **Retido**, a soma é a do **prêmio
   retido** (`valor do prêmio retido`), o que de fato ficou. No **Não trabalhado**,
   a do **prêmio mensal** (Etapa 54): é o que a operação preenche nesses casos.
2. **O gráfico dos prêmios**, logo depois dos cartões: três barras — **prêmio
   anual** (`valor do prêmio`), **prêmio mensal** (`prêmio mensal`) e **prêmio
   retido** —, com a soma de cada um e de quantos casos ela vem. Não há "total":
   anual mais mensal mais retido não é uma conta que exista. **Desde a 2.05, o
   prêmio retido soma só os casos que estão Retido** — como o retido acumulado, a
   meta e o aviso no Chat (um valor que veio pela importação ou foi digitado direto
   na planilha num caso de outro status somava aqui e em nenhum outro lugar). E o
   **nome "Prêmio retido" (ou a barra) abre a lista dos casos** que formam o valor,
   com a coluna do valor no fim — o jeito de conferir qual caso está somando o quê.
3. O resto da tela, como era — menos o gráfico **"Valor por situação"** (Retido,
   Não retido, Sem sucesso de contato…), que saiu a pedido do PO: "já virá abaixo
   dos cards". Canal sem os prêmios continua com ele.
4. **Tentativas até o sucesso** (Etapa 47) — ver logo abaixo.
5. **Por último, um quadro por analista**: uma linha por pessoa, com o total de
   casos, quantos em cada status (só os status que aparecem) e os três prêmios, e a
   linha de total embaixo. Caso sem analista entra como "Sem analista".

Tudo obedece aos filtros e ao período da tela. Canal sem as três colunas de prêmio
não ganha nem o gráfico nem o quadro.

### Tentativas até o sucesso: quantos contatos até falar com o cliente

Pedido do PO (Etapa 47): "precisamos medir quantas vezes precisamos contatar o
cliente para ter sucesso", e "a quantidade de contatos por CPF". A regra é a da
operação: enquanto tenta, o analista usa o status **Contatando**; a **1ª e a 2ª
tentativa** sem sucesso ficam carimbadas em **Data do 1º contato** e **Data do 2º
contato**; na 3ª, o status vira **Sem sucesso de contato**. **Sucesso é Retido ou
Não retido** — falou com o cliente.

Nada novo é gravado: a conta sai dos carimbos, que não se apagam quando o caso
muda de status. (A coluna "tentativas de contato" não entra: ela se esvazia quando o
caso sai do Contatando.)

| O caso | Contatos |
|---|---|
| Retido ou Não retido, **sem** tentativa carimbada | sucesso no **1º** contato |
| … com a Data do 1º contato | sucesso no **2º** contato |
| … com a do 1º e a do 2º | sucesso no **3º** contato |
| Sem sucesso de contato | as tentativas carimbadas + 1 (a 3ª, que virou o status) |
| Qualquer outro status | ainda tentando: só as carimbadas |

**Retidos por contato · equipe** (Etapa 99, pedido do PO): logo depois do gráfico "Em qual
contato o cliente atendeu", uma tabela com o **total da equipe** — uma linha por contato e o
Total — com os Sucessos, os Retidos, a **% retidos** (Retidos ÷ sucessos naquele contato) e o
**Prêmio retido** (a soma do "valor do prêmio retido" dos casos Retido). Contato sem sucesso
nenhum mostra a % como "—". A tabela **por analista** continua como era.

O bloco mostra **quantos sucessos**, a **média de contatos por sucesso**, quantos
sem sucesso e quantos ainda tentando; o gráfico "Em qual contato o cliente atendeu";
a mesma conta **por analista**; e **Contatos por CPF** — o mesmo cliente em dois
casos soma os contatos, e o desfecho diz em qual contato deu certo ("Retido no 2º
contato"). A tabela traz **só os CPFs com 2 casos ou mais** no período (pedido do PO,
29/10: é a tabela dos clientes que voltaram) e diz quantos de um caso só ficaram fora;
lista os 100 com mais contatos e diz quantos são ao todo; caso sem CPF fica fora dela,
e é contado.

> **Vale para o que foi trabalhado com os carimbos ligados.** Um caso de antes de
> a 1ª e a 2ª tentativa carimbarem aparece como sucesso no 1º contato. O filtro de
> período da tela é o jeito de olhar só o que veio depois.

### Coluna que você criou, fora do contrato

O laudo da planilha (Configurações › Estrutura e `diagnosticoRECC`) separa duas
coisas, e nenhuma delas é problema:

| A coluna… | O laudo diz | O sistema |
|---|---|---|
| **foi criada em Configurações › Cadastrar Caso** | nada (na Estrutura: *campos criados em Cadastrar Caso*) | a conhece: o formulário grava nela e o caso a mostra — inclusive se o campo for desligado |
| **foi escrita direto na planilha, sem campo** | *colunas suas, fora do contrato* — informação, **sem alarme** | não mexe nela. **Com valor, ela aparece em "Trabalhar no caso", numa caixa para corrigir**; vazia, não enche a tela |

Por um tempo o laudo tratava as duas como "a mais", dava **atenção** e dizia que o
sistema "ignora o que não conhece" e que a coluna "fica vazia para sempre" — e as
duas frases erravam (achado 89).

### Os atendidos da Mesa: o sistema somado ao chat

![Os atendidos da Mesa Diamante](imagens/tela-produtividade-mesa.png)

Pedido do PO: *"implemente na Produtividade RECC, para a Mesa Diamante, a leitura
de uma planilha apartada de casos atendidos pelo chat"* e *"na Produtividade da
Mesa, os gráficos de atendidos, somando os casos cadastrados no sistema e os
casos atendidos por nome do analista"*. Só a **Mesa Diamante** tem o bloco
**Atendidos**. Ele mora numa **aba à parte** dentro da Produtividade da Mesa —
**Equipe** (cartões, gráficos e prazos, como nos outros canais) e **Atendidos
(e-mail + chat)** —, porque, palavra do PO, a Produtividade "ficou bagunçada com
muitas informações sobre a Mesa Diamante".

**Dois seletores no topo da aba**, e trocar um deles não volta ao servidor — todos
os números e gráficos mudam na hora:

| Seletor | Opções | O que escolhe |
|---|---|---|
| **Origem** | Todos · E-mail · Chat | **E-mail** são os casos cadastrados no sistema; **Chat**, os atendimentos importados. É a definição do PO (*"E-mail: casos do sistema e chat: casos importados"*): o campo Canal do caso não entra |
| **Ramo** | Total · Vida em grupo · Vida individual | Os gráficos passam a contar só aquele ramo — e o **Top 5 é refeito** dentro dele (os cinco primeiros de Vida em grupo não são os cinco do total) |

Pedido do PO: *"Top 5 VG, VI e total"* de assuntos, analista, corretoras, sucursal
e SUSEP. Os resumos em cima mostram o total e, em "Todos", a divisão e-mail ×
chat; escolhida uma origem, só o total dela.

| Gráfico | O que conta |
|---|---|
| **Atendidos por analista** | uma barra por analista (até 15). Nomes escritos de jeitos diferentes (`diego castilho`, `DIEGO CASTILHO`) viram uma pessoa só, com o nome do cadastro de usuários |
| **Top 5 corretoras** | quantos atendimentos cada corretora teve. O nome vem do **cadastro de corretoras, pela SUSEP** — a planilha do chat nem precisa trazê-lo, e duas bases que escrevem a mesma corretora de jeitos diferentes viram uma barra só |
| **Top 5 SUSEPs** | o mesmo, por SUSEP |
| **Top 5 sucursais** | no chat, vale a **sucursal que a planilha de origem trouxe** (Etapa 41); sem ela — e sempre nos casos do sistema, que não têm a coluna —, a **do cadastro de corretoras, pela SUSEP**. Sem nenhuma das duas, o atendimento é contado à parte |
| **Top 5 assuntos** | o mesmo, por assunto |
| **Top 5 consultores** | o consultor também vem do cadastro de corretoras, pela SUSEP |
| **Vida individual ou Vida em grupo** | uma rosca, **só na visão Total** (num ramo só seria uma fatia de 100%). `VG`, `vida em grupo`, `VI` e `Vida Individual` valem; outro texto fica como veio |
| **Atendimentos do chat por fila** | pedido do PO (29/10): uma barra por fila (até 15), **só das linhas do chat** — o caso do sistema não tem fila, e por isso a visão E-mail não traz o gráfico. A coluna **Fila** nasce em branco na aba `ATENDIMENTOS_CHAT` e já aparece no de-para da importação; a linha sem fila é contada à parte, no rodapé |
| **Área responsável (e-mail)** | versão 2.02, pedido do PO: as **5 áreas** com mais casos de e-mail e, sempre por último e em cinza, os casos **sem área** em duas barras — **"resolvido na célula"** (finalizado sem área) e **"em aberto"** (ainda sem finalização). Aparece em **Todos** e **E-mail**, contando só os casos do sistema; a visão Chat não traz o gráfico |
| **Atendimentos do chat por tabulação** | versão 2.02: as **5 tabulações** com mais atendimentos, **só do chat** (aparece em Todos e Chat). A linha sem tabulação é contada à parte, no rodapé |
| **Atendimentos do chat por sub assunto** | versão 2.02: os **5 sub assuntos** com mais atendimentos, só do chat, do mesmo jeito |

Cada gráfico traz, embaixo, a **tabela com os atendimentos** — uma coluna só,
porque o número é o pedido; quem quer ver só e-mail ou só chat usa o seletor de
origem. Só os 5 maiores aparecem (o analista, até 15), **sem "Demais valores"**
— a soma da tabela é entre eles (Etapa 53); o atendimento que não traz a informação (sem SUSEP, sem assunto…) **não
entra no ranking** e é contado à parte, no rodapé do gráfico. O atendimento sem
ramo só conta no Total.

**Trazer o chat** é pela tela de **Importação**: escolha a **Mesa Diamante** e
**Atendimentos do chat**, cole as linhas ou dê o link da planilha, confira e
importe — o mesmo caminho dos casos. Até a Etapa 38 o PO apontava a planilha do
chat em Configurações › Estrutura e o sistema a lia a cada abertura; palavra dele:
"ficou confuso e não consegui fazer a junção". Agora os atendimentos **entram** no
Prisma, na aba `ATENDIMENTOS_CHAT`, e a Produtividade lê de lá.

- **O de-para** é o da importação: o sistema sugere qual coluna da origem é cada
  coisa pelo nome do cabeçalho ("Atendente" vira **Analista**), e a pessoa
  confirma. **Data** e **analista** são obrigatórios; SUSEP, corretora, assunto,
  consultor, vida individual/grupo, **sucursal, tabulação, sub assunto e TMO**
  (Etapa 41) e a **fila** (29/10) são opcionais. O que a planilha de origem não trouxer fica **em
  branco** na aba, para preencher à mão.
- **O TMO é em segundos.** Vale o número da planilha (1152), o texto com ponto de
  milhar ("1.152") ou sem ele, e a vírgula decimal ("12,5"). O que não for número
  ("19 min") entra com o TMO em branco, e a conferência diz quantas linhas são.
- **A conferência diz antes de gravar** quantas linhas entram, quantas ficam de
  fora (sem data legível ou sem analista, ou já importadas) e **quais analistas o
  cadastro de usuários não conhece** — é a junção por analista que não fechava. O
  aviso não impede a importação: o nome entra como veio.
- **Importar de novo não conta em dobro.** A linha igual a uma que já está na aba
  é pulada — e na mesma quantidade: duas linhas iguais num arquivo novo (o
  corretor que chamou duas vezes no dia) são dois atendimentos, e entram as duas.
- Cada importação tem um **nome de lote** ("Chat de outubro") e fica na auditoria.

O que vale saber, e a tela diz:

- **O período e o alcance** são os da tela: o chat entra pela **data** de cada
  linha, e o analista só vê no chat o que o nível dele deixa ver (a mesma regra,
  pelo nome do analista). Os **filtros** de cima não mudam este bloco — o chat
  não tem as colunas deles.
- **O que está nas duas bases conta duas vezes.** O sistema não tem como saber
  que um atendimento já cadastrado também está na planilha.
- **Sem chat importado, ou com a aba que não se deixa ler, o bloco não cai:**
  os números do sistema continuam, com o motivo escrito em cima — e, sem nada
  importado, como trazer. Número parcial sem aviso levaria alguém a concluir que
  o chat não atendeu ninguém.
- **A aba é lida do fim:** só as últimas linhas entram — o mesmo teto que a
  tela usa para a base do sistema (5.000, ajustável em `OPERACAO.LINHAS_DO_PAINEL`)
  —, e a tela avisa quando cortou. Linha sem data (escrita à mão na aba) fica de
  fora do período e é contada no aviso.

### O período, de três maneiras

Vale para a **Produtividade RECC** — o Trabalho saiu do período na Etapa 84. A
peça (`SeletorDePeriodo`) continua sendo uma só, em Comuns.html.

| Maneira | Para quê |
|---|---|
| **Por data** | Duas datas, de/até, no calendário do navegador (até hoje). **É a abertura**: as caixas já vêm **do dia 1 do mês até hoje** (Etapa 56, pedido do PO), e a pessoa ajusta uma ponta. Voltar de "Por mês" para "Por data" também traz o dia 1 até hoje. Responde também uma pergunta específica: a semana da campanha, os dias da virada |
| **Por mês** | "Setembro de 2026". É como a operação REPORTA — e é diferente de "últimos 30 dias": no dia 20 de outubro, os últimos 30 dias pegam metade de setembro e metade de outubro, e nenhum fechamento se faz assim |

O **"Por dias"** ("Últimos 7, 15, 30… dias") saiu na Etapa 43, pedido do PO: "nos
filtros tire os de dias e deixe apenas por data e por mês. Por padrão vem o por
data". O servidor ainda entende o formato antigo, para uma página aberta antes da
atualização não quebrar — e ela aparece como "Por data".

**"Limpar filtros"** (Etapa 56) — em toda tela que filtra, sempre visível: no
Trabalho e na Produtividade RECC ele volta a busca, os filtros de lista e o
**período** (o dia 1 até hoje); na Produtividade da Mesa, também Origem e Ramo dos
Atendidos; na Tabela Corretoras, a busca e o segmento (e a busca das bloqueadas);
no Buscar Caso, o termo e os canais marcados.

Na **abertura** (o "Por data" com as datas que a tela já trouxe), os casos **sem
data de recepção** continuam aparecendo, como no "Por dias" de antes — a Etapa 43
os tinha escondido sem querer, e a Etapa 44 devolveu (achado 103). Escolhidas outras
datas, ou um mês, vale só quem tem data dentro.

Quem resolve as maneiras é o **servidor**. Se a tela calculasse as datas, o dia do
gráfico sairia do relógio de quem está olhando e o dia da conta sairia do
relógio da planilha — num fechamento de mês, essa diferença é um dia inteiro de
casos.

No mês, o período anterior é **o mês anterior inteiro**, e não "os 30 dias antes
do dia 1". Em fevereiro, a segunda conta erraria por três dias todo ano.

Cada gráfico é uma linha da aba `PAINEIS` — nada aqui está escrito no código.
Cinco formas: pizza, barras em pé, barras deitadas, linha e barras com linha.
Clicar numa fatia abre a lista dos casos que a formam — os **100 mais recentes**,
com o total ao lado; **"Mostrar todos (N)"** traz o resto. Com a lista inteira, uma
fatia de 5.000 casos devolvia 6,6 MB e estourava os 40 segundos (achado 97).

Três regras sustentam a leitura, e cada uma existe por um motivo:

- **Um eixo só.** "Barras com linha" não são duas escalas — a linha é a
  **média móvel de 7 dias da própria barra**, na mesma altura. Dois eixos
  fazem a mesma altura significar duas coisas
- **Cor para identidade, tom único para magnitude.** A pizza responde "de que
  tipo são" e usa cores; as barras respondem "quanto" e usam um tom só
- **Cor segue a entidade, nunca a posição.** "Concluído" é verde porque o
  catálogo diz que é, e continua verde depois de qualquer filtro

A paleta é de seis tons em ordem fixa, **conferidos por régua**: ΔE 9,1 de
separação mínima sob daltonismo, 19,6 na visão normal.

**Só o top 5, sem "Demais valores"** (Etapa 53, pedido do PO). Cada gráfico mostra no
máximo os 5 maiores — um gráfico configurado com limite menor fica com o dele — e o resto
**sai**, em vez de virar uma fatia somada. A linha do tempo não se corta, e a **situação
dos casos** também não: ela traz **todos os status do canal, até os zerados** (pedido do
PO, 29/10 — ver o que está em zero também é análise). O zerado fica na legenda, com o 0,
e não vira fatia.

**Os casos que não vieram de importação** (pedido do PO, 29/10). O caso cadastrado no
sistema não passa pela importação e tinha as duas colunas dela em branco — os gráficos
"Casos importados por dia" e "De qual base os casos vieram" mostravam um vazio. Só no
gráfico, e no clique nele (a planilha não muda): a **Data da importação** vazia vale a
**data de entrada do caso no canal** e, sem ela, a da **primeira mudança de status**; a
**Origem da importação** vazia vira **Sistema**. Vale nos dois canais. Como a rosca e a
tabela somam o que aparece, o rodapé avisa: "Só os 5 maiores aparecem; a soma e as
porcentagens são entre eles". O total do canal está nos cartões, em cima. E como três dos seis ficam abaixo de
3:1 de contraste, todo gráfico traz o **número visível**, a **tabela** a um
clique e a dica no passar do mouse — cor é a segunda leitura, nunca a única.

---

## O que saiu: a Minha Performance

A tela que mostrava **uma pessoa** — os números dela, a evolução, a posição no
ranking da equipe e a barra de meta — **saiu do sistema na Etapa 52**, a pedido
do PO: "a aba Minha Performance não será mais necessária. Readeque o sistema,
iremos trabalhar somente com as demais".

| O que saiu | E agora |
|---|---|
| A tela, o item do menu e a função do servidor | Quem quer o número de uma pessoa usa o filtro de **Analista** na Produtividade RECC |
| O ranking e a comparação com a média da equipe | Não há mais — a Produtividade mostra o quadro **por analista** (RET) |
| A **meta mensal por pessoa** e a barra de progresso | O campo saiu de Configurações › Canais de trabalho e a coluna `MetaMensalPorPessoa` saiu do contrato |
| A marca "Minha Performance" nos **níveis de acesso** | O `atualizarPGO()` tira a marca de cada nível, uma vez, e diz qual era |

Numa planilha em uso a coluna `MetaMensalPorPessoa` **fica, com o dado** — apagar
coluna com dado nunca é decisão de migração —, e o laudo a lista como "saiu do
contrato e continua na planilha": apague quando quiser. Quem tinha a tela
guardada como endereço (`#minhaPerformance`) abre na primeira tela do menu.

### Quais status fecham o caso

O que **fecha** um caso — o "status final" — muda de canal para canal, palavra do
PO, e é por ele que os **prazos** dos sinalizadores terminam ("Encerrados no
prazo", "Encerrados fora"):

| Canal | Status que fecham o caso |
|---|---|
| RET | Não retido · Retido · Sem sucesso de contato · Cancelado · Pago |
| Mesa Diamante | Concluído · Concluído na mesa · Sem retorno |
| VG | nenhum ainda — o PO vai decidir |

Quem diz é a coluna **`Final`** do catálogo, marcada em Configurações › Listas
› (o status) › **"Fecha o caso"**. É por ali que o VG vai ganhar os dele, sem
código. **Final não trava nada**: um caso fechado continua aceitando mudança de
status.

**Na RET não existe mais "Concluído"**, e os nomes são os do PO: Não reteve →
**Não retido**, Reteve → **Retido**, Sem sucesso → **Sem sucesso de contato**,
mais **Cancelado** e **Pago**. Na Mesa, Concluído na célula → **Concluído na
mesa**, mais **Sem retorno**. Quem já tem o Prisma em uso recebe tudo isso
rodando `atualizarPGO()` — ver a seção de instalação. As colunas de carimbo
"Data reteve" e "Data não reteve" **mantêm o nome** dentro do Prisma (na planilha,
desde a 2.03, `Data_reteve` e `Data_nao_reteve`): coluna da base é contrato com quem lê a planilha.

### O calendário saiu

O sistema já teve um motor de dias úteis, feriados nacionais calculados pela
Páscoa e desconto de férias. **Saiu a pedido do PO**, por regra de negócio: "vamos
eliminar o calendário, pelas regras de negócio ela não será mais necessária".
Com ele saíram a seção Calendário das Configurações e as contas de ausência.

Quem tem a aba `AUSENCIAS` ou `FERIADOS` de instalações anteriores **não
perde nada**: `atualizarPGO()` deixa as duas intactas na planilha e diz, no
laudo, que elas saíram do contrato e podem ser apagadas quando você quiser.

---

## Quem traz o caso para dentro

![A Tabela de Corretoras](imagens/tela-tabela-corretoras.png)

Corretoras Diamante e SUSEPs bloqueadas — dois cadastros que até aqui só se
ajustavam abrindo a planilha. Eram três: **Produtos saiu** a pedido do PO, e
`atualizarPGO()` apaga a aba da planilha dizendo quantas linhas foram.

As corretoras Diamante pedem **SUSEP, Corretora, Sucursal, Segmento e
Consultor**. As bloqueadas pedem **SUSEP, quem bloqueou, Corretora, Sucursal e
Coordenador comercial**. As duas listas se importam de **outra planilha, pelo Id** — colar
sete mil SUSEPs numa caixa de texto é o que ninguém faz duas vezes.

O que faz a tela valer mais que uma lista é o **cruzamento com os casos**: o
volume ao lado de cada corretora, e o aviso das **SUSEPs que aparecem nos casos
e não estão cadastradas**. Enquanto uma delas fica de fora, o selo do
formulário diz "não encontrada" toda vez — e o sintoma aparece em outra tela,
uma pessoa de cada vez, sem ninguém ligar à causa.

**Bloquear não impede cadastrar**: o formulário mostra o selo, e quem atende
decide. Bloqueio que impedisse faria a pessoa registrar o caso num caderno, e o
sistema perderia o caso de vista.

**Quem bloqueou: a companhia ou a corretora.** São os dois tipos de bloqueio, e
cada um tem o seu sinal — no selo do formulário e na lista:

| Bloqueada por | Selo do formulário | Na planilha (`BloqueadaPor`) |
|---|---|---|
| Companhia | vermelho, "SUSEP bloqueada pela companhia" | `Companhia` |
| Corretora | violeta, "SUSEP bloqueada pela corretora" | `Corretora` |
| sem tipo | vermelho, "SUSEP bloqueada" | em branco |

Todo bloqueio novo pede o tipo. Os que **já existiam ficam sem tipo** —
decisão do PO — até alguém abrir **Editar** na lista e escolher. A planilha
grava sempre `Companhia` ou `Corretora`, escritos igual, para o filtro dela
ter dois valores e não dez. A importação aceita a coluna **"Bloqueada por"**
(em branco entra sem tipo; outro valor é recusado na conferência).

Duas regras do PO mandam no selo, e as duas são de negócio:

- **Corretora Diamante nunca sai bloqueada**, mesmo que a SUSEP esteja na lista
  de bloqueios: são duas listas, de dois donos. O cadastro é consultado
  primeiro, e a ordem da consulta **é** a regra.
- **A Mesa Diamante não consulta a lista de bloqueios.** Quem decide é a coluna
  `ConfereSusepBloqueada` do canal, em Configurações › Canais de trabalho — não
  o nome do canal escrito no código. Qualquer canal pode ligar ou desligar.

---

## Trazer uma base inteira de fora — a Importação

Toda semana chega uma base para trabalhar: os inadimplentes do Vida Individual,
os do Vida em Grupo, a lista de corretoras que a Mesa vai tratar com ação
diferenciada. Cem casos, trezentos casos. A Importação traz essa base para
dentro do Prisma **numa gravação só**, já dividida entre os analistas.

![A Importação](imagens/tela-importacao.png)

São quatro passos, mostrados no alto da tela — o atual em destaque, os feitos
com ✓ (Etapa 81). Cada passo é um cartão, e **o da conferência é a razão de a
tela existir**:

1. **De onde vêm.** Colar o conteúdo da outra planilha, ou dar o link dela.
   Colar funciona sempre; o link é melhor para quem repete toda semana, e exige
   que a conta que roda o Prisma tenha acesso àquela planilha. **Desde a 2.00 vale
   colar o link inteiro**, como ele aparece no navegador (o Id sozinho continua
   valendo). Com o **Nome da aba em branco, vale a aba que o link aponta** (o
   `#gid=` do fim do link — a aba que estava aberta quando ele foi copiado); sem
   ela no link, a primeira aba. O nome escrito ganha do link. Depois de conferido,
   o cartão encolhe para uma linha ("12 linha(s) · 7 coluna(s)") com um **trocar**
   que volta ao começo.
2. **Conferir as colunas.** O servidor devolve os números (linhas na origem, quantas
   **vão entrar**, quantas **ficam de fora**) e o de-para: cada coluna da sua
   planilha → a coluna do canal, com uma etiqueta ao lado — **ligada**, **como na
   última importação**, **junta 3 colunas**, **só cabe um valor** ou **não entra** (ver
   "Várias colunas para o mesmo campo"). As três primeiras linhas, já traduzidas,
   ficam em "Ver as 3 primeiras linhas como vão ficar". Se houver algum ponto de atenção
   (repetidas, nomes fora do cadastro, linhas em branco, limite), um **pop-up**
   lista todos de uma vez (Etapa 57). As **repetidas** aparecem logo abaixo dos
   números, em grupos, cada um com a sua escolha (versão 2.06, ver
   "As repetidas: um grupo, uma escolha").
3. **Opções do lote.** Cada opção num quadro, com uma linha de explicação embaixo:
   status, data de recepção, canal de origem (na RET, obrigatório), mudança agendada
   e quem recebe o lote (os analistas são botões que se marcam) — com **por quem a
   divisão começa** e quantos casos cada um leva.
4. **Importar.** Uma faixa presa ao pé da tela resume o que vai acontecer — "12
   casos vão entrar em RET · Divididos entre Ana, Diego · status Não trabalhado" —
   ao lado do botão, que confirma no pop-up do sistema.

O passo 2 não é burocracia. Um mapeamento trocado é invisível olhando o
cabeçalho e óbvio olhando o dado: ver `11999998888` na coluna "CPF" custa cinco
segundos; descobrir isso depois custa achar e apagar trezentas linhas na mão,
numa base que já está sendo trabalhada.

| O que a importação resolve | Como |
|---|---|
| Os cabeçalhos são os da OUTRA planilha | Casa nome com nome e sugere; a pessoa corrige o que não reconheceu |
| A base chega sem responsável | Rodízio em partes iguais entre os analistas marcados — só entra na lista quem **trabalha no canal escolhido** e está **disponível**. A tela mostra quantos casos cada um leva, e deixa escolher por quem a divisão começa |
| A base repete toda semana | O que já está no Prisma, ou se repete na própria planilha, aparece **em grupos**, e em cada um a pessoa escolhe **pular** ou **manter**. Na RET a comparação é pela proposta; nos outros canais, pela coluna que identifica o caso — o CPF, por exemplo (ver abaixo) |
| O caso precisa nascer trabalhável | Entra com o status padrão do canal: "Não trabalhado", na RET; "Aguardando", no VG. Na **Mesa Diamante entra sem status** — pedido do PO: *"casos de importação da Mesa não têm status e só devem contar quando for alterado para Em andamento"*. O "Em andamento" carimba a data de onde contam as 48 horas, e a importação não inventa essa data: ela nasce quando alguém põe o caso em Em andamento. A tela da Importação avisa. **Desde a Etapa 39 a pessoa escolhe**, no passo da conferência, o **status de todos os casos do lote** — qualquer status do canal, ou "sem status" (pedido do PO: *"Escolher importação deve permitir que eu delegue o status de origem para todos os casos"*). Vale para os casos que vieram **sem** status na planilha (o que a planilha trouxe fica), e **não carimba**: nenhuma data de status nasce na importação |
| De onde veio cada caso | Grava o **nome do lote** e a **data**, que é o que faz o gráfico existir |

### As datas e os números que chegam da planilha de origem

Cada planilha escreve data e número de um jeito (versão 2.05):

- **Data com a hora junto** ("15/12/2026 10:30:00"), numa coluna só de data, vale pelo
  dia. Antes o caso entrava **sem a data** — e saía dos períodos, sem aviso.
- **Data no formato "2026-12-15"** (o de banco de dados), numa coluna de data e hora,
  é o dia 15 à meia-noite daqui. Antes era gravada como 14/12 às 21h.
- **Número no padrão americano** ("1,234.56", de planilha configurada em inglês) é
  1.234,56. O brasileiro ("1.234,56", "R$ 1.234,56", "1234,56") continua igual.

### Várias colunas para o mesmo campo (versão 2.07)

Pedido do PO: *"escolhi telefone residencial, solicitante e id do contato para a
descrição, deve vir todos, não o último escolhido"*. Quantas colunas da sua planilha
você quiser podem ir para a mesma coluna do Prisma. O que acontece depende do que ela
guarda:

| A coluna do Prisma | O que entra | Exemplo |
|---|---|---|
| **Descrição** e outros textos longos | Todas, uma por linha, com o nome da coluna de origem na frente | `Telefone residencial: 1133334444` / `Solicitante: José Souza` / `Id do contato: 987` |
| **Telefones** | Todos os números, separados por `;`, sem repetir. O DDD que vem numa coluna só dele se junta ao número seguinte | `1133334444;11988887777` |
| **Nome, e-mail** e outros textos curtos | Todas, separadas por ` / `. O mesmo valor em duas colunas entra uma vez | `maria@exemplo.com / maria@empresa.com` |
| **CPF, proposta, data, dinheiro, status, listas, produto, SUSEP** | **Só cabe um valor**: em cada linha, a primeira coluna que estiver preenchida | `Doc 1` vazio → entra o `Doc 2` |

- **A tela avisa antes de importar.** A etiqueta ao lado de cada coluna muda na hora em
  que se escolhe, e embaixo da tabela aparece um quadro por campo: quais colunas ele
  recebe e o que vai acontecer com elas. Em âmbar, os campos em que só cabe um valor.
  Clicando em **Conferir de novo**, as três primeiras linhas aparecem já juntas em "Ver
  as 3 primeiras linhas como vão ficar".
- **Coluna em branco não deixa rastro**: a linha sem solicitante não ganha um
  "Solicitante:" vazio.
- **Uma coluna sozinha** entra como veio, sem o nome na frente.
- **Duas colunas com o mesmo nome** (dois "Contato", por exemplo) têm cada uma a sua
  escolha: dá para trazer uma e deixar a outra de fora.
- **No chat da Mesa** nada se junta: cada coluna é uma categoria dos gráficos, e fica a
  primeira preenchida.
- Os casos importados antes da 2.07, que ficaram só com a última coluna, continuam como
  estão — decisão do PO.

### As repetidas: um grupo, uma escolha (versão 2.06)

Pedido do PO: *"não apareceu para escolher se quero manter os 2 ou pular"*. No
passo 2, logo abaixo dos números, um quadro junta as repetidas em **grupos**. Cada
grupo tem os seus dois botões:

| O grupo | O que é | Como já vem | Os botões |
|---|---|---|---|
| **Já estão no Prisma neste mês** (dezembro de 2026) | A proposta do arquivo já tem caso na RET, no mês de hoje | Pular | Pular · Manter os dois |
| **Já estão no Prisma em outro mês** | Já tem caso na RET em outro mês, em qualquer status | **Falta escolher**: o Importar espera | Pular · Manter os dois |
| **Aparecem mais de uma vez nesta planilha** | A mesma proposta em duas linhas ou mais do arquivo | Só a primeira | Só a primeira · Manter todas |
| **Já estão no Prisma com o mesmo valor em** *(a coluna)* | Só quando o "Não repetir" é por uma coluna, como o CPF | Pular | Pular · Manter os dois |

- **Os números mudam na hora** em que se clica: os de cima, os prêmios, quantos casos
  cada analista leva e a faixa do pé. Nada é lido de novo na planilha.
- **Quem está no grupo** aparece embaixo dele: as duas primeiras à vista, e as outras
  em "ver as 12" (até 50 por grupo). Com o status e o analista do caso que está no
  Prisma — ou o mês dele, quando é outro —, ou com **o número das linhas** na planilha
  de origem.
- **Grupo sem escolha fica em âmbar**, com "falta escolher", e o Importar fica travado.
  A faixa do pé diz o que falta. O servidor também recusa ("Nada foi gravado"), para
  uma página antiga não passar por cima.
- **Uma linha cai num grupo só do Prisma**: a proposta que tem caso neste mês e também
  em outro é do grupo "neste mês". A que está no Prisma e ainda se repete no arquivo
  aparece nos dois grupos, e conta uma vez no título ("4 propostas repetidas").
- **"Só a primeira" é a primeira que entra.** As repetidas que ficam de fora saem
  **antes do rodízio**: não chegam a analista nenhum, e não ocupam a vez de ninguém.
- **Depois de gravar**, o mesmo quadro diz o que aconteceu com cada grupo ("Ficaram de
  fora", "Entraram mesmo assim", "Entrou só a primeira"), e a auditoria do lote guarda a
  decisão de cada um.

**O que conta como a mesma proposta.** O código **e** o número iguais: `7-0000123` e
`8-0000123` são propostas diferentes. O mês é o da **importação** (Etapa 45, pedido do
PO), e não o da data que a planilha traz; o caso que está no Prisma conta pelo mês da
data de recepção e, sem ela, pelo dia em que entrou. **Caso excluído não conta**, em
grupo nenhum. Linha **sem valor** na coluna escolhida não é repetida de outra sem valor:
entra. E só há grupo quando a comparação é exata: a proposta escrita de outro jeito
(com o código e o número numa coluna só, por exemplo) não é reconhecida — decisão do PO.

**"Não repetir o que já entrou"**, no passo 3, diz por onde comparar:

| Escolha | O que acontece |
|---|---|
| **Proposta no mesmo mês** *(o padrão na RET)* | Os três primeiros grupos da tabela, como estão nela |
| **Uma coluna** | O grupo da coluna. Na RET, a proposta que já está no Prisma também aparece, e espera a escolha |
| **Trazer tudo** | Na RET, a que já está no Prisma continua esperando a escolha, e a repetida na planilha vem em "Manter todas" |

O canal sem proposta (a Mesa, o VG) só compara por uma coluna.

**Conferir de novo.** Trocar uma coluna do de-para, ou o "Não repetir", depois de
conferir muda o botão do pé para **Conferir de novo**: os números e as escolhas da tela
são os de antes da troca. Era este o defeito relatado: a tela deixava importar, o
servidor achava as repetidas e recusava pedindo uma escolha que não estava em lugar
nenhum. O mesmo botão aparece se alguém importar as mesmas propostas entre a sua
conferência e o seu Importar.

### A mudança de status agendada

Pedido do PO (Etapa 78): o lote pode entrar já com a data em que o status muda
sozinho. **Na RET e no VG** — a Mesa deixou de ter o agendamento na versão 2.03
(decisão do PO: "a mesa não precisa dessa configuração"). Depois de conferir, ao lado do status do lote, dois campos: **"Mudar o
status sozinho depois de (dias corridos)"** e **"Para o status"**. Em branco, nada
é agendado.

- **A conta dos dias** é corrida e parte do dia da importação: importado no dia
  1 com 7 dias, o lote muda no dia 8. A tela mostra a data antes de gravar.
- **O destino** é um status próprio do agendamento: não pode ser conclusivo, nem
  um dos que o agendamento muda. Se o canal não tiver nenhum, cria-se em
  Configurações › Ajustes Gerais.
- **Só muda o caso que ainda estiver em Pendente, Não trabalhado ou Contatando.**
  O que alguém já trabalhou fica como está, e o agendamento dele é desfeito. A
  lista se ajusta na CONFIG, em `AGENDAMENTO.STATUS_DE_ORIGEM`.
- **A mudança é do sistema.** Em "Quem mudou o status" fica `Sistema
  (agendamento)`; ela não conta para o analista, não soma nas mudanças de status
  e **não inicia o prazo de retorno** — a primeira mudança de status continua
  sendo a primeira feita por uma pessoa.

Quem faz a mudança é a função `mudarStatusAgendados`, chamada por um acionador de
tempo que se cria uma vez, no editor do Apps Script: *Acionadores › Adicionar
acionador*, e então função **mudarStatusAgendados**, implantação **Head** (com uma
versão fixa, o acionador rodaria o código antigo para sempre), origem **Baseado no
tempo**, tipo **Contador de horas**, **A cada hora**, notificação de falha
**diariamente**. Ela lê só a coluna da data e as linhas que venceram, muda até 300
casos por rodada e registra na auditoria. O diagnóstico avisa quando há caso
agendado e o acionador não roda.

**O destino é o que está gravado no caso**, na coluna "Mudar status para" — o que
foi escolhido na Importação, lote a lote. Para trocar o destino de casos já
agendados, troque o texto nessa coluna (Ctrl+H, só nela, "Corresponder a todo o
conteúdo da célula"). Se o texto não bater com nenhum status do canal, ou se o
status for final ("Fecha o caso"), o Prisma **não muda o status e só apaga o
agendamento**. E o status de destino precisa estar na lista da aba 1 das sub-abas
do Trabalho, senão o caso vai para a aba dos concluídos.

### A data de recepção do protocolo

Muitas bases chegam **sem data de recepção**. Na Importação da RET, o passo de
conferir pergunta **"Data de recepção do protocolo"** (Etapa 45):

| Escolha | O que acontece |
|---|---|
| **A da planilha** *(o padrão)* | Quem trouxe data fica com a dela; quem veio **sem**, fica com a de **hoje** |
| **A data de hoje, para todos os casos** | A data da planilha é ignorada |

Só a RET tem a pergunta — é o canal com a proposta no mês. A Mesa e o VG seguem
como estavam.

### O Canal de origem do lote

Na Importação da RET, as opções do lote pedem o **Canal de origem \*** (Etapa 91),
com as mesmas opções do campo "Canal de origem" do formulário. Elas vêm da lista
de Configurações › Ajustes Gerais.

- **Obrigatório.** O botão **Importar** fica travado até a escolha, e o servidor
  recusa o lote sem ela, ou com um valor que não está na lista. Nos dois casos,
  **nada** é gravado.
- **Vale só para os casos que vierem sem Canal de origem.** Se a planilha traz a
  coluna preenchida, o valor dela fica.
- **Onde aparece:** o resumo do pé da tela e o pop-up de confirmação dizem qual
  canal foi escolhido.
- **Lista vazia:** o quadro avisa que um administrador precisa cadastrar as opções.
  Até lá, não dá para importar na RET.
- **Campo desligado:** se o campo "Canal de origem" estiver desligado no
  formulário da RET, a pergunta não aparece.

A Mesa e o VG não têm a pergunta, a pedido do PO.

### O prêmio que está sendo importado

Quando o de-para liga a coluna do **prêmio anual** (`valor do prêmio`) ou do
**prêmio mensal** — uma, outra ou as duas —, a conferência mostra, em reais, **a
soma de cada uma nos casos que vão entrar** e de quantos casos ela vem ("Prêmio
anual importado"). A linha que vai ser pulada por repetida não soma, e quem veio
sem valor não conta. O resultado da importação repete os números do que entrou.

### O de-para lembrado, e a busca no seletor

Relato do PO: "estou tendo dificuldade de localizar determinados nomes para fazer
a importação, e quando altero o nome da coluna o Prisma deixa de ler a coluna". A
causa era renomear a coluna **da base** para o nome casar — e o Prisma acha cada
coluna **pelo nome do cabeçalho**: renomeada, ela some para o sistema.

> **Não renomeie coluna da base.** Escolha o destino no seletor do de-para, ou mude
> o nome na **planilha de origem**. Coluna da base renomeada: volte o nome (o
> `diagnosticoRECC()` diz qual está diferente).

Desde a Etapa 48:

- **A importação lembra o de-para do canal.** Ao gravar, ela guarda para qual
  coluna foi cada cabeçalho da planilha de origem — inclusive o "não trazer" — e a
  próxima conferência do mesmo canal já abre assim, com a marca **"como na última
  importação"**. A base que chega toda semana com os mesmos cabeçalhos não precisa
  ser casada de novo. Vale para todo mundo que importa (fica na `CONFIG`, chave
  `IMPORTACAO.DEPARA.<Id do canal>`), soma de uma importação para a outra e cada
  canal tem o seu. Carimbo nunca é lembrado: escolher uma coluna de controle de
  produtividade continua sendo decisão de cada vez. Duas colunas com o mesmo nome na
  planilha de origem são lembradas cada uma com a sua escolha (versão 2.07).
- **O seletor vem em ordem alfabética**, e cada linha tem uma **busca**: digite um
  pedaço do nome ("segur") e o seletor mostra só as colunas que o contêm; sobrando
  uma, ela fica escolhida.

### Quem entra na divisão de um lote

Duas regras, as duas do PO, e as duas sobre não mandar caso para quem não vai
trabalhá-lo:

**Só quem trabalha no canal escolhido.** *"Quero que quando for importar escolha o
canal e ele distribua apenas para o canal que escolhi."* Antes o canal só
ordenava a lista e todo mundo aparecia. Hoje ele trava: analista da Mesa não
entra na divisão de um lote da RET, e quem administra — que não pertence a
canal nenhum — também não, porque receber lote não é trabalho de quem
administra. Quem tem **dois canais** no cadastro (versão 2.06, ver "A pessoa que
trabalha em dois canais") aparece na lista dos dois.

**Só quem está disponível.** Cada pessoa tem uma **disponibilidade** em
Configurações › Usuários: *Disponível*, *Férias* ou *Afastado* — e a operação
pode criar outros motivos em Ajustes Gerais, porque é lista do catálogo. Só
quem está "Disponível" recebe lote.

Isso é **diferente de "Pode entrar"**, e a diferença é a razão de serem dois
campos: quem está de férias **continua entrando no sistema** — quem volta
precisa consultar um caso antes de reassumir — e só para de receber lote novo.
Juntar os dois obrigaria a escolher entre tirar o acesso de quem está de férias
ou mandar casos para quem só volta em três semanas.

Quem ficou de fora **aparece na tela, com o motivo**: "Fora da divisão hoje:
Patrícia Nunes — Férias". Sem isso, a coordenação procura um nome que ela sabe
que trabalha ali, não acha, e a única conclusão possível é "o sistema está
errado".

### Por quem a divisão começa (versão 2.06)

Pedido do PO: *"toda vez vai em ordem alfabética crescente e queria que pudesse
escolher em ordem decrescente, para que não fique desequilibrada a distribuição"*. O
lote sai em partes iguais, em rodízio. Quando a conta não fecha — 11 casos para 3
pessoas dão 4, 4 e 3 —, a **sobra** fica com quem começa, e eram sempre os primeiros
nomes da lista. Agora, em **Começar por**:

| Ordem | Quem começa |
|---|---|
| **A → Z** | Os primeiros da ordem alfabética, como era |
| **Z → A** | Os últimos |
| **Quem recebeu menos no mês** *(já vem marcada)* | Quem tem menos casos importados neste mês. Empatados, de A a Z |

- **Cada nome diz a conta dele**: quantos casos **deste lote** a pessoa leva e quantos já
  estão com ela **no mês**. Embaixo, a tela diz com quem fica a sobra.
- **"No mês"** são os casos **importados** neste mês, naquele canal, que estão com a
  pessoa **agora**: o caso que mudou de mãos conta para quem está com ele. O cadastrado à
  mão não é lote, e o excluído não conta.
- **O caso que já traz o analista na planilha fica com ele**, e não gasta a vez de
  ninguém. Antes gastava: numa planilha com um caso sim, um não, a mesma pessoa levava
  todos os que estavam sem analista.
- **A ordem é de cada lote.** O próximo abre de novo em "Quem recebeu menos no mês". A
  auditoria do lote diz a ordem usada, e o resultado diz quantos cada um recebeu.

---

Na Produtividade RECC, dois gráficos respondem ao que a operação pediu — *"no
dia 05 incluímos 100 casos da base de inadimplentes Vida Presente"*: **casos
importados por dia** e **de qual base os casos vieram**, em cada canal.

A importação é a ação `importar`, separada de `criar`: quem cadastra um caso por
vez erra um caso; quem importa errado suja a base toda. De fábrica, Administração
e Coordenação importam; a Operação não.

---

### Trazer as datas de contato da base antiga

Há uma distinção que a tela faz e que vale entender, porque ela decide um número
importante.

O Prisma **nunca sugere sozinho** que uma coluna da origem escreva num **carimbo de
status** — "Data do 1º contato", "Data reteve". Uma coluna da planilha antiga
com esse nome casando automaticamente escreveria no controle de produtividade
sem ninguém decidir isso.

Mas **escolher, pode** — e é o certo quando a base antiga guarda a data de
verdade. Sem isso, 300 casos importados entravam sem data de contato e a
Produtividade RECC dizia **"Já contatados: 0"** para uma leva inteira que tinha
sido contatada, com a data ali na planilha de origem e sem forma de entrar.

Na lista do de-para essas colunas vêm marcadas com *(controle de
produtividade)*, e escolher uma mostra um aviso — para a pessoa conferir, nas
três linhas já traduzidas, se a data chegou certa.

O que **nunca** entra, nem sugerido nem escolhido, é a **origem e a data da
importação**: elas são o rastro do próprio lote, a única resposta para "de que
leva veio este caso?". A recusa é do **servidor**, e não da tela — antes era só
a tela que não oferecia, e um de-para montado por fora passava.

---

## O VG — Vida em Grupo, o terceiro canal

![O VG na fila do Trabalho](imagens/tela-vg.png)

Nasceu **piloto**, e é o primeiro canal criado depois que o sistema já estava
de pé. O que ele prova é que a máquina aguenta: base própria, formulário
próprio, listas próprias e seis status próprios, sem mexer em nada dos outros
dois.

Ele também trouxe duas coisas que nenhum canal tinha. Na fila, o grupo
**Vigência abre pelos meses**, em destaque — pedido do PO, para a equipe ver
de longe.

### Uma coluna calculada

O analista digita o **início da vigência**; o sistema conta os meses até hoje e
grava o número em **Meses de vigência**. Recalcula a cada gravação — no
cadastro e em cada edição.

O número na planilha é um **retrato do último salvamento**: ele não se
atualiza sozinho com o passar dos meses. Foi decisão do PO, e ela é
consciente — *"ele grava apenas o registro, que pode ser alterado se o analista
o fizer"*.

O mês só conta quando o **dia** chega: de 15/03 a 14/09 são cinco meses, e o
sexto fecha no dia 15. Contar pela metade daria 18 a quem tem 17 e meio — e 18
é exatamente onde o alerta liga.

### As cores da vigência e da margem, só na tela

| coluna | vermelho | amarelo | verde |
|---|---|---|---|
| Meses de vigência | menos de 18 | exatamente 18 | mais de 18 |
| Margem de contribuição | menos de 25,5% | — | — |

As três cores da vigência são pedido do PO. A margem continua só com o
vermelho: ele não pediu as outras duas para ela.

**Só nas telas do Prisma**, nunca na planilha — decisão do PO. Formatação
condicional na célula ficaria para trás no dia em que alguém arrastasse uma
linha, e o alerta sumiria sem avisar.

A cor não vem sozinha: passar o mouse mostra o motivo (*"Vigência de menos de
18 meses"*, *"Vigência de exatamente 18 meses"*, *"Vigência acima de 18
meses"*). Cor sem motivo é enfeite — quem chegou ontem na operação não
adivinha que 17 é pouco.

Campo em branco **não** acende. Campo não preenchido é campo não preenchido, e
pintar de vermelho o que ninguém digitou ainda ensina a ignorar o vermelho.

### A única data do sistema que aceita o futuro

Todas as outras são recusadas — *"o caso descreve algo que já aconteceu"* —,
porque `10/09/2027` numa data de protocolo é dedo escorregando no ano, e esse
erro passa meses despercebido.

Mas uma apólice que **começa a valer mês que vem** é rotina em Vida em Grupo.
O `Início da vigência` declara a exceção, e um teste garante que ela é de **um
campo só**: a data do protocolo do próprio VG continua recusando futuro.

### O que ele ainda não tem

**Cartões**, de propósito. O PO pediu para começar assim e montar os
indicadores depois, em **Configurações › Painéis**, sem programador. Um cartão
inventado estaria na tela da operação amanhã, medindo o que ninguém pediu.

---

## O aviso de retenção no Google Chat (Etapas 95 e 96)

Quando um caso da RET **passa a Retido** e é salvo, o Prisma posta no espaço do Google Chat da
equipe, no layout da calculadora que a equipe usava (Etapa 96):

```
✅ Nova retenção — RET · Eli reteve R$ 1.250,00 · Canal de origem: URA
📅 Conta em novembro (recebido 27/11, retido 02/12)

Novembro: R$ 616.397,66
Meta: R$ 1.400.000,00
Quanto falta (meta de novembro): R$ 783.602,34

Eli — 1/6
Gee — 3/6
Ju Migli — 0/6
Kathe — 0/6
```

**As contas são as da Produtividade:**

- **O mês (acumulado da equipe):** a soma do "valor do prêmio retido" dos casos que **estão**
  Retido e que **contam naquele mês** (ver "Em que mês o caso da RET conta", abaixo). A linha 📅
  diz em que mês a retenção entrou, com o dia em que o caso foi recebido e o dia em que foi retido
  (só o dia e o mês: nada do cliente). Nos 3 primeiros dias úteis do mês, a retenção de um caso
  recebido no mês anterior soma no mês anterior, e a de um caso recebido no mês novo, no mês novo:
  as duas somas não se misturam.
- **Quanto falta:** a meta do mês menos o acumulado. Passou da meta: "Meta de novembro batida!".
- **A lista:** os analistas **da RET disponíveis hoje** — ativos no cadastro de Usuários, com a RET
  entre os canais em que trabalham, sem férias nem afastamento (a mesma regra da divisão de casos na Importação), em ordem
  alfabética. Cada um com as retenções de hoje ("Data reteve" de hoje) sobre a meta do dia — de
  qualquer mês: é a produção do dia (decisão do PO, Etapa 98). Zera sozinho na virada do dia.
  Bateu a meta: 🎯.
- **A meta do mês é um valor só** (decisão do PO, Etapa 98): troque-a depois do 3º dia útil. Até
  lá, as retenções dos dois meses comparam com o valor que estiver salvo.

**Quando posta:**

- Ao **passar** a Retido, em qualquer porta: Trabalhar no caso, Alterar status ou Cadastrar caso.
  Salvar de novo um caso que já era Retido não posta.
- **Uma vez por retenção.** A mesma retenção não é avisada duas vezes.
- **Nada do cliente** vai para o Chat: só nomes da equipe, valores e o canal de origem.
- **Gravar nunca depende do Chat.** O aviso sai numa chamada separada, depois que o caso já está
  salvo. Se o Chat falhar, aparece "O caso está salvo, mas o aviso no Chat não foi enviado", o erro
  vai para a aba ERROS, e o próximo salvamento tenta de novo.

**Sair de Retido apaga a retenção** (Etapa 96, decisão do PO). O caso que estava Retido e vai para
outro status (Não retido, Pago…) perde o "valor do prêmio retido" e a "Data reteve". Voltar a Retido
carimba a data de hoje: conta como uma **retenção nova** — no dia, no mês da Produtividade e no
Chat, que avisa de novo. É a única exceção à regra do carimbo ("carimba só a primeira vez"): a
retenção desfeita não é dinheiro retido.

### Como ligar

Em **Configurações › Canais de trabalho › RET**, no bloco **Aviso de retenção no Google Chat**:

1. **Avisar no Chat** — ligado (a RET já vem ligada).
2. **Meta de valor retido do mês (R$, da equipe)** — ex.: 1.400.000,00. Muda quando quiser.
3. **Meta de retenções por analista no dia** — vem com **6**.
4. Clique **Salvar metas** (no próprio bloco). A próxima mensagem já usa as metas novas.
5. **A conversa do Chat (webhook):**
   1. No Google Chat, abra o espaço da equipe e clique no **nome do espaço**.
   2. **Apps e integrações › Webhooks › Adicionar webhook**. Dê um nome (ex.: "Prisma") e salve.
   3. Copie o endereço (começa com `https://chat.googleapis.com/v1/spaces/`).
   4. No Prisma, dê um **Nome da conversa** (ex.: "Retenção RET"), cole o endereço e clique
      **Guardar conversa** (pede a senha de administrador).
   5. Clique **Enviar mensagem de teste** e confira no espaço.

Depois de guardada, a tela mostra o **nome da conversa** e o **começo do endereço** (até o código do
espaço, `…/spaces/AAAA…`), para você saber qual é. A chave e o token — o que dá o poder de postar —
ficam escondidos: quem tem o endereço inteiro posta no espaço. Trocar só o nome não pede o endereço
de novo. **Apagar conversa** para os avisos.

Se a opção **Webhooks** não aparecer no espaço, o administrador do Google Workspace da empresa
bloqueou: é com a TI.

**A primeira vez, depois de colar a 1.95:** o Prisma passa a falar com um serviço de fora (o Chat).
Ao rodar `atualizarPGO()` no editor, o Google pede uma autorização nova ("Conectar a um serviço
externo"): aceite. Como o aplicativo roda "como você", só você autoriza; a equipe não vê nada.

## Em que mês o caso da RET conta (Etapa 98)

A regra da operação, palavra do PO: *"o protocolo foi recebido em novembro mas foi retido até o
terceiro dia útil de dezembro: consideramos a retenção no mês de novembro. Se o protocolo consta
recebido em dezembro e finalizado durante esse período, ele é um caso de dezembro."*

| Recebido | Finalizado | Conta em |
|---|---|---|
| 27/11 | 01/12 (até o 3º dia útil) | **novembro** |
| 01/12 | 01/12 | **dezembro** |
| 10/11 | 15/12 (depois do 3º dia útil) | **dezembro**, no dia 15/12 |
| 05/11 | ainda aberto | **novembro**, como sempre |

- **Só a RET.** A Mesa e o VG contam pela data de entrada, como antes.
- **Os cinco desfechos:** Retido ("Data reteve"), Não retido ("Data não reteve"), e Sem sucesso de
  contato, Cancelado e Pago, que não têm coluna própria — para eles vale a "Data da última mudança
  de status". Finalizado sem data (um caso importado já finalizado, por exemplo) fica no mês em que
  foi recebido.
- **Dia útil:** segunda a sexta, sem os **feriados nacionais** — o Prisma os calcula sozinho, os
  fixos e os que mudam com a Páscoa (Sexta-feira Santa, Carnaval segunda e terça e Corpus Christi,
  que a operação não trabalha) — e sem as **datas extras** de Configurações.
- **Onde vale:** na mensagem do Chat e na Produtividade RECC — os cartões, os gráficos e a lista
  que abre ao clicar num gráfico. Num período que não é um mês inteiro ("de 01/12 até 07/12"), o
  caso entra no **dia em que conta**: o da recepção, se finalizado até o 3º dia útil do mês
  seguinte; senão, o da finalização. O gráfico **"Entradas por dia"** põe o caso nesse mesmo dia.
- **O gráfico "Valor retido acumulado: os últimos 3 meses"** segue a "Data reteve"; a retenção de
  um caso do mês anterior feita até o 3º dia útil entra no **último dia** do mês anterior.
- **Consequência:** quando um caso antigo é finalizado depois do prazo, ele sai do mês em que foi
  recebido e vai para o mês da finalização — os números de um mês fechado podem mudar um pouco.
- **O "Exportar relatório"** da Produtividade continua pela data de recepção (não fez parte do
  pedido).

**As datas extras:** em **Configurações › Canais de trabalho › RET**, no bloco **Em que mês o caso
conta (3º dia útil)**. O bloco mostra o 3º dia útil deste mês e do próximo e a lista dos feriados
nacionais do ano. Digite as datas extras (feriado da cidade, ponte), uma por linha, no formato
dd/mm/aaaa, e clique **Salvar datas extras**. Data que não existe (31/02) é recusada. Elas ficam na
chave `RETENCAO.FERIADOS_EXTRAS` da aba CONFIG.

## A Agenda da Mesa: reuniões com corretores

A Mesa Diamante registra as reuniões com corretores (Etapa 79, pedido do PO). Elas
não são casos: moram na aba **Agenda** da planilha de cadastros — a segunda base,
a mesma das SUSEPs bloqueadas —, que já existia e já tinha dados. O sistema não
cria nem reorganiza essa aba: acha os cabeçalhos pelo nome e escreve só neles.

- **Para registrar:** em Cadastrar Caso, com a Mesa escolhida, a aba **"Reunião
  com corretor"**; ou, no Trabalho, a aba **"Reuniões"** e o botão "Registrar
  reunião". Data, corretora e assunto são obrigatórios.
- **Para acompanhar:** no Trabalho, a aba "Reuniões" lista as mais recentes, com
  busca em qualquer coluna. "Abrir" edita a reunião — é ali que se marca a data
  em que cada **report** (15, 30 e 45 dias) foi feito e se troca o status.
- **O analista** é digitado (vem com o nome de quem registra). **O status** é
  escolhido numa lista que se ajusta em Configurações › Ajustes Gerais ›
  "Status da reunião" — de fábrica: Pendente, Em andamento, Concluído,
  Acompanhar por 3 meses.
- **Quem vê:** quem enxerga a Mesa Diamante. Registrar pede a permissão de criar;
  editar, a de editar.

A Agenda não tem Id: a reunião é a linha da planilha. Por isso, ao salvar uma
edição, o sistema confere se a linha ainda é a mesma reunião; se alguém ordenou a
planilha nesse meio-tempo, ele recusa e pede para recarregar a lista. A conta que
publica o sistema precisa poder **editar** a planilha de cadastros.

## Duas bases: a operacional e a de cadastros

Corretoras, SUSEPs bloqueadas e as duas listas de analista — Central e
Cobrança Ativa — podem morar em **outra planilha**. O Prisma lê dela na hora, sem
copiar nada: o que mudar lá vale aqui na leitura seguinte.

**A escolha é por lista** (Etapa 55): em Configurações › Estrutura, marca-se quais
moram lá, e as desmarcadas continuam aqui. A operação usa assim: **só as SUSEPs
bloqueadas** — 151 mil, pela Porto e pelas corretoras — na segunda base; as
corretoras Diamante e os analistas, aqui. Com 151 mil linhas, a Tabela Corretoras
mostra até 100 (as dos casos primeiro, depois as mais recentes), diz quantas há no
total e procura nas 151 mil pela SUSEP, corretora, sucursal ou coordenador.

Duas razões, e as duas importam:

- **Tamanho.** As 151 mil SUSEPs bloqueadas ocupam um pedaço considerável do
  teto de 10 milhões de células. Tirá-las daqui deixa espaço
  para o que a planilha existe para guardar, que é caso.
- **Dono.** Esses cadastros são mantidos por outras áreas. Manter a mesma lista
  em dois lugares é garantir que um dia elas divirjam.

**O Prisma escreve lá só quando a aba está pronta para isso.** A planilha de
cadastros é a fonte de verdade. Com as colunas `Id` e `_Visivel` na aba de lá, o
Prisma cadastra, edita e exclui nela — o botão de conferir diz se estão. Sem elas, a
lista abre **só para leitura**, e as portas de escrita recusam com uma frase que
diz onde editar e o que falta.

O que **não** sai desta planilha, e não deve sair: as bases de caso, a
auditoria, os usuários e a configuração. Um sistema que depende de outra
planilha para saber quem pode entrar para de funcionar quando alguém mexe num
compartilhamento.

Aponta-se em Configurações › Estrutura, e há um botão de **conferir antes de
ligar**: ele abre a planilha, olha aba por aba e diz o que falta. Um Id certo
apontando para uma planilha sem as colunas certas abre sem reclamar e devolve
lista vazia depois — o pior dos dois mundos. E quando a planilha não abre, o
sistema **para com o motivo** em vez de devolver lista vazia: "nenhuma SUSEP
está bloqueada" é uma afirmação falsa que deixaria passar um caso que devia ser
barrado.

---

## Configurações, a tela que muda todas as outras

Três colunas: os **assuntos** à esquerda, os **itens** no meio, as
**propriedades** do que foi escolhido à direita. Nada é gravado sem apertar
Salvar. Numa janela menor que 1280 px — ou no notebook com zoom —, os assuntos vão
para cima, em faixas, e os itens e as propriedades dividem a largura; no celular,
fica tudo numa coluna (versão 2.06). **Painéis** e **Propostas repetidas** não têm item
para abrir à direita: usam a largura toda. Em Painéis, os cards ficam lado a lado
quando a tela é larga o bastante para mostrar o nome deles inteiro (versão 2.07).

Na lista de campos (Etapa 75), **"Procurar campo pelo nome"** acha o campo sem
rolar a lista — sem acento nem caixa, inclusive os desligados —, e os **campos
desligados no formulário ficam recolhidos** atrás de uma linha que diz quantos
são. Enquanto se procura, as setas de ordem saem: a ordem se arruma na lista
inteira.

![A tela de Configurações](imagens/tela-configuracoes.png)

**Medir a velocidade** (Etapa 85), em Configurações › Estrutura, ao lado de "Rodar
diagnóstico". Cronometra **na planilha de verdade**, só lendo: para cada aba, os
dados (linhas × colunas), a grade (as linhas e colunas que existem, vazias ou
não), **uma ida pequena** (ler só o cabeçalho — o pedágio que toda chamada paga,
por ida), **ler a aba inteira**, as fórmulas e as regras de formatação
condicional; e quanto leva para abrir as planilhas de fora (cadastros, legado,
histórico, arquivo da auditoria). As abas vêm da mais lenta para a mais rápida,
com avisos: ida pequena acima de 500 ms, aba inteira acima de 3 s, mais de 5.000
linhas vazias na grade, fórmulas que recalculam muito (HOJE, AGORA, IMPORTRANGE,
ARRAYFORMULA, QUERY, PROCV, INDIRETO…) e 10 regras de formatação ou mais. Em cima,
**"Cada ida à planilha"**: a mediana da ida pequena. Por que existe: a planilha do
PO é pequena (umas 376 mil células), mas a aba ERROS mostrou 3 idas levando 10 s.
A régua do `estresse.js` não vê fórmula, formatação nem grade — este raio-x vê.

**Antes e depois, no simulador** (Etapa 86, medição M3): `node
Evolucao/Testes/medir-telas.js --comparar Evolucao/medicoes/linha-de-base-1.85.json`
mede 21 funções das telas prioritárias numa planilha do tamanho da do PO e mostra,
para cada uma, as chamadas (idas, buscas do localizador e as de estrutura —
getSheetByName, getLastRow, getLastColumn, que antes não se contavam), as células
e a diferença para a linha de base. A M2 pôs no cronômetro `consultarSusep`,
`conferirPropostaRepetida` e `listarCamposDoCanal`: passando de 8 s, a aba ERROS
diz onde foi o tempo.

A coluna **RÉGUA PO** (Etapa 88) é uma **estimativa** tirada da aba ERROS do PO
(18/11/2026), e não uma medição: ~25 ms por chamada, ~53 µs por célula e 1 s por
busca do localizador. Ela mostra que, na planilha do PO, a célula pesa muito mais
do que a régua antiga supunha — por isso o Trabalho passou a ler só as colunas de
que precisa. Quem confirma é a **M1** ("Medir a velocidade") e a aba ERROS, na
planilha de verdade. A linha de base de hoje é `linha-de-base-1.88.json`. O Buscar
Caso tem uma prova à parte, `comparar-busca.js`: 82 buscas rodadas na 1.87 e
guardadas em `medicoes/busca-1.87.json` — a versão de agora tem de dar o mesmo
resultado em todas, sem ficar mais cara em nenhuma.

**Ajustes Gerais são as listas** que os campos seletores oferecem — assunto,
produto, motivo, canal de origem e as que a operação criar. Cada lista aparece
com o nome legível e **em quais campos é usada** ("Usada em: Assunto (Mesa
Diamante)"). Dá para **criar uma lista nova** (ela aparece mesmo vazia, e o
campo seletor já pode escolhê-la), **renomear** (muda só o nome na tela; os
itens, campos e casos continuam ligados) e **excluir** a lista que nenhum
campo usa — a que um campo usa é recusada, dizendo qual. Status, cargo,
disponibilidade e segmento são usados por dentro do sistema: os itens se
mexem, a lista não. **Item se cria, edita e exclui**. **Trocar o nome ou excluir
um item mexe só na lista** (Etapa 85, decisão do PO: "ignorando que há dados na
planilha"): o formulário passa a oferecer o nome novo, e os casos já gravados
**mantêm o texto** de antes — sem efeito cascata. Os cartões de Painéis que
contavam o item vão junto. Antes, conferir os casos lia a base coluna por coluna
e passava dos 40 segundos. Para um campo seletor novo: crie a lista em Ajustes
Gerais e escolha-a no campo, em "Lista de opções".

Cada ação carrega a guarda que o estrago dela pede:

| O que se mexe | Guarda | Exemplo |
|---|---|---|
| **Conteúdo** | permissão `configurar` | renomear uma situação, cadastrar pessoa |
| **Regra** | permissão `configurar` | o que um nível pode, quem vê qual campo |
| **Estrutura** | **+ senha de administrador** | criar coluna na planilha |

E as três coisas que o sistema **recusa fazer**, por mais permissão que se
tenha: trocar o cabeçalho de um campo (é o nome da coluna na planilha) e tirar Configurações do último nível que ainda a tem — ninguém se
tranca do lado de fora. (Renomear um item gravado em casos era recusado até a
Etapa 85; agora renomeia só a lista.)

Os **cartões são configuráveis um a um** — nome, o que cada um conta, cor,
ordem e mostrar ou ocultar —, e são **duas listas**: a do Trabalho, que mostra o
que ainda dá trabalho, e a da Produtividade RECC, que mostra o que já foi
entregue. Mesma máquina, duas perguntas. Até 12 por tela. Remover um cartão não
toca em caso nenhum — o cartão é uma forma de contar, e apagar a conta não apaga
o que foi contado.

**Remover e esconder são coisas diferentes** (Etapa 50). Tirar o **"Mostrar"** esconde
o cartão: ele continua na lista, no lugar dele, para ser religado. **Remover**
tira o cartão da lista de vez — salvou, recarregou, ele não volta. A linha continua
na aba `PAINEIS`, desligada, com a `Ordem` 0; religar à mão é pôr `Ativo` SIM e uma
`Ordem`. Antes o removido voltava ao recarregar, desmarcado e no topo (achado 105).

Um cartão conta de seis maneiras: o **total**, uma **situação**, os
**finalizados na célula** (que é conta, não coluna), **"já passaram por"** — que
lê a coluna de carimbo, e por isso não zera quando o caso avança —, **o valor de
um campo** de lista ou Sim/Não ("Tentativa: 1ª tentativa de contato sem sucesso")
e **"Preenchida: X"**, para qualquer outra coluna que não seja data. O menu vem
em grupos. No Trabalho, **clicar em qualquer cartão filtra a fila** pelo que ele
conta — menos "finalizados na célula", que é conta e não coluna. Renomear um status
em Ajustes Gerais leva junto os cartões que o contam; um cartão que ficou apontando
para algo que não existe aparece marcado aqui, e não impede de salvar os outros.

![Os cartões e os gráficos](imagens/tela-configuracoes-paineis.png)

### A pessoa que trabalha em dois canais (versão 2.06)

Pedido do PO: *"criar um perfil de acesso que atenda 2 canais é possível?"*. Em
Configurações › **Usuários**, o quadro **"Canais em que trabalha"** tem um interruptor
por canal: um, dois, quantos precisar — ou nenhum, que é o caso de quem administra. Em
cada canal marcado, a pessoa:

- **recebe lote** na Importação daquele canal, se estiver "Disponível";
- **faz parte da equipe** daquele canal, na fila (nível com alcance "Equipe") e na
  Produtividade RECC. As equipes não se somam: na RET ela vê a da RET; na Mesa, a da Mesa;
- na RET, entra na lista do aviso de retenção no Google Chat.

> **O que ela enxerga é outra coisa.** Quais canais abrem para a pessoa é do **nível de
> acesso** dela (Configurações › Níveis de acesso). Para trabalhar nos dois, marque os dois
> canais no cadastro **e** confira se o nível dela enxerga os dois.

Nenhum cadastro precisa ser refeito: quem tinha um canal continua com ele. Na planilha, a
coluna `CanalId` da aba USUARIOS guarda os Ids separados por ponto e vírgula (`1;2`). O
canal que a pessoa tinha e que foi desligado continua marcado, com o aviso, e só sai se
alguém o desmarcar.

### Propostas repetidas (o analisador)

Configurações › **Propostas repetidas** (versão 2.00, pedido do PO) mostra as
propostas que estão **mais de uma vez na RET**. Desde a versão 2.06, numa **tabela só,
com a exclusão de várias de uma vez** — *"quando tem muitas fica difícil excluir uma a
uma"*. São dois modos, num botão de alternar com a conta de cada um:

- **No mesmo mês** — a mesma proposta recebida duas vezes no mesmo mês (a Importação já
  vem marcada para pular; aqui aparecem as que entraram antes disso, ou pelo cadastro
  manual);
- **Em qualquer mês** — a proposta que entrou de novo, meses depois.

**A tabela** tem um bloco por proposta, com os casos dela do mais antigo ao mais recente:
**Caso, Recebido em, Status, Analista** e o que vai acontecer com ele, **fica** ou
**sai**. A ordem é a da data de recepção (sem ela, a do dia em que entrou); no empate, a de
quem entrou primeiro. As propostas com o caso mais novo vêm em cima (até 200 por modo;
excluir traz as próximas). A cópia em que alguém já mexeu leva o selo **"já trabalhado"**.

**Marcar as cópias**, com um clique — e nos dois atalhos **a mais antiga de cada proposta
fica**:

| Atalho | O que marca |
|---|---|
| **Que ninguém trabalhou** | As cópias com o status inicial ("Não trabalhado") ou em branco, **e** sem tentativa de contato, sem data de contato e sem data da primeira mudança de status |
| **Todas** | As cópias todas, inclusive as já trabalhadas |
| **Limpar** | Desmarca tudo |

Também dá para marcar caso a caso, e **qualquer caso** pode sair — até o mais antigo —,
desde que **um fique** em cada proposta: a tela não aceita a última marca, e diz por quê.

**Procurar e filtrar.** A busca acha pela proposta (com ou sem o traço) ou pelo número do
caso; os filtros, pelo analista e pelo status. Os atalhos marcam só o que está à vista. As
marcas não se perdem com a busca: a faixa do pé diz quantas são, e quantas o filtro
esconde.

**Excluir os N marcados**, na faixa do pé, pede a confirmação: quantos casos de cada status
vão sair, quantos já foram trabalhados e, se houver um **Retido** entre eles, um destaque —
o valor retido dele deixa de contar na Produtividade. É de vez, como o Excluir da fila.

**O servidor confere tudo de novo antes de apagar.** Se um dos marcados não está mais entre
as repetidas, ou se alguém **o trabalhou depois que a tela abriu** — até nos segundos em que
a exclusão esperava a vez —, ela para: a mensagem diz qual caso é, e a lista é lida de novo,
com as marcas de quem não mudou. Um lote grande sai em rodadas de até 50 exclusões, para quem
está salvando um caso não esperar pelo lote inteiro.

**Na auditoria** fica uma linha `caso.excluir` por caso (o que havia nele, a proposta e quem
ficou) e uma `proposta.repetida.excluir` com o resumo. Se a auditoria não puder ser gravada,
nada é apagado.

Casos já excluídos não contam. A contagem no menu fica em branco de propósito — contar ali
leria a base inteira toda vez que Configurações abre.

### O arquivo da auditoria

A auditoria só cresce. Em Configurações › Estrutura, o bloco **Arquivo da
auditoria** leva para **outra planilha** o que tem **mais de 2 meses** — os 2
últimos meses ficam. O PO informa o Id da planilha de destino (o pedaço do
endereço entre `/d/` e `/edit`); o sistema confere que ela abre e que não é
esta mesma, e pede a senha de administrador.

A ordem é a regra: **copia, confere a cópia, e só então apaga daqui**. As
linhas vão para a aba `AUDITORIA` da planilha de destino, que nasce sozinha no
primeiro arquivamento; as colunas casam pelo nome. O botão **Arquivar agora**
faz na hora — com aviso de atenção e senha.

**Para arquivar sozinho, a cada 2 meses:** no editor do Apps Script, em
*Acionadores*, crie um acionador **por tempo, mensal**, apontando para a função
`arquivarAuditoriaAgendada`. Ela roda todo mês e só arquiva quando o último
arquivamento foi há 2 meses ou mais. Sem planilha de destino informada, ela
não faz nada.

**Configurações permite ajustar tudo?** Quase — e a lista completa, com o que
ainda falta e por quê, está em
[`06-o-que-e-configuravel.md`](06-o-que-e-configuravel.md).

---

## A versão 1.90 no dia a dia

A 1.90 traz o visual aprovado pelo PO (Corporate Modern, azul Porto, nos quatro temas) e um
conjunto de melhorias de uso. **Nenhuma regra de negócio, permissão, indicador, cálculo de
produtividade, regra Diamante/SUSEP ou estrutura de planilha mudou.**

**Trabalho**

- **Faixa do prazo.** No alto da tela, uma faixa avisa quantos casos estão perto de vencer, e
  "Ver os casos" abre a lista. A janela não abre mais sozinha (decisão do PO).
- **Cartões e fila.** Os cartões ficaram compactos. A cor de cada linha da fila acompanha o
  prazo do caso (V1).
- **"Filtrando por" (V2).** Mostra o cartão e a busca em uso, cada um com o ✕ para tirar.
  "Limpar tudo" tira todos.
- **Cabeçalho fixo (V3).** Em telas a partir de 1360 px, o cabeçalho da fila fica preso
  embaixo da barra ao rolar.
- **"Mostrar" lembrado (F9).** A quantidade da fila fica lembrada neste navegador. Só o número
  é guardado: o "Todos" nunca é lembrado.
- **A página da fila (Etapa 97; as pontas, Etapa 99).** Embaixo da tabela: **« Primeira · ‹ Anterior ·
  Página 2 de 14 · Próxima › · Última »** — "Primeira" e "Última" vão direto às pontas,
  com tantos casos por página quanto o "Mostrar" (5, 10, 20, 50 ou 100); em cima, "Mostrando 11 a
  20 de 137". O "Todos" continua, numa página só. Trocar o filtro, a sub-aba, o canal ou o
  "Mostrar" volta para a página 1; salvar ou excluir um caso fica na mesma página (se ela esvaziar,
  volta uma). A página não fica guardada no navegador. A página que já veio vira na hora; a que
  não veio, o servidor traz ("Trazendo a página 3…").
- **Para onde o caso foi (F8).** Depois de salvar, aparece "Caso 123 atualizado. Agora está em
  Casos concluídos." O destino é calculado pela mesma regra que monta a fila.
- **Salvar e abrir o próximo (F10).** No "Trabalhar no caso" aberto pela fila, esse botão grava
  e abre o caso seguinte da fila que está na tela, na mesma ordem e com os mesmos filtros.
  - Só abre depois de gravar com sucesso.
  - Se outra pessoa alterou o caso, nada é gravado e o caso continua aberto.
  - No último caso da fila, o sistema avisa que não há próximo.
  - O "Salvar alterações" e o Ctrl+Enter continuam iguais.

**Cadastrar Caso**

- **Seções e índice.** As seções viram blocos numerados, com um índice ao lado. O índice mostra
  "N obrigatório(s)" quando falta algo, ou ✓ quando a seção está completa. Clicar numa seção
  leva até ela.
- **Erro no campo (V4).** Ao sair de um obrigatório vazio, o campo fica vermelho e diz "é
  obrigatório". A seção e o índice acompanham.
- **Proposta repetida (V5).** Aparece em âmbar. É um aviso, não um bloqueio.
- **Por que é obrigatório (V6).** Um campo obrigatório por causa de outro mostra o motivo:
  "pedido pelo status Retido".
- **Rascunho (F3).** Para guardar o que está sendo digitado, marque **"Guardar rascunho deste
  cadastro"** na barra de baixo.
  - **Onde:** fica no servidor, por 2 horas, e só para quem guardou.
  - **Ao voltar:** se a tela foi fechada sem querer, ao abrir o Cadastrar de novo aparece
    "Há um rascunho… Recuperar / Descartar".
  - **Quando some:** desmarcar a caixa, cadastrar ou limpar apaga o rascunho.
  - **No navegador:** nada fica guardado.

**Buscar Caso**

- **Bases em caixas.** As bases de "Onde procurar" aparecem em caixas, e a lupa fica dentro do
  campo de busca.
- **Pesquisa direcionada.** Ao escolher uma opção que não é a "Busca avançada", a tela orienta:
  "A pesquisa direcionada é aplicada à BASE_RET. As demais bases mantêm a busca completa."
  As seis opções continuam, com a avançada como padrão.

**Configurações**

- **Três colunas.** O menu, a lista e o painel ficam lado a lado.
- **Campos por seção (V7).** A lista de campos ganha um título a cada seção, como "CASO · 5
  campos", e um ícone por tipo de campo. A ordem e as setas continuam as mesmas.
- **Alerta no alto (V8).** O alerta do menu, como "Sem senha de administrador definida", fica no
  alto.
- **Prévia (V9).** O painel mostra a prévia do campo no formulário, ao vivo, antes de salvar.

**Produtividade, Importação e Corretoras**

- **Produtividade:** os prêmios aparecem em barras deitadas, lado a lado com o retido
  acumulado. Os números são os mesmos de antes.
- **Importação:** a área de colar ficou tracejada, e os três avisos aparecem como selos verdes.
- **Corretoras:** o aviso das SUSEPs fora do cadastro ficou compacto, com o mesmo texto e os
  mesmos botões.

**Mensagens e acessibilidade**

- **Tempo esgotado ao salvar (F15).** A tela diz que a gravação "pode ter sido concluída" e pede
  para conferir antes de salvar de novo. O detalhe técnico aparece só para quem pode configurar,
  e sempre vai para a aba ERROS.
- **Avisos (F16).** Um aviso de erro fica na tela até ser fechado no ✕. O de sucesso some
  sozinho.
- **Foco (F17).** O Tab não sai de uma janela aberta, e ao fechá-la o foco volta para onde
  estava.
- **Leitor de tela (F18).** Os carregamentos são anunciados, e o erro de cada campo é lido junto
  com o campo.
- **Contraste (F19).** Todo texto tem contraste de 4,5:1 ou mais nos quatro temas, pelo critério
  WCAG AA.

**Por dentro (B5 e B6).** As decisões e os números estão em
[`medicoes/B5-B6-decisoes-1.90.md`](medicoes/B5-B6-decisoes-1.90.md).

- **B5:** a consulta da SUSEP foi medida em três estratégias e continua com o localizador.
- **B6:** a fila da auditoria e da aba ERROS deixou de poder gravar o mesmo lote duas vezes.

Todos os números são do simulador. A confirmação na planilha de verdade é a M1.

## As regras que sustentam o produto

Não são preferências de estilo. Cada uma existe porque a alternativa já causou
prejuízo — a lista completa, com sintoma e causa, está em
[`04-bugs-capturados.md`](04-bugs-capturados.md).

| Regra | Por quê |
|---|---|
| A coluna é encontrada pelo **nome do cabeçalho**, nunca pela posição | Reordenar coluna na planilha não pode quebrar o sistema |
| **Identificador é texto**, formatado na linha antes da gravação | O Planilhas converte `00000010` em `10` e `000000E1` em `0` |
| **Dinheiro é número** com formato de moeda | O `R$` é formato da célula, não conteúdo. A planilha e os relatórios somam direto |
| Campo de valor **só aceita dígito**, e cresce da direita | `R$ 000.000.000,00`, com duas casas na célula. Um "aprox. 1200" digitado chega ao servidor, não vira número, e a célula fica vazia — o caso é gravado com o valor faltando, sem ninguém notar |
| **Máscara é aparência**: a planilha recebe só dígitos | Cruzamento com outros sistemas sem tratamento |
| Um caso = **uma linha**, sempre | Campo novo vira coluna nova, não linha em tabela de valores |
| Permissão vem do **nível de acesso**, nunca do cargo | O nome do cargo é livre e muda |
| Excluir **some da tela, nunca da planilha** — menos o CASO | Exclusão é lógica (`_Visivel`) e reversível na mão. O caso é a exceção, a pedido da operação: ele sai da planilha de vez, nos dois canais, e o conteúdo fica na auditoria |
| Toda **mudança de status carimba** data e hora na linha do caso — por qualquer porta: diálogo, formulário ou cadastro | É o controle de produtividade. Na auditoria seriam quase um milhão de linhas numa base de 200 mil casos |
| Toda gravação da tela leva um **código de envio**, e o mesmo código não grava duas vezes | A tela desiste em 40 segundos, o servidor não: sem isso, o segundo clique duplicava o caso (Etapa 59) |
| A **auditoria não espera a trava**: entra numa fila durável e é gravada em lote; dentro da trava, só o que precisa estar lá | A trava é uma só para o sistema inteiro. Rastro de quem só olhava esperava junto com quem gravava (Etapa 61) |
| Achar uma SUSEP ou um Id é com o **localizador do Sheets**, conferido pela regra de sempre, com chave para desligar e conferência no diagnóstico | Ler 151 mil células a cada SUSEP digitada era o selo mais caro do sistema (Etapa 63) |
| Erro que acontece longe da pessoa vai para a **aba ERROS** — nunca o recado de validação | O Logger ninguém abre: a tela quebrava num pedaço em branco e só se sabia quando alguém reclamava (Etapa 64) |
| O período é achado pela **coluna da data**, e só as linhas dele são lidas | Ler as últimas 5.000 linhas deixava um mês antigo pela metade; uma tabela de totais à parte daria duas contas diferentes (Etapa 65) |
| O caso **encerrado há mais de 13 meses** vai para uma **planilha de histórico**, e as análises para uma planilha própria | A planilha principal estava em metade do teto; o Buscar Caso continua achando o arquivado, e nenhum número das telas muda (Etapa 66) |
| A **versão** é "1." mais a última etapa entregue, e aparece no rodapé do menu | Quem liga para o suporte diz qual está usando; um teste confere o número contra o progresso (Etapas 67 e 68) |
| O **pacote vai sem comentários**; o repositório, com todos | A explicação mora onde se lê e se conserta. Na colagem, era metade do peso (Etapa 62) |
| **Erro alto** em vez de padrão silencioso | Dado errado calado é pior que operação parada |
| A estrutura da planilha **nunca muda sozinha** | Só o instalador cria estrutura, e só sobre planilha vazia |
| Esconder botão **não é segurança** | Toda função sensível revalida no servidor |

---

## Estado atual

**Versão 2.07** — é a da Etapa 107: depois da 99, o número da frente virou 2, e depois do
ponto vão os dois últimos algarismos da etapa. Duas telas saíram a pedido do PO: a Minha Performance
(Etapa 52) e a tela inicial (Etapa 68). O detalhe de cada etapa está em
[`05-progresso.md`](05-progresso.md).

| ✅ | Fundação · Acesso · Casca · Cadastrar Caso · Trabalho · Configurações · Buscar Caso · Produtividade RECC · Tabela de Corretoras · Abas de análise · Diagnóstico · Importação · A segunda base |
|---|---|

2225 testes, mais as varreduras de navegador: responsividade em todas as telas, em cada
seção de Configurações e em 12 larguras, o roteiro que clica em tudo, os testes
de ponta a ponta — e as imagens deste README, que saem de um gerador e por isso
mostram a tela de hoje.

> **O sistema está em uso.** Por isso, a chave de uma tela não se troca mais: quem
> muda é o título, que é configurável exatamente para isso.

---

<sub>Pelitero Labs · Prisma - RECC</sub>
