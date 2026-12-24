/**
 * ============================================================================
 * Prisma — testes-206.js · a Importação, os dois canais e as Configurações
 * ============================================================================
 * Quatro pedidos do PO (22/12), aprovados com as imagens (1a 2a 3b 4a 5a 6a 7a):
 *
 *  - "não apareceu para escolher se quero manter os 2 ou pular": as repetidas em
 *    grupos, cada um com a sua escolha, sempre à vista (Etapa 106);
 *  - "toda vez vai em ordem alfabética crescente": a divisão começa por A, por Z
 *    ou por quem recebeu menos no mês;
 *  - "um perfil de acesso que atenda 2 canais": a pessoa trabalha em mais de um
 *    canal, recebe lote e é da equipe em cada um;
 *  - "quando tem muitas fica difícil excluir uma a uma": as Propostas repetidas
 *    numa tabela, com a exclusão em lote.
 *
 * E o que ele pediu junto: "verificação e ajuste do layout na tela de
 * configurações para que nada fique com formato fora do padrão".
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { carregar, comoUsuario, secao, teste, igual, verdadeiro, contem, lanca } = require('./ferramentas');
const { pedaco, corpoDe } = require('./testes-importacao-em-passos');

const RAIZ = path.join(__dirname, '..', '..');
const ler = (nome, pasta) => fs.readFileSync(path.join(RAIZ, pasta || 'Front-End', nome), 'utf8');

const hoje = new Date();
const R = 'data de recepção do protocolo';
const CODIGO = 'Código origem da proposta';
const NUMERO = 'número da proposta';
/** Um dia deste mês, ou de `meses` atrás — sempre o dia 10, que existe em todos. */
const noMes = (meses) => new Date(hoje.getFullYear(), hoje.getMonth() - (meses || 0), 10, 10);
const colado = (linhas) => ({ tipo: 'colado', texto: linhas.map((l) => l.join('\t')).join('\n') });

/** O sistema instalado, com a gente de cada canal: { Ana: 'RET', Carla: 'RET+Mesa Diamante' }. */
function sistema(gente) {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  t.canais = t.chamar('canaisVisiveis_()');
  t.ret = t.canais.find((c) => c.aba === 'BASE_RET');
  t.mesa = t.canais.find((c) => c.aba === 'BASE_MESA');
  t.operacao = t.chamar('lerRegistros_')('CATALOGO')
    .find((i) => i.Tipo === 'NIVEL_ACESSO' && i.Nome === 'Operação').Id;
  t.email = (nome) => nome.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '') + '@exemplo.com';
  t.cadastrar = (nome, onde, mais) => t.chamar('salvarUsuario')(Object.assign({ nome, email: t.email(nome),
    nivelAcessoId: t.operacao, ativo: true,
    canalId: onde.split('+').map((c) => t.canais.find((m) => m.nome === c).id).join(';') }, mais || {}));
  Object.keys(gente || {}).forEach((nome) => t.cadastrar(nome, gente[nome]));
  t.naBase = (casos, aba) => t.chamar('inserirVariosRegistros_')(aba || 'BASE_RET', casos);
  t.pedido = (linhas, mais) => Object.assign({ colunaQueIdentifica: '@PROPOSTA_NO_MES', origem: 'Lote',
    canalDeOrigem: 'URA', fonte: colado([[CODIGO, NUMERO, 'nome do cliente', 'valor do prêmio', 'analista']]
      .concat(linhas)) }, mais || {});
  t.conferir = (linhas, mais) => t.chamar('conferirImportacaoDeCasos')(t.ret.id, t.pedido(linhas, mais));
  t.importar = (linhas, mais) => t.chamar('importarCasos')(t.ret.id, t.pedido(linhas, mais));
  t.auditoria = () => t.chamar('listarAuditoria')(300);
  return t;
}

const grupoDe = (laudo, qual) => laudo.repetidas.grupos.find((g) => g.grupo === qual);
const caso = (numero, quando, mais) => Object.assign({ [CODIGO]: '7', [NUMERO]: numero, [R]: quando }, mais || {});

/** Uma leva com repetidas nos três grupos: 100 já neste mês, 200 em outro, 300 duas vezes na planilha. */
const LEVA = [['7', '100', 'Já neste mês', '10', ''], ['7', '200', 'Em outro mês', '20', ''],
  ['7', '300', 'Nova', '30', ''], ['7', '300', 'Nova de novo', '40', ''], ['7', '400', 'Com dono', '50', 'Bruno'],
  ['7', '100', 'Já neste mês, outra vez', '60', '']];
function comRepetidas() {
  const t = sistema({ Ana: 'RET', Bruno: 'RET' });
  t.naBase([caso('100', hoje, { status: 'Não trabalhado', analista: 'Ana' }),
    caso('200', noMes(2), { status: 'Retido', analista: 'Bruno' })]);
  return t;
}

/** As oito combinações das três escolhas, com a chave da conta de cada uma. */
const COMBINACOES = [];
['pular', 'manter'].forEach((noMesE) => ['pular', 'manter'].forEach((outroE) => ['pular', 'manter'].forEach((naE) => {
  COMBINACOES.push({ repetidas: { noMes: noMesE, outroMes: outroE, naPlanilha: naE },
    chave: [noMesE, outroE, naE].map((e) => e[0]).join('') });
})));

function rodarTestesDa206() {
  console.log('\nEtapa 106: a Importação, os dois canais e as Configurações');

  /* ----------------------------------------------------------------------- */
  secao('As repetidas em grupos, cada um com a sua escolha');

  teste('os três grupos, o que já vem marcado, e a linha de cada uma na planilha', () => {
    const laudo = comRepetidas().conferir(LEVA);
    igual(laudo.repetidas.grupos.map((g) => g.grupo + ' ' + g.quantos + ' ' + (g.escolha || 'falta')).join(' | '),
      'noMes 1 pular | outroMes 1 falta | naPlanilha 2 pular');
    igual(laudo.repetidas.distintas, 3, 'a 100 está em dois grupos, e é uma proposta só');
    igual(grupoDe(laudo, 'noMes').lista[0].detalhe, 'Não trabalhado · Ana');
    igual(grupoDe(laudo, 'naPlanilha').lista.map((um) => um.nome + ' ' + um.linhas.join('+')).join(' | '),
      '7-100 2+7 | 7-300 4+5');
    igual(laudo.vaoEntrar, 3, 'a 200, uma das 300 e a 400');
    igual(laudo.vaoSerPuladas, 3);
  });

  teste('a linha em branco no meio do colado não desloca o número das outras', () => {
    const t = sistema({ Ana: 'RET' });
    const fonte = { tipo: 'colado', texto: [CODIGO + '\t' + NUMERO, '7\t1', '', '7\t2', '7\t1'].join('\n') };
    igual(grupoDe(t.conferir([], { fonte }), 'naPlanilha').lista[0].linhas.join(), '2,5');
  });

  teste('defeito achado: a proposta sem o código de origem aparece só com o número, sem um traço na frente', () => {
    const t = sistema({ Ana: 'RET' });
    const semCodigo = { [NUMERO]: '900', [R]: hoje, status: 'Não trabalhado', analista: 'Ana' };
    t.naBase([Object.assign({}, semCodigo), Object.assign({}, semCodigo)]);
    const laudo = t.conferir([['', '900', 'Já no Prisma', '10', ''], ['', '901', 'Nova', '10', ''],
      ['', '901', 'Nova de novo', '10', '']]);
    igual(grupoDe(laudo, 'noMes').lista[0].nome, '900');
    igual(grupoDe(laudo, 'naPlanilha').lista[0].nome, '901');
    const repetida = t.chamar('propostasRepetidas()').mesmoMes[0];
    igual(repetida.proposta, '900', 'em Configurações também');
    t.chamar('excluirPropostasRepetidas')([repetida.casos[1]], 'mes');
    contem(t.chamar('lerRegistros_')('AUDITORIA').find((l) => l.Acao === 'caso.excluir').Detalhe, '· proposta 900, repetida');
  });

  teste('a conta de cada combinação, que a tela usa sem voltar ao servidor, é a mesma do servidor', () => {
    const t = comRepetidas();
    const contas = t.conferir(LEVA).repetidas.contas;
    igual(Object.keys(contas).length, 8);
    COMBINACOES.forEach((uma) => {
      const laudo = t.conferir(LEVA, { repetidas: uma.repetidas });
      Object.keys(contas[uma.chave]).forEach((campo) => {
        igual(JSON.stringify(contas[uma.chave][campo]), JSON.stringify(laudo[campo]), uma.chave + ' · ' + campo);
      });
    });
  });

  teste('o que a tela promete é o que a gravação faz, em todas as combinações', () => {
    COMBINACOES.forEach((uma) => {
      const t = comRepetidas();
      const conta = t.conferir(LEVA).repetidas.contas[uma.chave];
      const r = t.importar(LEVA, { repetidas: uma.repetidas, analistas: ['Ana', 'Bruno'] });
      igual(r.entraram, conta.vaoEntrar, uma.chave + ' · entraram');
      igual(JSON.stringify(r.pulados), JSON.stringify(conta.motivosParaPular), uma.chave + ' · fora');
      igual(r.divisao.reduce((soma, um) => soma + um.casos, 0), conta.paraDividir, uma.chave + ' · divididos');
      igual(t.chamar('lerRegistros_')('BASE_RET').length, 2 + conta.vaoEntrar, uma.chave + ' · na base');
    });
  });

  teste('quebra de propósito: sem escolher o grupo obrigatório, nada é gravado — e o recado diz o que fazer', () => {
    const t = comRepetidas();
    const erro = lanca(() => t.importar(LEVA));
    contem(erro.message, '1 proposta desta planilha já está no Prisma em outro mês. Escolha entre pular e manter');
    contem(erro.message, 'Nada foi gravado');
    contem(erro.message, 'confira de novo', 'é por esta frase que a tela volta a oferecer a escolha');
    igual(t.chamar('lerRegistros_')('BASE_RET').length, 2);
  });

  teste('por uma coluna: o grupo é dela, vem marcado para pular, e dá para manter', () => {
    const t = sistema({ Ana: 'RET' });
    t.naBase([caso('900', noMes(3), { 'nome do cliente': 'Rosa Lima', status: 'Retido' })]);
    const pela = { colunaQueIdentifica: 'nome do cliente' };
    const linhas = [['7', '1', 'Rosa Lima', '', ''], ['7', '2', 'Novo', '', '']];
    const laudo = t.conferir(linhas, pela);
    igual(laudo.repetidas.coluna, 'nome do cliente');
    igual(grupoDe(laudo, 'pelaColuna').escolha + ' ' + laudo.vaoEntrar, 'pular 1');
    igual(t.importar(linhas, Object.assign({ repetidas: { pelaColuna: 'manter' } }, pela)).entraram, 2);
  });

  teste('defeito achado: duas linhas SEM valor na coluna escolhida não são repetidas uma da outra', () => {
    const t = sistema({ Ana: 'RET' });
    const laudo = t.conferir([['7', '1', '', '', ''], ['7', '2', '', '', ''], ['7', '3', 'Rosa', '', '']],
      { colunaQueIdentifica: 'nome do cliente' });
    igual(laudo.vaoEntrar, 3, 'até a 2.05 a segunda e a terceira sem nome ficavam de fora');
    igual(laudo.repetidas.grupos.length, 0);
  });

  teste('defeito achado: o caso excluído não conta como "já no Prisma", em regra nenhuma', () => {
    const t = sistema({ Ana: 'RET' });
    const [velho] = t.naBase([caso('100', hoje, { 'nome do cliente': 'Rosa', status: 'Retido' })]);
    t.chamar('atualizarRegistro_')('BASE_RET', velho.__id, { _Visivel: 'NAO' });
    igual(t.conferir([['7', '100', 'Rosa', '', '']]).vaoEntrar, 1, 'pela proposta no mês');
    igual(t.conferir([['7', '100', 'Rosa', '', '']], { colunaQueIdentifica: 'nome do cliente' }).vaoEntrar, 1, 'pela coluna');
    igual(t.conferir([['7', '100', 'Rosa', '', '']], { colunaQueIdentifica: '' }).repetidas.grupos.length, 0, 'sem regra');
  });

  teste('a proposta que está neste mês e também em outro é do grupo "neste mês", em qualquer ordem na base', () => {
    const deAgora = () => caso('100', hoje, { status: 'Não trabalhado', analista: 'Ana' });
    const deAntes = () => caso('100', noMes(2), { status: 'Retido', analista: 'Bruno' });
    [[deAgora(), deAntes()], [deAntes(), deAgora()]].forEach((casos, i) => {
      const t = sistema({ Ana: 'RET', Bruno: 'RET' });
      t.naBase(casos);
      const laudo = t.conferir([['7', '100', 'Rosa', '', '']]);
      igual(laudo.repetidas.grupos.map((g) => g.grupo + ' ' + g.escolha).join(' | '), 'noMes pular', 'ordem ' + (i + 1));
      igual(laudo.repetidas.grupos[0].lista[0].detalhe, 'Não trabalhado · Ana', 'mostra o deste mês, ordem ' + (i + 1));
    });
  });

  teste('entre dois casos de outros meses, a tela mostra o mais recente', () => {
    [[1, 3], [3, 1]].forEach((meses) => {
      const t = sistema({ Ana: 'RET' });
      t.naBase(meses.map((m) => caso('100', noMes(m), { status: m === 1 ? 'Pago' : 'Retido' })));
      contem(grupoDe(t.conferir([['7', '100', 'Rosa', '', '']]), 'outroMes').lista[0].detalhe, 'Pago', meses.join());
    });
  });

  teste('a auditoria diz o que foi feito com cada grupo', () => {
    const t = comRepetidas();
    t.importar(LEVA, { repetidas: { outroMes: 'manter' }, analistas: ['Ana', 'Bruno'], ordemDaDivisao: 'menos' });
    const detalhe = t.auditoria().find((l) => l.acao === 'caso.importar').detalhe;
    contem(detalhe, '1 já no Prisma neste mês: puladas');
    contem(detalhe, '1 já no Prisma em outro mês: mantidas');
    contem(detalhe, '2 repetidas na planilha: só a primeira');
    contem(detalhe, 'divididos entre 2, por quem recebeu menos no mês');
  });

  /* ----------------------------------------------------------------------- */
  secao('A escolha que não aparecia: a conferência que venceu');

  const conferido = { vaoEntrar: 2, paraDividir: 2, dePara: [{ daFonte: 'Proposta', paraAColuna: '' }],
    colunaQueIdentifica: '@PROPOSTA_NO_MES', repetidas: { grupos: [], contas: {}, distintas: 0, mes: '', coluna: '' } };
  const barra = (estado) => pedaco(['desenharBarra'], Object.assign({ laudo: conferido,
    colunaQueIdentifica: '@PROPOSTA_NO_MES', deParaEscolhido: [{ paraAColuna: '' }] }, estado || {})).desenharBarra();

  teste('nada mudou depois de conferir: o botão é o de importar', () => {
    contem(barra(), 'id="importar-agora">Importar 2 caso(s)');
  });

  teste('ligar uma coluna depois de conferir troca o Importar por "Conferir de novo"', () => {
    const html = barra({ deParaEscolhido: [{ paraAColuna: NUMERO }] });
    contem(html, 'As colunas mudaram depois da conferência');
    contem(html, 'id="conferir-de-novo">Conferir de novo</button>');
    verdadeiro(html.indexOf('importar-agora') < 0, 'era aqui que a tela deixava importar, e o servidor recusava');
  });

  teste('trocar o "Não repetir" também — e a recusa do servidor também', () => {
    contem(barra({ colunaQueIdentifica: '' }), 'A regra de repetição mudou depois da conferência');
    contem(barra({ conferenciaVencida: true }), 'O Prisma mudou depois da conferência');
  });

  teste('no chat não há regra de repetição: só as colunas contam', () => {
    const laudo = { vaoEntrar: 2, dePara: conferido.dePara };
    contem(barra({ laudo, oQueImportar: 'chat', colunaQueIdentifica: 'CPF' }), 'id="importar-agora"');
    contem(barra({ laudo, oQueImportar: 'chat', deParaEscolhido: [{ paraAColuna: 'Data' }] }), 'conferir-de-novo');
  });

  /* ----------------------------------------------------------------------- */
  secao('Por quem a divisão começa');

  const seteCasos = Array.from({ length: 7 }, (_, i) => ['7', String(1000 + i), 'Cliente ' + i, '', '']);
  const quemLevou = (r) => r.divisao.map((um) => um.nome + ' ' + um.casos).join(', ');

  teste('A → Z, Z → A e quem recebeu menos no mês — a sobra fica com quem começa', () => {
    const t = sistema({ Ana: 'RET', 'Ângela': 'RET', Bruno: 'RET' });
    t.naBase([0, 1, 2].map((i) => caso(String(500 + i), noMes(), { analista: 'Ana', 'Data da importação': hoje }))
      .concat([caso('600', noMes(), { analista: 'Bruno', 'Data da importação': hoje })]));
    const todos = ['Bruno', 'Ana', 'Ângela'];
    const dividir = (ordem, soma) => quemLevou(t.importar(seteCasos.map((l) => ['7', String(Number(l[1]) + soma)]),
      { analistas: todos, ordemDaDivisao: ordem }));
    igual(dividir('az', 100), 'Ana 3, Ângela 2, Bruno 2', 'com acento no lugar certo: Ângela antes de Bruno');
    igual(dividir('za', 200), 'Bruno 3, Ângela 2, Ana 2');
    // Até aqui: Ana 3+3+2, Ângela 2+2, Bruno 1+2+3.
    igual(dividir('menos', 300), 'Ângela 3, Bruno 2, Ana 2');
  });

  teste('uma ordem inventada, ou nenhuma, fica com a que foi mandada', () => {
    const t = sistema({ Ana: 'RET', Bruno: 'RET' });
    igual(quemLevou(t.importar(seteCasos, { analistas: ['Bruno', 'Ana'] })), 'Bruno 4, Ana 3');
    igual(quemLevou(t.importar(seteCasos.map((l) => ['7', '9' + l[1]]),
      { analistas: ['Bruno', 'Ana'], ordemDaDivisao: 'talvez' })), 'Bruno 4, Ana 3');
  });

  teste('"no mês" conta os casos importados neste mês, que estão com a pessoa, sem os excluídos', () => {
    const t = sistema({ Ana: 'RET', Bruno: 'RET' });
    const gravados = t.naBase([caso('1', noMes(), { analista: 'Ana', 'Data da importação': hoje }),
      caso('2', noMes(), { analista: 'Ana', 'Data da importação': noMes(1) }),
      caso('3', noMes(), { analista: 'Ana' }),
      caso('4', noMes(), { analista: 'Bruno', 'Data da importação': hoje }),
      caso('5', noMes(), { analista: 'Bruno', 'Data da importação': hoje })]);
    t.chamar('atualizarRegistro_')('BASE_RET', gravados[3].__id, { _Visivel: 'NAO' });
    const conta = () => t.conferir([['7', '9', '', '', '']]).analistas.map((a) => a.nome + ' ' + a.noMes).join(', ');
    igual(conta(), 'Ana 1, Bruno 1', 'a do mês passado, a cadastrada à mão e a excluída não contam');
    t.chamar('atualizarRegistro_')('BASE_RET', gravados[4].__id, { analista: 'Ana' });
    igual(conta(), 'Ana 2, Bruno 0', 'o caso transferido conta para quem está com ele');
  });

  teste('defeito achado: o caso que já traz o analista não gasta a vez de ninguém', () => {
    const t = sistema({ Ana: 'RET', Bruno: 'RET' });
    const linhas = Array.from({ length: 10 }, (_, i) => ['7', String(700 + i), 'Cliente ' + i, '', i % 2 ? '' : 'Bruno']);
    igual(quemLevou(t.importar(linhas, { analistas: ['Ana', 'Bruno'], ordemDaDivisao: 'az' })), 'Ana 3, Bruno 2',
      'até a 2.05 o Bruno levava os cinco');
  });

  teste('a conta que a tela mostra é a que o servidor faz, com qualquer número de gente e de casos', () => {
    const gente = ['Ana', 'Ângela', 'Bruno', 'Carla', 'Diego'];
    const t = sistema(gente.reduce((todos, nome) => Object.assign(todos, { [nome]: 'RET' }), {}));
    let numero = 10000;
    [['az', 5, 7], ['za', 5, 3], ['menos', 4, 9], ['menos', 5, 5], ['za', 2, 1], ['menos', 3, 11]].forEach((um) => {
      const [ordem, pessoas, casos] = um;
      const linhas = Array.from({ length: casos }, () => { numero++; return ['7', String(numero), '', '', '']; });
      const marcados = gente.slice(0, pessoas);
      const laudo = t.conferir(linhas);
      const { quemRecebe } = pedaco(['quemRecebe'], { laudo, ordemDaDivisao: ordem,
        analistasMarcados: marcados.reduce((todos, nome) => Object.assign(todos, { [nome]: true }), {}) });
      const naTela = quemRecebe();
      const r = t.importar(linhas, { analistas: naTela.map((p) => p.nome), ordemDaDivisao: ordem });
      igual(quemLevou(r), naTela.map((p) => p.nome + ' ' + p.casos).join(', '), um.join(' · '));
    });
  });

  teste('a tela diz como a conta fecha: a sobra, a divisão exata, ninguém marcado e quem já tem dono', () => {
    const frase = (vaoEntrar, paraDividir, marcados) => pedaco(['mioloDaDivisao'], { laudo: { vaoEntrar, paraDividir,
      analistas: [{ nome: 'Ana', noMes: 4 }, { nome: 'Bruno', noMes: 1 }] }, ordemDaDivisao: 'menos',
    analistasMarcados: marcados, desenharQuemEstaFora: () => '' }).mioloDaDivisao();
    const dois = { Ana: true, Bruno: true };
    contem(frase(5, 5, dois), 'A sobra (1 caso) fica com quem começa: <strong>Bruno</strong>');
    contem(frase(5, 5, dois), '<b class="imp-leva" title="Casos deste lote">3</b><small>1 no mês</small>');
    verdadeiro(frase(4, 4, dois).indexOf('A sobra') < 0, 'divisão exata');
    contem(frase(5, 4, dois), '1 caso já traz o analista na planilha e fica com ele.');
    contem(frase(3, 0, dois), 'Nenhum caso para dividir. 3 casos já trazem o analista na planilha');
    contem(frase(5, 5, {}), 'Ninguém marcado: fica o analista que vier na planilha.');
  });

  /* ----------------------------------------------------------------------- */
  secao('A pessoa que trabalha em dois canais');

  const duasEquipes = () => sistema({ Ana: 'RET', Bruno: 'RET', Carla: 'RET+Mesa Diamante', Diego: 'Mesa Diamante' });

  teste('o cadastro guarda os canais na ordem deles, sem repetir, e a lista mostra os dois nomes', () => {
    const t = sistema();
    const id = t.cadastrar('Carla', 'Mesa Diamante+RET+Mesa Diamante');
    const carla = () => t.chamar('listarUsuarios()').find((u) => u.id === id);
    igual(carla().canalId, t.ret.id + ';' + t.mesa.id);
    igual(carla().canal, 'RET + Mesa Diamante');
    t.chamar('salvarUsuario')({ id, nome: 'Carla', email: t.email('Carla'), nivelAcessoId: t.operacao, canalId: t.mesa.id });
    igual(carla().canal, 'Mesa Diamante', 'voltou a um canal só');
  });

  teste('quebra de propósito: um canal que não existe, no meio dos que existem, é recusado', () => {
    const t = sistema({ Ana: 'RET' });
    contem(lanca(() => t.chamar('salvarUsuario')({ nome: 'X', email: 'x@exemplo.com', nivelAcessoId: t.operacao,
      canalId: t.ret.id + ';9999999999' })).message, 'não existe mais');
    igual(t.chamar('listarUsuarios()').filter((u) => u.nome === 'X').length, 0);
  });

  teste('ela aparece para receber lote nos dois, e em nenhum outro', () => {
    const t = duasEquipes();
    const quem = (canal) => t.chamar('opcoesDaImportacaoDeCasos')(canal.id).analistas.map((a) => a.nome).join();
    igual(quem(t.ret), 'Ana,Bruno,Carla');
    igual(quem(t.mesa), 'Carla,Diego');
    const vg = t.canais.find((c) => c.aba === 'BASE_VG');
    if (vg) igual(quem(vg), '');
    t.cadastrar('Eva', 'RET+Mesa Diamante', { disponibilidade: 'Férias' });
    igual(quem(t.ret), 'Ana,Bruno,Carla', 'férias tira dos dois');
    igual(quem(t.mesa), 'Carla,Diego');
  });

  /** A Operação com o alcance EQUIPE, e um caso de cada um em cada base. */
  function comEquipe() {
    const t = duasEquipes();
    const nivel = t.chamar('listarNiveisDeAcesso()').find((n) => n.nome === 'Operação');
    t.chamar('salvarNivelDeAcesso')(Object.assign({}, nivel, { escopo: 'EQUIPE', escopoNaProdutividade: 'EQUIPE' }));
    const nomes = ['Ana', 'Bruno', 'Carla', 'Diego'];
    t.naBase(nomes.map((nome, i) => caso(String(i + 1), hoje, { analista: nome, status: 'Não trabalhado' })));
    t.naBase(nomes.map((nome) => ({ Analista: nome, 'Data de entrada': hoje, Status: 'Em andamento' })), 'BASE_MESA');
    t.vejo = (nome, aba, regra) => comoUsuario(t.ambiente, t.email(nome), () => {
      const quem = t.chamar('usuarioAtual_()');
      const casos = t.chamar('lerRegistros_')(aba);
      const meus = regra === 'produtividade'
        ? t.chamar('alcanceDaProdutividade_')(casos, t.canais.find((c) => c.aba === aba), quem)
        : t.chamar('filtrarPeloAlcance_')(casos, aba, quem);
      return meus.map((c) => c.analista || c.Analista).sort().join();
    });
    return t;
  }

  teste('com o alcance EQUIPE, em cada base ela vê a equipe daquele canal — e não a soma das duas', () => {
    const t = comEquipe();
    ['trabalho', 'produtividade'].forEach((regra) => {
      igual(t.vejo('Carla', 'BASE_RET', regra), 'Ana,Bruno,Carla', regra + ' na RET');
      igual(t.vejo('Carla', 'BASE_MESA', regra), 'Carla,Diego', regra + ' na Mesa');
    });
  });

  teste('e quem é de um canal só vê os casos dela no canal dele', () => {
    const t = comEquipe();
    igual(t.vejo('Ana', 'BASE_RET'), 'Ana,Bruno,Carla');
    igual(t.vejo('Diego', 'BASE_MESA'), 'Carla,Diego');
    igual(t.vejo('Ana', 'BASE_MESA'), 'Ana,Bruno,Carla', 'numa base que não é dela, segue a equipe dela — como antes');
  });

  teste('desligada, ela sai das duas equipes', () => {
    const t = comEquipe();
    const carla = t.chamar('listarUsuarios()').find((u) => u.nome === 'Carla');
    t.chamar('desativarUsuario')(carla.id);
    igual(t.vejo('Ana', 'BASE_RET'), 'Ana,Bruno');
    igual(t.vejo('Diego', 'BASE_MESA'), 'Diego');
  });

  teste('a tela: um interruptor por canal, e o canal que ela não mostra continua marcado', () => {
    const tela = ler('Configuracoes.html');
    contem(tela, '<legend>Canais em que trabalha</legend>');
    contem(tela, 'canalId: canaisMarcadosDaPessoa(),');
    contem(tela, 'Outro canal (desligado, ou fora do seu acesso)');
    verdadeiro(tela.indexOf('caixaDeCanalDaPessoa') < 0, 'a lista de um canal só saiu');
  });

  teste('a tela manda para o cadastro TODOS os canais marcados, e desenha marcados os que a pessoa tem', () => {
    const tela = ler('Configuracoes.html');
    // As caixas como estão no painel; o navegador de mentira devolve só as marcadas, como o de verdade.
    const caixas = [['1', true], ['2', false], ['3', true]].map(([id, checked]) => ({ id: 'cfg-canal-da-pessoa-' + id, checked }));
    const documento = { querySelectorAll: (qual) => {
      igual(qual, '#cfg-canais-da-pessoa input:checked');
      return caixas.filter((c) => c.checked);
    } };
    const f = new Function('document', 'pacoteDoSistema', 'texto', 'acharNaLista', 'caixaDeMarcar',
      ['canaisMarcadosDaPessoa', 'idsDosCanais', 'caixaDosCanaisDaPessoa'].map((nome) => corpoDe(tela, nome)).join('\n')
      + '\nreturn { canaisMarcadosDaPessoa, caixaDosCanaisDaPessoa };')(documento,
      { canais: [{ id: 1, nome: 'RET' }, { id: 2, nome: 'Mesa Diamante' }] },
      (valor) => String(valor === undefined || valor === null ? '' : valor),
      (lista, id) => lista.find((um) => String(um.id) === String(id)),
      (nome, rotulo, marcado) => '[' + rotulo + (marcado ? ' x' : '') + ']');
    igual(f.canaisMarcadosDaPessoa(), '1;3');
    caixas.forEach((c) => { c.checked = false; });
    igual(f.canaisMarcadosDaPessoa(), '', 'nenhum marcado é quem administra');
    contem(f.caixaDosCanaisDaPessoa('1;2'), '[RET x][Mesa Diamante x]');
    contem(f.caixaDosCanaisDaPessoa('2'), '[RET][Mesa Diamante x]');
    contem(f.caixaDosCanaisDaPessoa('2;9'), '[RET][Mesa Diamante x][Outro canal (desligado, ou fora do seu acesso) x]');
    contem(f.caixaDosCanaisDaPessoa(''), '[RET][Mesa Diamante]');
  });

  /* ----------------------------------------------------------------------- */
  secao('As Propostas repetidas, excluídas em lote');

  /**
   * A base das repetidas, com um nome curto por caso: A1, A2 e A3 da proposta 1
   * (neste mês), B1 e B2 da 2, C1 (mês passado) e C2 da 3, D1 sozinha.
   * `t.marcar(['A2'])` devolve os casos como a TELA os mostrou.
   */
  function comAsRepetidas(mais) {
    const t = sistema({ Ana: 'RET' });
    const dia = (d, meses) => new Date(hoje.getFullYear(), hoje.getMonth() - (meses || 0), d, 10);
    const casos = Object.assign({ A1: ['1', dia(1), 'Retido'], A2: ['1', dia(2)], A3: ['1', dia(3)],
      B1: ['2', dia(4)], B2: ['2', dia(5)], C1: ['3', dia(5, 1)], C2: ['3', dia(6)], D1: ['4', dia(7)] }, mais || {});
    const nomes = Object.keys(casos);
    const gravados = t.naBase(nomes.map((nome) => caso(casos[nome][0], casos[nome][1], Object.assign({ analista: 'Ana',
      'nome do cliente': nome, status: casos[nome][2] === undefined ? 'Não trabalhado' : casos[nome][2] },
    casos[nome][3] || {}))));
    t.id = {};
    nomes.forEach((nome, i) => { t.id[nome] = gravados[i].__id; });
    t.ficaram = () => t.chamar('lerRegistros_')('BASE_RET').map((c) => c['nome do cliente']).join();
    t.mudar = (nome, campos) => t.chamar('atualizarRegistro_')('BASE_RET', t.id[nome], campos);
    t.naTela = (regra) => {
      const r = t.chamar('propostasRepetidas()');
      return (regra === 'mes' ? r.mesmoMes : r.qualquerMes)
        .reduce((todos, grupo) => todos.concat(grupo.casos), []);
    };
    t.marcar = (quais, regra) => {
      const lista = t.naTela(regra);
      return quais.map((nome) => {
        const um = lista.find((c) => c.id === t.id[nome]);
        return um ? { id: um.id, status: um.status, trabalho: um.trabalho } : { id: t.id[nome], status: '—', trabalho: '' };
      });
    };
    t.excluir = (marcados, regra) => t.chamar('excluirPropostasRepetidas')(marcados, regra || 'mes');
    t.trilha = (acao) => t.chamar('lerRegistros_')('AUDITORIA').filter((l) => l.Acao === acao);
    return t;
  }

  teste('cada caso diz se alguém já trabalhou nele: pelo status, pelo contato registrado, ou não', () => {
    const t = comAsRepetidas({
      A2: ['1', hoje, 'Não trabalhado', { 'tentativas de contato': '1ª tentativa' }],
      B1: ['2', hoje, ''], B2: ['2', hoje, '', { 'Data da primeira mudança de status': hoje }] });
    const ret = t.chamar('situacoesDoCanal_')(t.chamar('canalPeloId_')(t.ret.id));
    const carimbo = ret.find((s) => /1º contato/.test(s.nome)).colunaDeCarimbo;
    t.mudar('C2', { [carimbo]: hoje });
    const trabalho = {};
    t.naTela('qualquer').forEach((c) => { trabalho[Object.keys(t.id).find((n) => t.id[n] === c.id)] = c.trabalho; });
    igual(JSON.stringify(trabalho), JSON.stringify(Object.assign({}, trabalho, { A1: 'status', A2: 'registro', A3: '',
      B1: '', B2: 'registro', C1: '', C2: 'registro' })));
  });

  teste('o caso que foi a outro status e voltou ao inicial conta como trabalhado', () => {
    const t = comAsRepetidas();
    const mudar = (status) => t.chamar('alterarSituacaoDoCaso')(t.ret.id, t.id.B2, status, {});
    mudar('1º contato realizado');
    mudar('Não trabalhado');
    const b2 = t.naTela('mes').find((c) => c.id === t.id.B2);
    igual(b2.status, 'Não trabalhado');
    igual(b2.trabalho, 'registro');
  });

  teste('exclui de uma vez os marcados de várias propostas, e só eles', () => {
    const t = comAsRepetidas();
    const nova = t.excluir(t.marcar(['A2', 'A3', 'B1'], 'mes'), 'mes');
    igual(nova.excluidos, 3);
    igual(t.ficaram(), 'A1,B2,C1,C2,D1');
    igual(nova.totalMesmoMes + '/' + nova.totalQualquerMes, '0/1', 'a lista nova veio junto: sobrou a C, de meses diferentes');
  });

  teste('qualquer caso pode sair — até o mais antigo, e até um Retido —, desde que um fique', () => {
    const t = comAsRepetidas();
    igual(t.excluir(t.marcar(['A1', 'A2'], 'mes')).excluidos, 2);
    igual(t.excluir(t.marcar(['C1'], 'qualquer'), 'qualquer').excluidos, 1);
    igual(t.ficaram(), 'A3,B1,B2,C2,D1');
  });

  teste('a auditoria: o que havia em cada caso, quem ficou, e um resumo do lote', () => {
    const t = comAsRepetidas();
    t.excluir(t.marcar(['A1', 'A3', 'B2'], 'mes'));
    const cada = t.trilha('caso.excluir');
    igual(cada.map((l) => l.RegistroId).sort().join(), [t.id.A1, t.id.A3, t.id.B2].sort().join());
    const doA1 = cada.find((l) => l.RegistroId === t.id.A1).Detalhe;
    ['analista Ana', 'status Retido', 'proposta 7-1, repetida no mesmo mês: ficou o caso ' + t.id.A2]
      .forEach((pedaco) => contem(doA1, pedaco));
    const resumo = t.trilha('proposta.repetida.excluir');
    igual(resumo.length, 1);
    contem(resumo[0].Detalhe, '3 casos de 2 propostas repetidas no mesmo mês');
    igual(t.trilha('caso.excluir').length, 3, 'um por caso, e nenhum a mais');
  });

  teste('quebra de propósito: a proposta que ficaria sem nenhum caso recusa o lote inteiro', () => {
    const t = comAsRepetidas();
    contem(lanca(() => t.excluir(t.marcar(['A2', 'B1', 'B2'], 'mes'))).message,
      'A proposta 7-2 ficaria sem nenhum caso. Deixe pelo menos um desmarcado. Nada foi excluído.');
    igual(t.ficaram(), 'A1,A2,A3,B1,B2,C1,C2,D1');
    igual(t.trilha('caso.excluir').length, 0);
  });

  teste('quebra de propósito: a tela velha, a regra trocada e o caso que não se repete', () => {
    const t = comAsRepetidas();
    const antes = t.marcar(['A3', 'B2'], 'mes');
    t.excluir(t.marcar(['A3'], 'mes'));
    contem(lanca(() => t.excluir(antes)).message, 'o caso ' + t.id.A3 + ' não está mais entre as propostas repetidas');
    contem(lanca(() => t.excluir(t.marcar(['C2'], 'qualquer'), 'mes')).message, 'não está mais entre', 'a C repete em outro mês');
    contem(lanca(() => t.excluir(t.marcar(['C2', 'D1'], 'qualquer'), 'qualquer')).message, t.id.D1);
    contem(lanca(() => t.excluir([{ id: '9999999999' }, { id: '8888888888' }])).message, '2 dos casos marcados não estão');
    igual(t.ficaram(), 'A1,A2,B1,B2,C1,C2,D1', 'só saiu a primeira, a que estava certa');
  });

  teste('quebra de propósito: sem nada marcado, ou com a marca estragada', () => {
    const t = comAsRepetidas();
    [undefined, null, [], 'x', 5, {}, [null], [{}], [''], ['0000000003']].forEach((marca) => {
      contem(lanca(() => t.excluir(marca)).message, 'Marque pelo menos um caso para excluir.');
    });
    igual(t.ficaram().split(',').length, 8);
  });

  teste('quebra de propósito: o caso trabalhado depois que a tela abriu não sai junto', () => {
    const t = comAsRepetidas();
    let antes = t.marcar(['A2', 'B2'], 'mes');
    t.mudar('A2', { status: 'Retido' });
    contem(lanca(() => t.excluir(antes)).message, 'O caso ' + t.id.A2 + ' foi trabalhado depois que a tela abriu. Nada foi excluído.');
    antes = t.marcar(['A2', 'B2'], 'mes');
    t.mudar('B2', { 'tentativas de contato': '1ª tentativa' });
    contem(lanca(() => t.excluir(antes)).message, 'O caso ' + t.id.B2 + ' foi trabalhado', 'o status é o mesmo, o contato não');
    igual(t.ficaram().split(',').length, 8);
    igual(t.excluir(t.marcar(['A2', 'B2'], 'mes')).excluidos, 2, 'vendo a lista de agora, pode');
  });

  teste('quebra de propósito: e nem o que alguém salvou enquanto a exclusão esperava a vez', () => {
    const t = comAsRepetidas();
    const marcados = t.marcar(['A2', 'B2'], 'mes');
    const esperar = t.contexto.esperarATrava_;
    t.contexto.esperarATrava_ = (trava, ms) => {
      t.contexto.esperarATrava_ = esperar;
      t.mudar('B2', { status: 'Retido' });
      return esperar(trava, ms);
    };
    contem(lanca(() => t.excluir(marcados)).message, 'O caso ' + t.id.B2 + ' mudou agora há pouco: o status dele é Retido. Nada foi excluído.');
    igual(t.ficaram().split(',').length, 8);
    igual(t.trilha('caso.excluir').length, 0);
    igual(t.ambiente.travasSeguradas, 0, 'e a trava foi solta');
  });

  teste('quebra de propósito: nem o contato que alguém registrou nessa espera, sem mudar o status', () => {
    const t = comAsRepetidas();
    const marcados = t.marcar(['A2', 'B2'], 'mes');
    const esperar = t.contexto.esperarATrava_;
    t.contexto.esperarATrava_ = (trava, ms) => {
      t.contexto.esperarATrava_ = esperar;
      t.mudar('B2', { 'tentativas de contato': '1ª tentativa' });
      return esperar(trava, ms);
    };
    contem(lanca(() => t.excluir(marcados)).message,
      'O caso ' + t.id.B2 + ' mudou agora há pouco: o contato registrado nele mudou. Nada foi excluído.');
    igual(t.ficaram().split(',').length, 8);
    igual(t.excluir(t.marcar(['A2', 'B2'], 'mes')).excluidos, 2, 'vendo a lista de agora, pode');
  });

  /** `pares` propostas, cada uma com o original e a cópia intercalados: cada cópia é um pedaço. */
  function comMuitas(pares) {
    const mais = {};
    for (let i = 0; i < pares; i++) {
      mais['o' + i] = [String(1000 + i), noMes()];
      mais['c' + i] = [String(1000 + i), noMes()];
    }
    const t = comAsRepetidas(mais);
    t.copias = Array.from({ length: pares }, (_, i) => 'c' + i);
    t.esperasLongas = () => t.ambiente.esperasDaTrava.filter((ms) => ms === 25000).length;
    return t;
  }

  teste('120 cópias espalhadas saem em rodadas de 50 pedaços, e a trava é solta entre elas', () => {
    const t = comMuitas(120);
    const marcados = t.marcar(t.copias, 'mes');
    const antes = t.esperasLongas();
    igual(t.excluir(marcados).excluidos, 120);
    igual(t.esperasLongas() - antes, 3, 'três rodadas: 50, 50 e 20');
    igual(t.ambiente.travasSeguradas, 0);
    igual(t.ficaram(), 'A1,A2,A3,B1,B2,C1,C2,D1,' + Array.from({ length: 120 }, (_, i) => 'o' + i).join());
    igual(t.trilha('caso.excluir').length, 120);
  });

  teste('uma proposta com muitas cópias seguidas é um pedaço só', () => {
    const mais = {};
    for (let i = 0; i < 90; i++) mais['s' + i] = ['500', noMes()];
    const t = comAsRepetidas(mais);
    const antes = t.ambiente.esperasDaTrava.length;
    igual(t.excluir(t.marcar(Object.keys(mais).slice(1), 'mes')).excluidos, 89);
    igual(t.ambiente.esperasDaTrava.slice(antes).filter((ms) => ms === 25000).length, 1);
    igual(t.ficaram(), 'A1,A2,A3,B1,B2,C1,C2,D1,s0');
  });

  teste('quebra de propósito: a planilha ocupada — no começo nada sai; no meio, diz quantos já saíram', () => {
    const t = comMuitas(70);
    const marcados = t.marcar(t.copias, 'mes');
    const esperar = t.contexto.esperarATrava_;
    const ocuparNa = (rodada) => { let vez = 0; t.contexto.esperarATrava_ = (trava, ms) => (++vez < rodada) && esperar(trava, ms); };
    ocuparNa(1);
    igual(lanca(() => t.excluir(marcados)).message, 'A planilha está ocupada com outra gravação. Tente de novo.');
    igual(t.ficaram().split(',').length, 148);
    ocuparNa(2);
    contem(lanca(() => t.excluir(marcados)).message, '50 de 70 já saíram; os outros continuam lá.');
    t.contexto.esperarATrava_ = esperar;
    igual(t.ficaram().split(',').length, 98);
    igual(t.trilha('caso.excluir').length, 50, 'a auditoria tem os que saíram, e só eles');
    igual(t.excluir(t.marcar(t.copias.slice(0, 20), 'mes')).excluidos, 20, 'e o resto sai na segunda tentativa');
  });

  teste('quebra de propósito: se a auditoria não grava, nada é apagado', () => {
    const t = comAsRepetidas();
    const marcados = t.marcar(['A2', 'B2'], 'mes');
    t.contexto.inserirComATravaNaMao_ = () => { throw new Error('a AUDITORIA não aceitou a linha'); };
    contem(lanca(() => t.excluir(marcados)).message, 'a AUDITORIA não aceitou');
    igual(t.ficaram().split(',').length, 8);
    igual(t.ambiente.travasSeguradas, 0);
  });

  teste('quebra de propósito: o Id digitado à mão em duas linhas é recusado antes de apagar', () => {
    const t = comAsRepetidas();
    const marcados = t.marcar(['A2', 'B2'], 'mes');
    const base = t.chamar('estruturaDaAba_')('BASE_RET', true);
    const linha = t.chamar('lerRegistros_')('BASE_RET').find((c) => c['nome do cliente'] === 'D1').__linha;
    base.aba.getRange(linha, t.chamar('posicaoDaColuna_')(base, 'Id') + 1).setValue(t.id.A2);
    const recado = lanca(() => t.excluir(marcados)).message;
    contem(recado, 'O Id ' + t.id.A2 + ' aparece em mais de uma linha da aba "BASE_RET"');
    contem(recado, 'normalizarBase()');
    igual(t.ficaram().split(',').length, 8);
  });

  teste('só quem configura exclui, e o nível de Operação é recusado sem apagar nada', () => {
    const t = comAsRepetidas();
    const marcados = t.marcar(['A2'], 'mes');
    lanca(() => comoUsuario(t.ambiente, t.email('Ana'), () => t.excluir(marcados)));
    igual(t.ficaram().split(',').length, 8);
  });

  /** Um pedaço da tela de Configurações, com o estado dado: { funcoes, estado }. */
  function naTelaDasRepetidas(grupos, estado) {
    const tela = ler('Configuracoes.html');
    const tudo = Object.assign({ dados: { repetidas: { mesmoMes: grupos, qualquerMes: grupos } }, modoDasRepetidas: 'mes',
      marcasDasRepetidas: { mes: {}, qualquer: {} }, filtroDasRepetidas: { busca: '', analista: '', status: '' },
      avisos: [], escapar: (texto) => String(texto) }, estado || {});
    const nomes = ['acertarAsMarcas', 'gruposDasRepetidas', 'repetidaNoFiltro', 'repetidasAVista', 'copiasAVista',
      'repetidasMarcadas', 'marcarAsCopias', 'marcarUmaRepetida', 'oQueSaiComAsRepetidas', 'contado', 'acharNaLista', 'texto'];
    const funcoes = new Function(...Object.keys(tudo), nomes.map((n) => corpoDe(tela, n)).join('\n')
      + '\nfunction atualizarRepetidas() {}\nfunction avisar(recado) { avisos.push(recado); }'
      + '\nreturn {' + nomes.join() + '};')(...Object.values(tudo));
    return Object.assign({ marcados: () => funcoes.repetidasMarcadas().map((c) => c.id).join(), estado: tudo }, funcoes);
  }

  const umCaso = (id, status, trabalho, analista) => ({ id, status: status || 'Não trabalhado', trabalho: trabalho || '',
    analista: analista || 'Ana', recebido: '01/12/2026' });
  const DUAS = () => [
    { proposta: '7-111', casos: [umCaso('a1'), umCaso('a2'), umCaso('a3', 'Retido', 'status', 'Bruno')] },
    { proposta: '7-222', casos: [umCaso('b1', 'Retido', 'status'), umCaso('b2', '', 'registro', 'Bruno'), umCaso('b3')] }];

  teste('os atalhos marcam as cópias: todas, ou só as que ninguém trabalhou — a mais antiga fica', () => {
    const tela = naTelaDasRepetidas(DUAS());
    tela.marcarAsCopias(false);
    igual(tela.marcados(), 'a2,a3,b2,b3');
    tela.marcarAsCopias(true);
    igual(tela.marcados(), 'a2,b3', 'trocar de atalho desmarca as trabalhadas');
  });

  teste('o atalho olha só o que o filtro mostra, e não mexe no que está escondido', () => {
    const tela = naTelaDasRepetidas(DUAS());
    tela.marcarUmaRepetida('a2', true);
    tela.estado.filtroDasRepetidas.busca = '222';
    tela.marcarAsCopias(false);
    igual(tela.marcados(), 'a2,b2,b3');
    tela.estado.filtroDasRepetidas.busca = '';
    tela.estado.filtroDasRepetidas.analista = 'Bruno';
    igual(tela.copiasAVista(false).map((c) => c.id).join(), 'a3,b2', 'as cópias que estão com o Bruno');
  });

  teste('a busca acha a proposta com ou sem o traço, e o número do caso', () => {
    const tela = naTelaDasRepetidas(DUAS());
    const acha = (busca) => { tela.estado.filtroDasRepetidas.busca = busca;
      return tela.repetidasAVista().map((g) => g.proposta).join(); };
    igual(acha('7-111'), '7-111');
    igual(acha(' 7222 '), '7-222');
    igual(acha('b3'), '7-222');
    igual(acha(''), '7-111,7-222');
    igual(acha('999'), '');
  });

  teste('quebra de propósito: a última desmarcada da proposta não aceita a marca, e a tela diz por quê', () => {
    const tela = naTelaDasRepetidas(DUAS());
    ['a1', 'a3', 'a2'].forEach((id) => tela.marcarUmaRepetida(id, true));
    igual(tela.marcados(), 'a1,a3');
    contem(tela.estado.avisos.join(), 'A proposta 7-111 precisa ficar com um caso.');
    tela.marcarUmaRepetida('a1', false);
    tela.marcarUmaRepetida('a2', true);
    igual(tela.marcados(), 'a2,a3', 'desmarcando outra, pode');
  });

  teste('a lista nova: fica a marca de quem está igual; a de quem saiu ou foi trabalhado cai', () => {
    const tela = naTelaDasRepetidas(DUAS());
    tela.marcarAsCopias(false);
    const nova = DUAS();
    nova[0].casos[1] = umCaso('a2', 'Retido', 'status');
    nova[1].casos.splice(1, 1);
    tela.estado.dados.repetidas = { mesmoMes: nova, qualquerMes: [] };
    tela.acertarAsMarcas();
    igual(tela.marcados(), 'a3,b3', 'a2 virou Retido, b2 saiu da lista');
    // A proposta em que só sobraram os marcados: o mais antigo deles fica.
    tela.estado.dados.repetidas = { mesmoMes: [{ proposta: '7-111', casos: [umCaso('a3', 'Retido', 'status'), umCaso('b3')] }],
      qualquerMes: [] };
    tela.acertarAsMarcas();
    igual(tela.marcados(), 'b3');
  });

  teste('a confirmação conta os status, destaca o Retido e diz quantos já foram trabalhados', () => {
    const tela = naTelaDasRepetidas([]);
    const texto = tela.oQueSaiComAsRepetidas([umCaso('1'), umCaso('2'), umCaso('3', 'Retido', 'status'), umCaso('4', '—')]);
    contem(texto, 'Status dos marcados: <strong>2 Não trabalhado</strong>, <strong>1 Retido</strong>, <strong>1 sem status</strong>.');
    contem(texto, 'Um Retido sai daqui, e o valor retido dele deixa de contar');
    contem(texto, '1 já foi trabalhado.');
    const sem = tela.oQueSaiComAsRepetidas([umCaso('1'), umCaso('2')]);
    contem(sem, 'Nenhum Retido entre eles.');
    verdadeiro(sem.indexOf('config-aviso') < 0 && sem.indexOf('trabalhado.') < 0, 'sem alarme à toa');
    contem(tela.oQueSaiComAsRepetidas([umCaso('1')]), 'Não é um Retido.');
  });

  teste('a tela manda cada caso como o mostrou, sem pressa, e não oferece a exclusão de uma em uma', () => {
    const tela = ler('Configuracoes.html');
    contem(tela, "Servidor.chamarSemPressa('excluirPropostasRepetidas', casos.map(function (caso) {");
    contem(tela, 'return { id: caso.id, status: caso.status, trabalho: caso.trabalho };');
    verdadeiro(tela.indexOf('data-excluir-repetida') < 0, 'o botão por proposta saiu');
    contem(tela, 'Formulario.confirmarAtencao(');
  });

  /* ----------------------------------------------------------------------- */
  secao('O layout de Configurações');

  /** As regras da folha fora de @media: [{ seletor, propriedades }], na ordem. */
  function regrasDaFolha(css) {
    const regras = [];
    let i = 0;
    let inicio = 0;
    while (i < css.length) {
      if (css[i] !== '{') { i++; continue; }
      const seletor = css.slice(inicio, i).trim();
      if (seletor[0] === '@') {
        let abertas = 1;
        for (i++; abertas && i < css.length; i++) abertas += css[i] === '{' ? 1 : (css[i] === '}' ? -1 : 0);
      } else {
        const fim = css.indexOf('}', i);
        const propriedades = {};
        css.slice(i + 1, fim).split(';').forEach((linha) => {
          const dois = linha.indexOf(':');
          if (dois > 0) propriedades[linha.slice(0, dois).trim()] = linha.slice(dois + 1).trim();
        });
        seletor.split(',').forEach((um) => regras.push({ seletor: um.trim(), propriedades }));
        i = fim + 1;
      }
      inicio = i;
    }
    return regras;
  }

  const semComentarios = (texto) => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
  const folha = () => { const css = semComentarios(ler('Estilos.html')); return css.slice(css.indexOf('<style>') + 7, css.lastIndexOf('</style>')); };
  const brigas = (css) => {
    const vistos = {};
    const achadas = [];
    regrasDaFolha(css).forEach((regra) => {
      const antes = vistos[regra.seletor] = vistos[regra.seletor] || {};
      ['display', 'position', 'width', 'float', 'text-transform', 'grid-template-columns'].forEach((p) => {
        const valor = regra.propriedades[p];
        if (valor && antes[p] && antes[p] !== valor) achadas.push(regra.seletor + ' · ' + p + ': ' + antes[p] + ' → ' + valor);
        if (valor) antes[p] = valor;
      });
    });
    return achadas;
  };
  const semDono = (css, outros) => {
    const existem = {};
    (css.match(/--[a-z0-9-]+(?=\s*:)/g) || []).concat(outros).forEach((nome) => { existem[nome] = true; });
    return (css.match(/var\(--[a-z0-9-]+/g) || []).map((uso) => uso.slice(4)).filter((nome, i, todas) =>
      !existem[nome] && todas.indexOf(nome) === i);
  };

  teste('defeito achado: nenhuma regra da folha desmonta outra com o mesmo seletor', () => {
    igual(brigas(folha()).join(' | '), '', 'até a 2.05, o título das seções de campos desmontava as caixas de todas as telas');
    igual(brigas('.a { display: grid; } @media (x) { .a { display: block; } } .b, .a { display: flex; }').join(),
      '.a · display: grid → flex', 'e a conferência acha, quando existe');
  });

  teste('defeito achado: toda cor e medida que a folha usa existe', () => {
    // As duas que o JavaScript escreve: a altura da barra (Aplicacao) e a cor de cada operação (gráficos).
    const doJavaScript = ['--altura-da-barra-superior', '--cor-da-operacao'];
    doJavaScript.forEach((nome) => verdadeiro(fs.readdirSync(path.join(RAIZ, 'Front-End'))
      .some((arquivo) => arquivo !== 'Estilos.html' && ler(arquivo).indexOf(nome) >= 0), nome + ' vem do JavaScript'));
    igual(semDono(folha(), doJavaScript).join(), '');
    igual(semDono('.a { --b: 1; color: var(--b); top: var(--c, 2px); }', []).join(), '--c');
  });

  teste('Configurações não escreve "caso(s)", e tela nenhuma mostra o número de uma etapa', () => {
    const visivel = (arquivo) => semComentarios(ler(arquivo)).replace(/(^|\s)\/\/ .*$/gm, '');
    igual((visivel('Configuracoes.html').match(/[a-zà-ú]\((?:s|es|a|as|ões)\)/gi) || []).join(), '');
    fs.readdirSync(path.join(RAIZ, 'Front-End')).forEach((arquivo) => {
      igual((visivel(arquivo).match(/.{0,40}\bEtapa \d+.{0,20}/g) || []).join(' | '), '', arquivo);
    });
  });

  teste('o plural certo, e o nome no lugar do código', () => {
    const tela = ler('Configuracoes.html');
    const { contado, nomeDoCodigo } = new Function(['contado', 'nomeDoCodigo', 'texto'].map((n) => corpoDe(tela, n)).join('\n')
      + '\n' + /  var NOMES_DOS_CODIGOS = \{[\s\S]*?\};/.exec(tela)[0] + '\nreturn { contado, nomeDoCodigo };')();
    igual([0, 1, 2, 1234, undefined, '1'].map((n) => contado(n, 'caso', 'casos')).join(), '0 casos,1 caso,2 casos,1.234 casos,0 casos,1 caso');
    igual(['criar', 'PROPRIOS', 'EQUIPE', '', null].map(nomeDoCodigo).join(), 'Criar,Próprios,Equipe,,');
    // Tudo o que o servidor manda em código tem um nome: um tipo novo, escrito_assim ouAssim, reprova aqui.
    const t = sistema();
    const codigos = t.chamar('Object.keys(RECC_DO_CAMPO_PARA_O_DADO)').concat(t.chamar('RECC_TONS'));
    verdadeiro(codigos.length > 15, 'os tipos de campo e os tons');
    codigos.forEach((codigo) => {
      const nome = nomeDoCodigo(codigo);
      verdadeiro(/^[A-ZÀ-Ú][a-zà-ú -]+$/.test(nome), codigo + ' aparece como "' + nome + '"');
      if (/[a-z][A-Z]|_/.test(codigo)) verdadeiro(nome.indexOf(' ') > 0, codigo + ' aparece como "' + nome + '"');
    });
  });

  teste('as caixas de marcar são o interruptor do sistema, e as abas de Painéis têm cada uma o seu título', () => {
    const tela = ler('Configuracoes.html');
    contem(tela, "abaDosPaineis === 'cardsDoTrabalho' ? 'Cards do ' + nomeDaTela('trabalho', 'Trabalho')");
    contem(tela, ": 'Cartões da ' + nomeDaTela('produtividade', 'Produtividade RECC');");
    // Toda caixa de marcar das Configurações está num .config-chave (ou é a marca da tabela das repetidas).
    const caixas = tela.split('type="checkbox"').slice(0, -1).map((antes) => antes.slice(-420));
    verdadeiro(caixas.length >= 5, 'achou as caixas: ' + caixas.length);
    caixas.forEach((antes) => verdadeiro(/config-chave|rep-marca/.test(antes), 'sem o interruptor: ' + antes.slice(-160)));
    contem(ler('Estilos.html'), '.config .config-chave input[type="checkbox"]');
  });

  teste('defeito achado: as cores do card numa linha só, e a palavra "Cor" não troca a cor', () => {
    // O <label> aciona o primeiro controle de dentro dele: clicar em "Cor" escolhia Neutro.
    contem(ler('Configuracoes.html'), '<div class="config-campo"><span>Cor</span>');
    const linha = regrasDaFolha(folha()).filter((regra) => regra.seletor === '.tira-de-tons')[0].propriedades;
    igual(linha['grid-template-columns'], 'repeat(' + sistema().chamar('RECC_TONS').length + ', minmax(0, 34px))',
      'um lugar na linha para cada tom que o servidor oferece');
  });

  teste('defeito achado: enquanto a seção carrega, não sobra um quadro em branco à direita', () => {
    contem(corpoDe(ler('Configuracoes.html'), 'aguarde'), "elemento('config-painel').innerHTML = '';");
    igual(regrasDaFolha(folha()).filter((regra) => regra.seletor === '.config-painel:empty')
      .map((regra) => regra.propriedades.visibility).join(), 'hidden');
  });

  teste('a versão é a 2.06 ou mais nova', () => {
    const numero = carregar('primeiro.adm@exemplo.com').chamar('RECC_VERSAO').numero;
    verdadeiro(Number(numero) >= 2.06, 'versão ' + numero);
  });
}

module.exports = { rodarTestesDa206, sistema };
