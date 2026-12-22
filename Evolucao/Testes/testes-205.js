/**
 * ============================================================================
 * PGO — testes-205.js · a higienização e a caça de bugs (Etapa 105)
 * ============================================================================
 * Pedido do PO (15/12/2026): "faça uma análise do Prisma (…) apagar textos
 * antigos, higienizar o sistema por completo. Faça caça de bugs, erros ou
 * quaisquer problemas". Aprovou os seis itens da auditoria:
 *   1. os 8 bugs: a data com hora na importação; a data ISO um dia antes; o
 *      número americano; o texto que vira fórmula (análises e Agenda); o
 *      arquivamento pela tela sem a senha; a ordem dos nomes com acento; o
 *      Prêmio retido contando casos fora do Retido;
 *   2. a função sem uso (usoDoItemDoCatalogo e a auxiliar dela);
 *   3. os textos antigos das telas: "Power BI" e "PGO";
 *   4. os documentos;
 *   5. as telas entregues sem os comentários;
 *   6. a barra "Prêmio retido" abre os casos que formam o valor.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { carregar, secao, teste, igual, verdadeiro, contem, lanca, comoUsuario, lerPeca } = require('./ferramentas');

const R = 'data de recepção do protocolo';
const ehData = (valor) => Object.prototype.toString.call(valor) === '[object Date]';
const lerTela = (nome) => fs.readFileSync(path.join(__dirname, '..', '..', 'Front-End', nome + '.html'), 'utf8');

/** Roda `corpo` no fuso de São Paulo, como a planilha de verdade (a suíte roda no da máquina). */
function emSaoPaulo(corpo) {
  const antes = process.env.TZ;
  process.env.TZ = 'America/Sao_Paulo';
  try { return corpo(); } finally {
    if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes;
  }
}

function instalado() {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  const canais = t.chamar('canaisVisiveis_()');
  t.ret = canais.find((c) => c.aba === 'BASE_RET');
  t.mesa = canais.find((c) => c.aba === 'BASE_MESA');
  t.operacao = t.chamar('lerRegistros_')('CATALOGO').find((i) => i.Tipo === 'NIVEL_ACESSO' && i.Nome === 'Operação').Id;
  return t;
}

function rodarTestesDa205() {
  console.log('\nEtapa 105: a higienização e a caça de bugs');

  /* ----------------------------------------------------------------------- */
  secao('As datas e os números que chegam de fora');

  teste('a data com a hora junto vale pelo dia ("15/12/2026 10:30:00"); a que não existe continua recusada', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    const data = t.chamar('converterParaData_');
    ['15/12/2026 10:30:00', '15/12/2026 10:30', '15/12/2026'].forEach((texto) => {
      const d = data(texto);
      verdadeiro(ehData(d) && d.getDate() === 15 && d.getMonth() === 11 && d.getFullYear() === 2026, texto);
    });
    igual(data('31/02/2026 10:00'), '', 'o dia que não existe');
    igual(data('amanhã'), '');
  });

  teste('a importação com a recepção escrita com hora: o caso entra com a data, e não em branco', () => {
    const t = instalado();
    t.chamar('salvarUsuario')({ nome: 'Marcos Vieira', email: 'marcos@exemplo.com', nivelAcessoId: t.operacao,
      canalId: t.ret.id, ativo: true });
    const ontem = new Date(); ontem.setDate(ontem.getDate() - 1);
    const dd = (n) => String(n).padStart(2, '0');
    const escrita = dd(ontem.getDate()) + '/' + dd(ontem.getMonth() + 1) + '/' + ontem.getFullYear() + ' 10:30:00';
    const texto = ['nome do cliente\t' + R, 'Com hora\t' + escrita].join('\n');
    t.chamar('importarCasos')(t.ret.id, { fonte: { tipo: 'colado', texto }, colunaQueIdentifica: '',
      analistas: ['Marcos Vieira'], origem: 'Lote', canalDeOrigem: 'URA', dataDeRecepcao: 'planilha' });
    const caso = t.chamar('lerRegistros_')('BASE_RET').find((c) => c['nome do cliente'] === 'Com hora');
    const d = caso[R];
    verdadeiro(ehData(d) && d.getDate() === ontem.getDate() && d.getMonth() === ontem.getMonth(),
      'a recepção ficou: ' + d);
  });

  teste('"2026-12-15" numa coluna de data e hora é o dia 15, à meia-noite DAQUI (era 14/12 às 21h)', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    emSaoPaulo(() => {
      const d = t.chamar('converterParaDataEHora_')('2026-12-15');
      igual(d.getDate() + '/' + (d.getMonth() + 1) + ' ' + d.getHours() + 'h', '15/12 0h');
      const comHora = t.chamar('converterParaDataEHora_')('2026-12-15 10:30');
      igual(comHora.getDate() + ' ' + comHora.getHours() + ':' + comHora.getMinutes(), '15 10:30');
      const comFuso = t.chamar('converterParaDataEHora_')('2026-12-15T13:30:00.000Z');
      igual(comFuso.getHours(), 10, 'com o fuso escrito, vale o instante: 13h30 de Londres é 10h30 aqui');
      igual(t.chamar('converterParaDataEHora_')('2026-02-30'), '', 'o dia que não existe');
    });
  });

  teste('o número no padrão americano ("1,234.56") é 1234,56, e o brasileiro continua igual', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    const n = t.chamar('converterParaNumero_');
    igual(n('1,234.56'), 1234.56);
    igual(n('R$ 2,500.00'), 2500);
    igual(n('12,345,678.9'), 12345678.9);
    igual(n('1.234,56'), 1234.56);
    igual(n('1,5'), 1.5);
    igual(n('1.234'), 1234);
    igual(n('(10,00)'), -10);
  });

  /* ----------------------------------------------------------------------- */
  secao('O texto que viraria fórmula');

  teste('textoSemFormula_: o que começa com =, +, - ou @ ganha o apóstrofo; o resto, como veio', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    const f = t.chamar('textoSemFormula_');
    igual(f('=IMPORTXML("http://x")'), "'=IMPORTXML(\"http://x\")");
    igual(f('+5'), "'+5");
    igual(f('-'), "'-");
    igual(f('@a'), "'@a");
    igual(f('texto'), 'texto');
    igual(f(5), 5);
    igual(f(''), '');
    verdadeiro(ehData(f(new Date())), 'a data passa');
  });

  teste('as abas ANALISE_*: o texto com "=" vai como texto', () => {
    const t = instalado();
    t.chamar('escreverAbaDeAnalise_')('ANALISE_TESTE', ['Nome', 'Valor'], [['=IMPORTXML("http://x")', 10], ['Ana', 5]]);
    const aba = t.ambiente.planilha.getSheetByName('ANALISE_TESTE');
    const valores = aba.getRange(1, 1, 3, 2).getValues();
    igual(valores[1][0], "'=IMPORTXML(\"http://x\")");
    igual(valores[1][1], 10, 'o número continua número');
    igual(valores[2][0], 'Ana');
  });

  teste('a Agenda da Mesa: as colunas de texto da reunião ganham o formato de texto puro antes de gravar', () => {
    const t = instalado();
    const cabecalhos = ['Data', 'gerente', 'consultor', 'corretora', 'analista', 'área', 'segurado/estipulante',
      'participantes', 'assunto', 'obs', 'ações', 'chamado', 'status', '1 report(15 dias)', '2 report (30 dias)',
      '3 report (45 dias)'];
    const idDeFora = t.ambiente.criarPlanilhaExterna({ Agenda: [cabecalhos],
      SUSEP_BLOQUEADAS: [['Id', 'SUSEP', 'NomeCorretora', 'Sucursal', 'CoordenadorComercial', 'BloqueadaEm',
        '_Visivel', '_Excluido_em', '_Excluido_por', '_Origem']] });
    t.chamar('gravarConfiguracao_')('CADASTROS.PLANILHA_ID', idDeFora);
    t.chamar('gravarConfiguracao_')('CADASTROS.ABAS', 'SUSEP_BLOQUEADAS');
    t.chamar('esquecerCacheDaConfiguracao_()');
    t.chamar('registrarReuniao')(t.mesa.id, { data: '12/11/2026', corretora: 'Corretora Nova',
      assunto: 'Carteira', status: 'Pendente', obs: '=IMPORTXML("http://x")' });
    const aba = t.ambiente.planilhaExternaPeloId(idDeFora).getSheetByName('Agenda');
    const formatos = aba.getRange(2, 1, 1, cabecalhos.length).getNumberFormats()[0];
    igual(formatos[cabecalhos.indexOf('obs')], '@', 'as observações: texto puro');
    igual(formatos[cabecalhos.indexOf('corretora')], '@');
    verdadeiro(formatos[cabecalhos.indexOf('Data')] !== '@', 'a data não vira texto');
    igual(aba.getRange(2, cabecalhos.indexOf('obs') + 1).getValue(), '=IMPORTXML("http://x")', 'o texto como foi escrito');
  });

  /* ----------------------------------------------------------------------- */
  secao('As rotinas do acionador não se chamam pela tela');

  teste('o arquivamento da base pela tela é recusado, e o caminho certo é dito; pelo acionador, roda', () => {
    const t = instalado();
    t.chamar('salvarUsuario')({ nome: 'Marcos Vieira', email: 'marcos@exemplo.com', nivelAcessoId: t.operacao,
      canalId: t.ret.id, ativo: true });
    const erro = lanca(() => comoUsuario(t.ambiente, 'marcos@exemplo.com',
      () => t.chamar('arquivarBaseAgendada()')), 'é do acionador de tempo');
    contem(erro.message, '"Arquivar agora", que pede a senha');
    igual(t.chamar('arquivarBaseAgendada()').motivo, 'sem planilha de histórico', 'o dono (o acionador) passa');
  });

  teste('as outras três rotinas agendadas também', () => {
    const t = instalado();
    t.chamar('salvarUsuario')({ nome: 'Marcos Vieira', email: 'marcos@exemplo.com', nivelAcessoId: t.operacao,
      canalId: t.ret.id, ativo: true });
    ['mudarStatusAgendados()', 'arquivarAuditoriaAgendada()', 'atualizarAnalisesAgendadas()'].forEach((chamada) => {
      lanca(() => comoUsuario(t.ambiente, 'marcos@exemplo.com', () => t.chamar(chamada)), 'é do acionador de tempo',
        chamada);
      t.chamar(chamada);   // o dono passa
    });
  });

  /* ----------------------------------------------------------------------- */
  secao('A ordem dos nomes');

  teste('o nome com acento na primeira letra fica no lugar dele ("Ângela" antes de "Bruno")', () => {
    const t = instalado();
    const c = t.chamar('compararNomes_');
    igual(['Zuleica', 'Ângela', 'bruno', 'Érica', 'Bruno'].sort(c).join(','), 'Ângela,Bruno,bruno,Érica,Zuleica');
    t.chamar('inserirVariosRegistros_')('ANALISTAS_CENTRAL', [{ Nome: 'Zuleica' }, { Nome: 'Ângela' }, { Nome: 'Bruno' }]);
    igual(t.chamar('nomesAtivosDoCadastro_')('ANALISTAS_CENTRAL').map((o) => o.valor).join(','), 'Ângela,Bruno,Zuleica');
  });

  /* ----------------------------------------------------------------------- */
  secao('O Prêmio retido: só os Retido, e os casos ao clicar');

  function comPremios() {
    const t = instalado();
    t.chamar('cadastrarCaso')(t.ret.id, { nomedocliente: 'Retido A', status: 'Retido', valordopremioretido: '1.000,00',
      statusproposta: 'Transmitido' });
    t.chamar('cadastrarCaso')(t.ret.id, { nomedocliente: 'Retido B', status: 'Retido', valordopremioretido: '250,50',
      statusproposta: 'Transmitido' });
    // Um valor retido num caso de outro status, como chega pela importação ou à mão na planilha.
    t.chamar('inserirVariosRegistros_')('BASE_RET', [{ 'nome do cliente': 'Importado', status: 'Pendente',
      'valor do prêmio retido': 9999, [R]: new Date() }]);
    return t;
  }

  teste('a barra soma só os casos Retido — como o acumulado, a meta e o Chat', () => {
    const t = comPremios();
    const p = t.chamar('produtividadeDaEquipe')(t.ret.id, {});
    const barra = p.premios.pontos.find((x) => x.chave === 'retido');
    igual(barra.valor, 1250.5, 'o Pendente com 9.999 ficou de fora');
    igual(barra.casos, 2);
    igual(p.retidoAcumulado.meses[2].total, 1250.5, 'o mesmo número do acumulado');
    const anual = p.premios.pontos.find((x) => x.chave === 'anual');
    verdadeiro(anual !== undefined, 'o anual continua de todos os casos');
  });

  teste('clicar no Prêmio retido lista os casos que formam a barra, com a coluna do valor', () => {
    const t = comPremios();
    const d = t.chamar('detalharComponente')(t.ret.id, '@PREMIO_RETIDO', 'retido', {}, null, '');
    igual(d.total, 2, 'o mesmo número de casos da barra');
    igual(d.titulo, 'Prêmio retido');
    igual(d.colunas[d.colunas.length - 1].titulo, 'Prêmio retido', 'o valor no fim da lista');
    igual(d.filaCompacta, true);
  });

  teste('o canal sem os prêmios não detalha', () => {
    const t = instalado();
    lanca(() => t.chamar('detalharComponente')(t.mesa.id, '@PREMIO_RETIDO', 'retido', {}, null, ''),
      'não tem o prêmio retido');
  });

  teste('a tela: o nome Prêmio retido é um botão, a barra é clicável, e o rodapé explica', () => {
    const tela = lerTela('Produtividade');
    contem(tela, 'data-detalhar-premio="retido"');
    contem(tela, "detalhar(DETALHE_DO_PREMIO_RETIDO, 'retido');");
    contem(tela, "var DETALHE_DO_PREMIO_RETIDO = '@PREMIO_RETIDO';");
    contem(tela, 'O Prêmio retido conta só os casos Retido. Clique nele para ver os casos.');
    contem(lerTela('Estilos'), '.barra-de-premio.clicavel');
  });

  /* ----------------------------------------------------------------------- */
  secao('O que saiu e os textos antigos');

  teste('a conta de "em quantos casos" saiu (sem uso desde a Etapa 85)', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    igual(t.chamar('typeof usoDoItemDoCatalogo'), 'undefined');
    igual(t.chamar('typeof quantosCasosUsam_'), 'undefined');
  });

  teste('nenhum texto das telas fala em Power BI; os que o usuário lê dizem Prisma, e não PGO', () => {
    const semComentario = (texto) => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    fs.readdirSync(path.join(__dirname, '..', '..', 'Front-End')).forEach((arquivo) => {
      const tela = semComentario(fs.readFileSync(path.join(__dirname, '..', '..', 'Front-End', arquivo), 'utf8'));
      verdadeiro(tela.indexOf('Power BI') < 0, arquivo + ': Power BI');
      const comPgo = (tela.match(/'[^'\n]*\bPGO\b[^'\n]*'/g) || []).filter((s) => !/atualizarPGO|PGO_/.test(s));
      igual(comPgo.join(' | '), '', arquivo + ': PGO em texto da tela');
    });
    ['Base.gs', 'Casos.gs', 'Config.gs', 'Instalacao.gs'].forEach((arquivo) => {
      const codigo = semComentario(fs.readFileSync(path.join(__dirname, '..', '..', 'Back-End', arquivo), 'utf8'));
      verdadeiro(codigo.indexOf('Power BI') < 0, arquivo + ': Power BI');
    });
  });

  teste('Configurações mostra o nome ESCRITO na planilha (Nome_segurado), e diz o de dentro', () => {
    const t = instalado();
    const campo = t.chamar('listarCamposDoCanal')(t.ret.id).find((c) => c.chave === 'nomedocliente');
    igual(campo.cabecalho, 'nome do cliente');
    igual(campo.cabecalhoNaPlanilha, 'Nome_segurado');
    contem(lerTela('Configuracoes'), "campoSomenteLeitura('Cabeçalho na planilha', campo.cabecalhoNaPlanilha || campo.cabecalho,");
  });

  /* ----------------------------------------------------------------------- */
  secao('As telas vão para o navegador sem os comentários');

  teste('semComentarios_: sai só a linha que é inteira comentário; o código fica como está', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    const sem = t.chamar('semComentarios_');
    const entrada = [
      '// linha de comentário',
      'var a = 1; // comentário no fim: fica',
      "var url = 'http://exemplo.com/caminho';",
      '/* bloco',
      '   de duas linhas */',
      'var b = 2; /* no meio */ var c = 3;',
      '/* um */ var d = 4;',
      '<!-- comentário de HTML',
      '-->',
      '<div>texto</div>',
      '',
      '    ',
      '  var e = "/* isto é texto */";'
    ].join('\n');
    igual(sem(entrada), [
      'var a = 1; // comentário no fim: fica',
      "var url = 'http://exemplo.com/caminho';",
      'var b = 2; /* no meio */ var c = 3;',
      ' var d = 4;',
      '<div>texto</div>',
      '  var e = "/* isto é texto */";'
    ].join('\n'));
  });

  teste('as telas entregues: menores, e cada script continua válido', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    let antes = 0;
    let depois = 0;
    ['Comuns', 'Trabalho', 'Configuracoes', 'Produtividade', 'Importacao', 'Estilos'].forEach((nome) => {
      const original = lerTela(nome);
      const entregue = t.chamar('incluir_')(nome);
      antes += original.length;
      depois += entregue.length;
      [...entregue.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].forEach((m) => {
        new vm.Script(m[1].replace(/<\?!?=?[\s\S]*?\?>/g, 'null'));   // lança se o script quebrou
      });
      verdadeiro(!/^\s*\/\//m.test(entregue.replace(/<style[\s\S]*?<\/style>/g, '')), nome + ': sobrou linha de comentário');
    });
    verdadeiro(depois < antes * 0.85, 'pelo menos 15% menor: ' + antes + ' → ' + depois);
  });

  teste('a versão é a 2.05 ou mais nova', () => {
    const numero = carregar('primeiro.adm@exemplo.com').chamar('RECC_VERSAO').numero;
    verdadeiro(Number(numero) >= 2.05, 'versão ' + numero);
  });
}

module.exports = { rodarTestesDa205 };
