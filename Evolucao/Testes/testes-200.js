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
 *   - Configurações › Propostas repetidas: as duas regras, "Excluir a mais
 *     recente" (recepção mais nova; no empate, a que entrou por último);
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

  teste('a conferência lista as que já estão no Prisma, com o mês e o status do caso de lá', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const laudo = t.conferir([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']]);
    igual(laudo.jaNoPrisma.quantos, 1);
    igual(laudo.jaNoPrisma.lista[0].proposta, '7-6000001');
    igual(laudo.jaNoPrisma.lista[0].mes, nomeDoOutroMes);
    igual(laudo.jaNoPrisma.lista[0].status, 'Retido');
    igual(laudo.jaNoPrisma.decisao, '', 'ninguém escolheu ainda');
    igual(laudo.jaNoPrisma.comARegraDoMes, true, 'a regra 1 está ligada: são as de OUTRO mês');
    igual(laudo.vaoEntrar, 2, 'sem a escolha, ninguém é pulado por esta regra');
  });

  teste('"Pular": a que está no Prisma fica de fora, e o número diz por quê', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const laudo = t.conferir([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { jaNoPrisma: 'pular' });
    igual(laudo.vaoEntrar, 1);
    igual(laudo.vaoSerPuladas, 1);
    igual(laudo.motivosParaPular.noPrismaPuladas, 1);
    igual(laudo.jaNoPrisma.decisao, 'pular');
  });

  teste('"Manter": entram todas', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const laudo = t.conferir([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { jaNoPrisma: 'manter' });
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
    igual(t.conferir([['7', '6000001', dataDeHoje, 'Velha']], { jaNoPrisma: 'talvez' }).jaNoPrisma.decisao, '');
    lanca(() => t.importar([['7', '6000001', dataDeHoje, 'Velha']], { jaNoPrisma: 'talvez' }), 'Escolha se');
  });

  teste('importar com "Pular": só a nova entra, e a auditoria conta as puladas', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const resultado = t.importar([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { jaNoPrisma: 'pular' });
    igual(t.doCliente('Velha').length, 0);
    igual(t.doCliente('Nova').length, 1);
    igual(resultado.pulados.noPrismaPuladas, 1);
    contem(t.auditoria().find((l) => l.acao === 'caso.importar').detalhe, '1 já no Prisma: puladas');
  });

  teste('importar com "Manter": as duas entram, e a auditoria diz que foram mantidas', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    t.importar([['7', '6000001', dataDeHoje, 'Velha'], ['7', '6000002', dataDeHoje, 'Nova']],
      { jaNoPrisma: 'manter' });
    igual(t.doCliente('Velha').length, 1);
    igual(t.doCliente('Nova').length, 1);
    contem(t.auditoria().find((l) => l.acao === 'caso.importar').detalhe, '1 já no Prisma: mantidas');
  });

  teste('qualquer status conta — o caso finalizado também', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Não retido' }]);
    igual(t.conferir([['7', '6000001', dataDeHoje, 'Velha']]).jaNoPrisma.lista[0].status, 'Não retido');
  });

  teste('a regra 1 continua igual: a do mesmo mês pula sozinha, sem pedir escolha', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6100001', [R]: hoje, status: 'Novo' }]);
    const laudo = t.conferir([['7', '6100001', dataDeHoje, 'Mesmo mês'], ['7', '6100002', dataDeHoje, 'Nova']]);
    igual(laudo.motivosParaPular.repetida, 1, 'a regra 1 pegou');
    igual(laudo.jaNoPrisma.quantos, 0, 'a regra 2 não conta a mesma de novo');
    t.importar([['7', '6100001', dataDeHoje, 'Mesmo mês'], ['7', '6100002', dataDeHoje, 'Nova']]);
    igual(t.doCliente('Nova').length, 1, 'importou sem a escolha: não havia o que escolher');
    igual(t.doCliente('Mesmo mês').length, 0);
  });

  teste('sem a regra 1, a do mesmo mês também cai na regra 2', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6100001', [R]: hoje, status: 'Novo' }]);
    const laudo = t.conferir([['7', '6100001', dataDeHoje, 'Mesmo mês']], { colunaQueIdentifica: '' });
    igual(laudo.jaNoPrisma.quantos, 1);
    igual(laudo.jaNoPrisma.comARegraDoMes, false);
  });

  teste('caso excluído (_Visivel NAO) não conta como "já no Prisma"', () => {
    const t = ret();
    const [velho] = t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    t.chamar('atualizarRegistro_')('BASE_RET', velho.__id, { _Visivel: 'NAO' });
    igual(t.conferir([['7', '6000001', dataDeHoje, 'Velha']]).jaNoPrisma.quantos, 0);
  });

  teste('o caso mais recente da proposta é o que a lista mostra', () => {
    const t = ret();
    const maisAntigo = new Date(outroMes.getFullYear(), outroMes.getMonth() - 1, 5, 10);
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Em tratativa' },
      { 'número da proposta': '6000001', [R]: maisAntigo, status: 'Retido' }]);
    const um = t.conferir([['7', '6000001', dataDeHoje, 'Velha']]).jaNoPrisma.lista[0];
    igual(um.mes, nomeDoOutroMes);
    igual(um.status, 'Em tratativa');
  });

  teste('a Mesa não tem a regra 2', () => {
    const t = ret();
    t.chamar('salvarUsuario')({ nome: 'Diego', email: 'diego@exemplo.com', nivelAcessoId: t.operacao,
      canalId: t.mesa.id, ativo: true });
    const laudo = t.chamar('conferirImportacaoDeCasos')(t.mesa.id, {
      fonte: colado([['Nome do segurado'], ['Alguém']]), analistas: ['Diego'], origem: 'Mesa' });
    igual(laudo.jaNoPrisma, null);
  });

  teste('as duas regras leem a base numa ida por coluna (memória da carga)', () => {
    const t = ret();
    t.naBase([{ 'número da proposta': '6000001', [R]: outroMes, status: 'Retido' }]);
    const regras = t.chamar('regrasDaImportacao_')(t.chamar('canalPeloId_')(t.ret.id),
      { colunaQueIdentifica: '@PROPOSTA_NO_MES', jaNoPrisma: 'pular' });
    verdadeiro(!!regras.regra && !!regras.jaNoPrisma, 'as duas regras');
    igual(regras.jaNoPrisma.decisao, 'pular');
    igual(Object.keys(regras.jaNoPrisma.porProposta).join(), '7-6000001');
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
    igual(a.maisRecente, t.id('A3'));
    igual(a.casos[2].maisRecente, true);
    igual(a.casos[2].analista, 'Bruno Lima');
    igual(a.casos[2].status, 'Novo');
    igual(a.casos[2].recebido.length, 10, 'dd/MM/aaaa');
    const aNoMes = r.mesmoMes.find((g) => g.proposta === '7-7000001');
    igual(aNoMes.casos.length, 2);
    igual(aNoMes.mes, nomeDoOutroMes);
  });

  teste('no empate da data, a mais recente é a que entrou por último', () => {
    const t = comRepetidas();
    const b = t.chamar('propostasRepetidas()').mesmoMes.find((g) => g.proposta === '7-7000002');
    igual(b.maisRecente, t.id('B2'));
  });

  teste('o grupo mais recente vem primeiro', () => {
    const t = comRepetidas();
    igual(t.chamar('propostasRepetidas()').qualquerMes[0].proposta, '7-7000001', 'A3 é do dia 20');
  });

  teste('só quem configura vê o analisador', () => {
    const t = comRepetidas();
    lanca(() => comoUsuario(t.ambiente, 'marcos@exemplo.com', () => t.chamar('propostasRepetidas()')));
    lanca(() => comoUsuario(t.ambiente, 'marcos@exemplo.com',
      () => t.chamar('excluirPropostaRepetida')(t.id('A3'), 'mes')));
    igual(t.casos().length, 7, 'nada foi excluído (a D2 já estava excluída)');
  });

  teste('"Excluir a mais recente" apaga ela, devolve a lista nova e deixa a trilha', () => {
    const t = comRepetidas();
    const nova = t.chamar('excluirPropostaRepetida')(t.id('A3'), 'mes');
    igual(t.casos().filter((c) => c['nome do cliente'] === 'A3').length, 0);
    igual(nova.totalMesmoMes, 1, 'sobrou só a B no mesmo mês');
    igual(nova.qualquerMes.find((g) => g.proposta === '7-7000001').maisRecente, t.id('A2'));
    const trilha = t.auditoria();
    const repetida = trilha.find((l) => l.acao === 'proposta.repetida.excluir');
    verdadeiro(!!repetida, 'a ação própria');
    contem(repetida.detalhe, 'ficou o caso ' + t.id('A2'));
    contem(repetida.detalhe, 'no mesmo mês');
    verdadeiro(trilha.some((l) => l.acao === 'caso.excluir' && l.registro === t.id('A3')),
      'e a do Excluir da fila, com o que o caso tinha');
  });

  teste('o caso que não é o mais recente é recusado, e nada é apagado', () => {
    const t = comRepetidas();
    lanca(() => t.chamar('excluirPropostaRepetida')(t.id('A1'), 'qualquer'), 'não é mais o mais recente');
    lanca(() => t.chamar('excluirPropostaRepetida')(t.id('C1'), 'qualquer'), 'não é mais o mais recente');
    igual(t.casos().length, 7);
  });

  teste('a tela velha: excluir duas vezes o mesmo é recusado na segunda', () => {
    const t = comRepetidas();
    t.chamar('excluirPropostaRepetida')(t.id('B2'), 'qualquer');
    lanca(() => t.chamar('excluirPropostaRepetida')(t.id('B2'), 'qualquer'), 'não é mais o mais recente');
  });

  teste('a regra do mês não deixa excluir o mais recente de outro mês', () => {
    const t = comRepetidas();
    // A1 é a única do mês dela: no mesmo mês ela não repete.
    lanca(() => t.chamar('excluirPropostaRepetida')(t.id('A1'), 'mes'), 'não é mais o mais recente');
  });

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
    contem(tela, 'name="ja-no-prisma" value="pular"');
    contem(tela, 'name="ja-no-prisma" value="manter"');
    contem(tela, '|| faltaDecidirOJaNoPrisma();');
    contem(tela, "&& !faltaDecidirOJaNoPrisma() ? '' : ' disabled'");
    igual(tela.split('jaNoPrisma: decisaoJaNoPrisma').length - 1, 2, 'na conferência e na importação');
    contem(tela, 'Já estavam no Prisma, puladas');
  });

  teste('Importação: a escolha recomeça com outro arquivo, outro canal e o recomeçar', () => {
    const tela = ler('Importacao.html');
    contem(tela, "cliques('#conferir-importacao', function () { decisaoJaNoPrisma = ''; conferir(); });");
    igual(tela.split("decisaoJaNoPrisma = '';").length - 1 >= 3, true);
  });

  teste('Configurações: a seção, os dois modos, a tabela e o excluir com o aviso', () => {
    const tela = ler('Configuracoes.html');
    contem(tela, "if (secaoAtual === 'propostas') return carregarPropostasRepetidas();");
    contem(tela, "Servidor.chamar('propostasRepetidas')");
    contem(tela, "data-modo-repetidas");
    contem(tela, 'Recebido em');
    contem(tela, 'a mais recente');
    contem(tela, 'Excluir a mais recente (caso ');
    contem(tela, 'Formulario.confirmarExclusao(id');
    contem(tela, "Servidor.chamar('excluirPropostaRepetida', id, regra)");
    contem(tela, "respostaAtrasada('propostas')");
    contem(ler('Comuns.html'), '    propostas:\n');
  });

  teste('a versão é a 2.00 ou mais nova', () => {
    const numero = /numero: '(\d+\.\d+)'/.exec(ler('Entrada.gs', 'Back-End'))[1];
    verdadeiro(Number(numero) >= 2, 'versão ' + numero);
  });
}

module.exports = { rodarTestesDa200 };
