/**
 * ============================================================================
 * PGO — testes-202.js · a área responsável, a tabulação e o sub assunto (Etapa 102)
 * ============================================================================
 * Pedido do PO (14/12/2026), Produtividade RECC › Mesa Diamante › Atendidos:
 * "um gráfico para trazer a área responsável nos casos de e-mail; outro para o
 * chat trazendo as tabulações e sub assuntos". Respostas dele: a área em Todos
 * e E-mail (só os casos de e-mail), a tabulação e o sub assunto em Todos e Chat
 * (só o chat), como a Fila (1a); os sem área entram no gráfico (2a); dois
 * gráficos separados para o chat (3a); top 5 (4b); barras deitadas (5).
 * E: "valida os demais e ajusta" — a conferência dos gráficos que já existiam.
 * ============================================================================
 */

const { carregar, secao, teste, igual, verdadeiro } = require('./ferramentas');

const hoje = () => { const d = new Date(); d.setHours(10, 0, 0, 0); return d; };

/** A Mesa com casos de e-mail (com e sem área) e atendimentos do chat (com tabulação e sub assunto). */
function mesa() {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  t.mesa = t.chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_MESA');
  const caso = (area, finalizado, ramo) => ({ 'Data de entrada': hoje(), Analista: 'Ana Martins',
    'Nome do segurado': 'S', 'Área responsável': area, 'Data da finalização': finalizado ? hoje() : '',
    Ramo: ramo || 'Vida em grupo' });
  t.chamar('inserirVariosRegistros_')('BASE_MESA', [
    caso('Emissão', true), caso('Emissão', false), caso('Emissão', true, 'Vida individual'),
    caso('Cobrança', true), caso('Cobrança', true),
    caso('Sinistro', true), caso('Cadastro', false), caso('Comissões', true), caso('Jurídico', true),
    caso('', true), caso('', true), caso('', false)
  ]);
  const chat = (tabulacao, subassunto, ramo) => ({ Data: hoje(), Analista: 'Ana Martins', 'Tabulação': tabulacao,
    'Sub assunto': subassunto, Ramo: ramo || 'Vida em grupo', SUSEP: '', Assunto: 'A' });
  t.chamar('inserirVariosRegistros_')('ATENDIMENTOS_CHAT', [
    chat('Dúvida', 'Documentação'), chat('Dúvida', 'Documentação'), chat('Dúvida', 'Prazo'),
    chat('Boleto', 'Vencido', 'Vida individual'), chat('Boleto', 'Vencido'),
    chat('Emissão', 'Prazo'), chat('Cadastro', 'Endereço'), chat('Cancelamento', 'Inadimplência'),
    chat('Outros', 'Outros'), chat('', '')
  ]);
  t.painel = () => t.chamar('produtividadeDaEquipe')(t.mesa.id, {}, 30).atendimentos;
  t.grafico = (visao, titulo) => visao.graficos.find((g) => g.titulo === titulo);
  t.visao = (a, chave) => (chave === 'todos|total' ? a : a.visoes[chave]);
  t.barras = (g) => g.pontos.map((p) => p.rotulo + ':' + p.valor).join('|');
  return t;
}

const AREA = 'Área responsável (e-mail)';
const TAB = 'Atendimentos do chat por tabulação';
const SUB = 'Atendimentos do chat por sub assunto';

function rodarTestesDa202() {
  console.log('\nEtapa 102: a área responsável, a tabulação e o sub assunto (Mesa Diamante)');

  /* ----------------------------------------------------------------------- */
  secao('A área responsável dos casos de e-mail');

  teste('as 5 maiores e, sempre por último, os sem área: resolvido na célula e em aberto', () => {
    const t = mesa();
    const g = t.grafico(t.painel(), AREA);
    igual(t.barras(g), 'Emissão:3|Cobrança:2|Cadastro:1|Comissões:1|Jurídico:1|'
      + 'Sem área (resolvido na célula):2|Sem área (em aberto):1');
    igual(g.foraDoTopo, 1, 'o Sinistro (1) ficou fora do top 5');
    igual(g.tipo, 'barrasDeitadas');
    igual(g.pontos.filter((p) => p.tom === 'neutro').length, 2, 'os sem área em cinza');
  });

  teste('o "sem área" fica mesmo quando é menor que as 5 maiores', () => {
    const t = mesa();
    const g = t.grafico(t.painel(), AREA);
    verdadeiro(g.pontos.some((p) => p.rotulo === 'Sem área (em aberto)' && p.valor === 1));
  });

  teste('aparece em Todos e em E-mail, contando só o e-mail; não aparece em Chat', () => {
    const t = mesa();
    const a = t.painel();
    const doEmail = t.grafico(t.visao(a, 'sistema|total'), AREA);
    igual(t.barras(doEmail), t.barras(t.grafico(a, AREA)), 'Todos = E-mail: o chat não tem área');
    verdadeiro(!t.grafico(t.visao(a, 'chat|total'), AREA), 'a visão Chat não tem a área');
  });

  teste('o ramo vale: Vida individual só tem a Emissão', () => {
    const t = mesa();
    igual(t.barras(t.grafico(t.visao(t.painel(), 'todos|vi'), AREA)), 'Emissão:1');
  });

  teste('canal sem a coluna da área: sem o gráfico', () => {
    const t = mesa();
    t.chamar('atualizarRegistro_')('CANAIS', t.mesa.id, { ColunaDaAreaResponsavel: '' });
    t.chamar('esquecerCacheDaConfiguracao_()');
    verdadeiro(!t.grafico(t.painel(), AREA));
  });

  /* ----------------------------------------------------------------------- */
  secao('A tabulação e o sub assunto do chat');

  teste('as 5 maiores tabulações; a linha sem tabulação fica de fora e é contada', () => {
    const t = mesa();
    const g = t.grafico(t.painel(), TAB);
    igual(t.barras(g), 'Dúvida:3|Boleto:2|Cadastro:1|Cancelamento:1|Emissão:1');
    igual(g.foraDoTopo, 1, 'Outros');
    igual(g.semInformacao, 1);
  });

  teste('os 5 maiores sub assuntos', () => {
    const t = mesa();
    igual(t.barras(t.grafico(t.painel(), SUB)), 'Documentação:2|Prazo:2|Vencido:2|Endereço:1|Inadimplência:1');
  });

  teste('aparecem em Todos e em Chat; não em E-mail; o ramo vale', () => {
    const t = mesa();
    const a = t.painel();
    igual(t.barras(t.grafico(t.visao(a, 'chat|total'), TAB)), t.barras(t.grafico(a, TAB)));
    verdadeiro(!t.grafico(t.visao(a, 'sistema|total'), TAB) && !t.grafico(t.visao(a, 'sistema|total'), SUB));
    igual(t.barras(t.grafico(t.visao(a, 'todos|vi'), TAB)), 'Boleto:1');
  });

  teste('na ordem aprovada: depois da fila, área, tabulação e sub assunto', () => {
    const t = mesa();
    const titulos = t.painel().graficos.map((g) => g.titulo);
    igual(titulos.slice(-4).join('|'), 'Atendimentos do chat por fila|' + AREA + '|' + TAB + '|' + SUB);
  });

  /* ----------------------------------------------------------------------- */
  secao('A conferência dos gráficos que já existiam (pedido do PO: "valida os demais")');

  teste('em todas as nove visões, cada gráfico soma o que diz contar', () => {
    const t = mesa();
    const a = t.painel();
    const chaves = ['todos|total'].concat(Object.keys(a.visoes));
    igual(chaves.length, 9);
    chaves.forEach((chave) => {
      const v = t.visao(a, chave);
      igual(v.totais.total, v.totais.sistema + v.totais.chat, chave + ': total = e-mail + chat');
      v.graficos.forEach((g) => {
        const soma = g.pontos.reduce((s, p) => s + p.valor, 0);
        igual(soma, g.total, chave + ' · ' + g.titulo + ': o total é a soma das barras');
        g.pontos.forEach((p) => igual(p.valor, p.sistema + p.chat, chave + ' · ' + g.titulo + ' · ' + p.rotulo));
        if (g.foraDoTopo) return;   // fora do topo, as barras são só as maiores
        const base = /chat por|por fila/.test(g.titulo) ? v.totais.chat
          : g.titulo === AREA ? v.totais.sistema : v.totais.total;
        igual(soma + g.semInformacao, base, chave + ' · ' + g.titulo + ': barras + sem informação = a base');
      });
    });
  });

  teste('nenhum gráfico repete título numa visão, nem passa do topo dele', () => {
    const t = mesa();
    const a = t.painel();
    ['todos|total'].concat(Object.keys(a.visoes)).forEach((chave) => {
      const titulos = t.visao(a, chave).graficos.map((g) => g.titulo);
      igual(new Set(titulos).size, titulos.length, chave);
      t.visao(a, chave).graficos.forEach((g) => {
        const semBaldes = g.pontos.filter((p) => String(p.chave).indexOf('__sem') !== 0).length;
        const topo = /^Top 5|tabulação|sub assunto|Área/.test(g.titulo) ? 5 : 15;
        verdadeiro(semBaldes <= topo, chave + ' · ' + g.titulo + ': ' + semBaldes + ' barras');
      });
    });
  });

  teste('o rodapé conta só as maiores, e cita os sem área à parte', () => {
    const { lerPeca } = require('./ferramentas');
    const tela = lerPeca('Produtividade');
    const ini = tela.indexOf('function soOsMaiores(');
    const fim = tela.indexOf('\n  }\n', ini) + 4;
    // eslint-disable-next-line no-new-func
    const soOsMaiores = new Function(tela.slice(ini, fim) + '; return soOsMaiores;')();
    const t = mesa();
    igual(soOsMaiores(t.grafico(t.painel(), AREA)),
      'Os 5 maiores (soma e % entre eles) e, por último, os casos sem área.');
    igual(soOsMaiores(t.grafico(t.painel(), TAB)), 'Os 5 maiores (soma e % entre eles).');
  });

  teste('a versão é a 2.02 (a próxima etapa troca este número)', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    igual(t.chamar('RECC_VERSAO').numero, '2.02');
  });
}

module.exports = { rodarTestesDa202 };
