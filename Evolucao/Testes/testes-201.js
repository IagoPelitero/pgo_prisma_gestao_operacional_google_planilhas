/**
 * ============================================================================
 * PGO — testes-201.js · o mês dia a dia, a meta e a % contra os outros meses (Etapa 101)
 * ============================================================================
 * Pedido do PO (10/12/2026), com a aba "Semanal" da planilha dele como modelo:
 *   - "a tabela 01 mostra o mês e o quanto estamos fazendo por dia e a tabela 02
 *     mostra o quanto já temos, qual a média do dia atual, qual a média por dia
 *     para bater a meta, quanto falta, o valor alvo (…) e qual o resultado
 *     previsto considerando os próximos dias com a média atual";
 *   - no gráfico do retido acumulado, "mais uma coluna com a % que mostra a
 *     diferença usando como referência sempre o mês atual";
 *   - "inclua no dia a dia a % de diferença no mesmo dia, pequeno", contra o
 *     mesmo dia do mês passado — "caso o dia tenha caído com o feriado ou tenha
 *     sido final de semana, use o último dia registrado como referência";
 *   - as % com uma casa decimal ("xxx,x%").
 * Respostas dele: média atual contando hoje (1b); média para a meta = meta ÷
 * dias úteis do mês (2a); competência da 1.98 (3); só os dias úteis, feriado
 * escrito (4); sempre a equipe (5a); a % do gráfico "até o dia N" (6a);
 * referência com R$ 0,00 → "—" (1a); a % de hoje aparece e vai mudando (2a).
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { carregar, secao, teste, igual, verdadeiro, contem, comoUsuario, lerPeca } = require('./ferramentas');

const DA_RET = 'data de recepção do protocolo';

function preparar() {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  const canais = t.chamar('canaisVisiveis_()');
  t.ret = canais.find((c) => c.aba === 'BASE_RET');
  t.mesa = canais.find((c) => c.aba === 'BASE_MESA');
  t.canal = (id) => t.chamar('canalPeloId_')(id || t.ret.id);
  t.quem = () => t.chamar('usuarioAtual_()');
  t.metaDe = (meses) => t.chamar('metaDoMesDiaADia_')(t.canal(), t.quem(), meses);
  t.definirMeta = (valor) => t.chamar('atualizarRegistro_')('CANAIS', t.ret.id, { MetaDeRetencaoDoMes: valor });
  return t;
}

/** Três meses de mentira, como somarRetidosPorDia_ os devolve. */
const mes = (chave, ultimoDia, porDia) => ({ chave, ultimoDia, porDia: porDia || {} });

/** A foto do PO: dezembro até o dia 10, com novembro e outubro de referência. */
const DEZEMBRO = [
  mes('2026-10', 31, { 30: 18950.10 }),
  mes('2026-11', 30, { 3: 70110.45, 4: 0, 6: 82511.30, 9: 71905.12, 10: 40233.77 }),
  mes('2026-12', 10, { 1: 14231.65, 2: 19483.29, 3: 81400.63, 4: 27916.42, 7: 96070.76, 8: 89032.84,
    9: 64314.94 })
];

function rodarTestesDa201() {
  console.log('\nEtapa 101: o mês dia a dia, a meta e a % contra os outros meses');

  /* ----------------------------------------------------------------------- */
  secao('Os números da meta (a aba "Semanal" do PO)');

  teste('os seis números com os valores da foto, contando hoje', () => {
    const t = preparar();
    t.definirMeta(1400000);
    const m = t.metaDe(DEZEMBRO);
    igual(m.rotulo, 'Dezembro');
    igual(m.resultado, 392450.53, 'o dia 9 entra — na planilha dele, o total parava no 8');
    igual(m.diasUteisAteHoje, 8, 'do dia 1 ao 10, contando hoje (resposta 1b)');
    igual(m.diasUteisNoMes, 22, '23 dias de semana menos o Natal');
    igual(m.media, 49056.32);
    igual(m.mediaParaAMeta, 63636.36, 'a meta ÷ 22, fixa (resposta 2a)');
    igual(m.falta, 1007549.47);
    igual(m.meta, 1400000, 'a mesma meta do Chat');
    igual(m.previsto, 1079238.96, 'a média atual × 22');
  });

  teste('sem meta: os números dela saem zerados, e o resto continua', () => {
    const t = preparar();
    const m = t.metaDe(DEZEMBRO);
    igual(m.meta, 0);
    igual(m.mediaParaAMeta, 0);
    igual(m.falta, 0);
    igual(m.resultado, 392450.53);
  });

  teste('meta batida: o que falta fica negativo (a tela diz "Meta batida")', () => {
    const t = preparar();
    t.definirMeta(300000);
    igual(t.metaDe(DEZEMBRO).falta, -92450.53);
  });

  /* ----------------------------------------------------------------------- */
  secao('O calendário');

  teste('só segunda a sexta; o feriado vem escrito e não conta como dia útil', () => {
    const t = preparar();
    const dias = t.metaDe(DEZEMBRO).dias;
    igual(dias.length, 23, 'os dias de semana de dezembro de 2026');
    verdadeiro(dias.every((d) => d.coluna >= 0 && d.coluna <= 4), 'colunas de Seg (0) a Sex (4)');
    igual(dias[0].dia, 1);
    igual(dias[0].coluna, 1, '01/12/2026 é terça');
    const natal = dias.find((d) => d.dia === 25);
    igual(natal.feriado, 'Natal');
    igual(natal.valor, null);
    verdadeiro(!dias.some((d) => d.dia === 5 || d.dia === 6), 'sábado e domingo não aparecem');
  });

  teste('hoje é marcado; depois de hoje, o dia fica sem valor', () => {
    const t = preparar();
    const dias = t.metaDe(DEZEMBRO).dias;
    const hoje = dias.find((d) => d.hoje);
    igual(hoje.dia, 10);
    igual(hoje.valor, 0, 'hoje sem retido ainda: R$ 0,00');
    igual(dias.find((d) => d.dia === 11).futuro, true);
    igual(dias.find((d) => d.dia === 11).valor, null);
  });

  /* ----------------------------------------------------------------------- */
  secao('A % de cada dia contra o mês passado');

  const doDia = (m, n) => m.dias.find((d) => d.dia === n);

  teste('o mesmo dia do mês passado, com uma casa decimal', () => {
    const t = preparar();
    const m = t.metaDe(DEZEMBRO);
    igual(doDia(m, 3).referencia.data, '03/11');
    igual(doDia(m, 3).diferenca, 16.1);
    igual(doDia(m, 9).referencia.data, '09/11');
    igual(doDia(m, 9).diferenca, -10.6);
  });

  teste('fim de semana no mês passado: o último dia útil antes dele', () => {
    const t = preparar();
    const m = t.metaDe(DEZEMBRO);
    igual(doDia(m, 7).referencia.data, '06/11', '07/11 foi sábado');
    igual(doDia(m, 8).referencia.data, '06/11', '08/11 foi domingo');
    igual(doDia(m, 7).diferenca, 16.4);
  });

  teste('feriado no mês passado, e o começo do mês: volta ao mês anterior a ele', () => {
    const t = preparar();
    const m = t.metaDe(DEZEMBRO);
    igual(doDia(m, 1).referencia.data, '30/10', '01/11 domingo → 31/10 sábado → 30/10');
    igual(doDia(m, 2).referencia.data, '30/10', '02/11 é Finados');
    igual(doDia(m, 1).referencia.valor, 18950.1, 'o valor de outubro');
  });

  teste('a referência com R$ 0,00 fica sem % (resposta 1a)', () => {
    const t = preparar();
    const m = t.metaDe(DEZEMBRO);
    igual(doDia(m, 4).referencia.data, '04/11');
    igual(doDia(m, 4).diferenca, null);
  });

  teste('hoje também tem %, e ela muda com o que entra (resposta 2a)', () => {
    const t = preparar();
    igual(doDia(t.metaDe(DEZEMBRO), 10).diferenca, -100);
    const comRetido = DEZEMBRO.map((m) => Object.assign({}, m, { porDia: Object.assign({}, m.porDia) }));
    comRetido[2].porDia[10] = 50000;
    igual(doDia(t.metaDe(comRetido), 10).diferenca, 24.3);
  });

  teste('o dia 31 que o mês passado não teve: o último dia útil dele', () => {
    const t = preparar();
    const m = t.metaDe([mes('2027-01', 31), mes('2027-02', 28, { 26: 1000 }), mes('2027-03', 31, { 31: 1500 })]);
    igual(doDia(m, 31).referencia.data, '26/02', '28/02/2027 domingo, 27 sábado');
    igual(doDia(m, 31).diferenca, 50);
    igual(doDia(m, 26).feriado, 'Sexta-feira Santa');
  });

  teste('janeiro: a referência é dezembro do ano anterior, com os feriados dele', () => {
    const t = preparar();
    const m = t.metaDe([mes('2026-11', 30), mes('2026-12', 31, { 4: 200, 24: 80 }), mes('2027-01', 31, { 4: 100 })]);
    igual(doDia(m, 1).feriado, 'Confraternização Universal');
    igual(doDia(m, 4).referencia.data, '04/12');
    igual(doDia(m, 4).diferenca, -50);
    igual(doDia(m, 25).referencia.data, '24/12', '25/12 é Natal');
  });

  /* ----------------------------------------------------------------------- */
  secao('No painel da Produtividade');

  function comCasos() {
    const t = preparar();
    const hoje = new Date();
    const noDia = (dia) => new Date(hoje.getFullYear(), hoje.getMonth(), dia, 10);
    const reteve = (valor, analista) => ({ [DA_RET]: new Date(hoje.getFullYear(), hoje.getMonth() - 4, 5, 10),
      status: 'Retido', analista, 'nome do cliente': 'R' + valor, 'Data reteve': noDia(1),
      'valor do prêmio retido': valor });
    t.chamar('inserirVariosRegistros_')('BASE_RET', [reteve(1000, 'Ana Martins'), reteve(40, 'Diego Castilho')]);
    t.painel = (filtros) => t.chamar('produtividadeDaEquipe')(t.ret.id, filtros || {});
    return t;
  }

  teste('vem junto do retido acumulado, e o filtro de analista não muda a meta (resposta 5a)', () => {
    const t = comCasos();
    const analista = t.painel().filtrosDisponiveis.find((f) => f.cabecalho.toLowerCase() === 'analista');
    const filtrado = t.painel({ [analista.chave]: ['Diego Castilho'] }).retidoAcumulado;
    igual(filtrado.meses[2].total, 40, 'o gráfico segue o filtro');
    igual(filtrado.metaDoMes.resultado, 1040, 'a meta é da equipe');
    igual(t.painel().retidoAcumulado.metaDoMes.dias[0].dia, 1);
  });

  teste('quem só vê a própria produtividade não recebe o quadro da equipe', () => {
    const t = comCasos();
    const operacao = t.chamar('lerRegistros_')('CATALOGO')
      .find((i) => i.Tipo === 'NIVEL_ACESSO' && i.Nome === 'Operação');
    const permissoes = JSON.parse(operacao.Configuracao);
    permissoes.escopoNaProdutividade = 'PROPRIOS';
    t.chamar('atualizarRegistro_')('CATALOGO', operacao.Id, { Configuracao: JSON.stringify(permissoes) });
    t.chamar('salvarUsuario')({ nome: 'Diego Castilho', email: 'diego@exemplo.com',
      nivelAcessoId: operacao.Id, canalId: '', ativo: true });
    t.chamar('esquecerCacheDaConfiguracao_()');
    comoUsuario(t.ambiente, 'diego@exemplo.com', () => {
      const r = t.painel().retidoAcumulado;
      igual(r.meses[2].total, 40, 'o gráfico dele continua');
      igual(r.metaDoMes, null);
    });
  });

  teste('fora da RET não há o quadro', () => {
    const t = preparar();
    igual(t.chamar('metaDoMesDiaADia_')(t.canal(t.mesa.id), t.quem(), DEZEMBRO), null);
  });

  teste('a base é lida uma vez: o quadro usa os casos já lidos para o gráfico', () => {
    const codigo = fs.readFileSync(path.join(__dirname, '..', '..', 'Back-End', 'Indicadores.gs'), 'utf8');
    const corpo = codigo.slice(codigo.indexOf('function retidoAcumuladoNosTresMeses_'),
      codigo.indexOf('function retidosDosTresMeses_'));
    igual((corpo.match(/retidosDosTresMeses_\(/g) || []).length, 1, 'uma leitura, duas somas');
  });

  /* ----------------------------------------------------------------------- */
  secao('A tela');

  /** As funções da Produtividade, rodando fora do navegador. */
  function funcoes(nomes, estado) {
    const tela = lerPeca('Produtividade');
    const corpoDe = (nome) => {
      const ini = tela.indexOf('function ' + nome + '(');
      let i = tela.indexOf('{', ini);
      let n = 0;
      for (; i < tela.length; i++) {
        if (tela[i] === '{') n++;
        if (tela[i] === '}' && --n === 0) break;
      }
      return tela.slice(ini, i + 1);
    };
    const estadoComum = Object.assign({ escapar: (x) => String(x) }, estado || {});
    const vars = Object.keys(estadoComum);
    // eslint-disable-next-line no-new-func
    return new Function(...vars, nomes.map(corpoDe).join('\n') + '\nreturn {' + nomes.join(',') + '};')(
      ...vars.map((v) => estadoComum[v]));
  }

  teste('a % com uma casa decimal, acima em verde, abaixo em vermelho, sem base um traço', () => {
    const { diferencaEscrita } = funcoes(['diferencaEscrita']);
    igual(diferencaEscrita(392450.53, 191437.82, true), '<span class="acima">▲ acima 105,0%</span>');
    igual(diferencaEscrita(88, 100.5, true), '<span class="abaixo">▼ abaixo 12,4%</span>');
    igual(diferencaEscrita(5, 0, true), '—');
    igual(diferencaEscrita(0, 0, false, 16.4), '<span class="acima">▲ 16,4%</span>');
    igual(diferencaEscrita(0, 0, false, null), '—');
  });

  teste('a tabela do gráfico ganha a coluna "dezembro x este mês", até o dia de hoje', () => {
    const pontos = (valores) => valores.map((valor, i) => ({ dia: i + 1, valor }));
    const painel = { retidoAcumulado: { titulo: 'T', colunaDoValor: 'v', colunaDaData: 'd', meses: [
      { rotulo: 'outubro de 2026', pontos: pontos([100, 200, 300]), total: 900, casos: 3 },
      { rotulo: 'novembro de 2026', pontos: pontos([0, 0, 0]), total: 50, casos: 1 },
      { rotulo: 'dezembro de 2026', pontos: pontos([300, 410]), total: 410, casos: 2 }] } };
    const { desenharRetidoAcumulado } = funcoes(['desenharRetidoAcumulado', 'nomeDoMes', 'valorAte',
      'diferencaEscrita', 'emReais'], { painel, Graficos: { desenharLinhas: () => '' } });
    const html = desenharRetidoAcumulado();
    contem(html, '<th class="direita">dezembro x este mês</th>');
    contem(html, '▲ acima 105,0%', 'outubro até o dia 2: 200 → 410');
    contem(html, '<td class="direita">—</td></tr>', 'novembro com R$ 0,00 até o dia 2: sem %');
    contem(html, '— (referência)');
    contem(html, 'comparando até o dia 2 de cada um');
  });

  teste('o quadro: o calendário, a % pequena e os seis números', () => {
    const t = preparar();
    t.definirMeta(1400000);
    const painel = { retidoAcumulado: { metaDoMes: t.metaDe(DEZEMBRO) } };
    const { desenharMetaDoMes } = funcoes(['desenharMetaDoMes', 'diferencaEscrita', 'emReais'], { painel });
    const html = desenharMetaDoMes();
    contem(html, 'Dezembro dia a dia · meta da equipe');
    contem(html, '<th>Seg</th><th>Ter</th><th>Qua</th><th>Qui</th><th>Sex</th>');
    contem(html, '<tr><td class="vazio"></td><td class=""><span class="dia">1</span>', 'a semana começa na terça');
    contem(html, '<strong>R$ 96.070,76</strong><small class="vs"><span class="acima">▲ 16,4%</span> vs 06/11</small>');
    contem(html, '<strong>R$ 27.916,42</strong><small class="vs">— vs 04/11</small>');
    contem(html, '<strong>Feriado</strong>');
    contem(html, 'aria-current="date"');
    ['Resultado atual', 'Média por dia atual', 'Média por dia para bater a meta', 'Falta', 'Valor alvo',
      'Resultado previsto'].forEach((rotulo) => contem(html, '<span>' + rotulo + '</span>'));
    contem(html, 'R$ 1.079.238,96');
    contem(html, 'R$ 63.636,36');
    contem(html, '8 dia(s) útil(eis), contando hoje');
  });

  teste('sem meta, o quadro diz onde informar e esconde os números dela', () => {
    const t = preparar();
    const painel = { retidoAcumulado: { metaDoMes: t.metaDe(DEZEMBRO) } };
    const { desenharMetaDoMes } = funcoes(['desenharMetaDoMes', 'diferencaEscrita', 'emReais'], { painel });
    const html = desenharMetaDoMes();
    contem(html, 'Sem a meta do mês');
    verdadeiro(html.indexOf('<span>Valor alvo</span>') < 0);
    contem(html, '<span>Resultado previsto</span>');
  });

  teste('meta batida: "Meta batida" no lugar do que falta', () => {
    const t = preparar();
    t.definirMeta(300000);
    const painel = { retidoAcumulado: { metaDoMes: t.metaDe(DEZEMBRO) } };
    const { desenharMetaDoMes } = funcoes(['desenharMetaDoMes', 'diferencaEscrita', 'emReais'], { painel });
    contem(desenharMetaDoMes(), '<strong>Meta batida</strong><small>passou R$ 92.450,53 da meta</small>');
  });

  teste('a versão é a 2.01 ou mais nova', () => {
    const numero = /numero: '(\d+\.\d+)'/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'Back-End',
      'Entrada.gs'), 'utf8'))[1];
    verdadeiro(Number(numero) >= 2.01, 'versão ' + numero);
  });
}

module.exports = { rodarTestesDa201 };
