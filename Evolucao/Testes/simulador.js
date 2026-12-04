/**
 * ============================================================================
 * RECC — simulador.js · um Google Planilhas falso que MENTE menos
 * ============================================================================
 * O simulador de testes do sistema anterior gravava string como string. Por
 * isso nenhum teste enxergou o bug que corrompeu 4.328 Ids em produção: no
 * Sheets de verdade, texto "que parece número" numa célula de formato Geral
 * VIRA número.
 *
 *     '00000010'  →  10          (zeros à esquerda perdidos)
 *     '000000E1'  →  0           (notação científica)
 *
 * Este simulador faz exatamente essa conversão, e respeita o formato '@'.
 * É o que permite um teste provar que a proteção funciona.
 * ============================================================================
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/*
  De onde o HtmlService lê as telas. Normalmente é a pasta do repositório; o
  teste ponta a ponta aponta para o PACOTE, e assim as mesmas conferências
  rodam contra os 3 arquivos que a operação vai colar no Apps Script.
*/
const PASTA_DAS_TELAS = process.env.PGO_PASTA_DAS_TELAS
  || path.join(__dirname, '..', '..', 'Front-End');
const PARECE_NUMERO = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/**
 * O motor de template do Apps Script, em miniatura.
 *
 *   <?= expressao ?>   escreve o valor, escapando o HTML
 *   <?!= expressao ?>  escreve o valor cru
 *   <?  codigo     ?>  executa o código
 *
 * Existe para os testes conseguirem montar uma tela de verdade e conferir o
 * que saiu dela — e não só se a função foi chamada.
 */
function escaparHtml(valor) {
  return String(valor === null || valor === undefined ? '' : valor)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function montarTemplate(fonte, variaveis, globaisDoServidor) {
  let corpo = "var __saida = '';\n";
  let posicao = 0;
  const pedacos = /<\?(!?=)?([\s\S]*?)\?>/g;
  let achado;
  while ((achado = pedacos.exec(fonte)) !== null) {
    corpo += '__saida += ' + JSON.stringify(fonte.slice(posicao, achado.index)) + ';\n';
    if (achado[1] === '=') corpo += '__saida += __escapar(' + achado[2] + ');\n';
    else if (achado[1] === '!=') corpo += '__saida += (' + achado[2] + ');\n';
    else corpo += achado[2] + '\n';
    posicao = pedacos.lastIndex;
  }
  corpo += '__saida += ' + JSON.stringify(fonte.slice(posicao)) + ';\nreturn __saida;';

  // No Apps Script, um template enxerga TODAS as funções do servidor — é
  // assim que <?!= incluir('Estilos') ?> funciona. O `with` reproduz esse
  // alcance: sem ele o simulador seria mais restrito que o Apps Script e
  // aprovaria uma página que quebraria em produção.
  const funcao = new Function('__servidor', '__pagina', '__escapar',
    'with (__servidor) { with (__pagina) {\n' + corpo + '\n} }');
  return funcao(globaisDoServidor || {}, variaveis, escaparHtml);
}

function saidaHtml(html) {
  const saida = {
    getContent: () => html,
    setTitle(titulo) { saida.titulo = titulo; return saida; },
    addMetaTag() { return saida; }
  };
  return saida;
}

/** A conversão que o Sheets faz ao receber um valor numa célula. */
function converterComoOPlanilhas(valor, formato) {
  if (valor === null || valor === undefined) return '';
  if (formato === '@') {
    if (valor instanceof Date) return valor;
    return String(valor);
  }
  if (typeof valor !== 'string') return valor;
  const limpo = valor.trim();
  if (limpo === '') return '';
  if (PARECE_NUMERO.test(limpo)) {
    const n = Number(limpo);
    if (Number.isFinite(n)) return n;
  }
  return valor;
}

/** A grade que cabe no conteúdo dado, sem nunca encolher o padrão da aba. */
function tamanhoQueCabe(linhas) {
  const quantas = (linhas || []).length;
  const largura = quantas ? (linhas[0] || []).length : 0;
  return [Math.max(1000, quantas), Math.max(26, largura)];
}

/** O valor como a pessoa VÊ na célula — sempre texto. */
function comoAPessoaVe(valor) {
  const doisDigitos = (n) => (n < 10 ? '0' : '') + n;
  if (valor === null || valor === undefined || valor === '') return '';
  if (valor instanceof Date) {
    return doisDigitos(valor.getDate()) + '/'
      + doisDigitos(valor.getMonth() + 1) + '/' + valor.getFullYear();
  }
  return String(valor);
}

/*
  O teste pode deixar o localizador CEGO (ambiente.localizadorCego: não acha
  nada) ou TORTO (ambiente.localizadorTorto: aponta a linha vizinha). É o
  retrato de uma planilha real em que o localizador se comportasse diferente
  do simulador — e o que as proteções da Etapa 63 (a conferência na linha, a
  leitura da coluna quando o Id some, e o diagnóstico) têm de pegar.
*/
const comportamentoDoLocalizador = { cego: false, torto: false };

class Localizador {
  constructor(faixa, texto) {
    this.faixa = faixa;
    this.texto = texto;
    this.regex = false;
    this.caixa = false;
    this.inteira = false;
  }
  useRegularExpression(sim) { this.regex = !!sim; return this; }
  matchCase(sim) { this.caixa = !!sim; return this; }
  matchEntireCell(sim) { this.inteira = !!sim; return this; }
  matchFormulaText() { return this; }
  ignoreDiacritics() { return this; }
  findAll() {
    medidor.idasParaLer++;
    medidor.buscasRapidas++;
    if (comportamentoDoLocalizador.cego) return [];
    const bate = this.regex
      ? (() => {
        const er = new RegExp(this.inteira ? '^(?:' + this.texto + ')$' : this.texto,
          this.caixa ? '' : 'i');
        return (visto) => er.test(visto);
      })()
      : (visto) => {
        const a = this.caixa ? visto : visto.toLowerCase();
        const b = this.caixa ? this.texto : this.texto.toLowerCase();
        return this.inteira ? a === b : a.indexOf(b) >= 0;
      };
    const achadas = [];
    for (let i = 0; i < this.faixa.nLinhas; i++) {
      for (let j = 0; j < this.faixa.nColunas; j++) {
        const l = this.faixa.linha + i;
        const c = this.faixa.coluna + j;
        const visto = comoAPessoaVe(this.faixa.aba.valores[l - 1][c - 1]);
        if (visto === '' || !bate(visto)) continue;
        const vizinha = l + 1 < this.faixa.linha + this.faixa.nLinhas ? l + 1 : l - 1;
        achadas.push(new Faixa(this.faixa.aba, comportamentoDoLocalizador.torto ? vizinha : l, c, 1, 1));
      }
    }
    return achadas;
  }
}

class Faixa {
  constructor(aba, linha, coluna, nLinhas, nColunas) {
    this.aba = aba;
    this.linha = linha;
    this.coluna = coluna;
    this.nLinhas = nLinhas;
    this.nColunas = nColunas;
  }
  getRow() { return this.linha; }
  getColumn() { return this.coluna; }
  getValues() {
    medidor.idasParaLer++;
    medidor.celulasLidas += this.nLinhas * this.nColunas;
    const saida = [];
    for (let i = 0; i < this.nLinhas; i++) {
      const linha = [];
      for (let j = 0; j < this.nColunas; j++) {
        linha.push(this.aba.valores[this.linha - 1 + i][this.coluna - 1 + j]);
      }
      saida.push(linha);
    }
    return saida;
  }
  getValue() { return this.getValues()[0][0]; }
  /** As fórmulas da faixa: '' onde não há (o simulador guarda as que o teste pôs em `aba.formulas`). */
  getFormulas() {
    medidor.idasParaLer++;
    medidor.celulasLidas += this.nLinhas * this.nColunas;
    const formulas = this.aba.formulas || {};
    const saida = [];
    for (let i = 0; i < this.nLinhas; i++) {
      const linha = [];
      for (let j = 0; j < this.nColunas; j++) linha.push(formulas[(this.linha + i) + ',' + (this.coluna + j)] || '');
      saida.push(linha);
    }
    return saida;
  }
  /**
   * O valor como a pessoa VÊ na tela — sempre texto.
   *
   * É o que a importação usa para ler de outra planilha, e a diferença
   * importa: a SUSEP "RET00J" chega inteira, e uma data chega "13/09/2026"
   * em vez de "Mon Sep 13 2026 00:00:00 GMT-0300", que é o que
   * `String(data)` daria e o que `converterParaData_` não sabe ler.
   *
   * Faltava aqui, e por isso o caminho "ler outra planilha pelo Id" da
   * importação nunca tinha sido rodado por teste nenhum — nem o dos casos.
   */
  getDisplayValues() {
    return this.getValues().map((linha) => linha.map(comoAPessoaVe));
  }
  /**
   * O localizador do Sheets (Etapa 63): procura do lado do Google e devolve
   * só as células que bateram. Uma ida, e nenhuma célula trazida para cá —
   * é por isso que ele existe.
   *
   * Procura no texto que a célula MOSTRA, como o de verdade. Só o que o PGO
   * usa: expressão regular, caixa, célula inteira e findAll.
   */
  createTextFinder(texto) {
    return new Localizador(this, String(texto));
  }
  setValues(matriz) {
    medidor.idasParaGravar++;
    medidor.celulasGravadas += this.nLinhas * this.nColunas;
    for (let i = 0; i < this.nLinhas; i++) {
      for (let j = 0; j < this.nColunas; j++) {
        const l = this.linha - 1 + i;
        const c = this.coluna - 1 + j;
        this.aba.valores[l][c] = converterComoOPlanilhas(matriz[i][j], this.aba.formatos[l][c]);
      }
    }
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
  /* Só o conteúdo, sem mexer no formato — é o que o gerador das abas de
     análise usa antes de reescrever a aba inteira. */
  clearContent() {
    for (let i = 0; i < this.nLinhas; i++) {
      for (let j = 0; j < this.nColunas; j++) {
        this.aba.valores[this.linha - 1 + i][this.coluna - 1 + j] = '';
      }
    }
    return this;
  }
  setNumberFormat(formato) {
    for (let i = 0; i < this.nLinhas; i++) {
      for (let j = 0; j < this.nColunas; j++) {
        this.aba.formatos[this.linha - 1 + i][this.coluna - 1 + j] = formato;
      }
    }
    return this;
  }
  setNumberFormats(matriz) {
    medidor.idasParaGravar++;
    for (let i = 0; i < this.nLinhas; i++) {
      for (let j = 0; j < this.nColunas; j++) {
        this.aba.formatos[this.linha - 1 + i][this.coluna - 1 + j] = matriz[i][j];
      }
    }
    return this;
  }
  getNumberFormats() {
    medidor.idasParaLer++;
    medidor.celulasLidas += this.nLinhas * this.nColunas;
    const saida = [];
    for (let i = 0; i < this.nLinhas; i++) {
      const linha = [];
      for (let j = 0; j < this.nColunas; j++) {
        linha.push(this.aba.formatos[this.linha - 1 + i][this.coluna - 1 + j]);
      }
      saida.push(linha);
    }
    return saida;
  }
  setFontWeight() { return this; }
  /** Só o caso usado pelo produto: subir a partir do fundo de uma coluna. */
  getNextDataCell() {
    const c = this.coluna - 1;
    for (let l = this.linha - 1; l >= 0; l--) {
      const v = this.aba.valores[l][c];
      if (v !== '' && v !== null && v !== undefined) {
        return new Faixa(this.aba, l + 1, this.coluna, 1, 1);
      }
    }
    return new Faixa(this.aba, 1, this.coluna, 1, 1);
  }
}

let numeroDaProximaAba = 0;
class Aba {
  constructor(nome, linhas = 1000, colunas = 26) {
    this.nome = nome;
    // O "gid" do link da aba (Etapa 100): um número que não muda com o nome.
    this.numeroDaAba = numeroDaProximaAba++;
    this.valores = Array.from({ length: linhas }, () => new Array(colunas).fill(''));
    this.formatos = Array.from({ length: linhas }, () => new Array(colunas).fill(''));
    this.congeladas = 0;
  }
  getName() { return this.nome; }
  getSheetId() { return this.numeroDaAba; }
  /* O Sheets de verdade renomeia aba, e a migração de uma instalação
     existente depende disso. Sem este método, o teste da migração não teria
     como rodar — e migração sem teste é a que ninguém confere antes de usar
     na planilha de produção. */
  setName(novo) { this.nome = novo; return this; }
  getMaxRows() { return this.valores.length; }
  getConditionalFormatRules() { return (this.regrasDeFormatacao || []).slice(); }
  getMaxColumns() { return this.valores[0] ? this.valores[0].length : 0; }
  getRange(l, c, nl = 1, nc = 1) {
    medidor.faixasPedidas++;
    if (l + nl - 1 > this.getMaxRows() || c + nc - 1 > this.getMaxColumns()) {
      throw new Error('Fora da grade: ' + this.nome + ' (' + l + ',' + c +
        ' por ' + nl + 'x' + nc + ') — grade ' + this.getMaxRows() + 'x' +
        this.getMaxColumns());
    }
    return new Faixa(this, l, c, nl, nc);
  }
  getLastRow() {
    medidor.ultimasLinhas++;
    for (let l = this.valores.length - 1; l >= 0; l--) {
      if (this.valores[l].some((v) => v !== '' && v !== null && v !== undefined)) {
        return l + 1;
      }
    }
    return 0;
  }
  getLastColumn() {
    medidor.ultimasColunas++;
    let ultima = 0;
    for (let l = 0; l < this.valores.length; l++) {
      for (let c = this.valores[l].length - 1; c >= ultima; c--) {
        const v = this.valores[l][c];
        if (v !== '' && v !== null && v !== undefined) { ultima = Math.max(ultima, c + 1); break; }
      }
    }
    return ultima;
  }
  setFrozenRows(n) { this.congeladas = n; return this; }
  insertRowsAfter(depois, quantas) {
    const largura = this.getMaxColumns();
    // Um splice só, e não `quantas` splices: inserir 200 mil linhas uma a uma
    // é O(n²) e travaria o teste de estresse sem dizer nada sobre o produto.
    const novasValores = Array.from({ length: quantas },
      () => new Array(largura).fill(''));
    const novasFormatos = Array.from({ length: quantas },
      () => new Array(largura).fill(''));
    this.valores.splice(depois, 0, ...novasValores);
    this.formatos.splice(depois, 0, ...novasFormatos);
    return this;
  }
  deleteRows(inicio, quantas) {
    this.valores.splice(inicio - 1, quantas);
    this.formatos.splice(inicio - 1, quantas);
    return this;
  }
  insertColumnsAfter(depois, quantas) {
    for (let l = 0; l < this.valores.length; l++) {
      for (let i = 0; i < quantas; i++) {
        this.valores[l].splice(depois + i, 0, '');
        this.formatos[l].splice(depois + i, 0, '');
      }
    }
    return this;
  }
  insertColumnsBefore(antes, quantas) { return this.insertColumnsAfter(antes - 1, quantas); }
  deleteColumns(inicio, quantas) {
    for (let l = 0; l < this.valores.length; l++) {
      this.valores[l].splice(inicio - 1, quantas);
      this.formatos[l].splice(inicio - 1, quantas);
    }
    return this;
  }
}

/**
 * O MEDIDOR.
 *
 * No Apps Script o que custa não é a conta em JavaScript: é cada ida ao
 * serviço de planilha e ao de propriedades. Uma chamada dessas leva dezenas de
 * milissegundos, e a execução inteira tem seis minutos. Medir o RELÓGIO do
 * Node não diz nada sobre isso — medir as IDAS diz tudo.
 *
 * Fica sempre ligado: um contador que só incrementa não pesa, e ligar só no
 * teste de estresse daria números diferentes dos do dia a dia.
 */
const medidor = {
  celulasLidas: 0,
  celulasGravadas: 0,
  idasParaLer: 0,
  idasParaGravar: 0,
  faixasPedidas: 0,
  buscasRapidas: 0,
  propriedadesLidas: 0,
  propriedadesGravadas: 0,
  travasPedidas: 0,
  // Medição M3 (Etapa 86): chamadas que também atravessam a fronteira do
  // Apps Script e que a conta de idas não via. Ficam à parte, para as contas
  // de antes continuarem comparáveis.
  abasPedidas: 0,       // getSheetByName
  ultimasLinhas: 0,     // getLastRow
  ultimasColunas: 0,    // getLastColumn
  // O CacheService também é ida ao serviço — barata (uns 10 ms), mas é. Fica
  // contado à parte, para a conta das idas à PLANILHA continuar comparável.
  cacheLidos: 0,
  cacheGravados: 0,
  zerar() {
    this.celulasLidas = 0; this.celulasGravadas = 0;
    this.idasParaLer = 0; this.idasParaGravar = 0; this.faixasPedidas = 0;
    this.buscasRapidas = 0;
    this.propriedadesLidas = 0; this.propriedadesGravadas = 0;
    this.travasPedidas = 0;
    this.abasPedidas = 0; this.ultimasLinhas = 0; this.ultimasColunas = 0;
    this.cacheLidos = 0; this.cacheGravados = 0;
    return this;
  },
  retrato() {
    return {
      celulasLidas: this.celulasLidas, celulasGravadas: this.celulasGravadas,
      idasParaLer: this.idasParaLer, idasParaGravar: this.idasParaGravar,
      faixasPedidas: this.faixasPedidas,
      buscasRapidas: this.buscasRapidas,
      propriedadesLidas: this.propriedadesLidas,
      propriedadesGravadas: this.propriedadesGravadas,
      travasPedidas: this.travasPedidas,
      cacheLidos: this.cacheLidos,
      cacheGravados: this.cacheGravados,
      abasPedidas: this.abasPedidas, ultimasLinhas: this.ultimasLinhas,
      ultimasColunas: this.ultimasColunas,
      // Todas as chamadas à planilha (M3): as idas de sempre, as buscas do
      // localizador e as de estrutura (aba, última linha, última coluna).
      chamadasNoTotal: this.idasParaLer + this.idasParaGravar + this.propriedadesLidas
        + this.propriedadesGravadas + this.buscasRapidas + this.abasPedidas
        + this.ultimasLinhas + this.ultimasColunas,
      // O que o Apps Script realmente cobra: cada ida ao serviço.
      idasNoTotal: this.idasParaLer + this.idasParaGravar
        + this.propriedadesLidas + this.propriedadesGravadas
    };
  }
};

class Planilha {
  /** O nome da planilha. O laudo dos cadastros mostra qual foi aberta. */
  getName() { return this.nome || 'Planilha de teste'; }

  constructor(id = 'planilha-principal') {
    this.abas = []; this.fuso = 'Etc/GMT'; this.id = id;
  }
  /* O Sheets de verdade tem Id, e o arquivo da auditoria se apoia nele para
     recusar o Id da própria planilha como destino. */
  getId() { return this.id; }
  /*
    `linhas` e `colunas` existem porque a aba de uma planilha de VERDADE nasce
    do tamanho do que foi colado nela: quem joga 2100 corretoras numa aba nova
    fica com 2100 linhas, e não com as 1000 do padrão. Sem isto, o teste do
    teto da importação quebrava na grade do simulador antes de chegar ao teto
    que ele queria provar.
  */
  insertSheet(nome, linhas, colunas) {
    const a = new Aba(nome, linhas, colunas);
    this.abas.push(a);
    return a;
  }
  getSheetByName(nome) { medidor.abasPedidas++; return this.abas.find((a) => a.nome === nome) || null; }
  /*
    Apagar aba de verdade, e não marcar como apagada.

    A migração desta rodada apaga a aba PRODUTOS a pedido do PO, e um
    `deleteSheet` que não apagasse deixaria o teste provar o contrário do que
    acontece na planilha: `getSheetByName('PRODUTOS')` continuaria achando a
    aba, e o teste do "rodar duas vezes não estraga nada" passaria por engano.
  */
  deleteSheet(aba) {
    const onde = this.abas.indexOf(aba);
    if (onde < 0) throw new Error('Essa aba não é desta planilha.');
    this.abas.splice(onde, 1);
    return this;
  }
  getSheets() { return this.abas.slice(); }
  setSpreadsheetTimeZone(f) { this.fuso = f; return this; }
  getSpreadsheetTimeZone() { return this.fuso; }
}

/** Monta o ambiente global falso que os arquivos .gs enxergam. */
function criarAmbienteFalso(email = 'analista@exemplo.com') {
  const planilha = new Planilha();
  // Cada ambiente nasce com o localizador enxergando direito.
  comportamentoDoLocalizador.cego = false;
  comportamentoDoLocalizador.torto = false;
  const propriedades = new Map();
  const propriedadesDoUsuario = new Map();
  const registros = [];
  let emailAtual = email;

  // Outras planilhas, abertas por Id — é assim que o sistema lê a base do
  // sistema anterior. Uma que não existe tem de ESTOURAR, como estoura no
  // Apps Script de verdade: se aqui ela devolvesse null, o teste da planilha
  // fora do ar passaria sem provar nada.
  const planilhasExternas = new Map();

  // Arquivos de tela "não copiados" para o projeto. O caso real: o arquivo
  // está na pasta do repositório — então os testes o enxergam — e não está no
  // projeto do Apps Script. Sem poder simular isso, o caminho de erro mais
  // comum de uma instalação nova ficaria sem teste.
  const telasEscondidas = new Set();
  const telasTrocadas = new Map();

  function exigirTelaCopiada(nome) {
    if (telasEscondidas.has(nome)) {
      throw new Error('Nenhum arquivo HTML com o nome ' + nome
        + ' foi encontrado.');
    }
  }

  /*
   * O CacheService do script: um só para todas as execuções, como no Apps
   * Script. Respeita o prazo de cada valor pelo relógio de `cache.agora()`, que
   * o teste pode adiantar (`cache.adiantar(segundos)`) para provar que a
   * mudança feita direto na planilha aparece quando o prazo vence.
   */
  const valoresDoCache = new Map();
  // O fuso do PROJETO do Apps Script (Etapa 60): o certo, até o teste trocar.
  const ambienteDoFuso = { fusoDoProjeto: 'America/Sao_Paulo' };
  // A trava do script (Etapa 61): livre, até o teste ocupar.
  const ambienteDaTrava = { ocupada: false, esperas: [], seguradas: 0 };
  // Etapa 95: o que iria para a internet (o webhook do Google Chat). Nada sai
  // daqui: o teste lê os envios e escolhe a resposta (código, ou "cair").
  const ambienteDaRede = { envios: [], codigo: 200, cair: false };
  let adiantadoEmMs = 0;
  const cache = {
    agora: () => Date.now() + adiantadoEmMs,
    adiantar: (segundos) => { adiantadoEmMs += segundos * 1000; },
    limpar: () => valoresDoCache.clear(),
    chaves: () => Array.from(valoresDoCache.keys()),
    ler(chave) {
      const guardado = valoresDoCache.get(chave);
      if (!guardado) return null;
      if (guardado.vence <= cache.agora()) { valoresDoCache.delete(chave); return null; }
      return guardado.valor;
    },
    gravar(chave, valor, segundos) {
      const texto = String(valor);
      // O limite do Apps Script: 100 KB por valor. Passar disso ESTOURA lá.
      if (Buffer.byteLength(texto, 'utf8') > 100 * 1024) {
        throw new Error('Argument too large: value');
      }
      valoresDoCache.set(chave, { valor: texto, vence: cache.agora() + (segundos || 600) * 1000 });
    }
  };

  const ambiente = {
    medidor,
    planilha,
    cache,
    propriedades,
    propriedadesDoUsuario,
    registros,
    /** Troca quem está "logado", para testar cada perfil de acesso. */
    definirEmail(novo) { emailAtual = novo; },
    /** Finge que este arquivo de tela não foi copiado para o projeto. */
    esconderTela(nome) { telasEscondidas.add(nome); },
    /**
     * Finge que a cópia deste arquivo no projeto é OUTRA — mais velha, ou
     * cortada no meio. É o caso mais comum de uma cópia manual, e o que a
     * operação relatou como "desconfigurou a estilização".
     */
    trocarTelaPor(nome, conteudo) { telasTrocadas.set(nome, conteudo); },
    emailAtual() { return emailAtual; },
    get fusoDoProjeto() { return ambienteDoFuso.fusoDoProjeto; },
    set fusoDoProjeto(fuso) { ambienteDoFuso.fusoDoProjeto = fuso; },
    get localizadorCego() { return comportamentoDoLocalizador.cego; },
    set localizadorCego(sim) { comportamentoDoLocalizador.cego = !!sim; },
    get localizadorTorto() { return comportamentoDoLocalizador.torto; },
    set localizadorTorto(sim) { comportamentoDoLocalizador.torto = !!sim; },
    get travaOcupada() { return ambienteDaTrava.ocupada; },
    set travaOcupada(sim) { ambienteDaTrava.ocupada = !!sim; },
    get esperasDaTrava() { return ambienteDaTrava.esperas; },
    // Etapa 86 (B1): quantas travas foram pegas e ainda não soltas — tem de
    // voltar a zero até quando a gravação é recusada no meio.
    get travasSeguradas() { return ambienteDaTrava.seguradas; },
    get enviosDaRede() { return ambienteDaRede.envios; },
    set respostaDaRede(codigo) { ambienteDaRede.codigo = Number(codigo); },
    set redeFora(sim) { ambienteDaRede.cair = !!sim; },
    /**
     * Cria uma planilha "de fora" e devolve o Id.
     *
     * Duas formas de chamar, porque há duas coisas de fora a testar:
     *
     *   criarPlanilhaExterna('Legado 4.x', [[...]])  — UMA aba, para a base
     *     legada, que não tem contrato nenhum;
     *   criarPlanilhaExterna({ CORRETORAS: [[...]], SUSEP_BLOQUEADAS: [[...]] })  —
     *     VÁRIAS abas, para a planilha de cadastros, que tem uma por lista.
     */
    criarPlanilhaExterna(nomeDaAba, linhas) {
      const outra = new Planilha();

      if (nomeDaAba && typeof nomeDaAba === 'object') {
        Object.keys(nomeDaAba).forEach((nome) => {
          const conteudo = nomeDaAba[nome];
          const aba = outra.insertSheet(nome, ...tamanhoQueCabe(conteudo));
          if (conteudo && conteudo.length) {
            aba.getRange(1, 1, conteudo.length, conteudo[0].length)
              .setValues(conteudo);
          }
        });
      } else {
        const aba = outra.insertSheet(nomeDaAba || 'Página1',
          ...tamanhoQueCabe(linhas));
        if (linhas && linhas.length) {
          aba.getRange(1, 1, linhas.length, linhas[0].length).setValues(linhas);
        }
      }

      const id = 'planilha-externa-' + (planilhasExternas.size + 1);
      outra.id = id;
      planilhasExternas.set(id, outra);
      return id;
    },
    /**
     * A planilha externa, para o teste mexer nela POR FORA do PGO.
     *
     * É o que permite simular o caso real que mais preocupa numa base
     * compartilhada: alguém acrescentando uma linha direto lá, sem o PGO saber.
     */
    planilhaExternaPeloId(id) {
      if (!planilhasExternas.has(id)) {
        throw new Error('Não existe planilha externa com o Id "' + id + '".');
      }
      return planilhasExternas.get(id);
    },
    globais: {
      SpreadsheetApp: {
        getActive: () => planilha,
        openById: (id) => {
          // Abrir a PRÓPRIA planilha pelo Id funciona no Sheets de verdade.
          if (id === planilha.getId()) return planilha;
          if (!planilhasExternas.has(id)) {
            throw new Error('Unexpected error while getting the method or '
              + 'property openById on object SpreadsheetApp.');
          }
          return planilhasExternas.get(id);
        },
        Direction: { UP: 'UP', DOWN: 'DOWN' }
      },
      PropertiesService: {
        getScriptProperties: () => ({
          getProperty: (k) => {
            medidor.propriedadesLidas++;
            return propriedades.has(k) ? propriedades.get(k) : null;
          },
          setProperty: (k, v) => {
            medidor.propriedadesGravadas++;
            propriedades.set(k, String(v));
          },
          deleteProperty: (k) => { propriedades.delete(k); },
          getProperties: () => {
            medidor.propriedadesLidas++;
            const todas = {};
            propriedades.forEach((v, k) => { todas[k] = v; });
            return todas;
          }
        }),
        getUserProperties: () => ({
          getProperty: (k) =>
            (propriedadesDoUsuario.has(k) ? propriedadesDoUsuario.get(k) : null),
          setProperty: (k, v) => { propriedadesDoUsuario.set(k, String(v)); },
          deleteProperty: (k) => { propriedadesDoUsuario.delete(k); }
        })
      },
      HtmlService: {
        createTemplateFromFile(nome) {
          exigirTelaCopiada(nome);
          const fonte = telasTrocadas.has(nome) ? telasTrocadas.get(nome)
            : fs.readFileSync(path.join(PASTA_DAS_TELAS, nome + '.html'), 'utf8');
          const template = {
            /* O Apps Script devolve o arquivo cru, sem avaliar os scriptlets.
               É por aqui que o Diagnostico lê as telas para conferir se toda
               função que elas chamam existe no servidor. */
            getRawContent() { return fonte; },
            evaluate() {
              const variaveis = {};
              Object.keys(template).forEach((chave) => {
                if (chave !== 'evaluate' && chave !== 'getRawContent') {
                  variaveis[chave] = template[chave];
                }
              });
              return saidaHtml(montarTemplate(fonte, variaveis, ambiente.globais));
            }
          };
          return template;
        },
        createHtmlOutputFromFile(nome) {
          exigirTelaCopiada(nome);
          return saidaHtml(
            fs.readFileSync(path.join(PASTA_DAS_TELAS, nome + '.html'), 'utf8'));
        }
      },
      CacheService: {
        getScriptCache: () => ({
          get: (chave) => { medidor.cacheLidos++; return cache.ler(chave); },
          getAll: (chaves) => {
            medidor.cacheLidos++;
            const saida = {};
            chaves.forEach((k) => { const v = cache.ler(k); if (v !== null) saida[k] = v; });
            return saida;
          },
          put: (chave, valor, segundos) => { medidor.cacheGravados++; cache.gravar(chave, valor, segundos); },
          putAll: (valores, segundos) => {
            medidor.cacheGravados++;
            Object.keys(valores).forEach((k) => cache.gravar(k, valores[k], segundos));
          },
          remove: (chave) => { medidor.cacheGravados++; valoresDoCache.delete(chave); },
          removeAll: (chaves) => { medidor.cacheGravados++; chaves.forEach((k) => valoresDoCache.delete(k)); }
        })
      },
      LockService: {
        getScriptLock: () => ({
          // Etapa 61: o teste pode deixar a trava OCUPADA (ambiente.travaOcupada)
          // e ver quanto cada chamada aceitou esperar (ambiente.esperasDaTrava).
          tryLock: (ms) => {
            medidor.travasPedidas++;
            ambienteDaTrava.esperas.push(Number(ms) || 0);
            if (ambienteDaTrava.ocupada) return false;
            ambienteDaTrava.seguradas++;
            return true;
          },
          waitLock: () => { ambienteDaTrava.seguradas++; return true; },
          releaseLock: () => { if (ambienteDaTrava.seguradas > 0) ambienteDaTrava.seguradas--; }
        })
      },
      // Quem EXECUTA é o dono — quem criou o ambiente, como no editor. O
      // `comoUsuario` dos testes troca só quem CHAMA, que é o que acontece
      // quando outra pessoa usa o aplicativo publicado "como você".
      Session: {
        // O fuso do PROJETO (Etapa 60). O teste troca em ambiente.fusoDoProjeto.
        getScriptTimeZone: () => ambienteDoFuso.fusoDoProjeto,
        getActiveUser: () => ({ getEmail: () => emailAtual }),
        getEffectiveUser: () => ({ getEmail: () => email })
      },
      Logger: { log: (m) => registros.push(String(m)) },
      UrlFetchApp: {
        fetch: (url, opcoes) => {
          if (ambienteDaRede.cair) throw new Error('Address unavailable: ' + url);
          ambienteDaRede.envios.push({ url: String(url), opcoes: opcoes || {},
            corpo: opcoes && opcoes.payload ? JSON.parse(opcoes.payload) : null });
          const codigo = ambienteDaRede.codigo;
          return { getResponseCode: () => codigo, getContentText: () => (codigo === 200 ? '{}' : '{"error":"simulado"}') };
        }
      },
      Utilities: {
        // O envio único espera a gravação anterior em passos de 1 segundo; aqui
        // não há o que esperar — o teste controla o cache.
        sleep: () => {},
        /**
         * Formatação de verdade, e não String(data).
         *
         * Um formatador que devolve qualquer coisa faria o teste da barra
         * superior passar mostrando "Mon Sep 13 2026 ..." — que é exatamente
         * o que o produto NÃO pode mostrar.
         */
        formatDate: (data, fuso, padrao) => {
          const doisDigitos = (n) => (n < 10 ? '0' : '') + n;
          return String(padrao)
            .replace('yyyy', data.getFullYear())
            .replace('dd', doisDigitos(data.getDate()))
            .replace('MM', doisDigitos(data.getMonth() + 1))
            .replace('HH', doisDigitos(data.getHours()))
            .replace('mm', doisDigitos(data.getMinutes()));
        },
        getUuid: () => crypto.randomUUID(),
        DigestAlgorithm: { SHA_256: 'SHA_256' },
        Charset: { UTF_8: 'UTF_8' },
        /**
         * SHA-256 DE VERDADE, e não um atalho.
         *
         * O simulador do sistema anterior já teve `computeDigest: () => [1]`.
         * Os testes de senha passavam sem testar coisa alguma. Aqui usamos o
         * mesmo algoritmo do Google, e devolvemos bytes com sinal (-128 a 127)
         * como o Apps Script devolve — senão a conversão para hexadecimal
         * seria testada errada.
         */
        computeDigest: (algoritmo, texto) => {
          if (algoritmo !== 'SHA_256') {
            throw new Error('Algoritmo não simulado: ' + algoritmo);
          }
          const resumo = crypto.createHash('sha256').update(String(texto), 'utf8').digest();
          return Array.from(resumo).map((b) => (b > 127 ? b - 256 : b));
        }
      },
      console
    }
  };

  return ambiente;
}

module.exports = { medidor, criarAmbienteFalso, converterComoOPlanilhas };
