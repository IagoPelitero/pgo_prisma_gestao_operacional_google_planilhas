/**
 * ============================================================================
 * PGO — gerar-imagens.js · as telas do README, tiradas do sistema de verdade
 * ============================================================================
 *   node Evolucao/Testes/gerar-imagens.js
 *
 * ---------------------------------------------------------------------------
 * POR QUE ISTO É GERADO
 * ---------------------------------------------------------------------------
 * As imagens do README eram tiradas à mão, uma a uma. Elas envelhecem calado:
 * o README continua mostrando uma tela que não existe mais — com o nome
 * antigo, sem o botão novo — e quem abre o repositório acredita, porque foto
 * de tela é a coisa mais convincente que existe num README.
 *
 * É o achado 33 outra vez, no lugar mais visível do projeto: artefato que
 * repete informação do código não se digita, se gera.
 *
 * As fotos saem da PRÉVIA, que é montada pelo mesmo código do servidor — só a
 * ponte com o Google é substituída. Então o que aparece aqui é o que a
 * operação vai ver, e não uma maquete.
 *
 * Fica FORA da suíte pelo mesmo motivo que as outras varreduras de navegador:
 * `rodar.js` roda com node puro, sem instalar nada.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const RAIZ = path.join(__dirname, '..', '..');
const PREVIA = path.join(RAIZ, 'Evolucao', 'previa');
const DESTINO = path.join(RAIZ, 'Evolucao', 'imagens');
// O Chromium instalado, qualquer que seja a versão (Etapa 90: o caminho era fixo
// numa versão que o ambiente trocou). A mesma procura do ponta-a-ponta.js.
const NAVEGADOR = (function () {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  if (!fs.existsSync(base)) return undefined;
  const pasta = fs.readdirSync(base).sort().reverse().find((nome) => nome.indexOf('chromium-') === 0);
  const caminho = pasta ? path.join(base, pasta, 'chrome-linux', 'chrome') : '';
  return caminho && fs.existsSync(caminho) ? caminho : undefined;
})();

/** Monitor de trabalho: é onde a operação abre o sistema. */
const TELA_CHEIA = { width: 1440, height: 900 };
/** Celular: metade da operação trabalha no telefone. */
const CELULAR = { width: 390, height: 844 };

/**
 * O que cada foto mostra.
 *
 * `tela` é a CHAVE da tela, a mesma que o menu usa. `inteira` tira a página
 * toda, e não só a primeira dobra — vale para as telas que se leem rolando.
 */
const FOTOS = [
  { arquivo: 'sistema-tema-padrao', tela: 'trabalho', tema: 'padrao' },
  { arquivo: 'sistema-tema-rosa', tela: 'trabalho', tema: 'rosa' },
  { arquivo: 'sistema-tema-escuro', tela: 'trabalho', tema: 'dark' },
  { arquivo: 'sistema-tema-brasil', tela: 'trabalho', tema: 'brasil' },

  { arquivo: 'tela-trabalho', tela: 'trabalho', inteira: true },
  { arquivo: 'tela-cadastrar-caso', tela: 'cadastrarCaso', inteira: true },
  { arquivo: 'tela-buscar-caso', tela: 'buscarCaso' },
  { arquivo: 'tela-tabela-corretoras', tela: 'tabelaCorretoras', inteira: true },
  { arquivo: 'tela-importacao', tela: 'importacao', inteira: true },
  // O VG é o terceiro canal do Trabalho, e a foto precisa TROCAR de canal para
  // chegar nele — senão sai a RET de novo. É também a única foto em que o
  // alerta vermelho aparece, e por isso ela existe.
  { arquivo: 'tela-vg', tela: 'trabalho', canal: 'VG', inteira: true },
  { arquivo: 'tela-produtividade', tela: 'produtividade', inteira: true },
  { arquivo: 'tela-configuracoes', tela: 'configuracoes', inteira: true },

  { arquivo: 'sistema-no-celular', tela: 'trabalho', janela: CELULAR, inteira: true },

  // A Produtividade da Mesa Diamante, com os atendidos do sistema somados aos do
  // chat: só ela tem o bloco, e a foto precisa TROCAR de canal para chegar nele.
  // Desde a Etapa 39 os atendidos moram numa aba da Produtividade da Mesa, e a
  // foto clica nela.
  { arquivo: 'tela-produtividade-mesa', tela: 'produtividade', canal: 'Mesa', inteira: true,
    clique: '[data-aba-da-mesa="atendidos"]' },

  // Os Painéis e o caso aberto moram a um clique da tela. Até a Etapa 106 estas duas
  // eram tiradas à mão: a dos Painéis ficou três meses mostrando o menu antigo.
  { arquivo: 'tela-configuracoes-paineis', tela: 'configuracoes', clique: '[data-secao="paineis"]' },
  { arquivo: 'tela-caso-em-modal', tela: 'trabalho', clique: '[data-trabalhar]' },

  // O aviso dos casos perto de vencer, aberto pelo "Ver os casos" da faixa.
  // Nas outras fotos ele fica fechado.
  { arquivo: 'tela-aviso-de-prazo', tela: 'trabalho', comOAviso: true }
];

/** Fecha o aviso dos casos perto de vencer, se ele abriu: o véu cobre a tela. */
async function fecharOAvisoDePrazo(pagina) {
  if (await pagina.locator('#dialogo-prazo').count()) {
    await pagina.click('#fechar-aviso-de-prazo');
    await pagina.waitForTimeout(200);
  }
}

async function esperarATelaMontar(pagina) {
  // A prévia responde na hora, mas o desenho dos gráficos acontece depois. Sem
  // esta espera, metade das fotos sai com o esqueleto de carregamento.
  await pagina.waitForTimeout(1200);
  await pagina.waitForFunction(() => {
    const carregando = document.querySelectorAll('.carregando-campos');
    return carregando.length === 0;
  }, { timeout: 15000 }).catch(() => {});
  await pagina.waitForTimeout(400);
}

async function gerar() {
  if (!fs.existsSync(path.join(PREVIA, 'sistema.html'))) {
    throw new Error('A prévia não existe. Rode antes:\n'
      + '  node Evolucao/Testes/gerar-previa.js');
  }
  fs.mkdirSync(DESTINO, { recursive: true });

  // Em português, como o Chrome da operação: sem isto, os campos de data saem "11/16/2026".
  const navegador = await chromium.launch(Object.assign(NAVEGADOR ? { executablePath: NAVEGADOR } : {}, {
    args: ['--lang=pt-BR'], env: Object.assign({}, process.env, { LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' }) }));
  const endereco = 'file://' + path.join(PREVIA, 'sistema.html');
  const feitas = [];

  // Três por vez: cada foto abre a prévia do zero, então uma não espera a outra.
  const fila = FOTOS.slice();
  const tirar = async () => {
    for (let foto = fila.shift(); foto; foto = fila.shift()) await umaFoto(foto);
  };
  const umaFoto = async (foto) => {
    const pagina = await navegador.newPage({ viewport: foto.janela || TELA_CHEIA, locale: 'pt-BR' });
    await pagina.goto(endereco + '#' + foto.tela);
    await esperarATelaMontar(pagina);
    // O aviso de prazo mora na faixa (Etapa 90): a foto dele clica no "Ver os casos".
    if (foto.comOAviso && await pagina.locator('#ver-casos-do-prazo').count()) {
      await pagina.click('#ver-casos-do-prazo');
      await pagina.waitForTimeout(400);
    }
    if (foto.comOAviso && !await pagina.locator('#dialogo-prazo').count()) {
      throw new Error('a foto "' + foto.arquivo + '" é do aviso de prazo, e ele não abriu');
    }
    if (!foto.comOAviso) await fecharOAvisoDePrazo(pagina);

    if (foto.tema) {
      await pagina.click('[data-tema="' + foto.tema + '"]');
      await pagina.waitForTimeout(500);
    }

    // Trocar de canal, quando a foto é de um canal específico. Procura pelo
    // NOME, e não pela posição: no dia em que nascer um quarto canal, a
    // terceira posição pode ser outra coisa.
    if (foto.canal) {
      const botao = pagina.locator('[data-canal]', { hasText: foto.canal }).first();
      if (!await botao.count()) {
        throw new Error('a foto "' + foto.arquivo + '" pede o canal "'
          + foto.canal + '", e ele não está na tela');
      }
      await botao.click();
      await esperarATelaMontar(pagina);
      await fecharOAvisoDePrazo(pagina);
    }

    // Um clique a mais dentro da tela (uma aba), quando a foto pede.
    if (foto.clique) {
      if (!await pagina.locator(foto.clique).count()) {
        throw new Error('a foto "' + foto.arquivo + '" pede o clique em ' + foto.clique
          + ', e ele não está na tela');
      }
      await pagina.locator(foto.clique).first().click();
      await esperarATelaMontar(pagina);
    }

    const caminho = path.join(DESTINO, foto.arquivo + '.png');
    await pagina.screenshot({ path: caminho, fullPage: foto.inteira === true });
    feitas.push({
      arquivo: foto.arquivo + '.png',
      bytes: fs.statSync(caminho).size
    });
    await pagina.close();
  };
  await Promise.all([tirar(), tirar(), tirar()]);

  // A tela de quem não está cadastrado mora noutro arquivo: ela é servida
  // antes de o sistema existir, e é justamente esse o ponto dela.
  const semAcesso = await navegador.newPage({ viewport: TELA_CHEIA });
  await semAcesso.goto('file://' + path.join(PREVIA, 'sem-acesso.html'));
  await semAcesso.waitForTimeout(800);
  const caminhoSemAcesso = path.join(DESTINO, 'tela-sem-acesso.png');
  await semAcesso.screenshot({ path: caminhoSemAcesso });
  feitas.push({
    arquivo: 'tela-sem-acesso.png',
    bytes: fs.statSync(caminhoSemAcesso).size
  });

  await navegador.close();
  return feitas;
}

if (require.main === module) {
  gerar().then((feitas) => {
    console.log('\nImagens em ' + DESTINO);
    feitas.forEach((uma) => {
      console.log('  ' + uma.arquivo.padEnd(32)
        + Math.round(uma.bytes / 1024) + ' KB');
    });
    console.log('  ' + feitas.length + ' imagens\n');
  }).catch((erro) => {
    console.error('\nNão deu para gerar as imagens: ' + erro.message + '\n');
    process.exitCode = 1;
  });
}

module.exports = { gerar, FOTOS };
