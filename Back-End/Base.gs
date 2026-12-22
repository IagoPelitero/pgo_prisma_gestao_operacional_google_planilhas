/**
 * ============================================================================
 * PGO — Base.gs · como o sistema fala com a planilha
 * ============================================================================
 * A fundação. Nada aqui sabe o que é um caso, um canal ou um usuário:
 * são as três peças que todo o resto usa para chegar à planilha.
 *
 * O QUE TEM AQUI DENTRO, nesta ordem:
 *
 *   1. O CONTRATO DAS ABAS
 *   2. O GERADOR DE Id
 *   3. A PORTA ÚNICA PARA O GOOGLE PLANILHAS
 *
 * Procure pelo banner com ##### para pular de uma seção à outra.
 * ============================================================================
 */

/* ############################################################################
   #
   #  SEÇÃO 1 de 3 · O CONTRATO DAS ABAS
   #
   ############################################################################ */

/**
 * ============================================================================
 * O contrato das abas
 * ============================================================================
 * Plataforma PGO (Pelitero Labs) · operação RECC (Porto Seguro)
 *
 * Este arquivo é só declaração: nomes de aba, cabeçalhos e tipos. Não chama
 * nada e não depende de nenhum outro arquivo — pode ser lido primeiro sem
 * risco.
 *
 * COMO LER
 * --------
 *   c = o Cabeçalho, exatamente como aparece na linha 1 da planilha
 *   t = o Tipo do dado, que decide o formato da célula
 *   p = Protegido: a interface não renomeia nem exclui (no máximo esconde)
 *
 * O cabeçalho é o contrato — não a posição da coluna. Reordenar colunas na
 * planilha não quebra nada. Ver Base.gs.
 * ============================================================================
 */

/**
 * Os tipos de dado. Cada um decide, e isso é o ponto do arquivo inteiro,
 * COMO a célula é formatada antes de receber o valor.
 *
 *   ID       0000000010 precisa continuar 0000000010, e não virar o número 10
 *   DINHEIRO a célula guarda 1234.56 e MOSTRA R$ 1.234,56 — formato, não texto
 *   DATA     data de verdade, para o Power BI filtrar sem conversão
 */
const RECC_TIPO_DE_DADO = {
  IDENTIFICADOR: 'identificador',
  TEXTO: 'texto',
  TEXTO_LONGO: 'textoLongo',
  DATA: 'data',
  HORA: 'hora',
  DATA_HORA: 'dataHora',
  DINHEIRO: 'dinheiro',
  NUMERO: 'numero',
  SIM_OU_NAO: 'simOuNao'
};

/** O formato de célula de cada tipo. Aplicado na linha ANTES de gravar. */
const RECC_FORMATO_DA_CELULA = {
  identificador: '@',
  texto: '@',
  textoLongo: '@',
  data: 'dd/MM/yyyy',
  hora: 'HH:mm',
  dataHora: 'dd/MM/yyyy HH:mm',
  dinheiro: '"R$ "#,##0.00',
  numero: '#,##0.##',
  simOuNao: '@'
};

/** Fuso da operação. O Apps Script roda em UTC e viraria o dia às 21 h. */
const RECC_FUSO_HORARIO = 'America/Sao_Paulo';

/** Maior Id possível: 10 casas decimais. */
const RECC_MAIOR_IDENTIFICADOR = 9999999999;

/**
 * AS COLUNAS CALCULADAS — o valor que o sistema tira de outra coluna.
 *
 * Hoje é uma só: os meses de vigência do VG, contados do início até HOJE.
 *
 * O PO foi explícito sobre o comportamento: "ele grava apenas o registro, que
 * pode ser alterado se o analista o fizer". Ou seja, o número na planilha é um
 * RETRATO do último salvamento — não se atualiza sozinho com o passar dos
 * meses. Quem precisa estar certo hoje é o ALERTA da tela, e esse é
 * recalculado na hora em que a tela monta.
 *
 * Escrito como declaração, e não como um `if` no meio do cadastro, porque o
 * próximo canal vai querer a sua própria conta — e aí é uma linha aqui.
 */
const RECC_COLUNAS_CALCULADAS = {
  BASE_VG: [
    {
      cabecalho: 'Meses de vigência',
      daColuna: 'Início da vigência',
      conta: 'mesesInteirosAteHoje'
    }
  ]
};

/**
 * Quantos meses INTEIROS se passaram entre a data e hoje.
 *
 * Inteiros: de 15/03 até 14/09 são cinco meses, e não seis — o sexto só fecha
 * no dia 15. Contar o mês pela metade daria 18 a quem tem 17 e meio, e o
 * alerta de 18 meses, que é justamente o que a operação olha, deixaria passar.
 *
 * Data no futuro devolve 0, e não negativo: uma vigência que ainda não começou
 * tem zero mês de vigência. Negativo cairia no alerta de "menos de 18" e
 * pintaria de vermelho um caso que está só adiantado.
 */
function mesesInteirosAteHoje_(data) {
  if (!data) return '';

  var hoje = new Date();
  var meses = (hoje.getFullYear() - data.getFullYear()) * 12
    + (hoje.getMonth() - data.getMonth());

  // O mês corrente só conta quando o dia já chegou.
  if (hoje.getDate() < data.getDate()) meses--;

  return meses > 0 ? meses : 0;
}

/**
 * Preenche as colunas calculadas da aba, se ela tiver alguma.
 *
 * Chamada na criação E na edição: é o que faz o número acompanhar quando o
 * analista corrige a data de início. Coluna de origem em branco deixa a
 * calculada em branco — inventar zero diria "zero mês de vigência" para um
 * caso que só está com a data faltando.
 */
function preencherColunasCalculadas_(nomeDaAba, paraGravar, registroAtual) {
  var regras = RECC_COLUNAS_CALCULADAS[nomeDaAba];
  if (!regras) return;

  var estrutura = estruturaDaAba_(nomeDaAba);

  regras.forEach(function (regra) {
    if (posicaoDaColuna_(estrutura, regra.cabecalho) < 0) return;

    // O valor da origem pode vir na gravação ou já estar no registro: numa
    // edição que não mexe na data de início, ela não vem em `paraGravar`.
    var origem = paraGravar.hasOwnProperty(regra.daColuna)
      ? paraGravar[regra.daColuna]
      : (registroAtual || {})[regra.daColuna];

    var quando = converterParaData_(origem);
    if (!quando) return;

    if (regra.conta === 'mesesInteirosAteHoje') {
      paraGravar[regra.cabecalho] = mesesInteirosAteHoje_(quando);
    }
  });
}

/**
 * OS ALERTAS DA LINHA — quando um valor pede atenção na tela.
 *
 * Pedido do PO no VG: vigência abaixo de 18 meses e margem abaixo de 25,5
 * ficam VERMELHAS. Ele foi específico sobre onde: **só nas telas do PGO**, e
 * não na planilha.
 *
 * A regra mora AQUI, e não espalhada na tela, porque ela vale em dois lugares
 * — a fila do Trabalho e o caso aberto — e duas cópias divergiriam no primeiro
 * ajuste de limite.
 *
 * `abaixoDe` é o vermelho. `noLimite` e `acima` são as outras duas cores, para
 * a regra que tem três faixas: pedido do PO para a vigência do VG — "abaixo de
 * 18 meses fica em vermelho, 18 meses exato fica amarelo e mais que 18 meses
 * fica verde, assim os analistas conseguem ver com mais facilidade". Regra sem
 * as duas continua só com o vermelho, como a margem.
 */
const RECC_ALERTAS_DA_LINHA = {
  BASE_VG: [
    {
      cabecalho: 'Meses de vigência',
      abaixoDe: 18,
      recado: 'Vigência de menos de 18 meses',
      noLimite: { tom: 'atencao', recado: 'Vigência de exatamente 18 meses' },
      acima: { tom: 'bom', recado: 'Vigência acima de 18 meses' }
    },
    {
      cabecalho: 'Margem de contribuição',
      abaixoDe: 25.5,
      recado: 'Margem abaixo de 25,5%'
    }
  ]
};

/**
 * A cor desta célula e o motivo — vermelho, amarelo ou verde —, ou null.
 *
 * O vermelho é o alerta de sempre (`abaixoDe`). O amarelo e o verde só existem
 * na regra que os declara: a vigência do VG.
 *
 * Compara pelo NOME da coluna, como todo o resto do sistema. Valor em branco
 * NÃO ganha cor: campo não preenchido é campo não preenchido, e pintar de
 * vermelho o que ninguém digitou ainda ensina a ignorar o vermelho.
 */
function faixaDaCelula_(nomeDaAba, cabecalho, valor) {
  var regras = RECC_ALERTAS_DA_LINHA[nomeDaAba];
  if (!regras) return null;

  var texto = String(valor === null || valor === undefined ? '' : valor).trim();
  if (!texto) return null;

  var numero = Number(String(texto).replace(',', '.'));
  if (isNaN(numero)) return null;

  var achada = null;
  regras.forEach(function (regra) {
    if (normalizarParaComparar_(regra.cabecalho) === normalizarParaComparar_(cabecalho)) {
      achada = regra;
    }
  });
  if (!achada) return null;

  if (numero < achada.abaixoDe) return { tom: 'ruim', recado: achada.recado };
  if (numero === achada.abaixoDe && achada.noLimite) return achada.noLimite;
  if (numero > achada.abaixoDe && achada.acima) return achada.acima;
  return null;
}

/**
 * Colunas de controle, acrescentadas ao FIM das abas de dado.
 *
 * O prefixo "_" marca coluna de sistema e sinaliza ao Power BI o que ignorar.
 * `_Visivel` é editável na mão, direto na planilha: é assim que uma linha
 * ocultada volta a aparecer.
 */
const RECC_COLUNAS_DE_CONTROLE = [
  { cabecalho: '_Visivel', tipo: 'texto', protegido: true },
  // Com o sublinhado desde a 2.03 (pedido do PO, "em todas as abas do Prisma").
  // O nome sem ele é o mesmo para o sistema: a comparação ignora o "_".
  { cabecalho: '_Excluido_em', tipo: 'dataHora', protegido: true },
  { cabecalho: '_Excluido_por', tipo: 'identificador', protegido: true },
  { cabecalho: '_Origem', tipo: 'texto', protegido: true }
];

/*
 * OS NOMES NOVOS DAS COLUNAS (Etapa 103, versão 2.03, pedido do PO): a BASE_RET,
 * a BASE_MESA e as duas listas de analistas passaram a ter nomes "de banco de
 * dados" — Valor_premio_retido, Data_reteve, Nome_colab. A planilha do PO com o
 * de-para é a fonte desta tabela; decisões dele: a última mudança de status e
 * quem mudou têm na Mesa os nomes da RET (Data_ultimo_status,
 * Colab_alteracao_status); Area_responsavel_caso (sem o erro de digitação); a
 * Mesa perdeu "Mudar status em/para"; o VG fica como está.
 *
 * Cada par é [nome de dentro, nome na planilha]. DUAS CAMADAS:
 *   - NA PLANILHA (a linha 1), o nome novo: é o que o PO escolheu para a base;
 *   - DENTRO DO PRISMA — o código, as configurações (Canais, Cadastrar Caso,
 *     Painéis…), as telas, a exportação —, o nome de sempre. É ele que a tela
 *     mostra: o nome amigável que o PO pediu ("Nome do cliente", e não
 *     "Nome_segurado").
 * A tradução acontece num lugar só, ao ler o cabeçalho (estruturaDaAba_), e ao
 * escrever um cabeçalho novo (nomeNaPlanilha_). A planilha que ainda não passou
 * pela migração (migrarNomesDasColunas_, no atualizarPGO) funciona igual: o
 * nome de dentro também é aceito na linha 1. E os dois nomes acham a coluna.
 */
var RECC_NOMES_NOVOS_DAS_COLUNAS = {
  BASE_RET: [
    ['id', 'Id_caso'],
    ['data de recepção do protocolo', 'Data_recepcao_protocolo'],
    ['analista', 'Analista'],
    ['SUSEP', 'SUSEP'],
    ['segmento', 'Segmento'],
    ['Código origem da proposta', 'Cod_origem_proposta'],
    ['número da proposta', 'Numero_origem_proposta'],
    ['nome do cliente', 'Nome_segurado'],
    ['cod produto', 'Cod_produto'],
    ['produto', 'Nome_produto'],
    ['sistema', 'Sistema_atd_produto'],
    ['valor do prêmio', 'Valor_premio_anual'],
    ['valor do prêmio retido', 'Valor_premio_retido'],
    ['prêmio mensal', 'Valor_premio_mensal'],
    ['nome de quem transferiu', 'Analista_transferencia'],
    ['canal', 'Canal_origem_caso'],
    ['contato', 'Tipo_contato'],
    ['protocolo', 'Protocolo_caso_central'],
    ['cod_sucursal', 'Cod_sucursal'],
    ['cod_ramo', 'Cod_ramo'],
    ['Num_apolice', 'Num_apolice'],
    ['CPF', 'CPF'],
    ['status', 'Status_caso'],
    ['Forma de pagamento', 'Forma_pagamento'],
    ['dados do pagamento', 'Dados_pagamento'],
    ['telefones de contato', 'Telefone_contato_segurado'],
    ['e-mail', 'E-mail_segurado'],
    ['Novo cod origem proposta', 'Novo_cod_proposta'],
    ['novo numero da proposta', 'Novo_numero_proposta'],
    ['motivo do cancelamento', 'Motivo_cancelamento'],
    ['descrição', 'Descricao_caso'],
    ['data da transmissão', 'Data_envio_emissao'],
    ['tentativas de contato', 'Tentativas_contato'],
    ['Data aguardando transmissão', 'Data_aguardando_transmissao'],
    ['Data pendente', 'Data_pendente'],
    ['Data do 1º contato', 'Data_1_contato'],
    ['Data do 2º contato', 'Data_2_contato'],
    ['Data não reteve', 'Data_nao_reteve'],
    ['Data reteve', 'Data_reteve'],
    ['Data da última mudança de status', 'Data_ultimo_status'],
    ['Quem mudou o status', 'Colab_alteracao_status'],
    ['Mudanças de status', 'Mudancas_status'],
    ['Origem da importação', 'Origem_importacao'],
    ['Data da importação', 'Data_importacao'],
    ['Data concluído', 'Data_concluido'],
    ['Tipo de emissão', 'Tipo_emissao'],
    ['Status proposta', 'Status_proposta'],
    ['Data do status proposta', 'Data_status_proposta'],
    ['Data da primeira mudança de status', 'Data_primeira_mudanca_status'],
    ['Qual motivo?', 'Motivo_nao_retido'],
    ['Cálculo PPW', 'Numero_calculo_ppw'],
    ['Mudar status em', 'Mudar_status_em'],
    ['Mudar status para', 'Mudar_status_para'],
    ['Descrição da solicitação manual', 'Descricao_solicitacao_emissao_manual']
  ],
  BASE_MESA: [
    ['ID', 'Id_caso'],
    ['Analista', 'Analista_responsavel_e-mail'],
    ['Status', 'Status'],
    ['Canal', 'Canal_resposta'],
    ['Data de entrada', 'Data_entrada'],
    ['Horário', 'Horario_entrada'],
    ['Tipo', 'Tipo'],
    ['Abertura indevida', 'Abertura_indevida'],
    ['Título do e-mail', 'Titulo_e-mail'],
    ['Nome do segurado', 'Nome_segurado'],
    ['Documento (CPF)', 'CPF_CNPJ'],
    ['Corretora', 'Nome_corretora'],
    ['SUSEP', 'SUSEP'],
    ['Ramo', 'Ramo'],
    ['Assunto', 'Assunto'],
    ['Área responsável', 'Area_responsavel_caso'],
    ['Data resposta', 'Data_resposta'],
    ['Hora resposta', 'Horario_resposta'],
    ['Data da finalização', 'Data_finalizacao'],
    ['horário da finalização', 'Horario_finalizacao'],
    ['Data da última mudança de status', 'Data_ultimo_status'],
    ['Quem mudou o status', 'Colab_alteracao_status'],
    ['Mudanças de status', 'Mudancas_status'],
    ['Origem da importação', 'Origem_importacao'],
    ['Data da importação', 'Data_importacao'],
    ['Descrição', 'Descricao'],
    ['Data do encaminhamento', 'Data_encaminhamento'],
    ['Data em andamento', 'Data_andamento']
  ],
  ANALISTAS_CENTRAL: [['Nome', 'Nome_colab'], ['Ativo', '_Ativo']],
  ANALISTAS_COBRANCA: [['Nome', 'Nome_colab'], ['Ativo', '_Ativo']]
};

/** Os pares [de dentro, na planilha] de uma aba ([] fora das quatro). */
function nomesNovosDaAba_(nomeDaAba) {
  return RECC_NOMES_NOVOS_DAS_COLUNAS[nomeDaAba] || [];
}

/** O nome NA PLANILHA de uma coluna (o novo, se ela mudou de nome). */
function nomeNaPlanilha_(nomeDaAba, cabecalho) {
  var chave = normalizarParaComparar_(cabecalho);
  var achado = nomesNovosDaAba_(nomeDaAba).filter(function (par) {
    return normalizarParaComparar_(par[0]) === chave;
  })[0];
  return achado ? achado[1] : cabecalho;
}

/** O nome DE DENTRO de um cabeçalho da planilha (o de sempre, se ele mudou de nome). */
function nomeDeDentro_(nomeDaAba, cabecalho) {
  var chave = normalizarParaComparar_(cabecalho);
  var achado = nomesNovosDaAba_(nomeDaAba).filter(function (par) {
    // O par que só muda o formato ("Data_reteve" × "Data reteve") traduz só a
    // grafia nova EXATA: "DATA REteve", escrita à mão, segue como sempre foi.
    if (normalizarParaComparar_(par[1]) !== chave) return false;
    return normalizarParaComparar_(par[0]) !== chave || String(cabecalho).trim() === par[1];
  })[0];
  return achado ? achado[0] : cabecalho;
}

/*
 * O CARIMBO DA EXCLUSÃO — quando e quem ocultou — não existe nas bases de
 * CASO. Desde que o caso é excluído de vez (decisão do PO), ninguém oculta
 * caso, e as duas colunas ficavam vazias para sempre: numa base que caminha
 * para 200 mil linhas, 400 mil células reservadas sem uso. Pedido do PO:
 * "pode seguir e incluir". Nos cadastros elas continuam — lá a linha oculta
 * ainda existe, e o carimbo é o que explica por que ela está NAO depois que a
 * auditoria vai para o arquivo.
 */
const RECC_CARIMBO_DE_EXCLUSAO = ['_Excluido_em', '_Excluido_por'];

/** As colunas de controle de uma aba: base de caso não leva o carimbo. */
function colunasDeControleDe_(ehBaseDeCaso) {
  return RECC_COLUNAS_DE_CONTROLE.filter(function (coluna) {
    return !ehBaseDeCaso || RECC_CARIMBO_DE_EXCLUSAO.indexOf(coluna.cabecalho) < 0;
  });
}

/*
 * `preenchidoPeloSistema: true` numa coluna quer dizer: a coluna é de DADO —
 * o Power BI lê, a exclusão não a esconde, ela aparece na exportação — mas
 * NINGUÉM a digita no formulário. Quem escreve nela é o sistema.
 *
 * É o caso das colunas de carimbo (o sistema grava a data quando o status
 * muda) e das duas da importação (o sistema grava de qual lote o caso veio).
 * Deixá-las como campo de tela seria pedir ao analista para digitar à mão
 * exatamente o dado que existe para não depender dele.
 *
 * Não confundir com `protegido`, que é sobre PODER MUDAR depois, nem com o
 * prefixo "_", que marca coluna de sistema e sai de todo relatório.
 */

/*
 * As três colunas que toda mudança de status atualiza.
 *
 * O nome fica aqui, num lugar só, porque ele é escrito em dois momentos
 * distantes: quando a aba nasce (o Esquema, logo abaixo) e quando o status
 * muda (registrarAMudancaDeStatus_, no Casos.gs). Se o nome fosse digitado
 * nos dois lugares, trocar um e esquecer o outro faria o sistema procurar uma
 * coluna que não existe — e, como coluna ausente é ignorada de propósito, ele
 * pararia de registrar em silêncio. Erro calado é o pior tipo.
 */
const RECC_COLUNA_QUANDO_MUDOU_O_STATUS = 'Data da última mudança de status';
const RECC_COLUNA_QUEM_MUDOU_O_STATUS = 'Quem mudou o status';
const RECC_COLUNA_QUANTAS_MUDANCAS_DE_STATUS = 'Mudanças de status';

/*
 * As duas colunas da importação, pelo mesmo motivo das de cima: o nome é
 * escrito quando a aba nasce (o Esquema) e lido quando o lote entra (o
 * importação, no Casos.gs) e quando a Produtividade RECC monta o gráfico.
 */
const RECC_COLUNA_ORIGEM_DA_IMPORTACAO = 'Origem da importação';
const RECC_COLUNA_DATA_DA_IMPORTACAO = 'Data da importação';

/*
 * As duas colunas da mudança de status agendada (Etapa 78): em que dia o caso
 * muda sozinho, e para qual status. Vazias, o caso não tem agendamento.
 */
const RECC_COLUNA_MUDAR_STATUS_EM = 'Mudar status em';
const RECC_COLUNA_MUDAR_STATUS_PARA = 'Mudar status para';

/**
 * QUANDO o caso foi encaminhado para a área — carimbado pelo SISTEMA no
 * instante em que a `Área responsável` é escolhida. É um dado da operação (e
 * do Power BI); o prazo da Mesa NÃO conta mais dele: desde que o PO pediu
 * "conte a partir do status em andamento", conta de `Data em andamento`.
 * Quem quiser um prazo do encaminhamento cria outro sinalizador apontando para
 * esta coluna.
 */
const RECC_COLUNA_DATA_DO_ENCAMINHAMENTO = 'Data do encaminhamento';

/**
 * QUANDO o caso da Mesa entrou em "Em andamento" — carimbado pelo SISTEMA, como
 * o carimbo de qualquer status (`CATALOGO.ColunaDeCarimbo`). É daqui que o
 * sinalizador da Mesa conta as 48 horas úteis, até o caso ser concluído.
 * Pedido do PO: "conte a partir do status em andamento".
 */
const RECC_COLUNA_DATA_EM_ANDAMENTO = 'Data em andamento';

/**
 * QUANDO o Status proposta chegou num valor que encerra o prazo da RET
 * (Transmitido, Sem alteração) — carimbado pelo sistema na gravação. O
 * sinalizador da RET para "nos retidos, quando o status proposta aparecer
 * transmitido ou sem alteração", e precisa saber QUANDO isso aconteceu: o
 * Status proposta é um campo, e campo não guarda a data em que mudou.
 */
const RECC_COLUNA_DATA_DO_STATUS_PROPOSTA = 'Data do status proposta';

/**
 * QUANDO o caso mudou de status PELA PRIMEIRA VEZ — saiu do status em que
 * nasce ("Não trabalhado", o valor padrão do campo Status). Carimbado pelo
 * SISTEMA uma vez só: as mudanças seguintes não mexem nele.
 *
 * É daqui que os 3 dias úteis da RET contam. Pedido do PO: "a SLA de 3 dias
 * úteis da RET deve ser somente se o caso mudar de status. Casos não
 * trabalhados ficam com a SLA cheia". Enquanto esta coluna está vazia e o caso
 * continua no status de nascimento, o selo mostra o prazo cheio.
 */
const RECC_COLUNA_DATA_DA_PRIMEIRA_MUDANCA_DE_STATUS = 'Data da primeira mudança de status';

/**
 * O expediente que um sinalizador usa quando não declarou o dele: de segunda
 * a sexta, das 08:15 às 18:30 — o da célula, palavra do PO. É o mesmo da
 * Mesa Diamante, e mora aqui para a RET não precisar repeti-lo em canal.
 */
const RECC_EXPEDIENTE_PADRAO = { abre: '08:15', fecha: '18:30' };

const RECC_VISIVEL_SIM = 'SIM';
const RECC_VISIVEL_NAO = 'NAO';
const RECC_ORIGEM_SISTEMA = 'SISTEMA';
const RECC_ORIGEM_PLANILHA = 'PLANILHA';

/**
 * As 13 abas.
 *
 * `controle: true`  → recebe as colunas _Visivel / _ExcluidoEm / _ExcluidoPor /
 *                     _Origem, e exclusão vira ocultação.
 * `baseDeCaso: true` → base de caso: das de controle, só _Visivel e _Origem —
 *                     caso é excluído de vez, e o carimbo não teria uso.
 * `reserva`         → quantas linhas a aba nasce tendo. Célula vazia também
 *                     consome o teto de 10 milhões da planilha, então o
 *                     instalador corta o que sobra. Ver Instalacao.gs.
 */
const RECC_ESQUEMA = {

  // ------------------------------------------------------------------ bases
  BASE_RET: {
    aba: 'BASE_RET',
    baseDeCaso: true,
    titulo: 'Retenção Vida',
    controle: true,
    reserva: 2000,
    colunas: [
      { cabecalho: 'id', tipo: 'identificador', protegido: true },
      { cabecalho: 'data de recepção do protocolo', tipo: 'data', protegido: true },
      { cabecalho: 'analista', tipo: 'texto', protegido: true },
      { cabecalho: 'SUSEP', tipo: 'texto', protegido: true },
      { cabecalho: 'segmento', tipo: 'texto', protegido: true },
      { cabecalho: 'Código origem da proposta', tipo: 'identificador', protegido: true },
      { cabecalho: 'número da proposta', tipo: 'identificador', protegido: true },
      { cabecalho: 'nome do cliente', tipo: 'texto', protegido: true },
      { cabecalho: 'cod produto', tipo: 'identificador', protegido: true },
      { cabecalho: 'produto', tipo: 'texto', protegido: true },
      // "grupo", "agente da central" e "relacionamento" saíram do contrato na
      // Etapa 49, pedido do PO: "não estamos usando". Numa planilha em uso elas
      // continuam lá, com o dado — o atualizarPGO só tira os campos do formulário.
      { cabecalho: 'sistema', tipo: 'texto', protegido: true },
      { cabecalho: 'valor do prêmio', tipo: 'dinheiro', protegido: true },
      { cabecalho: 'valor do prêmio retido', tipo: 'dinheiro', protegido: true },
      // Era "prêmio mensal retido" — nome errado, palavra do PO: "deve ser
      // prêmio mensal". O retido é a coluna de cima. `atualizarPGO` renomeia.
      { cabecalho: 'prêmio mensal', tipo: 'dinheiro', protegido: true },
      // Quem passou o caso adiante. Só aparece no formulário quando o canal
      // de origem é a Central — ver mostrarSe, em RECC_PADRAO_DO_FORMULARIO.
      { cabecalho: 'nome de quem transferiu', tipo: 'texto', protegido: false },
      { cabecalho: 'canal', tipo: 'texto', protegido: true },
      { cabecalho: 'contato', tipo: 'texto', protegido: true },
      // Texto, e não identificador: o protocolo da operação é alfanumérico
      // ("RET-2026-1024"), e como identificador ele perderia as letras — o
      // tipo identificador guarda só dígitos, de propósito.
      { cabecalho: 'protocolo', tipo: 'texto', protegido: true },
      { cabecalho: 'cod_sucursal', tipo: 'identificador', protegido: true },
      { cabecalho: 'cod_ramo', tipo: 'identificador', protegido: true },
      { cabecalho: 'Num_apolice', tipo: 'identificador', protegido: true },
      { cabecalho: 'CPF', tipo: 'identificador', protegido: true },
      { cabecalho: 'status', tipo: 'texto', protegido: true },
      { cabecalho: 'Forma de pagamento', tipo: 'texto', protegido: true },
      { cabecalho: 'dados do pagamento', tipo: 'texto', protegido: true },
      { cabecalho: 'descrição', tipo: 'textoLongo', protegido: true },
      { cabecalho: 'telefones de contato', tipo: 'identificador', protegido: true },
      { cabecalho: 'e-mail', tipo: 'texto', protegido: true },
      { cabecalho: 'Novo cod origem proposta', tipo: 'identificador', protegido: true },
      { cabecalho: 'novo numero da proposta', tipo: 'identificador', protegido: true },
      { cabecalho: 'motivo do cancelamento', tipo: 'texto', protegido: true },
      { cabecalho: 'data da transmissão', tipo: 'data', protegido: true },
      // TEXTO, e não número (achado 98). O campo sempre foi uma LISTA — "1ª
      // tentativa", "2ª tentativa"… —, e com a coluna declarada número o texto
      // era convertido para número, não dava, e a célula ficava em branco: a
      // tentativa escolhida nunca chegou à planilha. Ninguém soma esta coluna.
      { cabecalho: 'tentativas de contato', tipo: 'texto', protegido: true },

      // ---- OS CARIMBOS DE STATUS ----------------------------------------
      // Uma coluna por status da RET, com a data e a hora em que o caso
      // chegou nele. É o controle de produtividade: sem isto, saber quando o
      // 1º contato aconteceu exigiria cruzar a auditoria com a base — e
      // ninguém monta relatório assim.
      //
      // Quem liga cada status à sua coluna é o catálogo, na coluna
      // ColunaDeCarimbo. Essas aqui são só as colunas de fábrica; o
      // administrador cria outras em Configurações e aponta status novos
      // para elas, sem programador.
      { cabecalho: 'Data aguardando transmissão', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: 'Data pendente', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: 'Data do 1º contato', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: 'Data do 2º contato', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: 'Data não reteve', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: 'Data reteve', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: 'Data concluído', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },

      // ---- TODA MUDANÇA DE STATUS DEIXA RASTRO ---------------------------
      // Os carimbos acima gravam a PRIMEIRA vez que o caso chegou em cada
      // status. Estas três respondem a outra pergunta: quando foi a última
      // vez que alguém mexeu neste caso, quem mexeu, e quantas vezes o caso
      // já andou. Um caso que volta de "Pendente" para "1º contato" e depois
      // volta de novo não mexe em nenhum carimbo — mas mexe nestas, e é por
      // isso que elas existem.
      //
      // Por que não na auditoria: troca de status é o evento mais frequente
      // do sistema. Numa base de 200 mil casos seriam quase um milhão de
      // linhas, empurrando a planilha para o teto de células. Aqui a
      // informação fica na própria linha do caso, que é onde ela é lida.
      { cabecalho: RECC_COLUNA_QUANDO_MUDOU_O_STATUS, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_QUEM_MUDOU_O_STATUS, tipo: 'texto', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_QUANTAS_MUDANCAS_DE_STATUS, tipo: 'numero', protegido: false, preenchidoPeloSistema: true },

      // ---- A IMPORTAÇÃO --------------------------------------------------
      // De qual lote o caso veio, quando ele entrou. Vazio quer dizer que o
      // caso foi cadastrado um a um, na tela.
      { cabecalho: RECC_COLUNA_ORIGEM_DA_IMPORTACAO, tipo: 'texto', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_DATA_DA_IMPORTACAO, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      // QUANDO o Status proposta encerrou o prazo do Retido. O sistema carimba.
      { cabecalho: RECC_COLUNA_DATA_DO_STATUS_PROPOSTA, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      // QUANDO o caso saiu de "Não trabalhado" pela primeira vez. O sistema
      // carimba, e é daqui que os 3 dias úteis da RET contam.
      { cabecalho: RECC_COLUNA_DATA_DA_PRIMEIRA_MUDANCA_DE_STATUS, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      // A mudança de status agendada na importação (Etapa 78).
      { cabecalho: RECC_COLUNA_MUDAR_STATUS_EM, tipo: 'data', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_MUDAR_STATUS_PARA, tipo: 'texto', protegido: false, preenchidoPeloSistema: true }
    ]
  },

  BASE_MESA: {
    aba: 'BASE_MESA',
    baseDeCaso: true,
    titulo: 'Mesa Diamante',
    controle: true,
    reserva: 2000,
    colunas: [
      { cabecalho: 'ID', tipo: 'identificador', protegido: true },
      { cabecalho: 'Analista', tipo: 'texto', protegido: true },
      { cabecalho: 'Status', tipo: 'texto', protegido: true },
      { cabecalho: 'Canal', tipo: 'texto', protegido: true },
      { cabecalho: 'Data de entrada', tipo: 'data', protegido: true },
      { cabecalho: 'Horário', tipo: 'hora', protegido: true },
      { cabecalho: 'Tipo', tipo: 'texto', protegido: true },
      { cabecalho: 'Abertura indevida', tipo: 'simOuNao', protegido: true },
      { cabecalho: 'Título do e-mail', tipo: 'texto', protegido: true },
      { cabecalho: 'Nome do segurado', tipo: 'texto', protegido: true },
      { cabecalho: 'Documento (CPF)', tipo: 'identificador', protegido: true },
      { cabecalho: 'Corretora', tipo: 'texto', protegido: true },
      { cabecalho: 'SUSEP', tipo: 'texto', protegido: true },
      { cabecalho: 'Ramo', tipo: 'texto', protegido: true },
      { cabecalho: 'Assunto', tipo: 'texto', protegido: true },
      { cabecalho: 'Área responsável', tipo: 'texto', protegido: true },
      { cabecalho: 'Data resposta', tipo: 'data', protegido: true },
      { cabecalho: 'Hora resposta', tipo: 'hora', protegido: true },
      { cabecalho: 'Data da finalização', tipo: 'data', protegido: true },
      { cabecalho: 'horário da finalização', tipo: 'hora', protegido: true },
      // Toda mudança de status deixa rastro na própria linha, igual à RET:
      // quando foi a última, quem fez, e quantas vezes o caso já andou. Ver o
      // bloco equivalente em BASE_RET, que explica por que não é na auditoria.
      { cabecalho: RECC_COLUNA_QUANDO_MUDOU_O_STATUS, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_QUEM_MUDOU_O_STATUS, tipo: 'texto', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_QUANTAS_MUDANCAS_DE_STATUS, tipo: 'numero', protegido: false, preenchidoPeloSistema: true },

      // De qual lote o caso veio. A Mesa importa casos de corretoras para ações
      // diferenciadas; vazio quer dizer cadastrado um a um, na tela.
      { cabecalho: RECC_COLUNA_ORIGEM_DA_IMPORTACAO, tipo: 'texto', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_DATA_DA_IMPORTACAO, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      // QUANDO a área foi escolhida. O sistema carimba; ninguém digita.
      { cabecalho: RECC_COLUNA_DATA_DO_ENCAMINHAMENTO, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      // QUANDO o caso entrou em "Em andamento": é daqui que o prazo conta.
      { cabecalho: RECC_COLUNA_DATA_EM_ANDAMENTO, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      // A mudança de status agendada saiu da Mesa na 2.03 (decisão do PO: "a mesa
      // não precisa dessa configuração"). A migração apaga as duas colunas.
    ]
  },

  /*
   * O VG — VIDA EM GRUPO. O terceiro canal, e o primeiro que nasceu piloto.
   *
   * As colunas estão na ORDEM que o PO ditou, e não reagrupadas por tipo: é
   * essa a ordem em que a operação lê e digita, e mexer nela para "ficar mais
   * organizado" só atrapalha quem usa.
   *
   * Duas colunas têm ALERTA nas telas (nunca na planilha, decisão do PO):
   * "Meses de vigência" abaixo de 18 e "Margem de contribuição" abaixo de
   * 25,5. Quem declara os limites é `RECC_ALERTAS_DA_LINHA`, logo abaixo.
   */
  BASE_VG: {
    aba: 'BASE_VG',
    baseDeCaso: true,
    titulo: 'VG — Vida em Grupo',
    controle: true,
    reserva: 2000,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Data do protocolo da solicitação', tipo: 'data', protegido: true },
      { cabecalho: 'Analista', tipo: 'texto', protegido: true },
      { cabecalho: 'TK/Assunto', tipo: 'texto', protegido: true },
      { cabecalho: 'Entrada', tipo: 'data', protegido: true },
      // CNPJ como identificador, e não número: identificador guarda só dígitos
      // e não perde o zero à esquerda, que é a regra da casa desde o começo.
      { cabecalho: 'CNPJ', tipo: 'identificador', protegido: true },
      { cabecalho: 'Subestipulante', tipo: 'texto', protegido: true },
      { cabecalho: 'Início da vigência', tipo: 'data', protegido: true },

      /*
       * MESES DE VIGÊNCIA é a única coluna CALCULADA das três bases.
       *
       * O analista digita o início; o sistema conta os meses até HOJE e grava
       * o número aqui, a cada gravação. O PO definiu assim: "ele grava apenas
       * o registro, que pode ser alterado se o analista o fizer" — ou seja, o
       * número é um retrato do último salvamento, e não se atualiza sozinho.
       *
       * O ALERTA da tela, esse, é recalculado na hora: é ele que precisa estar
       * certo hoje, porque é ele que a pessoa olha para agir.
       */
      { cabecalho: 'Meses de vigência', tipo: 'numero', protegido: false, preenchidoPeloSistema: true },

      { cabecalho: 'Quantidade de vidas', tipo: 'numero', protegido: true },
      { cabecalho: 'MOVSINT/MOVESEG', tipo: 'texto', protegido: true },
      { cabecalho: 'SUSEP', tipo: 'texto', protegido: true },
      { cabecalho: 'Periodicidade', tipo: 'texto', protegido: true },
      { cabecalho: 'Lead', tipo: 'texto', protegido: true },
      { cabecalho: 'Status', tipo: 'texto', protegido: true },
      { cabecalho: 'Motivo da liberação ou recusa', tipo: 'texto', protegido: true },
      { cabecalho: 'Prêmio mensal', tipo: 'dinheiro', protegido: true },
      { cabecalho: 'Prêmio anual', tipo: 'dinheiro', protegido: true },
      // Número simples, decisão do PO: grava 25,5 e não 0,255. Quem preenche é
      // o analista — não se calcula a partir dos prêmios.
      { cabecalho: 'Margem de contribuição', tipo: 'numero', protegido: true },
      { cabecalho: 'Quantidade de parcelas vencidas', tipo: 'numero', protegido: true },
      { cabecalho: 'Obs', tipo: 'textoLongo', protegido: false },
      { cabecalho: 'Mês e ano', tipo: 'texto', protegido: true },
      // Quando o protocolo entrou no PGO. Diferente da data do protocolo (que
      // é da solicitação) e da entrada (que é da esteira do VG).
      { cabecalho: 'Data de inclusão do protocolo', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },

      // Rastro de status, igual aos outros dois canais. Ver o bloco em
      // BASE_RET, que explica por que não é na auditoria.
      { cabecalho: RECC_COLUNA_QUANDO_MUDOU_O_STATUS, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_QUEM_MUDOU_O_STATUS, tipo: 'texto', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_QUANTAS_MUDANCAS_DE_STATUS, tipo: 'numero', protegido: false, preenchidoPeloSistema: true },

      { cabecalho: RECC_COLUNA_ORIGEM_DA_IMPORTACAO, tipo: 'texto', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_DATA_DA_IMPORTACAO, tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true },
      // A mudança de status agendada na importação (Etapa 78).
      { cabecalho: RECC_COLUNA_MUDAR_STATUS_EM, tipo: 'data', protegido: false, preenchidoPeloSistema: true },
      { cabecalho: RECC_COLUNA_MUDAR_STATUS_PARA, tipo: 'texto', protegido: false, preenchidoPeloSistema: true }
    ]
  },

  // -------------------------------------------------------------- cadastros
  USUARIOS: {
    aba: 'USUARIOS',
    titulo: 'Usuários',
    controle: true,
    reserva: 300,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Nome', tipo: 'texto', protegido: true },
      { cabecalho: 'Email', tipo: 'texto', protegido: true },
      // O canal em que a pessoa trabalha, ou os canais: "1;2" (Etapa 106, ver
      // `canaisDaPessoa_`). VAZIO É VÁLIDO, e é o caso do administrador: quem
      // administra não pertence a um canal, atende todos e delega para quem
      // for. Exigir canal dele obrigaria a inventar uma resposta para uma
      // pergunta que não se aplica.
      //
      // Saíram daqui "Canal que atende" e "Matricula", a pedido do PO: o
      // primeiro era texto livre que duplicava o que o NÍVEL já diz, e o
      // segundo não tinha uso. A migração tira as duas de quem já instalou,
      // sem perder o resto do cadastro.
      { cabecalho: 'CanalId', tipo: 'identificador', protegido: false },
      { cabecalho: 'CargoId', tipo: 'identificador', protegido: true },
      { cabecalho: 'NivelAcessoId', tipo: 'identificador', protegido: true },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: true },
      /*
       * A PESSOA ESTÁ RECEBENDO CASO HOJE?
       *
       * É DIFERENTE de `Ativo`, e a diferença é a razão desta coluna existir.
       * `Ativo` é ACESSO: desativado não entra no sistema. Disponibilidade é
       * DISTRIBUIÇÃO: quem está de férias continua entrando — o PO foi
       * explícito sobre isso — e só para de receber lote novo.
       *
       * Juntar as duas numa coluna só obrigaria a escolher entre tirar o
       * acesso de quem está de férias ou mandar casos para quem só volta em
       * três semanas. As duas respostas são erradas.
       *
       * Os valores vêm da lista DISPONIBILIDADE, no catálogo, e não escritos
       * aqui: a operação pode criar "licença médica" ou "treinamento" sem
       * tocar em código. VAZIO VALE DISPONÍVEL — quem foi cadastrado antes
       * desta coluna existir continua recebendo, como já recebia.
       */
      { cabecalho: 'Disponibilidade', tipo: 'texto', protegido: false },
      { cabecalho: 'DataCadastro', tipo: 'dataHora', protegido: true },
      { cabecalho: 'UltimoAcesso', tipo: 'dataHora', protegido: true }
    ]
  },

  /*
   * AS CORRETORAS DIAMANTE — as cinco colunas que o PO pediu, nesta ordem.
   *
   * "Ela deve ser SUSEP, Nome corretora, Sucursal, Segmento e consultor."
   *
   * Saíram duas: `Nome`, que duplicava `Corretora` sem ninguém saber qual era
   * qual, e `Canal`, que a operação não usa nesta tabela. Entrou `Sucursal`.
   *
   * A SUSEP é TEXTO, e isto é a mudança que mais pega quem leu o código
   * antigo: ela era `identificador`, só dígito. O PO corrigiu — "todas as
   * SUSEP's são no formato letras e números, ex: RET00J". Comparar SUSEP
   * passou a ser comparar TEXTO (`chaveDaSusep_`), e usar
   * `converterParaIdentificador_` nela hoje jogaria as letras fora em
   * silêncio: "RET00J" viraria "00".
   */
  CORRETORAS: {
    aba: 'CORRETORAS',
    titulo: 'Corretoras Diamante',
    controle: true,
    reserva: 1000,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'SUSEP', tipo: 'texto', protegido: true },
      { cabecalho: 'Corretora', tipo: 'texto', protegido: true },
      { cabecalho: 'Sucursal', tipo: 'texto', protegido: false },
      { cabecalho: 'Segmento', tipo: 'texto', protegido: true },
      // Quem atende a corretora. Vem na mesma lista que a operação já mantém
      // fora do sistema — 145 corretoras e mais de 7 mil SUSEPs —, e por isso
      // entra pela importação em lote, não digitado uma linha por vez.
      { cabecalho: 'Consultor', tipo: 'texto', protegido: false }
    ]
  },

  /*
   * AS DUAS LISTAS DE ANALISTA que a operação mantém fora do PGO.
   *
   * Não são usuários do sistema: são as pessoas da Central e da Cobrança Ativa
   * que APARECEM nos casos — quem transferiu, quem já tinha falado com o
   * cliente. Elas não entram no PGO, e por isso não estão em USUARIOS.
   *
   * Nascem aqui com o contrato mínimo para o PGO saber ler. Quando vierem da
   * planilha de cadastros, é lá que elas são mantidas; enquanto não vierem,
   * ficam nestas abas, vazias, sem atrapalhar ninguém.
   */
  ANALISTAS_CENTRAL: {
    aba: 'ANALISTAS_CENTRAL',
    titulo: 'Analistas da Central',
    controle: true,
    reserva: 500,
    colunas: [
      // Etapa 103 (pedido do PO): só estas. Na planilha, "Nome" e "Ativo" se
      // chamam Nome_colab e _Ativo (RECC_NOMES_NOVOS_DAS_COLUNAS); Matricula e
      // Equipe saíram (a migração apaga); o Cargo_colab nasce vazio.
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Nome', tipo: 'texto', protegido: true },
      { cabecalho: 'Cargo_colab', tipo: 'texto', protegido: false, opcionalNaBaseDeFora: true },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: false }
    ]
  },

  ANALISTAS_COBRANCA: {
    aba: 'ANALISTAS_COBRANCA',
    titulo: 'Analistas da cobrança ativa',
    controle: true,
    reserva: 500,
    colunas: [
      // Etapa 103 (pedido do PO): só estas. Na planilha, "Nome" e "Ativo" se
      // chamam Nome_colab e _Ativo (RECC_NOMES_NOVOS_DAS_COLUNAS); Matricula e
      // Equipe saíram (a migração apaga); o Cargo_colab nasce vazio.
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Nome', tipo: 'texto', protegido: true },
      { cabecalho: 'Cargo_colab', tipo: 'texto', protegido: false, opcionalNaBaseDeFora: true },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: false }
    ]
  },

  /*
   * AS SUSEPs BLOQUEADAS — outra lista, com outras perguntas.
   *
   * "SUSEP's bloqueadas deve pedir: SUSEP, Corretora, Sucursal e coordenador
   * comercial."
   *
   * Saíram do contrato `Motivo` e `CpfReincidente`, que o PO não listou. Numa
   * planilha que já tem dado elas FICAM onde estão, fora do contrato: o
   * sistema para de perguntar e de ler, e ninguém perde o que já escreveu.
   * Apagar coluna com dado dentro nunca é decisão de uma migração.
   *
   * `BloqueadaEm` fica porque não é pergunta: é o sistema que a escreve, no
   * dia em que o bloqueio nasce.
   *
   * `BloqueadaPor` diz QUEM bloqueou: a companhia ou a própria corretora.
   * Pedido do PO: "as suseps bloqueadas são por 2 tipos". Vale 'Companhia' ou
   * 'Corretora'. As linhas que já existiam antes dela ficam em branco — "sem
   * tipo", decisão do PO — até alguém editar e escolher.
   */
  SUSEP_BLOQUEADAS: {
    aba: 'SUSEP_BLOQUEADAS',
    titulo: 'SUSEPs bloqueadas',
    controle: true,
    reserva: 500,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'SUSEP', tipo: 'texto', protegido: true },
      { cabecalho: 'NomeCorretora', tipo: 'texto', protegido: true },
      { cabecalho: 'Sucursal', tipo: 'texto', protegido: false },
      { cabecalho: 'CoordenadorComercial', tipo: 'texto', protegido: false },
      { cabecalho: 'BloqueadaEm', tipo: 'data', protegido: false },
      // Na planilha de cadastros de fora ela é AVISO, e não falta: quem já
      // ligou a segunda base não pode ficar travado por uma coluna nova.
      { cabecalho: 'BloqueadaPor', tipo: 'texto', protegido: false,
        opcionalNaBaseDeFora: true }
    ]
  },

  // ---------------------------------------------------------------- sistema
  CANAIS: {
    aba: 'CANAIS',
    titulo: 'Canais de trabalho',
    controle: false,
    reserva: 50,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Nome', tipo: 'texto', protegido: true },
      { cabecalho: 'Descricao', tipo: 'texto', protegido: false },
      { cabecalho: 'Aba', tipo: 'texto', protegido: true },
      // Quais colunas da base guardam quando o caso entrou. É daqui que sai a
      // "data do último registro" da barra superior. Ficam declaradas, e não
      // adivinhadas, porque cada canal nomeia essa coluna do seu jeito.
      { cabecalho: 'ColunaDaData', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaHora', tipo: 'texto', protegido: false },
      // O painel precisa saber onde o canal guarda cada coisa. Declarado, e
      // não adivinhado pelo nome: cada canal batiza a coluna do seu jeito, e
      // adivinhar acerta hoje e erra no canal que vier depois.
      { cabecalho: 'ColunaDoStatus', tipo: 'texto', protegido: false },
      // As colunas da fila. Aceita duas escritas:
      //
      //   plana      Data de entrada, Status, Nome do segurado
      //   agrupada   Situação: Data, Status; Dados da proposta: Protocolo…
      //
      // A agrupada junta várias colunas debaixo de um título só — é o que
      // deixa a fila legível quando o caso tem trinta e cinco campos e a
      // pessoa precisa achar o dele de relance.
      { cabecalho: 'ColunasDaFila', tipo: 'textoLongo', protegido: false },
      // Em quais colunas a busca procura. É por elas, e só por elas, que o
      // sistema lê a base inteira — ler as 35 colunas de 200 mil linhas são
      // 7 milhões de células, e ler cinco são um milhão.
      { cabecalho: 'ColunasDaBusca', tipo: 'texto', protegido: false },
      // "MetaMensalPorPessoa" saiu do contrato na Etapa 52: só a Minha
      // Performance a lia, e a tela saiu do sistema. Na planilha em uso a
      // coluna fica, com o que estiver nela.
      { cabecalho: 'ColunaDaFinalizacao', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaAreaResponsavel', tipo: 'texto', protegido: false },
      /*
       * O DINHEIRO DESTE CANAL, e quais situações merecem barra própria no
       * gráfico de valor por situação.
       *
       * Pedido do PO: "traga na produtividade RECC gráfico com valor dos
       * retidos, não retidos, sem sucesso, valor dos demais status e total".
       *
       * Mora aqui, e não escrito no código, porque é decisão de operação: a
       * RET mede prêmio, outro canal pode medir outra coisa, e quais situações
       * são o desfecho que importa muda com o tempo. As DUAS em branco
       * desligam o gráfico — canal que não declarou o que é valor para ele não
       * ganha um gráfico de valor inventado.
       */
      { cabecalho: 'ColunaDoValor', tipo: 'texto', protegido: false },
      { cabecalho: 'SituacoesDestacadas', tipo: 'textoLongo', protegido: false },
      /*
       * ESTE CANAL CONFERE A LISTA DE SUSEPs BLOQUEADAS?
       *
       * Pedido do PO: "no formulário de Mesa diamante não há necessidade de
       * verificar se a SUSEP está ou não bloqueada, pode remover esse
       * detalhe". A Mesa atende corretora Diamante; a lista de bloqueios é de
       * outra área e de outro propósito.
       *
       * Mora aqui como coluna, e não escrito no código com o nome "Mesa",
       * porque é regra de OPERAÇÃO e muda: amanhã um canal novo pode querer a
       * conferência, e a Mesa pode voltar a querer. Vazio vale SIM — um canal
       * que nunca ouviu falar desta coluna continua conferindo, que é o
       * comportamento que já existia.
       *
       * Não conferir também custa menos: é uma leitura de coluna a menos na
       * aba de 16 mil SUSEPs bloqueadas, a cada SUSEP digitada.
       */
      { cabecalho: 'ConfereSusepBloqueada', tipo: 'simOuNao', protegido: false },
      /*
       * O SLA DO CANAL, em horas ÚTEIS — pedido do PO para a Mesa Diamante:
       * "6 horas úteis; a célula funciona das 08:15 às 18:30". Conta de
       * segunda a sexta, só dentro do expediente.
       *
       * Mora aqui, e não escrito no código com o nome "Mesa", porque é regra
       * de operação: o prazo, o expediente e o canal que tem prazo mudam.
       * Zero ou vazio desliga — canal sem SLA declarado não ganha um selo
       * inventado na fila.
       *
       * O expediente é TEXTO ("08:15"), e não hora: é configuração que a
       * pessoa lê e escreve, e uma hora de planilha atravessa fusos.
       *
       * O prazo PARA NA PRIMEIRA RESPOSTA — palavra do PO: "a SLA conta até a
       * data da primeira resposta". As duas colunas dizem onde a base guarda
       * a data e a hora dessa resposta; declaradas, e não adivinhadas, como as
       * outras. Caso encerrado sem resposta para no encerramento.
       */
      { cabecalho: 'SlaHorasUteis', tipo: 'numero', protegido: false },
      { cabecalho: 'InicioDoExpediente', tipo: 'texto', protegido: false },
      { cabecalho: 'FimDoExpediente', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaPrimeiraResposta', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaHoraDaPrimeiraResposta', tipo: 'texto', protegido: false },
      /*
       * AS SUB-ABAS E OS FILTROS DO TRABALHO (Etapa 84) — pedido do PO: "esse
       * ajuste também deve ser disponível na aba de configurações permitindo
       * que eu escolha a ordem dos casos e quais status devem ir para qual
       * aba". SubAbasDoTrabalho é JSON (ver subAbasDoCanal_); FiltrosDoTrabalho,
       * as chaves técnicas dos campos que viram filtro, em ordem. Em branco:
       * sem sub-abas, e os filtros de sempre.
       */
      { cabecalho: 'SubAbasDoTrabalho', tipo: 'textoLongo', protegido: false },
      { cabecalho: 'FiltrosDoTrabalho', tipo: 'texto', protegido: false },
      // O aviso de retenção no Google Chat (Etapa 95): ligado, a meta de valor
      // retido do mês (da equipe) e a de retenções por analista no dia. O
      // endereço do Chat NÃO mora aqui: é segredo, e fica nas propriedades.
      { cabecalho: 'AvisoDeRetencaoNoChat', tipo: 'simOuNao', protegido: false },
      { cabecalho: 'MetaDeRetencaoDoMes', tipo: 'numero', protegido: false },
      { cabecalho: 'MetaDeRetencoesPorDia', tipo: 'numero', protegido: false },
      { cabecalho: 'Icone', tipo: 'texto', protegido: false },
      { cabecalho: 'Ordem', tipo: 'numero', protegido: false },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: true }
    ]
  },

  CAMPOS: {
    aba: 'CAMPOS',
    titulo: 'Campos do formulário',
    controle: false,
    reserva: 500,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'CanalId', tipo: 'identificador', protegido: true },
      { cabecalho: 'Aba', tipo: 'texto', protegido: true },
      { cabecalho: 'ChaveTecnica', tipo: 'texto', protegido: true },
      { cabecalho: 'Cabecalho', tipo: 'texto', protegido: true },
      { cabecalho: 'Rotulo', tipo: 'texto', protegido: false },
      { cabecalho: 'Descricao', tipo: 'texto', protegido: false },
      { cabecalho: 'TipoCampo', tipo: 'texto', protegido: true },
      { cabecalho: 'Secao', tipo: 'texto', protegido: false },
      { cabecalho: 'Mascara', tipo: 'texto', protegido: false },
      { cabecalho: 'Obrigatorio', tipo: 'simOuNao', protegido: false },
      { cabecalho: 'Protegido', tipo: 'simOuNao', protegido: true },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: false },
      { cabecalho: 'Ordem', tipo: 'numero', protegido: false },
      { cabecalho: 'VisivelPara', tipo: 'texto', protegido: false },
      { cabecalho: 'ValorPadrao', tipo: 'texto', protegido: false },
      { cabecalho: 'Configuracao', tipo: 'textoLongo', protegido: false }
    ]
  },

  CATALOGO: {
    aba: 'CATALOGO',
    titulo: 'Catálogo',
    controle: false,
    reserva: 1000,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'CanalId', tipo: 'identificador', protegido: false },
      { cabecalho: 'Tipo', tipo: 'texto', protegido: true },
      { cabecalho: 'Codigo', tipo: 'identificador', protegido: false },
      { cabecalho: 'Nome', tipo: 'texto', protegido: true },
      { cabecalho: 'Rotulo', tipo: 'texto', protegido: false },
      { cabecalho: 'PaiId', tipo: 'identificador', protegido: false },
      { cabecalho: 'Cor', tipo: 'texto', protegido: false },
      // SÓ PARA ITENS DE STATUS: em qual coluna da base gravar a data e a
      // hora em que o caso CHEGOU a este status.
      //
      // É o que mede produtividade. Na RET interessa quando o 1º contato
      // aconteceu; na Mesa Diamante, quando o caso foi concluído. Antes isso
      // ficava na auditoria, longe do caso — e ninguém cruza auditoria com
      // base para montar um relatório. Aqui o carimbo mora na MESMA linha do
      // caso, na aba do próprio canal, e sai direto para o Power BI.
      //
      // Vazio quer dizer "este status não carimba nada", que é o normal para
      // a maioria deles.
      { cabecalho: 'ColunaDeCarimbo', tipo: 'texto', protegido: false },
      // SÓ PARA ITENS DE STATUS: SIM quando o status FECHA o caso.
      //
      // Pedido do PO: o que é "concluído" muda de canal para canal. Na RET é
      // Cancelado, Pago, Não retido, Retido ou Sem sucesso de contato; na Mesa
      // Diamante, Concluído, Concluído na mesa ou Sem retorno; no VG ele ainda
      // vai decidir. Antes o sistema adivinhava pelo nome — status que começa
      // com "conclu" — e um caso Retido aparecia como "ainda em aberto".
      //
      // Final NÃO TRAVA o caso: ele continua aceitando mudança de status. Só
      // diz o que entra na conta de "Concluídos". Vazio quer dizer não.
      { cabecalho: 'Final', tipo: 'simOuNao', protegido: false },
      { cabecalho: 'Ordem', tipo: 'numero', protegido: false },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: false },
      { cabecalho: 'Configuracao', tipo: 'textoLongo', protegido: false }
    ]
  },

  PAINEIS: {
    aba: 'PAINEIS',
    titulo: 'Painéis',
    controle: false,
    reserva: 300,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Tela', tipo: 'texto', protegido: true },
      { cabecalho: 'CanalId', tipo: 'identificador', protegido: false },
      { cabecalho: 'Titulo', tipo: 'texto', protegido: false },
      // 'cartao' no Trabalho; pizza, linha e barras na Produtividade RECC.
      { cabecalho: 'TipoWidget', tipo: 'texto', protegido: true },
      // Para um cartão, é a regra de contagem: 'total', 'situacao',
      // 'naCelula', 'preenchido' (a coluna do Filtro tem algo escrito) ou
      // 'valor' (a coluna do CampoMedida tem o valor do Filtro). Para um
      // gráfico, é o campo que vira eixo.
      { cabecalho: 'CampoDimensao', tipo: 'texto', protegido: false },
      { cabecalho: 'CampoMedida', tipo: 'texto', protegido: false },
      { cabecalho: 'Agregacao', tipo: 'texto', protegido: false },
      { cabecalho: 'Limite', tipo: 'numero', protegido: false },
      { cabecalho: 'Filtro', tipo: 'textoLongo', protegido: false },
      { cabecalho: 'Ordem', tipo: 'numero', protegido: false },
      { cabecalho: 'Largura', tipo: 'numero', protegido: false },
      // O tom, por NOME — 'bom', 'ruim', 'atencao'… Guardar '#15794A' aqui
      // deixaria o verde do tema claro aparecendo no tema escuro.
      { cabecalho: 'Cor', tipo: 'texto', protegido: false },
      { cabecalho: 'VisivelPara', tipo: 'texto', protegido: false },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: false }
    ]
  },

  /*
    As análises que o administrador montou.
    Uma ABA, e não um JSON dentro de CONFIG, pela mesma razão que os cartões do
    Trabalho saíram de CANAIS: é uma LISTA de coisas configuráveis, cada uma
    com nome, canal, colunas e filtro próprios. Guardada como texto numa célula,
    dava para escolher "quais" e para mais nada.

    ATENÇÃO: esta aba guarda a RECEITA. A aba gerada — ANALISE_<Nome> — é outra
    coisa, não está no contrato e é recriada a cada geração.
  */
  ANALISES: {
    aba: 'ANALISES',
    titulo: 'Análises',
    controle: true,
    reserva: 100,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      // Vira o nome da aba: 'Diamante' gera ANALISE_Diamante. Só letras,
      // números e _ — é o que o Google Planilhas aceita sem aspas em fórmula.
      { cabecalho: 'Nome', tipo: 'texto', protegido: false },
      { cabecalho: 'Descricao', tipo: 'texto', protegido: false },
      { cabecalho: 'CanalId', tipo: 'identificador', protegido: false },
      // Cabeçalhos separados por vírgula. Vazio = todas as colunas do canal.
      { cabecalho: 'Colunas', tipo: 'textoLongo', protegido: false },
      // 'Coluna=valor' separados por ponto e vírgula. Vazio = sem filtro.
      { cabecalho: 'Filtros', tipo: 'textoLongo', protegido: false },
      // Janela em dias, contada da coluna de data do canal. 0 = tudo.
      { cabecalho: 'Dias', tipo: 'numero', protegido: false },
      { cabecalho: 'Ordem', tipo: 'numero', protegido: false },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: false },
      // O retrato: quando foi gerado e quantas linhas saíram. É o que faz a
      // tela dizer "gerada ontem, 1.204 linhas" em vez de só "existe".
      { cabecalho: 'GeradaEm', tipo: 'dataHora', protegido: true },
      { cabecalho: 'GeradaPor', tipo: 'identificador', protegido: true },
      { cabecalho: 'Linhas', tipo: 'numero', protegido: true }
    ]
  },

  /*
   * OS SINALIZADORES — quanto tempo um caso tem para chegar a um status final.
   *
   * Pedido do PO: "um sinalizador de caso, na aba Trabalho e na Produtividade
   * RECC". Na RET, o caso cadastrado tem 3 dias úteis para chegar a um
   * desfecho; na Mesa, o caso tem 48 horas úteis, do status Em andamento até
   * ser concluído.
   *
   * É uma aba, e não colunas em CANAIS, porque um canal pode ter mais de um
   * (a Mesa tem o SLA de 6h, que mora em CANAIS, e este) e porque o PO ajusta
   * tudo pela tela: prazo, quando acende o amarelo, e a partir de que coluna
   * se conta. Nenhum sinalizador é escrito em código.
   *
   * Um sinalizador não tem "tipo". Ele é definido por três respostas:
   *   QUANDO VALE   `ColunaQueLiga`: vazio vale para todo caso sem status final;
   *                 com uma coluna, só vale quando ela está preenchida (a Mesa
   *                 usa `Área responsável`).
   *   DESDE QUANDO  `ColunaDaData` (+ `ColunaDaHora`): vazio usa a data e a hora
   *                 de entrada do canal.
   *   ATÉ QUANDO    sempre até o status final — vem do catálogo, e não daqui.
   * Assim o VG, que ainda não definiu o dele, só precisa que o PO ligue o
   * sinalizador que já está lá, desligado.
   */
  // Os atendimentos do CHAT da Mesa Diamante, trazidos pela tela de Importação.
  // Pedido do PO: ler uma planilha à parte "ficou confuso e não consegui fazer
  // a junção" — agora o chat entra como os casos entram (colar ou link, de-para,
  // conferência) e mora aqui, dentro do PGO. A Produtividade da Mesa soma estas
  // linhas aos casos do sistema.
  ATENDIMENTOS_CHAT: {
    aba: 'ATENDIMENTOS_CHAT',
    titulo: 'Atendimentos do chat',
    controle: true,
    reserva: 1000,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Data', tipo: 'data', protegido: true },
      { cabecalho: 'Analista', tipo: 'texto', protegido: true },
      { cabecalho: 'SUSEP', tipo: 'texto', protegido: false },
      { cabecalho: 'Corretora', tipo: 'texto', protegido: false },
      { cabecalho: 'Assunto', tipo: 'texto', protegido: false },
      { cabecalho: 'Consultor', tipo: 'texto', protegido: false },
      { cabecalho: 'Ramo', tipo: 'texto', protegido: false },
      // Etapa 41, pedido do PO: "na importação para os chats da mesa você não
      // colocou a sucursal (...) acrescente a tabulação, sub assunto e TMO".
      // Todas opcionais: o que a planilha de origem não trouxer fica em branco,
      // para o PO preencher à mão. O TMO é em SEGUNDOS ("1.152" = 1152 s).
      { cabecalho: 'Sucursal', tipo: 'texto', protegido: false },
      { cabecalho: 'Tabulação', tipo: 'texto', protegido: false },
      { cabecalho: 'Sub assunto', tipo: 'texto', protegido: false },
      { cabecalho: 'TMO', tipo: 'numero', protegido: false },
      // Pedido do PO (29/10): a fila do atendimento. Nasce em branco; a
      // importação já a oferece no de-para, para quando a planilha de origem
      // a trouxer.
      { cabecalho: 'Fila', tipo: 'texto', protegido: false },
      // O lote, como na importação de casos: é por ele que se acha (e, se
      // preciso, se apaga) uma leva importada errada.
      { cabecalho: 'Lote', tipo: 'texto', protegido: false },
      { cabecalho: 'ImportadoEm', tipo: 'dataHora', protegido: false, preenchidoPeloSistema: true }
    ]
  },

  SINALIZADORES: {
    aba: 'SINALIZADORES',
    titulo: 'Sinalizadores',
    controle: true,
    reserva: 100,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'CanalId', tipo: 'identificador', protegido: false },
      // O que aparece no selo: "Prazo de retorno · faltam 2 dias úteis".
      { cabecalho: 'Nome', tipo: 'texto', protegido: false },
      // Quanto, e em quê. Zero não sinaliza nada.
      { cabecalho: 'Prazo', tipo: 'numero', protegido: false },
      // 'dias' ou 'horas' — sempre ÚTEIS, de segunda a sexta, no expediente.
      { cabecalho: 'Unidade', tipo: 'texto', protegido: false },
      // O amarelo: acende quando falta até isto para estourar, na mesma unidade.
      { cabecalho: 'AvisoFaltando', tipo: 'numero', protegido: false },
      { cabecalho: 'ColunaQueLiga', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaData', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaHora', tipo: 'texto', protegido: false },
      // Como "08:15" e "18:30". Em branco vale o expediente padrão.
      { cabecalho: 'InicioDoExpediente', tipo: 'texto', protegido: false },
      { cabecalho: 'FimDoExpediente', tipo: 'texto', protegido: false },
      { cabecalho: 'Ordem', tipo: 'numero', protegido: false },
      { cabecalho: 'Ativo', tipo: 'simOuNao', protegido: false },
      // QUANDO UM STATUS SÓ ENCERRA O PRAZO COM CONDIÇÃO. Na RET, "Retido" só
      // para o relógio quando o Status proposta chega em Transmitido ou Sem
      // alteração: status, coluna da condição e valores, separados por ";".
      // A data é a coluna que o sistema carimba quando a condição passa a valer.
      // Os quatro vazios: o status final encerra sozinho, como em todo canal.
      { cabecalho: 'StatusComCondicao', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaCondicao', tipo: 'texto', protegido: false },
      { cabecalho: 'ValoresDaCondicao', tipo: 'texto', protegido: false },
      { cabecalho: 'ColunaDaDataDaCondicao', tipo: 'texto', protegido: false }
    ]
  },

  CONFIG: {
    aba: 'CONFIG',
    titulo: 'Configurações',
    controle: false,
    reserva: 200,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'Chave', tipo: 'texto', protegido: true },
      { cabecalho: 'Valor', tipo: 'textoLongo', protegido: false },
      { cabecalho: 'Descricao', tipo: 'texto', protegido: false },
      { cabecalho: 'AtualizadoPor', tipo: 'identificador', protegido: false },
      { cabecalho: 'Data', tipo: 'dataHora', protegido: false }
    ]
  },

  AUDITORIA: {
    aba: 'AUDITORIA',
    titulo: 'Auditoria',
    controle: false,
    reserva: 2000,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'DataHora', tipo: 'dataHora', protegido: true },
      { cabecalho: 'UsuarioId', tipo: 'identificador', protegido: true },
      { cabecalho: 'Acao', tipo: 'texto', protegido: true },
      { cabecalho: 'Entidade', tipo: 'texto', protegido: false },
      { cabecalho: 'RegistroId', tipo: 'identificador', protegido: false },
      { cabecalho: 'Detalhe', tipo: 'textoLongo', protegido: false }
    ]
  },

  // Os erros que antes iam para o Logger, que ninguém abre (Etapa 64). Guarda
  // os 2.000 mais recentes — ver registrarErro_, no Entrada.gs.
  ERROS: {
    aba: 'ERROS',
    titulo: 'Erros',
    controle: false,
    reserva: 200,
    colunas: [
      { cabecalho: 'Id', tipo: 'identificador', protegido: true },
      { cabecalho: 'DataHora', tipo: 'dataHora', protegido: true },
      { cabecalho: 'UsuarioId', tipo: 'identificador', protegido: true },
      { cabecalho: 'Origem', tipo: 'texto', protegido: true },
      { cabecalho: 'Onde', tipo: 'texto', protegido: true },
      { cabecalho: 'Mensagem', tipo: 'textoLongo', protegido: true },
      { cabecalho: 'Detalhe', tipo: 'textoLongo', protegido: false }
    ]
  }
};

/**
 * A ponte entre o tipo de DADO da coluna e o tipo de CAMPO do formulário.
 *
 * Existem os dois porque respondem a perguntas diferentes: o tipo de dado
 * decide o formato da célula; o tipo de campo decide o controle que aparece
 * na tela. "moeda" e "dinheiro" são a mesma coisa vista de dois lados.
 */
const RECC_DO_DADO_PARA_O_CAMPO = {
  identificador: 'identificador',
  texto: 'texto',
  textoLongo: 'textoLongo',
  data: 'data',
  hora: 'hora',
  dataHora: 'dataHora',
  dinheiro: 'moeda',
  numero: 'numero',
  simOuNao: 'simOuNao'
};

/** O caminho de volta, com os apelidos que a configuração aceita. */
const RECC_DO_CAMPO_PARA_O_DADO = {
  identificador: 'identificador',
  documento: 'identificador',
  telefone: 'identificador',
  texto: 'texto',
  textoLongo: 'textoLongo',
  email: 'texto',
  seletor: 'texto',
  seletorMultiplo: 'texto',
  data: 'data',
  hora: 'hora',
  dataHora: 'dataHora',
  moeda: 'dinheiro',
  numero: 'numero',
  percentual: 'numero',
  simOuNao: 'simOuNao'
};

/** Prefixo reservado das abas geradas pelo gerador de análise. */
const RECC_PREFIXO_ANALISE = 'ANALISE_';

/**
 * A definição de uma aba, com as colunas de controle já anexadas.
 * É esta lista, e não `RECC_ESQUEMA[x].colunas`, que representa a aba inteira.
 */
function esquemaDaAba_(nomeDaAba) {
  var definicao = RECC_ESQUEMA[nomeDaAba];
  if (!definicao) {
    throw new Error('Aba "' + nomeDaAba + '" não faz parte do esquema do RECC.');
  }
  var colunas = definicao.colunas.slice();
  if (definicao.controle) {
    colunas = colunas.concat(colunasDeControleDe_(definicao.baseDeCaso));
  }
  return {
    aba: definicao.aba,
    titulo: definicao.titulo,
    controle: definicao.controle,
    reserva: definicao.reserva,
    colunas: colunas
  };
}

/** Os nomes das abas do contrato, na ordem em que o instalador as cria. */
function nomesDasAbasDoContrato_() {
  return Object.keys(RECC_ESQUEMA);
}

/* ############################################################################
   #
   #  SEÇÃO 2 de 3 · O GERADOR DE Id
   #
   ############################################################################ */

/**
 * ============================================================================
 * O gerador de Id
 * ============================================================================
 * O Id do RECC é DECIMAL, PROGRESSIVO, de 10 CASAS, começando em 0000000000.
 * Dez casas dão dez bilhões de combinações.
 *
 * Três regras, e cada uma existe por causa de um estrago real no sistema
 * anterior:
 *
 *   1. A sequência mora em Script Properties, NUNCA na planilha.
 *      A planilha é editável à mão; um contador dentro dela seria zerado sem
 *      querer numa tarde qualquer.
 *
 *   2. A sequência NUNCA anda para trás.
 *      Quando o Sheets deformava um Id, o gerador não o reconhecia, rebaixava
 *      o piso da aba e voltava a emitir Id já em uso. Aqui o piso é sempre
 *      max(último guardado, maior Id encontrado na aba).
 *
 *   3. Toda emissão acontece dentro de uma trava.
 *      Sem isso, dois usuários salvando no mesmo segundo recebem o mesmo Id.
 *      Quem chama (Base.gs) já segura a trava.
 * ============================================================================
 */

const RECC_PREFIXO_DA_SEQUENCIA = 'RECC_SEQ_';

/** 42 vira "0000000042". */
function formatarIdentificador_(numero) {
  var texto = String(Math.floor(numero));
  while (texto.length < 10) texto = '0' + texto;
  return texto;
}

/**
 * O maior Id já presente na aba, como número. -1 quando a aba está vazia.
 * Ids deformados (texto que não é dígito) são ignorados de propósito: eles
 * não podem rebaixar nem levantar o piso.
 */
function maiorIdentificadorDaAba_(nomeDaAba) {
  var estrutura = estruturaDaAba_(nomeDaAba);
  var iId = posicaoDaColuna_(estrutura, 'Id');
  if (iId < 0) return -1;

  var totalDados = quantidadeDeRegistros_(estrutura);
  if (totalDados <= 0) return -1;

  var coluna = estrutura.aba.getRange(2, iId + 1, totalDados, 1).getValues();
  var maior = -1;
  for (var i = 0; i < coluna.length; i++) {
    var digitos = converterParaIdentificador_(coluna[i][0]);
    if (!digitos) continue;
    var n = Number(digitos);
    if (isFinite(n) && n > maior) maior = n;
  }
  return maior;
}

/**
 * RESERVA UM BLOCO de Ids de uma vez, e devolve todos.
 *
 * DEVE ser chamada dentro de uma trava — inserirVariosRegistros_ já segura a
 * dela.
 *
 * POR QUE EM BLOCO, E NÃO UM POR VEZ. Esta função é a única do sistema que
 * fala com o PropertiesService durante uma gravação, e cada ida lá custa
 * dezenas de milissegundos no Apps Script. Emitindo um Id por vez, gravar
 * cinco mil casos eram DEZ MIL idas — dois minutos só de pedágio, dentro de
 * uma execução que tem seis. Reservando o bloco inteiro são DUAS: uma leitura
 * e uma gravação, para cinco mil linhas ou para uma.
 *
 * O bloco é reservado ANTES de qualquer linha ser escrita na planilha, e a
 * sequência já sai gravada no fim dele. Se a gravação estourar no meio, os
 * Ids reservados se perdem — e é o que tem de acontecer: a sequência nunca
 * anda para trás, mesmo que isso deixe buracos. Buraco na numeração não
 * quebra nada; Id reemitido quebra tudo, e foi o que aconteceu no PGO 5.x.
 */
function proximosIdentificadores_(nomeDaAba, quantos) {
  if (quantos <= 0) return [];

  var props = PropertiesService.getScriptProperties();
  var chave = RECC_PREFIXO_DA_SEQUENCIA + nomeDaAba;
  var guardado = props.getProperty(chave);

  var ultimo;
  if (guardado === null) {
    // Primeira emissão desta aba nesta instalação: alinha com o que já existe
    // na planilha, para nunca reemitir um Id que já está gravado.
    ultimo = maiorIdentificadorDaAba_(nomeDaAba);
  } else {
    ultimo = Number(guardado);
    if (!isFinite(ultimo)) ultimo = maiorIdentificadorDaAba_(nomeDaAba);
  }

  /*
   * ABA DE FORA: o piso vem SEMPRE da planilha, e não só na primeira vez.
   *
   * O contador mora no PropertiesService DESTE projeto; as linhas de uma aba
   * de fora moram na planilha de cadastros. Nada garante que os dois estejam
   * de acordo — e três coisas comuns os separam:
   *
   *   1. Uma segunda instalação do PGO apontando para o mesmo cadastro. Cada
   *      uma tem o seu contador, e as duas emitiriam o mesmo Id.
   *   2. Alguém acrescentando uma linha na planilha de cadastros à mão, que é
   *      justamente o que se espera de uma base mantida por outra área.
   *   3. Esta instalação sendo refeita: contador zerado, planilha cheia.
   *
   * Nos três, o Id repetido não daria erro na hora — daria uma linha gravada
   * por cima de outra semanas depois. Uma leitura de coluna por inserção é
   * barata num cadastro, que tem centenas de linhas e recebe uma de cada vez;
   * e é o preço de o contador nunca mentir sobre uma planilha que não é nossa.
   */
  if (abaVemDeOutraPlanilha_(nomeDaAba)) {
    var naPlanilhaDeFora = maiorIdentificadorDaAba_(nomeDaAba);
    if (naPlanilhaDeFora > ultimo) ultimo = naPlanilhaDeFora;
  }

  var ultimoDoBloco = ultimo + quantos;
  if (ultimoDoBloco > RECC_MAIOR_IDENTIFICADOR) {
    throw new Error('A sequência da aba "' + nomeDaAba + '" chegou ao teto de 10 ' +
      'casas decimais (' + RECC_MAIOR_IDENTIFICADOR + ').');
  }

  props.setProperty(chave, String(ultimoDoBloco));

  var bloco = [];
  for (var i = 1; i <= quantos; i++) bloco.push(formatarIdentificador_(ultimo + i));
  return bloco;
}

/**
 * Realinha a sequência com a planilha, sem nunca baixá-la.
 * Chamada depois de uma carga feita direto na planilha.
 */
function realinharSequencia_(nomeDaAba) {
  var props = PropertiesService.getScriptProperties();
  var chave = RECC_PREFIXO_DA_SEQUENCIA + nomeDaAba;
  var guardado = Number(props.getProperty(chave));
  if (!isFinite(guardado)) guardado = -1;

  var naAba = maiorIdentificadorDaAba_(nomeDaAba);
  var piso = Math.max(guardado, naAba);
  props.setProperty(chave, String(piso));
  return { aba: nomeDaAba, guardado: guardado, naAba: naAba, piso: piso };
}

/**
 * Carimba Id em linha que entrou direto na planilha — UMA aba. Quem roda é
 * `normalizarBase()`, no editor do Apps Script, para todas as abas.
 *
 * Quem digita uma linha à mão não gera Id. Sem Id não há relacionamento, e
 * a atualização por Id não acha o registro. Esta rotina percorre a aba, dá
 * Id a quem está sem, e realinha a sequência.
 *
 * Id REPETIDO ela só aponta, não corrige: qual das duas linhas é a cópia é
 * decisão de gente. Apagando o Id da cópia, a próxima rodada dá um novo.
 *
 * Só lê e escreve a coluna de Id: não toca em mais nada da linha.
 */
function normalizarIdentificadoresDaAba_(nomeDaAba) {
  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 30000)) {
    throw new Error('A planilha está ocupada. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_(nomeDaAba);
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    var iId = posicaoDaColuna_(estrutura, 'Id');
    if (iId < 0) {
      throw new Error('A aba "' + nomeDaAba + '" não tem coluna Id.');
    }

    var totalDados = quantidadeDeRegistros_(estrutura);
    if (totalDados <= 0) {
      return { aba: nomeDaAba, carimbados: 0, repetidos: [], total: 0 };
    }

    realinharSequencia_(nomeDaAba);

    // Lê a aba inteira, e não só a coluna de Id: uma linha sem Id só se
    // distingue de uma linha em branco olhando as outras colunas.
    var bloco = estrutura.aba
      .getRange(2, 1, totalDados, estrutura.cabecalhos.length)
      .getValues();

    var faixa = estrutura.aba.getRange(2, iId + 1, totalDados, 1);
    var coluna = faixa.getValues();
    var vistos = {};
    var repetidos = [];
    var carimbados = 0;

    // Os Ids novos saem num bloco só: um por linha seria uma ida ao
    // PropertiesService para cada linha sem Id (ver proximosIdentificadores_).
    var precisam = 0;
    for (var j = 0; j < coluna.length; j++) {
      if (!converterParaIdentificador_(coluna[j][0]) && !linhaEstaVazia_(bloco[j])) precisam++;
    }
    var novos = proximosIdentificadores_(nomeDaAba, precisam);

    for (var i = 0; i < coluna.length; i++) {
      var atual = converterParaIdentificador_(coluna[i][0]);
      if (!atual) {
        if (linhaEstaVazia_(bloco[i])) continue;   // linha em branco não ganha Id
        coluna[i][0] = novos[carimbados];
        carimbados++;
        continue;
      }
      var normalizado = formatarIdentificador_(Number(atual));
      if (vistos[normalizado]) {
        repetidos.push({ linha: i + 2, id: normalizado });
      } else {
        vistos[normalizado] = true;
      }
      coluna[i][0] = normalizado;
    }

    // Texto ANTES do valor: é o que impede 0000000010 de virar 10.
    faixa.setNumberFormat('@');
    faixa.setValues(coluna);
    esquecerCacheDaConfiguracao_(nomeDaAba);

    return {
      aba: nomeDaAba,
      total: totalDados,
      carimbados: carimbados,
      repetidos: repetidos
    };
  } finally {
    trava.releaseLock();
  }
}

/* ############################################################################
   #
   #  SEÇÃO 3 de 3 · A PORTA ÚNICA PARA O GOOGLE PLANILHAS
   #
   ############################################################################ */

/**
 * ============================================================================
 * A porta única para o Google Planilhas
 * ============================================================================
 * NENHUM outro arquivo chama SpreadsheetApp. Toda leitura e toda gravação
 * passam por aqui — é o que garante, num lugar só, as duas regras que
 * sustentam a integridade do dado:
 *
 *   1. A coluna é encontrada pelo NOME do cabeçalho, nunca pela posição.
 *      Reordenar coluna na planilha não quebra o sistema.
 *
 *   2. A linha é FORMATADA antes de receber o valor.
 *      Identificador vai para célula de texto (@), dinheiro para célula de
 *      moeda, data para célula de data. Formatar depois não desfaz nada:
 *      quando o Sheets converteu 0000000010 em 10, o zero já se foi.
 *
 * Nenhum código de topo depende de outro arquivo: as referências a
 * RECC_ESQUEMA e a Base.gs acontecem dentro de função.
 * ============================================================================
 */

/** A estrutura já lida de cada aba, válida só durante esta execução. */
var estruturasJaLidas = {};

/**
 * ----------------------------------------------------------------------------
 * O MEMO DAS ABAS DE SISTEMA
 * ----------------------------------------------------------------------------
 * Abrir o Trabalho custava 48 idas ao Planilhas, e a maioria era a MESMA aba
 * lida de novo: num pacoteDePartida só, CONFIG era lido 10 vezes; num
 * resumoDoCanal, CATALOGO era lido 7. Ninguém escreveu isso de propósito — são
 * funções pequenas e corretas, cada uma lendo o que precisa, e o custo só
 * aparece quando se conta o total.
 *
 * Como cada chamada da tela é uma EXECUÇÃO NOVA no Apps Script, uma variável
 * de topo dura exatamente uma requisição. É o tempo certo: não há como servir
 * dado velho para a próxima chamada, porque não existe próxima chamada nesta
 * execução.
 *
 * SÓ ABAS DE SISTEMA ENTRAM. As bases operacionais ficam de fora, e não é
 * detalhe: BASE_RET com 200 mil linhas na memória estouraria a execução. A
 * lista é explícita para que ninguém precise adivinhar a regra.
 */
var RECC_ABAS_QUE_VALE_GUARDAR = [
  'CONFIG', 'CATALOGO', 'CORRETORAS', 'CAMPOS', 'PAINEIS', 'ANALISES',
  'NIVEIS_ACESSO', 'USUARIOS'
];

var registrosJaLidos = {};

/** A chave leva as opções junto: "as últimas 500" não é a mesma coisa que tudo. */
function chaveDoMemo_(nomeDaAba, opcoes) {
  return nomeDaAba + '|' + (Number(opcoes.ultimas) || 0)
    + '|' + (opcoes.incluirOcultos ? 1 : 0);
}

function valeGuardarNaMemoria_(nomeDaAba) {
  return RECC_ABAS_QUE_VALE_GUARDAR.indexOf(nomeDaAba) >= 0;
}

/**
 * Uma cópia rasa de cada registro.
 *
 * Sem isso, duas partes do sistema que pedissem a mesma aba receberiam o
 * MESMO objeto — e uma que mexesse num campo mudaria o que a outra lê, num
 * defeito que só aparece na ordem certa de chamadas. Registro é um mapa
 * chato de valores, então cópia rasa basta, e copiar trezentas linhas custa
 * microssegundos contra os 25 ms de uma ida ao serviço.
 */
function copiarRegistros_(lista) {
  return lista.map(function (registro) {
    var copia = {};
    for (var chave in registro) {
      if (Object.prototype.hasOwnProperty.call(registro, chave)) {
        copia[chave] = registro[chave];
      }
    }
    return copia;
  });
}

/** O tipo das colunas que NÃO estão no contrato, declarado na aba CAMPOS. */
var tiposDeclaradosJaLidos = null;
var lendoTiposDeclarados = false;

function esquecerEstruturaLida_(nomeDaAba) {
  esquecerCacheDaConfiguracao_(nomeDaAba);
  // Etapa 88 (B4): sem nome é "a estrutura mudou"; CAMPOS e CANAIS decidem
  // quais colunas são do formulário. Gravar um caso não esquece o resumo.
  if (!nomeDaAba || nomeDaAba === 'CAMPOS' || nomeDaAba === 'CANAIS') esquecerResumoDaEstrutura_();
  esquecerMemoriaDaCarga_(nomeDaAba);
  if (nomeDaAba) {
    delete estruturasJaLidas[nomeDaAba];
    esquecerRegistrosLidos_(nomeDaAba);
    if (nomeDaAba === 'CAMPOS') tiposDeclaradosJaLidos = null;
  } else {
    estruturasJaLidas = {};
    esquecerRegistrosLidos_();
    tiposDeclaradosJaLidos = null;
    // A planilha de cadastros aberta também é esquecida. Ela guarda a planilha
    // que o Id APONTAVA — e quem chama isto sem nome de aba está dizendo "o
    // que eu sabia não vale mais", que é exatamente o caso de quem acabou de
    // trocar esse Id. Sem esta linha, ligar a segunda base só passaria a valer
    // na execução seguinte, e a tela mostraria o cadastro antigo depois de
    // dizer "salvo".
    planilhaDeCadastrosAberta = null;
    jaTenteiAbrirOsCadastros = false;
  }
}

/**
 * Joga fora o memo dos registros.
 *
 * Vive colado no esquecerEstruturaLida_ de propósito: TODO caminho de
 * gravação já chamava aquele, então este passa a ser chamado nos mesmos
 * lugares, sem ninguém precisar lembrar de um segundo. Memo que se esquece
 * num lugar e não no outro serve dado velho — e dado velho de configuração é
 * pior que lentidão, porque parece certo.
 */
function esquecerRegistrosLidos_(nomeDaAba) {
  if (!nomeDaAba) { registrosJaLidos = {}; return; }
  Object.keys(registrosJaLidos).forEach(function (chave) {
    if (chave.indexOf(nomeDaAba + '|') === 0) delete registrosJaLidos[chave];
  });
}

/**
 * ----------------------------------------------------------------------------
 * O CACHE DA CONFIGURAÇÃO — entre uma chamada e outra (Etapa 42)
 * ----------------------------------------------------------------------------
 * Relato do PO: lentidão no Trabalho, no "Trabalhar no caso" e no Cadastrar
 * Caso, com 9 pessoas ao mesmo tempo, e o erro dos 40 segundos. A medição
 * mostrou que cada ação da tela fazia de 30 a 60 idas ao Planilhas, e a maior
 * parte era RELER a configuração (CANAIS, CAMPOS, listas, prazos, usuários) —
 * que quase nunca muda. O memo de cima não resolve isso: cada clique é uma
 * execução nova, e ele morre com ela.
 *
 * O CacheService do Apps Script guarda a configuração por 5 minutos para todas
 * as execuções. A planilha continua sendo a dona do dado; o cache só evita a
 * ida até ela. As regras, escolhidas pelo PO:
 *   - salvar pelo sistema (as telas de Configurações, o cadastro de usuários,
 *     o atualizarPGO) LIMPA o cache da aba na hora — vale na mesma hora;
 *   - quem mexe DIRETO na planilha vê a mudança em até 5 minutos, ou na hora
 *     com o botão "Aplicar mudanças da planilha agora" (Configurações ›
 *     Estrutura).
 *
 * SÓ CONFIGURAÇÃO ENTRA. As bases de casos mudam a cada clique de 9 pessoas e
 * ficam de fora, como os cadastros de corretoras e SUSEPs bloqueadas.
 *
 * O cache NUNCA é necessário: se o serviço falhar, ou o valor não couber, o
 * sistema lê a planilha como sempre leu. Cache que derruba a tela seria pior
 * que a lentidão.
 */
var RECC_ABAS_DO_CACHE = ['CONFIG', 'CANAIS', 'CAMPOS', 'CATALOGO', 'USUARIOS',
  'SINALIZADORES', 'PAINEIS'];
var RECC_SEGUNDOS_DO_CACHE = 300;
var RECC_PREFIXO_DO_CACHE = 'pgo-config-1|';
// O CacheService aceita até 100 KB por valor. Pedaços de 40 mil caracteres
// cabem com folga mesmo com acentos (que ocupam 2 bytes); até 6 pedaços por aba.
var RECC_TAMANHO_DO_PEDACO = 40000;
var RECC_PEDACOS_POR_ABA = 6;

/** O que já veio do cache NESTA execução: um getAll só, na primeira vez. */
var cacheDaConfiguracaoLido = null;

function cacheDoScript_() {
  try {
    return typeof CacheService === 'undefined' ? null : CacheService.getScriptCache();
  } catch (erro) {
    return null;
  }
}

/** Só a leitura "inteira" (sem `ultimas`) de uma aba de configuração entra. */
function vaiParaOCache_(nomeDaAba, opcoes) {
  return RECC_ABAS_DO_CACHE.indexOf(nomeDaAba) >= 0 && !(Number(opcoes.ultimas) > 0);
}

/** As chaves dos pedaços de uma leitura: com e sem as linhas ocultas. */
function chavesDoCache_(nomeDaAba, incluirOcultos) {
  var chaves = [];
  for (var i = 0; i < RECC_PEDACOS_POR_ABA; i++) {
    chaves.push(RECC_PREFIXO_DO_CACHE + nomeDaAba + '|' + (incluirOcultos ? 1 : 0) + '#' + i);
  }
  return chaves;
}

function todasAsChavesDoCache_(abas) {
  var chaves = [];
  (abas || RECC_ABAS_DO_CACHE).forEach(function (aba) {
    chaves = chaves.concat(chavesDoCache_(aba, false), chavesDoCache_(aba, true));
  });
  return chaves;
}

/**
 * Data não sobrevive ao JSON: vira texto. Ela vai marcada, e volta Date — o
 * resto do sistema compara datas, e um texto no lugar daria conta errada calada.
 */
function paraOCache_(chave, valor) {
  var bruto = this[chave];
  if (Object.prototype.toString.call(bruto) === '[object Date]') {
    return { $data: isNaN(bruto.getTime()) ? null : bruto.getTime() };
  }
  return valor;
}

function doCache_(chave, valor) {
  if (valor && typeof valor === 'object' && Object.prototype.hasOwnProperty.call(valor, '$data')) {
    return valor.$data === null ? new Date(NaN) : new Date(valor.$data);
  }
  return valor;
}

/** Os registros de uma aba que estão no cache, ou null. */
function lerDoCacheDaConfiguracao_(nomeDaAba, opcoes) {
  var cache = cacheDoScript_();
  if (!cache) return null;
  try {
    if (cacheDaConfiguracaoLido === null) {
      cacheDaConfiguracaoLido = cache.getAll(todasAsChavesDoCache_()) || {};
    }
    var chaves = chavesDoCache_(nomeDaAba, !!opcoes.incluirOcultos);
    var primeiro = cacheDaConfiguracaoLido[chaves[0]];
    if (!primeiro) return null;
    var separador = primeiro.indexOf('|');
    var quantos = Number(primeiro.substring(0, separador));
    var texto = primeiro.substring(separador + 1);
    for (var i = 1; i < quantos; i++) {
      var pedaco = cacheDaConfiguracaoLido[chaves[i]];
      if (typeof pedaco !== 'string') return null;   // pedaço que expirou antes: lê a planilha
      texto += pedaco;
    }
    return JSON.parse(texto, doCache_);
  } catch (erro) {
    return null;
  }
}

/** Guarda os registros recém-lidos da planilha. Não couber ou falhar: não guarda. */
function guardarNoCacheDaConfiguracao_(nomeDaAba, opcoes, registros) {
  var cache = cacheDoScript_();
  if (!cache) return;
  try {
    var texto = JSON.stringify(registros, paraOCache_);
    var pedacos = [];
    for (var i = 0; i < texto.length; i += RECC_TAMANHO_DO_PEDACO) {
      pedacos.push(texto.substring(i, i + RECC_TAMANHO_DO_PEDACO));
    }
    if (!pedacos.length) pedacos.push('');
    if (pedacos.length > RECC_PEDACOS_POR_ABA) return;
    var chaves = chavesDoCache_(nomeDaAba, !!opcoes.incluirOcultos);
    var valores = {};
    pedacos.forEach(function (pedaco, j) {
      valores[chaves[j]] = j === 0 ? pedacos.length + '|' + pedaco : pedaco;
    });
    cache.putAll(valores, RECC_SEGUNDOS_DO_CACHE);
    if (cacheDaConfiguracaoLido) {
      Object.keys(valores).forEach(function (k) { cacheDaConfiguracaoLido[k] = valores[k]; });
    }
  } catch (erro) {
    // Sem cache, o sistema segue lendo a planilha.
  }
}

/**
 * Esquece o que o cache tem de uma aba — ou de todas, sem nome. Chamado em
 * toda gravação (por esquecerEstruturaLida_ e de novo depois de escrever, para
 * que uma leitura que corria ao lado não deixe o dado velho guardado).
 */
function esquecerCacheDaConfiguracao_(nomeDaAba) {
  var abas = nomeDaAba ? [nomeDaAba] : RECC_ABAS_DO_CACHE;
  if (nomeDaAba && RECC_ABAS_DO_CACHE.indexOf(nomeDaAba) < 0) return;
  var chaves = todasAsChavesDoCache_(abas);
  if (cacheDaConfiguracaoLido) {
    chaves.forEach(function (k) { delete cacheDaConfiguracaoLido[k]; });
  }
  var cache = cacheDoScript_();
  if (!cache) return;
  try { cache.removeAll(chaves); } catch (erro) { /* expira sozinho em 5 minutos */ }
}

/* ============================================================================
   O ENVIO ÚNICO — a mesma gravação não entra duas vezes (Etapa 59)
   ============================================================================
   Achado da análise de 29/10: a tela desiste em 40 segundos, mas o servidor
   continua e termina de gravar. O botão voltava, a pessoa clicava de novo, e o
   caso entrava em dobro.

   Agora cada formulário manda um CÓDIGO DE ENVIO, o mesmo até a gravação dar
   certo. O servidor anota o código antes de gravar ("em andamento") e guarda a
   resposta depois ("feito"), por 6 horas:
     · o mesmo código já feito devolve a resposta guardada, sem gravar de novo;
     · o mesmo código ainda em andamento espera até 20 segundos pela resposta
       e, se não vier, avisa — nunca grava a segunda vez;
     · deu erro: o código é esquecido, e a pessoa corrige e manda de novo.
   Sem código (quem chama de fora da tela), grava como sempre.
   ============================================================================ */
const RECC_PREFIXO_DO_ENVIO = 'ENVIO.';
const RECC_ENVIO_EM_ANDAMENTO = '@andamento';
const RECC_SEGUNDOS_DO_ENVIO_FEITO = 21600;      // 6 horas, o teto do CacheService
const RECC_SEGUNDOS_DO_ENVIO_EM_ANDAMENTO = 600;
const RECC_SEGUNDOS_ESPERANDO_O_ENVIO = 20;

/** Grava uma vez só por código de envio — ver acima. */
function comEnvioUnico_(envio, gravar) {
  var codigo = String(envio === null || envio === undefined ? '' : envio).trim();
  var cache = cacheDoScript_();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(codigo) || !cache) return gravar();

  var chave = RECC_PREFIXO_DO_ENVIO + codigo;
  var visto = cache.get(chave);
  for (var i = 0; visto === RECC_ENVIO_EM_ANDAMENTO && i < RECC_SEGUNDOS_ESPERANDO_O_ENVIO; i++) {
    Utilities.sleep(1000);
    visto = cache.get(chave);
  }
  if (visto === RECC_ENVIO_EM_ANDAMENTO) {
    throw new Error('Esta gravação ainda está em andamento no servidor. Aguarde alguns '
      + 'segundos e confira na fila se ela já entrou antes de tentar de novo.');
  }
  if (visto) {
    try { return JSON.parse(visto).resposta; } catch (erro) { return null; }
  }

  cache.put(chave, RECC_ENVIO_EM_ANDAMENTO, RECC_SEGUNDOS_DO_ENVIO_EM_ANDAMENTO);
  var resposta;
  try {
    resposta = gravar();
  } catch (erro) {
    cache.remove(chave);
    throw erro;
  }
  try {
    cache.put(chave, JSON.stringify({ resposta: resposta === undefined ? null : resposta }),
      RECC_SEGUNDOS_DO_ENVIO_FEITO);
  } catch (erro) {
    // Resposta grande demais para o cache: guarda só que foi feito.
    cache.put(chave, '{"resposta":null}', RECC_SEGUNDOS_DO_ENVIO_FEITO);
  }
  return resposta;
}

/**
 * O tipo das colunas criadas pelo administrador.
 *
 * Coluna do contrato tem tipo no Esquema. Coluna criada depois tem o tipo
 * declarado em CAMPOS — sem isso, uma coluna de moeda criada na tela receberia
 * "R$ 2.500,00" como texto, e o Power BI não somaria nada.
 *
 * A trava de reentrância existe porque ler CAMPOS passa por estruturaDaAba_, que é
 * justamente quem pergunta pelos tipos.
 */
function tiposDeclaradosPeloAdministrador_() {
  if (tiposDeclaradosJaLidos) return tiposDeclaradosJaLidos;
  if (lendoTiposDeclarados) return {};

  lendoTiposDeclarados = true;
  try {
    var mapa = {};
    if (planilhaAtiva_().getSheetByName('CAMPOS')) {
      lerRegistros_('CAMPOS', { incluirOcultos: true }).forEach(function (campo) {
        var aba = String(campo.Aba || '').trim();
        var cabecalho = String(campo.Cabecalho || '').trim();
        if (!aba || !cabecalho) return;
        if (!mapa[aba]) mapa[aba] = {};
        // A SUSEP é texto mesmo com o campo noutro tipo: identificador
        // guardaria só os dígitos, e "jamjamm" iria para a célula vazia.
        mapa[aba][normalizarParaComparar_(cabecalho)] = ehASusep_(cabecalho)
          ? RECC_TIPO_DE_DADO.TEXTO
          : RECC_DO_CAMPO_PARA_O_DADO[campo.TipoCampo] || RECC_TIPO_DE_DADO.TEXTO;
      });
    }
    tiposDeclaradosJaLidos = mapa;
    return mapa;
  } finally {
    lendoTiposDeclarados = false;
  }
}

// ============================================================================
// NORMALIZAÇÃO — como dois cabeçalhos são considerados o mesmo
// ============================================================================

/**
 * "Código origem da proposta" e "codigo origem da proposta" e
 * "CODIGO_ORIGEM_DA_PROPOSTA" viram a mesma chave.
 *
 * Tolerância deliberada: acento, caixa, espaço, sublinhado e pontuação não
 * distinguem colunas. O que distingue são as letras e os números.
 */
function normalizarParaComparar_(texto) {
  return String(texto === null || texto === undefined ? '' : texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * O e-mail em forma de CHAVE: sem espaço nas pontas e em minúsculas — e nada
 * além disso.
 *
 * NÃO passa por `normalizarParaComparar_`, que tira ponto, traço e
 * sublinhado: com ela, "joaosilva@" entrava como "joao.silva@", e um domínio
 * escolhido a dedo ("iago@peliteroportoseguro.com.br") entrava como
 * "iago.pelitero@portoseguro.com.br" — com o acesso dele. Em e-mail, cada
 * caractere identifica uma pessoa; só a caixa não importa.
 */
function emailParaComparar_(texto) {
  return String(texto === null || texto === undefined ? '' : texto).trim().toLowerCase();
}

/**
 * A SUSEP em forma de CHAVE, para comparar, indexar e achar.
 *
 * A SUSEP é LETRA E NÚMERO — "RET00J", palavra do PO. Por isso ela não passa
 * por `converterParaIdentificador_`: aquela função guarda só dígito, e
 * "RET00J" sairia dela como "00", casando com qualquer outra SUSEP que
 * terminasse em dois zeros. Um bloqueio aplicado à corretora errada não dá
 * erro nenhum — só recusa a pessoa errada, um dia, no telefone.
 *
 * Existe como função com nome, e não como `normalizarParaComparar_` espalhado,
 * para que quem for mexer nisto daqui a um ano leia POR QUE a SUSEP se compara
 * assim, em vez de "arrumar" o código de volta para identificador.
 *
 * O que se GRAVA na planilha é o que a pessoa escreveu, sem as pontas. Só a
 * COMPARAÇÃO é normalizada: reescrever a SUSEP de todo mundo em maiúscula
 * mexeria em dado que ninguém pediu para mexer.
 */
function chaveDaSusep_(valor) {
  return normalizarParaComparar_(valor);
}

/** A SUSEP como ela se escreve: o que a pessoa digitou, sem as pontas. */
function susepComoSeEscreve_(valor) {
  return String(valor === null || valor === undefined ? '' : valor).trim();
}

/**
 * Os dados de um formulário, conferidos na PORTA da função que os grava.
 *
 * Achado da varredura geral (item 96): treze funções de gravar liam
 * `dados.nome`, `dados.id`… direto, e quando o objeto não vinha a pessoa lia
 * na tela "Cannot read properties of null (reading 'nome')". A tela de hoje
 * sempre manda o objeto — mas uma página ANTIGA, guardada no navegador depois
 * de uma atualização, manda o que a versão dela mandava. O recado diz o que
 * fazer, e a função para antes de mexer em qualquer coisa.
 */
function dadosDaTela_(dados) {
  if (dados && typeof dados === 'object' && !Array.isArray(dados)) return dados;
  throw new Error('A tela não mandou os dados deste formulário. Recarregue a página '
    + '(Ctrl+F5) e tente de novo — se continuar, a página guardada no navegador pode '
    + 'ser de uma versão antiga do sistema.');
}

/** Uma lista que veio da tela; o que não for lista vale como lista vazia. */
function listaDaTela_(valor) {
  return Array.isArray(valor) ? valor : [];
}

/**
 * Este campo, ou esta coluna, é a SUSEP?
 *
 * Pedido do PO: a SUSEP aceita SÓ NÚMEROS, SÓ LETRAS ou OS DOIS — "7dmd8gs",
 * "jamjamm" e "77777777" são todas SUSEPs. E aceita qualquer que seja o tipo
 * escolhido para o campo em Configurações › Cadastrar Caso.
 *
 * Era aí que ela quebrava: com o campo SUSEP como "identificador" (ou
 * "documento", ou "número"), a conferência pedia ao menos um dígito, e a SUSEP
 * só de letras era recusada — "jamjamm" voltava com "precisa ter ao menos um
 * dígito", enquanto "7dmd8gs" passava. O tipo do campo vale para os outros
 * campos; a SUSEP é sempre texto, como no contrato das bases.
 */
function ehASusep_(chaveOuCabecalho) {
  return normalizarParaComparar_(chaveOuCabecalho) === 'susep';
}

/**
 * A disponibilidade de quem acabou de ser cadastrado, e a única que recebe
 * caso na divisão de um lote.
 *
 * É o nome de um item da lista DISPONIBILIDADE, no catálogo. Fica numa
 * constante porque DUAS coisas dependem de ser exatamente este texto: o
 * semeador, que cria o item, e a divisão do lote, que compara com ele.
 * Escrito solto nos dois lugares, renomear o item na tela faria a divisão
 * parar de achar alguém disponível — e em silêncio.
 */
var RECC_DISPONIBILIDADE_QUE_RECEBE = 'Disponível';

/**
 * Esta pessoa entra na divisão de um lote?
 *
 * VAZIO É SIM, de propósito: quem foi cadastrado antes desta coluna existir
 * nunca escolheu "de férias", e tratar o vazio como indisponível esvaziaria a
 * distribuição de uma operação inteira na primeira importação depois da
 * atualização.
 */
function estaDisponivelParaReceber_(usuario) {
  var situacao = String((usuario || {}).Disponibilidade || '').trim();
  if (!situacao) return true;
  return normalizarParaComparar_(situacao)
    === normalizarParaComparar_(RECC_DISPONIBILIDADE_QUE_RECEBE);
}

/**
 * Os canais em que a pessoa trabalha (Etapa 106, pedido do PO: "um perfil de
 * acesso que atenda 2 canais"). A coluna CanalId do cadastro guarda um Id, ou
 * vários separados por ponto e vírgula: "1;2". Em cada um ela recebe lote na
 * Importação e faz parte da equipe. Vazio é quem administra: não é de canal
 * nenhum, e não recebe lote.
 *
 * O que a pessoa ENXERGA é outra coisa, e é do nível de acesso dela.
 */
function canaisDaPessoa_(usuario) {
  var texto = converterParaIdentificador_((usuario || {}).CanalId);
  return texto ? texto.split(';') : [];
}

/** A pessoa trabalha neste canal? */
function trabalhaNoCanal_(usuario, idDoCanal) {
  return canaisDaPessoa_(usuario).indexOf(converterParaIdentificador_(idDoCanal)) >= 0;
}

/** Só os dígitos. É assim que identificador é comparado e gravado. */
function apenasDigitos_(texto) {
  return String(texto === null || texto === undefined ? '' : texto).replace(/\D/g, '');
}

// ============================================================================
// ESTRUTURA — ler a linha 1 e montar o mapa cabeçalho → coluna
// ============================================================================

function planilhaAtiva_() {
  // SpreadsheetApp é o serviço do Google que dá acesso à planilha.
  var planilha = SpreadsheetApp.getActive();
  if (!planilha) {
    throw new Error('Nenhuma planilha vinculada a este projeto do Apps Script.');
  }
  return planilha;
}

/**
 * A estrutura de uma aba: a folha, os cabeçalhos como estão escritos na
 * linha 1, o mapa normalizado e o tipo de cada coluna.
 *
 * Coluna que existe na planilha mas não está no contrato entra como TEXTO —
 * é o caso de uma coluna acrescentada à mão, que o sistema respeita em vez
 * de ignorar.
 */
function estruturaDaAba_(nomeDaAba, recarregar) {
  if (!recarregar && estruturasJaLidas[nomeDaAba]) return estruturasJaLidas[nomeDaAba];

  var aba = abaOndeQuerQueElaMore_(nomeDaAba);

  var largura = aba.getLastColumn();
  if (largura < 1) {
    throw new Error('A aba "' + nomeDaAba + '" está sem cabeçalho na linha 1.');
  }

  var naPlanilha = aba.getRange(1, 1, 1, largura).getValues()[0].map(function (v) {
    return String(v === null || v === undefined ? '' : v).trim();
  });
  // Etapa 103: o cabeçalho com nome novo é lido pelo nome de dentro. Se a aba
  // tiver as duas (a antiga e a nova), cada uma fica com o nome que tem.
  var jaNaPlanilha = {};
  naPlanilha.forEach(function (c) { jaNaPlanilha[normalizarParaComparar_(c)] = true; });
  var cabecalhos = naPlanilha.map(function (cabecalho) {
    var deDentro = nomeDeDentro_(nomeDaAba, cabecalho);
    var outraColuna = normalizarParaComparar_(deDentro) !== normalizarParaComparar_(cabecalho)
      && jaNaPlanilha[normalizarParaComparar_(deDentro)];
    return outraColuna ? cabecalho : deDentro;
  });

  var mapa = {};
  var repetidos = [];
  for (var i = 0; i < cabecalhos.length; i++) {
    if (!cabecalhos[i]) continue;
    var chave = normalizarParaComparar_(cabecalhos[i]);
    if (!chave) continue;
    if (mapa[chave] !== undefined) {
      repetidos.push(cabecalhos[i]);
      continue;
    }
    mapa[chave] = i;
  }
  if (repetidos.length) {
    throw new Error('A aba "' + nomeDaAba + '" tem cabeçalho repetido: ' +
      repetidos.join(', ') + '. Dois cabeçalhos iguais tornam a coluna ' +
      'ambígua — renomeie um deles antes de continuar.');
  }
  // O nome da planilha também acha a coluna (Etapa 103): "Status_caso" = "status".
  nomesNovosDaAba_(nomeDaAba).forEach(function (par) {
    var deDentro = mapa[normalizarParaComparar_(par[0])];
    var novo = normalizarParaComparar_(par[1]);
    if (deDentro !== undefined && mapa[novo] === undefined) mapa[novo] = deDentro;
  });

  var tiposDoContrato = {};
  if (RECC_ESQUEMA[nomeDaAba]) {
    var esquema = esquemaDaAba_(nomeDaAba);
    for (var j = 0; j < esquema.colunas.length; j++) {
      tiposDoContrato[normalizarParaComparar_(esquema.colunas[j].cabecalho)] = esquema.colunas[j].tipo;
    }
  }

  // Ordem da decisão: o contrato manda; depois o que o administrador declarou
  // em CAMPOS; e só então texto, que é o padrão seguro.
  var declarados = tiposDeclaradosPeloAdministrador_()[nomeDaAba] || {};
  var tipos = cabecalhos.map(function (cab) {
    var chave = normalizarParaComparar_(cab);
    return tiposDoContrato[chave] || declarados[chave] || RECC_TIPO_DE_DADO.TEXTO;
  });

  var estrutura = {
    nomeDaAba: nomeDaAba,
    aba: aba,
    cabecalhos: cabecalhos,
    mapa: mapa,
    tipos: tipos,
    // O que está ESCRITO na linha 1 (Etapa 103): cabecalhos é o nome de dentro.
    naPlanilha: naPlanilha
  };
  estruturasJaLidas[nomeDaAba] = estrutura;
  return estrutura;
}

/** O índice (base 0) de uma coluna, ou -1 quando ela não existe. */
function posicaoDaColuna_(estrutura, cabecalho) {
  var i = estrutura.mapa[normalizarParaComparar_(cabecalho)];
  return i === undefined ? -1 : i;
}

/**
 * O nome de uma coluna COMO ESTÁ ESCRITO na planilha.
 *
 * As configurações (CANAIS, SINALIZADORES, CAMPOS, CATALOGO) guardam nomes de
 * coluna, e a planilha pode ter a mesma coluna com outra grafia — "status" ×
 * "Status", "descrição" × "Descrição". Achar a coluna sempre ignorou maiúscula,
 * acento e espaço; mas o registro lido tem as chaves EXATAMENTE como no
 * cabeçalho, e ler `registro['status']` numa aba que diz "Status" devolve nada,
 * calado. Foi assim que a Descrição abria vazia (achado 88).
 *
 * Coluna que não existe, aba que não existe ou aba que não se deixa ler
 * devolvem o nome como veio: quem chama segue como seguia antes.
 */
function grafiaDaColuna_(nomeDaAba, cabecalho) {
  var nome = String(cabecalho === null || cabecalho === undefined ? '' : cabecalho).trim();
  if (!nome || !nomeDaAba) return nome;
  var estrutura;
  try {
    estrutura = estruturaDaAba_(nomeDaAba);
  } catch (erro) {
    return nome;
  }
  var posicao = posicaoDaColuna_(estrutura, nome);
  return posicao < 0 ? nome : estrutura.cabecalhos[posicao];
}

/** Um objeto de valores com as chaves trocadas pela grafia da planilha. */
function comAsChavesDaAba_(nomeDaAba, valores) {
  var saida = {};
  Object.keys(valores).forEach(function (chave) {
    saida[grafiaDaColuna_(nomeDaAba, chave)] = valores[chave];
  });
  return saida;
}

function exigirPosicaoDaColuna_(estrutura, cabecalho) {
  var i = posicaoDaColuna_(estrutura, cabecalho);
  if (i < 0) {
    throw new Error('A coluna "' + cabecalho + '" não existe na aba "' +
      estrutura.nomeDaAba + '". Colunas encontradas: ' + estrutura.cabecalhos.join(' | '));
  }
  return i;
}

// ============================================================================
// CONVERSÃO — o valor que chega vira o tipo que a célula espera
// ============================================================================

/**
 * Identificador: só dígitos, sempre texto.
 *
 * Lista de valores (o caso de "telefones de contato") preserva o ";" como
 * separador e limpa cada parte — senão dois telefones virariam um número só.
 */
function converterParaIdentificador_(valor) {
  var bruto = String(valor === null || valor === undefined ? '' : valor).trim();
  if (!bruto) return '';
  if (bruto.indexOf(';') >= 0 || bruto.indexOf('/') >= 0) {
    return bruto.split(/[;/]/)
      .map(function (parte) { return apenasDigitos_(parte); })
      .filter(function (parte) { return parte !== ''; })
      .join(';');
  }
  return apenasDigitos_(bruto);
}

/** Aceita 1234.56, "1234,56", "1.234,56" e "R$ 1.234,56". */
function converterParaNumero_(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (typeof valor === 'number') return isFinite(valor) ? valor : '';

  var texto = String(valor)
    .replace(/R\$/gi, '')
    .replace(/ /g, '')
    .replace(/\s/g, '')
    .trim();
  if (!texto) return '';

  var negativo = /^\(.*\)$/.test(texto) || texto.indexOf('-') === 0;
  texto = texto.replace(/[()\-]/g, '');

  if (texto.indexOf(',') >= 0 && texto.indexOf('.') >= 0
    && texto.lastIndexOf('.') > texto.lastIndexOf(',')) {
    // Os dois, com o PONTO por último: o padrão americano, "1,234.56" — a
    // vírgula é milhar (Etapa 105: antes virava 1,23456). Vem da planilha de
    // origem configurada em inglês.
    texto = texto.replace(/,/g, '');
  } else if (texto.indexOf(',') >= 0) {
    // Formato brasileiro: ponto é milhar, vírgula é decimal.
    texto = texto.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(texto)) {
    // 1.234.567 — só milhar, sem decimal.
    texto = texto.replace(/\./g, '');
  }

  var n = Number(texto);
  if (!isFinite(n)) return '';
  return negativo ? -n : n;
}

/**
 * O texto que a planilha leria como FÓRMULA, como texto (Etapa 105). Começar
 * com "=" (ou "+", "-", "@", que o Sheets também tenta calcular) ganha o
 * apóstrofo na frente: a planilha guarda e mostra o texto, sem o apóstrofo.
 * Um "=IMPORTXML(…)" digitado num caso não pode virar fórmula que manda dado
 * da planilha para fora. É para as abas SEM o formato de texto puro (as de
 * análise): nas bases, a coluna de texto já tem o formato "@", e lá o texto
 * fica texto sem precisar disto.
 */
function textoSemFormula_(valor) {
  return typeof valor === 'string' && /^[=+\-@]/.test(valor) ? "'" + valor : valor;
}

/**
 * A ordem alfabética de nomes, como se lê (Etapa 105): sem olhar acento nem
 * maiúscula. A ordem padrão do JavaScript põe "Ângela" e "Érica" depois de
 * "Zuleica" — o código do "Â" vem depois do "Z". Empate sem acento: a grafia
 * desempata, e a ordem é sempre a mesma.
 */
function compararNomes_(um, outro) {
  var a = String(um === null || um === undefined ? '' : um);
  var b = String(outro === null || outro === undefined ? '' : outro);
  var semAcentoA = a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  var semAcentoB = b.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (semAcentoA !== semAcentoB) return semAcentoA < semAcentoB ? -1 : 1;
  return a < b ? -1 : (a > b ? 1 : 0);
}

/** Aceita Date, "dd/MM/yyyy" (com ou sem a hora, que é ignorada) e "yyyy-MM-dd". */
function converterParaData_(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (Object.prototype.toString.call(valor) === '[object Date]') {
    return isNaN(valor.getTime()) ? '' : valor;
  }
  var texto = String(valor).trim();
  // Com a hora junto ("15/12/2026 10:30:00"), vale o dia (Etapa 105). A
  // planilha de origem que mostra a recepção com hora fazia o caso entrar SEM
  // data — e sumir dos períodos —, sem aviso.
  var br = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T]+\d{1,2}:\d{2}(?::\d{2})?)?$/);
  if (br) return diaQueExiste_(Number(br[3]), Number(br[2]), Number(br[1]));
  var iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return diaQueExiste_(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  return '';
}

/**
 * A data, se o dia existe no calendário — ou vazio.
 *
 * `new Date(2026, 1, 31)` não reclama: devolve 3 de março. Com o calendário do
 * navegador isso não chegava aqui; desde que a data é digitada com máscara,
 * "31/02/2026" pode chegar, e virar outro dia calado é o pior jeito de errar.
 */
function diaQueExiste_(ano, mes, dia) {
  var data = new Date(ano, mes - 1, dia);
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1
    || data.getDate() !== dia) return '';
  return data;
}

/**
 * Hora do dia.
 *
 * A hora é carregada numa data de apoio, porque no Sheets a hora é a parte
 * fracionária de uma data. A data usada é 01/01/1970 de propósito: a época do
 * Sheets (30/12/1899) cai antes da padronização de fuso do Brasil — São Paulo
 * usava -03:06:28 —, e uma hora ancorada ali chega deslocada em minutos.
 */
function converterParaHora_(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (Object.prototype.toString.call(valor) === '[object Date]') {
    return isNaN(valor.getTime()) ? '' : valor;
  }
  var m = String(valor).trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return '';
  var h = Number(m[1]);
  var min = Number(m[2]);
  if (h > 23 || min > 59) return '';
  return new Date(1970, 0, 1, h, min, Number(m[3] || 0));
}

function converterParaDataEHora_(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (Object.prototype.toString.call(valor) === '[object Date]') {
    return isNaN(valor.getTime()) ? '' : valor;
  }
  var texto = String(valor).trim();
  // "dd/MM/yyyy", com ou sem a hora — como se escreve aqui, e como a outra
  // planilha chega na importação (getDisplayValues). `new Date("03/10/2026")`
  // lê no padrão americano: 10 de março, e "25/10/2026" nem lê (achado 104).
  var br = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (br) {
    var dia = diaQueExiste_(Number(br[3]), Number(br[2]), Number(br[1]));
    if (!dia) return '';
    if (br[4] !== undefined) {
      var h = Number(br[4]);
      var min = Number(br[5]);
      if (h > 23 || min > 59) return '';
      dia.setHours(h, min, Number(br[6] || 0));
    }
    return dia;
  }
  // "2026-12-15" e "2026-12-15 10:30" (Etapa 105): o dia e a hora DAQUI. O
  // `new Date("2026-12-15")` lê meia-noite de Londres — às 21 h do dia
  // anterior em São Paulo, e o carimbo caía um dia antes.
  var iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/);
  if (iso) {
    var doIso = diaQueExiste_(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (!doIso) return '';
    if (iso[4] !== undefined) {
      if (Number(iso[4]) > 23 || Number(iso[5]) > 59) return '';
      doIso.setHours(Number(iso[4]), Number(iso[5]), Number(iso[6] || 0));
    }
    return doIso;
  }
  // Com o fuso escrito ("…Z", "…-03:00"), o instante é o que o texto diz.
  var d = new Date(texto);
  return isNaN(d.getTime()) ? '' : d;
}

function converterParaSimOuNao_(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (valor === true) return 'SIM';
  if (valor === false) return 'NAO';
  var t = normalizarParaComparar_(valor);
  if (t === 'sim' || t === 's' || t === 'true' || t === '1' || t === 'verdadeiro') return 'SIM';
  if (t === 'nao' || t === 'n' || t === 'false' || t === '0' || t === 'falso') return 'NAO';
  return '';
}

function converterParaOTipoDaColuna_(valor, tipo) {
  switch (tipo) {
    case RECC_TIPO_DE_DADO.IDENTIFICADOR:
      return converterParaIdentificador_(valor);
    case RECC_TIPO_DE_DADO.NUMERO:
    case RECC_TIPO_DE_DADO.DINHEIRO:
      return converterParaNumero_(valor);
    case RECC_TIPO_DE_DADO.DATA:
      return converterParaData_(valor);
    case RECC_TIPO_DE_DADO.HORA:
      return converterParaHora_(valor);
    case RECC_TIPO_DE_DADO.DATA_HORA:
      return converterParaDataEHora_(valor);
    case RECC_TIPO_DE_DADO.SIM_OU_NAO:
      return converterParaSimOuNao_(valor);
    case RECC_TIPO_DE_DADO.TEXTO:
    case RECC_TIPO_DE_DADO.TEXTO_LONGO:
      if (valor === null || valor === undefined) return '';
      if (Object.prototype.toString.call(valor) === '[object Date]') return valor;
      return String(valor);
    default:
      // Nada de cair em texto silenciosamente. Se um tipo novo for criado no
      // Esquema e esquecido aqui, um CPF viraria texto com pontuação e um
      // valor viraria texto em vez de número — e ninguém perceberia até o
      // Power BI não somar. Erro alto é melhor que dado errado calado.
      throw new Error('Tipo de coluna desconhecido: "' + tipo + '". ' +
        'Todo tipo declarado em RECC_TIPO_DE_DADO precisa ter um caso em ' +
        'converterParaOTipoDaColuna_.');
  }
}

/** O formato de cada célula da linha, na ordem das colunas da aba. */
function formatosDaLinha_(estrutura) {
  return estrutura.tipos.map(function (t) {
    return RECC_FORMATO_DA_CELULA[t] || '@';
  });
}

// ============================================================================
// LEITURA
// ============================================================================

// ============================================================================
// AS DUAS BASES — a operacional e a de cadastros
// ============================================================================

/**
 * As abas que PODEM morar em outra planilha.
 *
 * São os CADASTROS: listas grandes, que mudam pouco, e que a operação mantém
 * fora do PGO porque outras áreas também as usam. As 7 mil SUSEPs e as 145
 * corretoras sozinhas já ocupam um pedaço considerável do teto de 10 milhões
 * de células — tirá-las daqui deixa a planilha operacional com espaço para o
 * que ela existe para guardar, que é caso.
 *
 * O que NÃO entra nesta lista, e não deve entrar: as bases de caso, a
 * auditoria, os usuários e a configuração. Essas são do PGO, e um sistema que
 * depende de outra planilha para saber quem pode entrar é um sistema que para
 * de funcionar quando alguém mexe num compartilhamento.
 */
const RECC_ABAS_QUE_PODEM_VIR_DE_FORA = [
  'CORRETORAS',
  'SUSEP_BLOQUEADAS',
  'ANALISTAS_CENTRAL',
  'ANALISTAS_COBRANCA'
];

/** Onde a planilha de cadastros está configurada. */
const RECC_CHAVE_DA_PLANILHA_DE_CADASTROS = 'CADASTROS.PLANILHA_ID';

/*
 * QUAIS cadastros moram nela (Etapa 55, pedido do PO): "vou usar a segunda base
 * para as SUSEPs bloqueadas, que somam 151 mil" — e as corretoras ficam aqui.
 * Abas separadas por vírgula. Vazio, com a planilha ligada, são as quatro: é
 * como funcionava antes da escolha existir, e quem já usa não muda nada.
 */
const RECC_CHAVE_DAS_ABAS_DE_FORA = 'CADASTROS.ABAS';

/*
 * A planilha de cadastros aberta, guardada pela execução inteira.
 *
 * `SpreadsheetApp.openById` é uma IDA ao serviço, das caras. Sem isto, uma
 * tela que lê corretoras, SUSEPs e analistas pagaria três aberturas da MESMA
 * planilha na mesma execução. Como cada `google.script.run` é uma execução
 * nova, a variável nasce vazia a cada chamada — não há risco de servir uma
 * planilha velha.
 */
var planilhaDeCadastrosAberta = null;
var jaTenteiAbrirOsCadastros = false;

/** O Id configurado, ou vazio quando os cadastros moram aqui mesmo. */
function idDaPlanilhaDeCadastros_() {
  return String(valorDaConfiguracao_(RECC_CHAVE_DA_PLANILHA_DE_CADASTROS, '') || '').trim();
}

/** As abas que vêm da planilha de cadastros — nenhuma, quando ela está desligada. */
function abasQueVemDeFora_() {
  if (!idDaPlanilhaDeCadastros_()) return [];
  var escolhidas = String(valorDaConfiguracao_(RECC_CHAVE_DAS_ABAS_DE_FORA, '') || '')
    .split(',')
    .map(function (nome) { return String(nome).trim().toUpperCase(); })
    .filter(function (nome) { return RECC_ABAS_QUE_PODEM_VIR_DE_FORA.indexOf(nome) >= 0; });
  return escolhidas.length ? escolhidas : RECC_ABAS_QUE_PODEM_VIR_DE_FORA.slice();
}

/** Esta aba vem de fora? */
function abaVemDeOutraPlanilha_(nomeDaAba) {
  if (RECC_ABAS_QUE_PODEM_VIR_DE_FORA.indexOf(nomeDaAba) < 0) return false;
  return abasQueVemDeFora_().indexOf(nomeDaAba) >= 0;
}

/**
 * A aba, venha ela desta planilha ou da de cadastros.
 *
 * É o ponto ÚNICO em que o sistema decide de qual planilha ler. Todo o resto —
 * `lerRegistros_`, a busca, o selo da SUSEP, as listas do formulário — passa
 * por aqui sem saber que existem duas bases, e é por isso que ligar a segunda
 * não exigiu mexer em trinta lugares.
 */
function abaOndeQuerQueElaMore_(nomeDaAba) {
  if (abaVemDeOutraPlanilha_(nomeDaAba)) {
    var deFora = planilhaDeCadastros_().getSheetByName(nomeDaAba);
    if (!deFora) {
      throw new Error('A planilha de cadastros abriu, mas não tem uma aba '
        + 'chamada "' + nomeDaAba + '". Crie a aba lá, ou desligue a planilha '
        + 'de cadastros em Configurações › Estrutura para o Prisma voltar a usar '
        + 'a aba daqui.');
    }
    return deFora;
  }

  var aqui = planilhaAtiva_().getSheetByName(nomeDaAba);
  if (!aqui) {
    throw new Error('A aba "' + nomeDaAba + '" não existe nesta planilha. ' +
      'Rode instalarRECC() numa planilha vazia, ou confira o nome da aba.');
  }
  return aqui;
}

/**
 * A planilha de cadastros, aberta uma vez por execução.
 *
 * Quando ela não abre, o erro DERRUBA com o motivo — e não devolve lista
 * vazia. Lista vazia aqui seria "nenhuma SUSEP está bloqueada" e "nenhuma
 * corretora existe": duas afirmações falsas que a operação acreditaria, e que
 * fariam um caso bloqueado passar como liberado. Parar e explicar é pior para
 * o dia e melhor para o dado.
 */
function planilhaDeCadastros_() {
  if (planilhaDeCadastrosAberta) return planilhaDeCadastrosAberta;

  var id = idDaPlanilhaDeCadastros_();
  if (!id) throw new Error('Nenhuma planilha de cadastros está configurada.');

  // Uma tentativa por execução. Sem isto, uma tela que lê três cadastros
  // tentaria abrir três vezes a planilha que não abre, e o tempo de espera
  // triplicaria antes de a pessoa ver o recado.
  if (jaTenteiAbrirOsCadastros) {
    throw new Error('A planilha de cadastros não abriu nesta execução.');
  }
  jaTenteiAbrirOsCadastros = true;

  try {
    planilhaDeCadastrosAberta = SpreadsheetApp.openById(id);
  } catch (erro) {
    throw new Error('Não consegui abrir a planilha de cadastros (' + id + '): '
      + (erro.message || erro) + ' As corretoras, as SUSEPs bloqueadas e as '
      + 'listas de analistas moram nela. Confira se o Id está certo e se a '
      + 'conta que abre o Prisma tem acesso a ela — é quase sempre isso. '
      + 'Em Configurações › Estrutura dá para conferir a ligação ou desligá-la.');
  }
  return planilhaDeCadastrosAberta;
}

/**
 * O que uma aba de fora precisa ter para o PGO poder ESCREVER nela.
 *
 * `Id` porque é por ele que o sistema acha a linha para alterar. As colunas de
 * controle porque é nelas que mora a exclusão lógica — sem `_Visivel`, tirar um
 * cadastro da tela só seria possível apagando a linha, e apagar linha de uma
 * planilha que é de outra área não é decisão do PGO.
 */
const RECC_COLUNAS_PARA_ESCREVER_DE_FORA = ['Id', '_Visivel'];

/**
 * Esta aba de fora aceita escrita?
 *
 * A resposta vem do que a planilha TEM, e não de uma configuração. Uma lista de
 * corretoras montada à mão por outra área provavelmente não tem `_Visivel` — e
 * ela continua servindo para LER, que é metade do que se quer dela. Exigir as
 * colunas para poder ler seria transformar um cadastro útil em nenhum.
 *
 * Devolve o motivo quando não aceita, para a tela poder explicar em vez de
 * apenas desabilitar um botão.
 */
function abaDeForaAceitaEscrita_(nomeDaAba) {
  if (!abaVemDeOutraPlanilha_(nomeDaAba)) return { aceita: true, faltando: [] };

  var estrutura = estruturaDaAba_(nomeDaAba);
  var faltando = RECC_COLUNAS_PARA_ESCREVER_DE_FORA.filter(function (cabecalho) {
    return posicaoDaColuna_(estrutura, cabecalho) < 0;
  });
  return { aceita: faltando.length === 0, faltando: faltando };
}

/**
 * De onde esta aba vem, e se dá para editar por aqui — pronto para a tela.
 *
 * Toda tela de cadastro devolve isto junto com os dados. Uma tela que mostra
 * corretoras sem dizer de qual planilha elas vieram é uma tela em que alguém
 * vai editar achando que mexeu numa coisa e ter mexido em outra.
 */
function deOndeVemAAba_(nomeDaAba) {
  if (!abaVemDeOutraPlanilha_(nomeDaAba)) {
    return { deFora: false, podeEditar: true, faltaParaEditar: [], planilha: '' };
  }

  var pode = abaDeForaAceitaEscrita_(nomeDaAba);
  var nome = '';
  try {
    nome = planilhaDeCadastros_().getName();
  } catch (erro) {
    // A tela não cai por causa do NOME da planilha. Se ela não abre, quem vai
    // dizer isso é a leitura dos dados, com o recado inteiro.
    nome = '';
  }

  return {
    deFora: true,
    podeEditar: pode.aceita,
    faltaParaEditar: pode.faltando,
    planilha: nome
  };
}

/**
 * Deixa escrever numa aba de fora — ou explica o que falta para isso.
 *
 * O PGO ESCREVE na planilha de cadastros, e isso é decisão da operação: é ela
 * que pediu para manusear tudo por aqui em vez de abrir duas planilhas. Quando
 * a aba de lá não tem o mínimo para ser escrita, o recado diz QUAIS COLUNAS
 * acrescentar — um "não permitido" seco mandaria a pessoa procurar uma
 * permissão que não é o problema.
 */
function exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba) {
  if (!abaVemDeOutraPlanilha_(nomeDaAba)) return;

  var pode = abaDeForaAceitaEscrita_(nomeDaAba);
  if (pode.aceita) return;

  throw new Error('A aba "' + nomeDaAba + '" vem da planilha de cadastros e '
    + 'ainda não pode ser editada daqui: faltam as colunas '
    + pode.faltando.join(', ') + '. Acrescente-as na primeira linha da aba, lá '
    + 'na planilha de cadastros, e o Prisma passa a gravar nela. Enquanto isso, '
    + 'ele continua LENDO a aba normalmente — e para mudar um cadastro, edite '
    + 'a planilha de cadastros direto.');
}

/**
 * Abre uma planilha DE FORA, pelo Id.
 *
 * Mora aqui pela mesma razão que todo o resto: `SpreadsheetApp` é chamado num
 * lugar só. Antes disto, dois pontos da Busca abriam a planilha legada por
 * conta própria, cada um com o seu texto de erro — e o texto de erro é
 * justamente o que importa aqui, porque a causa é quase sempre a mesma e
 * quase nunca óbvia: a conta que roda o sistema não tem acesso à planilha.
 *
 * Nenhum contrato é aplicado ao que vem de fora. Ela é lida como está.
 */
/*
 * O LINK INTEIRO (Etapa 100, pedido do PO): "a aba de importação pode ler o
 * link todo da planilha? Será mais fácil que só o Id". Do link
 * https://docs.google.com/spreadsheets/d/<Id>/edit#gid=<aba> sai o Id; sem
 * "/d/", o texto é o próprio Id, como antes.
 */
function idDaPlanilhaDoLink_(texto) {
  var limpo = String(texto || '').trim();
  var achado = /\/d\/([A-Za-z0-9_-]+)/.exec(limpo);
  return achado ? achado[1] : limpo;
}

/**
 * O número da aba que o link aponta (o "gid"), ou null. O link do Sheets traz
 * dois ("edit?gid=0#gid=123") quando a pessoa trocou de aba sem recarregar: o
 * do "#" é a aba aberta na hora de copiar, e vale ele.
 */
function abaDoLink_(texto) {
  var limpo = String(texto || '');
  var achado = /#(?:.*&)?gid=(\d+)/.exec(limpo) || /[?&]gid=(\d+)/.exec(limpo);
  return achado ? Number(achado[1]) : null;
}

function abrirPlanilhaDeFora_(idDaPlanilha) {
  var id = idDaPlanilhaDoLink_(idDaPlanilha);
  if (!id) throw new Error('Informe o link ou o Id da planilha.');
  try {
    return SpreadsheetApp.openById(id);
  } catch (erro) {
    throw new Error('Não consegui abrir a planilha: ' + (erro.message || erro)
      + ' Confira o link (ou o Id, o pedaço do endereço entre /d/ e /edit) e se '
      + 'esta conta tem acesso a ela.');
  }
}

/**
 * A última linha com CONTEÚDO na aba.
 *
 * getLastRow() olha conteúdo, não formatação — então a área de reserva que o
 * instalador pré-formata não infla esta conta.
 *
 * E é conteúdo de QUALQUER coluna, deliberadamente: usar a coluna de Id aqui
 * seria mais preciso e daria dois bugs. Uma linha digitada à mão nasce sem Id,
 * então ficaria invisível para o `normalizarBase()` — que existe justamente
 * para carimbá-la —, e a próxima inserção do sistema gravaria POR CIMA dela.
 */
function ultimaLinhaComConteudo_(estrutura) {
  // A ÚLTIMA LINHA LEMBRADA (Etapa 97). Na planilha do PO, cada ida à BASE_RET
  // custa ~1 s (Medir a velocidade, 27/11/2026), e uma carga do Trabalho
  // perguntava a última linha DEZ vezes. Dentro de uma carga que só lê, e só
  // para a aba que ela registrou, a resposta vale até o fim da carga — e
  // qualquer gravação na aba a esquece (esquecerMemoriaDaCarga_).
  var memoria = RECC_MEMORIA_DA_CARGA;
  var nome = estrutura.nomeDaAba;
  var lembrar = memoria && nome && memoria.abasLembradas[nome];
  if (lembrar && memoria.ultimas[nome] !== undefined) return memoria.ultimas[nome];
  var ultima = Math.max(estrutura.aba.getLastRow(), 1);
  if (lembrar) memoria.ultimas[nome] = ultima;
  return ultima;
}

/** Quantas linhas de dado a aba tem (sem contar o cabeçalho). */
function quantidadeDeRegistros_(estrutura) {
  return Math.max(ultimaLinhaComConteudo_(estrutura) - 1, 0);
}

/** Buraco no meio da aba não é registro. */
function linhaEstaVazia_(valores) {
  for (var i = 0; i < valores.length; i++) {
    var v = valores[i];
    if (v !== '' && v !== null && v !== undefined) return false;
  }
  return true;
}

/**
 * Uma linha da planilha vira objeto, com as chaves iguais aos cabeçalhos.
 *
 * Além dos cabeçalhos, todo registro carrega `__id` e `__linha`.
 *
 * O `__id` existe porque a coluna de identificador NÃO tem o mesmo nome em
 * toda aba: é `ID` na Mesa Diamante, `id` na RET e `Id` nas abas de
 * sistema. Quem consome o registro não deveria precisar saber a grafia de
 * cada aba para achar o identificador — e quando precisava, lia `undefined`
 * em silêncio e seguia adiante com ele.
 */
function montarRegistro_(estrutura, valores, numeroDaLinha) {
  var reg = {};
  for (var i = 0; i < estrutura.cabecalhos.length; i++) {
    if (!estrutura.cabecalhos[i]) continue;
    reg[estrutura.cabecalhos[i]] = valores[i];
  }
  var iId = posicaoDaColuna_(estrutura, 'Id');
  reg.__id = iId >= 0 ? converterParaIdentificador_(valores[iId]) : '';
  reg.__linha = numeroDaLinha;
  return reg;
}

/**
 * Lê registros de uma aba.
 *
 *   opcoes.ultimas         lê só as N últimas linhas. A a base só acrescenta no fim, nunca reordena,
 *                          então o recente é sempre o fim — é o que permite
 *                          a fila de trabalho não ler 200 mil linhas para
 *                          mostrar 40.
 *   opcoes.incluirOcultos  traz também as linhas com _Visivel = NAO.
 */
function lerRegistros_(nomeDaAba, opcoes) {
  return lendoAPlanilha_(lerRegistrosSemRelogio_, arguments);
}

function lerRegistrosSemRelogio_(nomeDaAba, opcoes) {
  opcoes = opcoes || {};

  var chave = chaveDoMemo_(nomeDaAba, opcoes);
  var cacheavel = vaiParaOCache_(nomeDaAba, opcoes);
  var guardar = valeGuardarNaMemoria_(nomeDaAba) || cacheavel;
  if (guardar && registrosJaLidos[chave]) {
    return copiarRegistros_(registrosJaLidos[chave]);
  }
  if (cacheavel) {
    var doCache = lerDoCacheDaConfiguracao_(nomeDaAba, opcoes);
    if (doCache) {
      registrosJaLidos[chave] = doCache;
      return copiarRegistros_(doCache);
    }
  }

  var estrutura = estruturaDaAba_(nomeDaAba);
  var totalDados = quantidadeDeRegistros_(estrutura);
  if (totalDados <= 0) {
    if (cacheavel) guardarNoCacheDaConfiguracao_(nomeDaAba, opcoes, []);
    return [];
  }

  var primeira = 2;
  var quantas = totalDados;
  if (opcoes.ultimas > 0 && opcoes.ultimas < totalDados) {
    primeira = 2 + (totalDados - opcoes.ultimas);
    quantas = opcoes.ultimas;
  }

  var valores = estrutura.aba
    .getRange(primeira, 1, quantas, estrutura.cabecalhos.length)
    .getValues();

  var iVisivel = posicaoDaColuna_(estrutura, '_Visivel');
  var saida = [];
  for (var i = 0; i < valores.length; i++) {
    if (linhaEstaVazia_(valores[i])) continue;
    if (!opcoes.incluirOcultos && iVisivel >= 0) {
      if (normalizarParaComparar_(valores[i][iVisivel]) === 'nao') continue;
    }
    saida.push(montarRegistro_(estrutura, valores[i], primeira + i));
  }

  if (guardar) registrosJaLidos[chave] = saida;
  if (cacheavel) guardarNoCacheDaConfiguracao_(nomeDaAba, opcoes, saida);
  return guardar ? copiarRegistros_(saida) : saida;
}

/**
 * Lê UMA coluna inteira. É a primeira metade de toda busca: numa base de
 * 200 mil linhas por 39 colunas, ler tudo são 7,8 milhões de células; ler
 * uma coluna são 200 mil.
 */
/*
 * A MEMÓRIA DA CARGA (Etapa 88, B3).
 *
 * Abrir o Trabalho com o aviso de prazo lia DUAS vezes a coluna do status e
 * as mesmas linhas abertas: uma para a fila, outra para o aviso. Enquanto uma
 * carga que só LÊ está em curso (o resumoDoCanal), a coluna e as linhas já
 * trazidas nesta execução são servidas de novo daqui, sem outra ida. Regras:
 *   · só existe dentro de `comMemoriaDaCarga_` — fora dela, tudo como antes;
 *   · qualquer gravação na aba a esquece (esquecerEstruturaLida_, que todo
 *     caminho de gravação já chama);
 *   · some no fim da carga, até com erro (finally).
 * Devolve sempre CÓPIAS: quem recebe pode mexer sem estragar a memória.
 */
var RECC_MEMORIA_DA_CARGA = null;

/** Uma memória vazia: colunas, linhas, últimas linhas e as abas que as lembram (Etapa 97). */
function memoriaDaCargaVazia_() {
  return { colunas: {}, linhas: {}, ultimas: {}, abasLembradas: {} };
}

function comMemoriaDaCarga_(fazer, argumentos) {
  if (RECC_MEMORIA_DA_CARGA) return fazer.apply(null, argumentos);
  RECC_MEMORIA_DA_CARGA = memoriaDaCargaVazia_();
  try {
    return fazer.apply(null, argumentos);
  } finally {
    RECC_MEMORIA_DA_CARGA = null;
  }
}

function esquecerMemoriaDaCarga_(nomeDaAba) {
  if (!RECC_MEMORIA_DA_CARGA) return;
  if (!nomeDaAba) {
    var lembradas = RECC_MEMORIA_DA_CARGA.abasLembradas;
    RECC_MEMORIA_DA_CARGA = memoriaDaCargaVazia_();
    RECC_MEMORIA_DA_CARGA.abasLembradas = lembradas;
    return;
  }
  delete RECC_MEMORIA_DA_CARGA.linhas[nomeDaAba];
  delete RECC_MEMORIA_DA_CARGA.ultimas[nomeDaAba];
  Object.keys(RECC_MEMORIA_DA_CARGA.colunas).forEach(function (chave) {
    if (chave.indexOf(nomeDaAba + '|') === 0) delete RECC_MEMORIA_DA_CARGA.colunas[chave];
  });
}

/** A carga diz qual aba é a dela: só essa lembra a última linha (Etapa 97). */
function lembrarAUltimaLinhaDe_(nomeDaAba) {
  if (RECC_MEMORIA_DA_CARGA && nomeDaAba) RECC_MEMORIA_DA_CARGA.abasLembradas[nomeDaAba] = true;
}

/*
 * AS COLUNAS LIDAS JUNTAS (Etapa 97). A carga do Trabalho lia cada coluna de
 * que precisa numa ida própria — oito idas à BASE_RET, ~1 s cada na planilha do
 * PO. Aqui, dentro da memória da carga, as colunas pedidas que estão perto umas
 * das outras vêm num bloco só, numa ida, e cada uma fica na memória como se
 * tivesse sido lida sozinha (a mesma chave do lerColunaInteira_).
 *
 * "Perto" é pela medida da planilha do PO: ler a BASE_RET inteira (240 mil
 * células) levou 2,2 s e uma ida pequena 1,1 s — uma ida vale dezenas de
 * milhares de células. Juntar duas colunas vale enquanto as colunas do meio
 * custam menos que RECC_CELULAS_POR_IDA_NA_LEITURA_JUNTA (40 mil, do lado
 * seguro). Fora da memória da carga, não faz nada.
 */
var RECC_CELULAS_POR_IDA_NA_LEITURA_JUNTA = 40000;

function lerColunasJuntas_(nomeDaAba, cabecalhos) {
  if (!RECC_MEMORIA_DA_CARGA) return;
  var estrutura = estruturaDaAba_(nomeDaAba);
  var total = quantidadeDeRegistros_(estrutura);
  if (total <= 0) return;
  var vistas = {};
  var posicoes = [];
  (cabecalhos || []).forEach(function (nome) {
    if (!nome) return;
    var i = posicaoDaColuna_(estrutura, nome);
    if (i < 0 || vistas[i]) return;
    vistas[i] = true;
    if (RECC_MEMORIA_DA_CARGA.colunas[nomeDaAba + '|' + i + '|' + total]) return;   // já veio
    posicoes.push(i);
  });
  if (posicoes.length < 2) return;
  posicoes.sort(function (a, b) { return a - b; });
  var buraco = Math.floor(RECC_CELULAS_POR_IDA_NA_LEITURA_JUNTA / total);
  var blocos = [];
  posicoes.forEach(function (i) {
    var ultimo = blocos.length ? blocos[blocos.length - 1] : null;
    if (ultimo && i - ultimo.fim - 1 <= buraco) { ultimo.fim = i; ultimo.colunas.push(i); }
    else blocos.push({ inicio: i, fim: i, colunas: [i] });
  });
  blocos.forEach(function (bloco) {
    if (bloco.colunas.length < 2) return;   // sozinha, vai pelo caminho de sempre
    var valores = lendoAPlanilha_(function () {
      return estrutura.aba.getRange(2, bloco.inicio + 1, total, bloco.fim - bloco.inicio + 1).getValues();
    }, []);
    bloco.colunas.forEach(function (i) {
      RECC_MEMORIA_DA_CARGA.colunas[nomeDaAba + '|' + i + '|' + total] = valores.map(function (linha) {
        return linha[i - bloco.inicio];
      });
    });
  });
}

function lerColunaInteira_(nomeDaAba, cabecalho) {
  return lendoAPlanilha_(lerColunaInteiraSemRelogio_, arguments);
}

function lerColunaInteiraSemRelogio_(nomeDaAba, cabecalho) {
  var estrutura = estruturaDaAba_(nomeDaAba);
  var i = exigirPosicaoDaColuna_(estrutura, cabecalho);
  var totalDados = quantidadeDeRegistros_(estrutura);
  if (totalDados <= 0) return [];
  var chave = nomeDaAba + '|' + i + '|' + totalDados;
  if (RECC_MEMORIA_DA_CARGA && RECC_MEMORIA_DA_CARGA.colunas[chave]) {
    return RECC_MEMORIA_DA_CARGA.colunas[chave].slice();
  }
  var valores = estrutura.aba.getRange(2, i + 1, totalDados, 1).getValues().map(function (l) {
    return l[0];
  });
  if (RECC_MEMORIA_DA_CARGA) RECC_MEMORIA_DA_CARGA.colunas[chave] = valores.slice();
  return valores;
}

/** Lê só as linhas indicadas (números de linha da planilha). */
/**
 * Até quantas linhas sem interesse vale a pena ler para não pagar outra ida.
 *
 * A conta é direta: uma ida ao serviço de planilha custa uns 25 ms, e ler uma
 * linha a mais custa a transferência de umas 39 células — menos de um décimo
 * de milissegundo. Ler cinquenta linhas à toa sai muito mais barato do que
 * atravessar a fronteira de novo.
 */
var RECC_BURACO_QUE_VALE_PULAR = 50;

/**
 * Junta os números de linha em BLOCOS contínuos, tolerando buracos pequenos.
 *
 * [12, 13, 14, 900, 901] com tolerância 50 vira dois blocos: 12–14 e 900–901.
 * [12, 30, 40] vira um só: 12–40, porque ler as 27 linhas do meio é mais
 * barato que duas idas a mais.
 */
function blocosDeLinhas_(numerosDeLinha, buracoQueValePular) {
  // Etapa 88 (B3): quem sabe a largura da aba passa o seu buraco (ver
  // buracoDaRegua_); sem ele, vale o de sempre.
  var buraco = buracoQueValePular === undefined ? RECC_BURACO_QUE_VALE_PULAR : buracoQueValePular;
  var ordenados = numerosDeLinha.slice().sort(function (um, outro) {
    return um - outro;
  });
  var blocos = [];
  for (var i = 0; i < ordenados.length; i++) {
    var ultimo = blocos.length ? blocos[blocos.length - 1] : null;
    if (ultimo && ordenados[i] - ultimo.fim <= buraco) {
      ultimo.fim = ordenados[i];
    } else {
      blocos.push({ inicio: ordenados[i], fim: ordenados[i] });
    }
  }
  return blocos;
}

/**
 * Lê linhas escolhidas, agrupadas em blocos.
 *
 * É a segunda metade da busca: a primeira leu só as colunas de procura e
 * anotou em QUAIS linhas o termo apareceu; esta lê essas linhas inteiras.
 *
 * Uma ida por linha era o que fazia antes, e com o limite de 100 resultados
 * isso eram cem idas ao serviço — dois segundos e meio de pedágio numa tela
 * que a operação usa o dia inteiro. Agrupando, uma busca de cem resultados
 * que caem perto costuma sair numa ida só.
 *
 * A ordem de saída é a ordem PEDIDA, e não a da planilha: quem chamou já
 * ordenou por relevância, e reordenar aqui desfaria isso em silêncio.
 */
function lerLinhasEspecificas_(nomeDaAba, numerosDeLinha) {
  return lendoAPlanilha_(lerLinhasEspecificasSemRelogio_, arguments);
}

function lerLinhasEspecificasSemRelogio_(nomeDaAba, numerosDeLinha, buracoQueValePular) {
  if (!numerosDeLinha || !numerosDeLinha.length) return [];

  var estrutura = estruturaDaAba_(nomeDaAba);
  var largura = estrutura.cabecalhos.length;
  var porLinha = {};

  // As linhas já trazidas nesta carga não vão de novo (a memória da carga).
  var memoria = RECC_MEMORIA_DA_CARGA ? (RECC_MEMORIA_DA_CARGA.linhas[nomeDaAba]
    || (RECC_MEMORIA_DA_CARGA.linhas[nomeDaAba] = {})) : null;
  var faltam = memoria ? numerosDeLinha.filter(function (n) {
    if (memoria[n] && memoria[n].length === largura) { porLinha[n] = memoria[n].slice(); return false; }
    return true;
  }) : numerosDeLinha;

  blocosDeLinhas_(faltam, buracoQueValePular).forEach(function (bloco) {
    var quantas = bloco.fim - bloco.inicio + 1;
    var valores = estrutura.aba
      .getRange(bloco.inicio, 1, quantas, largura).getValues();
    for (var i = 0; i < valores.length; i++) {
      porLinha[bloco.inicio + i] = valores[i];
      if (memoria) memoria[bloco.inicio + i] = valores[i].slice();
    }
  });

  var saida = [];
  for (var j = 0; j < numerosDeLinha.length; j++) {
    var n = numerosDeLinha[j];
    if (porLinha[n]) saida.push(montarRegistro_(estrutura, porLinha[n], n));
  }
  return saida;
}

// ============================================================================
// A BUSCA RÁPIDA — o localizador do próprio Sheets (Etapa 63)
// ============================================================================
/*
 * Achar uma SUSEP entre 151 mil, ou o Id de um caso entre 30 mil, era trazer a
 * coluna inteira para cá e comparar uma a uma. O localizador do Sheets
 * (TextFinder) procura do lado do Google e devolve só as células que bateram:
 * uma ida, e nenhuma coluna trazida.
 *
 * A COMPARAÇÃO TEM DE SER A MESMA DE ANTES. O PGO compara a SUSEP sem acento,
 * sem caixa e sem nada que não seja letra ou número ("RET-00J" é "ret00j"), e
 * o identificador só pelos dígitos. O localizador não sabe disso — então a
 * procura vira uma expressão regular que aceita o que o PGO aceitaria: cada
 * letra em qualquer caixa e acento, e qualquer separador entre uma e outra. O
 * que ele devolve é CANDIDATO: quem chamou ainda confere com a regra de sempre.
 *
 * DUAS PROTEÇÕES, a pedido do PO, porque o localizador só se testa aqui num
 * simulador: `OPERACAO.BUSCA_RAPIDA` = NAO na CONFIG volta à leitura da coluna,
 * sem mexer em código; e o diagnóstico confere linhas reais da planilha. E
 * achar um Id nunca depende só dele: sem candidato, a coluna é lida como antes.
 */
var RECC_LETRAS_COM_ACENTO = {
  a: 'àáâãäå', c: 'ç', e: 'èéêë', i: 'ìíîï', n: 'ñ', o: 'òóôõö', u: 'ùúûü', y: 'ýÿ'
};
// O que normalizarParaComparar_ joga fora: tudo que não é letra nem número.
var RECC_SEPARADOR_DE_TEXTO = '[^0-9A-Za-zÀ-ÖØ-öø-ÿ]*';
// O que converterParaIdentificador_ joga fora: tudo que não é dígito.
var RECC_SEPARADOR_DE_IDENTIFICADOR = '[^0-9]*';

/** A busca rápida está ligada? Só `NAO` na CONFIG a desliga. */
function buscaRapidaLigada_() {
  return normalizarParaComparar_(valorDaConfiguracao_('OPERACAO.BUSCA_RAPIDA', 'SIM')) !== 'nao';
}

/**
 * A expressão que acha, no texto que a célula mostra, o que a comparação do
 * PGO acharia. `inteira`: a célula toda (SUSEP, Id); senão, um pedaço dela
 * (a busca das bloqueadas, que procura "contém").
 */
function expressaoDaBuscaRapida_(alvo, ehIdentificador, inteira) {
  var separador = ehIdentificador ? RECC_SEPARADOR_DE_IDENTIFICADOR : RECC_SEPARADOR_DE_TEXTO;
  var letras = String(alvo).split('').map(function (letra) {
    if (/[0-9]/.test(letra)) return letra;
    var acentos = RECC_LETRAS_COM_ACENTO[letra] || '';
    return '[' + letra + letra.toUpperCase() + acentos + acentos.toUpperCase() + ']';
  });
  var miolo = letras.join(separador);
  return inteira ? '^' + separador + miolo + separador + '$' : miolo;
}

/**
 * As linhas em que o localizador acha o alvo, na ordem da planilha — ou null,
 * quando a busca rápida está desligada ou não deu: aí quem chamou lê a coluna.
 * `alvo` já vem na forma de comparar (normalizado, ou só dígitos).
 */
function linhasDaBuscaRapida_(estrutura, indiceDaColuna, alvo, ehIdentificador, inteira) {
  return procurandoNaPlanilha_(linhasDaBuscaRapidaSemRelogio_, arguments);
}

function linhasDaBuscaRapidaSemRelogio_(estrutura, indiceDaColuna, alvo, ehIdentificador, inteira) {
  if (!alvo || !/^[a-z0-9]+$/.test(alvo) || !buscaRapidaLigada_()) return null;
  var total = quantidadeDeRegistros_(estrutura);
  if (total <= 0) return [];
  try {
    return estrutura.aba.getRange(2, indiceDaColuna + 1, total, 1)
      .createTextFinder(expressaoDaBuscaRapida_(alvo, ehIdentificador, inteira))
      .useRegularExpression(true)
      .matchFormulaText(false)
      .findAll()
      .map(function (celula) { return celula.getRow(); })
      .sort(function (uma, outra) { return uma - outra; });
  } catch (erro) {
    return null;   // o localizador falhou: a leitura da coluna responde
  }
}

/** O valor de uma coluna em algumas linhas, lido em blocos: { linha: valor }. */
function valoresNasLinhas_(estrutura, indiceDaColuna, numerosDeLinha) {
  var porLinha = {};
  blocosDeLinhas_(numerosDeLinha).forEach(function (bloco) {
    var quantas = bloco.fim - bloco.inicio + 1;
    estrutura.aba.getRange(bloco.inicio, indiceDaColuna + 1, quantas, 1).getValues()
      .forEach(function (linha, k) { porLinha[bloco.inicio + k] = linha[0]; });
  });
  return porLinha;
}

/**
 * Busca por valor numa coluna e devolve as linhas inteiras.
 * Identificador é comparado só pelos dígitos, então "1-2345678901" e
 * "12345678901" acham a mesma linha.
 */
function buscarRegistros_(nomeDaAba, cabecalho, valor, limite) {
  var estrutura = estruturaDaAba_(nomeDaAba);
  var i = exigirPosicaoDaColuna_(estrutura, cabecalho);
  var tipo = estrutura.tipos[i];
  var ehIdentificador = (tipo === RECC_TIPO_DE_DADO.IDENTIFICADOR);

  var alvo = ehIdentificador
    ? converterParaIdentificador_(valor)
    : normalizarParaComparar_(valor);
  if (alvo === '') return [];

  // Etapa 63: o localizador aponta as candidatas, e a regra de sempre confere
  // na linha que já ia ser lida. Id sem candidata cai na leitura da coluna:
  // achar o caso para gravar nunca depende só do localizador.
  var candidatas = linhasDaBuscaRapida_(estrutura, i, alvo, ehIdentificador, true);
  var ehOId = i === posicaoDaColuna_(estrutura, 'Id');
  if (candidatas !== null) {
    var conferidos = lerLinhasEspecificas_(nomeDaAba, candidatas).filter(function (registro) {
      var atualNaLinha = registro[estrutura.cabecalhos[i]];
      return (ehIdentificador ? converterParaIdentificador_(atualNaLinha)
        : normalizarParaComparar_(atualNaLinha)) === alvo;
    });
    if (conferidos.length || !ehOId) return limite ? conferidos.slice(0, limite) : conferidos;
  }

  var coluna = lerColunaInteira_(nomeDaAba, cabecalho);
  var linhas = [];
  for (var k = 0; k < coluna.length; k++) {
    var atual = ehIdentificador
      ? converterParaIdentificador_(coluna[k])
      : normalizarParaComparar_(coluna[k]);
    if (atual === alvo) {
      linhas.push(k + 2);
      if (limite && linhas.length >= limite) break;
    }
  }
  return lerLinhasEspecificas_(nomeDaAba, linhas);
}

/**
 * Como buscarRegistros_, mas devolvendo só o que está VISÍVEL.
 *
 * buscarRegistros_ devolve a linha esteja ela oculta ou não — e tem de ser
 * assim, porque quem edita um registro precisa achá-lo mesmo depois de
 * excluído. Mas quem PERGUNTA sobre o estado de hoje não quer a linha
 * apagada: uma SUSEP desbloqueada continua na planilha, com _Visivel = NAO, e
 * responder "bloqueada" a partir dela seria ressuscitar o bloqueio.
 *
 * A mesma SUSEP pode ter várias linhas — bloqueada, desbloqueada, bloqueada de
 * novo. A última visível é a que vale, e é por isso que esta função não pede
 * limite: parar na primeira acharia justamente a mais antiga.
 */
function buscarRegistroVisivel_(nomeDaAba, cabecalho, valor) {
  var achados = buscarRegistros_(nomeDaAba, cabecalho, valor)
    .filter(function (registro) {
      if (!('_Visivel' in registro)) return true;   // aba sem exclusão lógica
      return normalizarParaComparar_(registro._Visivel) !== 'nao';
    });
  return achados.length ? achados[achados.length - 1] : null;
}

/** Encontra a linha de um Id. Id repetido é erro, nunca "usa a primeira". */
function linhaDoRegistro_(estrutura, id) {
  var iId = exigirPosicaoDaColuna_(estrutura, 'Id');
  var totalDados = quantidadeDeRegistros_(estrutura);
  if (totalDados <= 0) return -1;

  var alvo = converterParaIdentificador_(id);
  var achadas = [];
  // Etapa 63: o localizador aponta, e só as células apontadas são lidas para
  // conferir. Nenhuma candidata confirmada: a coluna inteira, como antes.
  var candidatas = linhasDaBuscaRapida_(estrutura, iId, alvo, true, true);
  if (candidatas && candidatas.length) {
    var valores = valoresNasLinhas_(estrutura, iId, candidatas);
    achadas = candidatas.filter(function (linha) {
      return converterParaIdentificador_(valores[linha]) === alvo;
    });
  }
  if (!achadas.length) {
    var coluna = estrutura.aba.getRange(2, iId + 1, totalDados, 1).getValues();
    for (var i = 0; i < coluna.length; i++) {
      if (converterParaIdentificador_(coluna[i][0]) === alvo) achadas.push(i + 2);
    }
  }
  if (achadas.length > 1) {
    throw new Error('O Id ' + alvo + ' aparece em ' + achadas.length +
      ' linhas da aba "' + estrutura.nomeDaAba + '" (linhas ' + achadas.join(', ') +
      '). Gravar assim sobrescreveria o registro errado. ' +
      'Na planilha, apague o Id da linha que é a cópia e rode normalizarBase() '
      + 'no editor do Apps Script: ela dá um Id novo a quem ficou sem.');
  }
  return achadas.length ? achadas[0] : -1;
}

// ============================================================================
// GRAVAÇÃO — sempre em bloco, sempre com o formato aplicado antes
// ============================================================================

/**
 * Monta a linha inteira já coagida, na ordem real das colunas da aba.
 * `dados` pode vir com as chaves escritas de qualquer jeito: a busca é
 * normalizada.
 */
function montarLinhaParaGravar_(estrutura, dados, valoresAtuais) {
  var porChave = {};
  var nomeInformado = {};
  Object.keys(dados).forEach(function (chaveInformada) {
    // As chaves internas (__id, __linha) descrevem o registro, não são dele.
    if (chaveInformada.indexOf('__') === 0) return;
    var chave = normalizarParaComparar_(chaveInformada);
    porChave[chave] = dados[chaveInformada];
    nomeInformado[chave] = chaveInformada;
  });

  var usadas = {};
  var linha = [];
  for (var i = 0; i < estrutura.cabecalhos.length; i++) {
    var chave = normalizarParaComparar_(estrutura.cabecalhos[i]);
    if (!estrutura.cabecalhos[i]) {
      linha.push(valoresAtuais ? valoresAtuais[i] : '');
    } else if (Object.prototype.hasOwnProperty.call(porChave, chave)) {
      usadas[chave] = true;
      linha.push(converterParaOTipoDaColuna_(porChave[chave], estrutura.tipos[i]));
    } else {
      linha.push(valoresAtuais ? valoresAtuais[i] : '');
    }
  }

  // Campo que não corresponde a nenhuma coluna vira ERRO, e não descarte.
  // Descartar em silêncio é perda de dado calada: um "Protocolo" digitado
  // "Protocolos" seria jogado fora e a tela ainda diria "salvo".
  var semColuna = Object.keys(porChave)
    .filter(function (chave) { return !usadas[chave]; })
    .map(function (chave) { return nomeInformado[chave]; });
  if (semColuna.length) {
    throw new Error('A aba "' + estrutura.nomeDaAba + '" não tem coluna para: ' +
      semColuna.join(', ') + '. Colunas existentes: ' +
      estrutura.cabecalhos.filter(String).join(' | '));
  }

  return linha;
}

/** Formata a faixa e só então grava. A ordem é a regra inteira. */
function formatarEGravar_(estrutura, primeiraLinha, linhas) {
  var faixa = estrutura.aba.getRange(
    primeiraLinha, 1, linhas.length, estrutura.cabecalhos.length);
  var formatoDaLinha = formatosDaLinha_(estrutura);
  var formatos = linhas.map(function () { return formatoDaLinha; });
  faixa.setNumberFormats(formatos);
  faixa.setValues(linhas);
  // De novo DEPOIS de escrever: uma leitura que corria em outra execução, entre
  // o "esquecer" do começo da gravação e esta linha, pode ter guardado o dado
  // de antes. Sem isto, o PO salvaria e veria o valor velho por 5 minutos.
  esquecerCacheDaConfiguracao_(estrutura.nomeDaAba);
}

/**
 * Insere um registro. Gera o Id se ele não vier pronto, marca a linha como
 * visível e registra que ela nasceu no sistema.
 */
function inserirRegistro_(nomeDaAba, dados, contexto) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  return inserirVariosRegistros_(nomeDaAba, [dados], contexto)[0];
}

/** Insere vários registros numa gravação só. */
function inserirVariosRegistros_(nomeDaAba, lista, contexto) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  if (!lista || !lista.length) return [];

  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 25000)) {
    throw new Error('A planilha está ocupada com outra gravação. Tente de novo.');
  }
  try {
    return inserirComATravaNaMao_(nomeDaAba, lista, contexto);
  } finally {
    trava.releaseLock();
  }
}

/**
 * O MIOLO de `inserirVariosRegistros_`, para quem JÁ segura a trava — a descarga
 * da fila da auditoria (Etapa 61). Pegar a trava de novo aqui dentro seria o
 * pior dos dois mundos: o `releaseLock` de dentro soltaria a de fora antes da
 * hora, e a gravação de fora seguiria sem proteção.
 */
function inserirComATravaNaMao_(nomeDaAba, lista, contexto) {
  if (!lista || !lista.length) return [];
  contexto = contexto || {};
  esquecerEstruturaLida_(nomeDaAba);
  var estrutura = estruturaDaAba_(nomeDaAba, true);
  var temControle = posicaoDaColuna_(estrutura, '_Visivel') >= 0;
  var iId = posicaoDaColuna_(estrutura, 'Id');

  // Quantas linhas precisam de Id novo — algumas já vêm com um. O bloco é
  // reservado numa ida só ao PropertiesService, e não uma por linha: com uma
  // por linha, gravar cinco mil casos eram dez mil idas e dois minutos de
  // pedágio dentro de uma execução que tem seis.
  var precisamDeId = 0;
  if (iId >= 0) {
    for (var p = 0; p < lista.length; p++) {
      if (!converterParaIdentificador_(lista[p][estrutura.cabecalhos[iId]])) {
        precisamDeId++;
      }
    }
  }
  var idsReservados = proximosIdentificadores_(nomeDaAba, precisamDeId);
  var proximoDoBloco = 0;

  var linhas = [];
  var gravados = [];
  for (var i = 0; i < lista.length; i++) {
    var dados = {};
    Object.keys(lista[i]).forEach(function (k) { dados[k] = lista[i][k]; });

    if (iId >= 0) {
      var idInformado = converterParaIdentificador_(dados[estrutura.cabecalhos[iId]]);
      if (!idInformado) {
        dados[estrutura.cabecalhos[iId]] = idsReservados[proximoDoBloco];
        proximoDoBloco++;
      }
    }
    if (temControle) {
      if (dados._Visivel === undefined) dados._Visivel = RECC_VISIVEL_SIM;
      if (dados._Origem === undefined) {
        dados._Origem = contexto.origem || RECC_ORIGEM_SISTEMA;
      }
    }
    linhas.push(montarLinhaParaGravar_(estrutura, dados, null));
    gravados.push(dados);
  }

  var primeira = ultimaLinhaComConteudo_(estrutura) + 1;
  if (primeira < 2) primeira = 2;
  garantirLinhasNaGrade_(estrutura.aba, primeira + linhas.length - 1);
  formatarEGravar_(estrutura, primeira, linhas);

  for (var j = 0; j < gravados.length; j++) {
    gravados[j].__linha = primeira + j;
    gravados[j].__id = iId >= 0
      ? converterParaIdentificador_(gravados[j][estrutura.cabecalhos[iId]])
      : '';
  }
  return gravados;
}

/*
 * A LINHA PROCURADA ANTES DA TRAVA E CONFERIDA DENTRO DELA (Etapa 61).
 *
 * Achar a linha de um Id é ler a coluna de Id inteira — 30 mil células numa RET
 * de um ano —, e isso era feito DENTRO da trava, que é uma só para o sistema
 * inteiro: todo mundo esperava a leitura de cada um. Agora a procura é feita
 * antes; dentro da trava, só se confere UMA célula: o Id ainda está naquela
 * linha? Uma exclusão no meio do caminho sobe as linhas de baixo, e aí a
 * procura é refeita, ali dentro — o resultado é sempre o certo, só deixa de
 * custar a trava dos outros.
 */
function linhaProcuradaAntesDaTrava_(nomeDaAba, id) {
  try {
    var estrutura = estruturaDaAba_(nomeDaAba);
    // Etapa 63: uma candidata só, do localizador, nem precisa ser conferida
    // aqui — a trava confere a célula dela (linhaConferidaNaTrava_). Nenhuma
    // ou várias: a procura completa, que diz o motivo.
    var candidatas = linhasDaBuscaRapida_(estrutura, exigirPosicaoDaColuna_(estrutura, 'Id'),
      converterParaIdentificador_(id), true, true);
    if (candidatas && candidatas.length === 1) return candidatas[0];
    return linhaDoRegistro_(estrutura, id);
  } catch (erro) {
    return -1;   // a procura de dentro da trava diz o motivo, com a planilha fresca
  }
}

function linhaConferidaNaTrava_(estrutura, id, linhaAchada) {
  if (linhaAchada > 1) {
    try {
      var iId = exigirPosicaoDaColuna_(estrutura, 'Id');
      var naLinha = estrutura.aba.getRange(linhaAchada, iId + 1, 1, 1).getValues()[0][0];
      if (converterParaIdentificador_(naLinha) === converterParaIdentificador_(id)) {
        return linhaAchada;
      }
    } catch (erro) {
      // linha que não existe mais (a grade encolheu): procura de novo, abaixo
    }
  }
  return linhaDoRegistro_(estrutura, id);
}

/**
 * Atualiza um registro pelo Id.
 * Lê a linha, mescla as alterações e regrava a linha inteira já formatada —
 * assim uma coluna nunca fica com o formato de outro tipo.
 *
 * `conferirNaTrava` (Etapa 86, B1), opcional: recebe o registro como ele está
 * AGORA, lido DENTRO da trava, e lança um erro para recusar a gravação — é
 * onde a edição e a troca de status conferem a versão do caso. Conferir antes
 * da trava deixava uma janela: outra pessoa gravava entre a conferência e a
 * gravação, e a mudança dela era apagada sem aviso. A linha já é lida aqui
 * para a mescla; conferir não custa ida nenhuma a mais. O erro sai pelo
 * `finally`, que solta a trava.
 */
function atualizarRegistro_(nomeDaAba, id, alteracoes, conferirNaTrava, linhaJaAchada) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  // `linhaJaAchada` (Etapa 89), opcional: a linha que quem chama acabou de
  // achar pelo mesmo Id — o caso lido para editar ou trocar o status. Procurar
  // de novo era uma segunda busca do localizador pelo MESMO Id, antes da
  // trava. Dentro da trava nada muda: linhaConferidaNaTrava_ confere o Id
  // NAQUELA linha e, se não bate (um caso excluído acima subiu as linhas),
  // procura de novo, com a planilha fresca.
  var linhaAchada = linhaJaAchada > 1 ? linhaJaAchada : linhaProcuradaAntesDaTrava_(nomeDaAba, id);
  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 25000)) {
    throw new Error('A planilha está ocupada com outra gravação. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_(nomeDaAba);
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    var linha = linhaConferidaNaTrava_(estrutura, id, linhaAchada);
    if (linha < 0) {
      throw new Error('Registro ' + converterParaIdentificador_(id) + ' não encontrado na aba "' +
        nomeDaAba + '".');
    }
    var atuais = estrutura.aba.getRange(linha, 1, 1, estrutura.cabecalhos.length).getValues()[0];
    if (conferirNaTrava) conferirNaTrava(montarRegistro_(estrutura, atuais, linha));
    var nova = montarLinhaParaGravar_(estrutura, alteracoes, atuais);
    formatarEGravar_(estrutura, linha, [nova]);
    return montarRegistro_(estrutura, nova, linha);
  } finally {
    trava.releaseLock();
  }
}

/**
 * Exclusão do RECC: some da tela, permanece na planilha.
 * Nenhuma linha de base operacional é apagada — nunca.
 */
function ocultarRegistro_(nomeDaAba, id, usuarioId) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  if (posicaoDaColuna_(estruturaDaAba_(nomeDaAba), '_Visivel') < 0) {
    throw new Error('A aba "' + nomeDaAba + '" não tem exclusão lógica — ela ' +
      'não possui a coluna _Visivel. Em abas de catálogo, o que desliga um ' +
      'item é a coluna Ativo.');
  }
  return atualizarRegistro_(nomeDaAba, id, comCarimboSeHouver_(nomeDaAba, {
    _Visivel: RECC_VISIVEL_NAO,
    _Excluido_em: new Date(),
    _Excluido_por: usuarioId || ''
  }));
}

/**
 * Tira do que vai ser gravado o carimbo da exclusão que a aba não tem — a
 * base de caso, desde que o carimbo saiu dela. `atualizarRegistro_` recusa
 * coluna que não existe, e ocultar não pode quebrar por falta de carimbo.
 */
function comCarimboSeHouver_(nomeDaAba, campos) {
  var estrutura = estruturaDaAba_(nomeDaAba);
  RECC_CARIMBO_DE_EXCLUSAO.forEach(function (cabecalho) {
    if (posicaoDaColuna_(estrutura, cabecalho) < 0) delete campos[cabecalho];
  });
  return campos;
}

/**
 * APAGA A LINHA DA PLANILHA. Não tem volta.
 *
 * O sistema inteiro é construído em cima de exclusão LÓGICA: `_Visivel` vira
 * NAO, a linha fica, e um administrador traz de volta. É a regra que protege
 * contra o clique errado, e ela continua valendo para corretora, produto,
 * SUSEP bloqueada e usuário.
 *
 * O CASO é a exceção, e foi decisão do PO: "o caso deve ser excluído
 * definitivamente da planilha". A razão é de operação — caso oculto continua
 * ocupando linha, e a base da RET caminha para 200 mil.
 *
 * Como não há desfazer, duas coisas compensam:
 *
 *   1. Quem chama registra na AUDITORIA o que havia na linha, antes de
 *      apagar. Sem isso, um caso excluído por engano não deixa nem rastro de
 *      que existiu — e alguém vai jurar que cadastrou.
 *   2. A tela pergunta antes, e o texto diz a verdade: não promete desfazer.
 *
 * Devolve o registro que foi apagado, para quem chamou poder registrá-lo.
 */
function apagarRegistroDeVez_(nomeDaAba, id) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  var linhaAchada = linhaProcuradaAntesDaTrava_(nomeDaAba, id);
  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 25000)) {
    throw new Error('A planilha está ocupada com outra gravação. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_(nomeDaAba);
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    var linha = linhaConferidaNaTrava_(estrutura, id, linhaAchada);
    if (linha < 0) {
      throw new Error('Registro ' + converterParaIdentificador_(id)
        + ' não encontrado na aba "' + nomeDaAba + '".');
    }

    // Lido ANTES de apagar: depois não há de onde ler.
    var valores = estrutura.aba
      .getRange(linha, 1, 1, estrutura.cabecalhos.length).getValues()[0];
    var apagado = montarRegistro_(estrutura, valores, linha);

    estrutura.aba.deleteRows(linha, 1);

    // A grade encolheu: toda posição de linha guardada em memória agora
    // aponta para a linha de baixo. Esquecer é obrigatório, não higiene.
    esquecerEstruturaLida_(nomeDaAba);
    return apagado;
  } finally {
    trava.releaseLock();
  }
}

/**
 * VÁRIOS registros de uma vez (Etapa 106), com a regra do de cima: saem da
 * planilha, sem volta.
 *
 * Em RODADAS de até RECC_PEDACOS_APAGADOS_POR_RODADA pedaços contínuos — cada
 * pedaço é uma exclusão na planilha. A trava é solta entre uma rodada e outra:
 * quem está salvando um caso não espera pelo lote inteiro. Em cada rodada, com a
 * trava na mão, as linhas são achadas de novo pelo Id, `antesDeApagar` recebe os
 * registros (é onde a auditoria grava o que havia neles; se ela falhar, nada
 * sai) e as linhas saem de baixo para cima.
 *
 * O Id que não está mais na aba é pulado: alguém o excluiu antes. O Id repetido
 * em duas linhas recusa a rodada, como na gravação — não há como saber qual das
 * duas é o registro. Devolve quantos saíram.
 */
const RECC_PEDACOS_APAGADOS_POR_RODADA = 50;

function apagarVariosDeVez_(nomeDaAba, ids, antesDeApagar) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  var apagados = 0;
  var faltam = ids.length;
  while (faltam > 0) {
    var trava = LockService.getScriptLock();
    if (!esperarATrava_(trava, 25000)) {
      throw new Error('A planilha está ocupada com outra gravação. '
        + (apagados ? apagados + ' de ' + ids.length + ' já saíram; os outros continuam lá. ' : '')
        + 'Tente de novo.');
    }
    try {
      esquecerEstruturaLida_(nomeDaAba);
      var estrutura = estruturaDaAba_(nomeDaAba, true);
      var linhas = linhasDosRegistros_(estrutura, ids);
      // As rodadas vão de baixo para cima, como a exclusão dentro delas.
      var corridas = corridasDeLinhas_(linhas).reverse().slice(0, RECC_PEDACOS_APAGADOS_POR_RODADA);
      if (!corridas.length) break;

      // Lidos ANTES de apagar: depois não há de onde ler.
      var destaRodada = linhas.filter(function (linha) {
        return linha >= corridas[corridas.length - 1].inicio;
      });
      antesDeApagar(lerLinhasEspecificas_(nomeDaAba, destaRodada));

      garantirLinhasNaGrade_(estrutura.aba, quantidadeDeRegistros_(estrutura) + 2);
      corridas.forEach(function (corrida) {
        estrutura.aba.deleteRows(corrida.inicio, corrida.fim - corrida.inicio + 1);
      });
      esquecerEstruturaLida_(nomeDaAba);
      apagados += destaRodada.length;
      faltam = linhas.length - destaRodada.length;
    } finally {
      trava.releaseLock();
    }
  }
  return apagados;
}

/** As linhas destes Ids, lidas da coluna Id agora. O Id em duas linhas é recusado. */
function linhasDosRegistros_(estrutura, ids) {
  var iId = exigirPosicaoDaColuna_(estrutura, 'Id');
  var total = quantidadeDeRegistros_(estrutura);
  if (total <= 0) return [];
  var linhaDoId = {};
  ids.forEach(function (id) { linhaDoId[converterParaIdentificador_(id)] = 0; });
  estrutura.aba.getRange(2, iId + 1, total, 1).getValues().forEach(function (valor, i) {
    var id = converterParaIdentificador_(valor[0]);
    if (!id || linhaDoId[id] === undefined) return;
    if (linhaDoId[id]) {
      throw new Error('O Id ' + id + ' aparece em mais de uma linha da aba "' + estrutura.nomeDaAba
        + '" (linhas ' + linhaDoId[id] + ' e ' + (i + 2) + '). Nada foi apagado. Na planilha, apague o Id '
        + 'da linha que é a cópia e rode normalizarBase() no editor do Apps Script: ela dá um Id '
        + 'novo a quem ficou sem.');
    }
    linhaDoId[id] = i + 2;
  });
  return Object.keys(linhaDoId).map(function (id) { return linhaDoId[id]; })
    .filter(function (linha) { return linha > 0; })
    .sort(function (uma, outra) { return uma - outra; });
}

// ============================================================================
// ESTRUTURA — crescer a aba de propósito, nunca por acidente
// ============================================================================

/** A aba precisa ter linha suficiente na grade para receber a gravação. */
function garantirLinhasNaGrade_(aba, ateLinha) {
  var faltam = ateLinha - aba.getMaxRows();
  if (faltam > 0) aba.insertRowsAfter(aba.getMaxRows(), faltam);
}

/**
 * Acrescenta uma coluna ao FIM da aba.
 *
 * Só é chamada por ação explícita do administrador — jamais durante um
 * salvamento comum. Recusa cabeçalho que já exista, mesmo escrito diferente.
 */
function adicionarColuna_(nomeDaAba, cabecalho, tipo) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  var texto = String(cabecalho || '').trim();
  if (!texto) throw new Error('Cabeçalho vazio.');
  if (!RECC_FORMATO_DA_CELULA[tipo]) throw new Error('Tipo de coluna desconhecido: ' + tipo);

  var nova;
  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 25000)) {
    throw new Error('A planilha está ocupada. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_(nomeDaAba);
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    if (posicaoDaColuna_(estrutura, texto) >= 0) {
      throw new Error('A aba "' + nomeDaAba + '" já tem uma coluna equivalente a "' +
        texto + '".');
    }

    var aba = estrutura.aba;
    nova = estrutura.cabecalhos.length + 1;
    if (aba.getMaxColumns() < nova) {
      aba.insertColumnsAfter(aba.getMaxColumns(), nova - aba.getMaxColumns());
    }
    aba.getRange(1, nova).setNumberFormat('@');
    aba.getRange(1, nova).setValue(nomeNaPlanilha_(nomeDaAba, texto)).setFontWeight('bold');   // Etapa 103
    var altura = Math.max(aba.getMaxRows() - 1, 1);
    aba.getRange(2, nova, altura, 1).setNumberFormat(RECC_FORMATO_DA_CELULA[tipo]);
    esquecerEstruturaLida_(nomeDaAba);
  } finally {
    trava.releaseLock();
  }

  // Fora da trava, de propósito: inserirVariosRegistros_ pega a dela, e trava dentro
  // de trava é como um deadlock nasce.
  registrarColunaEmCampos_(nomeDaAba, texto, tipo, nova);
  esquecerEstruturaLida_();

  return { aba: nomeDaAba, cabecalho: texto, tipo: tipo, coluna: nova };
}

/**
 * Garante que a aba tenha as colunas de controle do sistema — numa base de
 * caso, só `_Visivel` e `_Origem`.
 *
 * Elas são o que faz a exclusão lógica existir: sem `_Visivel`, "excluir um
 * caso" só poderia significar apagar a linha, e o PGO não apaga linha de caso.
 *
 * NÃO passa por `adicionarColuna_`, de propósito: aquela função registra a
 * coluna em CAMPOS, e coluna de controle não é campo de formulário — ela
 * apareceria em Cadastrar Caso pedindo para alguém digitar "_ExcluidoPor".
 *
 * Devolve os cabeçalhos que criou. Nada acontece se já estiverem todas lá, e
 * por isso ela é segura de chamar de novo.
 */
function garantirColunasDeControle_(nomeDaAba, ehBaseDeCaso) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);

  var criadas = [];
  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 25000)) {
    throw new Error('A planilha está ocupada. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_(nomeDaAba);
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    var aba = estrutura.aba;
    var proxima = estrutura.cabecalhos.length;

    colunasDeControleDe_(ehBaseDeCaso).forEach(function (coluna) {
      if (posicaoDaColuna_(estrutura, coluna.cabecalho) >= 0) return;
      proxima++;
      if (aba.getMaxColumns() < proxima) {
        aba.insertColumnsAfter(aba.getMaxColumns(), proxima - aba.getMaxColumns());
      }
      aba.getRange(1, proxima).setNumberFormat('@');
      aba.getRange(1, proxima).setValue(coluna.cabecalho).setFontWeight('bold');
      var altura = Math.max(aba.getMaxRows() - 1, 1);
      aba.getRange(2, proxima, altura, 1)
        .setNumberFormat(RECC_FORMATO_DA_CELULA[coluna.tipo] || '@');
      criadas.push(coluna.cabecalho);
      // A estrutura em memória acabou de ficar velha: a próxima conferência
      // de posição tem de ver a coluna que acabou de nascer.
      esquecerEstruturaLida_(nomeDaAba);
      estrutura = estruturaDaAba_(nomeDaAba, true);
      aba = estrutura.aba;
    });
  } finally {
    trava.releaseLock();
  }

  esquecerEstruturaLida_();
  return criadas;
}

/**
 * Apaga uma coluna da aba — e, com ela, o que estava gravado nela.
 *
 * É a ação mais destrutiva do sistema, e a única que apaga dado de TODOS os
 * casos de uma vez. Não existe desfazer: a coluna sai da grade, e os valores
 * de todas as linhas saem junto.
 *
 * Por isso ela não é chamada por nenhuma gravação comum. Só o administrador
 * chega aqui, pela tela, com senha, e depois de confirmar o cabeçalho.
 *
 * Devolve quantas linhas tinham algum valor naquela coluna — é o número que a
 * auditoria guarda, e o único vestígio de quanto dado foi embora.
 */
function removerColuna_(nomeDaAba, cabecalho) {
  exigirQuePossaEscreverNaAbaDeFora_(nomeDaAba);
  var texto = String(cabecalho || '').trim();
  if (!texto) throw new Error('Diga qual coluna deve sair.');

  var quantasTinhamValor = 0;
  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 25000)) {
    throw new Error('A planilha está ocupada com outra gravação. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_(nomeDaAba);
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    var posicao = posicaoDaColuna_(estrutura, texto);
    if (posicao < 0) {
      throw new Error('A aba "' + nomeDaAba + '" não tem coluna "' + texto + '".');
    }

    // Contado ANTES de apagar, porque depois não há de onde contar. Serve de
    // recado honesto: "saíram 1.248 valores" diz mais que "coluna removida".
    var aba = estrutura.aba;
    var altura = Math.max(aba.getMaxRows() - 1, 0);
    if (altura > 0) {
      aba.getRange(2, posicao + 1, altura, 1).getValues().forEach(function (linha) {
        if (String(linha[0] === null || linha[0] === undefined ? '' : linha[0]).trim()) {
          quantasTinhamValor++;
        }
      });
    }

    aba.deleteColumns(posicao + 1, 1);

    // A grade encolheu de lado: toda POSIÇÃO de coluna guardada em memória
    // agora aponta para a coluna seguinte. Esquecer é obrigatório, não
    // higiene — é o mesmo cuidado que apagarRegistroDeVez_ toma com as linhas.
    esquecerEstruturaLida_(nomeDaAba);
  } finally {
    trava.releaseLock();
  }

  esquecerEstruturaLida_();
  return { aba: nomeDaAba, cabecalho: texto, linhasComValor: quantasTinhamValor };
}

/**
 * Registra a coluna nova em CAMPOS — quando ela é coluna de um CANAL.
 *
 * Não é burocracia: é onde o tipo da coluna passa a morar. Sem esta linha, na
 * próxima execução a coluna voltaria a ser lida como texto — e uma coluna de
 * moeda guardaria "R$ 2.500,00" em vez de 2500.
 *
 * SÓ PARA ABA DE CANAL, e isto é o que impede lixo em CAMPOS.
 *
 * CAMPOS é o formulário de CADASTRAR CASO: cada linha é um campo de um canal.
 * Coluna de aba de controle — USUARIOS, CORRETORAS, SUSEP_BLOQUEADAS — não é
 * campo de formulário nenhum, e a linha nascia com CanalId vazio: invisível
 * para `camposAtivosDoCanal_`, inútil para todo mundo, e contada na tela de
 * Cadastrar Caso.
 *
 * Pior: apagada a coluna da planilha, a linha vira um campo apontando para
 * coluna que não existe, e o diagnóstico REPROVA a instalação. Foi assim que
 * isto apareceu — ensaiando o PO apagar à mão as colunas que saíram do
 * contrato, que é justamente o que a migração manda ele fazer quando quiser.
 */
function registrarColunaEmCampos_(nomeDaAba, cabecalho, tipo, ordem) {
  if (!planilhaAtiva_().getSheetByName('CAMPOS')) return null;
  if (!planilhaAtiva_().getSheetByName('CANAIS')) return null;

  var canal = lerRegistros_('CANAIS').filter(function (m) {
    return normalizarParaComparar_(m.Aba) === normalizarParaComparar_(nomeDaAba);
  })[0];
  if (!canal) return null;
  var canalId = canal.Id;

  return inserirRegistro_('CAMPOS', {
    CanalId: canalId,
    Aba: nomeDaAba,
    ChaveTecnica: normalizarParaComparar_(cabecalho),
    Cabecalho: cabecalho,
    Rotulo: cabecalho,
    Descricao: '',
    TipoCampo: RECC_DO_DADO_PARA_O_CAMPO[tipo] || 'texto',
    Secao: 'Geral',
    Mascara: '',
    Obrigatorio: false,
    Protegido: false,
    Ativo: true,
    Ordem: ordem,
    VisivelPara: '',
    ValorPadrao: '',
    Configuracao: ''
  });
}

// ============================================================================
// CONFERÊNCIA — o sistema valida, nunca conserta sozinho
// ============================================================================

/**
 * As colunas que os CAMPOS do formulário ocupam, por aba: { BASE_RET: { chave: true } }.
 *
 * Inclui o campo desligado — ele continua sendo coluna conhecida — e os campos
 * que moram em mais de uma coluna (produto, proposta, apólice). Aba CAMPOS que
 * ainda não existe (instalação em andamento) ou ilegível vale como "nenhum":
 * a conferência da estrutura não pode depender dela para rodar.
 */
function colunasDosCamposPorAba_() {
  var porAba = {};
  try {
    if (!planilhaAtiva_().getSheetByName('CAMPOS')) return porAba;
    lerRegistros_('CAMPOS').forEach(function (campo) {
      var nome = String(campo.Aba || '');
      if (!nome) return;
      porAba[nome] = porAba[nome] || {};
      colunasQueOCampoOcupa_(campo).forEach(function (cabecalho) {
        porAba[nome][normalizarParaComparar_(cabecalho)] = true;
      });
    });
  } catch (erro) {
    return {};
  }
  return porAba;
}

/**
 * As colunas que são SÓ do PO numa aba: nem do contrato, nem de campo do
 * formulário — as que ele escreveu direto na planilha. Devolve { chave: true },
 * pela chave normalizada do cabeçalho.
 *
 * É a mesma separação do laudo (`aMais` em `conferirEstrutura_`), e é por ela que
 * "Trabalhar no caso" decide o que se corrige ali: a coluna sua sim; o carimbo do
 * sistema, não.
 */
function colunasSuasDaAba_(nomeDaAba) {
  var conhecidas = {};
  if (RECC_ESQUEMA[nomeDaAba]) {
    esquemaDaAba_(nomeDaAba).colunas.forEach(function (coluna) {
      conhecidas[normalizarParaComparar_(coluna.cabecalho)] = true;
    });
  }
  var doFormulario = colunasDosCamposPorAba_()[nomeDaAba] || {};
  var suas = {};
  estruturaDaAba_(nomeDaAba).cabecalhos.forEach(function (cabecalho) {
    var chave = normalizarParaComparar_(cabecalho);
    if (!chave || String(cabecalho).charAt(0) === '_') return;
    if (conhecidas[chave] || doFormulario[chave]) return;
    suas[chave] = true;
  });
  return suas;
}

/**
 * Compara o que o contrato espera com o que a planilha tem.
 * Não cria, não renomeia, não apaga e não reordena nada: devolve o laudo
 * para a tela de reconciliação decidir com o administrador.
 *
 * Coluna fora do contrato vem em DUAS listas, e a diferença é o pedido do PO
 * ("por que fica aparecendo as colunas que criei, sinalizando que são
 * ignoradas?"): `doFormulario` é a que ele criou em Configurações › Cadastrar
 * Caso — o sistema a conhece, grava nela e a mostra —, e `aMais` é a que
 * ninguém declarou. Só a segunda merece ser mencionada.
 */
function conferirEstrutura_() {
  var planilha = planilhaAtiva_();
  var laudo = { ok: true, abas: [] };
  var doFormulario = colunasDosCamposPorAba_();

  nomesDasAbasDoContrato_().forEach(function (nomeDaAba) {
    var esquema = esquemaDaAba_(nomeDaAba);
    var item = {
      aba: nomeDaAba,
      existe: false,
      faltando: [],
      aMais: [],
      doFormulario: [],
      linhas: 0
    };

    var aba = planilha.getSheetByName(nomeDaAba);
    if (!aba) {
      laudo.ok = false;
      laudo.abas.push(item);
      return;
    }
    item.existe = true;
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    item.linhas = quantidadeDeRegistros_(estrutura);
    var presentes = {};
    estrutura.cabecalhos.forEach(function (c) {
      if (c) presentes[normalizarParaComparar_(c)] = c;
    });

    var esperados = {};
    esquema.colunas.forEach(function (coluna) {
      esperados[normalizarParaComparar_(coluna.cabecalho)] = coluna.cabecalho;
      if (presentes[normalizarParaComparar_(coluna.cabecalho)] === undefined) item.faltando.push(coluna.cabecalho);
    });

    var camposDaAba = doFormulario[nomeDaAba] || {};
    Object.keys(presentes).forEach(function (chave) {
      if (esperados[chave] !== undefined) return;
      if (camposDaAba[chave]) item.doFormulario.push(presentes[chave]);
      else item.aMais.push(presentes[chave]);
    });

    if (item.faltando.length) laudo.ok = false;
    laudo.abas.push(item);
  });

  // Todo laudo lido na hora renova o resumo guardado (Etapa 88, B4).
  guardarResumoDaEstrutura_(resumoDoLaudo_(laudo));
  return laudo;
}

/* ============================================================================
   O RESUMO DA ESTRUTURA, REAPROVEITADO POR 5 MINUTOS (Etapa 88, B4)
   ============================================================================
   O panorama de Configurações conferia a estrutura a cada abertura: ~96
   chamadas à planilha (uma aba do contrato depois da outra), para mostrar uma
   faixa — "A planilha saiu do contrato — ver o laudo". O resumo do laudo agora
   fica no CacheService pelos mesmos 5 minutos da configuração, com as mesmas
   regras dela:
     - o que o Prisma muda na estrutura ESQUECE o resumo na hora: criar ou
       apagar coluna, criar aba, instalar, o atualizarPGO, mexer nos campos
       do formulário ou nos canais (tudo passa por esquecerEstruturaLida_);
     - "Aplicar mudanças da planilha agora" (Configurações › Estrutura)
       também esquece — é a atualização imediata;
     - a seção Estrutura e o diagnóstico leem SEMPRE na hora, e o laudo que
       leram renova o resumo;
     - quem mexe DIRETO na planilha vê a faixa mudar em até 5 minutos.
   O cache nunca é necessário: sem ele, ou com o valor estragado, lê como antes.
   "Medir a velocidade" não passa por aqui.
   ============================================================================ */
var RECC_CHAVE_DO_RESUMO_DA_ESTRUTURA = 'pgo-estrutura-1|resumo';

/** O que o panorama usa do laudo. */
function resumoDoLaudo_(laudo) {
  return {
    emOrdem: laudo.ok,
    abasComProblema: laudo.abas.filter(function (aba) {
      return !aba.existe || aba.faltando.length;
    }),
    colunasForaDoContrato: laudo.abas.reduce(function (soma, aba) {
      return soma + aba.aMais.length;
    }, 0)
  };
}

function guardarResumoDaEstrutura_(resumo) {
  var cache = cacheDoScript_();
  if (!cache) return;
  try {
    cache.put(RECC_CHAVE_DO_RESUMO_DA_ESTRUTURA, JSON.stringify(resumo), RECC_SEGUNDOS_DO_CACHE);
  } catch (erro) {
    // Sem cache, a próxima abertura confere a estrutura como antes.
  }
}

function esquecerResumoDaEstrutura_() {
  var cache = cacheDoScript_();
  if (!cache) return;
  try { cache.remove(RECC_CHAVE_DO_RESUMO_DA_ESTRUTURA); } catch (erro) { /* expira em 5 minutos */ }
}

/** O resumo guardado, se ainda vale; senão, confere a estrutura agora (e guarda). */
function resumoDaEstruturaReaproveitado_() {
  var cache = cacheDoScript_();
  if (cache) {
    try {
      var guardado = cache.get(RECC_CHAVE_DO_RESUMO_DA_ESTRUTURA);
      if (guardado) {
        var resumo = JSON.parse(guardado);
        if (resumo && typeof resumo.emOrdem === 'boolean' && Array.isArray(resumo.abasComProblema)) return resumo;
      }
    } catch (erro) {
      // Valor estragado: confere de novo.
    }
  }
  return resumoDoLaudo_(conferirEstrutura_());
}
