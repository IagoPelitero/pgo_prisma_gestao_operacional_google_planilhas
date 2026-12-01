/**
 * ============================================================================
 * PGO — testes-198.js · em que mês o caso da RET conta (Etapa 98)
 * ============================================================================
 * Pedido do PO (01/12/2026): "o protocolo foi recebido em novembro mas foi
 * retido até o terceiro dia útil de dezembro: consideramos a retenção no mês
 * de novembro. Se o protocolo consta recebido em dezembro e finalizado durante
 * esse período, ele é um caso de dezembro." Na mensagem do Chat e na
 * Produtividade RECC (cartões e gráficos).
 *
 * Decisões dele: só a RET; os cinco desfechos; finalizado depois do 3º dia útil
 * conta no dia da finalização; dia útil sem os feriados nacionais (Carnaval e
 * Corpus Christi contam como feriado) e sem as datas extras de Configurações;
 * a mensagem no mesmo modelo, com o mês dito e a soma do mês certo; a meta, um
 * valor só; o "X/6" pelo dia em que reteve; no gráfico dos 3 meses, a retenção
 * do mês anterior entra no último dia dele.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { secao, teste, igual, verdadeiro, contem, lanca } = require('./ferramentas');
const { retDoPO } = require('./testes-sub-abas-do-trabalho');

const R = 'data de recepção do protocolo';
const WEBHOOK = 'https://chat.googleapis.com/v1/spaces/AAAAequipe/messages?key=chave&token=segredo';
const ler = (nome) => fs.readFileSync(path.join(__dirname, '..', '..', 'Front-End', nome), 'utf8');
const dia = (texto) => { const [d, m, a] = texto.split('/').map(Number); return new Date(a, m - 1, d, 10); };

/** Para o relógio do Prisma num dia (às 10h): `new Date()` e `Date.now()` passam a ser ele. */
function pararORelogio(t, texto) {
  const [d, m, a] = texto.split('/').map(Number);
  t.chamar('(function(){ if (typeof RECC_DATA_DE_VERDADE === "undefined") RECC_DATA_DE_VERDADE = Date;'
    + ' var Real = RECC_DATA_DE_VERDADE; var fixo = new Real(' + a + ',' + (m - 1) + ',' + d + ',10).getTime();'
    + ' var F = function(){ return arguments.length ? new (Function.prototype.bind.apply(Real,'
    + ' [null].concat([].slice.call(arguments))))() : new Real(fixo); };'
    + ' F.now = function(){ return fixo; }; F.UTC = Real.UTC; F.parse = Real.parse;'
    + ' F.prototype = Real.prototype; Date = F; return 1; })()');
}
function soltarORelogio(t) {
  t.chamar('(function(){ if (typeof RECC_DATA_DE_VERDADE !== "undefined") Date = RECC_DATA_DE_VERDADE; return 1; })()');
}

/** Os dez casos do exemplo do PO e as variações, em novembro e dezembro de 2025. */
function comOsCasos() {
  const t = retDoPO();
  t.chamar('inserirVariosRegistros_')('BASE_RET', [
    { [R]: dia('27/11/2025'), status: 'Retido', 'Data reteve': dia('01/12/2025'), 'valor do prêmio retido': 100, 'nome do cliente': 'Comp A' },
    { [R]: dia('01/12/2025'), status: 'Retido', 'Data reteve': dia('01/12/2025'), 'valor do prêmio retido': 200, 'nome do cliente': 'Comp B' },
    { [R]: dia('10/11/2025'), status: 'Retido', 'Data reteve': dia('15/12/2025'), 'valor do prêmio retido': 400, 'nome do cliente': 'Comp C' },
    { [R]: dia('20/11/2025'), status: 'Retido', 'Data reteve': dia('03/12/2025'), 'valor do prêmio retido': 800, 'nome do cliente': 'Comp D' },
    { [R]: dia('20/11/2025'), status: 'Retido', 'Data reteve': dia('04/12/2025'), 'valor do prêmio retido': 1600, 'nome do cliente': 'Comp E' },
    { [R]: dia('25/11/2025'), status: 'Não retido', 'Data não reteve': dia('10/12/2025'), 'nome do cliente': 'Comp F' },
    { [R]: dia('05/11/2025'), status: 'Cancelado', 'Data da última mudança de status': dia('20/12/2025'), 'nome do cliente': 'Comp G' },
    { [R]: dia('05/11/2025'), status: 'Pendente', 'nome do cliente': 'Comp H' },
    { [R]: dia('15/11/2025'), status: 'Pago', 'nome do cliente': 'Comp I' },
    { [R]: dia('28/11/2025'), status: 'Retido', 'Data reteve': dia('02/12/2025'), 'valor do prêmio retido': 3200, 'nome do cliente': 'Comp J' },
    // Recebido em setembro, finalizado em dezembro: só a leitura das colunas da
    // finalização o acha (o período anterior de dezembro é novembro).
    { [R]: dia('15/09/2025'), status: 'Não retido', 'Data não reteve': dia('05/12/2025'), 'nome do cliente': 'Comp K' }
  ]);
  t.produtividade = (periodo) => t.chamar('produtividadeDaEquipe')(t.ret.id, {}, periodo);
  t.mes = (m) => t.produtividade({ tipo: 'mes', mes: m });
  t.situacao = (resposta) => {
    const grafico = resposta.componentes.find((c) => c.titulo === 'Situação dos casos');
    const contas = {};
    grafico.pontos.forEach((ponto) => { if (ponto.valor) contas[ponto.chave] = ponto.valor; });
    return contas;
  };
  return t;
}

function rodarTestesDa198() {
  console.log('\nEtapa 98: em que mês o caso da RET conta (o 3º dia útil)');

  /* ----------------------------------------------------------------------- */
  secao('O calendário: o 3º dia útil, os feriados nacionais e as datas extras');

  teste('o 3º dia útil do mês seguinte pula fim de semana e feriado', () => {
    const t = retDoPO();
    const competencia = { terceiros: {}, feriados: {}, extras: null };
    const terceiro = (mes) => t.chamar('terceiroDiaUtilDoMesSeguinte_')(mes, competencia);
    igual(terceiro('2026-11'), '2026-12-03', 'dezembro de 2026: terça, quarta, quinta');
    igual(terceiro('2026-12'), '2027-01-06', 'janeiro de 2027: 01/01 é feriado numa sexta');
    igual(terceiro('2026-10'), '2026-11-05', 'novembro de 2026: Finados na segunda, 02/11');
    igual(terceiro('2026-03'), '2026-04-06', 'abril de 2026: Sexta-feira Santa em 03/04');
    igual(terceiro('2030-02'), '2030-03-07', 'março de 2030: Carnaval em 04 e 05/03 (decisão do PO: é feriado)');
    igual(terceiro('2021-05'), '2021-06-04', 'junho de 2021: Corpus Christi em 03/06 (decisão do PO: é feriado)');
  });

  teste('os feriados nacionais são calculados, com os da Páscoa', () => {
    const t = retDoPO();
    const feriados = t.chamar('feriadosNacionais_')(2027);
    igual(Object.keys(feriados).sort().join(' '), '2027-01-01 2027-02-08 2027-02-09 2027-03-26 2027-04-21'
      + ' 2027-05-01 2027-05-27 2027-09-07 2027-10-12 2027-11-02 2027-11-15 2027-11-20 2027-12-25');
    igual(feriados['2027-02-09'], 'Carnaval (terça-feira)');
    igual(feriados['2027-05-27'], 'Corpus Christi');
  });

  teste('a data extra de Configurações também não é dia útil', () => {
    const t = retDoPO();
    t.chamar('salvarFeriadosExtras')('02/12/2026');
    const competencia = { terceiros: {}, feriados: {}, extras: null };
    igual(t.chamar('terceiroDiaUtilDoMesSeguinte_')('2026-11', competencia), '2026-12-04');
  });

  teste('as datas extras: dd/mm/aaaa, uma por linha; a que não existe é recusada', () => {
    const t = retDoPO();
    const resposta = t.chamar('salvarFeriadosExtras')('2/12/2026\n25/01/2027; 02/12/2026');
    igual(resposta.feriadosExtras, '02/12/2026\n25/01/2027', 'em ordem, sem repetir, com dois dígitos');
    igual(t.chamar('valorDaConfiguracao_')('RETENCAO.FERIADOS_EXTRAS', ''), '02/12/2026; 25/01/2027');
    lanca(() => t.chamar('salvarFeriadosExtras')('31/02/2027'), 'não vale');
    lanca(() => t.chamar('salvarFeriadosExtras')('amanhã'), 'não vale');
    igual(t.chamar('salvarFeriadosExtras')('').feriadosExtras, '', 'em branco apaga');
  });

  /* ----------------------------------------------------------------------- */
  secao('A Produtividade RECC conta pela competência (só a RET)');

  teste('o exemplo do PO: 27/11 → retido 01/12 é de novembro; 01/12 → 01/12 é de dezembro', () => {
    const t = comOsCasos();
    const nov = t.situacao(t.mes('2025-11'));
    const dez = t.situacao(t.mes('2025-12'));
    // Novembro: A (27/11→01/12), D (no 3º dia útil, 03/12), J (28/11→02/12), H (aberto), I (Pago sem data).
    igual(JSON.stringify(nov), JSON.stringify({ Retido: 3, Pendente: 1, Pago: 1 }));
    // Dezembro: B (01/12→01/12), C e E (depois do 3º dia útil), F (Não retido 10/12),
    // G (Cancelado 20/12) e K (recebido em setembro, Não retido 05/12).
    igual(JSON.stringify(dez), JSON.stringify({ Retido: 3, 'Não retido': 2, Cancelado: 1 }));
    igual(t.mes('2025-11').total, 5);
    igual(t.mes('2025-12').total, 6);
    igual(t.mes('2025-09').total, 0, 'K saiu de setembro');
  });

  teste('num período que corta o mês, o caso entra no dia em que conta', () => {
    const t = comOsCasos();
    // 01/12 a 07/12: B (recebido 01/12), E (finalizado 04/12, depois do 3º dia
    // útil) e K (recebido em setembro, finalizado 05/12).
    igual(t.produtividade({ tipo: 'intervalo', de: '01/12/2025', ate: '07/12/2025' }).total, 3);
    // 25/11 a 30/11: A e J (retidos até o 3º dia útil). F, recebido 25/11, foi
    // finalizado depois (10/12): conta em dezembro.
    igual(t.produtividade({ tipo: 'intervalo', de: '25/11/2025', ate: '30/11/2025' }).total, 2);
  });

  teste('"Entradas por dia" põe o caso no dia em que ele conta, e o clique abre o mesmo caso', () => {
    const t = comOsCasos();
    const dez = t.mes('2025-12');
    const entradas = dez.componentes.find((c) => c.titulo === 'Entradas por dia, e a tendência');
    igual(entradas.pontos.map((p) => p.chave).join(' '), '2025-12-01 2025-12-04 2025-12-05 2025-12-10 2025-12-15 2025-12-20');
    const lista = t.chamar('detalharComponente')(t.ret.id, entradas.id, '2025-12-04', {}, { tipo: 'mes', mes: '2025-12' });
    igual(lista.total, 1);
    contem(JSON.stringify(lista.casos), 'Comp E');
  });

  teste('a Mesa não muda: conta pela data de entrada, como sempre', () => {
    const t = retDoPO();
    const mesa = t.chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_MESA');
    igual(t.chamar('canalComCompetencia_')(mesa).competencia, undefined, 'a Mesa não tem a regra');
    verdadeiro(!!t.chamar('canalComCompetencia_')(t.canal()).competencia, 'a RET tem');
  });

  teste('o gráfico dos 3 meses: a retenção de novembro feita em dezembro entra no dia 30/11', () => {
    const t = comOsCasos();
    pararORelogio(t, '15/12/2025');
    try {
      const acumulado = t.mes('2025-12').retidoAcumulado;
      const nov = acumulado.meses.find((m) => m.chave === '2025-11');
      const dez = acumulado.meses.find((m) => m.chave === '2025-12');
      igual(nov.total, 100 + 800 + 3200, 'novembro: A, D e J');
      igual(nov.pontos[28].valor, 0, 'até 29/11, nada');
      igual(nov.pontos[29].valor, 4100, 'tudo no dia 30');
      igual(dez.total, 200 + 400 + 1600, 'dezembro: B, C e E');
    } finally { soltarORelogio(t); }
  });

  /* ----------------------------------------------------------------------- */
  secao('A mensagem do Chat: o mesmo modelo, com o mês e a soma certos');

  const comChat = () => {
    const t = retDoPO();
    t.chamar('salvarWebhookDoChat')(t.ret.id, WEBHOOK, 'Retenção RET');
    const operacao = t.chamar('lerRegistros_')('CATALOGO').find((i) => i.Tipo === 'NIVEL_ACESSO' && i.Nome === 'Operação').Id;
    t.chamar('salvarUsuario')({ nome: 'Kathe', email: 'kathe@exemplo.com', nivelAcessoId: operacao, canalId: t.ret.id, ativo: true });
    t.chamar('esquecerCacheDaConfiguracao_()');
    t.chamar('salvarAvisoDoChat')(t.ret.id, { ligado: true, metaDoMes: '10.000,00', metaDoDia: '6' });
    t.chamar('inserirVariosRegistros_')('BASE_RET', [
      { [R]: dia('10/11/2025'), status: 'Retido', 'Data reteve': dia('20/11/2025'), 'valor do prêmio retido': 1000, 'nome do cliente': 'Velho Nov', analista: 'Kathe' },
      { [R]: dia('01/12/2025'), status: 'Retido', 'Data reteve': dia('01/12/2025'), 'valor do prêmio retido': 500, 'nome do cliente': 'Velho Dez', analista: 'Kathe' }]);
    t.novo = (recebido, nome) => {
      t.chamar('inserirVariosRegistros_')('BASE_RET', [{ [R]: dia(recebido), status: 'Pendente', 'nome do cliente': nome, analista: 'Kathe' }]);
      return t.chamar('lerRegistros_')('BASE_RET').find((l) => l['nome do cliente'] === nome).__id;
    };
    t.reter = (id, valor) => {
      t.chamar('alterarSituacaoDoCaso')(t.ret.id, id, 'Retido', { valordopremioretido: valor, statusproposta: 'Transmitido' });
      t.chamar('avisarRetencaoNoChat')(t.ret.id, id);
      const envios = t.ambiente.enviosDaRede;
      return envios[envios.length - 1].corpo.text;
    };
    return t;
  };

  teste('no 2º dia útil, o caso recebido em novembro soma em NOVEMBRO, e a mensagem diz', () => {
    const t = comChat();
    pararORelogio(t, '02/12/2025');
    try {
      const texto = t.reter(t.novo('27/11/2025', 'Cliente Sigiloso N'), '300,00');
      contem(texto, '📅 Conta em novembro (recebido 27/11, retido 02/12)');
      contem(texto, '*Novembro:* R$ 1.300,00', 'o de 20/11 e este; o de dezembro fica fora');
      contem(texto, 'Quanto falta (meta de novembro):* R$ 8.700,00');
      contem(texto, 'Kathe — 1/6', 'o "X/6" é do dia em que reteve');
      verdadeiro(texto.indexOf('Sigiloso') < 0, 'nada do cliente');
    } finally { soltarORelogio(t); }
  });

  teste('no mesmo dia, o caso recebido em dezembro soma em DEZEMBRO; o "X/6" conta os dois', () => {
    const t = comChat();
    pararORelogio(t, '02/12/2025');
    try {
      t.reter(t.novo('27/11/2025', 'Caso N'), '300,00');
      const texto = t.reter(t.novo('02/12/2025', 'Caso M'), '50,00');
      contem(texto, '📅 Conta em dezembro (recebido 02/12, retido 02/12)');
      contem(texto, '*Dezembro:* R$ 550,00', 'o de 01/12 e este; o de novembro fica fora');
      contem(texto, 'Kathe — 2/6', 'as duas retenções de hoje, de meses diferentes');
    } finally { soltarORelogio(t); }
  });

  teste('depois do 3º dia útil, o caso de novembro já soma em dezembro', () => {
    const t = comChat();
    pararORelogio(t, '04/12/2025');
    try {
      const texto = t.reter(t.novo('25/11/2025', 'Caso P'), '70,00');
      contem(texto, '📅 Conta em dezembro (recebido 25/11, retido 04/12)');
      contem(texto, '*Dezembro:* R$ 570,00');
    } finally { soltarORelogio(t); }
  });

  /* ----------------------------------------------------------------------- */
  secao('Configurações');

  teste('a RET mostra os prazos, os feriados nacionais do ano e as datas extras; a Mesa, nada', () => {
    const t = retDoPO();
    pararORelogio(t, '01/12/2026');
    try {
      const canais = t.chamar('listarCanaisConfiguraveis')();
      const ret = canais.find((c) => c.aba === 'BASE_RET').competencia;
      igual(ret.desteMes, '03/12/2026');
      igual(ret.doProximo, '06/01/2027');
      igual(ret.nacionais.length, 13);
      igual(canais.find((c) => c.aba === 'BASE_MESA').competencia, null);
    } finally { soltarORelogio(t); }
  });

  teste('a tela: o bloco com as datas extras, o botão próprio e o estilo', () => {
    const tela = ler('Configuracoes.html');
    contem(tela, '+ editorDaCompetencia(canal)');
    contem(tela, "Servidor.chamar('salvarFeriadosExtras', elemento('cfg-feriadosExtras').value)");
    contem(tela, 'Em que mês o caso conta (3º dia útil)');
    const estilos = ler('Estilos.html');
    contem(estilos, '.config-bloco-competencia textarea {');
    contem(estilos, '.competencia-nacionais summary {');
  });
}

module.exports = { rodarTestesDa198 };
