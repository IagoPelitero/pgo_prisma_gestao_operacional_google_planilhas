/**
 * ============================================================================
 * PGO — testes-199.js · retidos por contato, as pontas da fila e as datas (Etapa 99)
 * ============================================================================
 * Pedidos do PO (03/12/2026):
 *   - Produtividade › Tentativas: "a porcentagem de retidos em cima de cada
 *     contato com sucesso — retido no contato 1 / pelos sucessos no contato 1 —
 *     e o valor de prêmio retido". Só o total da equipe (a imagem aprovada); a
 *     tabela por analista fica como era.
 *   - Trabalho: "a página só permite voltar 1 por vez; não consigo voltar para
 *     o começo ou ir para o último" — « Primeira e Última ».
 *   - A aba ERROS mostrou 2 a 6 s "formatando datas". Aprovado fazer a conta da
 *     data no código, com o mesmo texto e as mesmas regras (a data futura
 *     recusada, o dd/mm/aaaa — a pergunta dele).
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { carregar, secao, teste, igual, verdadeiro, contem } = require('./ferramentas');

const R = 'data de recepção do protocolo';
const ler = (nome) => fs.readFileSync(path.join(__dirname, '..', '..', 'Front-End', nome), 'utf8');

/** A RET com os casos do exemplo das tentativas, todos de hoje. */
function comTentativas() {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  t.ret = t.chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_RET');
  const hoje = new Date(); hoje.setHours(10, 0, 0, 0);
  const caso = (nome, status, extra) => Object.assign({ [R]: hoje, status, analista: 'Ana Martins',
    'nome do cliente': nome }, extra || {});
  const contato = { 'Data do 1º contato': hoje };
  const doisContatos = { 'Data do 1º contato': hoje, 'Data do 2º contato': hoje };
  t.chamar('inserirVariosRegistros_')('BASE_RET', [
    caso('R1', 'Retido', { 'Data reteve': hoje, 'valor do prêmio retido': 100 }),
    caso('R2', 'Retido', { 'Data reteve': hoje, 'valor do prêmio retido': 50.5 }),
    caso('N1', 'Não retido', { 'Data não reteve': hoje }),
    caso('R3', 'Retido', Object.assign({ 'Data reteve': hoje, 'valor do prêmio retido': 200 }, contato)),
    caso('N2', 'Não retido', Object.assign({ 'Data não reteve': hoje }, contato)),
    caso('N3', 'Não retido', Object.assign({ 'Data não reteve': hoje }, doisContatos)),
    caso('S1', 'Sem sucesso de contato', doisContatos),
    caso('P1', 'Pendente')
  ]);
  t.tentativas = () => t.chamar('produtividadeDaEquipe')(t.ret.id, {}).tentativas;
  return t;
}

/** O texto que o relógio de São Paulo daria, pelo Intl (tz de verdade). */
function emSaoPaulo(instante, formato) {
  const partes = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(instante)).forEach((p) => { partes[p.type] = p.value; });
  const mapa = { yyyy: partes.year, MM: partes.month, dd: partes.day, HH: partes.hour, mm: partes.minute, ss: partes.second };
  return formato.replace(/yyyy|MM|dd|HH|mm|ss/g, (pedaco) => mapa[pedaco]);
}

function rodarTestesDa199() {
  console.log('\nEtapa 99: retidos por contato, as pontas da fila e as datas sem o serviço');

  /* ----------------------------------------------------------------------- */
  secao('Retidos por contato: o total da equipe');

  teste('em cada contato: sucessos, retidos, a % (retidos ÷ sucessos) e o prêmio retido; e o total', () => {
    const dados = comTentativas().tentativas().retidosPorContato;
    const linha = (l) => [l.contato, l.sucessos, l.retidos, l.percentual, l.premio].join(' | ');
    // 1º: R1, R2, N1 · 2º: R3, N2 · 3º: N3. "Sem sucesso" e "Pendente" não são sucesso.
    igual(dados.linhas.map(linha).join(' / '),
      'No 1º contato | 3 | 2 | 67 | 150.5 / No 2º contato | 2 | 1 | 50 | 200 / No 3º contato | 1 | 0 | 0 | 0');
    igual(linha(dados.total), 'Total | 6 | 3 | 50 | 350.5');
    igual(dados.comPremio, true);
  });

  teste('contato sem nenhum sucesso: a % fica em branco, e não 0% nem erro', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    t.chamar('instalarRECC()');
    const ret = t.chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_RET');
    const hoje = new Date(); hoje.setHours(10, 0, 0, 0);
    t.chamar('inserirVariosRegistros_')('BASE_RET', [{ [R]: hoje, status: 'Pendente', 'nome do cliente': 'X' }]);
    const dados = t.chamar('produtividadeDaEquipe')(ret.id, {}).tentativas.retidosPorContato;
    igual(dados.linhas.every((l) => l.sucessos === 0 && l.percentual === null), true);
    igual(dados.total.percentual, null);
  });

  teste('a tabela por analista fica como era: as mesmas colunas, nada de retidos nela', () => {
    const porAnalista = comTentativas().tentativas().porAnalista;
    igual(Object.keys(porAnalista[0]).sort().join(','), 'analista,media,porContato,semSucesso,sucessos');
  });

  teste('a tela: a tabela da equipe entre o gráfico e "Por analista", com o total e a explicação', () => {
    const tela = ler('Produtividade.html');
    contem(tela, "+ Graficos.desenhar(tentativas.grafico)\n      + desenharRetidosPorContato(tentativas.retidosPorContato)\n      + (porAnalista");
    contem(tela, "'<h5 class=\"prazo-titulo\">Retidos por contato · equipe</h5>'");
    contem(tela, '+ linha(dados.total, true)');
    contem(tela, "(uma.percentual === null ? '—' : uma.percentual + '%')");
    const estilos = ler('Estilos.html');
    contem(estilos, '.retidos-por-contato .linha-total td {');
    contem(estilos, '.retidos-por-contato .porcentagem-retida {');
  });

  /* ----------------------------------------------------------------------- */
  secao('A fila: « Primeira e Última »');

  teste('a barra tem as quatro, e as das pontas desligam na ponta', () => {
    const tela = ler('Trabalho.html');
    contem(tela, "data-pagina=\"primeira\"'\n      + (paginaDaFila <= 1 ? ' disabled' : '') + '>« Primeira</button>'");
    contem(tela, "data-pagina=\"ultima\"'\n      + (paginaDaFila >= paginas ? ' disabled' : '') + '>Última »</button>'");
    contem(tela, "if (qual === 'primeira') return 1;");
    contem(tela, "if (qual === 'ultima') return quantasPaginas();");
    contem(tela, 'var qual = paginaDoBotao(botao.getAttribute(\'data-pagina\'));');
  });

  teste('o servidor abre a última página direto, sem passar pelas do meio', () => {
    const t = comTentativas();
    const casos = [];
    for (let i = 0; i < 57; i++) casos.push({ [R]: new Date(), status: 'Pendente', 'nome do cliente': 'Fila ' + i });
    t.chamar('inserirVariosRegistros_')('BASE_RET', casos);
    const primeira = t.chamar('resumoDoCanal')(t.ret.id, {}, null, 10, false, 1, 1);
    const ultima = t.chamar('resumoDoCanal')(t.ret.id, {}, null, 10, false, 1, primeira.pagina.paginas);
    igual(ultima.pagina.atual, primeira.pagina.paginas);
    igual(ultima.pagina.inicio, (primeira.pagina.paginas - 1) * 10);
  });

  /* ----------------------------------------------------------------------- */
  secao('As datas sem o serviço: o mesmo texto, as mesmas regras');

  teste('com o deslocamento de São Paulo, o texto é o do relógio de lá — 30 mil instantes, e as meias-noites', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    t.chamar('RECC_DESLOCAMENTO_DO_FUSO = -3 * 3600000');
    const texto = t.chamar('textoDaDataSemOServico_');
    const formatos = ['yyyy-MM-dd', 'dd/MM/yyyy', 'dd/MM/yyyy HH:mm', 'HH:mm', 'yyyyMMdd', 'yyyy-MM-dd HH:mm'];
    const inicio = Date.UTC(2019, 2, 1);
    const fim = Date.UTC(2035, 11, 31);
    let diferentes = 0;
    let conferidos = 0;
    let semente = 7;
    const sorteio = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
    const instantes = [];
    for (let i = 0; i < 30000; i++) instantes.push(Math.floor(inicio + sorteio() * (fim - inicio)));
    // As viradas de dia em São Paulo (03:00 em UTC), um milissegundo antes e depois.
    for (let dia = 0; dia < 400; dia++) {
      const meiaNoite = Date.UTC(2026, 0, 1, 3, 0, 0) + dia * 86400000;
      instantes.push(meiaNoite - 1, meiaNoite, meiaNoite + 1);
    }
    instantes.forEach((instante) => {
      formatos.forEach((formato) => {
        conferidos++;
        if (texto(t.chamar('new Date(' + instante + ')'), formato) !== emSaoPaulo(instante, formato)) diferentes++;
      });
    });
    igual(diferentes, 0, conferidos + ' textos conferidos');
  });

  teste('antes de 2019 (horário de verão) e formato com letras: vai ao serviço, como antes', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    const texto = t.chamar('textoDaDataSemOServico_');
    igual(texto(t.chamar('new Date(2018, 11, 20, 10)'), 'dd/MM/yyyy'), null, 'dezembro de 2018');
    igual(texto(t.chamar('new Date(2026, 11, 3, 10)'), "dd 'de' MMMM"), null, 'mês por extenso');
    igual(texto(t.chamar('new Date(NaN)'), 'dd/MM/yyyy'), null, 'data inválida');
  });

  teste('se o fuso não for fixo (dois instantes com deslocamentos diferentes), o atalho se desliga', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    const U = t.ambiente.globais.Utilities;
    const original = U.formatDate;
    let chamadas = 0;
    // Um serviço "com horário de verão": seis meses atrás, uma hora a mais.
    U.formatDate = function (data, fuso, formato) {
      chamadas++;
      const deslocada = Date.now() - data.getTime() > 100 * 86400000 ? new Date(data.getTime() + 3600000) : data;
      return original.call(this, deslocada, fuso, formato);
    };
    try {
      t.chamar('RECC_DESLOCAMENTO_DO_FUSO = undefined');
      igual(t.chamar('deslocamentoDoFuso_()'), null);
      chamadas = 0;
      t.chamar('formatarData_')(t.chamar('new Date(2026, 10, 3, 10)'), 'dd/MM/yyyy');
      igual(chamadas, 1, 'foi ao serviço');
    } finally {
      U.formatDate = original;
      t.chamar('RECC_DESLOCAMENTO_DO_FUSO = undefined');
    }
  });

  teste('a Produtividade: de milhares de idas ao serviço para a medição do fuso, com a MESMA resposta', () => {
    const t = comTentativas();
    const lote = [];
    const hoje = new Date();
    for (let i = 0; i < 1500; i++) {
      const recebido = new Date(hoje.getTime() - i * 3600000 * 7);
      lote.push({ [R]: recebido, status: ['Retido', 'Não retido', 'Pendente'][i % 3], 'nome do cliente': 'D' + i,
        'Data reteve': i % 3 === 0 ? new Date(recebido.getTime() + 86400000 * 5) : '',
        'Data não reteve': i % 3 === 1 ? new Date(recebido.getTime() + 86400000 * 2) : '',
        'Data da última mudança de status': new Date(recebido.getTime() + 3600000) });
    }
    t.chamar('inserirVariosRegistros_')('BASE_RET', lote);
    const U = t.ambiente.globais.Utilities;
    const original = U.formatDate;
    let chamadas = 0;
    U.formatDate = function () { chamadas++; return original.apply(this, arguments); };
    const limpa = (r) => JSON.stringify(r, (k, v) => (k === 'ms' || k === 'tempo' ? undefined : v));
    const nova = () => t.chamar('(function(){ estruturasJaLidas = {}; registrosJaLidos = {}; RECC_DATAS_JA_FORMATADAS = {};'
      + ' RECC_DESLOCAMENTO_DO_FUSO = undefined; })()');
    try {
      const mes = { tipo: 'mes', mes: hoje.getFullYear() + '-' + ('0' + (hoje.getMonth() + 1)).slice(-2) };
      nova(); chamadas = 0;
      const agora = limpa(t.chamar('produtividadeDaEquipe')(t.ret.id, {}, mes));
      const comOAtalho = chamadas;
      t.chamar('RECC_DATAS_SEM_O_SERVICO = false');
      nova(); chamadas = 0;
      const antes = limpa(t.chamar('produtividadeDaEquipe')(t.ret.id, {}, mes));
      const semOAtalho = chamadas;
      igual(agora, antes, 'a mesma resposta, campo a campo');
      verdadeiro(comOAtalho <= 2, comOAtalho + ' idas ao serviço (a medição do fuso)');
      verdadeiro(semOAtalho > 1000, 'antes: ' + semOAtalho);
    } finally {
      U.formatDate = original;
      t.chamar('RECC_DATAS_SEM_O_SERVICO = true');
    }
  });

  teste('a pergunta do PO: data posterior a hoje continua recusada, e o formato continua dd/mm/aaaa', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    // Em São Paulo, 23h30 do dia 03/12 — em UTC já é dia 04.
    t.chamar('(function(){ var Real = Date; var fixo = Real.UTC(2026, 11, 4, 2, 30);'
      + ' var F = function(){ return arguments.length ? new (Function.prototype.bind.apply(Real,'
      + ' [null].concat([].slice.call(arguments))))() : new Real(fixo); };'
      + ' F.now = function(){ return fixo; }; F.UTC = Real.UTC; F.parse = Real.parse;'
      + ' F.prototype = Real.prototype; RECC_DATA_REAL_199 = Real; Date = F; return 1; })()');
    try {
      t.chamar('RECC_DESLOCAMENTO_DO_FUSO = -3 * 3600000');
      // O relógio de São Paulo, com objetos de data (a conta do servidor).
      const futuro = t.chamar('dataEstaNoFuturo_');
      igual(futuro(t.chamar('new RECC_DATA_REAL_199(RECC_DATA_REAL_199.UTC(2026, 11, 3, 15))')), false, '03/12, à tarde: hoje');
      igual(futuro(t.chamar('new RECC_DATA_REAL_199(RECC_DATA_REAL_199.UTC(2026, 11, 4, 15))')), true, '04/12: amanhã em São Paulo');
      igual(t.chamar('formatarData_')(t.chamar('new RECC_DATA_REAL_199(RECC_DATA_REAL_199.UTC(2026, 11, 4, 2, 30))'), 'dd/MM/yyyy'),
        '03/12/2026', 'o texto: dd/mm/aaaa, no dia de São Paulo');
    } finally {
      t.chamar('(function(){ Date = RECC_DATA_REAL_199; RECC_DESLOCAMENTO_DO_FUSO = undefined; return 1; })()');
    }
  });

  teste('a data DIGITADA: posterior a hoje recusada, hoje aceita, fora do dd/mm/aaaa recusada', () => {
    // A data digitada vira meia-noite no fuso de quem roda (na planilha, São
    // Paulo; aqui, o da máquina) — o deslocamento medido é o mesmo dos dois lados.
    const t = carregar('primeiro.adm@exemplo.com');
    t.chamar('(function(){ var Real = Date; var fixo = new Real(2026, 11, 3, 15).getTime();'
      + ' var F = function(){ return arguments.length ? new (Function.prototype.bind.apply(Real,'
      + ' [null].concat([].slice.call(arguments))))() : new Real(fixo); };'
      + ' F.now = function(){ return fixo; }; F.UTC = Real.UTC; F.parse = Real.parse;'
      + ' F.prototype = Real.prototype; RECC_DATA_REAL_199B = Real; Date = F; RECC_DESLOCAMENTO_DO_FUSO = undefined; return 1; })()');
    try {
      const conferir = t.chamar('conferirCampo_');
      contem(conferir({ tipo: 'data' }, '04/12/2026'), 'não pode ser no futuro');
      igual(conferir({ tipo: 'data' }, '03/12/2026'), '', 'hoje pode');
      igual(conferir({ tipo: 'data', aceitaFuturo: true }, '04/12/2026'), '', 'o campo que aceita futuro continua aceitando');
      contem(conferir({ tipo: 'data' }, 'amanhã'), 'precisa ser uma data no formato dd/mm/aaaa');
      verdadeiro(t.chamar('deslocamentoDoFuso_()') !== null, 'e foi pelo caminho novo');
    } finally {
      t.chamar('(function(){ Date = RECC_DATA_REAL_199B; RECC_DESLOCAMENTO_DO_FUSO = undefined; return 1; })()');
    }
  });
}

module.exports = { rodarTestesDa199 };
