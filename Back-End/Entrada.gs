/**
 * ============================================================================
 * PGO — Entrada.gs · quem entra e o que pode
 * ============================================================================
 * Da porta da rua até o cadastro: o doGet que decide o que servir, os níveis
 * que dizem o que cada um alcança, e a lista de quem pode entrar.
 *
 * O QUE TEM AQUI DENTRO, nesta ordem:
 *
 *   1. A PORTA DE ENTRADA (doGet)
 *   2. NÍVEIS, ESCOPO E A SENHA DE ADMINISTRADOR
 *   3. O CADASTRO DE QUEM PODE ENTRAR
 *
 * Procure pelo banner com ##### para pular de uma seção à outra.
 * ============================================================================
 */

/* ############################################################################
   #
   #  SEÇÃO 1 de 3 · A PORTA DE ENTRADA (doGet)
   #
   ############################################################################ */

/**
 * ============================================================================
 * A porta de entrada
 * ============================================================================
 * doGet é a função que o Google chama quando alguém abre o endereço do
 * sistema. Ela decide entre duas coisas, e só duas:
 *
 *   e-mail cadastrado     → serve o sistema
 *   e-mail não cadastrado → serve a tela institucional, sem carregar dado
 *                           nenhum da planilha
 *
 * Aqui também mora o PACOTE DE PARTIDA: tudo que a tela precisa para se
 * montar chega numa ÚNICA ida ao servidor. Sete chamadas separadas custariam
 * sete viagens de rede e a tela piscaria montando aos pedaços.
 * ============================================================================
 */

/** Chamada pelo Google quando alguém abre o endereço do sistema. */
function doGet() {
  var quem = usuarioAtual_();
  var identidade = lerIdentidadeVisual_();

  if (!quem.cadastrado) {
    var bloqueio = HtmlService.createTemplateFromFile('SemAcesso');
    bloqueio.email = quem.email;
    bloqueio.motivo = quem.motivo;
    // O código da recusa, e não só a frase: o título da tela muda conforme o
    // caso, e comparar texto para decidir isso quebraria no dia em que
    // alguém corrigir uma vírgula na frase.
    bloqueio.situacao = quem.situacao || 'NAO_CADASTRADO';
    bloqueio.identidade = identidade;
    return bloqueio.evaluate()
      .setTitle(identidade.nome + ' — acesso não liberado')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  registrarUltimoAcesso_(quem.usuario);

  // A identidade PRECISA ser entregue ao template: o Index a usa no título e
  // na marca de abertura. Sem isso a página nem chega a ser montada.
  var pagina = HtmlService.createTemplateFromFile('Index');
  pagina.identidade = identidade;

  // E o pacote de partida vai JUNTO, dentro da própria página.
  //
  // Antes, abrir o sistema eram DUAS viagens ao servidor em fila: o doGet
  // trazia a página, e só então o navegador pedia o pacoteDePartida. A
  // segunda recomeçava do zero — outra execução, outro login, outra leitura
  // das mesmas abas — para devolver o que esta execução aqui JÁ TEM na mão.
  //
  // O que a operação sentia disso era a tela de "Conferindo o seu acesso…"
  // parada. Não era a planilha sendo lenta: era uma viagem inteira, com o
  // custo fixo de uma chamada do Apps Script, para repetir trabalho feito.
  //
  // A tela continua sabendo pedir o pacote pelo caminho antigo (ver
  // Aplicacao.html): se a injeção falhar, ela pergunta ao servidor como
  // sempre fez. Atalho que não tem volta vira um jeito novo de quebrar.
  pagina.pacoteDePartida = comoTextoParaDentroDeScript_(montarPacoteDePartida_(quem));

  return pagina.evaluate()
    .setTitle(identidade.nome)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * JSON pronto para morar dentro de uma tag <script> da página.
 *
 * O `<` vira `\u003c` — e isso não é capricho. Um valor de configuração que
 * contivesse o texto de fechamento de script encerraria a tag ali, no meio do
 * JSON, e o resto do pacote viraria HTML solto na página. Escapando o `<`, não
 * existe sequência que feche a tag, e o JSON continua válido: `\u003c` é
 * exatamente o mesmo caractere para quem faz JSON.parse.
 */
function comoTextoParaDentroDeScript_(valor) {
  return JSON.stringify(valor)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

/**
 * Cola um arquivo .html dentro de outro.
 * É assim que o Apps Script faz "incluir": não existe import de HTML.
 *
 * QUANDO O ARQUIVO NÃO ESTÁ NO PROJETO, o Apps Script diz apenas
 * "nenhum arquivo html com o nome X foi encontrado", com o número da linha —
 * e mais nada. Quem recebe isso não sabe se o nome está errado, se o arquivo
 * ficou para trás na cópia, ou se é defeito do sistema.
 *
 * Então trocamos a mensagem por uma que diz as três coisas que resolvem: o
 * nome EXATO que o projeto espera, a regra de nomenclatura (sem .html, sem
 * acento) e — o que mais poupa tempo — TODOS os arquivos que faltam, e não só
 * o primeiro. Sem isso a pessoa copia um, recarrega, descobre o próximo, e
 * repete quinze vezes.
 */
function incluir_(nomeDoArquivo) {
  var conteudo;
  try {
    conteudo = HtmlService.createHtmlOutputFromFile(nomeDoArquivo).getContent();
  } catch (erro) {
    throw new Error(recadoDoArquivoQueFalta_(nomeDoArquivo));
  }
  return semComentarios_(conteudo);
}

/**
 * AS TELAS VÃO PARA O NAVEGADOR SEM OS COMENTÁRIOS (Etapa 105, pedido do PO).
 * Os comentários explicam as decisões, e ficam no código; mas eram ~190 KB dos
 * ~820 KB que toda abertura do Prisma baixava, e ninguém os lê no navegador.
 *
 * Conservador de propósito — só sai a LINHA que é inteira comentário: a que
 * começa com "//", e os blocos que começam no início da linha com "/*" ou
 * "<!--" (até o fecho). Comentário no fim de uma linha de código fica: tirá-lo
 * pediria entender texto entre aspas, e um erro ali quebraria a tela. Nenhuma
 * linha de código muda nem se junta com outra. Linhas em branco também saem.
 */
function semComentarios_(texto) {
  var saida = [];
  var fecho = '';   // dentro de um bloco: o que o fecha ("*/" ou "-->")
  String(texto).split('\n').forEach(function (linha) {
    if (fecho) {
      var onde = linha.indexOf(fecho);
      if (onde < 0) return;
      var resto = linha.slice(onde + fecho.length);
      fecho = '';
      if (resto.trim()) saida.push(resto);
      return;
    }
    var limpa = linha.trim();
    if (!limpa) return;
    if (limpa.indexOf('//') === 0) return;
    var abre = limpa.indexOf('/*') === 0 ? '*/' : (limpa.indexOf('<!--') === 0 ? '-->' : '');
    if (abre) {
      var fim = limpa.indexOf(abre, abre === '*/' ? 2 : 4);
      if (fim < 0) { fecho = abre; return; }
      var depois = limpa.slice(fim + abre.length);
      if (depois.trim()) saida.push(depois);
      return;
    }
    saida.push(linha);
  });
  return saida.join('\n');
}

function recadoDoArquivoQueFalta_(nomeDoArquivo) {
  var recado = 'Falta o arquivo HTML "' + nomeDoArquivo + '" no projeto do '
    + 'Apps Script.\n\n'
    + 'Copie Front-End/' + nomeDoArquivo + '.html do repositório e crie aqui '
    + 'um arquivo HTML chamado exatamente "' + nomeDoArquivo + '" — sem '
    + '".html" no nome, sem acento e com as maiúsculas iguais. O Apps Script '
    + 'diferencia maiúsculas de minúsculas.';

  // A lista completa é o que evita descobrir um arquivo por vez. Vai num try
  // próprio: se o Instalacao.gs também tiver ficado para trás na cópia, o
  // recado principal continua saindo em vez de virar um segundo erro.
  try {
    var faltando = arquivosDeTelaQueFaltam_();
    if (faltando.length > 1) {
      recado += '\n\nNo total faltam ' + faltando.length + ' arquivos: '
        + faltando.join(', ') + '. Copie todos de uma vez.';
    }
  } catch (erro) {
    recado += '\n\n(Não consegui listar os outros que faltam — confira se '
      + 'Instalacao.gs está no projeto.)';
  }
  return recado;
}

/** Atalho para os templates escreverem <?!= incluir('Estilos') ?> */
function incluir(nomeDoArquivo) {
  return incluir_(nomeDoArquivo);
}

// ============================================================================
// O PACOTE DE PARTIDA
// ============================================================================

/**
 * Tudo que a tela precisa para se montar, numa chamada só.
 *
 * Quando algo dá errado aqui, a resposta diz O QUE deu errado. Devolver uma
 * lista de permissões vazia seria pior do que devolver erro: o menu apareceria
 * vazio e todo mundo leria isso como "não tenho acesso", quando o problema é
 * outro. Já aconteceu no sistema anterior e custou uma tarde.
 */
function pacoteDePartida() {
  return cronometrado_('pacoteDePartida', pacoteDePartidaSemRelogio_, arguments);
}

function pacoteDePartidaSemRelogio_() {
  return montarPacoteDePartida_(usuarioAtual_());
}

/**
 * O pacote de verdade, a partir de um usuário que JÁ foi lido.
 *
 * Existe separado da função acima por um motivo só: o doGet já leu o usuário
 * para decidir qual página servir, e passar esse resultado adiante evita ler
 * tudo de novo. A função pública continua onde estava, com o nome que a tela
 * conhece — quem chama de fora não precisa saber dessa divisão.
 */
function montarPacoteDePartida_(quem) {
  if (!quem.cadastrado) {
    return {
      disponivel: false,
      cadastrado: false,
      motivo: quem.motivo,
      email: quem.email,
      identidade: lerIdentidadeVisual_()
    };
  }
  if (quem.permissoes.defeito) {
    return {
      disponivel: false,
      cadastrado: true,
      motivo: quem.permissoes.defeito,
      email: quem.email,
      identidade: lerIdentidadeVisual_()
    };
  }

  return {
    disponivel: true,
    cadastrado: true,
    identidade: lerIdentidadeVisual_(),
    usuario: {
      id: quem.usuario.Id,
      nome: quem.usuario.Nome,
      email: quem.email,
      cargo: quem.cargo,
      nivelAcesso: quem.nivel,
    },
    permissoes: {
      telas: quem.permissoes.telas,
      acoes: quem.permissoes.acoes,
      escopo: quem.permissoes.escopo,
      canais: quem.permissoes.canais
    },
    menu: montarMenu_(quem.permissoes),
    canais: canaisQueEuVejo_(quem),
    ultimoRegistro: dataDoUltimoRegistro_(quem),
    tema: temaDoUsuario_(),
    senhaDeAdministradorDefinida: existeSenhaDeAdministrador_(),
    // A versão, no rodapé do menu (Etapa 67).
    versao: RECC_VERSAO.numero
  };
}

/*
 * A VERSÃO (Etapa 67), no rodapé do menu. A regra do número: "1" é este
 * sistema, construído do zero (o PGO 5.x é o antigo); depois do ponto, a
 * última etapa entregue. A cada etapa, quem a entrega troca aqui — e registra
 * o que mudou em Evolucao/05-progresso.md.
 */
const RECC_VERSAO = {
  numero: '2.07',
  data: '24/12/2026'
};

// ============================================================================
// TEMA
// ============================================================================

const RECC_TEMAS = ['padrao', 'rosa', 'dark', 'brasil'];
const RECC_CHAVE_DO_TEMA = 'RECC_TEMA_ESCOLHIDO';

/**
 * O tema escolhido pela pessoa, ou o padrão da operação.
 *
 * Fica em UserProperties, e não no navegador: assim a escolha acompanha a
 * pessoa em qualquer computador que ela abrir o sistema.
 */
function temaDoUsuario_() {
  var escolhido = PropertiesService.getUserProperties()
    .getProperty(RECC_CHAVE_DO_TEMA);
  if (escolhido && RECC_TEMAS.indexOf(escolhido) >= 0) return escolhido;

  var daOperacao = valorDaConfiguracao_('OPERACAO.TEMA_PADRAO', 'padrao');
  return RECC_TEMAS.indexOf(daOperacao) >= 0 ? daOperacao : 'padrao';
}

/**
 * Guarda o tema escolhido. Chamada pelo navegador.
 *
 * Não exige permissão nenhuma de propósito: escolher a cor da própria tela
 * não é uma decisão sobre dado. Exige apenas estar cadastrado — senão
 * qualquer visitante encheria as propriedades da instalação.
 */
function salvarTemaDoUsuario(tema) {
  var quem = usuarioAtual_();
  if (!quem.cadastrado) {
    throw new Error('Acesso negado: ' + quem.motivo);
  }
  if (RECC_TEMAS.indexOf(tema) < 0) {
    throw new Error('Tema desconhecido: "' + tema + '". Os temas são ' +
      RECC_TEMAS.join(', ') + '.');
  }
  PropertiesService.getUserProperties().setProperty(RECC_CHAVE_DO_TEMA, tema);
  return tema;
}

/** O menu lateral, já filtrado pelo nível e com os nomes que o ADM escolheu. */
function montarMenu_(permissoes) {
  var titulos = {};
  try {
    titulos = JSON.parse(valorDaConfiguracao_('MENU.TITULOS', '{}'));
  } catch (erro) {
    titulos = {};
  }

  // A ordem sai de RECC_TELAS_DO_SISTEMA, a mesma lista que a tela de
  // Configurações oferece ao montar um nível. Uma lista só, um lugar só.
  return RECC_TELAS_DO_SISTEMA
    .filter(function (item) { return podeVerTela_(permissoes, item.tela); })
    .map(function (item) {
      return { tela: item.tela, titulo: titulos[item.tela] || item.titulo };
    });
}

/** Os canais ativos, na ordem definida na aba CANAIS. */
/**
 * Os canais que ESTA pessoa enxerga.
 *
 * canaisVisiveis_ responde "quais canais existem e estão ligados". Esta aqui
 * responde outra coisa: "quais deles são desta pessoa". Confundir as duas é o
 * erro que faz um analista da RET abrir a fila da Mesa Diamante.
 *
 * Nível sem canal declarado vê todos — ver lerPermissoesDoNivel_.
 */
function canaisQueEuVejo_(quem) {
  var todos = canaisVisiveis_();
  if (!quem || !quem.cadastrado) return [];

  var escolhidos = (quem.permissoes && quem.permissoes.canais) || [];
  if (!escolhidos.length) return todos;

  return todos.filter(function (canal) {
    return escolhidos.indexOf(converterParaIdentificador_(canal.id)) >= 0;
  });
}

/**
 * As colunas que o canal declara em CANAIS, trocadas pela grafia da planilha.
 *
 * Uma vez por objeto de canal. Quem lê as colunas do canal (o status, a data
 * de entrada, a finalização…) passa a achar o valor mesmo se a planilha
 * escrever o cabeçalho com outra maiúscula ou acento. Mora aqui, e não em
 * `canaisVisiveis_`, por custo: resolver os três canais leria o cabeçalho das
 * três bases em toda chamada, e a tela quase sempre usa uma só — a que esta
 * chamada já vai ler.
 */
var RECC_COLUNAS_QUE_O_CANAL_DECLARA = ['colunaDaData', 'colunaDaHora', 'colunaDoStatus',
  'colunaDaFinalizacao', 'colunaDaAreaResponsavel', 'colunaDoValor',
  'colunaDaPrimeiraResposta', 'colunaDaHoraDaPrimeiraResposta'];

function comAGrafiaDaAba_(canal) {
  if (!canal || canal.grafiaConferida || !canal.aba) return canal;
  // A aba existe? A própria leitura da estrutura responde — e fica guardada
  // para quem vem depois (Etapa 97: uma ida a menos, a mesma resposta). Aba
  // que não existe segue como antes: o canal volta sem a grafia conferida.
  try { estruturaDaAba_(String(canal.aba)); } catch (semAba) { return canal; }
  RECC_COLUNAS_QUE_O_CANAL_DECLARA.forEach(function (chave) {
    if (canal[chave]) canal[chave] = grafiaDaColuna_(canal.aba, canal[chave]);
  });
  canal.grafiaConferida = true;
  return canal;
}

function canaisVisiveis_() {
  return lerRegistros_('CANAIS')
    .filter(function (canal) {
      return normalizarParaComparar_(canal.Ativo) === 'sim';
    })
    .sort(function (uma, outra) {
      return (Number(uma.Ordem) || 0) - (Number(outra.Ordem) || 0);
    })
    .map(function (canal) {
      return {
        id: canal.Id,
        nome: canal.Nome,
        descricao: canal.Descricao,
        aba: canal.Aba,
        colunaDaData: canal.ColunaDaData,
        colunaDaHora: canal.ColunaDaHora,
        colunaDoStatus: canal.ColunaDoStatus,
        colunasDaFila: canal.ColunasDaFila,
        colunasDaBusca: canal.ColunasDaBusca,
        colunaDaFinalizacao: canal.ColunaDaFinalizacao,
        colunaDaAreaResponsavel: canal.ColunaDaAreaResponsavel,
        colunaDoValor: String(canal.ColunaDoValor || ''),
        situacoesDestacadas: String(canal.SituacoesDestacadas || ''),
        // As sub-abas e os filtros do Trabalho (Etapa 84). Em branco: o canal
        // não tem sub-abas, e os filtros são os de sempre (os 6 primeiros).
        subAbasDoTrabalho: String(canal.SubAbasDoTrabalho || ''),
        filtrosDoTrabalho: String(canal.FiltrosDoTrabalho || ''),
        // VAZIO VALE SIM, de propósito: um canal cadastrado antes desta coluna
        // existir continua conferindo o bloqueio, que é o que ele já fazia.
        // Só quem disser "Não" em letras deixa de conferir.
        confereSusepBloqueada:
          normalizarParaComparar_(canal.ConfereSusepBloqueada) !== 'nao',
        // O SLA em horas úteis. Zero ou vazio: canal sem prazo, e sem selo.
        slaHorasUteis: Number(canal.SlaHorasUteis) || 0,
        inicioDoExpediente: canal.InicioDoExpediente,
        fimDoExpediente: canal.FimDoExpediente,
        colunaDaPrimeiraResposta: String(canal.ColunaDaPrimeiraResposta || ''),
        colunaDaHoraDaPrimeiraResposta: String(canal.ColunaDaHoraDaPrimeiraResposta || ''),
        icone: canal.Icone
      };
    });
}

// ============================================================================
// A DATA DO ÚLTIMO REGISTRO
// ============================================================================

/**
 * Quando entrou o caso mais recente, entre todos os canais ativos.
 *
 * Fica na barra superior e responde a uma pergunta que a operação faz o dia
 * inteiro: "a base está atualizada?". Data velha ali é aviso de que alguma
 * carga não rodou.
 *
 * Custa pouco: a base só acrescenta no fim, então basta olhar as últimas
 * linhas de cada canal — não se percorre a base para descobrir isso.
 */
function dataDoUltimoRegistro_(quem) {
  // Sem quem, pergunta. Chamar sem argumento e receber "nenhum canal" seria o
  // pior dos dois mundos: a barra ficaria vazia sem ninguém entender por quê,
  // e pareceria base desatualizada — que é exatamente o alarme que ela existe
  // para dar.
  quem = quem || usuarioAtual_();

  var maisRecente = null;
  var deQualCanal = '';

  // Só os canais de quem está olhando. A barra superior responde "a minha
  // base está atualizada?" — trazer a data de um canal que a pessoa nem
  // enxerga responderia a pergunta de outra pessoa.
  canaisQueEuVejo_(quem).forEach(function (canal) {
    comAGrafiaDaAba_(canal);
    if (!canal.aba || !canal.colunaDaData) return;

    var ultimos;
    try {
      ultimos = lerRegistros_(canal.aba, { ultimas: 5 });
    } catch (erro) {
      return;   // aba fora do contrato não pode derrubar a barra superior
    }
    if (!ultimos.length) return;

    var registro = ultimos[ultimos.length - 1];
    var momento = juntarDataEHora_(
      registro[canal.colunaDaData],
      canal.colunaDaHora ? registro[canal.colunaDaHora] : '');
    if (!momento) return;

    if (!maisRecente || momento.getTime() > maisRecente.getTime()) {
      maisRecente = momento;
      deQualCanal = canal.nome;
    }
  });

  if (!maisRecente) {
    return { texto: 'Nenhum registro ainda', canal: '', existe: false };
  }

  var padrao = deQualCanal && !temHora_(maisRecente) ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm';
  return {
    texto: formatarData_(maisRecente, padrao),
    canal: deQualCanal,
    existe: true
  };
}

/** Junta a coluna de data com a de hora, quando o canal tem as duas. */
function juntarDataEHora_(valorDaData, valorDaHora) {
  var data = converterParaData_(valorDaData);
  if (!data) return null;

  var hora = converterParaHora_(valorDaHora);
  if (!hora) return data;

  return new Date(data.getFullYear(), data.getMonth(), data.getDate(),
    hora.getHours(), hora.getMinutes(), 0);
}

function temHora_(data) {
  return data.getHours() !== 0 || data.getMinutes() !== 0;
}

// ============================================================================
// CONFIGURAÇÃO
// ============================================================================

/** Um valor da aba CONFIG, com um padrão para quando a chave não existir. */
function valorDaConfiguracao_(chave, valorPadrao) {
  var alvo = normalizarParaComparar_(chave);
  var linhas = lerRegistros_('CONFIG');
  for (var i = 0; i < linhas.length; i++) {
    if (normalizarParaComparar_(linhas[i].Chave) === alvo) {
      var valor = String(linhas[i].Valor === undefined ? '' : linhas[i].Valor);
      return valor === '' ? valorPadrao : valor;
    }
  }
  return valorPadrao;
}

/**
 * Guarda a logo da operação. Chamada pelo navegador.
 *
 * Aceita duas formas, e as duas evitam hospedar arquivo:
 *
 *   1. um endereço https de uma imagem que a empresa já publica;
 *   2. a própria imagem embutida em texto (data:image/...;base64,...),
 *      que é o caminho sem dependência nenhuma — a imagem passa a morar
 *      dentro da célula de CONFIG.
 *
 * A imagem NUNCA vai para o código. É assim que a mesma plataforma serve
 * outra operação trocando só uma linha da planilha.
 */
function definirLogo(enderecoOuImagem) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var valor = String(enderecoOuImagem || '').trim();
  var ehEndereco = valor.indexOf('https://') === 0;
  var ehImagemEmbutida = valor.indexOf('data:image/') === 0;

  if (valor && !ehEndereco && !ehImagemEmbutida) {
    throw new Error('A logo precisa ser um endereço https:// de imagem ou a ' +
      'própria imagem em texto, começando com data:image/. Recebi: ' +
      valor.substring(0, 40));
  }

  var linhas = lerRegistros_('CONFIG');
  for (var i = 0; i < linhas.length; i++) {
    if (normalizarParaComparar_(linhas[i].Chave) === normalizarParaComparar_('IDENTIDADE.LOGO_URL')) {
      atualizarRegistro_('CONFIG', linhas[i].Id, {
        Valor: valor,
        AtualizadoPor: (usuarioAtual_().usuario || {}).Id || '',
        Data: new Date()
      });
      registrarAuditoria_('identidade.logo', 'CONFIG', linhas[i].Id, '');
      return true;
    }
  }
  throw new Error('A chave IDENTIDADE.LOGO_URL não existe na aba CONFIG.');
}

/**
 * Nome, subtítulo, operação, logo e cor.
 *
 * Mora em CONFIG e não em código de propósito: a plataforma é o PGO, e o RECC
 * é uma operação dela. Servir outra operação é trocar estas linhas.
 */
function lerIdentidadeVisual_() {
  return {
    nome: valorDaConfiguracao_('IDENTIDADE.NOME', 'RECC'),
    nomeLongo: valorDaConfiguracao_('IDENTIDADE.NOME_LONGO', ''),
    operacao: valorDaConfiguracao_('IDENTIDADE.OPERACAO', ''),
    logo: valorDaConfiguracao_('IDENTIDADE.LOGO_URL', ''),
    corPrimaria: valorDaConfiguracao_('IDENTIDADE.COR_PRIMARIA', '#0B77CE'),
    plataforma: valorDaConfiguracao_('IDENTIDADE.PLATAFORMA', ''),
    fabricante: valorDaConfiguracao_('IDENTIDADE.FABRICANTE', ''),
    frase: valorDaConfiguracao_('IDENTIDADE.FRASE', '')
  };
}

/* ############################################################################
   #
   #  SEÇÃO 2 de 3 · NÍVEIS, ESCOPO E A SENHA DE ADMINISTRADOR
   #
   ############################################################################ */

/**
 * ============================================================================
 * Quem entra, e o que cada um pode
 * ============================================================================
 * Duas coisas diferentes, e confundi-las é o erro mais caro que este sistema
 * pode cometer:
 *
 *   CARGO         é o que a pessoa É na organização. Texto livre, muda quando
 *                 o RH quiser. Aparece embaixo do nome na barra superior e
 *                 NÃO decide nada.
 *
 *   NÍVEL DE      é o que a pessoa PODE. Daqui saem as telas do menu, os
 *   ACESSO        campos que ela enxerga no formulário, os componentes de cada
 *                 painel, as ações permitidas e o alcance sobre os dados.
 *
 * Nunca escreva `if (cargo === 'ADM')`. O nome do cargo é editável pelo
 * próprio administrador; a permissão sumiria junto com o texto.
 *
 * A OUTRA REGRA: esconder botão não é segurança. A tela esconde por educação;
 * o servidor confere por obrigação. Toda função sensível chama
 * exigirPermissao_ antes de fazer qualquer coisa.
 * ============================================================================
 */

/** As ações que um nível de acesso pode conceder. */
const RECC_ACOES = {
  CRIAR: 'criar',
  EDITAR: 'editar',
  OCULTAR: 'ocultar',
  EXPORTAR: 'exportar',
  // Importar é trazer uma base inteira de outra planilha para dentro do PGO —
  // cem, trezentos casos de uma vez. É separado de `criar` de propósito: quem
  // cadastra um caso por vez erra um caso; quem importa errado suja a base toda,
  // e o desfazer é apagar trezentas linhas na mão.
  IMPORTAR: 'importar',
  CONFIGURAR: 'configurar',
  ESTRUTURA: 'estrutura'
};

/** O alcance de cada pessoa sobre os dados. */
const RECC_ESCOPOS = {
  PROPRIOS: 'PROPRIOS',
  EQUIPE: 'EQUIPE',
  CANAL: 'CANAL',
  TODOS: 'TODOS'
};

/**
 * As telas do sistema, na ordem em que aparecem no menu.
 *
 * Mora AQUI, junto das ações e dos escopos, porque é uma lista de permissão:
 * é ela que a tela de Configurações oferece ao montar um nível de acesso, e é
 * ela que o menu percorre. Ter a lista escrita em dois lugares é como ter dois
 * mapas do mesmo mar: um dia eles divergem, e a tela nova nasce inacessível
 * porque ninguém lembrou de acrescentá-la no segundo.
 *
 * O título aqui é o nome de fábrica. O administrador pode trocá-lo em
 * MENU.TITULOS sem que o sistema perca de vista qual tela é qual — o que
 * identifica a tela é a CHAVE, nunca o texto.
 */
const RECC_TELAS_DO_SISTEMA = [
  // A CHAVE é o que identifica a tela para sempre; o título é só o que se lê.
  // As duas começam iguais aqui, e é só aqui que elas se encontram: trocar o
  // título em Configurações não mexe na chave, e é isso que deixa renomear uma
  // tela sem quebrar rota gravada, nível de acesso nem endereço guardado.
  //
  // AS CHAVES SÓ SE TROCAM COM O SISTEMA FORA DO AR. Duas delas mudaram uma
  // vez — "dashboard" virou "trabalho" e "painelAnalitico" virou
  // "produtividade" —, e deu para fazer porque nada estava instalado ainda.
  // Com o PGO rodando, trocar uma chave é apagar as rotas que as pessoas
  // guardaram e as telas que os níveis de acesso liberam, de uma vez. Daqui em
  // diante o nome se muda pelo TÍTULO, que existe exatamente para isso.
  { tela: 'trabalho', titulo: 'Trabalho' },
  { tela: 'cadastrarCaso', titulo: 'Cadastrar Caso' },
  { tela: 'buscarCaso', titulo: 'Buscar Caso' },
  { tela: 'tabelaCorretoras', titulo: 'Tabela de Corretoras' },
  { tela: 'importacao', titulo: 'Importação' },
  { tela: 'produtividade', titulo: 'Produtividade RECC' },
  { tela: 'configuracoes', titulo: 'Configurações' }
];

/**
 * De quem são os números que a Produtividade RECC mostra, por nível de acesso.
 *
 * A tela é DA EQUIPE por natureza — é para isso que ela existe. Mas quem vê a
 * produtividade de quem é decisão da operação, não do código: em algumas
 * equipes o analista acompanha o grupo dele e isso puxa todo mundo para cima;
 * em outras, o mesmo número vira constrangimento. Quem sabe qual é o caso é
 * quem conduz a equipe, e por isso isto é NÍVEL DE ACESSO.
 *
 * BLOQUEADO não é um escopo, é a ausência da tela: escolher isto tira a
 * Produtividade RECC do menu daquele nível. Fica na mesma lista porque é ali
 * que a pessoa está decidindo sobre esta tela, e obrigá-la a lembrar de uma
 * segunda caixa noutro canto é como se esquece de desligar a metade.
 *
 * "O canal inteiro" já é o teto: QUAIS canais o nível abre continua sendo a
 * lista de canais dele. Um nível que abre só a RET e vê "o canal inteiro" vê a
 * RET inteira, e não a Mesa Diamante.
 */
const RECC_ESCOPOS_DA_PRODUTIVIDADE = {
  BLOQUEADO: 'Não abre a Produtividade RECC',
  PROPRIOS: 'Só os casos da própria pessoa',
  EQUIPE: 'A equipe dela — quem atende o mesmo canal',
  CANAL: 'O canal inteiro, de todos os analistas'
};

/** Como um campo pode aparecer para um nível de acesso. */
const RECC_VISIBILIDADE = {
  OCULTO: 'oculto',
  LEITURA: 'leitura',
  EDICAO: 'edicao'
};

// ============================================================================
// QUEM ESTÁ ENTRANDO
// ============================================================================

/**
 * A pessoa autenticada no Google, conferida contra a aba USUARIOS.
 *
 * Devolve SEMPRE um objeto, nunca lança: não estar cadastrado é uma resposta
 * legítima do sistema, não um erro. Quem trata isso é a tela.
 *
 *   { cadastrado: false, email: '...', motivo: '...' }
 *   { cadastrado: true,  email, usuario, cargo, nivel, permissoes }
 */
function usuarioAtual_() {
  var email = String(Session.getActiveUser().getEmail() || '').trim();
  if (!email) {
    return {
      cadastrado: false,
      situacao: 'SEM_EMAIL',
      email: '',
      motivo: 'O Google não informou o e-mail de quem está acessando.'
    };
  }

  var encontrado = null;
  var usuarios = lerRegistros_('USUARIOS');
  for (var i = 0; i < usuarios.length; i++) {
    if (emailParaComparar_(usuarios[i].Email) === emailParaComparar_(email)) {
      encontrado = usuarios[i];
      break;
    }
  }

  if (!encontrado) {
    return {
      cadastrado: false,
      situacao: 'NAO_CADASTRADO',
      email: email,
      motivo: 'Este e-mail não está cadastrado no sistema.'
    };
  }
  if (normalizarParaComparar_(encontrado.Ativo) !== 'sim') {
    return {
      cadastrado: false,
      situacao: 'DESATIVADO',
      email: email,
      motivo: 'Este e-mail está cadastrado, mas o acesso está desativado.'
    };
  }

  var nivel = itemDoCatalogo_(encontrado.NivelAcessoId);
  if (!nivel) {
    return {
      cadastrado: false,
      situacao: 'NIVEL_INEXISTENTE',
      email: email,
      motivo: 'O nível de acesso deste usuário não existe mais no catálogo. ' +
        'Peça a um administrador para reatribuir.'
    };
  }

  if (normalizarParaComparar_(nivel.Ativo) !== 'sim') {
    return {
      cadastrado: false,
      situacao: 'NIVEL_DESLIGADO',
      email: email,
      motivo: 'O nível de acesso "' + nivel.Nome + '" está desligado. ' +
        'Enquanto estiver assim, ninguém que dependa dele entra.'
    };
  }

  var cargo = itemDoCatalogo_(encontrado.CargoId);

  return {
    cadastrado: true,
    email: email,
    usuario: encontrado,
    cargo: cargo ? cargo.Nome : '',
    nivel: nivel.Nome,
    nivelId: nivel.Id,
    permissoes: lerPermissoesDoNivel_(nivel)
  };
}

/** Um item do catálogo pelo Id. Devolve null quando o item foi excluído. */
function itemDoCatalogo_(idDoItem) {
  var alvo = converterParaIdentificador_(idDoItem);
  if (!alvo) return null;
  var itens = lerRegistros_('CATALOGO');
  for (var i = 0; i < itens.length; i++) {
    if (converterParaIdentificador_(itens[i].Id) === alvo) return itens[i];
  }
  return null;
}

// ============================================================================
// O QUE O NÍVEL PERMITE
// ============================================================================

/**
 * Traduz a coluna Configuracao do nível — que é um texto em JSON — no objeto
 * de permissões que o resto do sistema consulta.
 *
 * Configuração quebrada NÃO vira permissão vazia em silêncio. Um menu vazio
 * seria lido como "não tenho acesso", quando na verdade é "a configuração
 * está com defeito" — e alguém passaria a tarde procurando no lugar errado.
 */
function lerPermissoesDoNivel_(nivel) {
  var permissoes = {
    escopo: RECC_ESCOPOS.PROPRIOS,
    escopoNaProdutividade: 'BLOQUEADO',
    canais: [],
    telas: [],
    acoes: [],
    campos: {},
    componentes: {},
    defeito: ''
  };

  var texto = String(nivel.Configuracao || '').trim();
  if (!texto) {
    permissoes.defeito = 'O nível "' + nivel.Nome + '" está sem configuração.';
    return permissoes;
  }

  var lido;
  try {
    lido = JSON.parse(texto);
  } catch (erro) {
    permissoes.defeito = 'A configuração do nível "' + nivel.Nome +
      '" não é um JSON válido: ' + erro.message;
    return permissoes;
  }

  permissoes.escopo = RECC_ESCOPOS[lido.escopo] || RECC_ESCOPOS.PROPRIOS;

  // QUAIS CANAIS ESTE NÍVEL ENXERGA.
  //
  // RET e Mesa Diamante são operações distintas: tratativas diferentes,
  // colunas diferentes, gente diferente. Quem atende a RET não tem o que
  // fazer com a fila da Mesa, e o contrário também vale.
  //
  // LISTA VAZIA QUER DIZER TODOS, e isso é decisão, não descuido. É o caso de
  // quem administra — e é também o que mantém de pé todo nível criado antes
  // desta regra existir: nível antigo continua enxergando o que enxergava, em
  // vez de amanhecer sem canal nenhum e sem ninguém entender por quê.
  permissoes.canais = Array.isArray(lido.canais)
    ? lido.canais.map(function (id) { return converterParaIdentificador_(id); })
      .filter(function (id) { return id !== ''; })
    : [];
  permissoes.telas = Array.isArray(lido.telas) ? lido.telas : [];

  /*
   * O ALCANCE NA PRODUTIVIDADE RECC.
   *
   * Nível sem isto declarado cai em EQUIPE, e é decisão: a tela foi pedida
   * para mostrar a equipe, e um nível antigo que amanhecesse mostrando só os
   * próprios números estaria mostrando outra coisa sem ninguém ter escolhido.
   *
   * Se a tela não está na lista de telas, o alcance é BLOQUEADO — os dois não
   * podem divergir, e quem manda é a lista de telas, que é o que `podeVerTela_`
   * já consulta em todo lugar. Uma segunda fonte de verdade aqui seria o
   * achado 34 outra vez.
   */
  if (permissoes.telas.indexOf('produtividade') < 0) {
    permissoes.escopoNaProdutividade = 'BLOQUEADO';
  } else {
    var pedido = String(lido.escopoNaProdutividade || '').toUpperCase();
    permissoes.escopoNaProdutividade =
      (pedido && pedido !== 'BLOQUEADO' && RECC_ESCOPOS_DA_PRODUTIVIDADE[pedido])
        ? pedido : 'EQUIPE';
  }

  permissoes.acoes = Array.isArray(lido.acoes) ? lido.acoes : [];
  permissoes.campos = lido.campos && typeof lido.campos === 'object' ? lido.campos : {};
  permissoes.componentes =
    lido.componentes && typeof lido.componentes === 'object' ? lido.componentes : {};
  return permissoes;
}

function podeVerTela_(permissoes, nomeDaTela) {
  return permissoes.telas.indexOf(nomeDaTela) >= 0;
}

function podeFazer_(permissoes, acao) {
  return permissoes.acoes.indexOf(acao) >= 0;
}

/**
 * A guarda do servidor. Chame no começo de TODA função sensível.
 * Devolve o usuário para quem passou, para a função não precisar buscar de novo.
 */
function exigirPermissao_(acao) {
  var quem = usuarioAtual_();
  if (!quem.cadastrado) {
    throw new Error('Acesso negado: ' + quem.motivo);
  }
  if (quem.permissoes.defeito) {
    throw new Error('Acesso indisponível: ' + quem.permissoes.defeito);
  }
  if (!podeFazer_(quem.permissoes, acao)) {
    throw new Error('Seu nível de acesso ("' + quem.nivel + '") não permite ' +
      acao + '.');
  }
  return quem;
}

/**
 * A guarda de quem só quer VER uma tela.
 *
 * Abrir o Trabalho não é uma ação como criar ou editar — é uma tela. Exigir
 * "criar" para ver o painel tiraria o painel de quem só consulta, e exigir
 * nada deixaria qualquer nível abrir qualquer tela pelo endereço.
 */
function exigirTela_(nomeDaTela) {
  var quem = usuarioAtual_();
  if (!quem.cadastrado) throw new Error('Acesso negado: ' + quem.motivo);
  if (quem.permissoes.defeito) {
    throw new Error('Acesso indisponível: ' + quem.permissoes.defeito);
  }
  if (!podeVerTela_(quem.permissoes, nomeDaTela)) {
    throw new Error('Seu nível de acesso ("' + quem.nivel + '") não abre a tela '
      + nomeDaTela + '.');
  }
  return quem;
}

/**
 * Como cada campo aparece para este nível.
 *
 * O padrão é EDIÇÃO: um campo novo criado pelo administrador nasce visível
 * para todos, e ele restringe se quiser. O contrário — nascer oculto —
 * faria todo campo novo sumir e ninguém entenderia por quê.
 */
function visibilidadeDoCampo_(permissoes, chaveDoCampo) {
  var declarada = permissoes.campos[chaveDoCampo];
  if (declarada === RECC_VISIBILIDADE.OCULTO) return RECC_VISIBILIDADE.OCULTO;
  if (declarada === RECC_VISIBILIDADE.LEITURA) return RECC_VISIBILIDADE.LEITURA;
  return RECC_VISIBILIDADE.EDICAO;
}

// ============================================================================
// ALCANCE SOBRE OS DADOS
// ============================================================================

/**
 * A coluna que diz de quem é o registro.
 *
 * Nas duas bases é o analista, e ela guarda o NOME, não o Id — foi pedido
 * assim. Por isso a comparação é por nome normalizado.
 */
function colunaDoResponsavel_(estrutura) {
  var candidatas = ['analista', 'responsavel'];
  for (var i = 0; i < estrutura.cabecalhos.length; i++) {
    if (candidatas.indexOf(normalizarParaComparar_(estrutura.cabecalhos[i])) >= 0) {
      return estrutura.cabecalhos[i];
    }
  }
  return '';
}

/**
 * Filtra os registros pelo alcance do nível. Quem forma a EQUIPE é o canal em
 * que a pessoa trabalha — ver `nomesDaMinhaEquipe_`.
 */
function filtrarPeloAlcance_(registros, nomeDaAba, quem) {
  if (quem.permissoes.escopo === RECC_ESCOPOS.TODOS) return registros;
  if (quem.permissoes.escopo === RECC_ESCOPOS.CANAL) return registros;

  var estrutura = estruturaDaAba_(nomeDaAba);
  var coluna = colunaDoResponsavel_(estrutura);
  if (!coluna) return registros;

  if (quem.permissoes.escopo === RECC_ESCOPOS.PROPRIOS) {
    var meuNome = normalizarParaComparar_(quem.usuario.Nome);
    return registros.filter(function (registro) {
      return normalizarParaComparar_(registro[coluna]) === meuNome;
    });
  }

  // EQUIPE
  var nomesDaEquipe = nomesDaMinhaEquipe_(quem, nomeDaAba);
  if (nomesDaEquipe === null) return [];

  var indice = {};
  nomesDaEquipe.forEach(function (nome) {
    indice[normalizarParaComparar_(nome)] = true;
  });
  return registros.filter(function (registro) {
    return indice[normalizarParaComparar_(registro[coluna])] === true;
  });
}

/**
 * Os números de linha que estão no meu alcance — a mesma regra de
 * `filtrarPeloAlcance_`, lendo só a coluna do responsável.
 *
 * Existe para a busca, que acha as linhas antes de ler os casos. Recortar o
 * alcance só depois de cortar nos 100 mais recentes fazia um analista com
 * "só os meus casos" não achar os dele — os 100 lugares iam para casos de
 * outras pessoas, que ele nem pode ver —, e o aviso ainda contava esses casos.
 */
function linhasNoMeuAlcance_(nomeDaAba, numerosDeLinha, quem) {
  var escopo = quem.permissoes.escopo;
  if (escopo === RECC_ESCOPOS.TODOS || escopo === RECC_ESCOPOS.CANAL) return numerosDeLinha;
  if (!numerosDeLinha.length) return numerosDeLinha;

  var coluna = colunaDoResponsavel_(estruturaDaAba_(nomeDaAba));
  if (!coluna) return numerosDeLinha;

  var responsaveis = lerColunaInteira_(nomeDaAba, coluna);
  var leves = numerosDeLinha.map(function (numero) {
    var registro = { __linha: numero };
    registro[coluna] = responsaveis[numero - 2];
    return registro;
  });
  return filtrarPeloAlcance_(leves, nomeDaAba, quem).map(function (registro) {
    return registro.__linha;
  });
}

/**
 * Quem é da MINHA equipe nesta base: as pessoas que trabalham no MESMO CANAL
 * que eu.
 *
 * Mora aqui, fora do `filtrarPeloAlcance_`, porque duas coisas fazem a mesma
 * pergunta — o alcance da fila e o alcance EQUIPE da Produtividade RECC.
 * Escrever a regra duas vezes faria as duas divergirem.
 *
 * Devolve null — e não lista vazia — para quem NÃO PERTENCE a canal nenhum,
 * que é o caso de quem administra. As duas coisas são diferentes: "a minha
 * equipe não tem ninguém" e "eu não tenho equipe" pedem respostas diferentes
 * na tela, e quem decide o que fazer com cada uma é quem chama.
 */
function nomesDaMinhaEquipe_(quem, nomeDaAba) {
  /*
   * A EQUIPE É O CANAL, por decisão do PO: "a Equipe deve vir atrelada aos
   * canais existentes. Se escolhi um específico já dá para saber a qual equipe
   * pertence".
   *
   * Já foram duas outras coisas, e vale saber por quê. Primeiro foi o campo
   * "Canal que atende" do cadastro — texto livre, que a operação preenchia com
   * o que fazia sentido para ela ("Vida Individual", "Vida em Grupo"), quase
   * nunca com o nome do canal do PGO: dois analistas da mesma equipe
   * escrevendo diferente viravam duas equipes de um. Depois foi o nível de
   * acesso, por uma rodada.
   *
   * O CANAL resolve o problema do texto livre sem o efeito colateral do nível:
   * é escolha de lista, então não há como divergir por grafia; e separa quem
   * faz trabalho diferente, o que o nível não fazia — a RET e o VG podem ter
   * o mesmo nível de acesso e são equipes distintas.
   */
  var meus = canaisDaPessoa_(quem.usuario);
  if (!meus.length) return null;

  // Quem trabalha em mais de um canal (Etapa 106) tem uma equipe em cada um: na
  // base da RET, a da RET; na da Mesa, a da Mesa. Numa base que não é de nenhum
  // dos canais dela, valem todos — com um canal só é o que sempre foi.
  if (meus.length > 1) {
    var destaBase = lerRegistros_('CANAIS').filter(function (canal) {
      return String(canal.Aba) === nomeDaAba && trabalhaNoCanal_(quem.usuario, canal.Id);
    });
    if (destaBase.length) meus = [converterParaIdentificador_(destaBase[0].Id)];
  }

  return lerRegistros_('USUARIOS')
    .filter(function (usuario) {
      return normalizarParaComparar_(usuario.Ativo) === 'sim'
        && meus.some(function (idDoCanal) { return trabalhaNoCanal_(usuario, idDoCanal); });
    })
    .map(function (usuario) { return String(usuario.Nome); });
}

// ============================================================================
// SENHA DE ADMINISTRADOR — para o que não tem volta
// ============================================================================

const RECC_CHAVE_DA_SENHA = 'RECC_SENHA_DO_ADMINISTRADOR';
const RECC_CHAVE_DAS_TENTATIVAS = 'RECC_TENTATIVAS_DE_SENHA';
const RECC_CHAVE_DA_LIBERACAO = 'RECC_SENHA_LIBERADA_ATE';
const RECC_MINUTOS_LIBERADOS = 5;
const RECC_TENTATIVAS_ATE_BLOQUEAR = 3;
const RECC_HORAS_DE_BLOQUEIO = 24;

/**
 * A senha NUNCA é guardada. Guarda-se a impressão digital dela.
 *
 * SHA-256 sobre "tempero + senha", e o tempero é sorteado uma vez por
 * instalação. Sem tempero, duas instalações com a mesma senha teriam a mesma
 * impressão digital, e uma tabela pronta de senhas comuns quebraria as duas.
 *
 * Tudo isso mora em Script Properties, FORA da planilha: quem abre a planilha
 * não pode ver nem trocar a senha.
 */
function impressaoDigitalDaSenha_(tempero, senha) {
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, tempero + '|' + senha, Utilities.Charset.UTF_8);
  var hexadecimal = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] + 256) % 256;
    hexadecimal += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hexadecimal;
}

function existeSenhaDeAdministrador_() {
  return !!PropertiesService.getScriptProperties().getProperty(RECC_CHAVE_DA_SENHA);
}

/**
 * Define ou troca a senha. Trocar exige a senha atual — senão qualquer pessoa
 * com a permissão de configurar poderia se promover sozinha.
 */
function definirSenhaDeAdministrador_(senhaNova, senhaAtual) {
  if (String(senhaNova || '').length < 6) {
    throw new Error('A senha precisa ter ao menos 6 caracteres.');
  }
  var propriedades = PropertiesService.getScriptProperties();
  if (existeSenhaDeAdministrador_()) {
    conferirSenhaDeAdministrador_(senhaAtual);
  }
  var tempero = Utilities.getUuid();
  propriedades.setProperty(RECC_CHAVE_DA_SENHA,
    tempero + ':' + impressaoDigitalDaSenha_(tempero, senhaNova));
  propriedades.deleteProperty(RECC_CHAVE_DAS_TENTATIVAS);
  return true;
}

/**
 * Confere a senha e libera a sessão por alguns minutos.
 * Três erros seguidos bloqueiam por 24 horas.
 */
function conferirSenhaDeAdministrador_(senha) {
  var propriedades = PropertiesService.getScriptProperties();
  var guardado = propriedades.getProperty(RECC_CHAVE_DA_SENHA);
  if (!guardado) {
    throw new Error('Nenhuma senha de administrador foi definida ainda. ' +
      'Defina em Configurações › Identidade.');
  }

  var tentativas = lerTentativasDeSenha_();
  if (tentativas.bloqueadoAte && new Date().getTime() < tentativas.bloqueadoAte) {
    var faltam = Math.ceil(
      (tentativas.bloqueadoAte - new Date().getTime()) / (1000 * 60 * 60));
    throw new Error('Senha bloqueada por ' + faltam + ' hora(s) após ' +
      RECC_TENTATIVAS_ATE_BLOQUEAR + ' tentativas erradas.');
  }

  var partes = guardado.split(':');
  var confere = impressaoDigitalDaSenha_(partes[0], String(senha || '')) === partes[1];

  if (!confere) {
    tentativas.quantidade++;
    if (tentativas.quantidade >= RECC_TENTATIVAS_ATE_BLOQUEAR) {
      tentativas.bloqueadoAte =
        new Date().getTime() + RECC_HORAS_DE_BLOQUEIO * 60 * 60 * 1000;
    }
    gravarTentativasDeSenha_(tentativas);
    var restam = RECC_TENTATIVAS_ATE_BLOQUEAR - tentativas.quantidade;
    throw new Error('Senha incorreta.' +
      (restam > 0 ? ' Restam ' + restam + ' tentativa(s).' : ' Acesso bloqueado.'));
  }

  propriedades.deleteProperty(RECC_CHAVE_DAS_TENTATIVAS);
  PropertiesService.getUserProperties().setProperty(RECC_CHAVE_DA_LIBERACAO,
    String(new Date().getTime() + RECC_MINUTOS_LIBERADOS * 60 * 1000));
  return true;
}

function lerTentativasDeSenha_() {
  var texto = PropertiesService.getScriptProperties()
    .getProperty(RECC_CHAVE_DAS_TENTATIVAS);
  if (!texto) return { quantidade: 0, bloqueadoAte: 0 };
  try {
    var lido = JSON.parse(texto);
    return {
      quantidade: Number(lido.quantidade) || 0,
      bloqueadoAte: Number(lido.bloqueadoAte) || 0
    };
  } catch (erro) {
    return { quantidade: 0, bloqueadoAte: 0 };
  }
}

function gravarTentativasDeSenha_(tentativas) {
  PropertiesService.getScriptProperties()
    .setProperty(RECC_CHAVE_DAS_TENTATIVAS, JSON.stringify(tentativas));
}

/**
 * A guarda das ações sem volta: criar ou remover coluna, apagar canal, mexer
 * em nível de acesso, gerar aba de análise sobre uma existente, normalizar
 * base, ocultar em massa.
 *
 * QUEM É ADMINISTRADOR NÃO PRECISA DIGITAR A SENHA. É decisão, e vale a pena
 * estar escrita.
 *
 * A senha nunca foi uma segunda identidade: o sistema já sabe quem está
 * chamando, pela conta Google, e já conferiu a permissão. O que ela é, e
 * sempre foi, é um FREIO — um segundo de parada antes de uma ação que não tem
 * desfazer. Para quem tem a permissão de estrutura, esse freio é atrito sem
 * ganho: a pessoa que pode mexer na estrutura é a mesma que define a senha, e
 * pedir a ela um segredo que ela mesma escolheu não protege nada.
 *
 * Para quem NÃO é administrador e mesmo assim recebeu a ação — porque alguém
 * montou um nível assim —, o freio continua valendo inteiro. É justamente aí
 * que ele serve: a ação é cara, e quem a está fazendo não é quem cuida do
 * sistema.
 *
 * Instalação sem senha definida NÃO libera ninguém: continua barrando, e
 * dizendo onde definir. Do contrário, não definir senha viraria o jeito mais
 * fácil de desligar a guarda.
 */
function exigirSenhaDeAdministrador_() {
  var quem = usuarioAtual_();
  if (quem.cadastrado && podeFazer_(quem.permissoes, RECC_ACOES.ESTRUTURA)) {
    return true;
  }

  if (!existeSenhaDeAdministrador_()) {
    throw new Error('Esta ação exige a senha de administrador, e nenhuma foi '
      + 'definida ainda. Peça a um administrador que defina em '
      + 'Configurações › Identidade.');
  }

  var ate = Number(PropertiesService.getUserProperties()
    .getProperty(RECC_CHAVE_DA_LIBERACAO) || 0);
  if (new Date().getTime() > ate) {
    throw new Error('Esta ação exige a senha de administrador. ' +
      'A liberação anterior expirou — informe a senha novamente.');
  }
  return true;
}

// ============================================================================
// AUDITORIA
// ============================================================================

/**
 * Deixa rastro do que foi feito, sem gravar dado pessoal.
 * Nunca derruba a operação: falhar ao auditar não pode desfazer o que já
 * aconteceu — só registra o problema no log do Apps Script.
 *
 * FORA DA FILA DE GRAVAÇÃO (Etapa 61, achado 110). A auditoria gravava direto
 * na planilha, e para isso pegava a trava — que é uma só para o sistema
 * inteiro. Quem só BUSCAVA um caso esperava na fila de quem gravava, e quem
 * cadastrava passava pela trava duas vezes (o caso e a auditoria), até 50
 * segundos de espera. Agora o registro entra numa FILA durável (o
 * PropertiesService, que não precisa de trava) e quem achar a trava livre
 * grava a fila inteira, em lote. Ninguém espera pela auditoria.
 */
function registrarAuditoria_(acao, entidade, idDoRegistro, detalhe) {
  try {
    var registro = {
      DataHora: new Date(),
      UsuarioId: (usuarioAtual_().usuario || {}).Id || '',
      Acao: acao,
      Entidade: entidade || '',
      RegistroId: idDoRegistro || '',
      Detalhe: detalhe || ''
    };
    if (entrarNaFilaDaAuditoria_(registro)) {
      descarregarAFilaDaAuditoria_(0);
      return;
    }
    // Grande demais para a fila (o caso excluído, com o conteúdo inteiro) ou
    // fila cheia: grava direto, como era — esperando a trava.
    inserirRegistro_('AUDITORIA', registro);
  } catch (erro) {
    // Etapa 64: o rastro que se perdeu fica, ao menos, registrado como erro.
    registrarErro_('servidor', 'auditoria', 'Falha ao registrar auditoria: ' + erro.message,
      acao + ' · ' + (entidade || '') + ' · ' + (idDoRegistro || ''));
  }
}

/*
 * A FILA DA AUDITORIA. Cada registro é UMA propriedade do script, com a hora
 * na chave: gravar uma propriedade não precisa de trava, e chaves diferentes
 * não se atropelam. O PropertiesService guarda 9 KB por valor e 500 KB no
 * total — o registro maior que isso, ou a fila cheia, vai direto para a aba.
 */
const RECC_PREFIXO_DA_FILA_DA_AUDITORIA = 'AUDITORIA.FILA.';
const RECC_MAIOR_REGISTRO_NA_FILA = 8000;      // caracteres; o teto é 9 KB
const RECC_DESCARGA_DA_AUDITORIA = 500;        // registros por descarga

/** A ordem dos registros DESTA execução na fila da auditoria (Etapa 84). */
var RECC_ORDEM_DA_AUDITORIA = 0;

/** Põe o registro na fila. Devolve false quando ele não cabe (vai direto). */
function entrarNaFilaDaAuditoria_(registro) {
  var texto = JSON.stringify({
    d: registro.DataHora.getTime(), u: registro.UsuarioId, a: registro.Acao,
    e: registro.Entidade, r: registro.RegistroId, t: registro.Detalhe
  });
  if (texto.length > RECC_MAIOR_REGISTRO_NA_FILA) return false;
  // A ordem da execução antes do sorteio (Etapa 84): dois registros no mesmo
  // milissegundo saíam na ordem do sorteio — o mesmo defeito da fila dos erros.
  var chave = RECC_PREFIXO_DA_FILA_DA_AUDITORIA + ('0000000000000' + registro.DataHora.getTime()).slice(-13)
    + '.' + ('000' + (RECC_ORDEM_DA_AUDITORIA++ % 10000)).slice(-4)
    + Math.random().toString(36).slice(2, 10);
  try {
    PropertiesService.getScriptProperties().setProperty(chave, texto);
    return true;
  } catch (erro) {
    return false;
  }
}

/**
 * Grava a fila inteira na aba AUDITORIA, em lote e em ordem de hora.
 *
 * `esperarMs` 0 — o normal — tenta a trava e, ocupada, desiste na hora: o
 * próximo que registrar alguma coisa descarrega. Quem LÊ a auditoria (a trilha,
 * o arquivamento, o diagnóstico) espera um pouco, para ler o que acabou de
 * acontecer. Devolve quantos registros gravou.
 *
 * Grava ANTES de tirar da fila: se a gravação falhar, a fila continua inteira
 * para a próxima vez. O pior caso — falhar entre gravar e tirar — é um registro
 * repetido na auditoria, que é o erro que dá para ver; o contrário seria
 * perder o rastro.
 */
function descarregarAFilaDaAuditoria_(esperarMs) {
  var props = PropertiesService.getScriptProperties();
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(esperarMs || 0)) return 0;
  try {
    resolverOLoteInterrompido_(props, 'AUDITORIA');   // B6
    var todas = props.getProperties();
    var chaves = Object.keys(todas)
      .filter(function (chave) { return chave.indexOf(RECC_PREFIXO_DA_FILA_DA_AUDITORIA) === 0; })
      .sort()
      .slice(0, RECC_DESCARGA_DA_AUDITORIA);
    if (!chaves.length) return 0;

    var registros = [];
    chaves.forEach(function (chave) {
      var lido;
      try { lido = JSON.parse(todas[chave]); } catch (erro) { return; }   // lixo: sai da fila
      registros.push({
        DataHora: new Date(Number(lido.d)), UsuarioId: lido.u || '', Acao: lido.a || '',
        Entidade: lido.e || '', RegistroId: lido.r || '', Detalhe: lido.t || ''
      });
    });
    gravarOLoteDaFila_(props, 'AUDITORIA', chaves, registros);
    return registros.length;
  } finally {
    trava.releaseLock();
  }
}

/*
 * B6 (Etapa 90): O LOTE SEM REPETIR.
 *
 * A fila grava ANTES de tirar (nada se perde). O pior caso era a execução cair
 * exatamente entre gravar o lote e tirá-lo da fila: o próximo a descarregar
 * gravaria tudo DE NOVO. Agora, antes de gravar, fica uma MARCA durável no
 * PropertiesService — as chaves do lote e a impressão de cada registro (o
 * segundo, o usuário, a ação ou o lugar do erro). Quem descarrega depois
 * resolve a marca que sobrou: se o lote está nas últimas linhas da aba, ele
 * foi gravado e só sai da fila; se não está, continua na fila e é gravado
 * agora. Sempre dentro da trava. Custa duas idas ao PropertiesService por
 * descarga, e nenhuma à planilha — a planilha só é lida na recuperação.
 */
function chaveDoLote_(nomeDaAba) { return nomeDaAba + '.LOTE'; }

function impressaoDoRegistro_(registro) {
  var data = registro.DataHora instanceof Date ? registro.DataHora : new Date(registro.DataHora);
  // O Id do usuário na forma que a coluna de identificador guarda ("U1" vira "1").
  return Math.floor(data.getTime() / 1000) + '|' + converterParaIdentificador_(registro.UsuarioId || '') + '|'
    + String(registro.Acao !== undefined ? registro.Acao : registro.Onde || '');
}

function gravarOLoteDaFila_(props, nomeDaAba, chaves, registros) {
  if (registros.length) {
    props.setProperty(chaveDoLote_(nomeDaAba), JSON.stringify({
      chaves: chaves, impressoes: registros.map(impressaoDoRegistro_) }));
    inserirComATravaNaMao_(nomeDaAba, registros);
  }
  chaves.forEach(function (chave) { props.deleteProperty(chave); });
  props.deleteProperty(chaveDoLote_(nomeDaAba));
}

/** A marca que sobrou de uma descarga interrompida. Chamada com a trava na mão. */
function resolverOLoteInterrompido_(props, nomeDaAba) {
  var texto = props.getProperty(chaveDoLote_(nomeDaAba));
  if (!texto) return;
  var lote = null;
  try { lote = JSON.parse(texto); } catch (lixo) { lote = null; }
  if (lote && lote.impressoes && lote.impressoes.length && jaEstaNaAba_(nomeDaAba, lote.impressoes)) {
    (lote.chaves || []).forEach(function (chave) { props.deleteProperty(chave); });
  }
  props.deleteProperty(chaveDoLote_(nomeDaAba));
}

/** O lote (as impressões, em sequência) está nas últimas linhas da aba? */
function jaEstaNaAba_(nomeDaAba, impressoes) {
  esquecerEstruturaLida_(nomeDaAba);
  var estrutura = estruturaDaAba_(nomeDaAba, true);
  var total = quantidadeDeRegistros_(estrutura);
  if (total < impressoes.length) return false;
  // As últimas linhas: o lote e o que tenha entrado direto depois dele.
  var quantas = Math.min(total, impressoes.length + 200);
  var inicio = total - quantas + 2;
  var linhas = estrutura.aba.getRange(inicio, 1, quantas, estrutura.cabecalhos.length).getValues()
    .map(function (valores, k) { return impressaoDoRegistro_(montarRegistro_(estrutura, valores, inicio + k)); });
  for (var i = 0; i + impressoes.length <= linhas.length; i++) {
    var todas = true;
    for (var j = 0; j < impressoes.length && todas; j++) todas = linhas[i + j] === impressoes[j];
    if (todas) return true;
  }
  return false;
}

/** Quantos registros esperam na fila — para o diagnóstico. */
function tamanhoDaFilaDaAuditoria_() {
  return Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(function (chave) { return chave.indexOf(RECC_PREFIXO_DA_FILA_DA_AUDITORIA) === 0; })
    .length;
}

/*
 * O REGISTRO DE ERROS (Etapa 64).
 *
 * Achado da análise de 29/10: o erro que acontecia longe da pessoa — a tela
 * que quebrava num pedaço em branco, a auditoria que não gravou, a análise da
 * madrugada que falhou — ia para o Logger, que ninguém abre. Agora vai para a
 * aba ERROS; quem configura vê em Configurações › Estrutura (decisão do PO), e
 * o diagnóstico conta os da semana.
 *
 * Recado de validação ("Confira 1 campo") NÃO é erro do sistema: é a regra
 * falando com quem digita, e não entra aqui.
 *
 * O caminho é o da auditoria (Etapa 61): fila no PropertiesService, gravada em
 * lote quando a trava está livre. Registrar um erro nunca espera nem derruba
 * nada. O mesmo erro, no mesmo lugar, entra uma vez por hora — um campo com a
 * configuração quebrada não enche a aba a cada formulário aberto. A aba guarda
 * os 2.000 mais recentes (decisão do PO).
 */
const RECC_PREFIXO_DA_FILA_DOS_ERROS = 'ERROS.FILA.';
const RECC_ERROS_GUARDADOS = 2000;
const RECC_ERROS_NA_FILA = 200;        // fila cheia: os novos ficam só no Logger
const RECC_TAMANHO_DO_TEXTO_DO_ERRO = 3000;
const RECC_SEGUNDOS_SEM_REPETIR_O_ERRO = 3600;

/*
 * O CRONÔMETRO DAS CHAMADAS LENTAS (Etapa 71). O PO relatou o erro dos 40
 * segundos atrapalhando a equipe, e a medição no volume dele (3 mil linhas na
 * RET) não chega perto disso: o tempo está indo para algum lugar que só a
 * planilha de verdade mostra. Então o sistema passa a medir.
 *
 * As chamadas que a operação mais faz passam por `cronometrado_`. A que demorar
 * mais que o limite (8 s; `OPERACAO.SEGUNDOS_DA_CHAMADA_LENTA` na CONFIG) vai
 * para a aba ERROS como "lento", dizendo quanto do tempo foi ESPERANDO A TRAVA
 * (outra gravação na frente) e quanto foi LENDO A PLANILHA. A tela faz a outra
 * metade: avisa quando ELA esperou mais que isso — tela lenta com servidor
 * rápido é fila do Google, e não a planilha.
 */
const RECC_SEGUNDOS_DA_CHAMADA_LENTA = 8;
var RECC_RELOGIO = null;   // o da chamada em curso; uma execução, uma chamada

/** A hora, em milissegundos. À parte para o teste poder adiantar o relógio. */
function agoraEmMs_() { return Date.now(); }

function segundosDaChamadaLenta_() {
  var declarado = Number(valorDaConfiguracao_('OPERACAO.SEGUNDOS_DA_CHAMADA_LENTA', ''));
  return isFinite(declarado) && declarado > 0 ? declarado : RECC_SEGUNDOS_DA_CHAMADA_LENTA;
}

function cronometrado_(nome, fazer, argumentos) {
  // Chamada dentro de chamada (a exportação chama a Produtividade): conta a de fora.
  if (RECC_RELOGIO) return fazer.apply(null, argumentos);
  RECC_RELOGIO = { inicio: agoraEmMs_(), trava: 0, leitura: 0, busca: 0, datas: 0, lendo: 0 };
  try {
    return fazer.apply(null, argumentos);
  } finally {
    var relogio = RECC_RELOGIO;
    RECC_RELOGIO = null;
    registrarSeFoiLenta_(nome, relogio, agoraEmMs_() - relogio.inicio);
  }
}

function registrarSeFoiLenta_(nome, relogio, total) {
  try {
    if (total < segundosDaChamadaLenta_() * 1000) return;
    var segundos = function (ms) { return Math.round(ms / 100) / 10; };
    registrarErro_('lento', nome, 'Levou ' + segundos(total) + ' s no servidor: '
      + segundos(relogio.trava) + ' s esperando a trava, ' + segundos(relogio.leitura)
      + ' s lendo a planilha, ' + segundos(relogio.busca) + ' s procurando, '
      + segundos(relogio.datas) + ' s formatando datas, '
      + segundos(Math.max(0, total - relogio.trava - relogio.leitura - relogio.busca - relogio.datas))
      + ' s no resto', '');
  } catch (erro) {
    Logger.log('O cronômetro não conseguiu registrar: ' + erro.message);
  }
}

/** Espera a trava, somando a espera ao relógio da chamada. */
function esperarATrava_(trava, milissegundos) {
  var inicio = agoraEmMs_();
  try {
    return trava.tryLock(milissegundos);
  } finally {
    if (RECC_RELOGIO) RECC_RELOGIO.trava += agoraEmMs_() - inicio;
  }
}

/** Uma leitura da planilha, somada ao relógio. Leitura dentro de leitura conta uma vez. */
function lendoAPlanilha_(ler, argumentos) {
  return noRelogio_('leitura', ler, argumentos);
}

/**
 * Uma PROCURA, somada ao relógio à parte da leitura (Etapa 76): o localizador
 * da planilha, a planilha de histórico e a base do sistema anterior. Na aba
 * ERROS do PO, o Buscar Caso levava de 40 a 70 s com só 7 s de leitura — o
 * resto estava aqui, sem nome.
 */
function procurandoNaPlanilha_(procurar, argumentos) {
  return noRelogio_('busca', procurar, argumentos);
}

/** Soma o tempo de `fazer` à parte do relógio. Uma parte dentro de outra conta na de fora. */
function noRelogio_(parte, fazer, argumentos) {
  if (!RECC_RELOGIO || RECC_RELOGIO.lendo) return fazer.apply(null, argumentos);
  var inicio = agoraEmMs_();
  RECC_RELOGIO.lendo = 1;
  try {
    return fazer.apply(null, argumentos);
  } finally {
    RECC_RELOGIO.lendo = 0;
    RECC_RELOGIO[parte] += agoraEmMs_() - inicio;
  }
}

/*
 * A DATA EM TEXTO, NO FUSO DO SISTEMA — E LEMBRADA (Etapa 76).
 *
 * A aba ERROS do PO mostrou onde estavam os 40 segundos: nenhum esperando a
 * trava, uns 3,5 s lendo a planilha e 7 s ou mais "no resto". O resto era
 * isto: `Utilities.formatDate` é uma ida ao serviço do Google, e abrir o
 * Trabalho com 3 mil casos fazia mais de 4 mil — uma por linha, só para
 * saber de que dia ela é.
 *
 * As datas se repetem (3 mil casos caem em poucas dezenas de dias), então a
 * resposta de cada instante e formato é guardada enquanto a execução durar. O
 * texto é o MESMO que o Google devolveria — nenhuma conta de fuso é refeita
 * aqui. O que sobrar de ida ao serviço entra no relógio como "formatando datas".
 */
var RECC_DATAS_JA_FORMATADAS = {};
var RECC_QUANTAS_DATAS_FORMATADAS = 0;
const RECC_DATAS_LEMBRADAS_NO_MAXIMO = 20000;

function formatarData_(data, formato) {
  // Etapa 99: os formatos de número, depois de 2019, saem sem o serviço.
  var semOServico = textoDaDataSemOServico_(data, formato);
  if (semOServico !== null) return semOServico;

  var chave = data.getTime() + '|' + formato;
  var pronta = RECC_DATAS_JA_FORMATADAS[chave];
  if (pronta !== undefined) return pronta;

  var cronometrar = RECC_RELOGIO && !RECC_RELOGIO.lendo;
  var inicio = cronometrar ? agoraEmMs_() : 0;
  var texto = Utilities.formatDate(data, RECC_FUSO_HORARIO, formato);
  if (cronometrar) RECC_RELOGIO.datas += agoraEmMs_() - inicio;

  if (RECC_QUANTAS_DATAS_FORMATADAS >= RECC_DATAS_LEMBRADAS_NO_MAXIMO) {
    RECC_DATAS_JA_FORMATADAS = {};
    RECC_QUANTAS_DATAS_FORMATADAS = 0;
  }
  RECC_DATAS_JA_FORMATADAS[chave] = texto;
  RECC_QUANTAS_DATAS_FORMATADAS++;
  return texto;
}

/*
 * AS DATAS SEM O SERVIÇO (Etapa 99).
 *
 * A aba ERROS da planilha do PO mostrou de 2 a 6 s "formatando datas" no
 * Trabalho e na Produtividade: cada Utilities.formatDate é uma ida ao serviço,
 * e a Produtividade da 1.98 formatava 11 mil datas (o dobro da 1.97, por causa
 * do 3º dia útil). O PO aprovou fazer a conta no próprio código.
 *
 * São Paulo não tem horário de verão desde 17/02/2019: depois disso, a hora de
 * lá é a hora universal mais um deslocamento fixo. O deslocamento NÃO é
 * escrito à mão — é MEDIDO uma vez por execução, com o próprio serviço, em dois
 * instantes a seis meses um do outro (`deslocamentoDoFuso_`). Se os dois não
 * baterem (o Brasil voltou a ter horário de verão, ou o fuso mudou), o atalho
 * se desliga e tudo volta a passar pelo serviço. Antes de 2019, e em formato
 * que não seja só de números (ano, mês, dia, hora, minuto, segundo), também.
 *
 * O texto é o mesmo que o serviço daria: não muda o que se grava, o que se
 * mostra, nem regra nenhuma de data (a data futura recusada, o dd/mm/aaaa).
 */
var RECC_DATAS_SEM_O_SERVICO = true;   // os testes desligam para medir o caminho antigo
var RECC_SEM_HORARIO_DE_VERAO_DESDE = Date.UTC(2019, 1, 17, 3, 0, 0);
var RECC_FORMATO_SO_DE_NUMEROS = /^(?:yyyy|MM|dd|HH|mm|ss|[-\/ :])+$/;
var RECC_DESLOCAMENTO_DO_FUSO;          // undefined: ainda não medido nesta execução

/** O deslocamento do fuso em milissegundos, medido uma vez — ou null, se não é fixo. */
function deslocamentoDoFuso_() {
  if (RECC_DESLOCAMENTO_DO_FUSO !== undefined) return RECC_DESLOCAMENTO_DO_FUSO;
  RECC_DESLOCAMENTO_DO_FUSO = null;
  try {
    var medir = function (instante) {
      var partes = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(
        Utilities.formatDate(new Date(instante), RECC_FUSO_HORARIO, 'yyyy-MM-dd HH:mm'));
      if (!partes) return null;
      return Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]),
        Number(partes[4]), Number(partes[5])) - Math.floor(instante / 60000) * 60000;
    };
    var agora = Date.now();
    var hoje = medir(agora);
    var haSeisMeses = medir(agora - 182 * 86400000);
    if (hoje !== null && hoje === haSeisMeses) RECC_DESLOCAMENTO_DO_FUSO = hoje;
  } catch (semServico) {
    RECC_DESLOCAMENTO_DO_FUSO = null;
  }
  return RECC_DESLOCAMENTO_DO_FUSO;
}

/** O texto da data feito aqui, ou null quando ela precisa do serviço. */
function textoDaDataSemOServico_(data, formato) {
  if (!RECC_DATAS_SEM_O_SERVICO) return null;
  var instante = data.getTime();
  if (!(instante >= RECC_SEM_HORARIO_DE_VERAO_DESDE) || !RECC_FORMATO_SO_DE_NUMEROS.test(formato)) return null;
  var deslocamento = deslocamentoDoFuso_();
  if (deslocamento === null) return null;
  var la = new Date(instante + deslocamento);
  var dois = function (numero) { return (numero < 10 ? '0' : '') + numero; };
  var partes = { yyyy: String(la.getUTCFullYear()), MM: dois(la.getUTCMonth() + 1), dd: dois(la.getUTCDate()),
    HH: dois(la.getUTCHours()), mm: dois(la.getUTCMinutes()), ss: dois(la.getUTCSeconds()) };
  return formato.replace(/yyyy|MM|dd|HH|mm|ss/g, function (pedaco) { return partes[pedaco]; });
}

/**
 * A ordem dos erros DESTA execução na fila (Etapa 83). A chave era o horário
 * em milissegundos e um sorteio: dois erros no mesmo milissegundo saíam na
 * ordem do sorteio, e a aba ERROS podia mostrar o segundo antes do primeiro.
 */
var RECC_ORDEM_DO_ERRO = 0;

/** Registra um erro. `origem`: 'servidor' ou 'tela'; `onde`: a função ou a tela. */
function registrarErro_(origem, onde, mensagem, detalhe) {
  var cortar = function (texto) {
    return String(texto === null || texto === undefined ? '' : texto)
      .slice(0, RECC_TAMANHO_DO_TEXTO_DO_ERRO);
  };
  try {
    Logger.log('Erro (' + origem + ' · ' + onde + '): ' + mensagem);
    var memoria = CacheService.getScriptCache();
    var jaVisto = ('pgo-erro|' + origem + '|' + onde + '|' + mensagem).slice(0, 240);
    if (memoria.get(jaVisto)) return;
    memoria.put(jaVisto, '1', RECC_SEGUNDOS_SEM_REPETIR_O_ERRO);

    var props = PropertiesService.getScriptProperties();
    var naFila = Object.keys(props.getProperties()).filter(function (chave) {
      return chave.indexOf(RECC_PREFIXO_DA_FILA_DOS_ERROS) === 0;
    }).length;
    if (naFila >= RECC_ERROS_NA_FILA) return;

    var usuarioId = '';
    try { usuarioId = (usuarioAtual_().usuario || {}).Id || ''; } catch (semUsuario) { usuarioId = ''; }
    var agora = new Date();
    props.setProperty(RECC_PREFIXO_DA_FILA_DOS_ERROS
      + ('0000000000000' + agora.getTime()).slice(-13) + '.' + ('000' + (RECC_ORDEM_DO_ERRO++ % 10000)).slice(-4)
      + Math.random().toString(36).slice(2, 10),
      JSON.stringify({ d: agora.getTime(), u: usuarioId, o: cortar(origem), w: cortar(onde),
        m: cortar(mensagem), t: cortar(detalhe) }));
    descarregarAFilaDosErros_(0);
  } catch (erro) {
    Logger.log('Nem o registro de erros conseguiu gravar: ' + erro.message);
  }
}

/**
 * Grava a fila dos erros na aba ERROS e apara a aba nos 2.000 mais recentes.
 * Grava ANTES de tirar da fila: sem a aba (instalação de antes da Etapa 64,
 * até o atualizarPGO), a gravação falha e a fila espera inteira. Devolve
 * quantos gravou.
 */
function descarregarAFilaDosErros_(esperarMs) {
  var props = PropertiesService.getScriptProperties();
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(esperarMs || 0)) return 0;
  try {
    resolverOLoteInterrompido_(props, 'ERROS');   // B6
    var todas = props.getProperties();
    var chaves = Object.keys(todas)
      .filter(function (chave) { return chave.indexOf(RECC_PREFIXO_DA_FILA_DOS_ERROS) === 0; })
      .sort();
    if (!chaves.length) return 0;

    var registros = [];
    chaves.forEach(function (chave) {
      var lido;
      try { lido = JSON.parse(todas[chave]); } catch (erro) { return; }   // lixo: sai da fila
      registros.push({
        DataHora: new Date(Number(lido.d)), UsuarioId: lido.u || '', Origem: lido.o || '',
        Onde: lido.w || '', Mensagem: lido.m || '', Detalhe: lido.t || ''
      });
    });
    gravarOLoteDaFila_(props, 'ERROS', chaves, registros);   // B6: sem repetir

    esquecerEstruturaLida_('ERROS');
    var estrutura = estruturaDaAba_('ERROS', true);
    var sobra = quantidadeDeRegistros_(estrutura) - RECC_ERROS_GUARDADOS;
    if (sobra > 0) {
      estrutura.aba.deleteRows(2, sobra);   // as mais antigas: as de cima
      esquecerEstruturaLida_('ERROS');
    }
    return registros.length;
  } finally {
    trava.releaseLock();
  }
}

/**
 * A tela avisa um erro que aconteceu nela — um erro de JavaScript, ou o
 * servidor que não respondeu a tempo. Chamada pelo navegador, sem esperar
 * resposta. Quem não está cadastrado é recusado, como em toda porta.
 */
function registrarErroDaTela(dados) {
  var quem = usuarioAtual_();
  if (!quem.cadastrado) throw new Error('Acesso negado: ' + quem.motivo);
  dados = dados && typeof dados === 'object' ? dados : {};
  registrarErro_('tela', String(dados.tela || 'sem tela') + ' · ' + String(dados.tipo || 'erro'),
    String(dados.mensagem || 'Erro sem mensagem'), String(dados.detalhe || ''));
  return true;
}

/* ############################################################################
   #
   #  SEÇÃO 3 de 3 · O CADASTRO DE QUEM PODE ENTRAR
   #
   ############################################################################ */

/**
 * ============================================================================
 * O cadastro de quem pode entrar
 * ============================================================================
 * Não existe senha própria: a pessoa entra com a conta Google dela, e o
 * sistema confere o e-mail autenticado contra esta aba. Cadastrar alguém é,
 * literalmente, dar acesso.
 *
 * As funções SEM sublinhado no fim são chamadas pelo navegador. Todas elas
 * começam conferindo permissão — a tela esconde o botão por educação, o
 * servidor confere por obrigação.
 * ============================================================================
 */

/**
 * A lista de usuários, com cargo, nível e canal já traduzidos para nome.
 *
 * Tudo sai como TEXTO — inclusive as datas. Elas atravessam a fronteira do
 * `google.script.run` em JSON, e um `Date` atravessa como um texto ISO que a
 * tela teria de reinterpretar; formatar aqui deixa uma regra só, do lado que
 * conhece o fuso da operação.
 */
function listarUsuarios() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var catalogo = {};
  lerRegistros_('CATALOGO').forEach(function (item) {
    catalogo[converterParaIdentificador_(item.Id)] = String(item.Nome || '');
  });

  var canais = {};
  lerRegistros_('CANAIS').forEach(function (canal) {
    canais[converterParaIdentificador_(canal.Id)] = String(canal.Nome || '');
  });

  return lerRegistros_('USUARIOS').map(function (usuario) {
    return {
      id: String(usuario.Id || ''),
      nome: String(usuario.Nome || ''),
      email: String(usuario.Email || ''),
      canalId: canaisDaPessoa_(usuario).join(';'),
      // Sem canal NÃO é falta de dado: é o administrador, que atende todos.
      canal: canaisDaPessoa_(usuario).map(function (id) {
        return canais[id] || 'Canal desligado';
      }).join(' + '),
      cargoId: converterParaIdentificador_(usuario.CargoId),
      cargo: catalogo[converterParaIdentificador_(usuario.CargoId)] || 'Sem cargo',
      nivelAcessoId: converterParaIdentificador_(usuario.NivelAcessoId),
      nivelAcesso:
        catalogo[converterParaIdentificador_(usuario.NivelAcessoId)] || 'Sem dados',
      ativo: normalizarParaComparar_(usuario.Ativo) === 'sim',
      // Vazio volta como "Disponível" para a tela não mostrar um campo em
      // branco em quem foi cadastrado antes desta coluna existir — e o que
      // ela mostra é a verdade: vazio recebe caso.
      disponibilidade: String(usuario.Disponibilidade || '').trim()
        || RECC_DISPONIBILIDADE_QUE_RECEBE,
      recebeCasos: estaDisponivelParaReceber_(usuario),
      administrador: ehAdministrador_(usuario.Id),
      dataCadastro: comoDataEHora_(usuario.DataCadastro),
      ultimoAcesso: comoDataEHora_(usuario.UltimoAcesso)
    };
  });
}

/** Uma data da planilha vira texto legível. Vazio continua vazio. */
function comoDataEHora_(valor) {
  if (!valor) return '';
  var data = converterParaData_(valor);
  if (!data) return '';
  return formatarData_(data, 'dd/MM/yyyy HH:mm');
}

/**
 * Cria ou atualiza um usuário.
 *
 * "Sem dados" no cargo ou no nível não é aceitável na hora de gravar: nível
 * inexistente deixaria a pessoa cadastrada e sem conseguir entrar, e ela não
 * teria como descobrir o motivo sozinha.
 */
function salvarUsuario(dados) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);

  var email = String(dados.email || '').trim().toLowerCase();
  if (!email || email.indexOf('@') < 0) {
    throw new Error('Informe um e-mail válido — é por ele que a pessoa entra.');
  }
  if (!String(dados.nome || '').trim()) {
    throw new Error('Informe o nome da pessoa.');
  }
  if (!itemDoCatalogo_(dados.nivelAcessoId)) {
    throw new Error('Escolha um nível de acesso que exista. ' +
      'Sem nível válido a pessoa fica cadastrada e não consegue entrar.');
  }

  // Os canais em que a pessoa trabalha: um, vários ("1;2", Etapa 106) ou nenhum
  // — quem administra não pertence a canal. Cada um tem de existir: um canal que
  // sumiu deixaria a pessoa apontando para o nada, e ninguém descobriria até
  // alguém estranhar o Trabalho vazio.
  var escolhidos = canaisDaPessoa_({ CanalId: dados.canalId });
  var queExistem = lerRegistros_('CANAIS').sort(function (um, outro) {
    return (Number(um.Ordem) || 0) - (Number(outro.Ordem) || 0);
  }).map(function (canal) { return converterParaIdentificador_(canal.Id); });
  if (escolhidos.some(function (id) { return queExistem.indexOf(id) < 0; })) {
    throw new Error('Um canal escolhido não existe mais. Desmarque-o e escolha ' +
      'outro, ou deixe todos desmarcados — quem administra não pertence a um canal.');
  }

  var idInformado = converterParaIdentificador_(dados.id);
  var jaCadastrados = lerRegistros_('USUARIOS');
  for (var i = 0; i < jaCadastrados.length; i++) {
    var mesmoEmail =
      emailParaComparar_(jaCadastrados[i].Email) === emailParaComparar_(email);
    var outraPessoa =
      converterParaIdentificador_(jaCadastrados[i].Id) !== idInformado;
    if (mesmoEmail && outraPessoa) {
      throw new Error('O e-mail ' + email + ' já está cadastrado para ' +
        jaCadastrados[i].Nome + '.');
    }
  }

  var campos = {
    Nome: String(dados.nome).trim(),
    Email: email,
    // Na ordem dos canais, e sem repetir. Vazio é válido: é o administrador,
    // que atende todos e delega.
    CanalId: queExistem.filter(function (id) { return escolhidos.indexOf(id) >= 0; }).join(';'),
    CargoId: converterParaIdentificador_(dados.cargoId),
    NivelAcessoId: converterParaIdentificador_(dados.nivelAcessoId),
    Ativo: dados.ativo === false ? 'NAO' : 'SIM'
  };

  /*
   * A DISPONIBILIDADE SÓ É GRAVADA SE A COLUNA EXISTIR.
   *
   * Numa planilha que ainda não rodou `atualizarPGO()` a coluna não existe, e
   * gravar nela derruba o salvar com "a aba USUARIOS não tem coluna para:
   * Disponibilidade". Quem só queria corrigir um e-mail levaria um erro sobre
   * um campo que nunca viu.
   *
   * A migração é RECOMENDADA, não obrigatória: até ela rodar, o cadastro
   * continua funcionando e todo mundo continua recebendo lote, que é o
   * comportamento de antes.
   *
   * Quem não mandar nada nasce disponível — vale para a tela antiga, que não
   * conhece o campo, e para qualquer chamada que não o informe.
   */
  if (posicaoDaColuna_(estruturaDaAba_('USUARIOS'), 'Disponibilidade') >= 0) {
    campos.Disponibilidade = String(dados.disponibilidade || '').trim()
      || RECC_DISPONIBILIDADE_QUE_RECEBE;
  }

  var gravado;
  if (idInformado) {
    gravado = atualizarRegistro_('USUARIOS', idInformado, campos);
    registrarAuditoria_('usuario.editar', 'USUARIOS', idInformado, '');
  } else {
    campos.DataCadastro = new Date();
    campos.UltimoAcesso = '';
    gravado = inserirRegistro_('USUARIOS', campos);
    registrarAuditoria_('usuario.criar', 'USUARIOS', gravado.__id, '');
  }
  return gravado.__id;
}

/**
 * Tira o acesso da pessoa sem apagar o histórico dela.
 *
 * Desativar e ocultar são coisas diferentes: desativado continua na tela de
 * usuários, com o acesso fechado; ocultado sai da tela. O que nunca acontece
 * é apagar a linha — os registros que ela criou apontam para este Id.
 */
function desativarUsuario(idDoUsuario) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var alvo = converterParaIdentificador_(idDoUsuario);

  if (alvo === converterParaIdentificador_(quem.usuario.Id)) {
    throw new Error('Você não pode desativar o próprio acesso. ' +
      'Peça a outro administrador.');
  }
  if (contarAdministradoresAtivos_() <= 1 && ehAdministrador_(alvo)) {
    throw new Error('Este é o último administrador ativo. ' +
      'Cadastre outro antes de desativar este — senão ninguém mais consegue ' +
      'configurar o sistema.');
  }

  atualizarRegistro_('USUARIOS', alvo, { Ativo: 'NAO' });
  registrarAuditoria_('usuario.desativar', 'USUARIOS', alvo, '');
  return true;
}

/** O nível de acesso que pode mexer na estrutura é o de administrador. */
function ehAdministrador_(idDoUsuario) {
  var alvo = converterParaIdentificador_(idDoUsuario);
  var usuarios = lerRegistros_('USUARIOS');
  for (var i = 0; i < usuarios.length; i++) {
    if (converterParaIdentificador_(usuarios[i].Id) !== alvo) continue;
    var nivel = itemDoCatalogo_(usuarios[i].NivelAcessoId);
    if (!nivel) return false;
    return podeFazer_(lerPermissoesDoNivel_(nivel), RECC_ACOES.ESTRUTURA);
  }
  return false;
}

function contarAdministradoresAtivos_() {
  var quantidade = 0;
  lerRegistros_('USUARIOS').forEach(function (usuario) {
    if (normalizarParaComparar_(usuario.Ativo) !== 'sim') return;
    if (ehAdministrador_(usuario.Id)) quantidade++;
  });
  return quantidade;
}

/**
 * Carimba o último acesso.
 *
 * Falhar aqui não pode impedir alguém de entrar: é informação de apoio, não
 * de controle. Por isso o erro é engolido e só vai para o log.
 */
function registrarUltimoAcesso_(usuario) {
  try {
    atualizarRegistro_('USUARIOS', usuario.Id, { UltimoAcesso: new Date() });
  } catch (erro) {
    registrarErro_('servidor', 'último acesso', 'Não consegui carimbar o último acesso: '
      + erro.message, usuario && usuario.Id);
  }
}
