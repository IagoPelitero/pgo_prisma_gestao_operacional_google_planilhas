/**
 * ============================================================================
 * Prisma — testes-207.js · o produto pelo nome e várias colunas num campo só
 * ============================================================================
 * Dois relatos do PO (24/12), aprovados com as imagens (1a 2a 3a 4a 5a):
 *
 *  - "o filtro por produto não está funcionando e acredito que seja porque o
 *    código venha na frente": a planilha guarda o código numa coluna e o nome em
 *    outra, e a opção "1101 - VIDA INDIVIDUAL" não existia em nenhuma. Agora o
 *    produto se compara pelo nome — nos filtros, no relatório, nas Análises e nas
 *    regras (o campo que só aparece com certo produto, o prazo que para com ele);
 *  - "escolhi telefone residencial, solicitante e id do contato para a descrição,
 *    deve vir todos, não o último escolhido": várias colunas da origem para a
 *    mesma coluna do Prisma.
 *
 * E o que entrou junto: a lista do último filtro dentro da tela e a seção Painéis
 * na largura toda.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { carregar, secao, teste, igual, verdadeiro, contem } = require('./ferramentas');
const { pedaco, corpoDe } = require('./testes-importacao-em-passos');
const { sistema } = require('./testes-206');

const RAIZ = path.join(__dirname, '..', '..');
const ler = (nome, pasta) => fs.readFileSync(path.join(RAIZ, pasta || 'Front-End', nome), 'utf8');

const R = 'data de recepção do protocolo';
const INDIVIDUAL = 'VIDA INDIVIDUAL';
/** O mesmo produto dos cinco jeitos em que a planilha o tem; um outro, um fora da lista e um caso sem produto. */
const PRODUTOS = [['1101', INDIVIDUAL], ['1101', 'Vida Individual'], ['', INDIVIDUAL], ['1101', ''],
  ['', '1101 - ' + INDIVIDUAL], ['1102', 'VIDA EM GRUPO'], ['', 'SEGURO ANTIGO'], ['', '']];

const caso = (nome, mais) => Object.assign({ [R]: new Date(), status: 'Retido', analista: 'Ana',
  'nome do cliente': nome }, mais || {});

/** A RET com os oito casos em cada sub-aba do Trabalho (Retido e Pendente). */
function comProdutos() {
  const t = sistema({ Ana: 'RET' });
  t.naBase(['Retido', 'Pendente'].reduce((todos, status) => todos.concat(PRODUTOS.map((p, i) =>
    caso(status + ' ' + (i + 1), { status, 'cod produto': p[0], produto: p[1] }))), []));
  t.trabalho = (filtros, subAba) => t.chamar('resumoDoCanal')(t.ret.id, filtros || {}, null, 50, false, subAba);
  t.filtro = (resposta) => (resposta || t.trabalho({}, 1)).filtrosDisponiveis.find((f) => /produto/i.test(f.rotulo));
  t.por = (valores) => ({ [t.filtro().chave]: valores });
  t.relatorio = (mais) => t.chamar('relatorioDeCasos')(t.ret.id, Object.assign({ colunas: ['nome do cliente', 'produto'],
    periodo: { tipo: 'mes' }, soConferir: true }, mais));
  t.analise = (nome, filtros) => t.chamar('salvarAnalise')({ nome, canalId: t.ret.id, colunas: '', filtros, dias: 0 });
  return t;
}

/** A regra "este campo só aparece com o produto 1101" no campo `contato` da RET. */
function comCampoDoProduto() {
  const t = sistema({ Ana: 'RET' });
  const campos = () => t.chamar('lerRegistros_')('CAMPOS').filter((c) => c.Aba === 'BASE_RET');
  const chaveDe = (cabecalho) => campos().find((c) => c.Cabecalho === cabecalho).ChaveTecnica;
  const contato = campos().find((c) => c.Cabecalho === 'contato');
  t.regra = (mais) => t.chamar('salvarCampo')(Object.assign({ id: contato.Id, rotulo: contato.Rotulo || 'Contato',
    tipo: 'texto', secao: contato.Secao, ativo: true,
    mostrarSe: { campo: 'codproduto', valores: ['1101 - ' + INDIVIDUAL] } }, mais || {}));
  t.regra();
  t.naBase([caso('Teste', { status: 'Não trabalhado', 'cod produto': '1101', produto: INDIVIDUAL, contato: 'de antes' })]);
  t.linha = () => t.chamar('lerRegistros_')('BASE_RET').find((c) => c['nome do cliente'] === 'Teste');
  t.editar = (valores) => t.chamar('editarCaso')(t.ret.id, t.linha().id, Object.assign({
    [chaveDe('nome do cliente')]: 'Teste', [chaveDe('status')]: 'Não trabalhado' }, valores));
  t.contato = contato.ChaveTecnica;
  return t;
}

/** O prazo da RET parado pelo produto: "Retido" só encerra quando o produto for o 1101. */
function comPrazoDoProduto() {
  const t = sistema({ Ana: 'RET' });
  const a = t.chamar('listarSinalizadores')().find((s) => String(s.canalId) === String(t.ret.id));
  t.chamar('salvarSinalizador')(Object.assign({}, a, { statusComCondicao: 'Retido', colunaDaCondicao: 'cod produto',
    valoresDaCondicao: ['1101 - ' + INDIVIDUAL], colunaDaDataDaCondicao: 'Data do status proposta' }));
  t.condicao = () => t.chamar('condicoesDeParadaDoCanal_')(t.ret)[0];
  return t;
}

const colado = (linhas) => ({ tipo: 'colado', texto: linhas.map((l) => l.join('\t')).join('\n') });
/** Importa uma planilha colada, com cada coluna indo para onde `para` diz: o laudo e o caso que ficou na planilha. */
function importar(cabecalho, linhas, para, mais) {
  const t = sistema({ Ana: 'RET' });
  const pedido = t.pedido([], Object.assign({ colunaQueIdentifica: '', fonte: colado([cabecalho].concat(linhas)),
    dePara: cabecalho.map((daFonte, i) => ({ daFonte, paraAColuna: para[i] || '' })) }, mais || {}));
  const laudo = t.chamar('conferirImportacaoDeCasos')(t.ret.id, pedido);
  t.chamar('importarCasos')(t.ret.id, pedido);
  return { t, laudo, casos: t.chamar('lerRegistros_')('BASE_RET') };
}
const DESCRICAO = 'descrição';
const FONES = 'telefones de contato';

function rodarTestesDa207() {
  console.log('\nEtapa 107: o produto pelo nome, e várias colunas da origem num campo só');

  /* ----------------------------------------------------------------------- */
  secao('O filtro por produto');

  teste('defeito relatado: escolher o produto no Trabalho traz os casos dele, de qualquer jeito que a planilha o tenha', () => {
    const t = comProdutos();
    // A base grande, como a do PO, é lida só nas colunas que o Trabalho usa; a pequena, inteira. As duas têm de achar.
    ['leve', 'linhas'].forEach((leitura) => {
      t.chamar('(function (qual) { RECC_LEITURA_DA_SUB_ABA = qual; })')(leitura);
      [1, 2].forEach((subAba) => {
        const onde = 'leitura ' + leitura + ', sub-aba ' + subAba;
        igual(t.trabalho(t.por([INDIVIDUAL]), subAba).fila.length, 5,
          onde + ': os dois campos, só o nome, só o código e os dois na coluna do nome');
        igual(t.trabalho(t.por(['VIDA EM GRUPO']), subAba).fila.length, 1, onde);
        igual(t.trabalho(t.por([INDIVIDUAL, 'VIDA EM GRUPO']), subAba).fila.length, 6, onde + ': duas opções somam');
      });
    });
  });

  teste('as opções são os nomes, sem o código, com quantos casos cada uma tem', () => {
    const t = comProdutos();
    const filtro = t.filtro();
    igual(filtro.rotulo, 'Produto');
    igual(filtro.opcoes.map((o) => o.rotulo + ' ' + o.quantos).join(' | '), 'VIDA INDIVIDUAL 5 | VIDA EM GRUPO 1 | '
      + 'PRESTAMISTA 0 | ACIDENTES PESSOAIS 0 | SEGURO ANTIGO 1', 'o que só está na planilha vem no fim');
    verdadeiro(filtro.opcoes.every((o) => !/\d{4}/.test(o.valor + o.rotulo)), 'nenhuma opção com o código');
  });

  teste('o produto que está na planilha e não está na lista também filtra', () => {
    const t = comProdutos();
    const r = t.trabalho(t.por(['SEGURO ANTIGO']), 1);
    igual(r.fila.length, 1);
    igual(t.filtro(r).opcoes.find((o) => o.valor === 'SEGURO ANTIGO').quantos, 1, 'e continua na lista depois de marcado');
    igual(t.chamar('produtividadeDaEquipe')(t.ret.id, t.por(['SEGURO ANTIGO']), null).total, 2, 'na Produtividade também');
  });

  teste('o filtro do produto soma com os outros filtros da tela', () => {
    const t = comProdutos();
    const status = t.chamar('produtividadeDaEquipe')(t.ret.id, {}, null).filtrosDisponiveis.find((f) => f.rotulo === 'Status');
    const juntos = Object.assign(t.por([INDIVIDUAL]), { [status.chave]: ['Retido'] });
    igual(t.chamar('produtividadeDaEquipe')(t.ret.id, juntos, null).total, 5, 'os retidos deste produto');
    igual(t.chamar('produtividadeDaEquipe')(t.ret.id, t.por([INDIVIDUAL]), null).total, 10);
  });

  teste('dois códigos com o mesmo nome são uma opção só, e ela traz os dois', () => {
    const t = sistema({ Ana: 'RET' });
    const lista = t.chamar('lerRegistros_')('CATALOGO').filter((i) => i.Tipo === 'PRODUTO');
    const modelo = lista.find((i) => /INDIVIDUAL/.test(i.Nome));
    t.chamar('inserirRegistro_')('CATALOGO', Object.assign({}, modelo, { Id: '', id: '', __id: undefined,
      Codigo: '2101', Nome: String(modelo.Nome).replace('1101', '2101'), Ordem: 99 }));
    t.chamar('esquecerCacheDaConfiguracao_()');
    t.naBase(['1101', '2101'].map((codigo) => caso('Código ' + codigo, { status: 'Pendente', 'cod produto': codigo })));
    const lido = t.chamar('resumoDoCanal')(t.ret.id, {}, null, 50, false, 1);
    const filtro = lido.filtrosDisponiveis.find((f) => f.rotulo === 'Produto');
    const iguais = filtro.opcoes.filter((o) => o.valor === INDIVIDUAL);
    igual(iguais.length, 1, filtro.opcoes.map((o) => o.valor).join(' | '));
    igual(iguais[0].quantos, 2);
    igual(t.chamar('resumoDoCanal')(t.ret.id, { [filtro.chave]: [INDIVIDUAL] }, null, 50, false, 1).fila.length, 2);
  });

  teste('o código sai só do filtro: o cadastro e o "Trabalhar no caso" continuam com "1101 - VIDA INDIVIDUAL"', () => {
    const t = comProdutos();
    const campo = t.chamar('formularioDoCanal')(t.ret.id).secoes.reduce((todos, s) => todos.concat(s.campos), [])
      .find((c) => c.chave === 'codproduto');
    igual(campo.opcoes[0].valor, '1101 - ' + INDIVIDUAL);
    const id = t.chamar('lerRegistros_')('BASE_RET')[0].id;
    igual(t.chamar('casoParaEditar')(t.ret.id, id).valores.codproduto, '1101 - ' + INDIVIDUAL);
  });

  teste('o campo Oculto para o nível não vira filtro, e os filtros das outras colunas não mudam', () => {
    const t = comProdutos();
    const outros = t.trabalho({}, 1).filtrosDisponiveis.filter((f) => f.rotulo !== 'Produto');
    verdadeiro(outros.length >= 3 && outros.every((f) => Object.keys(f).join() === 'chave,cabecalho,rotulo,opcoes'),
      'a resposta para a tela tem o mesmo formato de antes');
    igual(Object.keys(t.filtro()).join(), 'chave,cabecalho,rotulo,opcoes', 'o do produto também');
    const quem = t.chamar('exigirTela_')('trabalho');
    const semOProduto = Object.assign({}, quem, { permissoes: Object.assign({}, quem.permissoes, {
      campos: Object.assign({}, quem.permissoes.campos, { codproduto: 'oculto' }) }) });
    const doNivel = (um) => t.chamar('filtrosDoCanal_')(t.ret, um).filter((f) => f.rotulo === 'Produto').length;
    igual(doNivel(quem) + ' e ' + doNivel(semOProduto), '1 e 0');
  });

  /* ----------------------------------------------------------------------- */
  secao('O produto na Produtividade, no relatório e nas Análises');

  teste('Produtividade RECC: o filtro por produto conta os casos dele', () => {
    const t = comProdutos();
    igual(t.chamar('produtividadeDaEquipe')(t.ret.id, {}, null).total, 16);
    igual(t.chamar('produtividadeDaEquipe')(t.ret.id, t.por([INDIVIDUAL]), null).total, 10);
  });

  teste('o valor retido acumulado e a lista que abre no Prêmio retido seguem o filtro do produto', () => {
    const t = sistema({ Ana: 'RET' });
    t.naBase(PRODUTOS.map((p, i) => caso('Retido ' + i, { 'cod produto': p[0], produto: p[1],
      'valor do prêmio retido': 100, 'Data reteve': new Date() })));
    const painel = (filtros) => t.chamar('produtividadeDaEquipe')(t.ret.id, filtros, null);
    const doProduto = { [painel({}).filtrosDisponiveis.find((f) => f.rotulo === 'Produto').chave]: [INDIVIDUAL] };
    igual([{}, doProduto].map((filtros) => painel(filtros).retidoAcumulado.meses[2].total).join(' e '), '800 e 500');
    igual(t.chamar('detalharComponente')(t.ret.id, t.chamar('RECC_DETALHE_DO_PREMIO_RETIDO'), '', doProduto, null).total, 5,
      'a lista tem os mesmos casos que a barra soma');
  });

  teste('o relatório "o que está filtrado" exporta os casos do produto e diz qual foi', () => {
    const t = comProdutos();
    const r = t.relatorio({ relatorio: 'filtrado', filtros: t.por([INDIVIDUAL]) });
    igual(r.quantos, 10);
    igual(r.descricao, 'Produto: VIDA INDIVIDUAL');
    const antigo = t.relatorio({ relatorio: 'filtrado', filtros: t.por(['SEGURO ANTIGO', INDIVIDUAL]) });
    igual(antigo.quantos, 12);
    igual(antigo.descricao, 'Produto: VIDA INDIVIDUAL, SEGURO ANTIGO', 'o que não está na lista também é dito');
  });

  teste('o relatório "por uma coluna" oferece o produto pelo nome e exporta', () => {
    const t = comProdutos();
    const lista = t.chamar('opcoesDoRelatorio')(t.ret.id).listas.find((l) => /produto/i.test(l.rotulo));
    igual(lista.rotulo + ': ' + lista.opcoes[0].valor, 'Produto: VIDA INDIVIDUAL');
    const r = t.relatorio({ relatorio: 'coluna', coluna: lista.cabecalho, valores: [INDIVIDUAL] });
    igual(r.quantos, 10);
    igual(r.descricao, 'Produto: VIDA INDIVIDUAL');
  });

  teste('Análises: a receita nova filtra pelo nome; a montada antes, com o código, continua valendo', () => {
    const t = comProdutos();
    let feitas = 0;
    const linhas = (filtros) => t.chamar('gerarAnalise')(t.analise('Receita_' + (++feitas), filtros)).linhas;
    const oferecido = t.chamar('filtrosPossiveisDaAnalise_')(t.ret).find((f) => /produto/i.test(f.rotulo));
    igual(linhas([{ coluna: oferecido.cabecalho, valor: oferecido.opcoes[0].valor }]), 10);
    igual(linhas([{ coluna: 'cod produto', valor: '1101 - ' + INDIVIDUAL }]), 10, 'a receita antiga, que não trazia nada');
    igual(linhas([{ coluna: 'cod produto', valor: '1101' }]), 10, 'a escrita direto na planilha, só com o código');
    igual(linhas([{ coluna: 'status', valor: 'Retido' }]), 8, 'e as outras colunas, como antes');
  });

  teste('Análises: abrir e salvar a receita antiga não perde o filtro do produto', () => {
    const t = comProdutos();
    t.analise('Antiga', [{ coluna: 'cod produto', valor: '1101 - ' + INDIVIDUAL }]);
    const aberta = t.chamar('listarAnalises')().find((a) => a.nome === 'Antiga');
    igual(JSON.stringify(aberta.filtros), JSON.stringify([{ coluna: 'produto', valor: INDIVIDUAL }]));
    const oferecido = t.chamar('filtrosPossiveisDaAnalise_')(t.ret).find((f) => f.cabecalho === aberta.filtros[0].coluna);
    verdadeiro(oferecido.opcoes.some((o) => o.valor === aberta.filtros[0].valor), 'a tela acha a opção marcada');
  });

  /* ----------------------------------------------------------------------- */
  secao('As regras com o produto');

  teste('defeito achado: o campo que só aparece com um produto guarda o que foi digitado', () => {
    const t = comCampoDoProduto();
    t.editar({ [t.contato]: 'digitado agora' });
    igual(t.linha().contato, 'digitado agora', 'o produto do caso é o da regra: antes, o servidor não o reconhecia');
  });

  teste('trocar o produto apaga o campo que some, e voltar a ele não apaga nada', () => {
    const t = comCampoDoProduto();
    t.editar({ codproduto: '1101 - ' + INDIVIDUAL });
    igual(t.linha().contato, 'de antes', 'o mesmo produto, reescrito: nada muda');
    t.editar({ codproduto: '1102 - VIDA EM GRUPO' });
    igual(t.linha().produto, 'VIDA EM GRUPO');
    igual(t.linha().contato, '', 'o campo não existe para este produto');
  });

  teste('o campo obrigatório com um produto é cobrado no caso que já tem esse produto', () => {
    const t = comCampoDoProduto();
    t.regra({ obrigatorio: true });
    let recusa = '';
    try { t.editar({ [t.contato]: '' }); } catch (erro) { recusa = erro.message; }
    verdadeiro(recusa !== '', 'salvar em branco é recusado');
    igual(t.linha().contato, 'de antes');
  });

  teste('defeito achado: o prazo que para com um produto para, de qualquer jeito que a planilha o tenha', () => {
    const t = comPrazoDoProduto();
    const para = (p) => t.chamar('condicaoDeParadaCumprida_')(t.condicao(), { 'cod produto': p[0], produto: p[1] });
    igual(PRODUTOS.map(para).join(), 'true,true,true,true,true,false,false,false');
  });

  teste('a data em que o prazo parou se grava quando o produto passa a ser o da regra, e sai quando deixa de ser', () => {
    const t = comPrazoDoProduto();
    const quando = 'Data do status proposta';
    const gravar = (antes, agora) => {
      const paraGravar = Object.assign({}, agora);
      t.chamar('carimbarAParadaDoPrazo_')(t.ret, antes, paraGravar);
      return !Object.prototype.hasOwnProperty.call(paraGravar, quando) ? 'não mexe' : (paraGravar[quando] ? 'grava' : 'apaga');
    };
    const um = { 'cod produto': '1101', produto: INDIVIDUAL };
    const outro = { 'cod produto': '1102', produto: 'VIDA EM GRUPO' };
    igual([gravar(outro, um), gravar(um, outro), gravar(um, Object.assign({}, um))].join(' | '), 'grava | apaga | não mexe');
  });

  teste('o aviso de prazo não chama de "perto de vencer" o caso que o produto já parou, nem lê a linha dele', () => {
    const t = comPrazoDoProduto();
    const atras = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); d.setHours(10, 0, 0, 0); return d; };
    // Um caso de cada produto começado em cada um dos últimos 14 dias: em qualquer dia, algum está no amarelo.
    for (let dia = 0; dia < 14; dia++) {
      t.naBase(PRODUTOS.map((p, i) => caso('Produto ' + i, { 'cod produto': p[0], produto: p[1], [R]: atras(30),
        'Data da primeira mudança de status': atras(dia), 'Data do status proposta': i < 5 ? atras(1) : '' })));
    }
    const canal = t.chamar('canalPeloId_')(t.ret.id);
    const amarelos = t.chamar('casosPertoDeVencer_')(t.chamar('lerRegistros_')('BASE_RET'), canal);
    igual(amarelos.map((c) => c['nome do cliente']).filter((nome, i, todos) => todos.indexOf(nome) === i).sort().join(),
      'Produto 5,Produto 6,Produto 7', 'os cinco do produto da regra já pararam');
    const ids = (lista) => lista.map((c) => c.__id).sort().join();
    igual(ids(t.chamar('casosAbertosDaPlanilha_')(canal, true)), ids(amarelos), 'e só os do amarelo foram lidos inteiros');
  });

  /* ----------------------------------------------------------------------- */
  secao('Importação: várias colunas da origem para o mesmo campo');

  const TRES = ['nome do cliente', 'Telefone residencial', 'Solicitante', 'Id do contato'];
  const NA_DESCRICAO = ['nome do cliente', DESCRICAO, DESCRICAO, DESCRICAO];

  teste('defeito relatado: telefone, solicitante e id do contato na descrição — vêm os três, um por linha', () => {
    const { laudo, casos } = importar(TRES, [['Maria', '1133334444', 'José Souza', '987']], NA_DESCRICAO);
    const esperado = 'Telefone residencial: 1133334444\nSolicitante: José Souza\nId do contato: 987';
    igual(casos[0][DESCRICAO], esperado);
    igual(laudo.amostra[0][DESCRICAO], esperado, 'a conferência mostra o mesmo, antes de importar');
  });

  teste('a coluna em branco na linha não deixa rastro, e a linha sem nenhuma fica sem descrição', () => {
    const { casos } = importar(TRES, [['Maria', '1133334444', '  ', '987'], ['João', '', 'Ana Lima', ''], ['Rui', '', '', '']],
      NA_DESCRICAO);
    igual(casos.map((c) => c[DESCRICAO]).join(' | '),
      'Telefone residencial: 1133334444\nId do contato: 987 | Solicitante: Ana Lima | ');
  });

  teste('uma coluna só: o texto entra como veio, sem o nome na frente', () => {
    const { casos } = importar(TRES, [['Maria', '1133334444', 'José Souza', '987']], ['nome do cliente', '', DESCRICAO, '']);
    igual(casos[0][DESCRICAO], 'José Souza');
  });

  teste('telefones: todos, separados por ponto e vírgula, sem repetir, e o DDD solto gruda no número', () => {
    const t = sistema();
    const juntos = t.chamar('telefonesJuntos_');
    igual(juntos(['(11) 3333-4444', '11988887777', '1133334444']), '1133334444;11988887777');
    igual(juntos(['11', '988887777', '1133334444']), '11988887777;1133334444');
    igual(juntos(['11', '1133334444']), '1133334444', 'o número que já tem DDD fica como está');
    const { laudo, casos } = importar(['nome do cliente', 'DDD', 'Residencial', 'Celular'],
      [['Maria', '11', '3333-4444', '(11) 98888-7777']], ['nome do cliente', FONES, FONES, FONES]);
    igual([laudo.amostra[0][FONES], casos[0][FONES]].join(' | '), '1133334444;11988887777 | 1133334444;11988887777',
      'na conferência e na planilha');
  });

  teste('texto curto (nome, e-mail): todas, separadas por barra, e o valor repetido entra uma vez', () => {
    const { casos } = importar(['Segurado', 'E-mail 1', 'E-mail 2', 'E-mail 3'],
      [['Maria', 'maria@exemplo.com', 'MARIA@exemplo.com', 'maria@empresa.com']],
      ['nome do cliente', 'e-mail', 'e-mail', 'e-mail']);
    igual(casos[0]['e-mail'], 'maria@exemplo.com / maria@empresa.com');
  });

  teste('onde só cabe um valor, fica a primeira coluna preenchida, e nada se mistura', () => {
    const { casos } = importar(['nome do cliente', 'CPF', 'CPF do titular', 'Valor', 'Prêmio', 'Produto', 'Outro produto'],
      [['Maria', '10000000001', '20000000002', '100,00', '250,00', 'PRESTAMISTA', INDIVIDUAL],
        ['João', '', '20000000002', '', '250,00', '', INDIVIDUAL]],
      ['nome do cliente', 'CPF', 'CPF', 'valor do prêmio', 'valor do prêmio', 'produto', 'produto']);
    igual(casos.map((c) => [c.CPF, c['valor do prêmio'], c.produto].join(' ')).join(' | '),
      '10000000001 100 PRESTAMISTA | 20000000002 250 VIDA INDIVIDUAL');
  });

  teste('o jeito de cada coluna: o texto longo em linhas, e o que é número, data, lista ou código com um valor só', () => {
    const t = sistema();
    const jeitos = t.chamar('opcoesDaImportacaoDeCasos')(t.ret.id).comoJuntam;
    const n = t.chamar('normalizarParaComparar_');
    const de = (colunas) => colunas.map((c) => jeitos[n(c)]).filter((j, i, todos) => todos.indexOf(j) === i).join();
    igual(de([DESCRICAO]), 'linhas');
    igual(de([FONES]), 'telefones');
    igual(de(['nome do cliente', 'e-mail']), 'barra');
    igual(de(['CPF', 'número da proposta', 'Código origem da proposta', 'status', R, 'valor do prêmio', 'cod produto',
      'produto', 'analista', 'canal']), 'primeira');
    igual(t.chamar('opcoesDaImportacaoDeCasos')(t.mesa.id).comoJuntam[n('SUSEP')], 'primeira', 'a SUSEP da Mesa também');
  });

  teste('duas colunas com o mesmo nome: cada uma segue a sua escolha', () => {
    const cabecalho = ['nome do cliente', 'Contato', 'Contato'];
    const uma = importar(cabecalho, [['Maria', 'o primeiro', 'o segundo']], ['nome do cliente', '', DESCRICAO]);
    igual(uma.casos[0][DESCRICAO], 'o segundo', '"não trazer" na primeira, e só a segunda entra');
    const outra = importar(cabecalho, [['Maria', 'o primeiro', 'o segundo']], ['nome do cliente', DESCRICAO, '']);
    igual(outra.casos[0][DESCRICAO], 'o primeiro');
    const separadas = importar(cabecalho, [['Maria', 'o primeiro', 'maria@exemplo.com']], ['nome do cliente', DESCRICAO, 'e-mail']);
    igual(separadas.casos[0][DESCRICAO] + ' | ' + separadas.casos[0]['e-mail'], 'o primeiro | maria@exemplo.com');
    const juntas = importar(cabecalho, [['Maria', 'o primeiro', 'o segundo']], ['nome do cliente', DESCRICAO, DESCRICAO]);
    igual(juntas.casos[0][DESCRICAO], 'Contato: o primeiro\nContato: o segundo');
  });

  teste('o de-para em outra ordem vale pelo nome, e a coluna sem título entra com o número dela', () => {
    const t = sistema();
    const destinos = t.chamar('destinosDoDePara_');
    const resumo = (lista) => lista.map((d) => d.coluna + '=' + d.jeito + ':' + d.origem.map((o) => o.i + ' ' + o.nome).join('+')).join(' | ');
    igual(resumo(destinos(['A', 'B'], [{ daFonte: 'B', paraAColuna: 'e-mail' }, { daFonte: 'A', paraAColuna: 'CPF' }], {})),
      'CPF=primeira:0 A | e-mail=primeira:1 B');
    igual(resumo(destinos(['A', ''], [{ daFonte: 'A', paraAColuna: DESCRICAO }, { daFonte: '', paraAColuna: DESCRICAO }],
      { [t.chamar('normalizarParaComparar_')(DESCRICAO)]: 'linhas' })), DESCRICAO + '=linhas:0 A+1 Coluna 2');
    igual(destinos(['A'], null, {}).length, 0, 'sem de-para, nada entra');
  });

  teste('a proposta repetida continua reconhecida quando duas colunas vão para o número', () => {
    const t = sistema({ Ana: 'RET' });
    const cabecalho = ['Código origem da proposta', 'Proposta', 'Proposta antiga'];
    const para = ['Código origem da proposta', 'número da proposta', 'número da proposta'];
    const laudo = t.chamar('conferirImportacaoDeCasos')(t.ret.id, t.pedido([], {
      fonte: colado([cabecalho, ['7', '100', '55'], ['7', '', '100'], ['7', '200', '100']]),
      dePara: cabecalho.map((daFonte, i) => ({ daFonte, paraAColuna: para[i] })) }));
    igual(laudo.vaoEntrar, 2, 'a 100 aparece duas vezes: na coluna da proposta e, sem ela, na antiga');
  });

  teste('a próxima importação lembra das três colunas na descrição', () => {
    const { t } = importar(TRES, [['Maria', '1133334444', 'José Souza', '987']], NA_DESCRICAO);
    const laudo = t.chamar('conferirImportacaoDeCasos')(t.ret.id, t.pedido([], { colunaQueIdentifica: '',
      fonte: colado([TRES, ['João', '1', '2', '3']]), dePara: undefined }));
    igual(laudo.dePara.map((p) => p.paraAColuna).join(' | '), NA_DESCRICAO.join(' | '));
    igual(laudo.amostra[0][DESCRICAO], 'Telefone residencial: 1\nSolicitante: 2\nId do contato: 3');
  });

  teste('defeito achado: duas colunas com o mesmo nome — a próxima importação lembra a escolha de cada uma', () => {
    const cabecalho = ['nome do cliente', 'Contato', 'Contato'];
    const lembrado = (para, daVez) => {
      const { t } = importar(cabecalho, [['Maria', 'um', 'dois']], ['nome do cliente'].concat(para));
      return t.chamar('conferirImportacaoDeCasos')(t.ret.id, t.pedido([], { colunaQueIdentifica: '', dePara: undefined,
        fonte: colado([daVez || cabecalho, ['João', 'três', 'quatro', 'cinco']]) })).dePara.slice(1)
        .map((p) => p.paraAColuna + (p.lembrado ? '*' : '')).join(' | ');
    };
    igual(lembrado([DESCRICAO, '']), DESCRICAO + '* | *', 'antes, o "não trazer" da segunda valia para as duas');
    igual(lembrado(['', DESCRICAO]), '* | ' + DESCRICAO + '*');
    igual(lembrado([DESCRICAO, 'e-mail']), DESCRICAO + '* | e-mail*');
    igual(lembrado([DESCRICAO, 'e-mail'], cabecalho.concat('Contato')), DESCRICAO + '* | e-mail* | ' + DESCRICAO + '*',
      'a terceira, que nunca teve escolha, segue a primeira');
  });

  teste('o caso importado assim abre e salva em "Trabalhar no caso" sem perder nada', () => {
    const { t, casos } = importar(['nome do cliente', 'E-mail 1', 'E-mail 2', 'Fone 1', 'Fone 2', 'A', 'B'],
      [['Maria', 'a@exemplo.com', 'b@exemplo.com', '1133334444', '11988887777', 'um', 'dois']],
      ['nome do cliente', 'e-mail', 'e-mail', FONES, FONES, DESCRICAO, DESCRICAO]);
    t.chamar('atualizarRegistro_')('BASE_RET', casos[0].__id, { analista: 'Ana', status: 'Não trabalhado' });
    t.chamar('editarCaso')(t.ret.id, casos[0].id, t.chamar('casoParaEditar')(t.ret.id, casos[0].id).valores);
    const depois = t.chamar('lerRegistros_')('BASE_RET')[0];
    igual([depois['e-mail'], depois[FONES], depois[DESCRICAO]].join(' | '),
      'a@exemplo.com / b@exemplo.com | 1133334444;11988887777 | A: um\nB: dois');
  });

  teste('no chat da Mesa cada coluna é uma categoria: fica a primeira preenchida', () => {
    const t = sistema({ Bia: 'Mesa Diamante' });
    const hoje = new Date();
    const dia = ('0' + hoje.getDate()).slice(-2) + '/' + ('0' + (hoje.getMonth() + 1)).slice(-2) + '/' + hoje.getFullYear();
    const cabecalho = ['Data', 'Atendente', 'Assunto', 'Motivo'];
    t.chamar('importarAtendimentosDoChat')({ origem: 'Chat', fonte: colado([cabecalho, [dia, 'Bia', 'Cobrança', 'Boleto'],
      [dia, 'Bia', '', 'Boleto']]), dePara: cabecalho.map((daFonte, i) => ({ daFonte,
      paraAColuna: ['Data', 'Analista', 'Assunto', 'Assunto'][i] })) });
    igual(t.chamar('lerRegistros_')('ATENDIMENTOS_CHAT').map((l) => l.Assunto).join(), 'Cobrança,Boleto');
  });

  /* ----------------------------------------------------------------------- */
  secao('A tela da Importação diz o que vai acontecer');

  const comPares = (pares, comoJuntam) => pedaco(['etiquetaDaColuna', 'desenharJuntas', 'comoJunta'], {
    deParaEscolhido: pares.map(([daFonte, paraAColuna, lembrado]) => ({ daFonte, paraAColuna, lembrado })),
    opcoes: { comoJuntam }, normalizarTexto: (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
  });

  teste('a etiqueta conta as colunas que dividem o campo, ou avisa que só cabe um valor', () => {
    const pares = [['A', DESCRICAO], ['B', DESCRICAO], ['C', 'CPF'], ['D', 'CPF'], ['E', 'e-mail', true], ['F', '']];
    const { etiquetaDaColuna } = comPares(pares, { descricao: 'linhas', email: 'barra' });
    const texto = (i) => etiquetaDaColuna({ paraAColuna: pares[i][1], lembrado: pares[i][2] }).replace(/<[^>]+>/g, '');
    igual([0, 2, 4, 5].map(texto).join(' | '), 'junta 2 colunas | só cabe um valor | como na última importação | não entra');
    contem(etiquetaDaColuna({ paraAColuna: 'CPF' }), 'imp-etiqueta divide', 'e a cor é a de atenção');
  });

  teste('o quadro embaixo do de-para diz, para cada campo, quais colunas ele recebe e o que acontece', () => {
    const html = comPares([['Fone', DESCRICAO], ['Solicitante', DESCRICAO], ['Id', DESCRICAO], ['E1', 'e-mail'], ['E2', 'e-mail'],
      ['T1', FONES], ['T2', FONES], ['C1', 'CPF'], ['', 'CPF'], ['Nome', 'nome do cliente']],
    { descricao: 'linhas', email: 'barra', telefonesdecontato: 'telefones', cpf: 'primeira' }).desenharJuntas();
    const linhas = html.split('<li').slice(1).map((l) => l.replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ''));
    igual(linhas.join('\n'), [
      DESCRICAO + ' recebe Fone, Solicitante e Id. Entram todas, uma por linha, com o nome da coluna na frente.',
      'e-mail recebe E1 e E2. Entram todas, separadas por uma barra.',
      FONES + ' recebe T1 e T2. Entram todos os números, separados por ponto e vírgula.',
      'CPF recebe C1 e (sem nome). Aqui só cabe um valor: em cada linha, fica a primeira que estiver preenchida.'].join('\n'));
    igual((html.match(/class="so-um"/g) || []).length, 1, 'só o que perde valor vem com a cor de atenção');
    igual(comPares([['A', 'CPF'], ['B', '']], {}).desenharJuntas(), '', 'sem coluna dividida, o quadro nem aparece');
  });

  teste('trocar uma coluna refaz as etiquetas de todas e o quadro', () => {
    const corpo = corpoDe(ler('Importacao.html'), 'escolherColuna');
    contem(corpo, 'if (etiqueta) etiqueta.innerHTML = etiquetaDaColuna(um);');
    contem(corpo, "redesenharPedaco('imp-juntas', desenharJuntas());");
    contem(ler('Importacao.html'), '<div id="imp-juntas">');
  });

  teste('o servidor e a tela falam dos mesmos jeitos de juntar', () => {
    const t = sistema();
    const doServidor = {};
    t.canais.forEach((canal) => {
      const jeitos = t.chamar('comoAsColunasJuntam_')(canal);
      Object.keys(jeitos).forEach((coluna) => { doServidor[jeitos[coluna]] = true; });
    });
    igual(Object.keys(doServidor).sort().join(), 'barra,linhas,primeira,telefones');
    ['linhas', 'telefones', 'barra', 'primeira'].forEach((jeito) => contem(ler('Importacao.html'), "=== '" + jeito + "'"));
  });

  /* ----------------------------------------------------------------------- */
  secao('A lista do filtro e os Painéis');

  teste('defeito achado: a lista do último filtro volta para dentro da tela; as outras ficam onde estão', () => {
    const comuns = ler('Comuns.html');
    const texto = comuns.slice(comuns.indexOf('  function trazerParaDentro('));
    const mover = (left, largura, tela) => {
      const lista = { style: {}, getBoundingClientRect: () => ({ left, right: left + largura }) };
      // eslint-disable-next-line no-new-func
      new Function('document', 'aberta', texto.slice(0, texto.indexOf('\n  }\n') + 4) + '\ntrazerParaDentro(aberta);')(
        { documentElement: { clientWidth: tela } }, lista);
      return lista.style.left || 'não mexe';
    };
    igual(mover(100, 260, 1366), 'não mexe');
    igual(mover(1180, 260, 1366), '-86px', 'termina a 12px da borda');
    igual(mover(20, 380, 390), '-12px', 'na tela estreita, não passa do lado esquerdo');
    contem(comuns, 'trazerParaDentro(aberto);');
  });

  teste('Configurações › Painéis usa a largura toda, e o que a coluna da direita dizia está no texto do alto', () => {
    const tela = ler('Configuracoes.html');
    contem(corpoDe(tela, 'carregarSecao'),
      "classList.toggle('so-lista', secaoAtual === 'propostas' || secaoAtual === 'paineis');");
    const cards = corpoDe(tela, 'desenharPaineis');
    const graficos = corpoDe(tela, 'desenharGraficos');
    [cards, graficos].forEach((corpo) => igual(corpo.indexOf('painelVazio('), -1, 'a coluna da direita não existe mais aqui'));
    contem(cards.replace(/'\s*\+\s*'/g, ''), 'Cada pessoa vê no card só os casos que ela pode ver.');
    contem(graficos.replace(/'\s*\+\s*'/g, ''), 'Cada pessoa vê no gráfico só os casos que ela pode ver.');
    contem(ler('Estilos.html'), 'grid-template-columns: repeat(auto-fill, minmax(min(var(--minimo-do-card), 100%), 1fr));');
  });

  teste('a versão é a 2.07 (a próxima etapa troca este número)', () => {
    igual(carregar('primeiro.adm@exemplo.com').chamar('RECC_VERSAO').numero, '2.07');
  });
}

module.exports = { rodarTestesDa207 };
