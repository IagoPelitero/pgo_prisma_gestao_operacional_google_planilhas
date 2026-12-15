/**
 * ============================================================================
 * PGO — Instalacao.gs · criar e conferir a instalação
 * ============================================================================
 * As duas rotinas que se rodam NO EDITOR do Apps Script, não pela tela:
 * a que cria a planilha do zero e a que diz o que está errado nela.
 * São as duas pontas da mesma pergunta — "esta instalação está de pé?".
 *
 * O QUE TEM AQUI DENTRO, nesta ordem:
 *
 *   1. A ÚNICA ROTINA QUE CRIA ESTRUTURA
 *   2. O LAUDO QUE RODA DENTRO DO APPS SCRIPT
 *
 * Procure pelo banner com ##### para pular de uma seção à outra.
 * ============================================================================
 */

/* ############################################################################
   #
   #  SEÇÃO 1 de 2 · A ÚNICA ROTINA QUE CRIA ESTRUTURA
   #
   ############################################################################ */

/**
 * ============================================================================
 * A única rotina que cria estrutura
 * ============================================================================
 * Rode `instalarRECC()` UMA vez, no editor do Apps Script, sobre uma planilha
 * VAZIA. Ela recusa rodar se qualquer aba do contrato já tiver dado.
 *
 * Depois da instalação, nenhum caminho do produto cria, renomeia, apaga ou
 * reordena aba e coluna por conta própria. Abrir o sistema apenas VALIDA.
 *
 * O que a instalação faz:
 *   1. acerta o fuso da planilha para America/Sao_Paulo;
 *   2. cria as 13 abas, com cabeçalho, formato de coluna e linha 1 congelada;
 *   3. CORTA cada aba para o tamanho do contrato — célula vazia também consome
 *      o teto de 10 milhões da planilha;
 *   4. semeia catálogo, canais, campos e configuração — tudo editável depois;
 *   5. cadastra QUEM EXECUTOU como o primeiro Administrador.
 *
 * O passo 5 não é conveniência. O acesso é pelo e-mail autenticado conferido
 * contra a aba USUARIOS: base recém-criada tem essa aba vazia, e sem ninguém
 * dentro ninguém entra — nem para cadastrar o primeiro usuário.
 *
 * NENHUM dado operacional é semeado. As bases, os canais, os produtos e as
 * SUSEPs bloqueadas nascem vazios.
 * ============================================================================
 */

const RECC_TETO_DE_CELULAS = 10000000;

/** Ponto de entrada da instalação. */
function instalarRECC() {
  var planilha = planilhaAtiva_();
  var email = Session.getActiveUser().getEmail();
  if (!email) {
    throw new Error('Não foi possível identificar o e-mail de quem está ' +
      'executando. Rode instalarRECC() pelo editor do Apps Script, ' +
      'autorizando o script.');
  }

  abortarSeAPlanilhaTiverDado_(planilha);

  planilha.setSpreadsheetTimeZone(RECC_FUSO_HORARIO);
  esquecerEstruturaLida_();

  var criadas = [];
  nomesDasAbasDoContrato_().forEach(function (nomeDaAba) {
    criadas.push(criarAbaDoContrato_(planilha, esquemaDaAba_(nomeDaAba)));
  });
  esquecerEstruturaLida_();

  var semente = semearDadosIniciais_(email);
  // As sub-abas do Trabalho e os filtros da RET (Etapa 84), com o que a
  // semente acabou de criar.
  montarAsSubAbasDoTrabalho_([], []);
  // A montagem leu a configuração: a instalação termina com o cache frio, como antes.
  esquecerCacheDaConfiguracao_();
  var orcamento = orcamentoDeCelulas_(planilha);

  var laudo = [
    'RECC instalado.',
    '',
    'Abas criadas: ' + criadas.length,
    'Primeiro administrador: ' + email,
    'Fuso da planilha: ' + planilha.getSpreadsheetTimeZone(),
    '',
    'Semente:',
    '  níveis de acesso ..... ' + semente.niveis,
    '  cargos ............... ' + semente.cargos,
    '  itens de catálogo .... ' + semente.catalogo,
    '  canais ................ ' + semente.canais,
    '  campos do formulário . ' + semente.campos,
    '  chaves de configuração ' + semente.config,
    '',
    'Orçamento de células: ' + orcamento.usadas.toLocaleString('pt-BR') +
      ' de ' + RECC_TETO_DE_CELULAS.toLocaleString('pt-BR') +
      ' (' + orcamento.percentual + '%)',
    '',
    'Próximo passo: abrir Configurações › Identidade e definir a senha de administrador.'
  ].join('\n');

  Logger.log(laudo);
  return laudo;
}

/** Instalação sobre planilha em uso não existe. */
function abortarSeAPlanilhaTiverDado_(planilha) {
  var comDado = [];
  nomesDasAbasDoContrato_().forEach(function (nomeDaAba) {
    var aba = planilha.getSheetByName(nomeDaAba);
    if (!aba) return;
    var preenchidas = quantasLinhasPreenchidas_(aba);
    if (preenchidas > 0) comDado.push(nomeDaAba + ' (' + preenchidas + ' linhas)');
  });
  if (comDado.length) {
    throw new Error('Esta planilha já tem dado nas abas: ' + comDado.join(', ') +
      '. A instalação só roda sobre planilha vazia, e não vai apagar nada. ' +
      'Use uma planilha nova.');
  }
}

/**
 * Quantas linhas de DADO a aba tem, de verdade.
 *
 * Conferir só getLastRow() não bastaria numa reinstalação: uma tentativa
 * anterior pode ter deixado a aba criada e formatada, e formato não é dado.
 * Aqui a pergunta é se existe algum valor abaixo do cabeçalho.
 */
function quantasLinhasPreenchidas_(aba) {
  var ultima = aba.getLastRow();
  var largura = aba.getLastColumn();
  if (ultima < 2 || largura < 1) return 0;

  var valores = aba.getRange(2, 1, ultima - 1, largura).getValues();
  var preenchidas = 0;
  for (var i = 0; i < valores.length; i++) {
    for (var j = 0; j < valores[i].length; j++) {
      var v = valores[i][j];
      if (v !== '' && v !== null && v !== undefined) { preenchidas++; break; }
    }
  }
  return preenchidas;
}

/**
 * Cria (ou reaproveita, se estiver vazia) a aba e a deixa no tamanho exato do
 * contrato.
 *
 * O corte importa: uma aba nova nasce com 1.000 linhas × 26 colunas, ou seja
 * 26.000 células do orçamento, todas em branco. Multiplicado por 13 abas isso
 * já seria 312 mil células guardando nada.
 */
function criarAbaDoContrato_(planilha, esquema) {
  var aba = planilha.getSheetByName(esquema.aba);
  if (!aba) aba = planilha.insertSheet(esquema.aba);

  var largura = esquema.colunas.length;
  var altura = esquema.reserva + 1;

  if (aba.getMaxColumns() < largura) {
    aba.insertColumnsAfter(aba.getMaxColumns(), largura - aba.getMaxColumns());
  } else if (aba.getMaxColumns() > largura) {
    aba.deleteColumns(largura + 1, aba.getMaxColumns() - largura);
  }
  if (aba.getMaxRows() < altura) {
    aba.insertRowsAfter(aba.getMaxRows(), altura - aba.getMaxRows());
  } else if (aba.getMaxRows() > altura) {
    aba.deleteRows(altura + 1, aba.getMaxRows() - altura);
  }

  // Na planilha, o nome novo (Etapa 103): RECC_NOMES_NOVOS_DAS_COLUNAS.
  var cabecalhos = esquema.colunas.map(function (coluna) { return nomeNaPlanilha_(esquema.aba, coluna.cabecalho); });
  var linha1 = aba.getRange(1, 1, 1, largura);
  linha1.setNumberFormat('@');
  linha1.setValues([cabecalhos]);
  linha1.setFontWeight('bold');
  aba.setFrozenRows(1);

  // Pré-formata a área de dados coluna a coluna. Assim até uma linha digitada
  // à mão, sem passar pelo sistema, já cai na célula com o formato certo.
  for (var i = 0; i < esquema.colunas.length; i++) {
    var formato = RECC_FORMATO_DA_CELULA[esquema.colunas[i].tipo] || '@';
    aba.getRange(2, i + 1, esquema.reserva, 1).setNumberFormat(formato);
  }

  // Etapa 88 (B4): aba do contrato criada ou acertada — o resumo da estrutura
  // guardado não vale mais.
  esquecerResumoDaEstrutura_();
  return esquema.aba;
}

// ============================================================================
// SEMENTE — padrão, nunca fixado. Tudo editável e excluível depois.
// ============================================================================

function semearDadosIniciais_(emailDoInstalador) {
  var contagem = { niveis: 0, cargos: 0, catalogo: 0, canais: 0, campos: 0, config: 0 };

  // --- níveis de acesso -----------------------------------------------------
  // O nível é a unidade de permissão: telas, campos, widgets, ações e escopo
  // saem DAQUI. O cargo é só o rótulo organizacional.
  // Cada nível traz a SUA lista de ações. Dar a mesma lista a todo mundo que
  // não é administrador já deixou um nível chamado "Consulta" podendo criar
  // caso — o nome dizia uma coisa e a permissão fazia outra.
  var niveis = inserirVariosRegistros_('CATALOGO', [
    /*
     * O ALCANCE NA PRODUTIVIDADE RECC é o sexto parâmetro, e cada nível tem o
     * seu — é o que a operação pediu: poder liberar e poder bloquear.
     *
     * Ele é INDEPENDENTE do escopo geral. A Operação enxerga só os casos dela
     * no Trabalho e na Busca (escopo PROPRIOS) e vê A EQUIPE na Produtividade:
     * são duas perguntas diferentes — "o que eu tenho para fazer" e "como a
     * equipe está indo" —, e elas não precisam ter a mesma resposta.
     */
    novoNivelDeAcesso_('Administrador', 1, 'TODOS',
      ['criar', 'editar', 'ocultar', 'exportar', 'importar', 'configurar', 'estrutura'],
      ['trabalho', 'cadastrarCaso', 'buscarCaso',
       'tabelaCorretoras', 'importacao', 'produtividade', 'configuracoes'],
      'CANAL'),
    // A Coordenação importa: é ela quem recebe a base de inadimplentes e
    // distribui. A Operação não — um analista não traz trezentos casos para
    // dentro da base, ele trabalha os que chegaram.
    novoNivelDeAcesso_('Coordenação', 2, 'TODOS',
      ['criar', 'editar', 'ocultar', 'exportar', 'importar'],
      ['trabalho', 'cadastrarCaso', 'buscarCaso',
       'tabelaCorretoras', 'importacao', 'produtividade'],
      'CANAL'),
    // A Operação abre a Produtividade e vê a EQUIPE dela — mesmo com escopo
    // "próprios" no resto do sistema.
    novoNivelDeAcesso_('Operação', 3, 'PROPRIOS',
      ['criar', 'editar', 'exportar'],
      ['trabalho', 'cadastrarCaso', 'buscarCaso',
       'tabelaCorretoras', 'produtividade'],
      'EQUIPE'),
    novoNivelDeAcesso_('Consulta', 4, 'TODOS',
      ['exportar'],
      ['trabalho', 'buscarCaso', 'produtividade'],
      'CANAL')
  ]);
  contagem.niveis = niveis.length;
  var idAdministrador = niveis[0]['Id'];

  // --- cargos ---------------------------------------------------------------
  var cargos = inserirVariosRegistros_('CATALOGO', [
    novoItemDeCatalogo_('CARGO', '', 'Analista RET', 1),
    novoItemDeCatalogo_('CARGO', '', 'Analista Mesa Diamante', 2),
    novoItemDeCatalogo_('CARGO', '', 'ADM', 3),
    novoItemDeCatalogo_('CARGO', '', 'Coordenação', 4),
    novoItemDeCatalogo_('CARGO', '', 'Analista Sênior', 5)
  ]);
  contagem.cargos = cargos.length;
  var idCargoAdm = cargos[2]['Id'];

  /*
   * --- disponibilidade -------------------------------------------------------
   *
   * Se a pessoa está recebendo caso HOJE. Pedido do PO: "pode atribuir um flag
   * de ativo ou férias para que ele NÃO considere o analista e divida apenas
   * por quem está ativo".
   *
   * É lista do catálogo, e não duas opções escritas no código, porque a
   * operação vai querer mais motivos — licença médica, treinamento, um
   * projeto. Qualquer item NOVO desta lista tira a pessoa da divisão: só
   * "Disponível" recebe, e é por isso que o nome dele mora numa constante.
   */
  var disponibilidades = inserirVariosRegistros_('CATALOGO', [
    novoItemDeCatalogo_('DISPONIBILIDADE', '',
      RECC_DISPONIBILIDADE_QUE_RECEBE, 1, 'bom'),
    novoItemDeCatalogo_('DISPONIBILIDADE', '', 'Férias', 2, 'atencao'),
    novoItemDeCatalogo_('DISPONIBILIDADE', '', 'Afastado', 3, 'atencao')
  ]);
  contagem.disponibilidades = disponibilidades.length;

  // --- canais ----------------------------------------------------------------
  var canais = inserirVariosRegistros_('CANAIS', [
    {
      Nome: 'RET',
      Descricao: RECC_DESCRICOES_DOS_CANAIS.BASE_RET.nova,
      Aba: 'BASE_RET',
      ColunaDaData: 'data de recepção do protocolo',
      ColunaDaHora: '',
      ColunaDoStatus: 'status',
      // Fila agrupada: cinco colunas na tela, e cada uma junta o que a
      // pessoa lê de uma vez só. Trinta e cinco colunas lado a lado não
      // cabem, e escolher seis perde o resto.
      // "Dados da proposta" abre com a proposta INTEIRA (7-0000000) e não
      // tem mais protocolo — "não é usado", palavra do PO. "Dados
      // cadastrais" abre com o telefone, também a pedido dele.
      ColunasDaFila: 'Situação: data de recepção do protocolo, status'
        + '; Dados da proposta: Código origem da proposta + número da proposta'
        + ', Num_apolice, produto'
        + '; Dados cadastrais: telefones de contato, nome do cliente, CPF, e-mail'
        + '; Motivo / assunto: motivo do cancelamento'
        + '; Responsável: analista',
      ColunasDaBusca: 'protocolo, CPF, Num_apolice, número da proposta, '
        + 'nome do cliente',
      ColunaDaFinalizacao: 'data da transmissão',
      ColunaDaAreaResponsavel: '',
      /*
       * O GRÁFICO DE VALOR POR SITUAÇÃO da RET, pedido pelo PO: "valor dos
       * retidos, não retidos, sem sucesso, valor dos demais status e total".
       *
       * A coluna é `valor do prêmio`, e não `valor do prêmio retido`. É o
       * prêmio EM JOGO em cada caso, e é a única leitura em que as cinco
       * contas que ele pediu querem dizer algo: com a coluna do retido, a
       * barra de "Não retido" seria sempre zero — caso não retido não tem
       * prêmio retido —, e o gráfico pareceria quebrado.
       *
       * As duas são editáveis em Configurações › Canais de trabalho. Se a
       * operação medir outra coisa, troca ali, sem código.
       */
      ColunaDoValor: 'valor do prêmio',
      SituacoesDestacadas: 'Retido, Não retido, Sem sucesso de contato',
      // A RET trabalha inadimplência, e para ela o bloqueio importa.
      ConfereSusepBloqueada: true,
      // Sem SLA: a RET não pediu prazo em horas.
      SlaHorasUteis: 0,
      InicioDoExpediente: '',
      FimDoExpediente: '',
      ColunaDaPrimeiraResposta: '',
      ColunaDaHoraDaPrimeiraResposta: '',
      // O aviso de retenção no Google Chat (Etapa 95): ligado, com a meta do dia
      // do PO. Sem o endereço do Chat (Configurações), nada é enviado.
      AvisoDeRetencaoNoChat: true,
      MetaDeRetencoesPorDia: 6,
      Icone: 'escudo',
      Ordem: 1,
      Ativo: true
    },
    {
      Nome: 'Mesa Diamante',
      Descricao: RECC_DESCRICOES_DOS_CANAIS.BASE_MESA.nova,
      Aba: 'BASE_MESA',
      ColunaDaData: 'Data de entrada',
      ColunaDaHora: 'Horário',
      ColunaDoStatus: 'Status',
      // O título do e-mail abre "Dados do caso": é por ele que a Mesa acha o
      // caso no dia a dia, palavra do PO.
      ColunasDaFila: 'Situação: Data de entrada, Status'
        + '; Dados do caso: Título do e-mail, Ramo, Assunto'
        + '; Dados cadastrais: Nome do segurado, Documento (CPF)'
        + '; Corretora: Corretora, SUSEP'
        + '; Responsável: Analista',
      ColunasDaBusca: 'Nome do segurado, Documento (CPF), SUSEP, Corretora',
      ColunaDaFinalizacao: 'Data da finalização',
      ColunaDaAreaResponsavel: 'Área responsável',
      // Sem coluna de valor: a Mesa Diamante não mede dinheiro por situação, e
      // o gráfico simplesmente não aparece nela. Um dia que ela meça, é um
      // campo preenchido em Configurações, não uma linha de código.
      ColunaDoValor: '',
      SituacoesDestacadas: '',
      /*
       * A MESA DIAMANTE NÃO CONFERE BLOQUEIO. Pedido do PO: "no formulário de
       * Mesa diamante não há necessidade de verificar se a SUSEP está ou não
       * bloqueada, pode remover esse detalhe".
       *
       * A razão é de negócio: a Mesa atende corretora Diamante, e a lista de
       * bloqueios é mantida por outra área, para outro propósito. Fica como
       * campo em Configurações › Canais de trabalho — se um dia a Mesa quiser
       * conferir, é marcar lá.
       */
      ConfereSusepBloqueada: false,
      /*
       * O SLA DA MESA, pedido do PO: "6 horas úteis; a célula funciona das
       * 08:15 às 18:30". Segunda a sexta. O prazo começa na data e na hora de
       * entrada e para na PRIMEIRA RESPOSTA ("a SLA conta até a data da
       * primeira resposta"). Tudo editável em Configurações › Canais de
       * trabalho.
       */
      SlaHorasUteis: 6,
      InicioDoExpediente: '08:15',
      FimDoExpediente: '18:30',
      ColunaDaPrimeiraResposta: 'Data resposta',
      ColunaDaHoraDaPrimeiraResposta: 'Hora resposta',
      Icone: 'diamante',
      Ordem: 2,
      Ativo: true
    },
    /*
     * O VG — VIDA EM GRUPO, o terceiro canal, nascido piloto.
     *
     * SEM META e SEM CARTÕES de propósito: o PO pediu para começar assim e
     * montar os indicadores depois, em Configurações › Painéis. Um cartão
     * inventado por mim estaria na tela da operação amanhã, medindo o que
     * ninguém pediu.
     */
    {
      Nome: 'VG',
      Descricao: RECC_DESCRICOES_DOS_CANAIS.BASE_VG.nova,
      Aba: 'BASE_VG',
      ColunaDaData: 'Data do protocolo da solicitação',
      ColunaDaHora: '',
      ColunaDoStatus: 'Status',
      // "Vigência" abre com os MESES, em destaque e com cor — vermelho abaixo
      // de 18, amarelo em 18, verde acima. Pedido do PO.
      ColunasDaFila: 'Situação: Data do protocolo da solicitação, Status'
        + '; Vigência: Meses de vigência, Início da vigência'
        + '; Cliente: CNPJ, Subestipulante, Quantidade de vidas'
        + '; Financeiro: Prêmio mensal, Margem de contribuição'
        + '; Responsável: Analista',
      ColunasDaBusca: 'CNPJ, Subestipulante, SUSEP, TK/Assunto',
      // Sem coluna de finalização: nenhum dos seis status do VG é "concluído"
      // no sentido de encerrar o caso — "Pago" e "Retido" são desfechos, e o
      // PO não pediu uma data para eles. Fica vazio até ele pedir.
      ColunaDaFinalizacao: '',
      ColunaDaAreaResponsavel: '',
      // O VG tem prêmio mensal e prêmio anual, e o PO não disse qual é "o
      // valor" dele nem quais situações destacar. Fica em branco: o gráfico
      // nasce desligado aqui, e liga no dia em que ele escolher.
      ColunaDoValor: '',
      SituacoesDestacadas: '',
      // O VG é piloto e o PO não disse o contrário: segue conferindo, que é o
      // padrão de quem não declarou nada.
      ConfereSusepBloqueada: true,
      SlaHorasUteis: 0,
      InicioDoExpediente: '',
      FimDoExpediente: '',
      ColunaDaPrimeiraResposta: '',
      ColunaDaHoraDaPrimeiraResposta: '',
      Icone: 'grupo',
      Ordem: 3,
      Ativo: true
    }
  ]);
  contagem.canais = canais.length;
  var idRet = canais[0]['Id'];
  var idCanal = canais[1]['Id'];
  var idVg = canais[2]['Id'];

  // --- sinalizadores -----------------------------------------------------
  contagem.sinalizadores = inserirVariosRegistros_('SINALIZADORES',
    sinalizadoresDeFabrica_(idRet, idCanal, idVg)).length;

  // --- catálogo por canal ----------------------------------------------------
  var itens = [];
  // Cada situação com a sua cor. A cor não é enfeite: numa fila de trinta
  // linhas, ela é o que faz "não trabalhado" saltar aos olhos sem ninguém
  // precisar ler. As cores válidas estão em RECC_TONS.
  // OS STATUS DA RET, cada um com a coluna onde carimba data e hora.
  //
  // É daqui que sai o controle de produtividade da RET: toda vez que um caso
  // muda de status, o momento fica gravado na PRÓPRIA LINHA do caso, na
  // coluna que o status declarou. É isso que permite ao painel responder
  // "quantos contatou, e quando foi cada contato" sem cruzar duas abas.
  //
  // "Não trabalhado" é o estado de nascimento e não carimba nada: carimbar a
  // hora em que o caso entrou seria repetir a data de recepção.
  //
  // "SEM SUCESSO DE CONTATO", em LARANJA (`atencao`): nem o caso foi retido,
  // nem foi perdido — a tentativa de contato não chegou a ninguém. Fica depois
  // dos desfechos que já existiam, na mesma ordem que a migração usa numa
  // instalação em uso: duas ordens diferentes para o mesmo status confundiriam
  // quem olha as duas planilhas. A ordem é editável em Configurações › Ajustes Gerais.
  //
  // OS DESFECHOS, com os nomes do PO: "um caso concluído é cancelado, pago,
  // não retido, retido ou sem sucesso de contato". São os cinco marcados como
  // FINAL (o quarto item de cada linha). NÃO EXISTE "Concluído" na RET — o PO
  // pediu para tirar: concluir é chegar a um desses cinco.
  //
  // Os carimbos de Não retido e Retido continuam nas colunas "Data não reteve"
  // e "Data reteve": coluna da base é contrato com o Power BI, e mudar o nome
  // dela por causa do nome do status quebraria o relatório. Sem sucesso,
  // Cancelado e Pago não carimbam: o PO não pediu coluna para eles, e criar
  // coluna que ninguém pediu enche a base para medir o que não se decidiu
  // medir. A data da última mudança de status registra os cinco do mesmo jeito.
  [['Não trabalhado', 'ruim', ''],
   ['Aguardando transmissão', 'destaque', 'Data aguardando transmissão'],
   ['Pendente', 'atencao', 'Data pendente'],
   ['1º contato realizado', 'violeta', 'Data do 1º contato'],
   ['2º contato realizado', 'violeta', 'Data do 2º contato'],
   ['Não retido', 'ruim', 'Data não reteve', true],
   ['Retido', 'bom', 'Data reteve', true],
   ['Sem sucesso de contato', 'atencao', '', true],
   ['Cancelado', 'ruim', '', true],
   ['Pago', 'bom', '', true]].forEach(function (linha, i) {
    itens.push(novoItemDeCatalogo_('STATUS', idRet, linha[0], i + 1, linha[1],
      linha[2], linha[3]));
  });
  // A Mesa Diamante tem quatro status. O formulário nasce com "Em andamento"
  // já escolhido — é o estado em que todo caso começa, e deixar em branco
  // obrigaria a escolher o óbvio em toda abertura.
  //
  // "Concluído na mesa" é diferente de "Concluído": a mesa resolveu sem
  // devolver para a área. A operação mede os dois separados. Os três últimos
  // FECHAM o caso, palavra do PO: "concluído, concluído na mesa e sem
  // retorno".
  //
  // "Sem retorno" NÃO carimba a data da finalização, embora seja final: a
  // conta de "Finalizados na célula" é finalização preenchida sem área
  // responsável, e um caso sem retorno entraria ali como resolvido.
  // "Em andamento" carimba QUANDO o caso entrou nele: é de lá que o sinalizador
  // da Mesa conta as 48 horas, até o caso ser concluído.
  [['Em andamento', 'atencao', RECC_COLUNA_DATA_EM_ANDAMENTO],
   ['Concluído', 'bom', 'Data da finalização', true],
   ['Concluído na mesa', 'destaque', 'Data da finalização', true],
   ['Sem retorno', 'atencao', '', true]].forEach(function (linha, i) {
    itens.push(novoItemDeCatalogo_('STATUS', idCanal, linha[0], i + 1, linha[1],
      linha[2], linha[3]));
  });
  /*
   * Os SEIS status do VG, como o PO listou: "reativado, negado, aguardando,
   * cancelado, pago e retido". Ele confirmou que são seis — "pago" e "retido"
   * são desfechos distintos.
   *
   * NENHUM carimba, e isso é decisão dele por omissão: ele não pediu colunas
   * de data por status no VG, e criar sete colunas que ninguém pediu encheria
   * a base para medir o que a operação ainda não decidiu medir. O rastro de
   * "quando mudou pela última vez e quem mudou" continua existindo, como nos
   * outros dois canais.
   */
  [['Aguardando', 'atencao', ''],
   ['Reativado', 'bom', ''],
   ['Retido', 'bom', ''],
   ['Pago', 'destaque', ''],
   ['Negado', 'ruim', ''],
   ['Cancelado', 'ruim', '']].forEach(function (trio, i) {
    itens.push(novoItemDeCatalogo_('STATUS', idVg, trio[0], i + 1, trio[1], trio[2]));
  });

  ['Diamante', 'Demais corretoras', 'Não encontrado'].forEach(function (nome, i) {
    itens.push(novoItemDeCatalogo_('SEGMENTO', '', nome, i + 1));
  });

  // Listas que o formulário oferece. Padrão, não fixado: o administrador
  // renomeia, reordena, desliga e cria quantas quiser em Configurações.
  var listasGlobais = {
    // Por onde o caso chegou na RET. A operação pediu estes quatro.
    CANAL_ORIGEM: ['URA', 'Central', 'Base de Inadimplentes',
      'Piloto Formulário - Cancelamento'],
    // Por onde o caso chegou na Mesa Diamante.
    CANAL: ['Chat', 'Retorno | chat', 'E-mail'],
    TIPO: ['Consultas', 'Problemas', 'Solicitações'],
    RAMO: ['Vida em grupo', 'Vida individual'],
    ASSUNTO: ['Cancelamento', 'Cobrança', 'Alteração cadastral', 'Sinistro',
      'Segunda via', 'Outros'],
    AREA: ['Subscrição', 'Sinistro', 'Cobrança', 'Comercial', 'Jurídico'],
    MOTIVO: ['Aumento do prêmio na renovação', 'Dificuldade financeira',
      'Portabilidade', 'Proposta de concorrente', 'Insatisfação com atendimento',
      'Coberturas', 'Outros'],
    // "ADC - TODAS PARCELAS" é a opção que faz aparecer o campo "Dados de
    // pagamento" — ver mostrarSe, em RECC_PADRAO_DO_FORMULARIO. Renomear
    // este item aqui sem ajustar lá desligaria a regra em silêncio.
    FORMA_PAGAMENTO: ['ADC - TODAS PARCELAS', 'Boleto', 'Débito em conta',
      'Cartão de crédito', 'PIX'],
    // Quantas vezes já se tentou falar com o cliente. É seletor, e não número
    // digitado, porque a operação vai pendurar regra nisso mais para a frente.
    TENTATIVA: ['1ª tentativa', '2ª tentativa', '3ª tentativa',
      'Contato efetivado', 'Sem contato'],
    // O produto vem no formato "código - nome", num seletor só. O sistema
    // separa os dois ao gravar, para o painel agrupar por código.
    // A RET trata Vida Individual e, agora, Vida em Grupo. A lista é ponto de
    // partida: a operação acrescenta produto em Configurações › Ajustes Gerais, sem
    // programador — é o que mantém o sistema aberto enquanto ela se forma.
    PRODUTO: ['1101 - VIDA INDIVIDUAL', '1102 - VIDA EM GRUPO',
      '1103 - PRESTAMISTA', '1104 - ACIDENTES PESSOAIS'],
    ORIGEM: ['Base de inadimplência', 'Central: Pessoa', 'URA', 'Site', 'Chat',
      'Telefone', 'Corretora'],

    // --- as três listas do VG, ditadas pelo PO ----------------------------
    // Só as duas do título da coluna, como ele disse: "é uma lista suspensa
    // com apenas as opções do título".
    MOVIMENTACAO: ['MOVSINT', 'MOVESEG'],
    // De quanto em quanto tempo o cliente paga. O PO descreveu "todo mês, a
    // cada 3 meses, 6 meses ou anual" e escolheu os nomes do mercado.
    PERIODICIDADE: ['Mensal', 'Trimestral', 'Semestral', 'Anual'],
    // De onde veio a oportunidade. "Banguela" é o termo da operação para o
    // caso que vem sem origem definida — mantido como ele escreveu.
    LEAD: ['Banguela', 'Reativação', 'Inadimplência', 'Renovação', 'Cobrança'],

    // O status das reuniões da Agenda da Mesa (Etapa 79), como o PO listou.
    // Ajustável em Configurações › Ajustes Gerais (Etapa 80).
    STATUS_DA_REUNIAO: RECC_STATUS_DA_REUNIAO.slice()
  };
  Object.keys(listasGlobais).forEach(function (tipo) {
    listasGlobais[tipo].forEach(function (nome, i) {
      itens.push(novoItemDeCatalogo_(tipo, '', nome, i + 1));
    });
  });
  contagem.catalogo = inserirVariosRegistros_('CATALOGO', itens).length +
    contagem.niveis + contagem.cargos;

  // --- cartões do Trabalho -------------------------------------------------
  // Os cartões moram em PAINEIS, e não em CANAIS: são uma LISTA de coisas
  // configuráveis, cada uma com nome, cor e ordem próprios. Guardá-los como
  // um texto separado por vírgula dentro do canal dava conta de escolher
  // QUAIS, e de mais nada — não de renomear um, nem de trocar a cor.
  contagem.paineis = inserirVariosRegistros_('PAINEIS',
    cartoesIniciaisDoPainel_(idRet, idCanal)).length;

  // --- análises de partida --------------------------------------------------
  // Duas, uma por canal, para a operação ver a ideia funcionando antes de
  // montar as dela. Nascem LIGADAS mas NÃO GERADAS: criar aba na instalação
  // custaria o dobro do tempo, e ninguém pediu a aba ainda.
  contagem.analises = inserirVariosRegistros_('ANALISES', [
    { Nome: 'RET', Descricao: 'Tudo da RET dos últimos 90 dias',
      CanalId: idRet, Colunas: '', Filtros: '', Dias: 90, Ordem: 1, Ativo: true },
    { Nome: 'Diamante',
      Descricao: 'Casos da Mesa Diamante dos últimos 90 dias',
      CanalId: idCanal, Colunas: '', Filtros: '', Dias: 90, Ordem: 2, Ativo: true }
  ]).length;

  // --- campos do formulário -------------------------------------------------
  // Gerados a partir do contrato: é isto que faz CAMPOS ser o mapa
  // campo ↔ coluna, e não uma segunda verdade que diverge da planilha.
  var campos = []
    .concat(camposDoFormularioDaBase_('BASE_RET', idRet))
    .concat(camposDoFormularioDaBase_('BASE_MESA', idCanal))
    .concat(camposDoFormularioDaBase_('BASE_VG', idVg));
  contagem.campos = inserirVariosRegistros_('CAMPOS', campos).length;

  // --- configuração ---------------------------------------------------------
  var config = inserirVariosRegistros_('CONFIG', [
    novaConfiguracao_('IDENTIDADE.NOME', 'RECC',
      'Nome exibido na barra superior. Editável.'),
    novaConfiguracao_('IDENTIDADE.NOME_LONGO',
      'Relacionamento Estratégico de Clientes e Corretores',
      'Subtítulo da barra superior.'),
    novaConfiguracao_('IDENTIDADE.OPERACAO', 'Porto Seguro',
      'Operação atendida por esta instalação.'),
    novaConfiguracao_('IDENTIDADE.LOGO_URL', '',
      'URL da logo exibida na tela de usuário não cadastrado.'),
    novaConfiguracao_('IDENTIDADE.COR_PRIMARIA', '#0B77CE',
      'Cor do tema Padrão.'),
    novaConfiguracao_('IDENTIDADE.FRASE',
      'Um espaço para cuidar de cada atendimento.',
      'A frase do painel da tela de quem não está cadastrado.'),
    novaConfiguracao_('IDENTIDADE.PLATAFORMA', 'Prisma - RECC',
      'A plataforma, exibida no rodapé do menu lateral.'),
    novaConfiguracao_('IDENTIDADE.FABRICANTE', 'by Pelitero labs',
      'Quem construiu, exibido no rodapé do menu lateral.'),
    novaConfiguracao_('LEGADO.PLANILHA_ID', '',
      'Id da planilha antiga, para a busca também olhar lá. Vazio desliga.'),
    novaConfiguracao_('LEGADO.ABA', '',
      'Nome da aba da planilha antiga. Vazio usa a primeira aba dela.'),
    novaConfiguracao_('LEGADO.ROTULO', 'Base legada',
      'Como a origem legada aparece nos resultados da busca.'),
    novaConfiguracao_('OPERACAO.JANELA_DIAS', '30',
      'Quantos dias a fila de trabalho carrega. Acima disso, use Buscar Caso.'),
    novaConfiguracao_('OPERACAO.LINHAS_DO_PAINEL', '5000',
      'Até quantas linhas do período o Trabalho e a Produtividade leem de uma '
      + 'vez (as linhas são achadas pela coluna da data). Período com mais casos '
      + 'que isso vem com as mais recentes — as telas avisam.'),
    novaConfiguracao_('OPERACAO.BUSCA_RAPIDA', 'SIM',
      'SIM: SUSEP, Id e proposta são achados pelo localizador do Sheets, sem '
      + 'ler a coluna inteira. NAO: volta à leitura da coluna — mais lenta. '
      + 'O diagnóstico confere se o localizador acha as linhas da planilha.'),
    novaConfiguracao_('OPERACAO.TEMA_PADRAO', 'padrao',
      'padrao | rosa | dark | brasil'),
    // Semeado A PARTIR de RECC_TELAS_DO_SISTEMA, e não digitado de novo aqui.
    // Escrever a lista duas vezes é ter dois mapas do mesmo mar: um dia eles
    // divergem, e a tela nova nasce com o nome errado no menu — ou sem nome.
    novaConfiguracao_('MENU.TITULOS', JSON.stringify(
      RECC_TELAS_DO_SISTEMA.reduce(function (mapa, item) {
        mapa[item.tela] = item.titulo;
        return mapa;
      }, {})
    ), 'Nome de cada tela no menu lateral. Editável em '
      + 'Configurações › Identidade.')
  ]);
  contagem.config = config.length;

  // --- primeiro administrador ----------------------------------------------
  inserirVariosRegistros_('USUARIOS', [{
    Nome: emailDoInstalador.split('@')[0],
    Email: emailDoInstalador,
    CargoId: idCargoAdm,
    NivelAcessoId: idAdministrador,
    Ativo: true,
    DataCadastro: new Date(),
    UltimoAcesso: ''
  }]);

  return contagem;
}

function novoNivelDeAcesso_(nome, ordem, escopo, acoes, telas, naProdutividade) {
  return {
    CanalId: '',
    Tipo: 'NIVEL_ACESSO',
    Codigo: '',
    Nome: nome,
    Rotulo: nome,
    PaiId: '',
    Cor: '',
    Ordem: ordem,
    Ativo: true,
    Configuracao: JSON.stringify({
      escopo: escopo,
      telas: telas,
      acoes: acoes,
      // De quem são os números da Produtividade RECC para este nível. Sem
      // declarar, EQUIPE — a tela foi pedida para mostrar a equipe.
      escopoNaProdutividade: naProdutividade || 'EQUIPE',
      campos: {},
      widgets: {}
    })
  };
}

/**
 * Os cartões que o Trabalho mostra quando o sistema nasce.
 *
 * A RET mostra todas as situações; a Mesa Diamante mostra duas. Não é
 * capricho: a Mesa Diamante tem muito menos volume, e sete cartões de números pequenos
 * viram uma parede que ninguém lê. Tudo isso é editável em Configurações —
 * este é o ponto de partida, não a regra.
 */
function cartoesIniciaisDoPainel_(idRet, idCanal) {
  var cartoes = [];

  function novoCartao(canalId, titulo, dimensao, filtro, cor, ordem, tela) {
    return {
      Tela: tela || 'trabalho',
      CanalId: canalId,
      Titulo: titulo,
      TipoWidget: 'cartao',
      CampoDimensao: dimensao,
      CampoMedida: '',
      Agregacao: 'contagem',
      Limite: 0,
      Filtro: filtro,
      Ordem: ordem,
      Largura: 1,
      Cor: cor,
      VisivelPara: '',
      Ativo: true
    };
  }

  // A RET mostra o total e as cinco situações que ainda pedem trabalho. Os
  // desfechos (Retido, Não retido e os outros finais) NÃO ganham cartão: o
  // Trabalho responde "o que eu tenho que trabalhar hoje", e caso fechado não
  // é trabalho. Quem quiser o número acrescenta o cartão em Configurações.
  cartoes.push(novoCartao(idRet, 'Total de casos', 'total', '', 'destaque', 1));
  [['Aguardando transmissão', 'destaque'], ['Pendente', 'atencao'],
   ['1º contato realizado', 'violeta'], ['2º contato realizado', 'violeta'],
   ['Não trabalhado', 'ruim']].forEach(function (par, i) {
    cartoes.push(novoCartao(idRet, par[0], 'situacao', par[0], par[1], i + 2));
  });

  // A Mesa Diamante tem menos volume: quatro cartões bastam, e sete seriam
  // ruído. Os nomes acompanham os três status que ela usa.
  cartoes.push(novoCartao(idCanal, 'Total de casos', 'total', '', 'destaque', 1));
  cartoes.push(novoCartao(idCanal, 'Em andamento', 'situacao', 'Em andamento', 'atencao', 2));
  cartoes.push(novoCartao(idCanal, 'Concluído', 'situacao', 'Concluído', 'bom', 3));
  // "Finalizados na célula" é CALCULADO — conta o que fechou sem passar por
  // outra área —, e por isso vale mais que um cartão preso ao status de mesmo
  // nome: ele continua certo se alguém renomear o status. O status existe
  // para quem atende marcar; o cartão, para a operação medir.
  cartoes.push(novoCartao(idCanal, 'Finalizados na célula', 'naCelula', '', 'bom', 4));

  // ---- os cartões da Produtividade RECC -----------------------------------
  //
  // São OUTRA pergunta, e por isso outros cartões. O Trabalho responde "o que
  // eu tenho que fazer hoje" e por isso só mostra o que ainda dá trabalho. A
  // Produtividade responde "o que a gente entregou", e aí o que interessa é
  // justamente o que já fechou: quantos reteve, quantos não reteve, quantos
  // foram contatados.
  //
  // Contatados sai do CARIMBO, e não do status. Um caso que já passou do "1º
  // contato realizado" e hoje está em "Retido" continua tendo sido contatado —
  // mas não conta mais em status nenhum. A coluna de carimbo não esquece.

  function cartaoDaProdutividade(canalId, titulo, dimensao, filtro, cor, ordem) {
    return novoCartao(canalId, titulo, dimensao, filtro, cor, ordem,
      'produtividade');
  }

  cartoes.push(cartaoDaProdutividade(idRet, 'Casos cadastrados', 'total', '', 'destaque', 1));
  cartoes.push(cartaoDaProdutividade(idRet, 'Retido', 'situacao', 'Retido', 'bom', 2));
  cartoes.push(cartaoDaProdutividade(idRet, 'Não retido', 'situacao', 'Não retido', 'ruim', 3));
  cartoes.push(cartaoDaProdutividade(idRet, 'Já contatados', 'preenchido',
    'Data do 1º contato', 'violeta', 4));
  cartoes.push(cartaoDaProdutividade(idRet, 'Com 2º contato', 'preenchido',
    'Data do 2º contato', 'violeta', 5));
  cartoes.push(cartaoDaProdutividade(idRet, 'Pendentes', 'situacao', 'Pendente', 'atencao', 6));
  cartoes.push(cartaoDaProdutividade(idRet, 'Não trabalhados', 'situacao',
    'Não trabalhado', 'ruim', 7));

  cartoes.push(cartaoDaProdutividade(idCanal, 'Casos cadastrados', 'total', '', 'destaque', 1));
  cartoes.push(cartaoDaProdutividade(idCanal, 'Concluídos', 'situacao', 'Concluído', 'bom', 2));
  cartoes.push(cartaoDaProdutividade(idCanal, 'Concluídos na mesa', 'situacao',
    'Concluído na mesa', 'bom', 3));
  cartoes.push(cartaoDaProdutividade(idCanal, 'Em andamento', 'situacao',
    'Em andamento', 'atencao', 4));

  // ---- os gráficos da Produtividade RECC ------------------------------------
  // Cada um responde a UMA pergunta. Gráfico que não responde pergunta
  // nenhuma é enfeite, e enfeite numa tela de trabalho é ruído.
  function novoGrafico(canalId, titulo, tipo, dimensao, agregacao, medida,
    limite, largura, ordem) {
    return {
      Tela: 'produtividade', CanalId: canalId, Titulo: titulo,
      TipoWidget: tipo, CampoDimensao: dimensao, CampoMedida: medida || '',
      Agregacao: agregacao, Limite: limite || 0, Filtro: '',
      Ordem: ordem, Largura: largura, Cor: '', VisivelPara: '', Ativo: true
    };
  }

  // Barras COM LINHA: a linha é a média móvel da própria barra, na mesma
  // escala. Não são dois eixos — dois eixos fazem a mesma altura significar
  // duas coisas, e é o erro de gráfico mais comum que existe.
  cartoes.push(novoGrafico(idRet, 'Entradas por dia, e a tendência',
    'barrasComLinha', 'data de recepção do protocolo', 'contagem', '', 0, 2, 1));
  // Pizza é parte-do-todo, de relance, com poucas fatias. Para comparar
  // valores próximos ela é péssima — para isso existem as barras abaixo.
  cartoes.push(novoGrafico(idRet, 'Situação dos casos',
    'pizza', 'status', 'contagem', '', 6, 1, 2));
  // Nome comprido pede barra DEITADA: em pé, o rótulo vira uma escadinha
  // ilegível ou é cortado.
  cartoes.push(novoGrafico(idRet, 'Por que pediram o cancelamento',
    'barrasDeitadas', 'motivo do cancelamento', 'contagem', '', 6, 1, 3));
  cartoes.push(novoGrafico(idRet, 'Prêmio retido por produto',
    'barras', 'produto', 'soma', 'valor do prêmio retido', 6, 1, 4));
  cartoes.push(novoGrafico(idRet, 'Casos por canal de entrada',
    'barras', 'canal', 'contagem', '', 6, 1, 5));
  // Por analista: a mesma pergunta do "por área", uma camada abaixo. O
  // recorte por área já existe sem gráfico nenhum — é o seletor de canal no
  // alto da tela, e cada canal tem os gráficos dele. O que faltava era ver a
  // distribuição DENTRO da área, e é isto.
  cartoes.push(novoGrafico(idRet, 'Casos por analista',
    'barrasDeitadas', 'analista', 'contagem', '', 6, 1, 6));
  // OS DOIS DA IMPORTAÇÃO, que a operação pediu: "no dia 05 incluímos 100
  // casos da base de inadimplentes Vida Presente". São duas perguntas, e por
  // isso dois gráficos — QUANDO entraram, e DE QUAL base.
  //
  // Largura 2 no de datas: uma barra por dia ao longo de um mês não cabe em
  // meia tela sem as datas virarem uma escadinha ilegível.
  cartoes.push(novoGrafico(idRet, 'Casos importados por dia',
    'barrasComLinha', 'Data da importação', 'contagem', '', 0, 2, 7));
  cartoes.push(novoGrafico(idRet, 'De qual base os casos vieram',
    'barrasDeitadas', 'Origem da importação', 'contagem', '', 6, 1, 8));

  cartoes.push(novoGrafico(idCanal, 'Entradas por dia, e a tendência',
    'barrasComLinha', 'Data de entrada', 'contagem', '', 0, 2, 1));
  cartoes.push(novoGrafico(idCanal, 'Situação dos casos',
    'pizza', 'Status', 'contagem', '', 6, 1, 2));
  cartoes.push(novoGrafico(idCanal, 'Casos por corretora',
    'barrasDeitadas', 'Corretora', 'contagem', '', 6, 1, 3));
  cartoes.push(novoGrafico(idCanal, 'Casos por canal de entrada',
    'barras', 'Canal', 'contagem', '', 6, 1, 4));
  cartoes.push(novoGrafico(idCanal, 'Casos por analista',
    'barrasDeitadas', 'Analista', 'contagem', '', 6, 1, 5));
  // A Mesa também importa: casos planilhados de corretoras, para ação
  // diferenciada. Mesmos dois gráficos, mesma pergunta.
  cartoes.push(novoGrafico(idCanal, 'Casos importados por dia',
    'barrasComLinha', 'Data da importação', 'contagem', '', 0, 2, 6));
  cartoes.push(novoGrafico(idCanal, 'De qual base os casos vieram',
    'barrasDeitadas', 'Origem da importação', 'contagem', '', 6, 1, 7));

  return cartoes;
}

function novoItemDeCatalogo_(tipo, canalId, nome, ordem, cor, colunaDeCarimbo, ehFinal) {
  var item = {
    CanalId: canalId,
    Tipo: tipo,
    Codigo: '',
    Nome: nome,
    Rotulo: nome,
    PaiId: '',
    Cor: cor || '',
    // Em qual coluna da base gravar data e hora quando o caso CHEGAR a este
    // status. Só status usa; o resto do catálogo ignora.
    ColunaDeCarimbo: colunaDeCarimbo || '',
    Ordem: ordem,
    Ativo: true,
    Configuracao: ''
  };
  // SIM quando o status FECHA o caso — é o que entra em "Concluídos". Vazio é
  // não: o VG nasce sem nenhum, porque o PO ainda vai decidir.
  //
  // A chave só vai quando é SIM. Uma planilha que ainda não rodou a
  // atualização não tem a coluna Final, e campo sem coluna é recusado ao
  // gravar — um cargo ou uma disponibilidade novos estourariam ali por causa
  // de uma coluna que nem é deles.
  if (ehFinal) item.Final = true;
  return item;
}

function novaConfiguracao_(chave, valor, descricao) {
  return {
    Chave: chave,
    Valor: valor,
    Descricao: descricao,
    AtualizadoPor: '',
    Data: new Date()
  };
}

/**
 * Como cada campo NASCE no formulário: em que seção, se é obrigatório, se é
 * uma lista, com que máscara e ocupando quantas colunas da grade.
 *
 * Isto é semente, não regra: tudo aqui é editável em Configurações depois. Só
 * existe para o cadastro já nascer utilizável, em vez de virar uma parede de
 * caixas de texto soltas que alguém teria de organizar à mão.
 *
 * A chave é a ChaveTecnica — o cabeçalho normalizado, sem acento nem espaço.
 */
const RECC_PADRAO_DO_FORMULARIO = {
  /*
   * A SEQUÊNCIA E AS SEÇÕES SÃO AS QUE A OPERAÇÃO PEDIU, campo a campo.
   *
   * `ordem` manda na posição na tela — não a ordem das colunas na planilha.
   * São coisas diferentes de propósito: a coluna nasce onde o histórico a
   * deixou, e o formulário segue o caminho que quem atende percorre ao
   * telefone. Amarrar um ao outro obrigaria a mexer na base para mudar a tela.
   *
   * Campo da base que a operação não listou não é apagado: vai para a seção
   * "Outros" no fim, ligado. Apagar perderia dado já gravado, e desligar
   * calado esconderia o que alguém ainda usa. Tudo isso é editável em
   * Configurações › Cadastrar Caso — aqui é só o ponto de partida.
   */

  // ==========================================================================
  // RET VIDA
  // ==========================================================================

  // --- Caso
  dataderecepcaodoprotocolo: { secao: 'Caso', ordem: 1, rotulo: 'Data',
    valorPadrao: '@HOJE' },
  protocolo: { secao: 'Caso', ordem: 2, rotulo: 'Protocolo', obrigatorio: false },
  analista: { secao: 'Caso', ordem: 3, rotulo: 'Analista', tipoCampo: 'seletor',
    listaDe: 'usuarios', valorPadrao: '@EU', travaPara: ['Analista'] },
  canal: { secao: 'Caso', ordem: 4, rotulo: 'Canal de origem',
    tipoCampo: 'seletor', catalogo: 'CANAL_ORIGEM' },
  nomedequemtransferiu: { secao: 'Caso', ordem: 5,
    rotulo: 'Nome de quem transferiu', obrigatorio: false,
    mostrarSe: { campo: 'canal', valor: 'Central' } },

  // --- Cliente
  nomedocliente: { secao: 'Cliente', ordem: 10, rotulo: 'Nome do cliente',
    obrigatorio: true, largura: 2 },
  cpf: { secao: 'Cliente', ordem: 11, rotulo: 'CPF', tipoCampo: 'documento',
    mascara: '000.000.000-00' },
  telefonesdecontato: { secao: 'Cliente', ordem: 12,
    rotulo: 'Telefone de contato', tipoCampo: 'telefone' },
  email: { secao: 'Cliente', ordem: 13, rotulo: 'E-mail', tipoCampo: 'email' },

  /*
   * --- Seguro
   *
   * PROPOSTA E APÓLICE SE DIGITAM INTEIRAS E SE GRAVAM EM PEDAÇOS.
   *
   * Pedido do PO: "no cadastrar caso da RET já traga por padrão o número da
   * proposta e ele vem separado por 1 hífen ex 7-0000000 ou 58-0000000 podem
   * ser 2 números ou um mas na planilha deve vir em colunas separadas (...)
   * em apólice faremos igual a diferença é que serão 2 hífens ex
   * 12-1391-0000000. Nova proposta segue a mesma regra de proposta".
   *
   * É UM CAMPO SÓ NA TELA e duas ou três colunas na planilha. O analista
   * recebe a proposta escrita do jeito que ela existe no mundo —
   * "58-0000000" — e digita isso. Pedir dois campos faria cada pessoa decidir
   * sozinha onde o número começa, e um dia o código de uma proposta estaria
   * na coluna do número de outra.
   *
   * As colunas separadas não são capricho: é por elas que o relatório junta
   * proposta com apólice, e é por isso que elas recebem SÓ DÍGITO.
   *
   * O campo que hospeda a digitação é o do NÚMERO, e o do código fica
   * desligado no formulário — a coluna continua existindo e recebendo o
   * pedaço dela. Quem quiser os dois campos de volta liga em Cadastrar Caso.
   */
  codigoorigemdaproposta: { secao: 'Seguro', ordem: 20,
    rotulo: 'Código origem da proposta', ativo: false },
  numerodaproposta: { secao: 'Seguro', ordem: 21, rotulo: 'Número da proposta',
    tipoCampo: 'texto', largura: 2,
    descricao: 'Com o hífen, como está na proposta: 7-0000000 ou 58-0000000. '
      + 'O código e o número vão para colunas separadas na planilha.',
    partirEm: {
      colunas: ['Código origem da proposta', 'número da proposta'],
      exemplo: '7-0000000'
    } },
  // Um seletor só para código e nome do produto, no formato "1234 - VIDA
  // INDIVIDUAL". Quem atende escolhe uma coisa; a planilha recebe duas, em
  // colunas separadas, porque o painel agrupa por código e o relatório mostra
  // o nome. Quem separa é o servidor, ao gravar — ver separarCodigoENome_.
  codproduto: { secao: 'Seguro', ordem: 22, rotulo: 'Cód. do produto e produto',
    tipoCampo: 'seletor', catalogo: 'PRODUTO', largura: 2,
    separaEm: { codigo: 'cod produto', nome: 'produto' } },
  produto: { secao: 'Seguro', ordem: 23, ativo: false },
  // Sem o underscore: a chave técnica sai de normalizarParaComparar_, que
  // tira acento, caixa e pontuação. "cod_sucursal" na planilha vira
  // "codsucursal" aqui — escrever com underscore faria o campo cair em
  // "Outros" sem nenhum erro, que foi o que aconteceu na primeira tentativa.
  codsucursal: { secao: 'Seguro', ordem: 24, rotulo: 'Cod_sucursal',
    ativo: false },
  codramo: { secao: 'Seguro', ordem: 25, rotulo: 'Cod_ramo', ativo: false },
  // A apólice tem TRÊS pedaços, e o PO escolheu estas três colunas quando
  // perguntei: cod_sucursal, cod_ramo e Num_apolice.
  numapolice: { secao: 'Seguro', ordem: 26, rotulo: 'Apólice',
    tipoCampo: 'texto', largura: 2,
    descricao: 'Com os dois hífens, como está na apólice: 12-1391-0000000. '
      + 'A sucursal, o ramo e o número vão para colunas separadas.',
    partirEm: {
      colunas: ['cod_sucursal', 'cod_ramo', 'Num_apolice'],
      exemplo: '12-1391-0000000'
    } },
  valordopremio: { secao: 'Seguro', ordem: 27, rotulo: 'Valor do prêmio anual' },
  premiomensal: { secao: 'Seguro', ordem: 28,
    rotulo: 'Valor do prêmio mensal' },
  // Obrigatório no Retido, pedido do PO: "quando o status for preenchido como
  // retido, o valor retido deve ser obrigatório". Nos outros status, continua
  // aparecendo e não é cobrado.
  valordopremioretido: { secao: 'Seguro', ordem: 29,
    rotulo: 'Valor do prêmio retido',
    obrigatorioSe: { campo: 'status', valores: ['Retido'] } },
  formadepagamento: { secao: 'Seguro', ordem: 30, rotulo: 'Forma de pagamento',
    tipoCampo: 'seletor', catalogo: 'FORMA_PAGAMENTO' },
  dadosdopagamento: { secao: 'Seguro', ordem: 31, rotulo: 'Dados de pagamento',
    mostrarSe: { campo: 'formadepagamento', valor: 'ADC - TODAS PARCELAS' } },

  // --- Corretora
  // A SUSEP não tem campo "bloqueada?" para digitar, e isso é decisão: a
  // resposta está na base de SUSEPs bloqueadas, e o selo ao lado do campo já
  // a mostra no instante em que a SUSEP é digitada — verde para liberada,
  // vermelho para bloqueada. Um campo digitado ao lado de um selo automático
  // seria a mesma informação em dois lugares, divergindo no primeiro dia.
  // A SUSEP é TEXTO, e não identificador: ela tem letra — "RET00J", palavra do
  // PO. Com tipo identificador, o formulário aceitaria a letra e a planilha
  // guardaria só os dígitos, em silêncio.
  susep: { secao: 'Corretora', ordem: 40, rotulo: 'SUSEP', tipoCampo: 'texto',
    descricao: 'Letras e números, como a SUSEP é escrita — por exemplo RET00J.' },
  segmento: { secao: 'Corretora', ordem: 41, rotulo: 'Segmento',
    tipoCampo: 'seletor', catalogo: 'SEGMENTO' },

  // --- Situação
  motivodocancelamento: { secao: 'Situação', ordem: 50,
    rotulo: 'Motivo do cancelamento', tipoCampo: 'seletor', catalogo: 'MOTIVO' },
  // Nasce NÃO TRABALHADO, por decisão da operação: quem cadastra registra o
  // caso; quem trabalha ajusta o status depois. Deixar em branco obrigaria a
  // escolher na hora do cadastro, que é justamente quando ainda não se sabe.
  status: { secao: 'Situação', ordem: 51, rotulo: 'Status', tipoCampo: 'seletor',
    catalogo: 'STATUS', obrigatorio: true, valorPadrao: 'Não trabalhado' },
  tentativasdecontato: { secao: 'Situação', ordem: 52,
    rotulo: 'Tentativas de contato', tipoCampo: 'seletor', catalogo: 'TENTATIVA' },
  datadatransmissao: { secao: 'Situação', ordem: 53,
    rotulo: 'Data da transmissão' },
  // A nova proposta segue a MESMA regra da proposta, palavra do PO.
  novocodorigemproposta: { secao: 'Situação', ordem: 54,
    rotulo: 'Cód. origem da nova proposta', ativo: false },
  novonumerodaproposta: { secao: 'Situação', ordem: 55,
    rotulo: 'Nova proposta', tipoCampo: 'texto', largura: 2,
    descricao: 'Mesma regra da proposta, com o hífen: 7-0000000.',
    partirEm: {
      colunas: ['Novo cod origem proposta', 'novo numero da proposta'],
      exemplo: '7-0000000'
    } },

  // --- Outros: da base, fora da lista da operação. Ficam ligados.
  sistema: { secao: 'Outros', ordem: 91 },
  contato: { secao: 'Outros', ordem: 94 },
  descricao: { secao: 'Outros', ordem: 95, largura: 3 },

  // ==========================================================================
  // MESA DIAMANTE
  // ==========================================================================

  // --- Caso
  datadeentrada: { secao: 'Caso', ordem: 1,
    rotulo: 'Data de recepção do caso', valorPadrao: '@HOJE' },
  horario: { secao: 'Caso', ordem: 2, rotulo: 'Horário de recepção' },
  titulodoemail: { secao: 'Caso', ordem: 4, rotulo: 'Título do e-mail',
    largura: 2 },
  assunto: { secao: 'Caso', ordem: 5, tipoCampo: 'seletor',
    catalogo: 'ASSUNTO', largura: 2 },

  // --- Situação
  aberturaindevida: { secao: 'Situação', ordem: 13,
    rotulo: 'Abertura indevida?' },

  // --- Cliente
  nomedosegurado: { secao: 'Cliente', ordem: 20, rotulo: 'Nome',
    obrigatorio: true, largura: 2 },
  // CPF OU CNPJ, a pedido do PO: a máscara se ajusta pelo tamanho, e a
  // planilha recebe só os números. A coluna continua "Documento (CPF)" —
  // nome de coluna é contrato com o Power BI.
  documentocpf: { secao: 'Cliente', ordem: 21, rotulo: 'CPF ou CNPJ',
    tipoCampo: 'documento', mascara: '000.000.000-00|00.000.000/0000-00' },

  // --- Corretora
  corretora: { secao: 'Corretora', ordem: 31, rotulo: 'Nome da corretora' },
  ramo: { secao: 'Corretora', ordem: 32, tipoCampo: 'seletor', catalogo: 'RAMO' },

  // --- Encaminhamento
  arearesponsavel: { secao: 'Encaminhamento', ordem: 40, tipoCampo: 'seletor',
    catalogo: 'AREA' },
  dataresposta: { secao: 'Encaminhamento', ordem: 41,
    rotulo: 'Data da resposta' },
  horaresposta: { secao: 'Encaminhamento', ordem: 42,
    rotulo: 'Horário da resposta' },
  datadafinalizacao: { secao: 'Encaminhamento', ordem: 43,
    rotulo: 'Data da finalização' },
  horariodafinalizacao: { secao: 'Encaminhamento', ordem: 44,
    rotulo: 'Horário da finalização' }
};

/*
 * Os campos que as DUAS bases têm com o mesmo nome técnico, e que precisam de
 * seção e ordem diferentes em cada uma.
 *
 * `analista`, `status`, `canal`, `susep` e `tipo` existem nos dois canais. O
 * mapa acima guarda um valor por chave, então o que difere mora aqui, por
 * aba. Sem isto, a Mesa Diamante herdaria as seções da RET — e o Status
 * apareceria numa seção "Situação" que na Mesa vem antes do Cliente.
 */
const RECC_PADRAO_POR_ABA = {
  /*
   * O FORMULÁRIO DO VG, na ordem exata em que o PO ditou as colunas.
   *
   * A ordem não foi reagrupada por tipo nem "organizada": é a ordem em que a
   * operação lê e digita, e mexer nela para ficar bonito só atrapalha quem
   * usa. As seções separam o que se lê de uma vez — o caso, o cliente, a
   * vigência, o financeiro.
   *
   * `mesesdevigencia` NÃO está aqui porque é calculada: o Esquema a marca
   * `preenchidoPeloSistema`, e isso já a deixa fora do formulário e dentro da
   * base. Quem a preenche é `preencherColunasCalculadas_`.
   */
  BASE_VG: {
    datadoprotocolodasolicitacao: { secao: 'Caso', ordem: 1,
      rotulo: 'Data do protocolo da solicitação', obrigatorio: true,
      valorPadrao: '@HOJE' },
    analista: { secao: 'Caso', ordem: 2, tipoCampo: 'seletor',
      listaDe: 'usuarios', valorPadrao: '@EU', travaPara: ['Analista'] },
    tkassunto: { secao: 'Caso', ordem: 3, rotulo: 'TK/Assunto' },
    entrada: { secao: 'Caso', ordem: 4, rotulo: 'Entrada' },
    lead: { secao: 'Caso', ordem: 5, tipoCampo: 'seletor', catalogo: 'LEAD' },

    cnpj: { secao: 'Cliente', ordem: 10, rotulo: 'CNPJ' },
    subestipulante: { secao: 'Cliente', ordem: 11 },
    susep: { secao: 'Cliente', ordem: 12, rotulo: 'SUSEP', tipoCampo: 'texto' },
    quantidadedevidas: { secao: 'Cliente', ordem: 13 },

    // A ÚNICA data do sistema que aceita o futuro, e com razão: uma apólice
    // que começa a valer mês que vem é rotina em Vida em Grupo. Sem isto o
    // cadastro recusava o caso com "o caso descreve algo que já aconteceu",
    // que aqui simplesmente não é verdade.
    iniciodavigencia: { secao: 'Vigência', ordem: 20,
      rotulo: 'Início da vigência', aceitaFuturo: true },
    movsintmoveseg: { secao: 'Vigência', ordem: 21, rotulo: 'MOVSINT/MOVESEG',
      tipoCampo: 'seletor', catalogo: 'MOVIMENTACAO' },
    periodicidade: { secao: 'Vigência', ordem: 22,
      rotulo: 'Mensal/anual', tipoCampo: 'seletor', catalogo: 'PERIODICIDADE' },

    status: { secao: 'Situação', ordem: 30, tipoCampo: 'seletor',
      catalogo: 'STATUS', obrigatorio: true, valorPadrao: 'Aguardando' },
    motivodaliberacaoourecusa: { secao: 'Situação', ordem: 31,
      rotulo: 'Motivo da liberação ou recusa' },

    premiomensal: { secao: 'Financeiro', ordem: 40, rotulo: 'Prêmio mensal' },
    premioanual: { secao: 'Financeiro', ordem: 41, rotulo: 'Prêmio anual' },
    // Número, e não porcentagem: o PO escolheu gravar 25,5 e não 0,255. Quem
    // preenche é o analista — não se calcula a partir dos prêmios.
    margemdecontribuicao: { secao: 'Financeiro', ordem: 42,
      rotulo: 'Margem de contribuição (%)' },
    quantidadedeparcelasvencidas: { secao: 'Financeiro', ordem: 43 },

    meseano: { secao: 'Outros', ordem: 50, rotulo: 'Mês e ano' },
    obs: { secao: 'Outros', ordem: 51, rotulo: 'Obs' }
  },

  BASE_MESA: {
    analista: { secao: 'Caso', ordem: 3, tipoCampo: 'seletor',
      listaDe: 'usuarios', valorPadrao: '@EU', travaPara: ['Analista'] },
    status: { secao: 'Situação', ordem: 10, tipoCampo: 'seletor',
      catalogo: 'STATUS', obrigatorio: true, valorPadrao: 'Em andamento' },
    canal: { secao: 'Situação', ordem: 11, rotulo: 'Canal de origem',
      tipoCampo: 'seletor', catalogo: 'CANAL' },
    tipo: { secao: 'Situação', ordem: 12, tipoCampo: 'seletor',
      catalogo: 'TIPO' },
    susep: { secao: 'Corretora', ordem: 30, rotulo: 'SUSEP', tipoCampo: 'texto' }
  }
};

/**
 * Um campo de formulário para cada coluna da base.
 *
 * As colunas de controle (_Visivel e companhia) ficam de fora: elas são do
 * sistema, não do formulário. A coluna Id entra desativada — precisa estar no
 * mapa, mas ninguém digita um Id.
 *
 * Também entram desativadas as colunas marcadas `preenchidoPeloSistema` no
 * Esquema: os carimbos de status e as duas da importação. Elas PRECISAM estar
 * em CAMPOS — é lá que mora o tipo da coluna, e sem isso a data do carimbo
 * voltaria a ser lida como texto — mas não são campo de tela. Quem quiser
 * ligar uma delas no formulário liga em Configurações; ninguém precisa mexer
 * em código para isso.
 */
function camposDoFormularioDaBase_(nomeDaAba, canalId) {
  var esquema = esquemaDaAba_(nomeDaAba);
  var campos = [];
  var daAba = RECC_PADRAO_POR_ABA[nomeDaAba] || {};
  var semLugarNaLista = 900;

  esquema.colunas.forEach(function (coluna) {
    if (coluna.cabecalho.charAt(0) === '_') return;

    var chave = normalizarParaComparar_(coluna.cabecalho);
    var ehId = (chave === 'id');
    var quemPreencheEhOSistema = (coluna.preenchidoPeloSistema === true);

    // O que vale para ESTA aba vence o que vale para todas: `status` e
    // `canal` existem nos dois canais, em seções diferentes.
    var padrao = daAba[chave] || RECC_PADRAO_DO_FORMULARIO[chave] || {};

    var configuracao = {};
    if (padrao.catalogo) configuracao.catalogo = padrao.catalogo;
    if (padrao.listaDe) configuracao.listaDe = padrao.listaDe;
    if (padrao.largura) configuracao.largura = padrao.largura;
    if (padrao.mostrarSe) configuracao.mostrarSe = padrao.mostrarSe;
    if (padrao.obrigatorioSe) configuracao.obrigatorioSe = padrao.obrigatorioSe;
    if (padrao.travaPara) configuracao.travaPara = padrao.travaPara;
    if (padrao.separaEm) configuracao.separaEm = padrao.separaEm;
    if (padrao.partirEm) configuracao.partirEm = padrao.partirEm;
    if (padrao.aceitaFuturo) configuracao.aceitaFuturo = true;

    campos.push({
      CanalId: canalId,
      Aba: nomeDaAba,
      ChaveTecnica: chave,
      Cabecalho: coluna.cabecalho,
      // O rótulo é o que a pessoa LÊ; o cabeçalho é o que está gravado. Poder
      // trocar um sem mexer no outro é o que permite escrever "Valor do
      // prêmio anual" na tela sem renomear uma coluna com dado dentro.
      Rotulo: padrao.rotulo || coluna.cabecalho,
      // A dica embaixo do campo. Vinha sempre vazia, e isso deixava de fora o
      // único lugar em que cabe explicar um formato — "7-0000000" — na hora em
      // que a pessoa está digitando. Continua editável em Cadastrar Caso.
      Descricao: padrao.descricao || '',
      TipoCampo: padrao.tipoCampo || RECC_DO_DADO_PARA_O_CAMPO[coluna.tipo] || 'texto',
      Secao: padrao.secao || (quemPreencheEhOSistema ? 'Preenchido pelo sistema' : 'Outros'),
      Mascara: padrao.mascara || '',
      Obrigatorio: padrao.obrigatorio === true,
      Protegido: coluna.protegido === true,
      Ativo: !ehId && !quemPreencheEhOSistema && padrao.ativo !== false,
      // A ordem vem da LISTA da operação, não da posição da coluna na
      // planilha. Coluna sem lugar declarado cai no fim, junto das outras.
      Ordem: padrao.ordem || (semLugarNaLista++),
      VisivelPara: '',
      ValorPadrao: padrao.valorPadrao || '',
      Configuracao: Object.keys(configuracao).length ? JSON.stringify(configuracao) : ''
    });
  });

  return campos;
}

// ============================================================================
// CONFERÊNCIA — para rodar no editor depois de publicar
// ============================================================================

/**
 * Confere o que foi copiado, contra o contrato. Só LÊ.
 *
 * É a conferência de DOIS SEGUNDOS, para rodar logo depois de copiar os
 * arquivos. Duas metades, e as duas importam:
 *
 *   as ABAS      contra o contrato do Esquema;
 *   os ARQUIVOS  de tela que o Index manda incluir.
 *
 * A segunda metade nasceu de um caso real: o `Comuns.html` ficou para trás
 * na cópia, e o sistema só disse "nenhum arquivo html com o nome Formulario
 * foi encontrado", com um número de linha. Nenhum teste rodado fora do Apps
 * Script pega isso — os testes leem a PASTA do repositório, onde o arquivo
 * está; quem não tem o arquivo é o PROJETO.
 *
 * Para a conferência completa — sequências, Ids, canais, campos, permissões —
 * existe `diagnosticoRECC()`. As duas leem o mesmo `conferirEstrutura_`: não
 * há duas versões da regra, há uma curta e uma completa.
 */
/**
 * ----------------------------------------------------------------------------
 * ATUALIZAR UMA INSTALAÇÃO QUE JÁ TEM DADO
 * ----------------------------------------------------------------------------
 * Rode `atualizarPGO()` no editor do Apps Script, sobre a planilha que já está
 * em uso. Ela NÃO APAGA NADA, e é segura de rodar quantas vezes quiser: cada
 * passo confere antes de agir.
 *
 * POR QUE ELA EXISTE. Pedido do PO, nestas palavras: "já cadastrei usuários no
 * sistema e gostaria que interpretasse para que não precise excluir as abas ou
 * criar do zero". O `instalarRECC()` recusa rodar sobre planilha com dado, de
 * propósito — então sem esta função a única saída seria recomeçar, e quem já
 * cadastrou usuários e casos perderia os dois.
 *
 * É A PORTA ÚNICA. Ela chama as migrações antigas e acrescenta as desta
 * rodada, e devolve um laudo só. Quem atualiza não precisa saber quais
 * migrações existem nem em que ordem — é sempre `atualizarPGO()`.
 *
 * O QUE ELA NÃO FAZ, de propósito: não cria coluna que falta nas bases de
 * caso, não mexe nos cartões, nos gráficos e nas listas que você ajustou, e
 * não apaga nada que saiu do contrato. A única coluna que ela tira é a que
 * está VAZIA e o PO mandou tirar: o carimbo da exclusão das bases de caso. O laudo diz o que sobrou para você
 * decidir, e `diagnosticoRECC()` mostra o resto.
 * ----------------------------------------------------------------------------
 */
function atualizarPGO() {
  exigirPortaDoEditor_('atualizarPGO');
  var feito = [];
  var pulados = [];
  var paraVoce = [];
  // O fuso do PROJETO não se acerta por código: só dizer (Etapa 60).
  var fusoDoProjeto = fusoDoProjeto_();
  if (fusoDoProjeto && fusoDoProjeto !== RECC_FUSO_HORARIO) {
    paraVoce.push('O projeto do Apps Script está no fuso "' + fusoDoProjeto + '", e não em "'
      + RECC_FUSO_HORARIO + '": toda data digitada recua um dia. '
      + RECC_COMO_ACERTAR_O_FUSO_DO_PROJETO);
  }
  // Algumas migrações escrevem direto na aba (uma coluna inteira, um
  // cabeçalho). O cache da configuração (Etapa 42) é esquecido no começo e no
  // fim, para nada do que mudou aqui ficar 5 minutos escondido.
  esquecerCacheDaConfiguracao_();
  // A fila da auditoria vai para a aba antes de qualquer migração (Etapa 61).
  var daFila = descarregarAFilaDaAuditoria_(10000);
  if (daFila) feito.push(daFila + ' registro(s) da fila da auditoria gravados na aba AUDITORIA');
  // A aba dos erros (Etapa 64), e a fila que esperava por ela.
  if (!planilhaAtiva_().getSheetByName('ERROS')) {
    criarAbaDoContrato_(planilhaAtiva_(), esquemaDaAba_('ERROS'));
    esquecerEstruturaLida_();
    feito.push('aba ERROS criada — os erros do sistema passam a ficar registrados');
  } else {
    pulados.push('aba ERROS já existe');
  }
  var errosDaFila = descarregarAFilaDosErros_(10000);
  if (errosDaFila) feito.push(errosDaFila + ' erro(s) da fila gravados na aba ERROS');

  // --- 1. as migrações antigas, que são seguras de repetir -----------------
  var deCanais = migrarParaCanais_();
  feito = feito.concat(deCanais.feito);
  pulados = pulados.concat(deCanais.pulados);

  // --- 2. as colunas novas da aba CANAIS -----------------------------------
  //
  // São desta rodada: o gráfico de valor por situação precisa saber qual é a
  // coluna de dinheiro do canal e quais situações ganham barra própria.
  [['CANAIS', 'ColunaDoValor', 'texto'],
   ['CANAIS', 'SituacoesDestacadas', 'textoLongo'],
   ['CANAIS', 'ConfereSusepBloqueada', 'simOuNao'],
   // O SLA por canal — pedido do PO para a Mesa Diamante.
   ['CANAIS', 'SlaHorasUteis', 'numero'],
   ['CANAIS', 'InicioDoExpediente', 'texto'],
   ['CANAIS', 'FimDoExpediente', 'texto'],
   ['CANAIS', 'ColunaDaPrimeiraResposta', 'texto'],
   ['CANAIS', 'ColunaDaHoraDaPrimeiraResposta', 'texto'],
   // As sub-abas e os filtros do Trabalho (Etapa 84).
   ['CANAIS', 'SubAbasDoTrabalho', 'textoLongo'],
   ['CANAIS', 'FiltrosDoTrabalho', 'texto'],
   // O aviso de retenção no Google Chat (Etapa 95).
   ['CANAIS', 'AvisoDeRetencaoNoChat', 'simOuNao'],
   ['CANAIS', 'MetaDeRetencaoDoMes', 'numero'],
   ['CANAIS', 'MetaDeRetencoesPorDia', 'numero']].forEach(function (trio) {
    var aba = planilhaAtiva_().getSheetByName(trio[0]);
    if (!aba) { pulados.push('aba ' + trio[0] + ' não existe'); return; }
    if (posicaoDaColuna_(estruturaDaAba_(trio[0]), trio[1]) >= 0) {
      pulados.push(trio[0] + '.' + trio[1] + ' já existe');
      return;
    }
    adicionarColuna_(trio[0], trio[1], trio[2]);
    feito.push(trio[0] + '.' + trio[1] + ' criada');
  });

  esquecerEstruturaLida_();

  // --- 3. o que o PO pediu para a RET e para a Mesa -------------------------
  //
  // A coluna Final do catálogo vem PRIMEIRO: as etapas abaixo criam status
  // finais, e gravar um campo sem coluna é recusado.
  feito = feito.concat(criarColunasDoContrato_('CATALOGO', pulados));
  feito = feito.concat(ligarOValorPorSituacaoDaRet_(pulados));
  feito = feito.concat(tirarAConferenciaDeBloqueioDaMesa_(pulados));
  feito = feito.concat(criarOStatusSemSucesso_(pulados));
  feito = feito.concat(aplicarOsStatusDoPO_(pulados, paraVoce));
  feito = feito.concat(ligarAPropostaEAApoliceEmPedacos_(pulados));
  feito = feito.concat(ajustarAsColunasDaFila_(pulados, paraVoce));
  feito = feito.concat(aceitarCnpjNaMesa_(pulados, paraVoce));
  feito = feito.concat(ligarOSlaDaMesa_(pulados));

  // --- 4. as colunas novas dos dois cadastros ------------------------------
  //
  // O PO corrigiu o que cada um dos dois cadastros pede. As colunas que ele
  // acrescentou nascem aqui, com o dado que já existe intacto. Elas nascem NO
  // FIM da aba, e não na posição em que o contrato as declara: o sistema
  // inteiro acha coluna pelo NOME do cabeçalho, nunca pela posição, e inserir
  // no meio empurraria sete mil linhas de lado sem nenhum ganho.
  feito = feito.concat(criarColunasDoContrato_('CORRETORAS', pulados));
  feito = feito.concat(criarColunasDoContrato_('SUSEP_BLOQUEADAS', pulados));

  // --- 5. a equipe passa a ser o CANAL -------------------------------------
  feito = feito.concat(ligarOCanalDeQuemJaEstaCadastrado_(pulados, paraVoce));

  // --- 5b. a disponibilidade do analista -----------------------------------
  feito = feito.concat(criarColunasDoContrato_('USUARIOS', pulados));
  feito = feito.concat(criarAListaDeDisponibilidade_(pulados));
  feito = feito.concat(avisarQuemPodeFicarSemLote_(canaisSemAnalista_(), paraVoce));

  // --- 6. a aba PRODUTOS sai da planilha -----------------------------------
  feito = feito.concat(apagarAAbaDeProdutos_(pulados, paraVoce));

  // --- 6b. o lixo que uma versão desta migração deixou em CAMPOS -----------
  feito = feito.concat(limparCamposSemCanal_(pulados));

  // --- 6b2. os sinalizadores e o carimbo do encaminhamento ------------------
  feito = feito.concat(criarOsSinalizadores_(pulados));
  feito = feito.concat(criarColunasDoContrato_('SINALIZADORES', pulados));
  feito = feito.concat(criarOCarimboDoEncaminhamento_(pulados));

  // --- 6b3. o prazo da Mesa conta do status Em andamento ----------------------
  feito = feito.concat(criarUmaColunaDoSistema_('BASE_MESA', RECC_COLUNA_DATA_EM_ANDAMENTO,
    'o sistema carimba quando o caso entra em Em andamento', pulados));
  feito = feito.concat(ligarOPrazoDaMesaAoEmAndamento_(pulados, paraVoce));

  // --- 6b4. o prazo da RET só para no Retido com o Status proposta pronto -----
  feito = feito.concat(criarUmaColunaDoSistema_('BASE_RET', RECC_COLUNA_DATA_DO_STATUS_PROPOSTA,
    'o sistema carimba quando o Status proposta encerra o prazo', pulados));
  feito = feito.concat(ligarAParadaDoRetido_(pulados, paraVoce));

  // --- 6b5. o prazo da RET conta da primeira mudança de status --------------
  feito = feito.concat(criarUmaColunaDoSistema_('BASE_RET',
    RECC_COLUNA_DATA_DA_PRIMEIRA_MUDANCA_DE_STATUS,
    'o sistema carimba quando o caso sai de "Não trabalhado"', pulados));
  feito = feito.concat(ligarOPrazoDaRetAPrimeiraMudanca_(pulados, paraVoce));

  // --- 6b5b. a mudança de status agendada: duas colunas em toda base (Etapa 78) --
  lerRegistros_('CANAIS').forEach(function (linhaDoCanal) {
    var abaDoCanal = String(linhaDoCanal.Aba || '').trim();
    // A Mesa não tem mais o agendamento (Etapa 103, decisão do PO).
    if (!abaDoCanal || abaDoCanal === 'BASE_MESA') return;
    feito = feito.concat(criarUmaColunaDoSistema_(abaDoCanal, RECC_COLUNA_MUDAR_STATUS_EM,
      'o dia em que o caso muda de status sozinho', pulados, RECC_TIPO_DE_DADO.DATA));
    feito = feito.concat(criarUmaColunaDoSistema_(abaDoCanal, RECC_COLUNA_MUDAR_STATUS_PARA,
      'para qual status o caso muda', pulados, RECC_TIPO_DE_DADO.TEXTO));
  });

  // --- 6b6. a coluna "prêmio mensal retido" da RET vira "prêmio mensal" -------
  feito = feito.concat(renomearOPremioMensalDaRet_(pulados, paraVoce));

  // --- 6b7. o status da Agenda da Mesa vira lista de Ajustes Gerais (Etapa 80) --
  feito = feito.concat(criarAListaDoStatusDaReuniao_(pulados));

  // --- 6b7. o valor retido é obrigatório no Retido ---------------------------
  feito = feito.concat(ligarOValorRetidoNoRetido_(pulados, paraVoce));

  // --- 6b8. os atendimentos do chat entram pela Importação --------------------
  feito = feito.concat(criarAAbaDoChat_(pulados, paraVoce));

  // --- 6c. o carimbo da exclusão sai das bases de caso, se estiver vazio ---
  feito = feito.concat(tirarOCarimboDasBasesDeCaso_(pulados, paraVoce));

  // --- 7. o que SOBROU, e que é decisão sua --------------------------------
  //
  // Nada aqui é apagado pelo sistema. São coisas que saíram do contrato nesta
  // rodada e continuam na planilha, inofensivas: o PGO simplesmente não olha
  // mais para elas. Apagar coluna com dado dentro nunca é decisão de uma
  // migração.
  // As colunas que saíram do contrato nesta rodada, aba por aba. A lista é
  // declarada e não adivinhada: "tudo que está na planilha e não está no
  // contrato" apontaria também para coluna que a pessoa criou por conta dela,
  // e mandar apagar o trabalho de alguém não é recado de migração.
  [['BASE_RET', RECC_COLUNAS_QUE_SAIRAM_DA_RET,
    'Não estavam em uso, a seu pedido (Etapa 49); o campo saiu do formulário.'],
   ['CANAIS', ['MetaMensalPorPessoa'],
    'Só a Minha Performance a lia, e a tela saiu do sistema (Etapa 52).'],
   ['USUARIOS', ['Matricula', 'Canal que atende'],
    'A equipe agora é o CANAL: quem atende o mesmo canal aparece junto, e o '
    + 'canal já está na coluna CanalId.'],
   ['CORRETORAS', ['Nome', 'Canal'],
    'O cadastro agora é SUSEP, Corretora, Sucursal, Segmento e Consultor — '
    + '"Nome" duplicava "Corretora", e o canal não é da corretora.'],
   ['SUSEP_BLOQUEADAS', ['Motivo', 'CpfReincidente'],
    'O bloqueio agora pede SUSEP, Corretora, Sucursal e Coordenador '
    + 'comercial.']
  ].forEach(function (trio) {
    if (!planilhaAtiva_().getSheetByName(trio[0])) return;
    var estrutura = estruturaDaAba_(trio[0]);
    trio[1].forEach(function (cabecalho) {
      if (posicaoDaColuna_(estrutura, cabecalho) < 0) return;
      paraVoce.push(trio[0] + '."' + cabecalho + '" saiu do contrato e continua '
        + 'na planilha, com o que estava nela. ' + trio[2]
        + ' Apague a coluna na planilha quando quiser.');
    });
  });

  [['FERIADOS', 'A meta voltou a contar dias corridos, a seu pedido.'],
   ['AUSENCIAS', 'O calendário saiu do sistema pelas regras de negócio, a seu '
     + 'pedido: nada mais é descontado por ausência.']
  ].forEach(function (par) {
    if (!planilhaAtiva_().getSheetByName(par[0])) return;
    paraVoce.push('A aba ' + par[0] + ' saiu do sistema e continua aí, intacta. '
      + par[1] + ' Apague a aba quando quiser.');
  });

  // --- Etapa 44: os 4 cards do Trabalho da RET, na ordem do PO -------------
  feito = feito.concat(montarOsCardsDaRet_(pulados, paraVoce));

  // --- Etapa 84: as sub-abas do Trabalho (RET e Mesa) e os filtros da RET ---
  feito = feito.concat(montarAsSubAbasDoTrabalho_(pulados, paraVoce));

  // --- Etapa 93: o Tipo de emissão como 7º filtro do Trabalho da RET --------
  feito = feito.concat(acrescentarOTipoDeEmissaoNosFiltrosDaRet_(pulados, paraVoce));

  // --- Etapa 49: grupo, agente da central e relacionamento saem do formulário
  feito = feito.concat(tirarDoFormularioOQueSaiuDaRet_(pulados));

  // --- Etapa 52: a Minha Performance saiu do sistema — e dos níveis de acesso
  feito = feito.concat(tirarAMinhaPerformanceDosNiveis_(pulados));

  // --- Etapa 68: a tela inicial saiu do sistema — e dos níveis de acesso ----
  feito = feito.concat(tirarATelaInicialDosNiveis_(pulados));

  // --- Etapa 94: a descrição de cada canal, embaixo do nome ----------------
  feito = feito.concat(trocarAsDescricoesDosCanais_(pulados, paraVoce));

  // --- Etapa 95: o aviso de retenção no Chat — a meta do dia da RET --------
  feito = feito.concat(prepararOAvisoNoChatDaRet_(pulados));

  // --- Etapa 103: os nomes novos das colunas na planilha, e o rodapé --------
  // Por ÚLTIMO: as migrações acima ainda escrevem cabeçalhos pelo nome de dentro.
  var dosNomes = migrarNomesDasColunas_();
  feito = feito.concat(dosNomes.feito);
  pulados = pulados.concat(dosNomes.pulados);

  esquecerCacheDaConfiguracao_();
  var recado = laudoDaAtualizacao_('ATUALIZAÇÃO DO PRISMA', feito, pulados, paraVoce);
  Logger.log(recado);
  return recado;
}

/**
 * A PORTA DO EDITOR — quem pode rodar as funções feitas para o editor.
 *
 * `atualizarPGO()`, `migrarParaCanais()`, `normalizarBase()`,
 * `diagnosticoRECC()` e `verificarEstruturaRECC()` são feitas para o editor do
 * Apps Script. Só que toda função sem "_" no fim também pode ser chamada pelo
 * navegador, por qualquer pessoa com o sistema aberto: o `google.script.run`
 * não sabe quais funções a tela usa. Achado 68.
 *
 * O aplicativo roda "como você" (o dono). Por isso a conta que EXECUTA é
 * sempre a do dono, e a que CHAMA é a de quem está do outro lado:
 *
 *   no editor          quem chama = quem executa      → passa
 *   pelo navegador     quem chama ≠ quem executa      → só administrador
 *
 * Administrador cadastrado (permissão de estrutura) passa pelas duas, que é
 * o que ele já podia fazer pela tela. Não pede permissão nova ao instalar:
 * ler o e-mail de quem executa usa a mesma que o sistema já tem.
 */
/**
 * Só o ACIONADOR (ou o editor) chama (Etapa 105). O app é publicado "Executar
 * como: você" e só para a organização: quem chama pela tela chega com o
 * próprio e-mail, diferente do dono — e é recusado. O acionador roda como quem
 * o criou, e o editor também: os dois passam. Sem e-mail nenhum (acionador em
 * conta de fora da organização), também passa — pela tela, o e-mail sempre vem.
 */
function exigirQueSejaOAcionador_(nomeDaFuncao, comoFazerPelaTela) {
  var quemChama = emailParaComparar_(Session.getActiveUser().getEmail());
  var quemExecuta = emailParaComparar_(Session.getEffectiveUser().getEmail());
  if (!quemChama || quemChama === quemExecuta) return true;
  throw new Error(nomeDaFuncao + '() é do acionador de tempo, e não se chama pela tela.'
    + (comoFazerPelaTela ? ' ' + comoFazerPelaTela : ''));
}

function exigirPortaDoEditor_(nomeDaFuncao) {
  var quemChama = emailParaComparar_(Session.getActiveUser().getEmail());
  var quemExecuta = emailParaComparar_(Session.getEffectiveUser().getEmail());
  if (quemChama && quemChama === quemExecuta) return true;

  var quem = usuarioAtual_();
  if (quem.cadastrado && podeFazer_(quem.permissoes, RECC_ACOES.ESTRUTURA)) return true;
  throw new Error(nomeDaFuncao + '() é para o editor do Apps Script: rode por '
    + 'lá, ou peça a um administrador.');
}

/**
 * Tira `_ExcluidoEm` e `_ExcluidoPor` das bases de caso — só se estiverem
 * VAZIAS.
 *
 * Desde que o caso é excluído de vez, ninguém mais oculta caso e as duas
 * colunas não recebem nada. Pedido do PO: tirá-las das bases de caso e
 * mantê-las nos cadastros.
 *
 * Coluna com valor FICA, e vira decisão do PO: é caso que foi ocultado antes
 * da exclusão definitiva, e apagar o carimbo dele é decisão de gente, não de
 * migração. Vale para toda aba de canal — as três de fábrica e as que o PO
 * criou pela tela.
 */
function tirarOCarimboDasBasesDeCaso_(pulados, paraVoce) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('CANAIS')) {
    pulados.push('aba CANAIS não existe');
    return feito;
  }
  var abas = [];
  lerRegistros_('CANAIS').forEach(function (canal) {
    var aba = String(canal.Aba || '').trim();
    if (aba && abas.indexOf(aba) < 0 && planilhaAtiva_().getSheetByName(aba)) abas.push(aba);
  });

  abas.forEach(function (aba) {
    RECC_CARIMBO_DE_EXCLUSAO.forEach(function (cabecalho) {
      esquecerEstruturaLida_(aba);
      if (posicaoDaColuna_(estruturaDaAba_(aba, true), cabecalho) < 0) {
        pulados.push(aba + '.' + cabecalho + ' já não existe');
        return;
      }
      var preenchidas = lerColunaInteira_(aba, cabecalho).filter(function (valor) {
        return String(valor === null || valor === undefined ? '' : valor).trim() !== '';
      }).length;
      if (preenchidas) {
        paraVoce.push(aba + '."' + cabecalho + '" tem ' + preenchidas + ' linha(s) '
          + 'preenchida(s) — casos ocultados antes da exclusão definitiva — e por '
          + 'isso ficou. Apague a coluna na planilha quando decidir.');
        return;
      }
      removerColuna_(aba, cabecalho);
      feito.push(aba + '.' + cabecalho + ' removida (estava vazia)');
    });
  });
  return feito;
}

/**
 * Cria, numa aba que já existe, as colunas que o contrato declara e ela não
 * tem — e devolve o que foi feito.
 *
 * Serve às duas abas de cadastro que o PO corrigiu nesta rodada. Não apaga
 * coluna nenhuma, não reordena nada e não escreve em linha de dado: só
 * acrescenta o cabeçalho que falta, com o formato do tipo declarado, para a
 * linha que já está lá continuar valendo e passar a aceitar o campo novo.
 *
 * Rodar duas vezes não estraga nada: na segunda, todas já existem.
 */
function criarColunasDoContrato_(nomeDaAba, pulados) {
  var feito = [];
  var esquema = RECC_ESQUEMA[nomeDaAba];
  if (!esquema) {
    pulados.push(nomeDaAba + ' não está no contrato');
    return feito;
  }
  if (!planilhaAtiva_().getSheetByName(nomeDaAba)) {
    pulados.push('aba ' + nomeDaAba + ' não existe');
    return feito;
  }

  esquecerEstruturaLida_(nomeDaAba);
  esquema.colunas.forEach(function (coluna) {
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    if (posicaoDaColuna_(estrutura, coluna.cabecalho) >= 0) {
      pulados.push(nomeDaAba + '.' + coluna.cabecalho + ' já existe');
      return;
    }
    adicionarColuna_(nomeDaAba, coluna.cabecalho, coluna.tipo);
    feito.push(nomeDaAba + '.' + coluna.cabecalho + ' criada');
    esquecerEstruturaLida_(nomeDaAba);
  });

  esquecerEstruturaLida_(nomeDaAba);
  return feito;
}

/**
 * Preenche o CanalId de quem já está cadastrado, lendo o canal que a pessoa
 * tinha digitado na coluna antiga "Canal que atende".
 *
 * POR QUE PRECISA EXISTIR. A equipe passou a ser o CANAL nesta rodada: quem
 * atende o mesmo canal aparece junto na Produtividade e na Performance. Quem
 * foi cadastrado antes pode ter o canal escrito só na coluna de texto, com o
 * CanalId em branco — e então o sistema novo não enxerga equipe nenhuma para
 * essa pessoa. Não é dado inventado: é o canal que o PO já digitou, lido de
 * onde ele digitou e ligado ao canal que tem esse nome.
 *
 * NÃO SOBRESCREVE. Quem já tem CanalId tem porque alguém escolheu — e a
 * coluna de texto, mais velha, não ganha de uma escolha mais nova.
 *
 * Nome que não casa com nenhum canal fica para o PO decidir: pode ser um
 * canal que ainda vai nascer, e chutar o mais parecido colocaria a pessoa na
 * equipe errada sem ninguém ver.
 */
function ligarOCanalDeQuemJaEstaCadastrado_(pulados, paraVoce) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('USUARIOS')) {
    pulados.push('aba USUARIOS não existe');
    return feito;
  }

  var estrutura = estruturaDaAba_('USUARIOS');
  if (posicaoDaColuna_(estrutura, 'Canal que atende') < 0) {
    pulados.push('USUARIOS não tem a coluna antiga "Canal que atende"');
    return feito;
  }

  var canaisPorNome = {};
  lerRegistros_('CANAIS').forEach(function (canal) {
    canaisPorNome[normalizarParaComparar_(canal.Nome)] =
      converterParaIdentificador_(canal.Id);
  });

  var semCanal = [];
  lerRegistros_('USUARIOS').forEach(function (usuario) {
    if (converterParaIdentificador_(usuario.CanalId)) return;

    var digitado = String(usuario['Canal que atende'] || '').trim();
    if (!digitado) return;

    var idDoCanal = canaisPorNome[normalizarParaComparar_(digitado)];
    if (!idDoCanal) {
      semCanal.push(String(usuario.Nome) + ' ("' + digitado + '")');
      return;
    }

    atualizarRegistro_('USUARIOS', usuario.__id, { CanalId: idDoCanal });
    feito.push(String(usuario.Nome) + ' ficou no canal ' + digitado);
  });

  if (semCanal.length) {
    paraVoce.push('Estas pessoas têm um canal escrito que não existe na aba '
      + 'CANAIS, e por isso continuam sem equipe: ' + semCanal.join(', ')
      + '. Abra Configurações › Usuários e escolha o canal de cada uma.');
  }
  if (!feito.length && !semCanal.length) {
    pulados.push('todo mundo já tinha canal ligado');
  }
  return feito;
}

/**
 * Apaga a aba PRODUTOS da planilha.
 *
 * É o único passo desta migração que APAGA algo, e está aqui porque o PO
 * pediu as duas pontas, nestas palavras: "Produtos pode eliminar" — e, quando
 * perguntei qual aba, "a aba da tela e a aba da planilha".
 *
 * O laudo diz quantas linhas foram com ela, de propósito: é o único vestígio
 * que sobra na resposta. O histórico de versões do Google Planilhas guarda a
 * aba por 30 dias (Arquivo › Histórico de versões), e é de lá que ela volta se
 * alguém mudar de ideia.
 */
function apagarAAbaDeProdutos_(pulados, paraVoce) {
  var feito = [];
  var aba = planilhaAtiva_().getSheetByName('PRODUTOS');
  if (!aba) {
    pulados.push('aba PRODUTOS já não existe');
    return feito;
  }

  var quantas = Math.max(aba.getLastRow() - 1, 0);
  planilhaAtiva_().deleteSheet(aba);
  esquecerEstruturaLida_('PRODUTOS');

  feito.push('aba PRODUTOS apagada da planilha, com ' + quantas + ' linha(s)');
  paraVoce.push('A aba PRODUTOS foi apagada, a seu pedido, com ' + quantas
    + ' linha(s). Se precisar dela de volta, ela está em Arquivo › Histórico '
    + 'de versões do Google Planilhas por 30 dias.');
  return feito;
}

/**
 * Deixa a Mesa Diamante de fora da conferência de SUSEP bloqueada.
 *
 * Pedido do PO: "no formulário de Mesa diamante não há necessidade de
 * verificar se a SUSEP está ou não bloqueada, pode remover esse detalhe".
 *
 * NÃO BASTA CRIAR A COLUNA. Ela nasce VAZIA, e vazio vale SIM — é o que faz
 * um canal antigo continuar conferindo, como já conferia. Então, para a
 * instalação que já existe, criar a coluna deixava a Mesa exatamente como
 * estava: conferindo. O pedido valia só para quem instalasse do zero.
 *
 * Achado conferindo pedido por pedido numa planilha antiga atualizada —
 * foi o único dos vinte e quatro que não atravessou a migração.
 *
 * SÓ MEXE NO QUE ESTÁ EM BRANCO. Quem já marcou alguma coisa ali escolheu de
 * propósito, e uma migração que passa por cima desfaz o trabalho de alguém
 * sem avisar.
 */
function tirarAConferenciaDeBloqueioDaMesa_(pulados) {
  var feito = [];
  var mesa = lerRegistros_('CANAIS').filter(function (canal) {
    return normalizarParaComparar_(canal.Aba) === 'basemesa';
  })[0];

  if (!mesa) {
    pulados.push('não há canal apontando para a BASE_MESA');
    return feito;
  }
  if (String(mesa.ConfereSusepBloqueada || '').trim()) {
    pulados.push('a Mesa já tem a conferência de bloqueio escolhida ('
      + mesa.ConfereSusepBloqueada + ')');
    return feito;
  }

  atualizarRegistro_('CANAIS', mesa.Id, { ConfereSusepBloqueada: 'NAO' });
  esquecerEstruturaLida_('CANAIS');
  feito.push('Mesa Diamante: deixou de conferir a lista de SUSEPs bloqueadas');
  return feito;
}

/**
 * Apaga as linhas de CAMPOS que apontam para aba de CONTROLE.
 *
 * CAMPOS é o formulário de Cadastrar Caso: cada linha é um campo de um canal.
 * Uma versão desta migração criava linha ali para as colunas novas de
 * USUARIOS, CORRETORAS e SUSEP_BLOQUEADAS, que não são canal nenhum — elas
 * nasciam com CanalId vazio, invisíveis para o formulário e contadas na tela.
 *
 * `registrarColunaEmCampos_` não cria mais essas linhas. Isto aqui tira as
 * que já nasceram, e só elas: a condição é ser de uma aba que o contrato
 * declara como de controle E estar sem canal. Campo de canal, criado pelo PO
 * na tela, não entra nessa conta em nenhuma hipótese.
 */
function limparCamposSemCanal_(pulados) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('CAMPOS')) {
    pulados.push('aba CAMPOS não existe');
    return feito;
  }

  var deControle = {};
  Object.keys(RECC_ESQUEMA).forEach(function (chave) {
    if (RECC_ESQUEMA[chave].controle === true) {
      deControle[normalizarParaComparar_(RECC_ESQUEMA[chave].aba)] = true;
    }
  });

  var sobrando = lerRegistros_('CAMPOS').filter(function (campo) {
    return deControle[normalizarParaComparar_(campo.Aba)]
      && !converterParaIdentificador_(campo.CanalId);
  });

  if (!sobrando.length) {
    pulados.push('não há campo apontando para aba de controle');
    return feito;
  }

  sobrando.forEach(function (campo) {
    apagarRegistroDeVez_('CAMPOS', campo.Id);
    feito.push('campo solto removido: ' + campo.Aba + '.' + campo.Cabecalho);
  });
  esquecerEstruturaLida_('CAMPOS');
  return feito;
}

/**
 * Os sinalizadores com que o sistema nasce — palavra do PO.
 *
 *   RET   "temos até 3 dias para alterar para o status final": 3 dias úteis,
 *         da PRIMEIRA MUDANÇA DE STATUS até um dos cinco desfechos — "casos
 *         não trabalhados ficam com a SLA cheia". Verde nos dois primeiros
 *         dias, amarelo no terceiro (o último), vermelho depois.
 *   MESA  o caso tem 48 horas úteis para ser concluído, contadas do momento
 *         em que ele entrou em "Em andamento" (o carimbo do status). Para
 *         quando o status vira um dos que fecham o caso. O amarelo acende nas
 *         últimas 10 horas úteis — um expediente, o "último dia".
 *   VG    o PO ainda não definiu. A linha existe, DESLIGADA e com prazo zero,
 *         para ele só preencher e ligar em Configurações › Sinalizadores.
 *
 * O expediente é o da célula, 08:15 às 18:30, nos três.
 */
function sinalizadoresDeFabrica_(idRet, idMesa, idVg) {
  function linha(canalId, nome, prazo, unidade, aviso, quandoVale, desde, ordem, ligado) {
    return {
      CanalId: canalId, Nome: nome, Prazo: prazo, Unidade: unidade,
      AvisoFaltando: aviso, ColunaQueLiga: quandoVale, ColunaDaData: desde,
      ColunaDaHora: '',
      InicioDoExpediente: RECC_EXPEDIENTE_PADRAO.abre,
      FimDoExpediente: RECC_EXPEDIENTE_PADRAO.fecha,
      Ordem: ordem, Ativo: ligado
    };
  }
  return [
    linha(idRet, 'Prazo de retorno', 3, 'dias', 1,
      '', RECC_COLUNA_DATA_DA_PRIMEIRA_MUDANCA_DE_STATUS, 1, true),
    linha(idMesa, 'Retorno da área', 48, 'horas', 10,
      '', RECC_COLUNA_DATA_EM_ANDAMENTO, 1, true),
    linha(idVg, 'Prazo de retorno', 0, 'dias', 1, '', '', 1, false)
  ];
}

/**
 * Cria a aba SINALIZADORES e as linhas de fábrica, numa instalação em uso.
 *
 * Só semeia o canal que NÃO tem nenhuma linha, nem oculta: quem tirou o
 * sinalizador da RET de propósito não o vê renascer a cada atualização, e
 * quem ajustou o prazo continua com o prazo dele. Canal que o PO criou depois
 * não ganha sinalizador — não há o que supor sobre ele.
 */
function criarOsSinalizadores_(pulados) {
  var feito = [];
  var planilha = planilhaAtiva_();

  if (!planilha.getSheetByName('SINALIZADORES')) {
    criarAbaDoContrato_(planilha, esquemaDaAba_('SINALIZADORES'));
    esquecerEstruturaLida_();
    feito.push('aba SINALIZADORES criada');
  } else {
    pulados.push('aba SINALIZADORES já existe');
  }
  if (!planilha.getSheetByName('CANAIS')) return feito;

  var temLinha = {};
  lerRegistros_('SINALIZADORES', { incluirOcultos: true }).forEach(function (linha) {
    temLinha[converterParaIdentificador_(linha.CanalId)] = true;
  });
  var idDaAba = {};
  lerRegistros_('CANAIS').forEach(function (canal) {
    idDaAba[String(canal.Aba)] = canal.Id;
  });

  var padroes = sinalizadoresDeFabrica_(idDaAba.BASE_RET, idDaAba.BASE_MESA, idDaAba.BASE_VG);
  var abas = ['BASE_RET', 'BASE_MESA', 'BASE_VG'];
  padroes.forEach(function (padrao, i) {
    var canalId = idDaAba[abas[i]];
    if (!canalId) return;
    if (temLinha[converterParaIdentificador_(canalId)]) {
      pulados.push('o canal ' + abas[i] + ' já tem sinalizador');
      return;
    }
    inserirRegistro_('SINALIZADORES', padrao);
    feito.push('sinalizador "' + padrao.Nome + '" criado para ' + abas[i]
      + (padrao.Ativo ? '' : ' (desligado, para você definir)'));
  });
  return feito;
}

/**
 * Cria `Data do encaminhamento` na base da Mesa que já está em uso.
 *
 * É uma das exceções à regra de que a atualização não cria coluna em base de
 * caso (ver `criarUmaColunaDoSistema_`) — e existe porque o PO decidiu que o
 * sistema carimba o momento do encaminhamento. O prazo da Mesa não conta mais dela (ver
 * `ligarOPrazoDaMesaAoEmAndamento_`), mas ela segue sendo carimbada: é dado.
 *
 * A coluna é do SISTEMA: entra em CAMPOS desligada, na seção "Preenchido pelo
 * sistema", como o carimbo de status. Ligada, apareceria no formulário
 * pedindo para alguém digitar uma data que o sistema já sabe.
 *
 * Os casos que já estavam encaminhados antes dela ficam sem o carimbo — e
 * sem prazo, de propósito: inventar a data deles seria contar o prazo errado.
 */
function criarOCarimboDoEncaminhamento_(pulados) {
  return criarUmaColunaDoSistema_('BASE_MESA', RECC_COLUNA_DATA_DO_ENCAMINHAMENTO,
    'o sistema carimba quando a área é escolhida', pulados);
}

/**
 * Cria numa base de caso em uso uma coluna que SÓ O SISTEMA preenche: uma data
 * e hora carimbada (`Data em andamento`, `Data do status proposta`…).
 *
 * É a exceção à regra de que a atualização não cria coluna em base de caso, e
 * existe porque o prazo precisa de um momento que o sistema viu e nenhum outro
 * campo guarda. A coluna entra em CAMPOS desligada, na seção "Preenchido pelo
 * sistema": ligada, apareceria no formulário pedindo para alguém digitar uma
 * data que o sistema já sabe.
 *
 * Os casos que já existiam ficam com ela vazia — e sem prazo, de propósito:
 * inventar a data deles seria contar o prazo errado.
 */
/**
 * Os itens do status da reunião numa instalação em uso — só se a lista ainda
 * não tem nenhum: quem já ajustou fica com o que ajustou.
 */
function criarAListaDoStatusDaReuniao_(pulados) {
  var temItem = lerRegistros_('CATALOGO', { incluirOcultos: true }).some(function (item) {
    return String(item.Tipo || '').trim().toUpperCase() === RECC_LISTA_DO_STATUS_DA_REUNIAO;
  });
  if (temItem) {
    pulados.push('a lista do status da reunião já existe');
    return [];
  }
  inserirVariosRegistros_('CATALOGO', RECC_STATUS_DA_REUNIAO.map(function (nome, i) {
    return novoItemDeCatalogo_(RECC_LISTA_DO_STATUS_DA_REUNIAO, '', nome, i + 1);
  }));
  return ['lista do status da reunião criada em Ajustes Gerais (' + RECC_STATUS_DA_REUNIAO.join(', ') + ')'];
}

function criarUmaColunaDoSistema_(nomeDaAba, cabecalho, oQueFaz, pulados, tipo) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName(nomeDaAba)) {
    pulados.push('aba ' + nomeDaAba + ' não existe');
    return feito;
  }
  esquecerEstruturaLida_(nomeDaAba);
  if (posicaoDaColuna_(estruturaDaAba_(nomeDaAba, true), cabecalho) >= 0) {
    pulados.push(nomeDaAba + '.' + cabecalho + ' já existe');
    return feito;
  }

  adicionarColuna_(nomeDaAba, cabecalho, tipo || RECC_TIPO_DE_DADO.DATA_HORA);
  esquecerEstruturaLida_();

  var chave = normalizarParaComparar_(cabecalho);
  lerRegistros_('CAMPOS').forEach(function (campo) {
    if (String(campo.Aba) === nomeDaAba && normalizarParaComparar_(campo.Cabecalho) === chave) {
      atualizarRegistro_('CAMPOS', campo.__id, {
        Ativo: false, Secao: 'Preenchido pelo sistema'
      });
    }
  });
  feito.push(nomeDaAba + '.' + cabecalho + ' criada (' + oQueFaz + ')');
  return feito;
}

/**
 * O prazo da Mesa passa a contar do status "Em andamento", e não do
 * encaminhamento para a área. Pedido do PO: "conte a partir do status em
 * andamento, assim ele irá contar corretamente; quando o status for concluído,
 * ele para".
 *
 * Três passos, e nenhum atropela o que o PO ajustou:
 *   1. o status "Em andamento" passa a carimbar `Data em andamento` — se ainda
 *      não carimbava nada;
 *   2. o sinalizador da Mesa, se ainda é o de fábrica de antes (contar de
 *      `Data do encaminhamento`, só com Área responsável), passa a contar do
 *      carimbo novo. Se o PO já o mudou, fica como está e vira DECISÃO SUA;
 *   3. avisa quantos casos já em andamento NÃO têm a data nova: sem ela eles
 *      ficam sem selo, e o sistema não inventa a data.
 */
function ligarOPrazoDaMesaAoEmAndamento_(pulados, paraVoce) {
  var feito = [];
  var planilha = planilhaAtiva_();
  if (!planilha.getSheetByName('CANAIS') || !planilha.getSheetByName('BASE_MESA')
    || !planilha.getSheetByName('SINALIZADORES')) {
    pulados.push('a Mesa ainda não tem as abas do prazo');
    return feito;
  }
  var mesa = lerRegistros_('CANAIS').filter(function (canal) {
    return String(canal.Aba) === 'BASE_MESA';
  })[0];
  if (!mesa) { pulados.push('o canal BASE_MESA não está cadastrado'); return feito; }
  var idDaMesa = converterParaIdentificador_(mesa.Id);

  // 1. o status carimba
  var status = lerRegistros_('CATALOGO').filter(function (item) {
    return normalizarParaComparar_(item.Tipo) === 'status'
      && converterParaIdentificador_(item.CanalId) === idDaMesa
      && normalizarParaComparar_(item.Nome) === 'emandamento';
  })[0];
  if (!status) {
    pulados.push('Mesa: o status "Em andamento" não existe');
  } else if (!String(status.ColunaDeCarimbo || '').trim()) {
    atualizarRegistro_('CATALOGO', status.__id, { ColunaDeCarimbo: RECC_COLUNA_DATA_EM_ANDAMENTO });
    feito.push('Mesa: o status "Em andamento" passou a carimbar "'
      + RECC_COLUNA_DATA_EM_ANDAMENTO + '"');
  } else if (String(status.ColunaDeCarimbo).trim() === RECC_COLUNA_DATA_EM_ANDAMENTO) {
    pulados.push('Mesa: o status "Em andamento" já carimba "' + RECC_COLUNA_DATA_EM_ANDAMENTO + '"');
  } else {
    paraVoce.push('Mesa: o status "Em andamento" carimba em "' + status.ColunaDeCarimbo
      + '", e o prazo da Mesa conta de "' + RECC_COLUNA_DATA_EM_ANDAMENTO + '". Para o prazo '
      + 'contar certo, escolha essa coluna em Configurações › Ajustes Gerais › Situações.');
  }

  // 2. o sinalizador
  var linhas = lerRegistros_('SINALIZADORES').filter(function (linha) {
    return converterParaIdentificador_(linha.CanalId) === idDaMesa;
  });
  var deFabricaDeAntes = linhas.filter(function (linha) {
    return String(linha.ColunaDaData || '').trim() === RECC_COLUNA_DATA_DO_ENCAMINHAMENTO
      && String(linha.ColunaQueLiga || '').trim() === 'Área responsável'
      && !String(linha.ColunaDaHora || '').trim();
  })[0];
  if (deFabricaDeAntes) {
    atualizarRegistro_('SINALIZADORES', deFabricaDeAntes.__id, {
      ColunaQueLiga: '', ColunaDaData: RECC_COLUNA_DATA_EM_ANDAMENTO
    });
    feito.push('Mesa: o sinalizador "' + deFabricaDeAntes.Nome + '" passou a contar de "'
      + RECC_COLUNA_DATA_EM_ANDAMENTO + '", e não mais do encaminhamento para a área');
  } else if (linhas.some(function (linha) {
    return String(linha.ColunaDaData || '').trim() === RECC_COLUNA_DATA_EM_ANDAMENTO;
  })) {
    pulados.push('Mesa: o sinalizador já conta de "' + RECC_COLUNA_DATA_EM_ANDAMENTO + '"');
  } else if (linhas.length) {
    paraVoce.push('Mesa: o sinalizador "' + linhas[0].Nome + '" foi ajustado por você e '
      + 'continua contando de "' + (linhas[0].ColunaDaData || 'a data de entrada')
      + '". Para contar do status Em andamento, escolha em Configurações › '
      + 'Sinalizadores a data "' + RECC_COLUNA_DATA_EM_ANDAMENTO
      + '" e deixe "Só vale quando…" em branco.');
  }

  // 3. quem já estava em andamento e não tem a data
  var canal = comAGrafiaDaAba_(canaisVisiveis_().filter(function (c) { return c.aba === 'BASE_MESA'; })[0]);
  var situacoes = canal ? situacoesPorChave_(canal) : {};
  var semData = lerRegistros_('BASE_MESA').filter(function (registro) {
    var situacao = situacoes[normalizarParaComparar_(registro[canal.colunaDoStatus])];
    return situacao && !situacao.final && !String(registro[RECC_COLUNA_DATA_EM_ANDAMENTO] || '').trim();
  }).length;
  if (semData) {
    paraVoce.push('Mesa: ' + semData + ' caso(s) em andamento não têm "'
      + RECC_COLUNA_DATA_EM_ANDAMENTO + '" e ficam SEM selo de prazo — o sistema não '
      + 'inventa a data deles. Para contarem, preencha a coluna na planilha (por '
      + 'exemplo, copiando a Data de entrada). Os cadastrados pela tela já nascem '
      + 'carimbados; os importados entram sem status e ganham a data quando alguém os '
      + 'põe em Em andamento.');
  }
  return feito;
}

/**
 * O prazo da RET para quando o caso chega a um desfecho — e o Retido só
 * quando o Status proposta chega em Transmitido ou Sem alteração. Pedido do
 * PO: "para os retidos, quando o status proposta aparecer transmitido ou sem
 * alteração".
 *
 * O Status proposta é um campo que a operação cria (lista, campo e condição
 * pelas telas de Configurações): não nasce com o sistema, e o nome da coluna
 * é o que quem criou escreveu. Por isso esta etapa PROCURA a coluna — com
 * "Status proposta" no nome, sem ligar para acento e caixa — e a lista dela:
 *   achou as duas, com Transmitido e Sem alteração   liga a condição, sozinha;
 *   não achou, ou a lista não tem os dois valores    não inventa: diz o que
 *                                                    fazer, e o Retido segue
 *                                                    parando como antes;
 *   o sinalizador já tem condição                    não mexe: foi o PO.
 *
 * E avisa o que a regra muda no que já existe: Retido que ainda não tem o
 * Status proposta passa a contar como em aberto.
 */
function ligarAParadaDoRetido_(pulados, paraVoce) {
  var feito = [];
  var planilha = planilhaAtiva_();
  if (!planilha.getSheetByName('CANAIS') || !planilha.getSheetByName('BASE_RET')
    || !planilha.getSheetByName('SINALIZADORES')) {
    pulados.push('a RET ainda não tem as abas do prazo');
    return feito;
  }
  var ret = lerRegistros_('CANAIS').filter(function (canal) {
    return String(canal.Aba) === 'BASE_RET';
  })[0];
  if (!ret) { pulados.push('o canal BASE_RET não está cadastrado'); return feito; }

  var linha = lerRegistros_('SINALIZADORES').filter(function (outra) {
    return converterParaIdentificador_(outra.CanalId) === converterParaIdentificador_(ret.Id);
  })[0];
  if (!linha) { pulados.push('a RET não tem sinalizador'); return feito; }
  if (String(linha.StatusComCondicao || '').trim()) {
    pulados.push('RET: o sinalizador já tem condição de parada ("' + linha.StatusComCondicao + '")');
    return feito;
  }

  var coluna = estruturaDaAba_('BASE_RET', true).cabecalhos.filter(function (cabecalho) {
    return normalizarParaComparar_(cabecalho) === 'statusproposta';
  })[0];
  var comoLigar = 'Para o Retido só encerrar o prazo com o Status proposta Transmitido ou Sem '
    + 'alteração: crie a lista "Status proposta" em Configurações › Ajustes Gerais; crie o campo '
    + '"Status proposta" em Configurações › Cadastrar Caso, com essa lista e "Só quando Status for '
    + 'Retido"; e rode atualizarPGO() de novo — ou preencha a condição em Configurações › '
    + 'Sinalizadores. Até lá o Retido encerra o prazo sozinho, como antes.';
  if (!coluna) {
    paraVoce.push('RET: a base não tem a coluna "Status proposta". ' + comoLigar);
    return feito;
  }

  var campo = lerRegistros_('CAMPOS').filter(function (outro) {
    return String(outro.Aba) === 'BASE_RET'
      && normalizarParaComparar_(outro.Cabecalho) === 'statusproposta';
  })[0];
  var opcoes = campo ? opcoesDoCampo_(lerConfiguracaoDoCampo_(campo), ret.Id) : [];
  var valores = ['transmitido', 'semalteracao'].map(function (procurado) {
    return opcoes.filter(function (opcao) {
      return normalizarParaComparar_(opcao.valor) === procurado;
    })[0];
  }).filter(Boolean).map(function (opcao) { return opcao.valor; });
  if (!valores.length) {
    paraVoce.push('RET: a coluna "' + coluna + '" existe, mas a lista dela não tem "Transmitido" '
      + 'nem "Sem alteração". Escolha a lista certa no campo e rode atualizarPGO() de novo, ou '
      + 'preencha a condição em Configurações › Sinalizadores.');
    return feito;
  }

  var canal = comAGrafiaDaAba_(canaisVisiveis_().filter(function (c) { return c.aba === 'BASE_RET'; })[0]);
  var retido = canal ? situacoesDoCanal_(canal).filter(function (uma) {
    return normalizarParaComparar_(uma.gravadoComo) === 'retido';
  })[0] : null;
  if (!retido) {
    paraVoce.push('RET: não achei o status "Retido" para ligar a condição. Preencha-a em '
      + 'Configurações › Sinalizadores.');
    return feito;
  }

  atualizarRegistro_('SINALIZADORES', linha.__id, {
    StatusComCondicao: retido.gravadoComo, ColunaDaCondicao: coluna,
    ValoresDaCondicao: valores.join('; '),
    ColunaDaDataDaCondicao: RECC_COLUNA_DATA_DO_STATUS_PROPOSTA
  });
  feito.push('RET: o "' + retido.gravadoComo + '" só encerra o prazo quando "' + coluna
    + '" for ' + valores.join(' ou '));

  var retidos = lerRegistros_('BASE_RET').filter(function (registro) {
    return normalizarParaComparar_(registro[canal.colunaDoStatus]) === 'retido';
  });
  var abertos = retidos.filter(function (registro) {
    return !condicaoBate_({ valores: valores }, registro[coluna]);
  }).length;
  if (retidos.length) {
    paraVoce.push('RET: dos ' + retidos.length + ' caso(s) Retido que já existem, ' + abertos
      + ' ainda não têm o Status proposta Transmitido ou Sem alteração: passam a contar como em '
      + 'ABERTO (e vermelhos, se já passaram de ' + linha.Prazo + ' ' + linha.Unidade
      + ' úteis). Os outros ' + (retidos.length - abertos) + ' ficam sem selo, porque o sistema '
      + 'não sabe QUANDO o Status proposta foi preenchido. O que for preenchido de agora em '
      + 'diante já é carimbado.');
  }
  return feito;
}

/**
 * O prazo da RET passa a contar da PRIMEIRA MUDANÇA DE STATUS, e não da
 * recepção do protocolo. Pedido do PO: "a SLA de 3 dias úteis da RET deve ser
 * somente se o caso mudar de status. Casos não trabalhados ficam com a SLA
 * cheia".
 *
 * Três passos, e nenhum atropela o que o PO ajustou:
 *   1. o sinalizador da RET, se ainda conta da data de entrada do canal (o de
 *      fábrica), passa a contar de `Data da primeira mudança de status`. Se o
 *      PO já o apontou para outra coluna, fica como está e vira DECISÃO SUA;
 *   2. os casos que JÁ SAÍRAM de "Não trabalhado" ganham a data — a MAIS
 *      ANTIGA que a própria linha já guarda: a última mudança de status ou o
 *      carimbo de qualquer status ("Data do 1º contato", "Data reteve"…).
 *      Não é data inventada: é um momento em que o caso comprovadamente já
 *      tinha mudado. Se a primeira mudança foi para um status sem carimbo, a
 *      data achada pode ser POSTERIOR à verdadeira — o caso ganha prazo a mais,
 *      nunca a menos;
 *   3. avisa quantos ficaram sem data nenhuma (sem carimbo e sem última
 *      mudança): esses ficam sem selo, porque não há o que contar.
 *
 * Os casos em "Não trabalhado" não ganham data: ficam com o prazo cheio, que é
 * exatamente o pedido.
 */
/**
 * A aba ATENDIMENTOS_CHAT, onde o chat da Mesa passa a morar (Etapa 39). Quem
 * tinha a planilha à parte configurada é avisado: ela não é mais lida, e os
 * atendimentos se trazem pela tela de Importação.
 */
function criarAAbaDoChat_(pulados, paraVoce) {
  var feito = [];
  var planilha = planilhaAtiva_();
  if (!planilha.getSheetByName('ATENDIMENTOS_CHAT')) {
    criarAbaDoContrato_(planilha, esquemaDaAba_('ATENDIMENTOS_CHAT'));
    esquecerEstruturaLida_();
    feito.push('aba ATENDIMENTOS_CHAT criada — os atendimentos do chat entram pela Importação');
  } else {
    pulados.push('aba ATENDIMENTOS_CHAT já existe');
    // Etapa 41: Sucursal, Tabulação, Sub assunto e TMO; em 29/10, a Fila. Só
    // acrescenta o cabeçalho que falta; as linhas já importadas ficam com eles
    // em branco.
    feito = feito.concat(criarColunasDoContrato_('ATENDIMENTOS_CHAT', pulados));
  }
  var antiga = '';
  try { antiga = String(valorDaConfiguracao_('CHAT.PLANILHA_ID', '') || '').trim(); }
  catch (erro) { antiga = ''; }
  if (antiga) {
    paraVoce.push('A planilha do chat que estava ligada em Configurações › Estrutura NÃO é mais '
      + 'lida. Traga os atendimentos pela tela de Importação: escolha a Mesa Diamante, '
      + '"Atendimentos do chat", e use "Ler outra planilha pelo link" com o mesmo Id ('
      + antiga + '). A linha repetida é pulada, então dá para importar de novo sem contar dobrado.');
  }
  return feito;
}

/**
 * Liga, numa instalação que já existe, a regra do PO: "quando o status for
 * Retido, o valor retido deve ser obrigatório".
 *
 * Só liga se o campo não tem condição de obrigatório nenhuma — o que o PO já
 * configurou, ele configurou de propósito. Campo marcado "Obrigatório" sempre
 * já é mais exigente, e também fica como está.
 */
function ligarOValorRetidoNoRetido_(pulados, paraVoce) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('CAMPOS') || !planilhaAtiva_().getSheetByName('CANAIS')) {
    pulados.push('o valor retido: as abas de configuração ainda não existem');
    return feito;
  }
  var ret = lerRegistros_('CANAIS').filter(function (canal) {
    return String(canal.Aba) === 'BASE_RET';
  })[0];
  if (!ret) { pulados.push('o canal BASE_RET não está cadastrado'); return feito; }
  var campo = lerRegistros_('CAMPOS').filter(function (um) {
    return converterParaIdentificador_(um.CanalId) === converterParaIdentificador_(ret.Id)
      && String(um.ChaveTecnica) === 'valordopremioretido';
  })[0];
  if (!campo) { pulados.push('RET: o campo do valor retido não existe'); return feito; }

  var configuracao = lerConfiguracaoDoCampo_(campo);
  if (configuracao.obrigatorioSe) {
    pulados.push('RET: o valor retido já tem a condição de obrigatório');
    return feito;
  }
  if (normalizarParaComparar_(campo.Obrigatorio) === 'sim') {
    paraVoce.push('RET: o valor retido está marcado como obrigatório SEMPRE, e ficou assim. '
      + 'Para cobrar só no Retido, desmarque "Obrigatório" e escolha "Só quando Status for '
      + 'Retido" em "Quando este campo é obrigatório", em Configurações › Cadastrar Caso.');
    return feito;
  }
  configuracao.obrigatorioSe = { campo: 'status', valores: ['Retido'] };
  atualizarRegistro_('CAMPOS', campo.__id, { Configuracao: JSON.stringify(configuracao) });
  feito.push('RET: o valor retido passou a ser obrigatório quando o Status é Retido '
    + '(no formulário e no "Alterar status")');
  return feito;
}

function ligarOPrazoDaRetAPrimeiraMudanca_(pulados, paraVoce) {
  var feito = [];
  var planilha = planilhaAtiva_();
  if (!planilha.getSheetByName('CANAIS') || !planilha.getSheetByName('BASE_RET')
    || !planilha.getSheetByName('SINALIZADORES')) {
    pulados.push('a RET ainda não tem as abas do prazo');
    return feito;
  }
  var COLUNA = RECC_COLUNA_DATA_DA_PRIMEIRA_MUDANCA_DE_STATUS;
  var ret = lerRegistros_('CANAIS').filter(function (canal) {
    return String(canal.Aba) === 'BASE_RET';
  })[0];
  if (!ret) { pulados.push('o canal BASE_RET não está cadastrado'); return feito; }

  // --- 1. o sinalizador
  var linha = lerRegistros_('SINALIZADORES').filter(function (outra) {
    return converterParaIdentificador_(outra.CanalId) === converterParaIdentificador_(ret.Id);
  })[0];
  if (!linha) {
    pulados.push('a RET não tem sinalizador');
  } else {
    var desde = String(linha.ColunaDaData || '').trim();
    var hora = String(linha.ColunaDaHora || '').trim();
    var mesmaColuna = function (uma, outra) {
      return normalizarParaComparar_(uma) === normalizarParaComparar_(outra);
    };
    if (mesmaColuna(desde, COLUNA)) {
      pulados.push('RET: o prazo já conta da primeira mudança de status');
    } else if ((!desde || mesmaColuna(desde, ret.ColunaDaData))
      && (!hora || mesmaColuna(hora, ret.ColunaDaHora))) {
      atualizarRegistro_('SINALIZADORES', linha.__id, { ColunaDaData: COLUNA, ColunaDaHora: '' });
      feito.push('RET: o "' + linha.Nome + '" conta da primeira mudança de status; caso em '
        + '"Não trabalhado" fica com o prazo cheio');
    } else {
      paraVoce.push('RET: o "' + linha.Nome + '" conta de "' + desde + '", que você escolheu, e '
        + 'ficou assim. Para os 3 dias úteis contarem só depois que o caso muda de status, '
        + 'escolha "' + COLUNA + '" em Configurações › Sinalizadores.');
    }
  }

  // --- 2. a data dos casos que já saíram de "Não trabalhado"
  var canal = comAGrafiaDaAba_(canaisVisiveis_().filter(function (c) { return c.aba === 'BASE_RET'; })[0]);
  esquecerEstruturaLida_('BASE_RET');
  var estrutura = estruturaDaAba_('BASE_RET', true);
  var posicaoDaData = posicaoDaColuna_(estrutura, COLUNA);
  if (!canal || !canal.colunaDoStatus || posicaoDaData < 0
    || posicaoDaColuna_(estrutura, canal.colunaDoStatus) < 0) {
    pulados.push('RET: sem coluna de status ou de data para datar os casos antigos');
    return feito;
  }
  var total = quantidadeDeRegistros_(estrutura);
  if (total <= 0) return feito;

  var nascimento = normalizarParaComparar_(statusPadraoDoCanal_(canal));
  var deOndeTirar = [RECC_COLUNA_QUANDO_MUDOU_O_STATUS];
  situacoesDoCanal_(canal).forEach(function (situacao) {
    if (situacao.colunaDeCarimbo) deOndeTirar.push(situacao.colunaDeCarimbo);
  });
  deOndeTirar = deOndeTirar.filter(function (cabecalho, i) {
    return posicaoDaColuna_(estrutura, cabecalho) >= 0 && deOndeTirar.indexOf(cabecalho) === i;
  });

  var status = lerColunaInteira_('BASE_RET', canal.colunaDoStatus);
  var datas = lerColunaInteira_('BASE_RET', COLUNA);
  var fontes = deOndeTirar.map(function (cabecalho) {
    return lerColunaInteira_('BASE_RET', cabecalho);
  });
  function comoMomento(valor) {
    if (Object.prototype.toString.call(valor) === '[object Date]') {
      return isNaN(valor.getTime()) ? null : valor;
    }
    var data = converterParaData_(valor);
    return data ? data : null;
  }

  var datados = 0;
  var semData = 0;
  var novas = datas.map(function (atual, i) {
    if (String(atual === null || atual === undefined ? '' : atual).trim()) return [atual];
    var oStatus = normalizarParaComparar_(status[i]);
    if (!oStatus || oStatus === nascimento) return [atual];
    var maisAntiga = null;
    fontes.forEach(function (coluna) {
      var momento = comoMomento(coluna[i]);
      if (momento && (!maisAntiga || momento.getTime() < maisAntiga.getTime())) maisAntiga = momento;
    });
    if (!maisAntiga) { semData++; return [atual]; }
    datados++;
    return [maisAntiga];
  });
  if (datados) {
    estrutura.aba.getRange(2, posicaoDaData + 1, total, 1).setValues(novas);
    feito.push('RET: ' + datados + ' caso(s) que já tinham saído de "Não trabalhado" ganharam a '
      + 'data da primeira mudança de status (a mais antiga que a linha já guardava)');
  }
  if (semData) {
    paraVoce.push('RET: ' + semData + ' caso(s) já saíram de "Não trabalhado", mas a linha não '
      + 'guarda data nenhuma de mudança de status. Ficam sem selo de prazo — o sistema não '
      + 'inventa a data. A próxima mudança de status de cada um carimba a data, e o prazo '
      + 'passa a contar dali; se quiser antes, preencha "' + COLUNA + '" na planilha.');
  }
  return feito;
}

/**
 * A coluna "prêmio mensal retido" da RET passa a se chamar "prêmio mensal".
 *
 * Pedido do PO: "a coluna prêmio mensal retido está com nome errado e deve ser
 * prêmio mensal". O dado dentro dela NÃO muda — é a mesma coluna, com o nome
 * certo. O retido continua na "valor do prêmio retido".
 *
 * Cada passo confere antes e vale sozinho, para a função poder rodar de novo
 * sem estrago — inclusive se o PO já tiver trocado o cabeçalho à mão:
 *   1. o CABEÇALHO, na aba BASE_RET;
 *   2. o CAMPO em CAMPOS: cabeçalho e chave técnica (premiomensal), que é a
 *      que o instalador daria hoje;
 *   3. o que cita a chave antiga: a permissão do campo em cada nível e a
 *      condição "aparece só quando" de outro campo;
 *   4. o que cita o NOME antigo em texto: colunas da fila e da busca, coluna
 *      de valor, gráficos, análises e sinalizadores.
 *
 * Se as DUAS colunas existirem, nada é mexido: juntar duas colunas com dado é
 * decisão do PO, e vira DECISÃO SUA.
 */
function renomearOPremioMensalDaRet_(pulados, paraVoce) {
  var feito = [];
  var planilha = planilhaAtiva_();
  var aba = planilha.getSheetByName('BASE_RET');
  if (!aba) { pulados.push('aba BASE_RET não existe'); return feito; }

  var ANTIGO = 'prêmio mensal retido';
  var NOVO = 'prêmio mensal';
  var CHAVE_ANTIGA = normalizarParaComparar_(ANTIGO);
  var CHAVE_NOVA = normalizarParaComparar_(NOVO);

  // --- 1. o cabeçalho
  esquecerEstruturaLida_('BASE_RET');
  var estrutura = estruturaDaAba_('BASE_RET', true);
  var naAntiga = posicaoDaColuna_(estrutura, ANTIGO);
  var naNova = posicaoDaColuna_(estrutura, NOVO);
  if (naAntiga >= 0 && naNova >= 0) {
    paraVoce.push('RET: a base tem as DUAS colunas, "' + estrutura.cabecalhos[naAntiga]
      + '" e "' + estrutura.cabecalhos[naNova] + '". Nada foi mexido: passe o que estiver '
      + 'na antiga para a nova, apague a antiga e rode atualizarPGO() de novo.');
    return feito;
  }
  if (naAntiga >= 0) {
    aba.getRange(1, naAntiga + 1).setValue(NOVO);
    esquecerEstruturaLida_();
    feito.push('RET: a coluna "' + estrutura.cabecalhos[naAntiga] + '" agora se chama "'
      + NOVO + '" (o dado dentro dela não mudou)');
    paraVoce.push('RET: a coluna "' + estrutura.cabecalhos[naAntiga] + '" passou a se chamar "'
      + NOVO + '". Relatório ou fórmula que lê a planilha pelo nome da coluna precisa do nome novo.');
  } else if (naNova >= 0) {
    pulados.push('BASE_RET."' + NOVO + '" já existe');
  } else {
    pulados.push('a RET não tem a coluna "' + ANTIGO + '" nem "' + NOVO + '"');
    return feito;
  }

  // --- 2. o campo
  var chaveTrocou = false;
  lerRegistros_('CAMPOS').forEach(function (campo) {
    if (String(campo.Aba) !== 'BASE_RET'
      || normalizarParaComparar_(campo.Cabecalho) !== CHAVE_ANTIGA) return;
    var mudanca = { Cabecalho: NOVO };
    if (normalizarParaComparar_(campo.ChaveTecnica) === CHAVE_ANTIGA) {
      mudanca.ChaveTecnica = CHAVE_NOVA;
      chaveTrocou = true;
    }
    // O rótulo é do PO. Só acompanha quando era o próprio nome antigo.
    if (normalizarParaComparar_(campo.Rotulo) === CHAVE_ANTIGA) mudanca.Rotulo = NOVO;
    atualizarRegistro_('CAMPOS', campo.__id, mudanca);
    feito.push('CAMPOS: o campo da RET aponta para "' + NOVO + '"');
  });

  // --- 3. quem cita a chave antiga
  if (chaveTrocou) {
    // Os níveis de acesso moram no CATALOGO, com Tipo NIVEL_ACESSO.
    lerRegistros_('CATALOGO').forEach(function (nivel) {
      if (normalizarParaComparar_(nivel.Tipo) !== 'nivelacesso') return;
      var lido;
      try { lido = JSON.parse(String(nivel.Configuracao || '')); } catch (erro) { return; }
      if (!lido || !lido.campos || !(CHAVE_ANTIGA in lido.campos)) return;
      if (!(CHAVE_NOVA in lido.campos)) lido.campos[CHAVE_NOVA] = lido.campos[CHAVE_ANTIGA];
      delete lido.campos[CHAVE_ANTIGA];
      atualizarRegistro_('CATALOGO', nivel.__id, { Configuracao: JSON.stringify(lido) });
      feito.push('Nível "' + nivel.Nome + '" mantém a permissão do campo, com a chave nova');
    });
    lerRegistros_('CAMPOS').forEach(function (campo) {
      if (String(campo.Aba) !== 'BASE_RET') return;
      var configuracao = lerConfiguracaoDoCampo_(campo);
      if (!configuracao.mostrarSe || configuracao.mostrarSe.campo !== CHAVE_ANTIGA) return;
      configuracao.mostrarSe.campo = CHAVE_NOVA;
      atualizarRegistro_('CAMPOS', campo.__id, { Configuracao: JSON.stringify(configuracao) });
      feito.push('CAMPOS: "' + (campo.Rotulo || campo.Cabecalho)
        + '" continua aparecendo conforme o prêmio mensal');
    });
  }

  // --- 4. quem cita o nome antigo em texto
  var nomeAntigo = /pr[eê]mio mensal retido/gi;
  [['CANAIS', ['ColunasDaFila', 'ColunasDaBusca', 'ColunaDoValor', 'ColunaDaData',
    'ColunaDaFinalizacao', 'ColunaDaAreaResponsavel']],
   ['PAINEIS', ['CampoDimensao', 'CampoMedida']],
   ['ANALISES', ['Colunas', 'Filtros']],
   ['SINALIZADORES', ['ColunaQueLiga', 'ColunaDaData', 'ColunaDaHora',
     'ColunaDaCondicao', 'ColunaDaDataDaCondicao']]].forEach(function (par) {
    if (!planilha.getSheetByName(par[0])) return;
    var daAba = estruturaDaAba_(par[0]);
    lerRegistros_(par[0]).forEach(function (linha) {
      var mudanca = {};
      par[1].forEach(function (coluna) {
        var posicao = posicaoDaColuna_(daAba, coluna);
        if (posicao < 0) return;
        var texto = String(linha[daAba.cabecalhos[posicao]] || '');
        if (texto.search(nomeAntigo) < 0) return;
        mudanca[daAba.cabecalhos[posicao]] = texto.replace(nomeAntigo, NOVO);
      });
      if (!Object.keys(mudanca).length) return;
      atualizarRegistro_(par[0], linha.__id, mudanca);
      feito.push(par[0] + ': "' + (linha.Nome || linha.Titulo || linha.__id)
        + '" passou a citar "' + NOVO + '"');
    });
  });

  return feito;
}

/**
 * Cria a lista DISPONIBILIDADE no catálogo, se ela ainda não existir.
 *
 * Só cria o que FALTA, item por item: quem já renomeou "Afastado" para
 * "Licença" não pode ver o item antigo renascer ao lado do dele.
 */
function criarAListaDeDisponibilidade_(pulados) {
  var feito = [];
  var jaTem = {};
  lerRegistros_('CATALOGO').forEach(function (item) {
    if (normalizarParaComparar_(item.Tipo) !== 'disponibilidade') return;
    jaTem[normalizarParaComparar_(item.Nome)] = true;
  });

  var ordem = 0;
  [[RECC_DISPONIBILIDADE_QUE_RECEBE, 'bom'],
   ['Férias', 'atencao'],
   ['Afastado', 'atencao']].forEach(function (par) {
    ordem++;
    if (jaTem[normalizarParaComparar_(par[0])]) {
      pulados.push('a disponibilidade "' + par[0] + '" já existe');
      return;
    }
    inserirRegistro_('CATALOGO',
      novoItemDeCatalogo_('DISPONIBILIDADE', '', par[0], ordem, par[1]));
    feito.push('disponibilidade "' + par[0] + '" criada');
  });
  return feito;
}

/**
 * Os canais ativos que ficaram sem NINGUÉM para receber lote.
 *
 * A importação passou a dividir só entre quem é DO CANAL escolhido. Numa
 * instalação antiga, em que o canal da pessoa nunca foi preenchido, isso
 * deixa a lista vazia — e a coordenação descobriria na hora de importar, com
 * o lote já colado na tela.
 */
function canaisSemAnalista_() {
  var vazios = [];
  canaisVisiveis_().forEach(function (canal) {
    if (!analistasParaDistribuir_(canal).length) vazios.push(canal.nome);
  });
  return vazios;
}

/** Transforma essa lista em um recado, quando houver o que dizer. */
function avisarQuemPodeFicarSemLote_(vazios, paraVoce) {
  if (!vazios.length) return [];
  paraVoce.push('A importação agora divide o lote SÓ entre quem é do canal '
    + 'escolhido e está disponível, a seu pedido. Estes canais estão sem '
    + 'ninguém nessa condição: ' + vazios.join(', ') + '. Abra Configurações › '
    + 'Usuários e escolha o canal de cada analista — sem isso a tela de '
    + 'Importação vai abrir com a lista vazia.');
  return [];
}

/**
 * Liga o gráfico de valor por situação na RET, se ela ainda não o tiver.
 *
 * Só preenche o que está EM BRANCO. Quem já escolheu outra coluna de valor —
 * ou outras situações — escolheu de propósito, e uma migração que passa por
 * cima disso desfaz o trabalho de alguém sem avisar.
 */
function ligarOValorPorSituacaoDaRet_(pulados) {
  var feito = [];
  var ret = lerRegistros_('CANAIS').filter(function (canal) {
    return normalizarParaComparar_(canal.Aba) === 'baseret';
  })[0];
  if (!ret) {
    pulados.push('não há canal apontando para a BASE_RET');
    return feito;
  }

  if (String(ret.ColunaDoValor || '').trim()) {
    pulados.push('a RET já tem coluna de valor ("' + ret.ColunaDoValor + '")');
    return feito;
  }

  var estrutura = estruturaDaAba_(String(ret.Aba));
  if (posicaoDaColuna_(estrutura, 'valor do prêmio') < 0) {
    pulados.push('a BASE_RET não tem a coluna "valor do prêmio" — o gráfico de '
      + 'valor por situação fica desligado até você apontar uma coluna em '
      + 'Configurações › Canais de trabalho');
    return feito;
  }

  atualizarRegistro_('CANAIS', ret.Id, {
    ColunaDoValor: 'valor do prêmio',
    SituacoesDestacadas: String(ret.SituacoesDestacadas || '').trim()
      || 'Retido, Não retido, Sem sucesso de contato'
  });
  esquecerEstruturaLida_();
  feito.push('RET: gráfico de valor por situação ligado em "valor do prêmio", '
    + 'destacando Retido, Não retido e Sem sucesso de contato');
  return feito;
}

/**
 * O status "Sem sucesso de contato" da RET, em laranja, como o PO pediu.
 *
 * Nasceu como "Sem sucesso" e o PO renomeou depois. Os DOIS nomes contam como
 * "já existe": procurar só o nome novo faria esta etapa recriar o antigo numa
 * planilha que ainda não passou pela troca de nomes — e procurar só o antigo
 * o recriaria em toda atualização depois da troca.
 */
function criarOStatusSemSucesso_(pulados) {
  var feito = [];
  var ret = lerRegistros_('CANAIS').filter(function (canal) {
    return normalizarParaComparar_(canal.Aba) === 'baseret';
  })[0];
  if (!ret) return feito;

  var doCanal = converterParaIdentificador_(ret.Id);
  var jaExiste = false;
  var ultimaOrdem = 0;
  lerRegistros_('CATALOGO').forEach(function (item) {
    if (normalizarParaComparar_(item.Tipo) !== 'status') return;
    if (converterParaIdentificador_(item.CanalId) !== doCanal) return;
    ultimaOrdem = Math.max(ultimaOrdem, Number(item.Ordem) || 0);
    // `normalizarParaComparar_` tira o espaço também: "Sem sucesso" vira
    // "semsucesso". Comparar com 'sem sucesso' nunca casaria, e o status
    // nasceria de novo a cada atualização — foi o que aconteceu na primeira
    // versão, e quem pegou foi o teste de rodar duas vezes.
    var nome = normalizarParaComparar_(item.Nome);
    if (nome === normalizarParaComparar_('Sem sucesso')
      || nome === normalizarParaComparar_('Sem sucesso de contato')) jaExiste = true;
  });

  if (jaExiste) {
    pulados.push('o status "Sem sucesso de contato" já existe na RET');
    return feito;
  }

  // Sem coluna de carimbo: o PO não pediu data para este status. Final, sim:
  // é um dos desfechos que ele listou.
  inserirRegistro_('CATALOGO', novoItemDeCatalogo_('STATUS', ret.Id,
    'Sem sucesso de contato', ultimaOrdem + 1, 'atencao', '', true));
  esquecerEstruturaLida_();
  feito.push('RET: status "Sem sucesso de contato" criado, em laranja');
  return feito;
}

/**
 * Os status da RET e da Mesa Diamante com os NOMES DO PO, e quais FECHAM o
 * caso.
 *
 * Pedido do PO: "na RET não precisa ter a opção concluído pois não existe esse
 * status. Um caso concluído é cancelado, pago, não retido, retido ou sem
 * sucesso de contato (...) Na mesa temos concluído, concluído na mesa e sem
 * retorno. Do VG ainda vou resolver". E, perguntado: "exclui da planilha e
 * prepara para que ele altere no código que já tenho funcional".
 *
 * O VG fica de fora até o PO decidir.
 */
const RECC_STATUS_DO_PO = [
  {
    aba: 'BASE_RET',
    trocar: [['Não reteve', 'Não retido'], ['Reteve', 'Retido'],
      ['Sem sucesso', 'Sem sucesso de contato']],
    excluir: ['Concluído'],
    criar: [['Cancelado', 'ruim'], ['Pago', 'bom']],
    finais: ['Não retido', 'Retido', 'Sem sucesso de contato', 'Cancelado', 'Pago']
  },
  {
    aba: 'BASE_MESA',
    trocar: [['Concluído na célula', 'Concluído na mesa']],
    // O cartão da Produtividade tem o nome no PLURAL — "Concluídos na
    // célula" — e por isso não é achado pelo nome do status. Vai declarado.
    titulos: [['Concluídos na célula', 'Concluídos na mesa']],
    excluir: [],
    criar: [['Sem retorno', 'atencao']],
    finais: ['Concluído', 'Concluído na mesa', 'Sem retorno']
  }
];

/**
 * Aplica RECC_STATUS_DO_PO na planilha que já está em uso.
 *
 * TROCAR UM NOME É TROCAR EM QUATRO LUGARES, e esta etapa troca nos quatro:
 *
 *   1. o catálogo (Nome e, se ninguém tinha personalizado, o Rótulo);
 *   2. os CASOS já gravados na base — senão os antigos ficariam "fora da
 *      lista", sem cor e fora de toda conta;
 *   3. os cartões e gráficos que filtram por aquele status — o cartão
 *      "Reteve" da Produtividade pararia de contar no dia da troca, calado;
 *   4. as situações destacadas do gráfico de valor do canal.
 *
 * Trocar só o catálogo deixaria o sistema inteiro discordando de si mesmo, e
 * o número errado não daria erro nenhum.
 *
 * EXCLUIR apaga a linha do catálogo — "exclui da planilha", palavra do PO. Se
 * algum caso ainda estiver naquele status, ele NÃO é mexido: vai para a
 * "DECISÃO SUA" com a contagem, porque escolher o status novo de um caso é
 * decisão de quem conhece o caso.
 *
 * FINAL é marcado só onde a célula está EM BRANCO. Quem já escreveu NÃO num
 * deles escolheu, e rodar a atualização de novo não pode desfazer isso.
 *
 * RODAR DUAS VEZES NÃO MUDA NADA: na segunda, todo nome novo já existe, todo
 * excluído já sumiu e todo final já está marcado.
 */
function aplicarOsStatusDoPO_(pulados, paraVoce) {
  var feito = [];

  RECC_STATUS_DO_PO.forEach(function (regra) {
    var canal = lerRegistros_('CANAIS').filter(function (um) {
      return normalizarParaComparar_(um.Aba) === normalizarParaComparar_(regra.aba);
    })[0];
    if (!canal) {
      pulados.push('não há canal apontando para a ' + regra.aba);
      return;
    }
    var nomeDoCanal = String(canal.Nome);
    var doCanal = converterParaIdentificador_(canal.Id);

    function acharStatus(nome) {
      return lerRegistros_('CATALOGO').filter(function (item) {
        return normalizarParaComparar_(item.Tipo) === 'status'
          && converterParaIdentificador_(item.CanalId) === doCanal
          && normalizarParaComparar_(item.Nome) === normalizarParaComparar_(nome);
      })[0];
    }

    // 1. os nomes trocados, nos quatro lugares
    regra.trocar.forEach(function (par) {
      var antigo = par[0];
      var novo = par[1];
      if (acharStatus(novo)) {
        pulados.push(nomeDoCanal + ': o status "' + novo + '" já existe');
        return;
      }
      var item = acharStatus(antigo);
      if (!item) return;   // nem o antigo nem o novo: a etapa 3 cria, se for o caso

      var rotulo = String(item.Rotulo || '').trim();
      atualizarRegistro_('CATALOGO', item.__id, {
        Nome: novo,
        Rotulo: !rotulo || normalizarParaComparar_(rotulo) === normalizarParaComparar_(antigo)
          ? novo : rotulo
      });
      var casos = trocarStatusNosCasos_(canal, antigo, novo);
      var paineis = trocarStatusNosPaineis_(doCanal, antigo, novo, regra.titulos);
      trocarStatusNasDestacadas_(canal, antigo, novo);
      esquecerEstruturaLida_();
      feito.push(nomeDoCanal + ': "' + antigo + '" virou "' + novo + '" — no catálogo, em '
        + casos + ' caso(s) e em ' + paineis + ' cartão(ões)/gráfico(s)');
    });

    // 2. os que saem
    regra.excluir.forEach(function (nome) {
      var item = acharStatus(nome);
      if (!item) {
        pulados.push(nomeDoCanal + ': o status "' + nome + '" já não existe');
        return;
      }
      apagarRegistroDeVez_('CATALOGO', item.__id);
      trocarStatusNasDestacadas_(canal, nome, '');
      esquecerEstruturaLida_();
      feito.push(nomeDoCanal + ': status "' + nome + '" excluído do catálogo');

      var aindaNele = contarCasosNoStatus_(canal, nome);
      if (aindaNele) {
        paraVoce.push(nomeDoCanal + ': ' + aindaNele + ' caso(s) continuam com o status "'
          + nome + '", que saiu do catálogo. Eles aparecem como "fora da lista" até '
          + 'alguém escolher o status certo de cada um no Trabalho.');
      }
    });

    // 3. os que faltam, no fim da lista
    regra.criar.forEach(function (par) {
      if (acharStatus(par[0])) {
        pulados.push(nomeDoCanal + ': o status "' + par[0] + '" já existe');
        return;
      }
      var ultimaOrdem = 0;
      lerRegistros_('CATALOGO').forEach(function (item) {
        if (normalizarParaComparar_(item.Tipo) !== 'status') return;
        if (converterParaIdentificador_(item.CanalId) !== doCanal) return;
        ultimaOrdem = Math.max(ultimaOrdem, Number(item.Ordem) || 0);
      });
      inserirRegistro_('CATALOGO', novoItemDeCatalogo_('STATUS', canal.Id,
        par[0], ultimaOrdem + 1, par[1], '', true));
      esquecerEstruturaLida_();
      feito.push(nomeDoCanal + ': status "' + par[0] + '" criado');
    });

    // 4. o que fecha o caso
    var marcados = [];
    regra.finais.forEach(function (nome) {
      var item = acharStatus(nome);
      if (!item || String(item.Final === null || item.Final === undefined
        ? '' : item.Final).trim() !== '') return;
      atualizarRegistro_('CATALOGO', item.__id, { Final: true });
      marcados.push(nome);
    });
    esquecerEstruturaLida_();
    if (marcados.length) {
      feito.push(nomeDoCanal + ': status finais marcados — ' + marcados.join(', '));
    } else {
      pulados.push(nomeDoCanal + ': os status finais já estavam decididos');
    }
  });

  return feito;
}

/**
 * Troca o status nos casos já gravados do canal. Devolve quantos mudaram.
 *
 * Lê só a coluna do status e escreve só ela, e só se algo mudou: numa base de
 * 200 mil casos, reescrever a aba inteira para trocar uma palavra seria o
 * tipo de gravação que estoura o tempo do Apps Script no meio.
 */
function trocarStatusNosCasos_(canal, antigo, novo) {
  var aba = String(canal.Aba);
  var coluna = String(canal.ColunaDoStatus || '');
  var estrutura = estruturaDaAba_(aba);
  var posicao = coluna ? posicaoDaColuna_(estrutura, coluna) : -1;
  if (posicao < 0) return 0;

  var procurado = normalizarParaComparar_(antigo);
  var trocados = 0;
  var valores = lerColunaInteira_(aba, coluna).map(function (valor) {
    if (normalizarParaComparar_(valor) !== procurado) return [valor];
    trocados++;
    return [novo];
  });
  if (trocados) {
    estrutura.aba.getRange(2, posicao + 1, valores.length, 1).setValues(valores);
    esquecerEstruturaLida_(aba);
  }
  return trocados;
}

/** Quantos casos do canal estão num status. */
function contarCasosNoStatus_(canal, nome) {
  var coluna = String(canal.ColunaDoStatus || '');
  if (!coluna || posicaoDaColuna_(estruturaDaAba_(String(canal.Aba)), coluna) < 0) return 0;
  var procurado = normalizarParaComparar_(nome);
  return lerColunaInteira_(String(canal.Aba), coluna).filter(function (valor) {
    return normalizarParaComparar_(valor) === procurado;
  }).length;
}

/**
 * Troca o status nos cartões e gráficos do canal: no filtro, que é o que conta,
 * e no título, quando o título era o próprio nome do status ou um dos
 * `titulos` declarados na regra (o plural de um cartão, por exemplo).
 */
function trocarStatusNosPaineis_(doCanal, antigo, novo, titulos) {
  var procurado = normalizarParaComparar_(antigo);
  var titulosTrocados = {};
  (titulos || []).forEach(function (par) {
    titulosTrocados[normalizarParaComparar_(par[0])] = par[1];
  });
  var trocados = 0;
  lerRegistros_('PAINEIS').forEach(function (painel) {
    if (converterParaIdentificador_(painel.CanalId) !== doCanal) return;
    var mudanca = {};
    var titulo = normalizarParaComparar_(painel.Titulo);
    if (normalizarParaComparar_(painel.Filtro) === procurado) mudanca.Filtro = novo;
    if (titulo === procurado) mudanca.Titulo = novo;
    else if (titulosTrocados[titulo]) mudanca.Titulo = titulosTrocados[titulo];
    if (!Object.keys(mudanca).length) return;
    atualizarRegistro_('PAINEIS', painel.__id, mudanca);
    trocados++;
  });
  return trocados;
}

/**
 * Troca (ou tira, com `novo` vazio) um status da lista de situações destacadas
 * do gráfico de valor do canal — a lista é texto separado por vírgula.
 */
function trocarStatusNasDestacadas_(canal, antigo, novo) {
  var lista = String(canal.SituacoesDestacadas || '').trim();
  if (!lista) return;
  var procurado = normalizarParaComparar_(antigo);
  var mexeu = false;
  var nova = lista.split(',').map(function (nome) { return nome.trim(); })
    .map(function (nome) {
      if (normalizarParaComparar_(nome) !== procurado) return nome;
      mexeu = true;
      return novo;
    })
    .filter(function (nome) { return nome !== ''; });
  if (!mexeu) return;
  canal.SituacoesDestacadas = nova.join(', ');
  atualizarRegistro_('CANAIS', canal.Id, { SituacoesDestacadas: canal.SituacoesDestacadas });
}

/**
 * Os grupos da fila que o PO pediu, como estavam e como ficam.
 *
 * "Na aba trabalho em dados da proposta tire do destaque o protocolo pois não
 * é usado e substitua pelo cod da proposta e proposta e na coluna de dados
 * cadastrais inclua também o telefone e deixe o em destaque" — e, na Mesa, o
 * título do e-mail em destaque. Depois, no VG: "deixe em destaque o período de
 * vigência". O primeiro item de cada grupo é o destaque.
 */
const RECC_FILA_DO_PO = [
  { aba: 'BASE_RET', grupo: 'Dados da proposta',
    de: 'protocolo, número da proposta, Num_apolice, produto',
    para: 'Código origem da proposta + número da proposta, Num_apolice, produto' },
  { aba: 'BASE_RET', grupo: 'Dados cadastrais',
    de: 'nome do cliente, CPF, e-mail',
    para: 'telefones de contato, nome do cliente, CPF, e-mail' },
  { aba: 'BASE_MESA', grupo: 'Dados do caso',
    de: 'Ramo, Assunto',
    para: 'Título do e-mail, Ramo, Assunto' },
  // VG: os meses de vigência em destaque, com a cor das três faixas.
  { aba: 'BASE_VG', grupo: 'Vigência',
    de: 'Início da vigência, Meses de vigência',
    para: 'Meses de vigência, Início da vigência' }
];

/**
 * Aplica RECC_FILA_DO_PO na planilha em uso, grupo por grupo.
 *
 * TROCA SÓ O GRUPO QUE ESTÁ COMO A INSTALAÇÃO DEIXOU. As colunas da fila são
 * editáveis em Configurações › Canais de trabalho, e um grupo que alguém já reescreveu foi
 * reescrito de propósito: passar por cima seria desfazer o trabalho de alguém
 * sem avisar. Esse vai para a "DECISÃO SUA", com o texto pronto para colar.
 *
 * Os outros grupos e o título do grupo ficam exatamente como estão.
 */
function ajustarAsColunasDaFila_(pulados, paraVoce) {
  var feito = [];
  function comoLista(texto) {
    return String(texto || '').split(',').map(function (nome) {
      return normalizarParaComparar_(nome);
    }).filter(function (nome) { return nome !== ''; }).join(',');
  }

  RECC_FILA_DO_PO.forEach(function (regra) {
    var canal = lerRegistros_('CANAIS').filter(function (um) {
      return normalizarParaComparar_(um.Aba) === normalizarParaComparar_(regra.aba);
    })[0];
    if (!canal) {
      pulados.push('não há canal apontando para a ' + regra.aba);
      return;
    }
    var nome = String(canal.Nome);
    var pedido = '"' + regra.grupo + ': ' + regra.para + '"';

    var pedacos = String(canal.ColunasDaFila || '').split(';');
    var onde = -1;
    pedacos.forEach(function (pedaco, i) {
      var corte = pedaco.indexOf(':');
      if (corte > 0 && normalizarParaComparar_(pedaco.substring(0, corte))
        === normalizarParaComparar_(regra.grupo)) onde = i;
    });
    if (onde < 0) {
      paraVoce.push(nome + ': a fila não tem o grupo "' + regra.grupo + '". Para '
        + 'ficar como o PO pediu, acrescente em Configurações › Canais de trabalho '
        + '› Colunas da fila: ' + pedido + '.');
      return;
    }

    var corte = pedacos[onde].indexOf(':');
    var titulo = pedacos[onde].substring(0, corte).trim();
    var lista = pedacos[onde].substring(corte + 1);
    if (comoLista(lista) === comoLista(regra.para)) {
      pulados.push(nome + ': o grupo "' + regra.grupo + '" da fila já está como pedido');
      return;
    }
    if (comoLista(lista) !== comoLista(regra.de)) {
      paraVoce.push(nome + ': o grupo "' + regra.grupo + '" da fila foi personalizado '
        + '("' + lista.trim() + '") e ficou como está. Para ficar como o PO pediu, '
        + 'escreva em Configurações › Canais de trabalho › Colunas da fila: '
        + pedido + '.');
      return;
    }

    pedacos[onde] = titulo + ': ' + regra.para;
    atualizarRegistro_('CANAIS', canal.Id, {
      ColunasDaFila: pedacos.map(function (pedaco) { return pedaco.trim(); })
        .filter(function (pedaco) { return pedaco !== ''; }).join('; ')
    });
    esquecerEstruturaLida_();
    feito.push(nome + ': fila — "' + regra.grupo + '" agora abre com '
      + regra.para.split(',')[0].trim());
  });
  return feito;
}

/**
 * O campo CPF da Mesa Diamante passa a aceitar CNPJ — na planilha em uso.
 *
 * Só se a máscara ainda for a da instalação. Máscara personalizada foi
 * escolhida por alguém, e vai para a "DECISÃO SUA" com o valor a usar. O
 * rótulo vira "CPF ou CNPJ" só se ainda for "CPF": rótulo reescrito também foi
 * escolha de alguém.
 */
/**
 * O SLA da Mesa Diamante na planilha em uso: 6 horas úteis, das 08:15 às
 * 18:30, pedido do PO.
 *
 * As colunas nascem vazias, e vazio é "sem SLA" — criar a coluna sozinha
 * deixaria a Mesa sem selo, e o pedido valeria só para quem instalasse do
 * zero — a mesma lição da conferência de bloqueio da Mesa, logo abaixo. Por
 * isso preenche.
 *
 * SÓ PREENCHE O QUE ESTÁ EM BRANCO: SLA que alguém já escreveu foi escolhido.
 */
function ligarOSlaDaMesa_(pulados) {
  var feito = [];
  var mesa = lerRegistros_('CANAIS').filter(function (canal) {
    return normalizarParaComparar_(canal.Aba) === 'basemesa';
  })[0];
  if (!mesa) {
    pulados.push('não há canal apontando para a BASE_MESA');
    return feito;
  }
  if (String(mesa.SlaHorasUteis === undefined ? '' : mesa.SlaHorasUteis).trim()) {
    pulados.push('a Mesa já tem SLA declarado (' + mesa.SlaHorasUteis + ' horas úteis)');
    return feito;
  }
  // A primeira resposta mora em "Data resposta" e "Hora resposta" — só se a
  // base da Mesa tiver as duas com esse nome. Coluna que não existe não é
  // apontada: o diagnóstico reprovaria o canal.
  var estruturaDaMesa = estruturaDaAba_(String(mesa.Aba));
  function seExistir(cabecalho) {
    return posicaoDaColuna_(estruturaDaMesa, cabecalho) >= 0 ? cabecalho : '';
  }
  atualizarRegistro_('CANAIS', mesa.Id, {
    SlaHorasUteis: 6,
    InicioDoExpediente: String(mesa.InicioDoExpediente || '').trim() || '08:15',
    FimDoExpediente: String(mesa.FimDoExpediente || '').trim() || '18:30',
    ColunaDaPrimeiraResposta: String(mesa.ColunaDaPrimeiraResposta || '').trim()
      || seExistir('Data resposta'),
    ColunaDaHoraDaPrimeiraResposta: String(mesa.ColunaDaHoraDaPrimeiraResposta || '').trim()
      || seExistir('Hora resposta')
  });
  esquecerEstruturaLida_('CANAIS');
  feito.push('Mesa Diamante: SLA de 6 horas úteis, das 08:15 às 18:30, de segunda a sexta, '
    + 'até a primeira resposta');
  return feito;
}

function aceitarCnpjNaMesa_(pulados, paraVoce) {
  var feito = [];
  var novaMascara = '000.000.000-00|00.000.000/0000-00';
  var mesa = lerRegistros_('CANAIS').filter(function (canal) {
    return normalizarParaComparar_(canal.Aba) === 'basemesa';
  })[0];
  if (!mesa) {
    pulados.push('não há canal apontando para a BASE_MESA');
    return feito;
  }
  var campo = lerRegistros_('CAMPOS').filter(function (um) {
    return converterParaIdentificador_(um.CanalId) === converterParaIdentificador_(mesa.Id)
      && normalizarParaComparar_(um.ChaveTecnica) === 'documentocpf';
  })[0];
  if (!campo) {
    pulados.push('a Mesa Diamante não tem o campo do CPF');
    return feito;
  }

  var mascara = String(campo.Mascara || '').trim();
  if (mascara === novaMascara) {
    pulados.push('o campo CPF da Mesa Diamante já aceita CNPJ');
    return feito;
  }
  if (mascara && mascara !== '000.000.000-00') {
    paraVoce.push('Mesa Diamante: o campo CPF tem uma máscara personalizada ("'
      + mascara + '") e ficou como está. Para aceitar CNPJ, use em Configurações › '
      + 'Cadastrar Caso a máscara ' + novaMascara + '.');
    return feito;
  }

  var mudanca = { Mascara: novaMascara };
  var rotulo = String(campo.Rotulo || '').trim();
  if (!rotulo || normalizarParaComparar_(rotulo) === 'cpf') mudanca.Rotulo = 'CPF ou CNPJ';
  atualizarRegistro_('CAMPOS', campo.__id, mudanca);
  esquecerEstruturaLida_();
  feito.push('Mesa Diamante: o campo do CPF aceita CNPJ'
    + (mudanca.Rotulo ? ', com o nome "CPF ou CNPJ"' : ''));
  return feito;
}

/**
 * Faz a proposta e a apólice virarem um campo só, que grava em pedaços.
 *
 * A LISTA DE QUAIS CAMPOS vem de `RECC_PADRAO_POR_ABA`, a mesma que o
 * instalador usa. Escrevê-la aqui de novo faria a instalação nova e a
 * migração divergirem no dia em que alguém mexesse só numa das duas — e aí o
 * PO teria duas planilhas com formulários diferentes e nenhuma explicação.
 *
 * Esta é a única parte da atualização que MEXE em CAMPOS, e mexe porque é
 * justamente o que foi pedido. Tudo o que ela faz se desfaz em Configurações ›
 * Cadastrar Caso, e o laudo diz campo por campo o que mudou.
 */
function ligarAPropostaEAApoliceEmPedacos_(pulados) {
  var feito = [];

  // As abas são as dos CANAIS que existem, e não uma lista escrita aqui:
  // assim um canal criado pela tela, apontando para uma base com as mesmas
  // colunas, também é atendido.
  lerRegistros_('CANAIS').forEach(function (canal) {
    var nomeDaAba = String(canal.Aba || '').trim();
    if (!nomeDaAba) return;
    if (!planilhaAtiva_().getSheetByName(nomeDaAba)) return;

    // A MESMA precedência do instalador: o que vale para ESTA aba vence o que
    // vale para todas. Ver camposDoFormularioDaBase_, que lê os dois na mesma
    // ordem — ler diferente aqui faria a migração e a instalação divergirem.
    var daAba = {};
    Object.keys(RECC_PADRAO_DO_FORMULARIO).forEach(function (chave) {
      daAba[chave] = RECC_PADRAO_DO_FORMULARIO[chave];
    });
    var soDesta = RECC_PADRAO_POR_ABA[nomeDaAba] || {};
    Object.keys(soDesta).forEach(function (chave) {
      daAba[chave] = soDesta[chave];
    });

    var estrutura = estruturaDaAba_(nomeDaAba);

    Object.keys(daAba).forEach(function (chave) {
      var padrao = daAba[chave];
      if (!padrao.partirEm || !padrao.partirEm.colunas) return;

      /*
       * O CAMPO PRIMEIRO, e em silêncio quando ele não existe.
       *
       * `RECC_PADRAO_DO_FORMULARIO` vale para TODAS as bases, então a regra da
       * proposta é oferecida também à Mesa Diamante e ao VG — que não têm
       * coluna de proposta nenhuma. Reclamar disso encheria o laudo de seis
       * linhas que não querem dizer nada, e o PO pararia de ler o laudo.
       */
      var hospede = camposDaAbaPorChave_(nomeDaAba)[chave];
      if (!hospede) return;

      // Sem TODAS as colunas de destino, não liga: o campo aceitaria o valor
      // inteiro e jogaria um pedaço no vazio, sem erro nenhum. Aqui o aviso
      // vale, porque o campo existe e deixou de funcionar como devia.
      var faltando = padrao.partirEm.colunas.filter(function (cabecalho) {
        return posicaoDaColuna_(estrutura, cabecalho) < 0;
      });
      if (faltando.length) {
        pulados.push(nomeDaAba + '.' + chave + ': faltam as colunas '
          + faltando.join(', ') + ' — o campo continua como estava');
        return;
      }

      var configuracao = lerConfiguracaoDoCampo_(hospede);
      if (configuracao.partirEm) {
        pulados.push(nomeDaAba + '.' + chave + ' já parte em colunas');
        return;
      }
      configuracao.partirEm = padrao.partirEm;
      if (padrao.largura) configuracao.largura = padrao.largura;

      atualizarRegistro_('CAMPOS', hospede.__id, {
        Rotulo: padrao.rotulo || hospede.Rotulo,
        Descricao: padrao.descricao || hospede.Descricao,
        TipoCampo: padrao.tipoCampo || hospede.TipoCampo,
        Ativo: 'SIM',
        Configuracao: JSON.stringify(configuracao)
      });
      feito.push(nomeDaAba + ': "' + (padrao.rotulo || chave) + '" passa a ser '
        + 'um campo só, gravando em ' + padrao.partirEm.colunas.join(' + '));

      // E os campos das OUTRAS colunas do mesmo valor saem do formulário: o
      // pedaço deles vem deste campo agora. A coluna continua recebendo.
      padrao.partirEm.colunas.forEach(function (cabecalho) {
        if (normalizarParaComparar_(cabecalho)
          === normalizarParaComparar_(hospede.Cabecalho)) return;
        var companheiro = camposDaAbaPorCabecalho_(nomeDaAba)[
          normalizarParaComparar_(cabecalho)];
        if (!companheiro) return;
        if (normalizarParaComparar_(companheiro.Ativo) !== 'sim') return;
        atualizarRegistro_('CAMPOS', companheiro.__id, { Ativo: 'NAO' });
        feito.push(nomeDaAba + ': campo "' + companheiro.Rotulo + '" saiu do '
          + 'formulário — a coluna continua sendo gravada');
      });

      esquecerEstruturaLida_();
    });
  });

  return feito;
}

/*
 * ETAPA 49, pedido do PO: "remova do contrato a coluna agente da central. Não
 * estamos usando; remova também a coluna relacionamento. A coluna grupo".
 * Na planilha em uso a coluna FICA, com o que estiver nela — apagar coluna com
 * dado nunca é decisão de migração (o recado de "o que sobrou" avisa). O que
 * sai é o CAMPO, do formulário: desligado, e não apagado, para voltar com um
 * clique em Configurações › Cadastrar Caso. Roda uma vez só: quem religar o
 * campo depois não o vê desligado de novo.
 */
const RECC_COLUNAS_QUE_SAIRAM_DA_RET = ['grupo', 'agente da central', 'relacionamento'];
const RECC_CHAVE_DAS_COLUNAS_QUE_SAIRAM_DA_RET = 'MIGRACAO.COLUNAS_FORA_DA_RET';

function tirarDoFormularioOQueSaiuDaRet_(pulados) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('CAMPOS') || !planilhaAtiva_().getSheetByName('CONFIG')) {
    pulados.push('os campos que saíram da RET: as abas ainda não existem');
    return feito;
  }
  if (String(valorDaConfiguracao_(RECC_CHAVE_DAS_COLUNAS_QUE_SAIRAM_DA_RET, '') || '').trim()) {
    pulados.push('grupo, agente da central e relacionamento já saíram do formulário da RET');
    return feito;
  }
  var sairam = RECC_COLUNAS_QUE_SAIRAM_DA_RET.map(normalizarParaComparar_);
  // Todos os campos da coluna, e não só o primeiro: uma planilha antiga pode
  // ter dois para o mesmo cabeçalho.
  lerRegistros_('CAMPOS').forEach(function (campo) {
    if (normalizarParaComparar_(campo.Aba) !== 'baseret') return;
    if (sairam.indexOf(normalizarParaComparar_(campo.Cabecalho)) < 0) return;
    if (normalizarParaComparar_(campo.Ativo) !== 'sim') return;
    atualizarRegistro_('CAMPOS', campo.__id, { Ativo: 'NAO' });
    feito.push('RET: o campo "' + (campo.Rotulo || campo.Cabecalho) + '" saiu do formulário — a '
      + 'coluna continua na planilha, com o que estava nela');
  });
  gravarConfiguracao_(RECC_CHAVE_DAS_COLUNAS_QUE_SAIRAM_DA_RET, 'Etapa 49 — '
    + formatarData_(new Date(), 'dd/MM/yyyy HH:mm'));
  return feito;
}

/*
 * ETAPA 52, pedido do PO: "a aba Minha Performance não será mais necessária.
 * Readeque o sistema". A tela saiu; o que sobra numa planilha em uso é a marca
 * dela dentro de cada NÍVEL DE ACESSO (a lista de telas que o nível abre). Sem
 * efeito nenhum — o menu só mostra o que existe —, mas a configuração ficaria
 * com uma tela que não há mais. Tirada uma vez só, com o nível dizendo qual era.
 * A coluna CANAIS.MetaMensalPorPessoa (a barra de progresso dela) fica na
 * planilha, com o dado: ver "o que sobrou", acima.
 */
const RECC_TELA_QUE_SAIU = 'minhaPerformance';
const RECC_CHAVE_DA_TELA_QUE_SAIU = 'MIGRACAO.SEM_MINHA_PERFORMANCE';

function tirarAMinhaPerformanceDosNiveis_(pulados) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('CATALOGO') || !planilhaAtiva_().getSheetByName('CONFIG')) {
    pulados.push('a Minha Performance dos níveis: as abas ainda não existem');
    return feito;
  }
  if (String(valorDaConfiguracao_(RECC_CHAVE_DA_TELA_QUE_SAIU, '') || '').trim()) {
    pulados.push('a Minha Performance já saiu dos níveis de acesso');
    return feito;
  }
  lerRegistros_('CATALOGO').forEach(function (item) {
    if (normalizarParaComparar_(item.Tipo) !== 'nivelacesso') return;
    var configuracao;
    try { configuracao = JSON.parse(String(item.Configuracao || '{}')); } catch (erro) { return; }
    if (!configuracao || !Array.isArray(configuracao.telas)) return;
    if (configuracao.telas.indexOf(RECC_TELA_QUE_SAIU) < 0) return;
    configuracao.telas = configuracao.telas.filter(function (tela) {
      return tela !== RECC_TELA_QUE_SAIU;
    });
    atualizarRegistro_('CATALOGO', item.__id, { Configuracao: JSON.stringify(configuracao) });
    feito.push('Nível "' + (item.Rotulo || item.Nome) + '": a Minha Performance saiu das telas '
      + 'que ele abre (a tela deixou de existir)');
  });
  gravarConfiguracao_(RECC_CHAVE_DA_TELA_QUE_SAIU, 'Etapa 52 — '
    + formatarData_(new Date(), 'dd/MM/yyyy HH:mm'));
  return feito;
}

/*
 * A TELA INICIAL SAIU (Etapa 68, pedido do PO: "vai deixar minha operação
 * confusa"). Quem rodou o atualizarPGO da Etapa 67 tem a tela nos níveis de
 * acesso; aqui ela sai deles. Sem marca na CONFIG: a tela não existe mais, então
 * ninguém a liga de novo, e rodar outra vez não acha nada para tirar.
 */
function tirarATelaInicialDosNiveis_(pulados) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('CATALOGO')) {
    pulados.push('a tela inicial dos níveis: a aba CATALOGO ainda não existe');
    return feito;
  }
  lerRegistros_('CATALOGO').forEach(function (item) {
    if (normalizarParaComparar_(item.Tipo) !== 'nivelacesso') return;
    var configuracao;
    try { configuracao = JSON.parse(String(item.Configuracao || '{}')); } catch (erro) { return; }
    if (!configuracao || !Array.isArray(configuracao.telas)) return;
    if (configuracao.telas.indexOf('inicio') < 0) return;
    configuracao.telas = configuracao.telas.filter(function (tela) { return tela !== 'inicio'; });
    atualizarRegistro_('CATALOGO', item.__id, { Configuracao: JSON.stringify(configuracao) });
    feito.push('Nível "' + (item.Rotulo || item.Nome) + '": a tela inicial saiu das telas que ele '
      + 'abre (a tela deixou de existir; o sistema volta a abrir no Trabalho)');
  });
  if (!feito.length) pulados.push('nenhum nível de acesso tinha a tela inicial');
  return feito;
}

/** Os campos de uma aba, indexados pela chave técnica. */
function camposDaAbaPorChave_(nomeDaAba) {
  var porChave = {};
  lerRegistros_('CAMPOS').forEach(function (campo) {
    if (normalizarParaComparar_(campo.Aba) !== normalizarParaComparar_(nomeDaAba)) return;
    porChave[String(campo.ChaveTecnica)] = campo;
  });
  return porChave;
}

/** Os campos de uma aba, indexados pelo cabeçalho normalizado. */
function camposDaAbaPorCabecalho_(nomeDaAba) {
  var porCabecalho = {};
  lerRegistros_('CAMPOS').forEach(function (campo) {
    if (normalizarParaComparar_(campo.Aba) !== normalizarParaComparar_(nomeDaAba)) return;
    porCabecalho[normalizarParaComparar_(campo.Cabecalho)] = campo;
  });
  return porCabecalho;
}

/**
 * ----------------------------------------------------------------------------
 * A MIGRAÇÃO DE QUEM JÁ TEM O PGO INSTALADO
 * ----------------------------------------------------------------------------
 * Rode `migrarParaCanais()` UMA vez, no editor do Apps Script, sobre uma
 * planilha que já tem dado. Ela NÃO apaga nada.
 *
 * POR QUE ELA EXISTE. Numa rodada, "mesa" virou "canal" em todo o sistema, e
 * a aba CANAIS — que guardava CORRETORAS — cedeu o nome. Uma instalação feita
 * antes disso continua com as abas antigas, e o código novo procura as novas:
 * o sistema abre, mas sem canal nenhum, e o Trabalho nasce vazio.
 *
 * O `instalarRECC()` não serve aqui: ele recusa rodar sobre planilha com dado,
 * de propósito. Sem esta função, a única saída seria apagar tudo e recomeçar —
 * e quem já cadastrou usuários e casos perderia os dois.
 *
 * O QUE ELA FAZ, e só isso: renomeia as duas abas, renomeia a coluna que
 * mudou de nome e acrescenta as colunas novas do contrato.
 *
 * O QUE ELA NÃO FAZ, de propósito: não mexe em CAMPOS, PAINEIS nem CATALOGO
 * além do nome da coluna. O formulário, os cartões e as listas ganharam
 * padrões novos, mas a sua instalação pode ter sido ajustada à mão — e
 * sobrescrever ajuste de configuração é perder trabalho em silêncio. Para
 * pegar os padrões novos, use Configurações, ou reinstale numa planilha vazia.
 *
 * É SEGURO RODAR DE NOVO: cada passo confere antes de agir, e uma segunda
 * execução não faz nada.
 * ----------------------------------------------------------------------------
 */
function migrarParaCanais() {
  exigirPortaDoEditor_('migrarParaCanais');
  var migracao = migrarParaCanais_();
  var recado = laudoDaAtualizacao_('MIGRAÇÃO PARA CANAIS', migracao.feito,
    migracao.pulados, []);
  Logger.log(recado);
  return recado;
}

/** O trabalho de `migrarParaCanais`, sem o laudo: o atualizarPGO junta ao dele. */
function migrarParaCanais_() {
  var planilha = planilhaAtiva_();
  var feito = [];
  var pulados = [];

  // --- 1. as abas, NESTA ORDEM -------------------------------------------
  // CANAIS (corretoras) tem de sair do caminho ANTES de MESAS assumir o nome.
  // Invertendo, a segunda renomeação encontraria o nome ocupado — e o Sheets
  // aceitaria criar "CANAIS 2", deixando duas abas parecidas e nenhuma certa.
  var corretoras = planilha.getSheetByName('CANAIS');
  var mesas = planilha.getSheetByName('MESAS');

  // Só é a aba de corretoras se tiver a cara dela: uma instalação já migrada
  // tem uma CANAIS que é de canais, e renomeá-la seria desfazer a migração.
  // GUARDA O QUE FOI RENOMEADO DE VERDADE. O passo 3, das sequências, depende
  // disto — ver o comentário grande lá embaixo, que conta o estrago.
  var renomeouCorretoras = false;
  var renomeouCanais = false;

  if (corretoras && !planilha.getSheetByName('CORRETORAS')
    && ehAAbaDeCorretoras_(corretoras)) {
    corretoras.setName('CORRETORAS');
    renomeouCorretoras = true;
    feito.push('aba CANAIS (corretoras) renomeada para CORRETORAS');
  } else if (planilha.getSheetByName('CORRETORAS')) {
    pulados.push('CORRETORAS já existe');
  }

  if (mesas && !planilha.getSheetByName('CANAIS')) {
    mesas.setName('CANAIS');
    renomeouCanais = true;
    feito.push('aba MESAS renomeada para CANAIS');
  } else if (!mesas) {
    pulados.push('MESAS não existe (já migrada?)');
  }

  esquecerEstruturaLida_();

  // --- 2. a coluna que mudou de nome -------------------------------------
  ['USUARIOS', 'CAMPOS', 'PAINEIS', 'ANALISES', 'CATALOGO'].forEach(function (nome) {
    var aba = planilha.getSheetByName(nome);
    if (!aba) return;
    var cabecalhos = aba.getRange(1, 1, 1, aba.getMaxColumns()).getValues()[0];
    for (var i = 0; i < cabecalhos.length; i++) {
      if (normalizarParaComparar_(cabecalhos[i]) === 'mesaid') {
        // Só o CABEÇALHO muda. Os Ids gravados nas linhas continuam os
        // mesmos — é a mesma coluna, com outro nome.
        aba.getRange(1, i + 1).setValue('CanalId');
        feito.push(nome + '.MesaId renomeada para CanalId');
        return;
      }
    }
  });

  esquecerEstruturaLida_();

  // --- 3. AS SEQUÊNCIAS DE Id, que carregam o nome da aba ----------------
  //
  // Este é o passo que não pode faltar, e é o menos óbvio de todos.
  //
  // A sequência de cada aba mora no PropertiesService sob a chave
  // RECC_SEQ_<NOME DA ABA>. Ao renomear a aba, a chave antiga fica órfã e a
  // nova não existe — então a sequência recomeça do zero e a próxima gravação
  // REEMITE UM Id JÁ EM USO.
  //
  // Foi exatamente isso que custou 4.328 colisões no PGO 5.x. Aqui o
  // diagnóstico pega ("a sequência está ABAIXO do maior Id gravado"), mas
  // pegar depois de gravar é tarde: o Id duplicado já está na planilha.
  //
  // A ordem é a mesma das abas, e pelo mesmo motivo: CANAIS precisa ceder a
  // chave antes de MESAS assumi-la.
  //
  // SÓ MOVE A SEQUÊNCIA DA ABA QUE FOI RENOMEADA DE VERDADE.
  //
  // Sem esta condição o passo rodava sempre — inclusive numa planilha JÁ
  // migrada, que é a de quem só está atualizando o código. E aí ele fazia o
  // oposto do que existe para evitar: copiava RECC_SEQ_CANAIS (a sequência
  // dos CANAIS, em 2 ou 3) por cima de RECC_SEQ_CORRETORAS (em 139) e
  // apagava a dos canais. A próxima corretora cadastrada nasceria com o Id 3,
  // que já existe.
  //
  // Achado ensaiando a atualização numa planilha cheia, antes de a equipe
  // rodar. O diagnóstico pegava depois — "a sequência está ABAIXO do maior Id
  // gravado" —, mas pegar depois de gravar é tarde.
  var propriedades = PropertiesService.getScriptProperties();
  [['CANAIS', 'CORRETORAS', renomeouCorretoras],
   ['MESAS', 'CANAIS', renomeouCanais]].forEach(function (trio) {
    var chaveVelha = RECC_PREFIXO_DA_SEQUENCIA + trio[0];
    var chaveNova = RECC_PREFIXO_DA_SEQUENCIA + trio[1];

    if (!trio[2]) {
      pulados.push('a aba ' + trio[0] + ' não foi renomeada agora, então a '
        + 'sequência ' + chaveVelha + ' fica onde está');
      return;
    }

    var valor = propriedades.getProperty(chaveVelha);
    if (valor === null || valor === undefined) {
      pulados.push('sequência ' + chaveVelha + ' não existe');
      return;
    }
    propriedades.setProperty(chaveNova, valor);
    propriedades.deleteProperty(chaveVelha);
    feito.push('sequência ' + chaveVelha + ' virou ' + chaveNova
      + ' (em ' + valor + ')');
  });

  // --- 4. as colunas novas do contrato -----------------------------------
  [['CORRETORAS', 'Consultor', 'texto'],
   ['CATALOGO', 'ColunaDeCarimbo', 'texto'],
   ['BASE_RET', 'nome de quem transferiu', 'texto']].forEach(function (par) {
    var aba = planilha.getSheetByName(par[0]);
    if (!aba) { pulados.push('aba ' + par[0] + ' não existe'); return; }
    if (posicaoDaColuna_(estruturaDaAba_(par[0]), par[1]) >= 0) {
      pulados.push(par[0] + '.' + par[1] + ' já existe');
      return;
    }
    adicionarColuna_(par[0], par[1], par[2]);
    feito.push(par[0] + '.' + par[1] + ' criada');
  });

  esquecerEstruturaLida_();

  return { feito: feito, pulados: pulados };
}

/**
 * Como o laudo junta as conferências parecidas numa linha só: o padrão do
 * texto, o nome do grupo e o item que entra na lista. O que não casa com
 * nenhum padrão aparece como veio.
 */
var RECC_GRUPOS_DO_LAUDO = [
  [/^([A-Z][A-Z0-9_]*)\.(.+) já existe$/,
    function (m) { return m[1] + ' já tinha'; }, function (m) { return m[2]; }],
  [/^([A-Z][A-Z0-9_]*)\.(.+) já não existe$/,
    function (m) { return m[1] + ' já não tinha'; }, function (m) { return m[2]; }],
  [/^([A-Z][A-Z0-9_]*)\.(.+) já parte em colunas$/,
    function (m) { return m[1] + ' já partia em colunas'; }, function (m) { return m[2]; }],
  [/^(.+): o status "(.+)" já existe$/,
    function (m) { return m[1] + ' já tinha os status'; }, function (m) { return m[2]; }],
  [/^o status "(.+)" já existe na (.+)$/,
    function (m) { return m[2] + ' já tinha os status'; }, function (m) { return m[1]; }],
  [/^(.+): o status "(.+)" já não existe$/,
    function (m) { return m[1] + ' já não tinha os status'; }, function (m) { return m[2]; }],
  [/^(.+): o grupo "(.+)" da fila já está como pedido$/,
    function () { return 'Grupos da fila já como pedido'; },
    function (m) { return m[1] + ' › ' + m[2]; }],
  [/^a disponibilidade "(.+)" já existe$/,
    function () { return 'Disponibilidades que já existiam'; }, function (m) { return m[1]; }],
  [/^o canal (.+) já tem sinalizador$/,
    function () { return 'Canais que já tinham sinalizador'; }, function (m) { return m[1]; }]
];

/**
 * O laudo de uma atualização, na ordem em que ele é lido: o que MUDOU, o que
 * pede uma DECISÃO SUA e, por último, o que já estava em dia.
 *
 * "Já estava em dia" é a maior parte do texto e a que menos importa, então
 * vem no fim e AGRUPADA por aba — "CATALOGO já tinha: Id, Tipo, Nome…" numa
 * linha, e não treze linhas de "CATALOGO.Id já existe". Era assim antes: o
 * laudo do atualizarPGO trazia oitenta linhas iguais e, colado embaixo, o
 * laudo inteiro da migração de canais, com o seu próprio "Nada a fazer" e a
 * mesma frase final repetida.
 */
function laudoDaAtualizacao_(titulo, feito, pulados, paraVoce) {
  var grupos = {};
  var ordem = [];
  pulados.forEach(function (texto) {
    var regra = null;
    var achado = null;
    for (var i = 0; i < RECC_GRUPOS_DO_LAUDO.length && !achado; i++) {
      achado = RECC_GRUPOS_DO_LAUDO[i][0].exec(texto);
      if (achado) regra = RECC_GRUPOS_DO_LAUDO[i];
    }
    var chave = achado ? regra[1](achado) : texto;
    if (!grupos[chave]) { grupos[chave] = []; ordem.push(chave); }
    if (achado && grupos[chave].indexOf(regra[2](achado)) < 0) {
      grupos[chave].push(regra[2](achado));
    }
  });
  var emDia = ordem.map(function (chave) {
    return grupos[chave].length ? chave + ': ' + grupos[chave].join(', ') : chave;
  });

  return titulo + '\n\n'
    + (feito.length ? 'FEITO:\n  ' + feito.join('\n  ')
      : 'Nada a mudar: a planilha já estava em dia.')
    + (paraVoce.length ? '\n\nDECISÃO SUA:\n  ' + paraVoce.join('\n  ') : '')
    + (emDia.length ? '\n\nJÁ ESTAVA EM DIA (' + pulados.length + ' conferências):\n  '
      + emDia.join('\n  ') : '')
    + '\n\nPara conferir o sistema inteiro, rode diagnosticoRECC().';
}

/**
 * Esta aba é o cadastro de corretoras, e não o de canais?
 *
 * As duas se chamaram CANAIS em momentos diferentes. O que as distingue é a
 * coluna SUSEP: corretora tem, canal de atendimento não. Decidir pelo nome
 * seria decidir pelo que é ambíguo — e renomear a aba errada trocaria o
 * cadastro de canais pelo de corretoras, sem erro nenhum na hora.
 */
function ehAAbaDeCorretoras_(aba) {
  var cabecalhos = aba.getRange(1, 1, 1, aba.getMaxColumns()).getValues()[0];
  var temSusep = false;
  var temAba = false;
  cabecalhos.forEach(function (texto) {
    var chave = normalizarParaComparar_(texto);
    if (chave === 'susep') temSusep = true;
    if (chave === 'aba') temAba = true;
  });
  return temSusep && !temAba;
}

/**
 * NORMALIZAR BASE — para rodar no editor do Apps Script, sem parâmetro.
 *
 * Dá Id a toda linha que entrou direto na planilha sem ele, em todas as abas
 * do contrato que têm Id, e realinha cada sequência sem nunca baixá-la. Id
 * repetido ela aponta no laudo, e não corrige: apague o Id da linha que é a
 * cópia e rode de novo.
 *
 * Aba de outra planilha (a de cadastros) que não aceita escrita fica de fora,
 * com o motivo no laudo.
 */
function normalizarBase() {
  exigirPortaDoEditor_('normalizarBase');
  var linhas = [];
  nomesDasAbasDoContrato_().forEach(function (nomeDaAba) {
    var laudo;
    try {
      if (posicaoDaColuna_(estruturaDaAba_(nomeDaAba), 'Id') < 0) return;
      if (!abaDeForaAceitaEscrita_(nomeDaAba).aceita) {
        linhas.push(nomeDaAba + ': fica de fora — mora na planilha de cadastros, '
          + 'que não aceita escrita.');
        return;
      }
      laudo = normalizarIdentificadoresDaAba_(nomeDaAba);
    } catch (erro) {
      linhas.push(nomeDaAba + ': não deu — ' + erro.message);
      return;
    }
    linhas.push(nomeDaAba + ': ' + laudo.carimbados + ' Id(s) novo(s)'
      + (laudo.repetidos.length
        ? '; ' + laudo.repetidos.length + ' repetido(s) — '
          + algunsExemplos_(laudo.repetidos.map(function (um) {
            return 'linha ' + um.linha + ' (Id ' + um.id + ')';
          }))
        : ''));
  });
  var recado = 'normalizarBase()\n\n' + linhas.join('\n');
  Logger.log(recado);
  return recado;
}

function verificarEstruturaRECC() {
  exigirPortaDoEditor_('verificarEstruturaRECC');
  var laudo = conferirEstrutura_();
  var faltamArquivos = arquivosDeTelaQueFaltam_();
  var tudoCerto = laudo.ok && !faltamArquivos.length;
  var linhas = [tudoCerto ? 'ESTRUTURA OK' : 'ESTRUTURA INCOMPLETA', ''];

  laudo.abas.forEach(function (item) {
    if (!item.existe) {
      linhas.push('FALTA A ABA  ' + item.aba);
      return;
    }
    var estado = item.faltando.length ? 'FALTA COLUNA' : 'ok          ';
    linhas.push(estado + ' ' + item.aba + '  (' + item.linhas + ' linhas)');
    if (item.faltando.length) {
      linhas.push('             faltando: ' + item.faltando.join(' | '));
    }
    if (item.aMais.length) {
      linhas.push('             fora do contrato (respeitadas): ' +
        item.aMais.join(' | '));
    }
  });

  linhas.push('');
  if (faltamArquivos.length) {
    linhas.push('FALTAM ' + faltamArquivos.length + ' ARQUIVO(S) DE TELA:');
    faltamArquivos.forEach(function (nome) {
      linhas.push('             ' + nome + '   (copie Front-End/' + nome
        + '.html, e nomeie aqui como "' + nome + '")');
    });
    linhas.push('             Sem eles a página não carrega.');
  } else {
    linhas.push('ok           os arquivos de tela do Index estão todos aqui');
  }

  var orcamento = orcamentoDeCelulas_(planilhaAtiva_());
  linhas.push('');
  linhas.push('Células: ' + orcamento.usadas.toLocaleString('pt-BR') + ' de ' +
    RECC_TETO_DE_CELULAS.toLocaleString('pt-BR') + ' (' + orcamento.percentual + '%)');
  linhas.push('');
  linhas.push('Para a conferência completa, rode diagnosticoRECC().');

  var texto = linhas.join('\n');
  Logger.log(texto);
  return texto;
}

/**
 * Quanto do teto de 10 milhões de células a planilha já ocupa.
 * Conta a GRADE, não o preenchimento: célula vazia também pesa.
 */
function orcamentoDeCelulas_(planilha) {
  var usadas = 0;
  planilha.getSheets().forEach(function (aba) {
    usadas += aba.getMaxRows() * aba.getMaxColumns();
  });
  return {
    usadas: usadas,
    percentual: Math.round((usadas / RECC_TETO_DE_CELULAS) * 1000) / 10
  };
}

/* ############################################################################
   #
   #  SEÇÃO 2 de 2 · O LAUDO QUE RODA DENTRO DO APPS SCRIPT
   #
   ############################################################################ */

/**
 * ============================================================================
 * O laudo que roda DENTRO do Apps Script
 * ============================================================================
 * A suíte de testes prova que o código está certo. Ela não prova que ESTA
 * instalação está certa: a planilha é editável à mão, e o que a suíte conferiu
 * numa planilha de mentira pode não valer na de verdade seis meses depois.
 *
 * Este arquivo é a outra metade. Ele roda na instalação real e responde uma
 * pergunta só: **este sistema, aqui, agora, está inteiro?**
 *
 * Duas portas:
 *
 *   diagnosticoRECC()       no editor do Apps Script, sem abrir o sistema.
 *                           Escreve o laudo no log e devolve o objeto.
 *   diagnosticoDoSistema()  pela tela, em Configurações › Estrutura.
 *
 * Existe ainda `verificarEstruturaRECC()`, no Instalador: ela confere SÓ a
 * estrutura das abas, em dois segundos, e é a que se roda logo depois de
 * copiar os arquivos. As duas leem o mesmo `conferirEstrutura_` — não há duas
 * versões da regra, há uma conferência curta e uma completa.
 *
 * ---------------------------------------------------------------------------
 * A REGRA QUE MANDA NESTE ARQUIVO
 * ---------------------------------------------------------------------------
 * **Bloco que não consegue rodar é FALHA, nunca "pulado".**
 *
 * Está escrito nas armadilhas herdadas do PGO 5.x, e custou caro lá: o
 * diagnóstico antigo, quando um arquivo faltava, pulava o bloco que dependia
 * dele — e terminava aprovando o build. Um verificador que aprova o que não
 * conseguiu verificar é pior que verificador nenhum: ele dá confiança sem
 * base.
 *
 * Por isso `rodarBloco_` embrulha cada bloco: qualquer erro dentro dele vira
 * um item de falha, com o erro escrito. Nunca some.
 *
 * ---------------------------------------------------------------------------
 * TRÊS SITUAÇÕES, E O QUE CADA UMA QUER DIZER
 * ---------------------------------------------------------------------------
 *   ok       está como deveria.
 *   atencao  funciona, mas alguém precisa olhar. Coluna a mais na planilha,
 *            campo obrigatório desligado. Nada quebra hoje.
 *   falha    alguma coisa vai dar errado, ou já está dando. Aba faltando,
 *            Id repetido, canal apontando para coluna que não existe.
 * ============================================================================
 */

var RECC_SITUACOES_DO_LAUDO = { OK: 'ok', ATENCAO: 'atencao', FALHA: 'falha' };

/**
 * Quantas linhas de exemplo o laudo cita quando encontra muitas iguais.
 * Listar duzentos Ids repetidos não ajuda ninguém a arrumar o primeiro.
 */
var RECC_EXEMPLOS_NO_LAUDO = 5;

// ============================================================================
// AS DUAS PORTAS
// ============================================================================

/**
 * Para rodar no editor do Apps Script, direto, sem abrir o sistema.
 *
 * É a porta que importa quando o sistema NÃO abre: se `doGet` está quebrado,
 * a tela não serve para diagnosticar nada. No editor ela não pede senha nem
 * cadastro — a porta do editor passa sem ler aba nenhuma. Pelo navegador,
 * só administrador: o laudo descreve a planilha e cita e-mails do cadastro.
 */
function diagnosticoRECC() {
  exigirPortaDoEditor_('diagnosticoRECC');
  var laudo = rodarDiagnostico_();
  Logger.log(laudoEmTexto_(laudo));
  return laudo;
}

/** A mesma coisa, pedida pela tela de Configurações. */
function diagnosticoDoSistema() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var laudo = rodarDiagnostico_();
  registrarAuditoria_('diagnostico.rodar', '', '',
    laudo.resumo.falhas + ' falha(s), ' + laudo.resumo.atencoes + ' atenção(ões)');
  return laudo;
}

// ============================================================================
// O RAIO-X DA VELOCIDADE (Etapa 85)
// ============================================================================
//
// Pedido do PO: "assim posso medir quanto tempo cada aba está levando". A
// planilha é pequena (umas 376 mil células nas 18 abas), mas a aba ERROS
// mostrou 3 idas levando 10 s — uns 3 s por ida, quando o normal é uma fração
// de segundo. A régua do estresse.js não vê isso: ela não tem as fórmulas, a
// formatação nem a grade de verdade. Este raio-x mede NA PLANILHA DE VERDADE,
// com o relógio, e diz o que costuma pesar. SÓ LÊ — não muda nada.

/** Funções que fazem a planilha recalcular muito (nomes em inglês e em português). */
var RECC_FUNCOES_QUE_PESAM = ['IMPORTRANGE', 'ARRAYFORMULA', 'QUERY', 'INDIRECT', 'INDIRETO',
  'NOW', 'AGORA', 'TODAY', 'HOJE', 'RAND', 'RANDBETWEEN', 'ALEATORIO', 'ALEATÓRIO', 'VLOOKUP', 'PROCV',
  'XLOOKUP', 'PROCX', 'FILTER', 'FILTRO', 'IMPORTXML', 'IMPORTDATA', 'GOOGLEFINANCE'];
/** Uma ida pequena acima disto já é sinal (ms). */
var RECC_IDA_PEQUENA_LENTA = 500;
/** Ler a aba inteira acima disto já é sinal (ms). */
var RECC_ABA_INTEIRA_LENTA = 3000;
/** Linhas vazias na grade, abaixo da última com dado, a partir das quais vale avisar. */
var RECC_LINHAS_VAZIAS_DEMAIS = 5000;
/** Regras de formatação condicional numa aba, a partir das quais vale avisar. */
var RECC_REGRAS_DEMAIS = 10;

function raioXDaVelocidade() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var comecou = agoraEmMs_();
  var abas = planilhaAtiva_().getSheets().map(raioXDaAba_);
  var deFora = [
    { rotulo: 'Planilha de cadastros', id: idDaPlanilhaDeCadastros_() },
    { rotulo: 'Planilha legada', id: valorDaConfiguracao_('LEGADO.PLANILHA_ID', '') },
    { rotulo: 'Histórico da base', id: valorDaConfiguracao_(RECC_CHAVE_DO_HISTORICO_DA_BASE, '') },
    { rotulo: 'Arquivo da auditoria', id: valorDaConfiguracao_(RECC_CHAVE_DO_ARQUIVO_DA_AUDITORIA, '') }
  ].filter(function (item) { return String(item.id || '').trim(); }).map(function (item) {
    var inicio = agoraEmMs_();
    try {
      var abasDela = SpreadsheetApp.openById(String(item.id).trim()).getSheets().length;
      return { rotulo: item.rotulo, msParaAbrir: agoraEmMs_() - inicio, abas: abasDela };
    } catch (erro) {
      return { rotulo: item.rotulo, msParaAbrir: agoraEmMs_() - inicio, erro: erro.message };
    }
  });

  var idas = abas.filter(function (aba) { return aba.msIdaPequena !== undefined; })
    .map(function (aba) { return aba.msIdaPequena; }).sort(function (a, b) { return a - b; });
  var resumo = {
    abas: abas.length,
    celulasUsadas: abas.reduce(function (soma, aba) { return soma + (aba.celulas || 0); }, 0),
    celulasDaGrade: abas.reduce(function (soma, aba) { return soma + (aba.grade || 0); }, 0),
    formulas: abas.reduce(function (soma, aba) { return soma + (aba.formulas || 0); }, 0),
    // A mediana da ida pequena: o pedágio que TODA chamada paga, por ida.
    msPorIda: idas.length ? idas[Math.floor(idas.length / 2)] : 0,
    msNoTotal: agoraEmMs_() - comecou
  };
  registrarAuditoria_('diagnostico.velocidade', '', '', resumo.abas + ' aba(s), '
    + resumo.msPorIda + ' ms por ida, ' + resumo.msNoTotal + ' ms no total');
  return {
    quando: formatarData_(new Date(), 'dd/MM/yyyy HH:mm'),
    resumo: resumo,
    // As mais lentas primeiro: é por elas que se começa.
    abas: abas.sort(function (uma, outra) { return (outra.msAbaInteira || 0) - (uma.msAbaInteira || 0); }),
    deFora: deFora
  };
}

/** Uma aba: tamanho, grade, o tempo de uma ida pequena e o de ler tudo, fórmulas e formatação. */
function raioXDaAba_(aba) {
  var item = { nome: aba.getName(), alertas: [] };
  try {
    var ultimaLinha = aba.getLastRow();
    var ultimaColuna = aba.getLastColumn();
    item.linhas = Math.max(ultimaLinha - 1, 0);
    item.colunas = ultimaColuna;
    item.gradeLinhas = aba.getMaxRows();
    item.gradeColunas = aba.getMaxColumns();
    item.celulas = ultimaLinha * ultimaColuna;
    item.grade = item.gradeLinhas * item.gradeColunas;
    if (ultimaLinha >= 1 && ultimaColuna >= 1) {
      var inicio = agoraEmMs_();
      aba.getRange(1, 1, 1, ultimaColuna).getValues();
      item.msIdaPequena = agoraEmMs_() - inicio;
      var faixa = aba.getRange(1, 1, ultimaLinha, ultimaColuna);
      inicio = agoraEmMs_();
      faixa.getValues();
      item.msAbaInteira = agoraEmMs_() - inicio;
      contarFormulas_(faixa.getFormulas(), item);
    }
    try {
      item.regrasDeFormatacao = aba.getConditionalFormatRules().length;
    } catch (semRegras) {
      item.regrasDeFormatacao = 0;
    }
  } catch (erro) {
    item.erro = erro.message;
  }
  alertasDaAba_(item);
  return item;
}

function contarFormulas_(formulas, item) {
  var quantas = 0;
  var pesadas = {};
  formulas.forEach(function (linha) {
    linha.forEach(function (formula) {
      if (!formula) return;
      quantas++;
      var maiusculas = String(formula).toUpperCase();
      RECC_FUNCOES_QUE_PESAM.forEach(function (nome) {
        if (maiusculas.indexOf(nome + '(') >= 0) pesadas[nome] = (pesadas[nome] || 0) + 1;
      });
    });
  });
  item.formulas = quantas;
  item.funcoesQuePesam = Object.keys(pesadas).map(function (nome) {
    return { nome: nome, vezes: pesadas[nome] };
  });
}

function alertasDaAba_(item) {
  if (item.erro) { item.alertas.push('Não consegui medir: ' + item.erro); return; }
  if (item.msIdaPequena >= RECC_IDA_PEQUENA_LENTA) {
    item.alertas.push('Ler só o cabeçalho levou ' + item.msIdaPequena + ' ms: cada ida a esta aba está cara.');
  }
  if (item.msAbaInteira >= RECC_ABA_INTEIRA_LENTA) {
    item.alertas.push('Ler a aba inteira levou ' + (item.msAbaInteira / 1000).toFixed(1) + ' s.');
  }
  var vazias = item.gradeLinhas - item.linhas - 1;
  if (vazias >= RECC_LINHAS_VAZIAS_DEMAIS) {
    item.alertas.push(vazias.toLocaleString('pt-BR') + ' linhas vazias na grade, abaixo dos dados.');
  }
  if ((item.funcoesQuePesam || []).length) {
    item.alertas.push('Fórmulas que recalculam muito: ' + item.funcoesQuePesam.map(function (f) {
      return f.nome + ' (' + f.vezes + ')';
    }).join(', ') + '.');
  } else if (item.formulas > 0) {
    item.alertas.push(item.formulas.toLocaleString('pt-BR') + ' fórmula(s) nesta aba.');
  }
  if (item.regrasDeFormatacao >= RECC_REGRAS_DEMAIS) {
    item.alertas.push(item.regrasDeFormatacao + ' regras de formatação condicional.');
  }
}

// ============================================================================
// O LAUDO
// ============================================================================

function rodarDiagnostico_() {
  var blocos = [
    rodarBloco_('ambiente', 'O ambiente', blocoDoAmbiente_),
    rodarBloco_('estrutura', 'A estrutura da planilha', blocoDaEstrutura_),
    rodarBloco_('sequencias', 'As sequências de Id', blocoDasSequencias_),
    rodarBloco_('identificadores', 'Os identificadores gravados', blocoDosIds_),
    rodarBloco_('canais', 'Os canais', blocoDasCanais_),
    rodarBloco_('campos', 'Os campos do formulário', blocoDosCampos_),
    rodarBloco_('paineis', 'Os cards e os gráficos', blocoDosPaineis_),
    rodarBloco_('analises', 'As análises', blocoDasAnalises_),
    rodarBloco_('sinalizadores', 'Os sinalizadores de prazo', blocoDosSinalizadores_),
    rodarBloco_('acesso', 'Quem entra e o que pode', blocoDoAcesso_),
    rodarBloco_('tela', 'A ligação entre a tela e o servidor', blocoDaTela_),
    rodarBloco_('estilos', 'A folha de estilos', blocoDosEstilos_)
  ];

  var resumo = { total: 0, oks: 0, atencoes: 0, falhas: 0 };
  blocos.forEach(function (bloco) {
    bloco.itens.forEach(function (item) {
      resumo.total++;
      if (item.situacao === RECC_SITUACOES_DO_LAUDO.FALHA) resumo.falhas++;
      else if (item.situacao === RECC_SITUACOES_DO_LAUDO.ATENCAO) resumo.atencoes++;
      else resumo.oks++;
    });
    bloco.situacao = piorSituacao_(bloco.itens);
  });

  return {
    quando: formatarData_(new Date(), 'dd/MM/yyyy HH:mm'),
    aprovado: resumo.falhas === 0,
    resumo: resumo,
    blocos: blocos
  };
}

/**
 * Roda um bloco e garante que ele apareça no laudo aconteça o que acontecer.
 *
 * É AQUI que mora a regra do arquivo. Um bloco que estoura — porque a aba de
 * que ele depende sumiu, porque uma função dele foi renomeada — vira uma
 * falha com o erro escrito, e não um bloco ausente. Bloco ausente passa
 * despercebido; falha escrita, não.
 */
function rodarBloco_(chave, titulo, funcao) {
  try {
    var itens = funcao();
    if (!itens || !itens.length) {
      // Bloco que não produziu item nenhum também é suspeito: ou não rodou,
      // ou não tem o que conferir — e nos dois casos alguém precisa olhar.
      return { chave: chave, titulo: titulo, itens: [item_(
        RECC_SITUACOES_DO_LAUDO.FALHA, 'O bloco não conferiu nada',
        'A verificação rodou e não devolveu nenhum item.',
        'É defeito do próprio diagnóstico. Veja a função do bloco "'
          + chave + '" em Instalacao.gs.')] };
    }
    return { chave: chave, titulo: titulo, itens: itens };
  } catch (erro) {
    return { chave: chave, titulo: titulo, itens: [item_(
      RECC_SITUACOES_DO_LAUDO.FALHA, 'A verificação não conseguiu rodar',
      erro.message,
      'Este bloco não foi conferido. Um verificador que aprova o que não '
        + 'conseguiu verificar dá confiança sem base — por isso isto conta '
        + 'como falha, e não como bloco pulado.')] };
  }
}

function item_(situacao, oQue, detalhe, comoArrumar) {
  return {
    situacao: situacao,
    oQue: oQue,
    detalhe: detalhe || '',
    comoArrumar: comoArrumar || ''
  };
}

function piorSituacao_(itens) {
  var pior = RECC_SITUACOES_DO_LAUDO.OK;
  itens.forEach(function (item) {
    if (item.situacao === RECC_SITUACOES_DO_LAUDO.FALHA) {
      pior = RECC_SITUACOES_DO_LAUDO.FALHA;
    } else if (item.situacao === RECC_SITUACOES_DO_LAUDO.ATENCAO
      && pior !== RECC_SITUACOES_DO_LAUDO.FALHA) {
      pior = RECC_SITUACOES_DO_LAUDO.ATENCAO;
    }
  });
  return pior;
}

/** 'a, b, c e mais 12' — para não despejar duzentos exemplos no laudo. */
function algunsExemplos_(lista) {
  var mostrados = lista.slice(0, RECC_EXEMPLOS_NO_LAUDO).join(', ');
  var sobram = lista.length - RECC_EXEMPLOS_NO_LAUDO;
  return sobram > 0 ? mostrados + ' e mais ' + sobram : mostrados;
}

// ============================================================================
// OS BLOCOS
// ============================================================================

function blocoDoAmbiente_() {
  var itens = [];
  var planilha = planilhaAtiva_();

  var fuso = planilha.getSpreadsheetTimeZone();
  itens.push(fuso === RECC_FUSO_HORARIO
    ? item_(RECC_SITUACOES_DO_LAUDO.OK, 'O fuso da planilha é ' + fuso)
    : item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'A planilha está em outro fuso',
      'A planilha diz "' + fuso + '" e o sistema conta o dia em "'
        + RECC_FUSO_HORARIO + '".',
      'Arquivo › Configurações da planilha › Fuso horário. Enquanto estiver '
        + 'diferente, um caso registrado depois das 21 h cai no dia seguinte.'));

  itens.push(itemDoFusoDoProjeto_());

  // O teto de 10 milhões de células é o único limite duro da plataforma, e o
  // único que não avisa antes: a planilha simplesmente para de aceitar linha
  // nova. Ver a porcentagem subindo é o que dá tempo de planejar a segunda
  // planilha em vez de descobrir numa terça-feira de manhã.
  var orcamento = orcamentoDeCelulas_(planilha);
  itens.push(orcamento.percentual < 80
    ? item_(RECC_SITUACOES_DO_LAUDO.OK,
      'Células: ' + orcamento.percentual + '% do teto da planilha',
      orcamento.usadas.toLocaleString('pt-BR') + ' de '
        + RECC_TETO_DE_CELULAS.toLocaleString('pt-BR') + '.')
    : item_(orcamento.percentual < 95
      ? RECC_SITUACOES_DO_LAUDO.ATENCAO : RECC_SITUACOES_DO_LAUDO.FALHA,
      'Células: ' + orcamento.percentual + '% do teto da planilha',
      orcamento.usadas.toLocaleString('pt-BR') + ' de '
        + RECC_TETO_DE_CELULAS.toLocaleString('pt-BR')
        + '. No teto, a planilha para de aceitar linha nova.',
      'Apague as abas ANALISE_* que ninguém usa mais — elas são as maiores e '
        + 'a próxima geração as refaz. Se não bastar, é hora de mover o '
        + 'histórico antigo para uma planilha de arquivo e apontá-la como '
        + 'planilha legada.'));

  itens.push(existeSenhaDeAdministrador_()
    ? item_(RECC_SITUACOES_DO_LAUDO.OK, 'A senha de administrador está definida')
    : item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      'Não há senha de administrador',
      'As ações sem desfazer — criar coluna, importar em lote, regerar uma '
        + 'aba de análise — estão travadas.',
      'Configurações › Identidade › Senha de administrador.'));

  itens.push(itemDaFilaDaAuditoria_());
  itens.push(itemDaBuscaRapida_());
  itens.push(itemDosErros_());
  itens.push(itemDoAcionadorDaAuditoria_());
  itens.push(itemDoAcionadorDaBase_());
  itens.push(itemDoAcionadorDoAgendamento_());
  itensDasListasDeAnalistas_().forEach(function (item) { itens.push(item); });

  return itens;
}

/*
 * OS ERROS DA SEMANA (Etapa 64). Qualquer erro registrado é ATENÇÃO: ninguém
 * precisava ter visto a tela quebrar para saber que ela quebrou.
 */
const RECC_DIAS_DOS_ERROS_NO_DIAGNOSTICO = 7;

function itemDosErros_() {
  if (!planilhaAtiva_().getSheetByName('ERROS')) {
    return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO, 'Erros: a aba ERROS não existe',
      'Os erros que o sistema registra ficam esperando numa fila, sem lugar para ir.',
      'Execute atualizarPGO() no editor: ele cria a aba.');
  }
  descarregarAFilaDosErros_(5000);
  var desde = new Date().getTime() - RECC_DIAS_DOS_ERROS_NO_DIAGNOSTICO * 24 * 3600 * 1000;
  var daSemana = lerRegistros_('ERROS', { ultimas: RECC_ERROS_GUARDADOS }).filter(function (linha) {
    return linha.DataHora && new Date(linha.DataHora).getTime() >= desde;
  });
  if (!daSemana.length) {
    return item_(RECC_SITUACOES_DO_LAUDO.OK,
      'Erros: nenhum nos últimos ' + RECC_DIAS_DOS_ERROS_NO_DIAGNOSTICO + ' dias');
  }
  var ultimo = daSemana[daSemana.length - 1];
  return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
    'Erros: ' + daSemana.length + ' nos últimos ' + RECC_DIAS_DOS_ERROS_NO_DIAGNOSTICO + ' dias',
    'O mais recente: ' + String(ultimo.Onde || '') + ' — ' + String(ultimo.Mensagem || '').slice(0, 200),
    'Configurações › Estrutura › Erros recentes mostra cada um, com quem, quando e onde.');
}

/*
 * O ACIONADOR DO ARQUIVAMENTO DA AUDITORIA (Etapa 64). Ele é criado à mão no
 * editor, e acionador apagado não avisa: a auditoria só cresce. Cada chamada
 * dele guarda a hora (o batimento); mensal, mais de 35 dias sem batimento é
 * acionador parado.
 */
const RECC_DIAS_SEM_O_ACIONADOR_DA_AUDITORIA = 35;

function itemDoAcionadorDaAuditoria_() {
  return itemDoAcionador_('Arquivamento da auditoria', RECC_CHAVE_DO_ARQUIVO_DA_AUDITORIA,
    RECC_BATIMENTO_DO_ACIONADOR_DA_AUDITORIA, 'arquivarAuditoriaAgendada',
    'sem planilha de arquivo (a auditoria fica toda aqui)', 'a aba AUDITORIA só cresce');
}

/* O mesmo para o histórico da base (Etapa 66). */
function itemDoAcionadorDaBase_() {
  return itemDoAcionador_('Histórico da base', RECC_CHAVE_DO_HISTORICO_DA_BASE,
    RECC_BATIMENTO_DO_ACIONADOR_DA_BASE, 'arquivarBaseAgendada',
    'sem planilha de histórico (os casos ficam todos na base)', 'a base só cresce');
}

/*
 * O ACIONADOR DA MUDANÇA DE STATUS AGENDADA (Etapa 78). Só é cobrado quando há
 * caso agendado esperando: sem agendamento, não há o que rodar. De hora em
 * hora ou diário — mais de 2 dias sem batimento, com caso esperando, é
 * acionador que não existe ou parou, e o status não muda sem avisar ninguém.
 */
const RECC_DIAS_SEM_O_ACIONADOR_DO_AGENDAMENTO = 2;

function itemDoAcionadorDoAgendamento_() {
  var rotulo = 'Mudança de status agendada';
  var esperando = 0;
  canaisVisiveis_().forEach(function (visivel) {
    try {
      var canal = canalPeloId_(visivel.id);
      var colunas = colunasDoAgendamento_(canal);
      if (!colunas) return;
      lerColunaInteira_(canal.aba, colunas.quando).forEach(function (valor) {
        if (converterParaData_(valor)) esperando++;
      });
    } catch (erro) { /* canal com defeito já aparece no item dele */ }
  });
  if (!esperando) return item_(RECC_SITUACOES_DO_LAUDO.OK, rotulo + ': nenhum caso agendado');

  var batimento = Number(PropertiesService.getScriptProperties()
    .getProperty(RECC_BATIMENTO_DO_ACIONADOR_DO_AGENDAMENTO) || 0);
  var comoCriar = 'No editor do Apps Script: Acionadores › Adicionar acionador › '
    + 'mudarStatusAgendados › Baseado no tempo › Contador de horas › A cada hora.';
  if (!batimento) {
    return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      rotulo + ': ' + esperando + ' caso(s) agendado(s), e o acionador ainda não rodou',
      'mudarStatusAgendados nunca foi chamada — o acionador pode não ter sido criado. Sem ele, '
        + 'nenhum status muda na data programada.', comoCriar);
  }
  var dias = Math.floor((new Date().getTime() - batimento) / (24 * 3600 * 1000));
  if (dias > RECC_DIAS_SEM_O_ACIONADOR_DO_AGENDAMENTO) {
    return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      rotulo + ': ' + esperando + ' caso(s) agendado(s), e o acionador não roda há ' + dias + ' dias',
      'Acionador apagado ou com erro não avisa ninguém.', 'Confira em Acionadores, no editor. ' + comoCriar);
  }
  return item_(RECC_SITUACOES_DO_LAUDO.OK, rotulo + ': ' + esperando + ' caso(s) agendado(s), '
    + 'e o acionador rodou há ' + dias + ' dia(s)');
}

function itemDoAcionador_(rotulo, chaveDaPlanilha, chaveDoBatimento, funcao, semPlanilha, semEle) {
  var arquivo = String(valorDaConfiguracao_(chaveDaPlanilha, '') || '').trim();
  if (!arquivo) return item_(RECC_SITUACOES_DO_LAUDO.OK, rotulo + ': ' + semPlanilha);
  var batimento = Number(PropertiesService.getScriptProperties().getProperty(chaveDoBatimento) || 0);
  var comoCriar = 'No editor do Apps Script: Acionadores › Adicionar acionador › '
    + funcao + ' › Baseado no tempo › Mensal.';
  if (!batimento) {
    return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      rotulo + ': o acionador ainda não rodou',
      'Há planilha apontada, mas ' + funcao + ' nunca foi chamada — o acionador mensal '
        + 'pode não ter sido criado. Sem ele, ' + semEle + '.',
      comoCriar);
  }
  var dias = Math.floor((new Date().getTime() - batimento) / (24 * 3600 * 1000));
  if (dias > RECC_DIAS_SEM_O_ACIONADOR_DA_AUDITORIA) {
    return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      rotulo + ': o acionador não roda há ' + dias + ' dias',
      'Ele é mensal. Acionador apagado ou com erro não avisa ninguém.',
      'Confira em Acionadores, no editor. ' + comoCriar);
  }
  return item_(RECC_SITUACOES_DO_LAUDO.OK, rotulo + ': o acionador rodou há ' + dias + ' dia(s)');
}

/*
 * AS LISTAS DE ANALISTAS (Etapa 64). Lista que não se lê — a segunda base
 * fora do ar — vira caixa de texto no formulário sem dizer por quê: FALHA. A
 * vazia é dita, sem alarme. Só confere a lista cuja aba existe: a que nunca
 * foi criada é de propósito (ver nomesAtivosDoCadastro_).
 */
function itensDasListasDeAnalistas_() {
  var itens = [];
  ['ANALISTAS_CENTRAL', 'ANALISTAS_COBRANCA'].forEach(function (nomeDaAba) {
    var existe;
    try {
      existe = abaVemDeOutraPlanilha_(nomeDaAba) || !!planilhaAtiva_().getSheetByName(nomeDaAba);
    } catch (erro) { existe = true; }
    if (!existe) return;
    var nomes;
    try {
      nomes = lerRegistros_(nomeDaAba).filter(function (linha) {
        return String(linha.Nome || '').trim() !== '';
      }).length;
    } catch (erro) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA, 'Lista ' + nomeDaAba + ': não se lê',
        erro.message + ' O campo dela, no formulário, vira caixa de texto sem a lista.',
        'Confira a aba (e a planilha de cadastros, se ela mora lá).'));
      return;
    }
    itens.push(nomes
      ? item_(RECC_SITUACOES_DO_LAUDO.OK, 'Lista ' + nomeDaAba + ': ' + nomes + ' nome(s)')
      // Vazia é escolha possível (a instalação nasce assim): diz, sem alarme.
      : item_(RECC_SITUACOES_DO_LAUDO.OK, 'Lista ' + nomeDaAba + ': vazia',
        'O campo dela, no formulário, vira caixa de texto: "A lista ainda está vazia". '
          + 'Para virar lista, preencha a coluna Nome da aba ' + nomeDaAba + '.'));
  });
  return itens;
}

/*
 * A BUSCA RÁPIDA (Etapa 63). O localizador do Sheets só se testa aqui num
 * simulador; esta é a conferência na planilha DE VERDADE: algumas linhas de
 * cada base — a primeira e a última —, procuradas pelo Id (e, nas listas de
 * SUSEP, pela SUSEP). O localizador tem de achar cada uma, e só ela.
 */
function itemDaBuscaRapida_() {
  if (!buscaRapidaLigada_()) {
    return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      'Busca rápida: desligada (OPERACAO.BUSCA_RAPIDA = NAO)',
      'SUSEP, Id e proposta são achados lendo a coluna inteira — certo, mas mais lento.',
      'Para religar, ponha SIM em OPERACAO.BUSCA_RAPIDA, na aba CONFIG, e rode o '
        + 'diagnóstico de novo.');
  }
  var abas = canaisVisiveis_().map(function (canal) { return canal.aba; })
    .concat(['CORRETORAS', 'SUSEP_BLOQUEADAS']);
  var conferidas = 0;
  var erradas = [];
  abas.forEach(function (nomeDaAba) {
    var estrutura;
    try { estrutura = estruturaDaAba_(nomeDaAba); } catch (erro) { return; }
    var total = quantidadeDeRegistros_(estrutura);
    if (total <= 0) return;
    var colunas = [{ nome: 'Id', ehIdentificador: true }];
    if (nomeDaAba === 'CORRETORAS' || nomeDaAba === 'SUSEP_BLOQUEADAS') {
      colunas.push({ nome: 'SUSEP', ehIdentificador: false });
    }
    var linhas = total > 1 ? [2, total + 1] : [2];
    colunas.forEach(function (coluna) {
      var indice = posicaoDaColuna_(estrutura, coluna.nome);
      if (indice < 0) return;
      var valores = valoresNasLinhas_(estrutura, indice, linhas);
      linhas.forEach(function (linha) {
        var alvo = coluna.ehIdentificador ? converterParaIdentificador_(valores[linha])
          : normalizarParaComparar_(valores[linha]);
        if (!alvo || !/^[a-z0-9]+$/.test(alvo)) return;
        conferidas++;
        var achadas = linhasDaBuscaRapida_(estrutura, indice, alvo, coluna.ehIdentificador, true);
        if (!achadas || achadas.indexOf(linha) < 0) {
          erradas.push(nomeDaAba + ' › ' + coluna.nome + ' "' + alvo + '" (linha ' + linha + ')');
        }
      });
    });
  });
  if (erradas.length) {
    return item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Busca rápida: o localizador não achou ' + erradas.length + ' de ' + conferidas
        + ' linha(s) conferidas',
      'Não achou: ' + erradas.join('; ') + '. Ao consultar uma SUSEP, a resposta poderia '
        + 'sair "não encontrada" estando na lista.',
      'Ponha NAO em OPERACAO.BUSCA_RAPIDA, na aba CONFIG (crie a linha, se não houver): '
        + 'as buscas voltam a ler a coluna inteira. E avise quem cuida do sistema.');
  }
  return item_(RECC_SITUACOES_DO_LAUDO.OK,
    conferidas ? 'Busca rápida: o localizador achou as ' + conferidas + ' linha(s) conferidas'
      : 'Busca rápida: ligada — ainda não há linha para conferir');
}

/*
 * A FILA DA AUDITORIA (Etapa 61). Ela se esvazia sozinha: cada registro novo
 * tenta descarregá-la. Fila que só cresce quer dizer trava sempre ocupada — uma
 * rotina presa, ou um volume de gravação que a planilha não acompanha.
 */
const RECC_FILA_DA_AUDITORIA_QUE_PREOCUPA = 200;

function itemDaFilaDaAuditoria_() {
  var naFila = tamanhoDaFilaDaAuditoria_();
  return naFila < RECC_FILA_DA_AUDITORIA_QUE_PREOCUPA
    ? item_(RECC_SITUACOES_DO_LAUDO.OK, 'Fila da auditoria: ' + naFila + ' registro(s) esperando')
    : item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      'Fila da auditoria: ' + naFila + ' registro(s) esperando',
      'Os registros estão guardados e não se perdem, mas não estão chegando à aba AUDITORIA: '
        + 'a trava de gravação vive ocupada.',
      'Execute atualizarPGO() no editor: ele descarrega a fila. Se ela voltar a crescer, '
        + 'confira se há uma importação ou rotina presa.');
}

/**
 * O FUSO DO PROJETO do Apps Script — que não é o da planilha (Etapa 60).
 *
 * Achado da análise de 29/10: as datas digitadas ("07/10/2026") viram data no
 * fuso do PROJETO, e o sistema as lê no de São Paulo. Projeto em outro fuso faz
 * toda data recuar um dia — filtro, prazo e mês —, sem erro nenhum. O
 * diagnóstico só conferia o fuso da planilha.
 */
function fusoDoProjeto_() {
  try {
    return typeof Session !== 'undefined' && Session.getScriptTimeZone
      ? String(Session.getScriptTimeZone() || '') : '';
  } catch (erro) {
    return '';
  }
}

function itemDoFusoDoProjeto_() {
  var fuso = fusoDoProjeto_();
  if (!fuso) {
    return item_(RECC_SITUACOES_DO_LAUDO.ATENCAO, 'Não consegui ler o fuso do projeto',
      'O Apps Script não respondeu qual é o fuso do projeto.',
      RECC_COMO_ACERTAR_O_FUSO_DO_PROJETO);
  }
  return fuso === RECC_FUSO_HORARIO
    ? item_(RECC_SITUACOES_DO_LAUDO.OK, 'O fuso do projeto é ' + fuso)
    : item_(RECC_SITUACOES_DO_LAUDO.FALHA, 'O projeto do Apps Script está em outro fuso',
      'O projeto diz "' + fuso + '" e o sistema conta o dia em "' + RECC_FUSO_HORARIO
        + '". Toda data digitada recua um dia: filtros, prazos e o mês dos relatórios.',
      RECC_COMO_ACERTAR_O_FUSO_DO_PROJETO);
}

const RECC_COMO_ACERTAR_O_FUSO_DO_PROJETO = 'No editor do Apps Script: Configurações do projeto '
  + '(a engrenagem) › Fuso horário › (GMT-03:00) Horário de Brasília - São Paulo. Ou cole o '
  + 'appsscript.json do pacote, que já vem com "America/Sao_Paulo".';

function blocoDaEstrutura_() {
  var itens = [];
  var laudo = conferirEstrutura_();

  laudo.abas.forEach(function (aba) {
    if (!aba.existe) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        'A aba ' + aba.aba + ' não existe',
        'Ela faz parte do contrato e o sistema conta com ela.',
        'Rode instalarRECC() de novo: ela cria o que falta e não mexe no que '
          + 'já está lá.'));
      return;
    }
    if (aba.faltando.length) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        aba.aba + ': ' + aba.faltando.length + ' coluna(s) do contrato faltando',
        algunsExemplos_(aba.faltando),
        'Acrescente a coluna com o cabeçalho exato. O vínculo é pelo NOME do '
          + 'cabeçalho, nunca pela posição — então a ordem não importa.'));
      return;
    }
    if (aba.aMais.length) {
      /*
       * COLUNA SUA, e não problema. Era ATENÇÃO, dizendo que o sistema "ignora o
       * que não conhece" e que a coluna "fica vazia para sempre" — e as duas
       * frases erravam: a coluna que o PO cria em Cadastrar Caso é conhecida (e
       * nem chega aqui, ver `doFormulario`), e a que ele escreve na planilha, com
       * valor, aparece em "Trabalhar no caso" como leitura. Fica a informação,
       * sem o alarme.
       */
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
        aba.aba + ': ' + aba.aMais.length + ' coluna(s) suas, fora do contrato',
        algunsExemplos_(aba.aMais),
        'Nada quebra, e o sistema não mexe nelas. O formulário não pergunta essas '
          + 'colunas: o que estiver preenchido nelas aparece em "Trabalhar no caso", '
          + 'só para leitura. Para digitar nelas pelo sistema, cadastre em '
          + 'Configurações › Cadastrar Caso.'));
      return;
    }
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      aba.aba + ' está no contrato', aba.linhas + ' linha(s)'));
  });

  return itens;
}

/**
 * A sequência nunca pode estar ABAIXO do maior Id gravado.
 *
 * Foi exatamente isto que reemitiu Id em uso no PGO 5.x: a sequência
 * rebaixada devolvia números que já estavam na planilha, e duas linhas
 * diferentes passavam a responder pelo mesmo identificador.
 */
function blocoDasSequencias_() {
  var itens = [];
  var props = PropertiesService.getScriptProperties();

  nomesDasAbasDoContrato_().forEach(function (nomeDaAba) {
    var esquema = esquemaDaAba_(nomeDaAba);
    var temId = esquema.colunas.filter(function (coluna) {
      return coluna.cabecalho === 'Id';
    }).length > 0;
    if (!temId) return;

    var guardado = props.getProperty(RECC_PREFIXO_DA_SEQUENCIA + nomeDaAba);
    var naAba = maiorIdentificadorDaAba_(nomeDaAba);

    if (guardado === null) {
      itens.push(naAba < 0
        ? item_(RECC_SITUACOES_DO_LAUDO.OK,
          nomeDaAba + ': sequência ainda não usada', 'A aba está vazia.')
        : item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
          nomeDaAba + ': a aba tem Ids e a sequência não foi criada',
          'Maior Id na aba: ' + formatarIdentificador_(naAba) + '.',
          'A primeira gravação se alinha sozinha com a planilha. Se quiser '
            + 'alinhar agora, rode normalizarBase() no editor do Apps Script.'));
      return;
    }

    var numero = Number(guardado);
    if (!isFinite(numero)) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        nomeDaAba + ': a sequência está com lixo',
        'Valor guardado: "' + guardado + '".',
        'Rode normalizarBase() no editor do Apps Script: ela realinha sem nunca '
          + 'baixar o piso.'));
      return;
    }
    if (numero < naAba) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        nomeDaAba + ': a sequência está ABAIXO do maior Id gravado',
        'Sequência em ' + numero + ', maior Id na aba '
          + formatarIdentificador_(naAba) + '. A próxima gravação vai reemitir '
          + 'um Id que já existe.',
        'Rode normalizarBase() no editor do Apps Script antes de gravar qualquer '
          + 'coisa.'));
      return;
    }
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      nomeDaAba + ': sequência em ' + formatarIdentificador_(numero)));
  });

  return itens;
}

/**
 * Id repetido e Id em célula de formato Geral.
 *
 * As duas metades da armadilha mais cara do PGO 5.x: o Sheets converteu
 * `00000010` em `10` porque a célula era Geral, e daí saíram 4.328 colisões
 * em 200 mil registros. Uma confere a causa, a outra confere o efeito.
 */
function blocoDosIds_() {
  var itens = [];

  nomesDasAbasDoContrato_().forEach(function (nomeDaAba) {
    var estrutura = estruturaDaAba_(nomeDaAba);
    var iId = posicaoDaColuna_(estrutura, 'Id');
    if (iId < 0) return;

    var quantas = quantidadeDeRegistros_(estrutura);
    if (quantas <= 0) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK, nomeDaAba + ': aba vazia'));
      return;
    }

    var faixa = estrutura.aba.getRange(2, iId + 1, quantas, 1);
    var valores = faixa.getValues();
    var formatos = faixa.getNumberFormats();

    var vistos = {};
    var repetidos = [];
    var semId = 0;
    var geral = 0;

    for (var i = 0; i < valores.length; i++) {
      if (formatos[i][0] !== '@') geral++;

      var id = converterParaIdentificador_(valores[i][0]);
      if (!id) { semId++; continue; }
      if (vistos[id]) {
        repetidos.push(id + ' (linhas ' + vistos[id] + ' e ' + (i + 2) + ')');
      } else {
        vistos[id] = i + 2;
      }
    }

    if (geral) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        nomeDaAba + ': ' + geral + ' célula(s) de Id fora do formato texto',
        'Em formato Geral o Sheets lê "0000000010" como o número 10, e os '
          + 'zeros da frente somem. Foi assim que o sistema anterior colidiu '
          + '4.328 Ids.',
        'Selecione a coluna Id e aplique Formatar › Número › Texto simples. '
          + 'Depois confira se algum Id perdeu os zeros.'));
    }

    if (repetidos.length) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        nomeDaAba + ': ' + repetidos.length + ' Id(s) repetido(s)',
        algunsExemplos_(repetidos),
        'Duas linhas com o mesmo Id fazem a edição achar a errada. Na planilha, '
          + 'apague o Id da linha que é a cópia e rode normalizarBase() no editor: '
          + 'ela dá um Id novo a quem ficou sem.'));
    }

    if (semId) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
        nomeDaAba + ': ' + semId + ' linha(s) sem Id',
        'Linha digitada direto na planilha nasce sem Id, e sem Id o sistema '
          + 'não consegue editá-la nem ocultá-la.',
        'Rode normalizarBase() no editor do Apps Script: ela carimba Id em quem '
          + 'está sem, e '
          + 'não toca em mais nada da linha.'));
    }

    if (!geral && !repetidos.length && !semId) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
        nomeDaAba + ': ' + quantas + ' Id(s), todos únicos e em texto'));
    }
  });

  return itens;
}

/** Toda coluna que um canal declara precisa existir na aba dele. */
function blocoDasCanais_() {
  var itens = [];
  var canais = lerRegistros_('CANAIS');

  if (!canais.length) {
    return [item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Não há nenhum canal cadastrado',
      'Sem canal, o Trabalho, o cadastro e a busca não têm onde procurar.',
      'Rode instalarRECC() ou cadastre em Configurações › Canais de trabalho.')];
  }

  var ativas = 0;

  canais.forEach(function (linha) {
    var nome = String(linha.Nome || linha.Id);
    var ligada = normalizarParaComparar_(linha.Ativo) === 'sim';
    if (ligada) ativas++;

    var nomeDaAba = String(linha.Aba || '');
    if (!planilhaAtiva_().getSheetByName(nomeDaAba)) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        'O canal "' + nome + '" aponta para uma aba que não existe',
        'Aba declarada: "' + nomeDaAba + '".',
        'Ou a aba foi renomeada na planilha, ou o nome está errado em CANAIS. '
          + 'Os dois se resolvem acertando a coluna Aba.'));
      return;
    }

    var estrutura = estruturaDaAba_(nomeDaAba);
    var problemas = [];

    [['ColunaDaData', 'coluna da data'],
     ['ColunaDaHora', 'coluna da hora'],
     ['ColunaDaPrimeiraResposta', 'coluna da primeira resposta'],
     ['ColunaDaHoraDaPrimeiraResposta', 'coluna da hora da primeira resposta'],
     ['ColunaDoStatus', 'coluna da situação'],
     ['ColunaDaFinalizacao', 'coluna da finalização'],
     ['ColunaDaAreaResponsavel', 'coluna da área responsável']
    ].forEach(function (par) {
      var cabecalho = String(linha[par[0]] || '').trim();
      if (!cabecalho) return;
      if (posicaoDaColuna_(estrutura, cabecalho) < 0) {
        problemas.push(par[1] + ' "' + cabecalho + '"');
      }
    });

    colunasCitadas_(linha.ColunasDaFila).concat(
      colunasCitadas_(linha.ColunasDaBusca)
    ).forEach(function (cabecalho) {
      if (posicaoDaColuna_(estrutura, cabecalho) < 0) {
        problemas.push('"' + cabecalho + '"');
      }
    });

    if (problemas.length) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        'O canal "' + nome + '" cita coluna que a aba não tem',
        algunsExemplos_(problemas),
        'Acerte em Configurações › Canais de trabalho, ou acrescente a coluna em '
          + nomeDaAba + '. A aba tem: ' + estrutura.cabecalhos.join(', ') + '.'));
      return;
    }

    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      'O canal "' + nome + '" está coerente com ' + nomeDaAba
        + (ligada ? '' : ' (desligada)')));
  });

  // STATUS SEM CANAL. A tela de Ajustes Gerais apagava o canal de todo status
  // editado nela — ele virava status de todos os canais, e aparecia na RET, na
  // Mesa e no VG. A tela foi corrigida; os que já perderam o canal ficam como
  // estão, porque o sistema não tem como saber de qual canal eles eram. Quem
  // sabe é o PO, e o laudo diz quais são.
  var statusSemCanal = lerRegistros_('CATALOGO').filter(function (item) {
    return normalizarParaComparar_(item.Tipo) === 'status'
      && !converterParaIdentificador_(item.CanalId);
  }).map(function (item) { return String(item.Nome); });
  if (statusSemCanal.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      statusSemCanal.length + ' status sem canal: aparecem em todos os canais',
      algunsExemplos_(statusSemCanal),
      'Se cada um é de um canal só, escolha o canal dele em Configurações › Ajustes '
        + 'Gerais › Status, no menu "Canal". Se é mesmo de todos, pode deixar.'));
  }

  if (!ativas) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Nenhum canal está ligado',
      'Existem ' + canais.length + ' canal(is) cadastrado(s), e todos desligados.',
      'Ligue pelo menos um em Configurações › Canais de trabalho. Sem canal ligado o '
        + 'Trabalho abre vazio.'));
  }

  return itens;
}

/**
 * As colunas citadas num texto de configuração, seja ele plano ou em grupos.
 *
 * ColunasDaFila aceita as duas escritas: "a,b,c" e "Grupo: a,b; Outro: c".
 * Ler só uma delas faria o diagnóstico acusar coluna inexistente num canal
 * perfeitamente configurada.
 */
function colunasCitadas_(texto) {
  var declarado = String(texto || '');
  if (!declarado.trim()) return [];

  var pedacos = declarado.indexOf(':') < 0
    ? declarado.split(',')
    : declarado.split(';').map(function (grupo) {
      var corte = grupo.indexOf(':');
      return corte < 0 ? grupo : grupo.substring(corte + 1);
    }).join(',').split(',');

  // "A + B" é a junção da fila: cita as duas colunas, e as duas são conferidas.
  return pedacos.join('+').split('+')
    .map(function (um) { return um.trim(); })
    .filter(function (um) { return um.length > 0; });
}

function blocoDosCampos_() {
  var itens = [];
  var campos = lerRegistros_('CAMPOS');

  if (!campos.length) {
    return [item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Não há nenhum campo cadastrado',
      'O formulário é montado a partir de CAMPOS. Sem linha nenhuma, o '
        + 'cadastro abre vazio.',
      'Rode instalarRECC(): ele gera os campos a partir do contrato das bases.')];
  }

  var semColuna = [];
  var desligadosSemColuna = [];
  var obrigatoriosDesligados = [];
  var grafiaDiferente = [];
  var porAba = {};

  campos.forEach(function (campo) {
    var nomeDaAba = String(campo.Aba || '');
    var cabecalho = String(campo.Cabecalho || '');
    if (!nomeDaAba || !cabecalho) return;

    if (!porAba[nomeDaAba]) {
      porAba[nomeDaAba] = planilhaAtiva_().getSheetByName(nomeDaAba)
        ? estruturaDaAba_(nomeDaAba) : null;
    }
    var estrutura = porAba[nomeDaAba];

    if (!estrutura || posicaoDaColuna_(estrutura, cabecalho) < 0) {
      var qual = String(campo.Rotulo || cabecalho) + ' → ' + nomeDaAba + '.' + cabecalho;
      // Só o campo LIGADO estoura ao cadastrar. O desligado não aparece no
      // formulário, e é justamente o que se faz com o campo cuja coluna saiu
      // (Etapa 51: o PO apagou a coluna "agente da central", e o laudo pedia
      // para desligar o campo que já estava desligado).
      if (normalizarParaComparar_(campo.Ativo) === 'sim') semColuna.push(qual);
      else desligadosSemColuna.push(qual);
      return;
    }
    var naPlanilha = estrutura.cabecalhos[posicaoDaColuna_(estrutura, cabecalho)];
    if (naPlanilha !== cabecalho) {
      grafiaDiferente.push(nomeDaAba + ': "' + cabecalho + '" no CAMPOS, "' + naPlanilha
        + '" na planilha');
    }
    if (normalizarParaComparar_(campo.Obrigatorio) === 'sim'
      && normalizarParaComparar_(campo.Ativo) !== 'sim') {
      obrigatoriosDesligados.push(String(campo.Rotulo || cabecalho));
    }
  });

  if (semColuna.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      semColuna.length + ' campo(s) apontam para coluna que não existe',
      algunsExemplos_(semColuna),
      'Cadastrar um caso com um desses campos preenchidos vai estourar. '
        + 'Desligue o campo em Configurações › Cadastrar Caso, ou acrescente a coluna.'));
  }

  if (obrigatoriosDesligados.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      obrigatoriosDesligados.length + ' campo(s) obrigatório(s) estão desligados',
      algunsExemplos_(obrigatoriosDesligados),
      'Desligado, o campo não aparece no formulário — e a obrigatoriedade '
        + 'deixa de valer. Se ele é mesmo obrigatório, ligue; se não é, tire '
        + 'a marca de obrigatório, para o cadastro não mentir.'));
  }

  /*
   * A GRAFIA DIFERENTE não quebra mais nada — o sistema lê pela grafia da
   * planilha (`grafiaDaColuna_`). Mas foi ela que escondeu o achado 88: este
   * bloco dizia "os campos apontam para colunas que existem", e a Descrição
   * abria vazia. Fica à vista, para quem lê a planilha e o CAMPOS não ver dois
   * nomes para a mesma coisa sem saber por quê.
   */
  if (grafiaDiferente.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      grafiaDiferente.length + ' campo(s) com o nome escrito diferente da planilha',
      algunsExemplos_(grafiaDiferente),
      'Nada quebra: o sistema acha a coluna nos dois jeitos. Se quiser os dois iguais, '
        + 'acerte o cabeçalho na planilha ou a coluna Cabecalho na aba CAMPOS.'));
  }

  if (!semColuna.length && !obrigatoriosDesligados.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      'Os ' + (campos.length - desligadosSemColuna.length)
        + ' campos apontam para colunas que existem'));
  }

  if (desligadosSemColuna.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      desligadosSemColuna.length + ' campo(s) desligado(s) sem a coluna na planilha',
      algunsExemplos_(desligadosSemColuna),
      'Nada quebra: o campo está desligado e não aparece no formulário. Se quiser '
        + 'a aba CAMPOS limpa, exclua a linha dele — e depois aperte "Aplicar '
        + 'mudanças da planilha agora", em Configurações › Estrutura.'));
  }

  return itens;
}

function blocoDosPaineis_() {
  var itens = [];
  var componentes = lerRegistros_('PAINEIS');

  if (!componentes.length) {
    return [item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      'Não há nenhum card nem gráfico cadastrado',
      'O Trabalho abre só com a fila, e a Produtividade RECC abre vazio.',
      'Monte em Configurações › Painéis.')];
  }

  var canaisPorId = {};
  lerRegistros_('CANAIS').forEach(function (canal) {
    canaisPorId[converterParaIdentificador_(canal.Id)] = canal;
  });

  var semCanal = [];
  var semColuna = [];

  componentes.forEach(function (componente) {
    var titulo = String(componente.Titulo || componente.Id);
    var canal = canaisPorId[converterParaIdentificador_(componente.CanalId)];
    if (!canal) {
      semCanal.push(titulo);
      return;
    }

    // Cartão do Trabalho não cita coluna: a dimensão dele é uma regra de
    // contagem ('total', 'situacao', 'naCelula'), e não um cabeçalho.
    if (normalizarParaComparar_(componente.TipoWidget) === 'cartao') return;

    var estrutura = estruturaDaAba_(String(canal.Aba || ''));
    [componente.CampoDimensao, componente.CampoMedida].forEach(function (bruto) {
      var cabecalho = String(bruto || '').trim();
      if (!cabecalho) return;
      if (posicaoDaColuna_(estrutura, cabecalho) < 0) {
        semColuna.push(titulo + ' → "' + cabecalho + '"');
      }
    });
  });

  if (semCanal.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      semCanal.length + ' componente(s) apontam para um canal que não existe',
      algunsExemplos_(semCanal),
      'Eles não aparecem em tela nenhuma. Acerte o canal ou remova em '
        + 'Configurações › Painéis.'));
  }
  if (semColuna.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      semColuna.length + ' gráfico(s) apontam para coluna que não existe',
      algunsExemplos_(semColuna),
      'O gráfico abre vazio, sem dizer por quê. Acerte em Configurações › '
        + 'Painéis › Gráficos.'));
  }
  if (!semCanal.length && !semColuna.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      'Os ' + componentes.length + ' componentes apontam para canais e colunas '
        + 'que existem'));
  }

  return itens;
}

function blocoDasAnalises_() {
  var receitas = lerRegistros_('ANALISES');
  if (!receitas.length) {
    return [item_(RECC_SITUACOES_DO_LAUDO.OK, 'Nenhuma análise montada')];
  }

  var itens = [];
  var canaisPorId = {};
  lerRegistros_('CANAIS').forEach(function (canal) {
    canaisPorId[converterParaIdentificador_(canal.Id)] = canal;
  });

  receitas.forEach(function (receita) {
    var nome = String(receita.Nome || receita.Id);
    var canal = canaisPorId[converterParaIdentificador_(receita.CanalId)];

    if (!canal) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        'A análise "' + nome + '" aponta para um canal que não existe',
        'Gerar esta análise vai estourar.',
        'Acerte o canal em Configurações › Análises, ou tire a análise da lista.'));
      return;
    }

    var estrutura = estruturaDaAba_(String(canal.Aba || ''));
    var perdidas = colunasCitadas_(receita.Colunas).filter(function (cabecalho) {
      return posicaoDaColuna_(estrutura, cabecalho) < 0;
    });

    if (perdidas.length) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        'A análise "' + nome + '" cita coluna que o canal não tem',
        algunsExemplos_(perdidas),
        'A coluna sai vazia na aba gerada. Acerte em Configurações › Análises.'));
      return;
    }

    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      'A análise "' + nome + '" está coerente'
        + (receita.GeradaEm ? '' : ' (nunca gerada)')));
  });

  return itens;
}

/**
 * Os sinalizadores de prazo apontam para coisas que existem?
 *
 * Um sinalizador com a coluna errada não estoura: ele simplesmente não
 * sinaliza, e o caso vencido passa com a etiqueta verde — o pior jeito de
 * falhar num controle de prazo. Por isso o laudo confere, um a um, o canal, as
 * colunas e se há um status final onde o prazo possa parar.
 */
function blocoDosSinalizadores_() {
  if (!planilhaAtiva_().getSheetByName('SINALIZADORES')) {
    return [item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
      'A aba SINALIZADORES não existe',
      'Sem ela os selos de prazo não aparecem no Trabalho nem na Produtividade RECC.',
      'Rode atualizarPGO() no editor do Apps Script.')];
  }

  var linhas = lerRegistros_('SINALIZADORES');
  if (!linhas.length) {
    return [item_(RECC_SITUACOES_DO_LAUDO.OK, 'Nenhum sinalizador cadastrado')];
  }

  var canaisPorId = {};
  lerRegistros_('CANAIS').forEach(function (canal) {
    canaisPorId[converterParaIdentificador_(canal.Id)] = canal;
  });

  var itens = [];
  linhas.forEach(function (linha) {
    var sinalizador = sinalizadorDaLinha_(linha);
    var nome = '"' + sinalizador.nome + '"';
    var canal = canaisPorId[sinalizador.canalId];

    if (!canal) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        'O sinalizador ' + nome + ' aponta para um canal que não existe',
        'Ele não sinaliza caso nenhum.',
        'Tire-o da lista em Configurações › Sinalizadores.'));
      return;
    }
    var rotulo = 'O sinalizador ' + nome + ' (' + String(canal.Nome) + ')';

    if (!sinalizador.ativo) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK, rotulo + ' está desligado'));
      return;
    }
    if (sinalizador.prazo <= 0) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.ATENCAO, rotulo + ' está ligado sem prazo',
        'Com prazo zero ele não sinaliza nada.',
        'Defina o prazo em Configurações › Sinalizadores, ou desligue-o.'));
      return;
    }

    var estrutura = estruturaDaAba_(String(canal.Aba || ''));
    var perdidas = [sinalizador.colunaQueLiga, sinalizador.colunaDaData,
      sinalizador.colunaDaHora, sinalizador.colunaDaCondicao,
      sinalizador.colunaDaDataDaCondicao].filter(function (coluna) {
      return coluna && posicaoDaColuna_(estrutura, coluna) < 0;
    });
    if (perdidas.length) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        rotulo + ' cita coluna que a base não tem',
        algunsExemplos_(perdidas),
        'Sem ela o caso vencido passa sem selo. Acerte em Configurações › '
        + 'Sinalizadores — ou, se é a "' + RECC_COLUNA_DATA_DO_ENCAMINHAMENTO
        + '", rode atualizarPGO().'));
      return;
    }

    // A condição de parada: os quatro juntos, e cada um apontando para algo
    // que existe. Pela metade ela não para nada — e o Retido encerraria como
    // se a condição não existisse, ou nunca encerraria.
    var preenchidos = [sinalizador.statusComCondicao, sinalizador.colunaDaCondicao,
      sinalizador.valoresDaCondicao.length, sinalizador.colunaDaDataDaCondicao]
      .filter(Boolean).length;
    if (preenchidos && preenchidos < 4) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        rotulo + ' tem a condição de parada pela metade',
        'Ela pede o status, a coluna, os valores e a coluna da data — os quatro.',
        'Complete ou limpe a condição em Configurações › Sinalizadores.'));
      return;
    }
    if (temCondicaoDeParada_(sinalizador)) {
      var statusDoCanal = situacoesDoCanal_({ id: canal.Id });
      if (!statusDoCanal.some(function (situacao) {
        return condicaoBate_({ valores: [situacao.gravadoComo] }, sinalizador.statusComCondicao);
      })) {
        itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
          rotulo + ' cita o status "' + sinalizador.statusComCondicao + '", que o canal não tem',
          'A condição nunca valeria, e o status encerraria como qualquer outro.',
          'Escolha um status do canal em Configurações › Sinalizadores.'));
        return;
      }
      var campoDaCondicao = lerRegistros_('CAMPOS').filter(function (campo) {
        return String(campo.Aba) === String(canal.Aba)
          && normalizarParaComparar_(campo.Cabecalho)
            === normalizarParaComparar_(sinalizador.colunaDaCondicao);
      })[0];
      var opcoesDaCondicao = campoDaCondicao
        ? opcoesDoCampo_(lerConfiguracaoDoCampo_(campoDaCondicao), canal.Id) : [];
      var foraDaLista = opcoesDaCondicao.length ? sinalizador.valoresDaCondicao.filter(function (valor) {
        return !opcoesDaCondicao.some(function (opcao) {
          return condicaoBate_({ valores: [opcao.valor] }, valor);
        });
      }) : [];
      if (foraDaLista.length) {
        itens.push(item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
          rotulo + ' espera valor que a lista de "' + sinalizador.colunaDaCondicao + '" não tem',
          algunsExemplos_(foraDaLista),
          'Renomeou um item da lista? Acerte os valores em Configurações › Sinalizadores: '
          + 'sem isso o prazo do ' + sinalizador.statusComCondicao + ' nunca para.'));
        return;
      }
    }

    var deOndeContar = sinalizador.colunaDaData || String(canal.ColunaDaData || '').trim();
    if (!deOndeContar) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
        rotulo + ' não tem de onde começar a contar',
        'Nem ele nem o canal declaram uma coluna de data.',
        'Escolha a data em Configurações › Sinalizadores.'));
      return;
    }

    var temFinal = situacoesDoCanal_({ id: canal.Id }).some(function (situacao) {
      return situacao.final;
    });
    if (!temFinal) {
      itens.push(item_(RECC_SITUACOES_DO_LAUDO.ATENCAO,
        rotulo + ' não tem onde parar',
        'O canal não tem nenhum status marcado como final, e o prazo só para num '
        + 'status final: todo caso acabaria vermelho.',
        'Marque os status finais em Configurações › Ajustes Gerais.'));
      return;
    }

    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK, rotulo + ' está coerente',
      regraDoSinalizador_(sinalizador)));
  });
  return itens;
}

/**
 * O sistema precisa continuar tendo dono.
 *
 * "Deixar a instalação sem nenhum administrador" está na lista do que o
 * sistema nunca faz — e o jeito mais fácil de acontecer é aos poucos: alguém
 * desativa um usuário, alguém tira uma permissão, e um dia não sobra ninguém
 * que consiga abrir Configurações para desfazer.
 */
function blocoDoAcesso_() {
  var itens = [];
  var usuarios = lerRegistros_('USUARIOS');
  var niveisPorId = {};

  lerRegistros_('CATALOGO').forEach(function (linha) {
    if (normalizarParaComparar_(linha.Tipo) === 'nivelacesso') {
      niveisPorId[converterParaIdentificador_(linha.Id)] = linha;
    }
  });

  var semNivel = [];
  var comDefeito = [];
  var quantosConfiguram = 0;

  usuarios.forEach(function (usuario) {
    if (normalizarParaComparar_(usuario.Ativo) !== 'sim') return;
    var nivel = niveisPorId[converterParaIdentificador_(usuario.NivelAcessoId)];
    if (!nivel) {
      semNivel.push(String(usuario.Email || usuario.Nome));
      return;
    }
    if (normalizarParaComparar_(nivel.Ativo) !== 'sim') return;

    var permissoes = lerPermissoesDoNivel_(nivel);
    if (permissoes.defeito) {
      comDefeito.push(String(nivel.Nome) + ': ' + permissoes.defeito);
      return;
    }
    if (permissoes.acoes.indexOf(RECC_ACOES.CONFIGURAR) >= 0
      && permissoes.telas.indexOf('configuracoes') >= 0) {
      quantosConfiguram++;
    }
  });

  if (comDefeito.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      comDefeito.length + ' nível(is) com a configuração quebrada',
      algunsExemplos_(comDefeito),
      'Quem estiver nesses níveis abre o sistema com o menu vazio. A coluna '
        + 'Configuracao, em CATALOGO, precisa ser um JSON válido — o mais '
        + 'seguro é reeditar o nível por Configurações › Níveis de acesso.'));
  }

  if (semNivel.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      semNivel.length + ' usuário(s) ativo(s) com nível que não existe',
      algunsExemplos_(semNivel),
      'Essas pessoas caem na tela de acesso negado, dizendo que o nível '
        + 'sumiu. Escolha um nível para cada uma em Configurações › Usuários.'));
  }

  itens.push(quantosConfiguram > 0
    ? item_(RECC_SITUACOES_DO_LAUDO.OK,
      quantosConfiguram + ' pessoa(s) conseguem abrir Configurações')
    : item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Ninguém consegue mais abrir Configurações',
      'Nenhum usuário ativo tem, ao mesmo tempo, a permissão de configurar e '
        + 'a tela de Configurações no menu.',
      'Só dá para sair disto pela planilha: em CATALOGO, ache o nível de '
        + 'acesso da pessoa e devolva "configurar" às ações e "configuracoes" '
        + 'às telas, dentro da coluna Configuracao.'));

  var ativos = usuarios.filter(function (usuario) {
    return normalizarParaComparar_(usuario.Ativo) === 'sim';
  }).length;
  itens.push(ativos > 0
    ? item_(RECC_SITUACOES_DO_LAUDO.OK, ativos + ' usuário(s) ativo(s)')
    : item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Não há nenhum usuário ativo',
      'Ninguém entra no sistema.',
      'Cadastre pela planilha, na aba USUARIOS, ou rode instalarRECC(), que '
        + 'cadastra quem executou como administrador.'));

  return itens;
}

/**
 * A ligação entre a tela e o servidor — o "build" desta etapa.
 *
 * A tela chama o servidor pelo NOME da função, em texto. Renomear uma função
 * no servidor não quebra nada na hora: quebra quando alguém clica no botão,
 * semanas depois, e a mensagem que aparece é a do Apps Script, que não diz
 * qual função faltou. Este bloco encontra isso antes.
 */
function blocoDaTela_() {
  var itens = [];
  var telas = telasIncluidasNoIndex_();

  if (!telas.length) {
    return [item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Não consegui ler as inclusões do Index.html',
      'Sem isso não dá para conferir a ligação com o servidor.',
      'Veja se Index.html existe e se as inclusões estão escritas como '
        + "incluir('NomeDaTela').")];
  }

  var chamadas = {};
  var naoLidas = arquivosDeTelaQueFaltam_();

  telas.forEach(function (nomeDaTela) {
    if (naoLidas.indexOf(nomeDaTela) >= 0) return;
    var fonte = HtmlService.createTemplateFromFile(nomeDaTela).getRawContent();
    var achados = fonte.match(/Servidor\.chamar\('([A-Za-z0-9_]+)'/g) || [];
    achados.forEach(function (achado) {
      var nome = achado.replace("Servidor.chamar('", '').replace("'", '');
      if (!chamadas[nome]) chamadas[nome] = [];
      if (chamadas[nome].indexOf(nomeDaTela) < 0) chamadas[nome].push(nomeDaTela);
    });
  });

  if (naoLidas.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      naoLidas.length + ' arquivo(s) de tela incluídos e ausentes',
      naoLidas.join(', '),
      'O Index.html inclui esses arquivos e eles não estão no projeto: a '
        + 'página não carrega, e o Apps Script só diz o nome do primeiro. '
        + 'Copie Front-End/<Nome>.html do repositório para cá, criando cada '
        + 'um como arquivo HTML com o nome exato — sem ".html", sem acento e '
        + 'com as maiúsculas iguais.'));
  }

  var faltando = [];
  Object.keys(chamadas).forEach(function (nome) {
    if (typeof globalThis[nome] !== 'function') {
      faltando.push(nome + ' (usada em ' + chamadas[nome].join(', ') + ')');
    }
  });

  if (faltando.length) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      faltando.length + ' função(ões) que a tela chama não existem no servidor',
      algunsExemplos_(faltando),
      'O botão que chama uma dessas falha no clique, com a mensagem do Apps '
        + 'Script — que não diz qual função faltou. Ou a função foi renomeada '
        + 'no servidor e a tela não acompanhou, ou o arquivo .gs dela não '
        + 'está no projeto.'));
  } else {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      'As ' + Object.keys(chamadas).length + ' funções que a tela chama existem '
        + 'no servidor'));
  }

  // O menu promete telas; o roteador é quem as monta. Item de menu sem rota
  // leva a uma tela em branco, e em branco ninguém sabe se é erro ou é vazio.
  var roteador = '';
  try {
    roteador = HtmlService.createTemplateFromFile('Aplicacao').getRawContent();
  } catch (erro) {
    roteador = '';
  }

  if (!roteador) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'Não consegui ler o roteador (Aplicacao.html)',
      'Sem ele nenhuma tela é montada.',
      'Confira se o arquivo está no projeto.'));
    return itens;
  }

  var semRota = RECC_TELAS_DO_SISTEMA.filter(function (tela) {
    return roteador.indexOf(tela.tela + ':') < 0;
  }).map(function (tela) { return tela.titulo; });

  itens.push(semRota.length
    ? item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      semRota.length + ' tela(s) do menu não têm rota no roteador',
      algunsExemplos_(semRota),
      'Clicar no item do menu abre uma tela em branco. A rota se declara em '
        + 'Aplicacao.html, no mapa de telas.')
    : item_(RECC_SITUACOES_DO_LAUDO.OK,
      'As ' + RECC_TELAS_DO_SISTEMA.length + ' telas do menu têm rota'));

  return itens;
}

/**
 * Os arquivos de tela que o Index manda incluir e que NÃO estão no projeto.
 *
 * Mora aqui, e não no Principal, porque é a mesma conferência que o bloco da
 * tela faz — e duas versões dela acabariam discordando. É usada por três
 * lugares: o bloco do diagnóstico, o recado de erro do `incluir_` e a
 * conferência rápida do Instalador.
 */
function arquivosDeTelaQueFaltam_() {
  return telasIncluidasNoIndex_().filter(function (nome) {
    return !existeArquivoDeTela_(nome);
  });
}

/** O arquivo HTML existe no projeto do Apps Script? */
function existeArquivoDeTela_(nome) {
  try {
    HtmlService.createTemplateFromFile(nome).getRawContent();
    return true;
  } catch (erro) {
    return false;
  }
}

/**
 * A folha de estilos está inteira, e cobre o que as telas usam?
 *
 * NASCEU DE UMA PERGUNTA DA OPERAÇÃO: "desconfigurou a estilização, o que pode
 * ser?". O sistema abria, o conteúdo estava lá, e a aparência não. Desse lado
 * não dava para ver nada: o arquivo aqui estava certo. O que estava
 * desatualizado era a CÓPIA no projeto do Apps Script.
 *
 * É o caso mais comum de todos numa cópia manual: o `Estilos` fica para trás
 * enquanto as telas avançam, e o resultado é uma página que carrega e fica
 * feia — sem erro nenhum no console, porque CSS que não existe não reclama,
 * só não pinta.
 *
 * Então o bloco compara o que as telas USAM com o que o Estilos DEFINE, e diz
 * os nomes que faltam. Com a lista na mão, "está desconfigurado" vira "o
 * Estilos do projeto é mais antigo que as telas".
 */
function blocoDosEstilos_() {
  var itens = [];

  var folha;
  try {
    folha = HtmlService.createTemplateFromFile('Estilos').getRawContent();
  } catch (erro) {
    return [item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'O arquivo Estilos não está no projeto',
      'Sem ele a página carrega sem aparência nenhuma.',
      'Copie Front-End/Estilos.html do repositório e crie aqui um arquivo HTML '
        + 'chamado exatamente "Estilos".')];
  }

  // Truncada no meio é o que acontece quando a colagem de 70 KB não vai
  // inteira. As chaves desequilibradas denunciam isso na hora.
  var semComentario = folha.replace(/\/\*[\s\S]*?\*\//g, '');
  var abre = (semComentario.match(/\{/g) || []).length;
  var fecha = (semComentario.match(/\}/g) || []).length;

  if (folha.indexOf('<style>') < 0 || folha.indexOf('</style>') < 0 || abre !== fecha) {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      'A folha de estilos está incompleta',
      abre + ' chaves abertas para ' + fecha + ' fechadas'
        + (folha.indexOf('</style>') < 0 ? ', e sem o </style> no fim' : '') + '.',
      'A colagem não foi inteira. Apague o conteúdo do arquivo Estilos e cole '
        + 'de novo, do começo ao fim.'));
  } else {
    itens.push(item_(RECC_SITUACOES_DO_LAUDO.OK,
      'A folha de estilos está inteira',
      Math.round(folha.length / 1024) + ' KB, ' + abre + ' blocos de regras.'));
  }

  var faltando = classesSemEstilo_(folha);
  itens.push(faltando.length
    ? item_(RECC_SITUACOES_DO_LAUDO.FALHA,
      faltando.length + ' classe(s) que as telas usam e o Estilos não define',
      algunsExemplos_(faltando),
      'É quase sempre o mesmo motivo: o Estilos deste projeto é mais antigo '
        + 'que as telas. Copie Front-End/Estilos.html de novo, inteiro.')
    : item_(RECC_SITUACOES_DO_LAUDO.OK,
      'Toda classe que as telas usam está definida'));

  return itens;
}

/**
 * As classes escritas nas telas que a folha não define.
 *
 * Só as ESTÁTICAS — as que aparecem como class="alguma-coisa" no HTML. Classe
 * montada em tempo de execução não dá para conferir daqui, e chutar geraria
 * alarme falso, que é pior que não conferir.
 *
 * A tela de acesso negado fica de fora: ela é servida sozinha, sem o Estilos,
 * e carrega o próprio <style> dentro.
 */
function classesSemEstilo_(folha) {
  var definidas = {};
  (folha.match(/\.[a-z][a-z0-9-]*/g) || []).forEach(function (achado) {
    definidas[achado.substring(1)] = true;
  });

  var faltando = [];
  telasIncluidasNoIndex_().forEach(function (nomeDaTela) {
    if (nomeDaTela === 'Estilos') return;
    if (!existeArquivoDeTela_(nomeDaTela)) return;

    var fonte = HtmlService.createTemplateFromFile(nomeDaTela).getRawContent();
    // Uma tela com <style> próprio define as suas: não são do Estilos.
    var temEstiloProprio = fonte.indexOf('<style>') >= 0;

    (fonte.match(/class="[a-z0-9 _-]+"/g) || []).forEach(function (achado) {
      achado.substring(7, achado.length - 1).split(/\s+/).forEach(function (classe) {
        if (!classe || definidas[classe]) return;
        if (temEstiloProprio && fonte.indexOf('.' + classe) >= 0) return;
        var recado = nomeDaTela + ': .' + classe;
        if (faltando.indexOf(recado) < 0) faltando.push(recado);
      });
    });
  });
  return faltando;
}

/** Os nomes das telas que o Index.html manda incluir. */
function telasIncluidasNoIndex_() {
  var fonte;
  try {
    fonte = HtmlService.createTemplateFromFile('Index').getRawContent();
  } catch (erro) {
    return [];
  }
  var achados = fonte.match(/incluir\('([A-Za-z0-9_]+)'\)/g) || [];
  var nomes = [];
  achados.forEach(function (achado) {
    var nome = achado.replace("incluir('", '').replace("')", '');
    if (nomes.indexOf(nome) < 0) nomes.push(nome);
  });
  return nomes;
}

// ============================================================================
// O LAUDO EM TEXTO, PARA O LOG DO EDITOR
// ============================================================================

/**
 * O mesmo laudo, escrito para caber no log do Apps Script.
 *
 * Quem roda `diagnosticoRECC()` no editor não tem tela: tem o log. Um objeto
 * JSON de trezentas linhas ali é ilegível, e ilegível é o mesmo que ausente.
 */
function laudoEmTexto_(laudo) {
  var marcas = { ok: '  . ', atencao: '  ! ', falha: '  X ' };
  var linhas = [];

  linhas.push('');
  linhas.push('DIAGNOSTICO DO RECC — ' + laudo.quando);
  linhas.push(laudo.aprovado
    ? 'APROVADO — nenhuma falha'
    : 'REPROVADO — ' + laudo.resumo.falhas + ' falha(s)');
  linhas.push(laudo.resumo.total + ' verificações · '
    + laudo.resumo.oks + ' ok · '
    + laudo.resumo.atencoes + ' atenção · '
    + laudo.resumo.falhas + ' falha');
  linhas.push('');

  laudo.blocos.forEach(function (bloco) {
    linhas.push('[' + String(bloco.situacao).toUpperCase() + '] ' + bloco.titulo);
    bloco.itens.forEach(function (item) {
      linhas.push((marcas[item.situacao] || '  ? ') + item.oQue);
      if (item.detalhe) linhas.push('        ' + item.detalhe);
      if (item.comoArrumar && item.situacao !== RECC_SITUACOES_DO_LAUDO.OK) {
        linhas.push('        → ' + item.comoArrumar);
      }
    });
    linhas.push('');
  });

  return linhas.join('\n');
}

/** A marca de que as sub-abas do Trabalho já foram montadas (Etapa 84). */
const RECC_CHAVE_DAS_SUB_ABAS = 'MIGRACAO.SUB_ABAS_DO_TRABALHO';

/**
 * Monta as sub-abas do Trabalho como o PO pediu (Etapa 84), e os filtros da RET.
 *
 *   RET   "Casos em aberto": 1º Retido ainda não transmitido (Status proposta
 *         diferente de Transmitido e de Sem alteração — a regra do prazo),
 *         2º Pendente, 3º Contatando, 4º Não trabalhado, 5º Acompanhamento; do
 *         mais antigo para o mais recente. "Casos concluídos": os demais.
 *         Filtros: Status, Tentativas de contato, Status proposta, Analista,
 *         Canal de origem e Cód. do produto e produto.
 *   Mesa  "Casos em andamento": Em andamento, do mais antigo para o mais
 *         recente. "Casos concluídos": os demais.
 *   VG    sem sub-abas (pedido do PO).
 *
 * Roda UMA VEZ: depois, quem manda é Configurações › Canais de trabalho. Canal
 * que já tem sub-abas não é tocado. Status que a planilha não tem fica de fora,
 * e o laudo diz qual — o "Acompanhamento", criado pelo PO, pode não existir.
 */
function montarAsSubAbasDoTrabalho_(pulados, paraVoce) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('CANAIS')
    || posicaoDaColuna_(estruturaDaAba_('CANAIS'), 'SubAbasDoTrabalho') < 0) {
    pulados.push('as sub-abas do Trabalho: a coluna CANAIS.SubAbasDoTrabalho ainda não existe');
    return feito;
  }
  if (String(valorDaConfiguracao_(RECC_CHAVE_DAS_SUB_ABAS, '') || '').trim()) {
    pulados.push('as sub-abas do Trabalho já foram montadas (agora quem manda é Configurações)');
    return feito;
  }
  var canais = canaisVisiveis_();
  function montar(aba, abas, pedidos) {
    var canal = canais.filter(function (um) { return um.aba === aba; })[0];
    if (!canal) { pulados.push('as sub-abas: o canal ' + aba + ' não está ligado'); return; }
    if (String(canal.subAbasDoTrabalho || '').trim()) {
      pulados.push(canal.nome + ': já tem sub-abas');
      return;
    }
    var situacoes = situacoesDoCanal_(canal);
    var faltando = [];
    var status = [];
    pedidos.forEach(function (pedido) {
      var achado = situacoes.filter(function (um) {
        return normalizarParaComparar_(um.gravadoComo) === normalizarParaComparar_(pedido.status)
          || normalizarParaComparar_(um.nome) === normalizarParaComparar_(pedido.status);
      })[0];
      if (!achado) { faltando.push('"' + pedido.status + '"'); return; }
      var regra = { status: achado.gravadoComo };
      if (pedido.rotulo) regra.rotulo = pedido.rotulo;
      if (pedido.condicao) {
        var coluna = grafiaDaColuna_(canal.aba, pedido.condicao.coluna);
        if (posicaoDaColuna_(estruturaDaAba_(canal.aba), coluna) < 0) {
          faltando.push('"' + pedido.status + '" (a base não tem a coluna "' + pedido.condicao.coluna + '")');
          return;
        }
        regra.coluna = coluna;
        regra.saiCom = pedido.condicao.saiCom;
      }
      status.push(regra);
    });
    if (!status.length) {
      paraVoce.push(canal.nome + ': as sub-abas do Trabalho NÃO foram montadas — nenhum destes '
        + 'status existe: ' + faltando.join(', ') + '. Monte em Configurações › Canais de trabalho.');
      return;
    }
    atualizarRegistro_('CANAIS', canal.id, { SubAbasDoTrabalho: JSON.stringify({
      abas: abas, status: status, ordem: ['antigos', 'recentes'] }) });
    feito.push(canal.nome + ': sub-abas "' + abas[0] + '" (' + status.map(function (regra) {
      return regra.rotulo || regra.status;
    }).join(', ') + ') e "' + abas[1] + '"');
    if (faltando.length) {
      paraVoce.push(canal.nome + ': ficaram de fora da aba "' + abas[0] + '" os status que a '
        + 'planilha não tem: ' + faltando.join(', ') + '. Crie em Configurações › Ajustes Gerais '
        + 'e acrescente em Configurações › Canais de trabalho.');
    }
  }

  montar('BASE_RET', ['Casos em aberto', 'Casos concluídos'], [
    { status: 'Retido', rotulo: 'Aguardando transmissão',
      condicao: { coluna: 'Status proposta', saiCom: ['Transmitido', 'Sem alteração'] } },
    { status: 'Pendente' }, { status: 'Contatando' }, { status: 'Não trabalhado' },
    { status: 'Acompanhamento' }]);
  montar('BASE_MESA', ['Casos em andamento', 'Casos concluídos'], [{ status: 'Em andamento' }]);
  feito = feito.concat(montarOsFiltrosDaRet_(canais, paraVoce));

  gravarConfiguracao_(RECC_CHAVE_DAS_SUB_ABAS, 'Etapa 84 — '
    + formatarData_(new Date(), 'dd/MM/yyyy HH:mm'));
  esquecerEstruturaLida_('CANAIS');
  return feito;
}

/** Os filtros do Trabalho da RET, na ordem do PO (Etapa 84). */
function montarOsFiltrosDaRet_(canais, paraVoce) {
  var ret = canais.filter(function (um) { return um.aba === 'BASE_RET'; })[0];
  if (!ret || String(ret.filtrosDoTrabalho || '').trim()) return [];
  var ativos = camposAtivosDoCanal_(ret.id);
  var faltando = [];
  var chaves = ['Status', 'Tentativas de contato', 'Status proposta', 'Analista',
    'Canal de origem', 'Cód. do produto e produto'].map(function (nome) {
    var procurado = normalizarParaComparar_(nome);
    var campo = ativos.filter(function (um) {
      return normalizarParaComparar_(um.Rotulo) === procurado
        || normalizarParaComparar_(um.Cabecalho) === procurado;
    })[0];
    if (!campo) faltando.push('"' + nome + '"');
    return campo ? String(campo.ChaveTecnica) : '';
  }).filter(function (chave) { return chave; });
  if (!chaves.length) return [];
  atualizarRegistro_('CANAIS', ret.id, { FiltrosDoTrabalho: chaves.join(', ') });
  if (faltando.length) {
    paraVoce.push('RET: os filtros do Trabalho ficaram sem ' + faltando.join(', ')
      + ' — o campo não existe ou está desligado. Ajuste em Configurações › Canais de trabalho.');
  }
  return ['RET: os filtros do Trabalho ficaram ' + chaves.length + ' (Status, Tentativas de contato, '
    + 'Status proposta, Analista, Canal de origem, Cód. do produto e produto — os que existem)'];
}

/**
 * O aviso de retenção no Chat da RET (Etapa 95): liga o aviso e põe a meta do
 * dia que o PO informou (6 retenções por analista) — só se os campos estão
 * vazios, para não desfazer o que for mudado em Configurações. A meta do mês
 * fica em branco: quem informa é o PO. Sem o endereço do Chat, nada é enviado.
 */
function prepararOAvisoNoChatDaRet_(pulados) {
  if (!planilhaAtiva_().getSheetByName('CANAIS')
      || posicaoDaColuna_(estruturaDaAba_('CANAIS'), 'MetaDeRetencoesPorDia') < 0) {
    pulados.push('o aviso no Chat: as colunas novas da CANAIS ainda não existem');
    return [];
  }
  var ret = lerRegistros_('CANAIS').filter(function (canal) { return canal.Aba === 'BASE_RET'; })[0];
  if (!ret) return [];
  var mudar = {};
  if (String(ret.AvisoDeRetencaoNoChat === undefined ? '' : ret.AvisoDeRetencaoNoChat).trim() === '') {
    mudar.AvisoDeRetencaoNoChat = 'SIM';
  }
  if (String(ret.MetaDeRetencoesPorDia === undefined ? '' : ret.MetaDeRetencoesPorDia).trim() === '') {
    mudar.MetaDeRetencoesPorDia = 6;
  }
  if (!Object.keys(mudar).length) return [];
  atualizarRegistro_('CANAIS', ret.Id, mudar);
  esquecerEstruturaLida_('CANAIS');
  return ['RET: o aviso de retenção no Chat ficou ligado, com a meta do dia de 6 retenções por '
    + 'analista. Falta o endereço do Chat e a meta do mês, em Configurações › Canais de trabalho'];
}

/**
 * A descrição de cada canal, o texto embaixo do nome no seletor de canal
 * (Etapa 94, pedido do PO). `antiga` é a que o instalador gravava até a 1.93.
 */
const RECC_DESCRICOES_DOS_CANAIS = {
  BASE_RET: { antiga: 'Relacionamento estratégico de clientes', nova: 'Retenção de clientes do VI' },
  BASE_MESA: { antiga: 'Atendimento a casos prioritários', nova: 'Atendimento aos corretores de elite' },
  BASE_VG: { antiga: 'Vida em Grupo', nova: 'Piloto de retenção Vida Empresarial' }
};

/**
 * Troca a descrição dos canais na planilha que já está em uso (Etapa 94).
 *
 * Só troca a que ainda é a ANTIGA (ou está vazia): a descrição se edita em
 * Configurações › Canais de trabalho, e a que alguém escreveu lá não some por
 * causa de uma atualização. Essa fica como está, com um aviso. Rodar de novo
 * não faz nada — a nova já não é a antiga.
 */
function trocarAsDescricoesDosCanais_(pulados, paraVoce) {
  if (!planilhaAtiva_().getSheetByName('CANAIS')) {
    pulados.push('as descrições dos canais: a aba CANAIS ainda não existe');
    return [];
  }
  var feito = [];
  lerRegistros_('CANAIS').forEach(function (canal) {
    var regra = RECC_DESCRICOES_DOS_CANAIS[String(canal.Aba || '')];
    if (!regra) return;
    var atual = String(canal.Descricao || '').trim();
    if (atual === regra.nova) return;
    if (atual && normalizarParaComparar_(atual) !== normalizarParaComparar_(regra.antiga)) {
      paraVoce.push(canal.Nome + ': a descrição NÃO foi trocada para "' + regra.nova + '" — ela foi '
        + 'mudada para "' + atual + '". Se quiser a nova, troque em Configurações › Canais de trabalho.');
      return;
    }
    atualizarRegistro_('CANAIS', canal.Id, { Descricao: regra.nova });
    feito.push(canal.Nome + ': a descrição agora é "' + regra.nova + '"');
  });
  if (feito.length) esquecerEstruturaLida_('CANAIS');
  return feito;
}

/** A marca de que o Tipo de emissão já entrou nos filtros da RET (Etapa 93). */
const RECC_CHAVE_DO_FILTRO_DE_EMISSAO = 'MIGRACAO.FILTRO_TIPO_DE_EMISSAO';

/**
 * Pedido do PO (Etapa 93): "na aba trabalho adicione apenas mais um filtro para
 * a RET que será o do tipo de emissão" — um campo de lista que ele criou na
 * planilha (PPW, Emissão manual, Salesforce e Kivida), no FIM da lista (7º).
 *
 * Roda UMA VEZ, como os cards e as sub-abas: depois, quem manda nos filtros é
 * Configurações › Canais de trabalho. Acha o campo pelo rótulo ou pelo
 * cabeçalho "Tipo de emissão"; não acha (ou não é lista ligada), não mexe em
 * nada, não marca e avisa — na próxima atualização tenta de novo.
 */
function acrescentarOTipoDeEmissaoNosFiltrosDaRet_(pulados, paraVoce) {
  if (!planilhaAtiva_().getSheetByName('CANAIS')
      || posicaoDaColuna_(estruturaDaAba_('CANAIS'), 'FiltrosDoTrabalho') < 0) {
    pulados.push('o filtro Tipo de emissão da RET: a coluna CANAIS.FiltrosDoTrabalho ainda não existe');
    return [];
  }
  if (String(valorDaConfiguracao_(RECC_CHAVE_DO_FILTRO_DE_EMISSAO, '') || '').trim()) {
    pulados.push('o filtro Tipo de emissão da RET já foi acrescentado (agora quem manda é Configurações)');
    return [];
  }
  var ret = canaisVisiveis_().filter(function (canal) { return canal.aba === 'BASE_RET'; })[0];
  if (!ret) { pulados.push('o filtro Tipo de emissão: o canal BASE_RET não está ligado'); return []; }

  var campo = camposAtivosDoCanal_(ret.id).filter(function (um) {
    return normalizarParaComparar_(um.Rotulo) === 'tipodeemissao'
      || normalizarParaComparar_(um.Cabecalho) === 'tipodeemissao';
  })[0];
  if (!campo || normalizarParaComparar_(campo.TipoCampo) !== 'seletor') {
    paraVoce.push('RET: o filtro "Tipo de emissão" NÃO foi acrescentado ao Trabalho — '
      + (campo ? 'o campo existe, mas não é de lista' : 'não achei um campo ligado com esse nome')
      + '. Ajuste e rode atualizarPGO() de novo, ou acrescente em Configurações › Canais de trabalho.');
    return [];
  }

  var chave = String(campo.ChaveTecnica);
  var lista = String(ret.filtrosDoTrabalho || '').split(',').map(function (um) {
    return String(um || '').trim();
  }).filter(function (um) { return um; });
  if (!lista.length) {
    paraVoce.push('RET: o filtro "Tipo de emissão" NÃO foi acrescentado — a RET usa os filtros de '
      + 'sempre (nenhum escolhido). Escolha em Configurações › Canais de trabalho.');
    return [];
  }
  var jaTem = lista.some(function (um) {
    return normalizarParaComparar_(um) === normalizarParaComparar_(chave);
  });
  if (!jaTem && lista.length >= RECC_FILTROS_ESCOLHIDOS_NO_TRABALHO) {
    paraVoce.push('RET: o filtro "Tipo de emissão" NÃO foi acrescentado — já há '
      + lista.length + ' filtros. Troque um deles em Configurações › Canais de trabalho.');
    return [];
  }
  if (!jaTem) {
    lista.push(chave);
    atualizarRegistro_('CANAIS', ret.id, { FiltrosDoTrabalho: lista.join(', ') });
    esquecerEstruturaLida_('CANAIS');
  }
  gravarConfiguracao_(RECC_CHAVE_DO_FILTRO_DE_EMISSAO, 'Etapa 93 — '
    + formatarData_(new Date(), 'dd/MM/yyyy HH:mm'));
  return [jaTem ? 'RET: o filtro Tipo de emissão já estava no Trabalho'
    : 'RET: o filtro Tipo de emissão entrou no Trabalho, em ' + lista.length + 'º lugar'];
}

/** A marca de que os cards da RET já foram montados — para não desfazer o que o PO mudar depois. */
const RECC_CHAVE_DOS_CARDS_DA_RET = 'MIGRACAO.CARDS_DA_RET';

/**
 * Monta os cards do Trabalho da RET na ordem que o PO pediu (Etapa 44): "total
 * de casos, aguardando transmissão (que vem da coluna Status proposta que
 * criei depois), pendente, contatando".
 *
 * Roda UMA VEZ: depois disso, quem manda nos cards é a tela de Configurações, e
 * rodar o atualizarPGO de novo não pode desfazer o que o PO arrumou lá. Só mexe
 * se achar as quatro coisas — o campo Status proposta com "Aguardando
 * transmissão" e os status Pendente e Contatando. Faltando alguma, não mexe em
 * nada e diz o que falta: montar pela metade trocaria os cards dele por menos.
 */
function montarOsCardsDaRet_(pulados, paraVoce) {
  var feito = [];
  if (!planilhaAtiva_().getSheetByName('PAINEIS') || !planilhaAtiva_().getSheetByName('CANAIS')) {
    pulados.push('os cards da RET: as abas ainda não existem');
    return feito;
  }
  if (String(valorDaConfiguracao_(RECC_CHAVE_DOS_CARDS_DA_RET, '') || '').trim()) {
    pulados.push('os cards da RET já foram montados (agora quem manda é Configurações)');
    return feito;
  }
  var ret = canaisVisiveis_().filter(function (canal) { return canal.aba === 'BASE_RET'; })[0];
  if (!ret) { pulados.push('o canal BASE_RET não está ligado'); return feito; }

  var faltando = [];
  var situacoes = situacoesDoCanal_(ret);
  function status(nome) {
    var achado = situacoes.filter(function (s) {
      return normalizarParaComparar_(s.gravadoComo) === normalizarParaComparar_(nome)
        || normalizarParaComparar_(s.nome) === normalizarParaComparar_(nome);
    })[0];
    if (!achado) faltando.push('o status "' + nome + '"');
    return achado;
  }
  var pendente = status('Pendente');
  var contatando = status('Contatando');

  var aguardando = null;
  var campo = camposAtivosDoCanal_(ret.id).filter(function (um) {
    return normalizarParaComparar_(um.Cabecalho) === 'statusproposta';
  })[0];
  if (!campo) {
    faltando.push('o campo "Status proposta"');
  } else {
    var opcao = opcoesDoCampo_(lerConfiguracaoDoCampo_(campo), ret.id).filter(function (o) {
      return normalizarParaComparar_(o.valor) === 'aguardandotransmissao';
    })[0];
    if (!opcao) faltando.push('o item "Aguardando transmissão" na lista do Status proposta');
    else aguardando = { coluna: grafiaDaColuna_(ret.aba, campo.Cabecalho), valor: opcao.valor };
  }

  if (faltando.length) {
    paraVoce.push('Os cards do Trabalho da RET NÃO foram montados, porque falta ' + faltando.join(', ')
      + '. Crie o que falta (ou ajuste o nome) e rode atualizarPGO() de novo — ou monte os '
      + 'cards em Configurações › Painéis › Cards do Trabalho.');
    return feito;
  }

  salvarCardsDoPainel('trabalho', ret.id, [
    { titulo: 'Total de casos', dimensao: 'total', filtro: '', cor: 'neutro', mostrar: true },
    { titulo: 'Aguardando transmissão', dimensao: 'valor', coluna: aguardando.coluna,
      filtro: aguardando.valor, cor: 'atencao', mostrar: true },
    { titulo: pendente.nome, dimensao: 'situacao', filtro: pendente.gravadoComo,
      cor: pendente.tom || 'neutro', mostrar: true },
    { titulo: contatando.nome, dimensao: 'situacao', filtro: contatando.gravadoComo,
      cor: contatando.tom || 'neutro', mostrar: true }
  ]);
  gravarConfiguracao_(RECC_CHAVE_DOS_CARDS_DA_RET, 'Etapa 44 — '
    + formatarData_(new Date(), 'dd/MM/yyyy HH:mm'));
  feito.push('RET: os cards do Trabalho ficaram Total de casos, Aguardando transmissão (do '
    + 'Status proposta), Pendente e Contatando — os outros foram desligados');
  return feito;
}

/*
 * ============================================================================
 * A MIGRAÇÃO DOS NOMES DAS COLUNAS (Etapa 103, versão 2.03, pedido do PO)
 * ============================================================================
 * Roda no fim do atualizarPGO (depois das migrações antigas, que ainda falam
 * nos nomes de dentro). Segura de repetir: o que já está com o nome novo fica.
 * A instalação nova já nasce com os nomes novos (criarAbaDoContrato_).
 *
 *   1. troca os cabeçalhos da BASE_RET, da BASE_MESA e das duas listas de
 *      analistas (RECC_NOMES_NOVOS_DAS_COLUNAS) — só a linha 1: os dados das
 *      linhas não mudam;
 *   2. _ExcluidoEm / _ExcluidoPor viram _Excluido_em / _Excluido_por em TODAS
 *      as abas (pedido do PO);
 *   3. apaga da Mesa "Mudar status em" e "Mudar status para", e das listas de
 *      analistas "Matricula" e "Equipe" (decisões dele); cria o Cargo_colab
 *      logo depois do Nome_colab;
 *   4. o rodapé: "PGO — Prisma Gestão Operacional" vira "Prisma - RECC".
 *
 * As CONFIGURAÇÕES não mudam: dentro do Prisma a coluna continua com o nome de
 * sempre (ver RECC_NOMES_NOVOS_DAS_COLUNAS, em Base.gs) — o Canais de trabalho,
 * o Cadastrar Caso, os Painéis e as telas seguem iguais. Mesmo sem rodar, o
 * Prisma funciona: ele lê os dois nomes. A migração é para a PLANILHA ficar
 * com os nomes que o PO escolheu.
 * ============================================================================
 */
var RECC_PLATAFORMA_ANTIGA = 'PGO — Prisma Gestão Operacional';
var RECC_PLATAFORMA_NOVA = 'Prisma - RECC';

function migrarNomesDasColunas_() {
  var feito = [];
  var pulados = [];
  var planilha = planilhaAtiva_();

  // 1 e 2: os cabeçalhos.
  planilha.getSheets().forEach(function (aba) {
    var nomeDaAba = aba.getName();
    var largura = aba.getLastColumn();
    if (largura < 1) return;
    var faixa = aba.getRange(1, 1, 1, largura);
    var cabecalhos = faixa.getValues()[0].map(function (v) { return String(v === null || v === undefined ? '' : v).trim(); });
    var existentes = {};
    cabecalhos.forEach(function (c) { existentes[c] = true; });
    var pares = nomesNovosDaAba_(nomeDaAba).concat([['_ExcluidoEm', '_Excluido_em'], ['_ExcluidoPor', '_Excluido_por']]);
    var trocados = [];
    var novos = cabecalhos.map(function (cabecalho) {
      if (!cabecalho) return cabecalho;
      var par = pares.filter(function (um) {
        return normalizarParaComparar_(um[0]) === normalizarParaComparar_(cabecalho)
          || normalizarParaComparar_(um[1]) === normalizarParaComparar_(cabecalho);
      })[0];
      if (!par || par[1] === cabecalho || existentes[par[1]]) return cabecalho;
      trocados.push(cabecalho + ' → ' + par[1]);
      return par[1];
    });
    if (trocados.length) {
      faixa.setValues([novos]);
      feito.push(nomeDaAba + ': ' + trocados.length + ' cabeçalho(s) com o nome novo (' + trocados.join(', ') + ')');
    }
  });
  esquecerEstruturaLida_();

  // 3: as colunas que saem, e a que nasce.
  var apagar = function (nomeDaAba, nomes) {
    var aba = planilha.getSheetByName(nomeDaAba);
    if (!aba || aba.getLastColumn() < 1) return;
    var cabecalhos = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0];
    var alvos = nomes.map(normalizarParaComparar_);
    for (var i = cabecalhos.length - 1; i >= 0; i--) {
      if (alvos.indexOf(normalizarParaComparar_(cabecalhos[i])) < 0) continue;
      var linhas = aba.getLastRow();
      var preenchidas = linhas > 1 ? aba.getRange(2, i + 1, linhas - 1, 1).getValues()
        .filter(function (linha) { return String(linha[0] === null || linha[0] === undefined ? '' : linha[0]).trim() !== ''; }).length : 0;
      aba.deleteColumns(i + 1, 1);
      feito.push(nomeDaAba + '.' + cabecalhos[i] + ' apagada' + (preenchidas ? ' (tinha ' + preenchidas + ' célula(s) preenchida(s))' : ' (estava vazia)'));
    }
  };
  apagar('BASE_MESA', ['Mudar status em', 'Mudar status para']);
  ['ANALISTAS_CENTRAL', 'ANALISTAS_COBRANCA'].forEach(function (nomeDaAba) {
    apagar(nomeDaAba, ['Matricula', 'Equipe']);
    var aba = planilha.getSheetByName(nomeDaAba);
    if (!aba || aba.getLastColumn() < 1) return;
    var cabecalhos = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(normalizarParaComparar_);
    if (cabecalhos.indexOf(normalizarParaComparar_('Cargo_colab')) >= 0) return;
    var depoisDe = cabecalhos.indexOf(normalizarParaComparar_('Nome_colab'));
    var posicao = (depoisDe < 0 ? cabecalhos.length : depoisDe + 1) + 1;
    aba.insertColumnsAfter(posicao - 1, 1);
    aba.getRange(1, posicao).setValue('Cargo_colab');
    feito.push(nomeDaAba + '.Cargo_colab criada');
  });
  esquecerEstruturaLida_();

  if (!feito.length) pulados.push('as colunas já estavam com os nomes novos');

  // 4: o rodapé.
  if (String(valorDaConfiguracao_('IDENTIDADE.PLATAFORMA', '')) === RECC_PLATAFORMA_ANTIGA) {
    gravarConfiguracao_('IDENTIDADE.PLATAFORMA', RECC_PLATAFORMA_NOVA);
    feito.push('rodapé: "' + RECC_PLATAFORMA_NOVA + '"');
  }
  esquecerEstruturaLida_();
  esquecerCacheDaConfiguracao_();
  return { feito: feito, pulados: pulados };
}

