/**
 * ============================================================================
 * PGO — testes-204.js · as listas de analistas no campo seletor (Etapa 104)
 * ============================================================================
 * Pedido do PO (15/12/2026): "liga as abas de analista central e analistas
 * cobranças ao catálogo que deve ser escolhido quando o campo for do tipo
 * seletor". O Prisma já sabia ler as duas listas (listaDe: analistasCentral /
 * analistasCobranca); Configurações › Cadastrar Caso só oferecia Usuários e
 * Corretoras.
 * ============================================================================
 */

const { carregar, secao, teste, igual, verdadeiro, contem, lerPeca } = require('./ferramentas');

function instalado() {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  t.ret = t.chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_RET');
  t.chamar('inserirVariosRegistros_')('ANALISTAS_CENTRAL', [
    { Nome: 'Rita da Central', Ativo: 'SIM' }, { Nome: 'Aline da Central', Ativo: 'SIM' },
    { Nome: 'Saiu da Central', Ativo: 'NAO' }]);
  t.chamar('inserirVariosRegistros_')('ANALISTAS_COBRANCA', [{ Nome: 'Bruno da Cobrança' }]);
  t.campo = (chave) => t.chamar('lerRegistros_')('CAMPOS').find((c) => c.ChaveTecnica === chave);
  t.daTela = (chave) => t.chamar('listarCamposDoCanal')(t.ret.id).find((c) => c.chave === chave);
  return t;
}

function rodarTestesDa204() {
  console.log('\nEtapa 104: as listas de analistas no campo seletor');

  secao('O que Configurações oferece');

  teste('os quatro cadastros, com nome: usuários, corretoras e as duas listas de analistas', () => {
    const t = instalado();
    const cadastros = t.chamar('opcoesDeConfiguracaoDeCampo()').cadastros;
    igual(cadastros.map((c) => c.id).join(','), 'usuarios,corretoras,analistasCentral,analistasCobranca');
    contem(cadastros[2].nome, 'ANALISTAS_CENTRAL');
    contem(cadastros[3].nome, 'ANALISTAS_COBRANCA');
  });

  secao('O campo ligado à lista');

  teste('o seletor ligado aos Analistas da Central oferece só quem está ativo, em ordem', () => {
    const t = instalado();
    const campo = t.campo('nomedequemtransferiu');
    t.chamar('salvarCampo')({ id: campo.Id, tipo: 'seletor', listaDe: 'analistasCentral' });
    const daTela = t.daTela('nomedequemtransferiu');
    igual(daTela.listaDe, 'analistasCentral');
    igual(daTela.opcoes.map((o) => o.valor || o).join(', '), 'Aline da Central, Rita da Central');
  });

  teste('o da cobrança ativa também; e tirar a ligação volta ao que era', () => {
    const t = instalado();
    const campo = t.campo('nomedequemtransferiu');
    t.chamar('salvarCampo')({ id: campo.Id, tipo: 'seletor', listaDe: 'analistasCobranca' });
    igual(t.daTela('nomedequemtransferiu').opcoes.map((o) => o.valor || o).join(','), 'Bruno da Cobrança');
    t.chamar('salvarCampo')({ id: campo.Id, listaDe: '' });
    igual(t.daTela('nomedequemtransferiu').listaDe, '');
  });

  teste('o cadastro vale no lugar da lista de opções', () => {
    const t = instalado();
    const campo = t.campo('nomedequemtransferiu');
    t.chamar('salvarCampo')({ id: campo.Id, tipo: 'seletor', catalogo: 'PRODUTO', listaDe: 'analistasCentral' });
    igual(t.daTela('nomedequemtransferiu').opcoes.length, 2);
  });

  secao('A tela');

  teste('a caixa mostra o nome do cadastro e acha o escolhido sem olhar maiúsculas', () => {
    const tela = lerPeca('Configuracoes');
    const ini = tela.indexOf('function caixaDoCadastro(');
    let i = tela.indexOf('{', ini); let n = 0;
    for (; i < tela.length; i++) { if (tela[i] === '{') n++; if (tela[i] === '}' && --n === 0) break; }
    // eslint-disable-next-line no-new-func
    const caixa = new Function('escapar', 'texto', tela.slice(ini, i + 1) + '; return caixaDoCadastro;')(
      (x) => String(x), (x) => String(x === null || x === undefined ? '' : x));
    const html = caixa([{ id: 'usuarios', nome: 'Usuários do sistema' },
      { id: 'analistasCentral', nome: 'Analistas da Central (aba ANALISTAS_CENTRAL)' }], 'analistascentral');
    contem(html, '<option value="analistasCentral" selected>Analistas da Central (aba ANALISTAS_CENTRAL)</option>');
    contem(html, '<option value="">— nenhuma —</option>');
    contem(html, 'Escolhido um cadastro, ele vale no lugar da "Lista de opções"');
    verdadeiro(caixa(['usuarios'], '').indexOf('<option value="usuarios">usuarios</option>') >= 0,
      'a resposta antiga, só com a chave, ainda desenha');
  });

  teste('a versão é a 2.04 (a próxima etapa troca este número)', () => {
    igual(carregar('primeiro.adm@exemplo.com').chamar('RECC_VERSAO').numero, '2.04');
  });
}

module.exports = { rodarTestesDa204 };
