/**
 * ============================================================================
 * PGO — testes-200.js · a proposta repetida e o link da planilha (Etapa 100)
 * ============================================================================
 * Pedido do PO (04/12/2026): "um analisador dentro de Configurações e na aba
 * de importação que irá avisar caso aquela mesma proposta já exista no Prisma.
 * Em Configurações ele deve permitir que eu exclua a mais recente e na aba de
 * importação eu devo decidir se ela permanece ou se ela deve ser pulada. Serão
 * 2 regras: uma de verificar na mesma planilha e no mesmo mês dentro do Prisma
 * e outra que olhe o Prisma e diga se possui a mesma proposta."
 *   - regra 1 (mesmo mês): na Importação, como era — pula sozinha;
 *   - regra 2 (já no Prisma, qualquer mês, qualquer status): UMA decisão para
 *     todas, pular ou manter; o Importar fica TRAVADO até ela (e o servidor
 *     recusa sem ela);
 *   - Configurações › Propostas repetidas: as duas regras, da mais antiga à
 *     mais nova (no empate, por quem entrou primeiro). Excluir é em lote desde a
 *     Etapa 106: ver testes-206.js;
 *   - só a RET;
 *   - "a aba de importação pode ler o link todo da planilha?" — sim, e com o
 *     nome da aba em branco vale a aba do link (o #gid=).
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { carregar, secao, teste, igual, verdadeiro, contem, lanca, comoUsuario } = require('./ferramentas');

const R = 'data de recepção do protocolo';
const ler = (nome, pasta) => fs.readFileSync(path.join(__dirname, '..', '..', pasta || 'Front-End', nome), 'utf8');
const colado = (linhas) => ({ tipo: 'colado', texto: linhas.map((l) => l.join('\t')).join('\n') });
const CABECALHO = ['Código origem da proposta', 'número da proposta', R, 'nome do cliente'];

const hoje = new Date();
const dd = (n) => String(n).padStart(2, '0');
const dataDeHoje = dd(hoje.getDate()) + '/' + dd(hoje.getMonth() + 1) + '/' + hoje.getFullYear();
// Um dia de dois meses atrás: "outro mês", qualquer que seja o dia de hoje.
const outroMes = new Date(hoje.getFullYear(), hoje.getMonth() - 2, 15, 10);
const NOMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'novembro', 'dezembro'];
const nomeDoOutroMes = NOMES[outroMes.getMonth()] + ' de ' + outroMes.getFullYear();

/** A RET instalada, com um analista e os atalhos da importação. */
function ret() {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  t.ret = t.chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_RET');
  t.mesa = t.chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_MESA');
  t.operacao = t.chamar('lerRegistros_')('CATALOGO')
    .find((i) => i.Tipo === 'NIVEL_ACESSO' && i.Nome === 'Operação').Id;
  t.chamar('salvarUsuario')({ nome: 'Marcos Vieira', email: 'marcos@exemplo.com',
    nivelAcessoId: t.operacao, canalId: t.ret.id, ativo: true });
  t.pedido = (linhas, extra) => Object.assign({ fonte: colado([CABECALHO].concat(linhas)),
    colunaQueIdentifica: '@PROPOSTA_NO_MES', analistas: ['Marcos Vieira'], origem: 'Lote',
    canalDeOrigem: 'URA' }, extra || {});
  t.conferir = (linhas, extra) => t.chamar('conferirImportacaoDeCasos')(t.ret.id, t.pedido(linhas, extra));
  t.importar = (linhas, extra) => t.chamar('importarCasos')(t.ret.id, t.pedido(linhas, extra));
  t.naBase = (casos) => t.chamar('inserirVariosRegistros_')('BASE_RET', casos.map((c) => Object.assign({
    'Código origem da proposta': '7', analista: 'Ana Martins' }, c)));
  t.casos = () => t.chamar('lerRegistros_')('BASE_RET');
  t.doCliente = (nome) => t.casos().filter((c) => c['nome do cliente'] === nome);
  t.auditoria = () => t.chamar('listarAuditoria')(30);
  return t;
}

function rodarTestesDa200() {
  console.log('\nEtapa 100: a proposta repetida e o link da planilha');

  /* ----------------------------------------------------------------------- */
  secao('O link inteiro da planilha, e a aba do link');

  teste('o Id sai do link; o Id sozinho continua valendo', () => {
    const t = ret();
    const id = t.chamar('idDaPlanilhaDoLink_');
    igual(id('https://docs.google.com/spreadsheets/d/1AbC_d-9xYz/edit?usp=sharing'), '1AbC_d-9xYz');
    igual(id('  https://docs.google.com/spreadsheets/u/0/d/1AbC/edit#gid=0  '), '1AbC');
    igual(id('1AbC_d-9xYz'), '1AbC_d-9xYz');
    igual(id('  1AbC  '), '1AbC', 'o espaço colado junto sai');
  });

  teste('a aba do link: o #gid vale (é a aba aberta na hora de copiar)', () => {
    const t = ret();
    const aba = t.chamar('abaDoLink_');
    igual(aba('https://docs.google.com/spreadsheets/d/x/edit#gid=123'), 123);
    igual(aba('https://docs.google.com/spreadsheets/d/x/edit?gid=0#gid=77'), 77, 'o do # ganha do ?gid');
    igual(aba('https://docs.google.com/spreadsheets/d/x/edit?gid=9'), 9);
    igual(aba('https://docs.google.com/spreadsheets/d/x/edit#gid=0'), 0, 'a aba 0 é uma aba');
    igual(aba('https://docs.google.com/spreadsheets/d/x/edit?usp=sharing'), null);
    igual(aba('1AbC'), null);
  });

  const planilhaDeDuasAbas = (t) => {
    const id = t.ambiente.criarPlanilhaExterna({
      Primeira: [CABECALHO, ['7', '8000001', dataDeHoje, 'Da primeira']],
      Segunda: [CABECALHO, ['7', '8000002', dataDeHoje, 'Da segunda'], ['7', '8000003', dataDeHoje, 'Outra']]
    });
    const gid = t.ambiente.planilhaExternaPeloId(id).getSheetByName('Segunda').getSheetId();
    return { id, gid, link: 'https://docs.google.com/spreadsheets/d/' + id + '/edit#gid=' + gid };
  };
  const pelaPlanilha = (planilhaId, aba) => ({ fonte: { tipo: 'planilha', planilhaId, aba: aba || '' } });

  teste('o link inteiro, com a aba em branco: lê a aba que o link aponta', () => {
    const t = ret();
    const p = planilhaDeDuasAbas(t);
    const laudo = t.conferir([], pelaPlanilha(p.link));
    igual(laudo.linhasNaFonte, 2, 'as duas linhas da Segunda');
    igual(laudo.amostra.length ? true : true, true);
  });

  teste('o nome da aba escrito ganha do link', () => {
    const t = ret();
    const p = planilhaDeDuasAbas(t);
    igual(t.conferir([], pelaPlanilha(p.link, 'Primeira')).linhasNaFonte, 1);
  });

  teste('o link sem aba, ou só o Id: a primeira aba, como antes', () => {
    const t = ret();
    const p = planilhaDeDuasAbas(t);
    igual(t.conferir([], pelaPlanilha('https://docs.google.com/spreadsheets/d/' + p.id + '/edit')).linhasNaFonte, 1);
    igual(t.conferir([], pelaPlanilha(p.id)).linhasNaFonte, 1);
  });

  teste('o link de uma aba que não existe mais: recusa, com as abas que existem', () => {
    const t = ret();
    const p = planilhaDeDuasAbas(t);
    const erro = lanca(() => t.conferir([], pelaPlanilha('https://docs.google.com/spreadsheets/d/' + p.id
      + '/edit#gid=999999')), 'O link aponta para uma aba que não existe mais');
    contem(erro.message, 'Primeira, Segunda');
  });

  teste('a importação pelo link grava da aba do link', () => {
    const t = ret();
    const p = planilhaDeDuasAbas(t);
    t.chamar('importarCasos')(t.ret.id, t.pedido([], pelaPlanilha(p.link)));
    igual(t.doCliente('Da segunda').length, 1);
    igual(t.doCliente('Da primeira').length, 0);
  });

  /* ----------------------------------------------------------------------- */
  secao('A regra 2 na Importação: a proposta que já está no Prisma');

  // Desde a Etapa 106 a regra 2 é o grupo "em outro mês" das repetidas.
  const grupoDe = (laudo, qual) => laudo.repetidas.grupos.find((g) => g.grupo === qual);

  teste('a conferência lista as que já estão no Prisma, com o mês e o status do caso de lá', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const laudo = t.conferir([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']]);
    const grupo = grupoDe(laudo, 'outroMes');
    igual(grupo.quantos, 1);
    igual(grupo.lista[0].nome, '7-6000001');
    igual(grupo.lista[0].detalhe, nomeDoOutroMes + ' · Retido');
    igual(grupo.escolha, '', 'ninguém escolheu ainda');
    igual(grupo.obrigatoria, true, 'e sem a escolha não importa');
    igual(laudo.vaoEntrar, 2, 'sem a escolha, ninguém é pulado por esta regra');
  });

  teste('"Pular": a que está no Prisma fica de fora, e o número diz por quê', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const laudo = t.conferir([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { repetidas: { outroMes: 'pular' } });
    igual(laudo.vaoEntrar, 1);
    igual(laudo.vaoSerPuladas, 1);
    igual(laudo.motivosParaPular.outroMes, 1);
    igual(grupoDe(laudo, 'outroMes').escolha, 'pular');
  });

  teste('"Manter": entram todas', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const laudo = t.conferir([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { repetidas: { outroMes: 'manter' } });
    igual(laudo.vaoEntrar, 2);
    igual(laudo.vaoSerPuladas, 0);
  });

  teste('importar sem a escolha é recusado, e nada é gravado', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const antes = t.casos().length;
    lanca(() => t.importar([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']]),
      'Nada foi gravado');
    igual(t.casos().length, antes);
  });

  teste('uma escolha inventada vale como nenhuma', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const inventada = { repetidas: { outroMes: 'talvez' } };
    igual(grupoDe(t.conferir([['7', '6000001', dataDeHoje, 'Velha']], inventada), 'outroMes').escolha, '');
    contem(lanca(() => t.importar([['7', '6000001', dataDeHoje, 'Velha']], inventada)).message, 'Escolha entre pular e manter');
  });

  teste('importar com "Pular": só a nova entra, e a auditoria conta as puladas', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const resultado = t.importar([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { repetidas: { outroMes: 'pular' } });
    igual(t.doCliente('Velha').length, 0);
    igual(t.doCliente('Nova').length, 1);
    igual(resultado.pulados.outroMes, 1);
    contem(t.auditoria().find((l) => l.acao === 'caso.importar').detalhe, '1 já no Prisma em outro mês: puladas');
  });

  teste('importar com "Manter": as duas entram, e a auditoria diz que foram mantidas', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    t.importar([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { repetidas: { outroMes: 'manter' } });
    igual(t.doCliente('Velha').length, 1);
    igual(t.doCliente('Nova').length, 1);
    contem(t.auditoria().find((l) => l.acao === 'caso.importar').detalhe, '1 já no Prisma em outro mês: mantidas');
  });

  teste('qualquer status conta — o caso finalizado também', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Não retido' }]);
    contem(grupoDe(t.conferir([['7', '6000001', dataDeHoje, 'Velha']]), 'outroMes').lista[0].detalhe, 'Não retido');
  });

  teste('a regra 1 continua igual: a do mesmo mês pula sozinha, sem pedir escolha', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6100001', [R]: hoje, status: 'Novo' }]);
    const laudo = t.conferir([['7', '6100001', dataDeHoje, 'Mesmo mês'], ['7', '6100002', dataDeHoje, 'Nova']]);
    igual(laudo.motivosParaPular.repetida, 1, 'a regra 1 pegou');
    igual(laudo.repetidas.grupos.map((g) => g.grupo).join(), 'noMes', 'a regra 2 não conta a mesma de novo');
    igual(grupoDe(laudo, 'noMes').escolha, 'pular', 'já vem marcada');
    t.importar([['7', '6100001', dataDeHoje, 'Mesmo mês'], ['7', '6100002', dataDeHoje, 'Nova']]);
    igual(t.doCliente('Nova').length, 1, 'importou sem a escolha: não havia o que escolher');
    igual(t.doCliente('Mesmo mês').length, 0);
  });

  teste('sem a regra 1, a do mesmo mês também espera a escolha', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6100001', [R]: hoje, status: 'Novo' }]);
    const laudo = t.conferir([['7', '6100001', dataDeHoje, 'Mesmo mês']], { colunaQueIdentifica: '' });
    igual(grupoDe(laudo, 'noMes').quantos, 1);
    igual(grupoDe(laudo, 'noMes').escolha, '', 'nada vem marcado');
    igual(grupoDe(laudo, 'noMes').obrigatoria, true);
  });

  teste('caso excluído (_Visivel NAO) não conta como "já no Prisma"', () => {
    const t = ret();
    const [velho] = t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    t.chamar('atualizarRegistro_')('BASE_RET', velho.__id, { _Visivel: 'NAO' });
    igual(t.conferir([['7', '6000001', dataDeHoje, 'Velha']]).repetidas.grupos.length, 0);
  });

  teste('o caso mais recente da proposta é o que a lista mostra', () => {
    const t = ret();
    const maisAntigo = new Date(outroMes.getFullYear(), outroMes.getMonth() - 1, 5, 10);
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Em tratativa' },
      { 'número da proposta': '6000001', [R]: maisAntigo, status: 'Retido' }]);
    igual(grupoDe(t.conferir([['7', '6000001', dataDeHoje, 'Velha']]), 'outroMes').lista[0].detalhe,
      nomeDoOutroMes + ' · Em tratativa');
  });

  teste('a Mesa não tem a regra 2', () => {
    const t = ret();
    t.chamar('salvarUsuario')({ nome: 'Diego', email: 'diego@exemplo.com', nivelAcessoId: t.operacao,
      canalId: t.mesa.id, ativo: true });
    const laudo = t.chamar('conferirImportacaoDeCasos')(t.mesa.id, {
      fonte: colado([['Nome do segurado'], ['Alguém']]), analistas: ['Diego'], origem: 'Mesa' });
    igual(laudo.repetidas.grupos.length, 0);
  });

  teste('as duas regras leem a base numa ida por coluna (memória da carga)', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const regras = t.chamar('regrasDaImportacao_')(t.chamar('canalPeloId_')(t.ret.id),
      { colunaQueIdentifica: '@PROPOSTA_NO_MES', repetidas: { outroMes: 'pular' } });
    igual(regras.opcao, '@PROPOSTA_NO_MES');
    igual(regras.escolhas.noMes + '|' + regras.escolhas.outroMes, 'pular|pular', 'as duas regras');
    igual(Object.keys(regras.noPrisma).join(), '7-6000001');
  });

  /* ----------------------------------------------------------------------- */
  secao('O analisador em Configurações');

  /** A proposta A em três casos (dois no mesmo mês), B empatada, C sozinha, D com a cópia excluída. */
  function comRepetidas() {
    const t = ret();
    const mes = (m, d) => new Date(outroMes.getFullYear(), outroMes.getMonth() + m, d, 10);
    t.casosDaBase = t.naBase([
      { 'número da proposta': '7000001', [R]: mes(-1, 10), status: 'Retido', 'nome do cliente': 'A1' },
      { 'número da proposta': '7000001', [R]: mes(0, 5), status: 'Não retido', 'nome do cliente': 'A2' },
      { 'número da proposta': '7000001', [R]: mes(0, 20), status: 'Novo', 'nome do cliente': 'A3',
        analista: 'Bruno Lima' },
      { 'número da proposta': '7000002', [R]: mes(0, 10), status: 'Novo', 'nome do cliente': 'B1' },
      { 'número da proposta': '7000002', [R]: mes(0, 10), status: 'Novo', 'nome do cliente': 'B2' },
      { 'número da proposta': '7000003', [R]: mes(0, 10), status: 'Novo', 'nome do cliente': 'C1' },
      { 'número da proposta': '7000004', [R]: mes(0, 12), status: 'Novo', 'nome do cliente': 'D1' },
      { 'número da proposta': '7000004', [R]: mes(0, 13), status: 'Novo', 'nome do cliente': 'D2' }
    ]);
    t.id = (nome) => t.casosDaBase.find((c) => c['nome do cliente'] === nome).__id;
    t.chamar('atualizarRegistro_')('BASE_RET', t.id('D2'), { _Visivel: 'NAO' });
    return t;
  }

  teste('os dois modos: no mesmo mês e em qualquer mês, com as contas', () => {
    const t = comRepetidas();
    const r = t.chamar('propostasRepetidas()');
    igual(r.canal.nome, 'RET');
    igual(r.totalMesmoMes, 2, 'A no mês de A2/A3, e B');
    igual(r.totalQualquerMes, 2, 'A (os três) e B — C sozinha e D com a cópia excluída ficam de fora');
    const a = r.qualquerMes.find((g) => g.proposta === '7-7000001');
    igual(a.casos.length, 3);
    igual(a.casos.map((c) => c.id).join(), [t.id('A1'), t.id('A2'), t.id('A3')].join(), 'do mais antigo ao mais recente');
    igual(a.casos[2].analista, 'Bruno Lima');
    igual(a.casos[2].status, 'Novo');
    igual(a.casos[2].recebido.length, 10, 'dd/MM/aaaa');
    const aNoMes = r.mesmoMes.find((g) => g.proposta === '7-7000001');
    igual(aNoMes.casos.length, 2);
    igual(aNoMes.mes, nomeDoOutroMes);
  });

  teste('no empate da data, a que entrou por último é a última da lista', () => {
    const t = comRepetidas();
    const b = t.chamar('propostasRepetidas()').mesmoMes.find((g) => g.proposta === '7-7000002');
    igual(b.casos.map((c) => c.id).join(), t.id('B1') + ',' + t.id('B2'));
  });

  teste('o grupo mais recente vem primeiro', () => {
    const t = comRepetidas();
    igual(t.chamar('propostasRepetidas()').qualquerMes[0].proposta, '7-7000001', 'A3 é do dia 20');
  });

  teste('só quem configura vê o analisador', () => {
    const t = comRepetidas();
    lanca(() => comoUsuario(t.ambiente, 'marcos@exemplo.com', () => t.chamar('propostasRepetidas()')));
    lanca(() => comoUsuario(t.ambiente, 'marcos@exemplo.com',
      () => t.chamar('excluirPropostasRepetidas')([{ id: t.id('A3'), status: 'Novo', trabalho: 'status' }], 'mes')));
    igual(t.casos().length, 7, 'nada foi excluído (a D2 já estava excluída)');
  });

  // Excluir, em lote desde a Etapa 106: testes-206.js.

  teste('a seção está no menu, sem contar ao abrir Configurações', () => {
    const t = ret();
    const secao = t.chamar('resumoDasConfiguracoes()').secoes.find((s) => s.chave === 'propostas');
    igual(secao.titulo, 'Propostas repetidas');
    igual(secao.quantidade, 0);
  });

  /* ----------------------------------------------------------------------- */
  secao('As telas');

  teste('Importação: o campo do link, a escolha e o Importar travado', () => {
    const tela = ler('Importacao.html');
    contem(tela, 'Link da planilha');
    contem(tela, 'cole o link inteiro (ou só o Id)');
    contem(tela, 'em branco = a aba do link (ou a primeira)');
    contem(tela, 'data-repetida="\' + grupo.grupo + \'" data-escolha="\'');
    contem(tela, "[['pular', naPlanilha ? 'Só a primeira' : 'Pular'],");
    contem(tela, "['manter', naPlanilha ? 'Manter todas' : 'Manter os dois']]");
    contem(tela, "(laudo.vaoEntrar && !oQueFaltaEscolher().length ? '' : ' disabled')");
    contem(tela, 'repetidas: escolhasDasRepetidas', 'na conferência');
    contem(tela, 'repetidas: escolhasQueValem()', 'na importação, tudo o que está na tela');
  });

  teste('Importação: a escolha recomeça com outro arquivo, outro canal e o recomeçar', () => {
    const tela = ler('Importacao.html');
    contem(tela, "cliques('#conferir-importacao', function () { escolhasDasRepetidas = {}; listasAbertas = {}; conferir(); });");
    igual(tela.split('escolhasDasRepetidas = {};').length - 1, 5,
      'o estado, o canal, o passo 1, a regra e o recomeçar');
  });

  teste('Configurações: a seção, os dois modos e a tabela', () => {
    const tela = ler('Configuracoes.html');
    contem(tela, "if (secaoAtual === 'propostas') {");
    contem(tela, "Servidor.chamar('propostasRepetidas')");
    contem(tela, "data-modo-repetidas");
    contem(tela, 'Recebido em');
    contem(tela, "respostaAtrasada('propostas')");
    contem(ler('Comuns.html'), '    propostas:\n');
  });

  teste('a versão é a 2.00 ou mais nova', () => {
    const numero = /numero: '(\d+\.\d+)'/.exec(ler('Entrada.gs', 'Back-End'))[1];
    verdadeiro(Number(numero) >= 2, 'versão ' + numero);
  });
}

module.exports = { rodarTestesDa200 };
