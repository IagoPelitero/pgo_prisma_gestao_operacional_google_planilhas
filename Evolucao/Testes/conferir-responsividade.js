/**
 * ============================================================================
 * PGO — conferir-responsividade.js · nada pode quebrar em tela estreita
 * ============================================================================
 *   node Evolucao/Testes/conferir-responsividade.js
 *
 * Abre a prévia num navegador de verdade e percorre TODAS as telas em TODAS
 * as larguras que importam — do monitor de 1600 ao celular de 320 —, e cada
 * seção de Configurações com um item aberto. Em cada combinação, procura:
 *
 *   a página rolando na horizontal, que é o sintoma;
 *   o elemento que escapou da janela (ou do cartão dele), que é a causa;
 *   um texto ou controle por cima de outro, dentro da janela.
 *
 * Tabela larga dentro de uma caixa que rola de propósito NÃO conta: rolar a
 * tabela é a solução, e não o problema. A conferência sobe pelos pais do
 * elemento procurando um `overflow-x` que role, e só reclama quando não há.
 *
 * FICA FORA DA SUÍTE de propósito. `rodar.js` roda com `node` puro, sem
 * instalar nada — é o que permite qualquer pessoa conferir o sistema em dez
 * segundos. Esta conferência precisa de um navegador, e por isso é um
 * comando à parte. Quem não tiver Playwright recebe um recado dizendo isso,
 * e não um erro.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');

// TODAS as telas, e desta vez de verdade: a lista sai do código. Aqui já
// esteve escrita à mão, com CINCO nomes, sob um cabeçalho que prometia
// "TODAS". Ver telasDoSistema, no ferramentas.js.
const { telasDoSistema } = require('./ferramentas');

const TELAS = telasDoSistema();

/** As larguras que importam: monitor, notebook, tablet, celular. */
const LARGURAS = [1600, 1280, 1024, 900, 820, 768, 640, 540, 430, 390, 360, 320];

/** O primeiro item da lista de uma seção de Configurações: o campo, a pessoa, o nível, o canal… */
const PRIMEIRO_ITEM = ['campo', 'usuario', 'nivel', 'item', 'canal', 'sinalizador', 'analise']
  .map((qual) => '#config-lista [data-' + qual + ']:visible').join(', ');

function acharPlaywright() {
  try {
    return require('playwright');
  } catch (erro) {
    // Instalado globalmente é o caso comum de quem só quer conferir.
    for (const pasta of ['/opt/node22/lib/node_modules/playwright',
      '/usr/lib/node_modules/playwright', '/usr/local/lib/node_modules/playwright']) {
      try {
        if (fs.existsSync(pasta)) return require(pasta);
      } catch (outro) { /* tenta o próximo */ }
    }
  }
  return null;
}

/** O Chromium que o Playwright baixou, quando ele não se acha sozinho. */
function acharNavegador() {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  if (!fs.existsSync(base)) return undefined;
  const pasta = fs.readdirSync(base).find((nome) => nome.indexOf('chromium-') === 0);
  if (!pasta) return undefined;
  const caminho = path.join(base, pasta, 'chrome-linux', 'chrome');
  return fs.existsSync(caminho) ? caminho : undefined;
}

/** No navegador: o que está errado na tela de agora. */
function medirATela() {
  const escapou = Array.from(document.querySelectorAll('#miolo *')).filter((el) => {
    const caixa = el.getBoundingClientRect();
    if (!caixa.width && !caixa.height) return false;
    // Dentro de uma caixa que rola de propósito não é problema: rolar a
    // tabela é a solução, não o sintoma.
    let pai = el.parentElement;
    while (pai && pai !== document.body) {
      const estilo = getComputedStyle(pai);
      if (estilo.overflowX === 'auto' || estilo.overflowX === 'scroll') return false;
      pai = pai.parentElement;
    }
    return caixa.right > window.innerWidth + 1 || caixa.left < -1;
  });
  // E os BOTÕES CORTADOS PELA PRÓPRIA CÉLULA.
  //
  // A conferência acima ignora, de propósito, o que está dentro de uma
  // caixa que rola — rolar a tabela é a solução. Só que um botão pode
  // ficar cortado sem que nada role: a coluna de ações tem largura fixa,
  // e um botão a mais simplesmente passa da borda dela.
  //
  // Aconteceu ao acrescentar o excluir na fila: o botão existia no HTML,
  // o teste que procurava por ele passava, e na tela aparecia pela
  // metade. É o pior dos dois mundos — verde no teste, quebrado no olho.
  const cortados = Array.from(document.querySelectorAll('td.acoes-coluna'))
    .flatMap((celula) => {
      const borda = celula.getBoundingClientRect().right;
      return Array.from(celula.children).filter((botao) => {
        const caixa = botao.getBoundingClientRect();
        return caixa.width > 0 && caixa.right > borda + 1;
      });
    });

  /*
    E O QUE ESTÁ POR CIMA DE OUTRA COISA.

    As duas conferências acima pegam o que escapa da janela. Elas não
    pegavam o defeito que o PO apontou: "nas telas tem elementos que estão
    sobrepondo". Uma etiqueta de situação larga passava por cima do texto
    da coluna vizinha, dentro da janela, sem rolar nada — e as duas
    diziam que estava tudo certo.

    Aqui cada pedaço de texto e cada controle visível vira um retângulo,
    já RECORTADO pelas caixas que o cortam (texto com reticências não
    invade nada). Dois retângulos de elementos diferentes, que não estão
    um dentro do outro, não podem se cruzar. O que é preso à tela de
    propósito (a coluna de ações, a barra superior) só se compara com o
    que é preso junto: o que rola passa por baixo dele, e isso é desenho.
  */
  const visivel = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
      if (e.parentElement && e.parentElement.tagName === 'DETAILS'
        && !e.parentElement.open && e.tagName !== 'SUMMARY') return false;
    }
    return true;
  };
  const presoEm = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const p = getComputedStyle(e).position;
      if (p === 'sticky' || p === 'fixed') return e;
    }
    return null;
  };
  const recortado = (r, el) => {
    let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const c = e.getBoundingClientRect();
        x1 = Math.max(x1, c.left); y1 = Math.max(y1, c.top);
        x2 = Math.min(x2, c.right); y2 = Math.min(y2, c.bottom);
      }
    }
    return x2 > x1 && y2 > y1 ? { x1, y1, x2, y2 } : null;
  };
  const pedacos = [];
  const miolo = document.getElementById('miolo') || document.body;
  const andar = document.createTreeWalker(miolo, NodeFilter.SHOW_TEXT);
  let no;
  while ((no = andar.nextNode())) {
    const el = no.parentElement;
    if (!no.textContent.trim() || !el || el.closest('script,style,option,select')
      || !visivel(el)) continue;
    const faixa = document.createRange();
    faixa.selectNodeContents(no);
    Array.from(faixa.getClientRects()).forEach((r) => {
      const v = recortado(r, el);
      if (v) pedacos.push({ el, v, texto: no.textContent.trim().slice(0, 24) });
    });
  }
  miolo.querySelectorAll('input:not([type=hidden]), select, button, textarea')
    .forEach((el) => {
      if (!visivel(el)) return;
      const v = recortado(el.getBoundingClientRect(), el.parentElement);
      if (v) pedacos.push({ el, v, texto: '<' + el.tagName.toLowerCase() + '>' });
    });
  const sobrepostos = [];
  for (let i = 0; i < pedacos.length && sobrepostos.length < 3; i++) {
    for (let j = i + 1; j < pedacos.length; j++) {
      const a = pedacos[i], b = pedacos[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (presoEm(a.el) !== presoEm(b.el)) continue;
      const largura = Math.min(a.v.x2, b.v.x2) - Math.max(a.v.x1, b.v.x1);
      const altura = Math.min(a.v.y2, b.v.y2) - Math.max(a.v.y1, b.v.y1);
      if (largura > 2 && altura > 2) {
        sobrepostos.push('"' + a.texto + '" × "' + b.texto + '"');
        break;
      }
    }
  }

  /*
    E O QUE PASSA DA BORDA DO PRÓPRIO CARTÃO (Etapa 106), nas três colunas de
    Configurações. Num monitor largo, o painel de Níveis de acesso saía 600 px
    do cartão dele e continuava dentro da janela: nada acima via.
  */
  const foraDoCartao = Array.from(document.querySelectorAll('#config-secoes, #config-lista, #config-painel'))
    .flatMap((cartao) => {
      const borda = cartao.getBoundingClientRect();
      return Array.from(cartao.querySelectorAll('*')).filter((el) => {
        const caixa = el.getBoundingClientRect();
        if (caixa.width < 2 || caixa.height < 2 || el.closest('.so-leitor, svg')) return false;
        for (let pai = el.parentElement; pai !== cartao; pai = pai.parentElement) {
          if (getComputedStyle(pai).overflowX !== 'visible') return false;
        }
        return caixa.right > borda.right + 1 || caixa.left < borda.left - 1;
      });
    });

  return {
    sobrepostos: sobrepostos,
    rola: document.body.scrollWidth > window.innerWidth,
    fora: escapou.concat(foraDoCartao).slice(0, 3).map((el) => el.tagName.toLowerCase() + '.'
      + String(el.className.baseVal !== undefined
        ? el.className.baseVal : el.className).split(' ')[0]),
    cortados: cortados.slice(0, 3).map((el) => String(el.className)
      .split(' ')[0] + ' (' + (el.getAttribute('title') || el.textContent)
      .trim().slice(0, 22) + ')')
  };
}

/** A medida em palavras, ou '' quando nada quebrou. */
function oQueQuebrou(medida) {
  return (medida.rola ? ' · a página rola na horizontal' : '')
    + (medida.sobrepostos.length ? ' · um por cima do outro: ' + medida.sobrepostos.join(', ') : '')
    + (medida.fora.length ? ' · escapa: ' + medida.fora.join(', ') : '')
    + (medida.cortados.length ? ' · botão cortado pela coluna: ' + medida.cortados.join(', ') : '');
}

async function conferir() {
  const playwright = acharPlaywright();
  if (!playwright) {
    console.log('\nEsta conferência precisa do Playwright, que não está aqui.');
    console.log('  npm install -g playwright && npx playwright install chromium');
    console.log('A suíte de testes (node Evolucao/Testes/rodar.js) não precisa dele.\n');
    return 0;
  }

  const previa = path.join(__dirname, '..', 'previa', 'sistema.html');
  if (!fs.existsSync(previa)) {
    require('./gerar-previa').gerar(path.join(__dirname, '..', 'previa'));
  }

  const executablePath = acharNavegador();
  const navegador = await playwright.chromium.launch(
    executablePath ? { executablePath } : {});

  console.log('\nResponsividade — ' + TELAS.length + ' telas × '
    + LARGURAS.length + ' larguras');
  console.log('-'.repeat(60));

  const problemas = [];
  let combinacoes = 0;

  const conferirALargura = async (largura) => {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 } });
    pagina.on('pageerror', (erro) => {
      problemas.push(largura + 'px · erro de página: ' + erro.message);
    });
    await pagina.goto('file://' + previa);
    await pagina.waitForSelector('.lateral-item', { timeout: 15000 });

    const linha = [];
    for (const tela of TELAS) {
      combinacoes++;
      await pagina.evaluate((qual) => { location.hash = qual; }, tela);
      await pagina.waitForTimeout(900);

      const quebrou = oQueQuebrou(await pagina.evaluate(medirATela));
      if (quebrou) problemas.push(largura + 'px · ' + tela + quebrou);
      linha.push((quebrou ? '✗ ' : '· ') + tela);
    }

    /*
     * CONFIGURAÇÕES, SEÇÃO POR SEÇÃO (Etapa 106), cada uma sozinha e com o
     * primeiro item aberto à direita. A tela abre sempre em "Cadastrar Caso": o
     * que quebrava nas outras dez, este conferidor não via.
     */
    if (TELAS.indexOf('configuracoes') >= 0) {
      await pagina.evaluate(() => { location.hash = 'configuracoes'; });
      await pagina.waitForSelector('.config-secao[data-secao]', { timeout: 15000 });
      if (await pagina.locator('#dialogo-prazo').count()) await pagina.click('#fechar-aviso-de-prazo');
      const secoes = await pagina.$$eval('.config-secao[data-secao]', (es) => es.map((e) => e.getAttribute('data-secao')));
      for (const secao of secoes) {
        await pagina.click('.config-secao[data-secao="' + secao + '"]');
        await pagina.waitForTimeout(350);
        for (const passo of [secao, secao + ' com um item aberto']) {
          if (passo !== secao) {
            const item = pagina.locator(PRIMEIRO_ITEM).first();
            if (!await item.count()) break;
            await item.click();
            await pagina.waitForTimeout(250);
          }
          combinacoes++;
          const oQue = oQueQuebrou(await pagina.evaluate(medirATela));
          if (oQue) {
            problemas.push(largura + 'px · configurações, ' + passo + oQue);
            linha.push('✗ ' + passo);
          }
        }
      }
    }

    /*
     * A PRODUTIVIDADE DA MESA, num passe à parte.
     *
     * As conferências acima ignoram o que está dentro de uma caixa que rola de
     * propósito — e as tabelas de atendidos (sistema, chat, total) NÃO podem
     * rolar: os números são o pedido, e rolar esconderia justamente o Total. O
     * canal padrão é a RET, que não tem o bloco; só abrindo a Mesa ele aparece.
     */
    if (TELAS.indexOf('produtividade') >= 0) {
      combinacoes++;
      await pagina.evaluate(() => { location.hash = 'produtividade'; });
      await pagina.waitForTimeout(900);
      // O aviso dos casos perto de vencer, que o Trabalho abriu ao carregar, cobre a tela.
      if (await pagina.locator('#dialogo-prazo').count()) {
        await pagina.click('#fechar-aviso-de-prazo');
      }
      const daMesa = pagina.locator('[data-canal]', { hasText: 'Mesa' }).first();
      if (await daMesa.count()) {
        await daMesa.click();
        await pagina.waitForTimeout(900);
        // Os atendidos moram na aba "Atendidos" da Mesa (Etapa 39).
        const abaDosAtendidos = pagina.locator('[data-aba-da-mesa="atendidos"]');
        if (await abaDosAtendidos.count()) {
          await abaDosAtendidos.click();
          await pagina.waitForTimeout(500);
        }
        const rolando = await pagina.evaluate(() => {
          const achados = [];
          document.querySelectorAll('.atendimentos + .graficos .grafico').forEach((cartao) => {
            const caixa = cartao.querySelector('.rolagem-tabela');
            if (caixa && caixa.scrollWidth > caixa.clientWidth + 1) {
              achados.push(cartao.querySelector('h3').textContent);
            }
          });
          return { achados: achados, quantos: document.querySelectorAll('.atendimentos').length };
        });
        if (!rolando.quantos) {
          problemas.push(largura + 'px · produtividade da Mesa: o bloco de atendidos não apareceu');
        }
        rolando.achados.forEach((titulo) => {
          problemas.push(largura + 'px · produtividade da Mesa: a tabela de "' + titulo
            + '" rola na horizontal — o Total fica fora da vista');
        });
      } else {
        problemas.push(largura + 'px · a Produtividade não oferece o canal Mesa');
      }
    }
    linhas[largura] = String(largura).padStart(5) + 'px  ' + linha.join('   ');
    await pagina.close();
  };
  const linhas = {};
  const fila = LARGURAS.slice();
  await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
    while (fila.length) await conferirALargura(fila.shift());
  }));
  LARGURAS.forEach((largura) => console.log(linhas[largura]));

  await navegador.close();

  console.log('-'.repeat(60));
  if (problemas.length) {
    console.log(problemas.length + ' problema(s) em ' + combinacoes + ' combinações:\n');
    problemas.forEach((um) => console.log('  ' + um));
    console.log('');
    return 1;
  }
  console.log(combinacoes + ' combinações, nenhuma quebra\n');
  return 0;
}

if (require.main === module) {
  conferir().then((codigo) => { process.exitCode = codigo; });
}

module.exports = { conferir };
