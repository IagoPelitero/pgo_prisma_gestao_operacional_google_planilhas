/**
 * ============================================================================
 * PGO — Config.gs · o que se ajusta sem programador
 * ============================================================================
 * As nove seções da tela de Configurações, e o gerador das abas ANALISE_*
 * — que é configuração também: a receita mora na aba ANALISES.
 *
 * O nome é "Config", e não "Configuracoes", por um motivo da plataforma: no
 * Apps Script os arquivos moram todos num projeto só, sem pasta, e o nome é
 * único INDEPENDENTE DA EXTENSÃO. Como existe uma tela Configuracoes.html,
 * um Configuracoes.gs não entra. É o achado 26.
 *
 * O QUE TEM AQUI DENTRO, nesta ordem:
 *
 *   1. AS SEÇÕES DE CONFIGURAÇÕES
 *   2. AS ABAS ANALISE_* QUE O SISTEMA GERA
 *
 * Procure pelo banner com ##### para pular de uma seção à outra.
 * ============================================================================
 */

/* ############################################################################
   #
   #  SEÇÃO 1 de 2 · AS SEÇÕES DE CONFIGURAÇÕES
   #
   ############################################################################ */

/**
 * ============================================================================
 * Onde o sistema é ajustado sem programador
 *
 * O nome é "Config", e não "Configuracoes", por um motivo da plataforma: no
 * Apps Script os arquivos moram todos num projeto só, sem pasta, e o nome é
 * único INDEPENDENTE da extensão. Já existe um `Configuracoes.html` — a tela
 * —, então um `Configuracoes.gs` simplesmente não pode ser criado ali.
 *
 * No repositório eles ficam em pastas diferentes e a colisão não aparece; no
 * Apps Script, aparece na hora de colar. Um teste da suíte confere que nenhum
 * .gs tenha o mesmo nome de um .html.
 * ============================================================================
 * Esta é a tela mais importante do produto. Tudo o que as outras fazem sai
 * daqui: quais campos o formulário pergunta, quais listas ele oferece, quem
 * entra, o que cada nível pode ver, quais situações viram cartão, o nome e a
 * marca da operação.
 *
 * TRÊS NÍVEIS DE RISCO, e cada um com uma guarda diferente:
 *
 *   1. mexer em CONTEÚDO        renomear uma situação, criar um motivo novo,
 *      permissão "configurar"   cadastrar um usuário. Reversível.
 *
 *   2. mexer em REGRA           o que um nível de acesso pode, quem vê qual
 *      permissão "configurar"   campo. Reversível, mas afeta todo mundo.
 *
 *   3. mexer em ESTRUTURA       criar coluna na planilha, apagar canal.
 *      + SENHA DE ADMINISTRADOR Isso não tem desfazer.
 *
 * A senha não é burocracia: criar coluna escreve na planilha de produção, e
 * não existe "Ctrl+Z" ali.
 * ============================================================================
 */

/**
 * O panorama da tela de Configurações: quantos itens há em cada seção e o que
 * está pedindo atenção.
 *
 * Vem numa chamada só porque a tela abre mostrando as seis seções ao mesmo
 * tempo — seis idas ao servidor fariam a tela montar aos pedaços.
 */
function resumoDasConfiguracoes() {
  // No cronômetro (Etapa 85): passando de 8 s, a aba ERROS diz onde foi o tempo.
  return cronometrado_('resumoDasConfiguracoes', resumoDasConfiguracoesSemRelogio_, arguments);
}

function resumoDasConfiguracoesSemRelogio_() {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var catalogo = lerRegistros_('CATALOGO');
  // Etapa 88 (B4): o resumo da estrutura dos últimos 5 minutos, quando há.
  var estrutura = resumoDaEstruturaReaproveitado_();

  function quantosDoTipo(tipo) {
    return catalogo.filter(function (item) {
      return normalizarParaComparar_(item.Tipo) === tipo;
    }).length;
  }

  return {
    podeMexerNaEstrutura: podeFazer_(quem.permissoes, RECC_ACOES.ESTRUTURA),
    senhaDefinida: existeSenhaDeAdministrador_(),
    identidade: lerIdentidadeVisual_(),
    titulosDasTelas: titulosDasTelas(),
    /*
     * As opções de disponibilidade, para o cadastro de usuários.
     *
     * Vêm AQUI, e não numa chamada própria, porque este panorama já é lido
     * uma vez quando Configurações abre — e o catálogo inteiro já está em
     * memória nesta execução, por causa do `catalogo` ali em cima. Uma
     * chamada só para isto seria uma ida ao serviço a mais numa tela que
     * acabou de ser enxugada.
     */
    disponibilidades: catalogo
      .filter(function (item) {
        return normalizarParaComparar_(item.Tipo) === 'disponibilidade'
          && normalizarParaComparar_(item.Ativo) === 'sim';
      })
      .sort(function (um, outro) {
        return (Number(um.Ordem) || 0) - (Number(outro.Ordem) || 0);
      })
      .map(function (item) {
        return { nome: String(item.Nome), cor: String(item.Cor || '') };
      }),
    // Qual delas recebe caso. A tela precisa saber para explicar a escolha,
    // e tirar isto do servidor evita a tela ter a palavra escrita nela.
    disponibilidadeQueRecebe: RECC_DISPONIBILIDADE_QUE_RECEBE,
    /*
      Os títulos são CURTOS de propósito: o menu tem uma coluna só, e um
      título que quebra em duas linhas desalinha a contagem do lado direito.
      O que o título deixou de dizer, a descrição diz — ela aparece inteira
      assim que a seção é escolhida.
    */
    secoes: [
      /*
        A SEÇÃO SE CHAMA PELO NOME DA TELA QUE ELA AJUSTA.
        Era "Campos", e o PO pediu "Cadastrar Caso": "assim saberei que é onde
        ajusto o formulário". A CHAVE continua `campos` — é ela que o menu, a
        rota e o ícone usam, e trocá-la seria renomear um nome de código por
        um motivo de tela.

        As LISTAS continuam seção à parte, com o nome que ele deu: "Ajustes
        Gerais", "que vou entender que são outros tipos de ajuste".
      */
      { chave: 'campos', titulo: 'Cadastrar Caso',
        descricao: 'Os campos que o formulário pergunta, em cada canal',
        quantidade: lerRegistros_('CAMPOS').length },
      { chave: 'usuarios', titulo: 'Usuários',
        descricao: 'Quem entra no sistema',
        quantidade: lerRegistros_('USUARIOS').length },
      { chave: 'niveis', titulo: 'Níveis de acesso',
        descricao: 'O que cada um pode ver e fazer',
        quantidade: quantosDoTipo('nivelacesso') },
      { chave: 'catalogo', titulo: 'Ajustes Gerais',
        descricao: 'Situações, canais, motivos, ramos e cargos — as listas que '
          + 'os formulários oferecem',
        quantidade: catalogo.length - quantosDoTipo('nivelacesso') - quantosDoTipo('lista') },
      { chave: 'canais', titulo: 'Canais de trabalho',
        descricao: 'As bases e o que cada painel mostra',
        quantidade: lerRegistros_('CANAIS').length },
      { chave: 'sinalizadores', titulo: 'Sinalizadores',
        descricao: 'Os prazos que os casos têm, com verde, amarelo e vermelho',
        quantidade: planilhaAtiva_().getSheetByName('SINALIZADORES')
          ? lerRegistros_('SINALIZADORES').filter(function (linha) {
            return normalizarParaComparar_(linha.Ativo) === 'sim';
          }).length : 0 },
      { chave: 'identidade', titulo: 'Identidade',
        descricao: 'Nome, logo, cor e a senha de administrador',
        quantidade: 0 },
      { chave: 'paineis', titulo: 'Painéis',
        descricao: 'Os cards do Trabalho e dos painéis',
        quantidade: lerRegistros_('PAINEIS').filter(function (linha) {
          return normalizarParaComparar_(linha.Ativo) === 'sim';
        }).length },
      { chave: 'analises', titulo: 'Análises',
        descricao: 'As abas ANALISE_* que o sistema gera na planilha',
        quantidade: lerRegistros_('ANALISES').filter(function (linha) {
          return normalizarParaComparar_(linha.Ativo) === 'sim';
        }).length },
      // Etapa 100: o analisador da proposta repetida (só a RET). A contagem
      // fica em 0 de propósito — contar aqui leria a base inteira a cada vez
      // que Configurações abre; a seção conta quando é escolhida.
      { chave: 'propostas', titulo: 'Propostas repetidas',
        descricao: 'A mesma proposta mais de uma vez na RET — e a exclusão da mais recente',
        quantidade: 0 },
      { chave: 'estrutura', titulo: 'Estrutura',
        descricao: 'O laudo da planilha, a auditoria e a base antiga',
        quantidade: 0 }
    ],
    estrutura: estrutura
  };
}

// ============================================================================
// CAMPOS DO FORMULÁRIO
// ============================================================================

/** Todos os campos de um canal, inclusive os desligados — aqui se administra. */
function listarCamposDoCanal(idDoCanal) {
  // No cronômetro (Etapa 86, medição M2): passando de 8 s, a aba ERROS diz
  // onde foi o tempo — antes só a tela registrava quanto esperou.
  return cronometrado_('listarCamposDoCanal', listarCamposDoCanalSemRelogio_, arguments);
}

function listarCamposDoCanalSemRelogio_(idDoCanal) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var canal = canalQueEuPossoVer_(idDoCanal, quem);
  var estrutura = estruturaDaAba_(canal.aba);

  // A aba CANAIS e o CATÁLOGO, lidos UMA VEZ para a lista inteira. Dentro do
  // laço, isto eram duas idas ao serviço por campo — com 48 campos, 98 idas e
  // dois segundos e meio de espera para abrir a tela.
  var jaLido = {
    linhaDoCanal: buscarRegistros_('CANAIS', 'Id',
      converterParaIdentificador_(canal.id), 1)[0],
    catalogo: lerRegistros_('CATALOGO')
  };

  return lerRegistros_('CAMPOS')
    .filter(function (campo) {
      return converterParaIdentificador_(campo.CanalId)
        === converterParaIdentificador_(canal.id);
    })
    .sort(function (um, outro) {
      return (Number(um.Ordem) || 0) - (Number(outro.Ordem) || 0);
    })
    .map(function (campo) {
      var configuracao = lerConfiguracaoDoCampo_(campo);
      return {
        id: campo.__id,
        chave: String(campo.ChaveTecnica),
        cabecalho: String(campo.Cabecalho),
        rotulo: String(campo.Rotulo || campo.Cabecalho),
        descricao: String(campo.Descricao || ''),
        tipo: String(campo.TipoCampo || 'texto'),
        secao: String(campo.Secao || 'Geral'),
        mascara: String(campo.Mascara || ''),
        obrigatorio: normalizarParaComparar_(campo.Obrigatorio) === 'sim',
        ativo: normalizarParaComparar_(campo.Ativo) === 'sim',
        protegido: normalizarParaComparar_(campo.Protegido) === 'sim',
        ordem: Number(campo.Ordem) || 0,
        catalogo: String(configuracao.catalogo || ''),
        listaDe: String(configuracao.listaDe || ''),
        largura: Number(configuracao.largura) || 1,
        // Quando o campo aparece, e — para quem pode mandar nos outros — as
        // opções que ele tem: é com elas que a tela monta "mostrar quando…".
        mostrarSe: condicaoDoCampo_(configuracao),
        obrigatorioSe: condicaoDoCampo_({ mostrarSe: configuracao.obrigatorioSe }),
        opcoes: String(campo.TipoCampo || '') === 'seletor'
          ? opcoesDoCampo_(configuracao, canal.id).map(function (opcao) { return opcao.valor; })
          : [],
        // Coluna que sumiu da planilha aparece marcada, em vez de o campo
        // simplesmente parar de funcionar sem ninguém entender por quê.
        colunaExiste: posicaoDaColuna_(estrutura, campo.Cabecalho) >= 0,
        /*
          Em que ajustes do canal esta coluna está citada — vazio quando em
          nenhum. Vai junto da lista para a tela poder DIZER ANTES por que o
          botão de excluir não está ali, em vez de deixar a pessoa clicar e
          receber uma recusa. É a mesma informação que `excluirCampo` usa para
          recusar; quem manda é o servidor, e a tela só não esconde o motivo.
        */
        usadoPeloCanal: quemApontaParaAColuna_(canal, campo.Cabecalho, jaLido)
      };
    });
}

/** Os cadastros que um campo seletor pode usar como lista: { id (o listaDe), nome }. */
var RECC_CADASTROS_PARA_SELETOR = [
  { id: 'usuarios', nome: 'Usuários do sistema' },
  { id: 'corretoras', nome: 'Corretoras (Tabela de Corretoras)' },
  { id: 'analistasCentral', nome: 'Analistas da Central (aba ANALISTAS_CENTRAL)' },
  { id: 'analistasCobranca', nome: 'Analistas da cobrança ativa (aba ANALISTAS_COBRANCA)' }
];

/** As opções que a tela oferece ao configurar um campo. */
function opcoesDeConfiguracaoDeCampo() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  return {
    tipos: Object.keys(RECC_DO_CAMPO_PARA_O_DADO),
    tons: RECC_TONS,
    // Os cadastros que viram lista de um seletor. As duas listas de analistas
    // entraram na Etapa 104 (pedido do PO): o Prisma já sabia lê-las, mas a
    // tela não as oferecia.
    cadastros: RECC_CADASTROS_PARA_SELETOR,
    tiposDeCatalogo: tiposDeCatalogoExistentes_(),
    listas: listasDeAjustes_()
  };
}

/**
 * As chaves de todas as listas: as que têm item e as criadas em Ajustes
 * Gerais que ainda estão vazias (o registro LISTA).
 */
function tiposDeCatalogoExistentes_() {
  return listasDeAjustes_().map(function (lista) { return lista.chave; });
}

/**
 * Altera um campo que já existe.
 *
 * Não mexe na planilha: mudar rótulo, seção, máscara ou obrigatoriedade é
 * mexer em como o campo APARECE, e não em onde ele mora. Por isso não pede
 * senha. Trocar o CABEÇALHO, sim, seria mexer na coluna — e é recusado.
 */
function salvarCampo(dados) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);

  var id = converterParaIdentificador_(dados.id);
  var atual = buscarRegistros_('CAMPOS', 'Id', id, 1)[0];
  if (!atual) throw new Error('Campo ' + id + ' não encontrado.');

  if (dados.cabecalho && String(dados.cabecalho) !== String(atual.Cabecalho)) {
    throw new Error('O cabeçalho de um campo não muda por aqui: ele é o nome ' +
      'da coluna na planilha. Renomeie a coluna na planilha e use a ' +
      'reconciliação de colunas.');
  }
  if (normalizarParaComparar_(atual.Protegido) === 'sim' && dados.ativo === false) {
    // Campo protegido pode ser escondido, mas nunca desligado do contrato.
    // A distinção existe porque a coluna continua sendo gravada pelo sistema.
  }

  var configuracao = lerConfiguracaoDoCampo_(atual);
  if (dados.catalogo !== undefined) {
    if (dados.catalogo) configuracao.catalogo = String(dados.catalogo);
    else delete configuracao.catalogo;
  }
  if (dados.listaDe !== undefined) {
    if (dados.listaDe) configuracao.listaDe = String(dados.listaDe);
    else delete configuracao.listaDe;
  }
  if (dados.largura !== undefined) {
    var largura = Number(dados.largura) || 1;
    if (largura > 1) configuracao.largura = largura;
    else delete configuracao.largura;
  }
  if (dados.mostrarSe !== undefined) {
    var condicao = conferirACondicaoDoCampo_(atual, dados.mostrarSe);
    if (condicao) configuracao.mostrarSe = condicao;
    else delete configuracao.mostrarSe;
  }
  // "Obrigatório quando…" — o valor retido no Retido, pedido do PO.
  if (dados.obrigatorioSe !== undefined) {
    var obrigacao = conferirACondicaoDoCampo_(atual, dados.obrigatorioSe, true);
    if (obrigacao) configuracao.obrigatorioSe = obrigacao;
    else delete configuracao.obrigatorioSe;
  }

  var tipo = String(dados.tipo || atual.TipoCampo);
  if (!RECC_DO_CAMPO_PARA_O_DADO[tipo]) {
    throw new Error('Tipo de campo desconhecido: "' + tipo + '". Os tipos são ' +
      Object.keys(RECC_DO_CAMPO_PARA_O_DADO).join(', ') + '.');
  }

  atualizarRegistro_('CAMPOS', id, {
    Rotulo: String(dados.rotulo || atual.Cabecalho),
    Descricao: String(dados.descricao === undefined ? atual.Descricao : dados.descricao),
    TipoCampo: tipo,
    Secao: String(dados.secao || 'Geral'),
    Mascara: String(dados.mascara === undefined ? atual.Mascara : dados.mascara),
    Obrigatorio: dados.obrigatorio === true,
    Ativo: dados.ativo === false ? 'NAO' : 'SIM',
    Configuracao: Object.keys(configuracao).length ? JSON.stringify(configuracao) : ''
  });

  esquecerEstruturaLida_();
  registrarAuditoria_('campo.editar', 'CAMPOS', id, String(atual.Cabecalho));
  return true;
}

/**
 * Confere a condição que a tela mandou — "mostrar este campo só quando OUTRO
 * campo for um destes valores" — e devolve a que vai ser guardada, ou null
 * para "aparece sempre".
 *
 * O que ela recusa, porque cada um vira um campo que nunca aparece (e ninguém
 * entende por quê):
 *   · o campo que manda não existir neste canal, ou ser o próprio campo;
 *   · um valor que não é opção do campo que manda — a digitação errada de
 *     "Transmitido" nunca faria a regra valer;
 *   · um ciclo: A aparece quando B tem valor, e B aparece quando A tem valor.
 * Os valores guardados são os NOMES das opções, como a lista os escreve.
 */
function conferirACondicaoDoCampo_(campo, pedido, ehObrigacao) {
  if (!pedido || !pedido.campo) return null;
  // A mesma conferência serve ao "obrigatório quando…": muda só o texto, e o
  // ciclo não se aplica — ser cobrado não esconde campo nenhum.
  var oQue = ehObrigacao ? 'é obrigatório' : 'aparece';

  var doCanal = lerRegistros_('CAMPOS').filter(function (outro) {
    return converterParaIdentificador_(outro.CanalId) === converterParaIdentificador_(campo.CanalId);
  });
  var chaveDele = String(campo.ChaveTecnica);
  var quemManda = doCanal.filter(function (outro) {
    return String(outro.ChaveTecnica) === String(pedido.campo);
  })[0];
  if (!quemManda || String(quemManda.ChaveTecnica) === chaveDele) {
    throw new Error('O campo que decide quando este ' + oQue + ' precisa ser OUTRO '
      + 'campo do mesmo canal.');
  }

  var pedidos = (Array.isArray(pedido.valores) ? pedido.valores : [])
    .map(function (valor) { return String(valor).trim(); })
    .filter(function (valor) { return valor !== ''; });
  if (!pedidos.length) {
    throw new Error('Escolha em quais valores de "' + String(quemManda.Rotulo || quemManda.Cabecalho)
      + '" este campo ' + oQue + ' — ou deixe "' + (ehObrigacao ? 'Nunca' : 'Aparece sempre') + '".');
  }

  var opcoes = opcoesDoCampo_(lerConfiguracaoDoCampo_(quemManda), campo.CanalId)
    .map(function (opcao) { return opcao.valor; });
  var valores = pedidos.map(function (valor) {
    if (!opcoes.length) return valor;
    var achada = opcoes.filter(function (opcao) {
      return condicaoBate_({ valores: [opcao] }, valor);
    })[0];
    if (achada === undefined) {
      throw new Error('"' + valor + '" não é uma opção de "'
        + String(quemManda.Rotulo || quemManda.Cabecalho) + '". As opções são: '
        + opcoes.join(', ') + '.');
    }
    return achada;
  });

  // Ciclo: sobe de quem manda em quem manda; se chegar neste campo, volta.
  var subindo = ehObrigacao ? null : quemManda;
  for (var passo = 0; subindo && passo < 20; passo++) {
    var acima = condicaoDoCampo_(lerConfiguracaoDoCampo_(subindo));
    if (!acima) break;
    if (acima.campo === chaveDele) {
      throw new Error('"' + String(quemManda.Rotulo || quemManda.Cabecalho) + '" já só aparece '
        + 'quando este campo tem valor: um esperaria o outro, e nenhum dos dois apareceria.');
    }
    subindo = doCanal.filter(function (outro) {
      return String(outro.ChaveTecnica) === acima.campo;
    })[0];
  }

  return { campo: String(quemManda.ChaveTecnica), valores: valores };
}

/**
 * Cria um campo NOVO — e com ele uma coluna nova na planilha.
 *
 * É a ação mais cara da tela: escreve na base de produção e não tem desfazer.
 * Por isso exige senha de administrador, e não só a permissão de configurar.
 */
function criarCampo(idDoCanal, dados) {
  var quem = exigirPermissao_(RECC_ACOES.ESTRUTURA);
  exigirSenhaDeAdministrador_();
  dados = dadosDaTela_(dados);

  var canal = canalQueEuPossoVer_(idDoCanal, quem);
  var rotulo = String(dados.rotulo || '').trim();
  if (!rotulo) throw new Error('Dê um nome ao campo.');

  var tipoDeCampo = String(dados.tipo || 'texto');
  var tipoDeDado = RECC_DO_CAMPO_PARA_O_DADO[tipoDeCampo];
  if (!tipoDeDado) {
    throw new Error('Tipo de campo desconhecido: "' + tipoDeCampo + '".');
  }

  // O cabeçalho da coluna é o rótulo. Um nome para as duas coisas evita a
  // pergunta "por que a planilha chama diferente da tela".
  var criada = adicionarColuna_(canal.aba, rotulo, tipoDeDado);

  var campo = buscarRegistros_('CAMPOS', 'Cabecalho', rotulo, 1)[0];
  if (campo) {
    atualizarRegistro_('CAMPOS', campo.__id, {
      CanalId: canal.id,
      Secao: String(dados.secao || 'Geral'),
      Descricao: String(dados.descricao || ''),
      Mascara: String(dados.mascara || ''),
      Obrigatorio: dados.obrigatorio === true,
      TipoCampo: tipoDeCampo
    });
  }

  esquecerEstruturaLida_();
  registrarAuditoria_('campo.criar', canal.aba, criada.coluna, rotulo);
  return { cabecalho: criada.cabecalho, coluna: criada.coluna, canal: canal.nome };
}

/**
 * Reordena os campos do formulário.
 *
 * Muda a ordem NA TELA, e nunca na planilha: a coluna fica onde está. Foi por
 * reordenar coluna que o sistema anterior corrompeu dado.
 */
function reordenarCampos(idDoCanal, idsNaOrdem) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var canal = canalQueEuPossoVer_(idDoCanal, quem);

  var doCanal = {};
  listarCamposDoCanal(canal.id).forEach(function (campo) { doCanal[campo.id] = true; });

  var ordem = 0;
  listaDaTela_(idsNaOrdem).forEach(function (idDoCampo) {
    var id = converterParaIdentificador_(idDoCampo);
    if (!doCanal[id]) {
      throw new Error('O campo ' + id + ' não é do canal ' + canal.nome + '.');
    }
    ordem++;
    atualizarRegistro_('CAMPOS', id, { Ordem: ordem });
  });

  registrarAuditoria_('campo.reordenar', 'CAMPOS', '', canal.nome);
  return true;
}

/**
 * Exclui um campo DE VEZ — a linha de CAMPOS sai, e o campo deixa de existir.
 *
 * DESLIGAR E EXCLUIR SÃO COISAS DIFERENTES, e as duas foram pedidas.
 * Desligar ("Aparece no formulário = Não") tira o campo da tela e deixa tudo
 * no lugar: a coluna fica, o dado fica, e um dia ele volta. É o que se usa
 * quando a dúvida é "ainda vamos precisar disto?". Excluir é para o campo que
 * nasceu errado e não volta.
 *
 * A COLUNA É UMA SEGUNDA ESCOLHA, e é a parte sem volta:
 *
 *   apagarAColuna = false   a coluna fica na planilha, com todo o dado dela.
 *                           O sistema só para de perguntar e de gravar ali.
 *   apagarAColuna = true    a coluna sai da aba, e o que estava gravado nela
 *                           em TODOS os casos vai com ela.
 *
 * As duas pedem senha de administrador: a primeira muda o formulário de
 * produção, a segunda apaga dado de produção.
 *
 * O QUE NÃO SAI, e por quê:
 *
 *   campo PROTEGIDO        é coluna do contrato da aba — o Id, o analista, o
 *                          status, as colunas que o Power BI junta. Sem ela o
 *                          canal para de funcionar. Para tirar do formulário,
 *                          desligue; o dado continua indo para a planilha.
 *   coluna APONTADA pelo   se a coluna do status, da data, da finalização ou
 *   próprio canal          do responsável sair, a tela de Trabalho perde o
 *                          chão. Primeiro troque a referência em Canais de
 *                          trabalho, depois exclua.
 */
function excluirCampo(idDoCanal, idDoCampo, apagarAColuna) {
  var quem = exigirPermissao_(RECC_ACOES.ESTRUTURA);
  exigirSenhaDeAdministrador_();

  var canal = canalQueEuPossoVer_(idDoCanal, quem);
  var id = converterParaIdentificador_(idDoCampo);
  var campo = buscarRegistros_('CAMPOS', 'Id', id, 1)[0];
  if (!campo) throw new Error('Campo ' + id + ' não encontrado.');

  if (converterParaIdentificador_(campo.CanalId)
    !== converterParaIdentificador_(canal.id)) {
    throw new Error('O campo "' + campo.Rotulo + '" não é do canal '
      + canal.nome + '. Escolha o canal dele antes de excluir.');
  }

  var cabecalho = String(campo.Cabecalho || '');

  if (normalizarParaComparar_(campo.Protegido) === 'sim') {
    throw new Error('O campo "' + campo.Rotulo + '" faz parte do contrato da '
      + 'aba ' + canal.aba + ': o próprio sistema grava na coluna "' + cabecalho
      + '", e os relatórios contam com ela. Ele não pode ser excluído — mas '
      + 'pode sair do formulário: abra o campo e ponha "Aparece no formulário" '
      + 'em Não.');
  }

  var apontando = quemApontaParaAColuna_(canal, cabecalho);
  if (apontando.length) {
    throw new Error('A coluna "' + cabecalho + '" é usada pela configuração do '
      + 'canal ' + canal.nome + ' em: ' + apontando.join(', ') + '. Troque '
      + 'essas referências em Configurações › Canais de trabalho e exclua '
      + 'depois — senão a tela de Trabalho fica sem esse chão.');
  }

  var apagada = null;
  if (apagarAColuna === true) {
    apagada = removerColuna_(canal.aba, cabecalho);
  }

  apagarRegistroDeVez_('CAMPOS', id);
  esquecerEstruturaLida_();

  registrarAuditoria_('campo.excluir', 'CAMPOS', id,
    cabecalho + (apagada
      ? ' — coluna apagada da aba ' + canal.aba + ', com '
        + apagada.linhasComValor + ' valor(es)'
      : ' — a coluna continua na planilha'));

  return {
    rotulo: String(campo.Rotulo || cabecalho),
    cabecalho: cabecalho,
    canal: canal.nome,
    colunaApagada: !!apagada,
    linhasComValor: apagada ? apagada.linhasComValor : 0
  };
}

/**
 * Em que lugares da configuração do canal esta coluna está citada.
 *
 * Pelo NOME de cada ajuste, e não pelo nome da coluna da aba CANAIS: quem lê
 * o recado é quem vai trocar a referência na tela, e lá está escrito "Coluna
 * do status", não "ColunaDoStatus".
 */
function quemApontaParaAColuna_(canal, cabecalho, jaLido) {
  /*
   * `jaLido` é o que faz esta função servir numa LISTA sem custar por item.
   *
   * ELA ERA A FUNÇÃO MAIS CARA DO SISTEMA, e por um motivo que não aparecia
   * lendo o código dela: ela é chamada UMA VEZ POR CAMPO por
   * `listarCamposDoCanal`, e lia a aba CANAIS e o CATÁLOGO a cada chamada.
   * Com os 48 campos da RET, eram 98 idas ao serviço — a 25 ms cada, dois
   * segundos e meio de pedágio só para abrir "Cadastrar Caso". Era a demora
   * que a operação relatou.
   *
   * Agora quem chama em volta de um laço lê as duas coisas UMA vez e passa
   * aqui. Quem chama uma vez só continua chamando sem o terceiro argumento, e
   * a função lê por conta dela — nenhuma chamada precisou mudar de forma.
   */
  var pronto = jaLido || {};
  var linha = pronto.linhaDoCanal || buscarRegistros_('CANAIS', 'Id',
    converterParaIdentificador_(canal.id), 1)[0];
  if (!linha) return [];

  var procurado = normalizarParaComparar_(cabecalho);
  var achados = [];

  [['ColunaDaData', 'Coluna da data'],
   ['ColunaDaHora', 'Coluna da hora'],
   ['ColunaDoStatus', 'Coluna do status'],
   ['ColunaDaFinalizacao', 'Coluna da finalização'],
   ['ColunaDaAreaResponsavel', 'Coluna do responsável']].forEach(function (par) {
    if (normalizarParaComparar_(linha[par[0]]) === procurado) achados.push(par[1]);
  });

  [['ColunasDaFila', 'Colunas da fila'],
   ['ColunasDaBusca', 'Colunas da busca']].forEach(function (par) {
    var lista = String(linha[par[0]] || '').split(',');
    for (var i = 0; i < lista.length; i++) {
      if (normalizarParaComparar_(lista[i]) === procurado) {
        achados.push(par[1]);
        return;
      }
    }
  });

  /*
   * E os CARIMBOS DE STATUS, que são o caso mais traiçoeiro de todos.
   *
   * Um status com "Coluna que recebe data e hora" apontando para uma coluna
   * que não existe mais não dá erro nenhum: o caso muda de status, e o
   * carimbo simplesmente não é escrito. Ninguém descobre até alguém
   * estranhar que "Já contatados" está zerado — foi exatamente assim que o
   * achado 43 apareceu, pela tela de Produtividade.
   */
  //
  // E os itens de LISTA que carimbam (a tentativa de contato, por exemplo), e
  // os itens sem canal, que valem para todos — inclusive para este.
  (pronto.catalogo || lerRegistros_('CATALOGO')).forEach(function (item) {
    var canalDoItem = converterParaIdentificador_(item.CanalId);
    if (canalDoItem && canalDoItem !== converterParaIdentificador_(canal.id)) return;
    if (normalizarParaComparar_(item.ColunaDeCarimbo) !== procurado) return;
    achados.push(normalizarParaComparar_(item.Tipo) === 'status'
      ? 'o carimbo do status "' + item.Nome + '"'
      : 'o carimbo do item "' + item.Nome + '" (lista ' + item.Tipo + ')');
  });

  return achados;
}

// ============================================================================
// LISTAS (a aba CATALOGO)
// ============================================================================

function listarCatalogo(tipo, idDoCanal) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var alvo = normalizarParaComparar_(tipo);
  var doCanal = converterParaIdentificador_(idDoCanal);

  return lerRegistros_('CATALOGO')
    .filter(function (item) {
      if (alvo && normalizarParaComparar_(item.Tipo) !== alvo) return false;
      if (!doCanal) return true;
      var canalDoItem = converterParaIdentificador_(item.CanalId);
      return !canalDoItem || canalDoItem === doCanal;
    })
    .sort(function (um, outro) {
      return (Number(um.Ordem) || 0) - (Number(outro.Ordem) || 0);
    })
    .map(function (item) {
      return {
        id: item.__id,
        tipo: String(item.Tipo),
        canalId: converterParaIdentificador_(item.CanalId),
        codigo: String(item.Codigo || ''),
        nome: String(item.Nome),
        rotulo: String(item.Rotulo || item.Nome),
        cor: tomValido_(item.Cor),
        colunaDeCarimbo: String(item.ColunaDeCarimbo || '').trim(),
        final: normalizarParaComparar_(item.Final) === 'sim',
        ordem: Number(item.Ordem) || 0,
        ativo: normalizarParaComparar_(item.Ativo) === 'sim'
      };
    });
}

/**
 * Cria ou altera um item de lista.
 *
 * O NOME é o que fica gravado nos casos; o RÓTULO é o que aparece na tela.
 * Trocar o rótulo é seguro. Trocar o nome não renomeia o que já foi gravado —
 * e por isso o sistema avisa em vez de deixar acontecer calado.
 */
function salvarItemDoCatalogo(dados) {
  // No cronômetro (Etapa 85): passando de 8 s, a aba ERROS diz onde foi o tempo.
  return cronometrado_('salvarItemDoCatalogo', salvarItemDoCatalogoSemRelogio_, arguments);
}

function salvarItemDoCatalogoSemRelogio_(dados) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);

  var nome = String(dados.nome || '').trim();
  if (!nome) throw new Error('Dê um nome ao item.');

  var tipo = String(dados.tipo || '').trim().toUpperCase();
  if (!tipo) throw new Error('Diga de que lista o item faz parte.');

  var id = converterParaIdentificador_(dados.id);
  var atual = id ? buscarRegistros_('CATALOGO', 'Id', id, 1)[0] : null;
  if (id && !atual) throw new Error('Item ' + id + ' não encontrado.');

  var campos = {
    Tipo: tipo,
    // O CANAL DO ITEM. Antes a tela não mandava o canal, e editar um status
    // gravava o canal VAZIO: o status de um canal virava status de todos, e
    // passava a aparecer na RET, na Mesa e no VG. Agora a tela manda; e quem
    // chama sem mandar (de fora da tela) mantém o canal que o item já tinha.
    CanalId: dados.canalId === undefined && atual
      ? converterParaIdentificador_(atual.CanalId)
      : converterParaIdentificador_(dados.canalId),
    Codigo: converterParaIdentificador_(dados.codigo),
    Nome: nome,
    Rotulo: String(dados.rotulo || nome),
    Cor: tomValido_(dados.cor),
    Ordem: Number(dados.ordem) || 0,
    Ativo: dados.ativo === false ? 'NAO' : 'SIM'
  };

  // Carimba o status e o item de uma lista que algum campo do formulário usa
  // (a tentativa de contato, pedido do PO). Guardar a coluna num item de lista
  // que nenhum campo usa criaria uma configuração que não faz nada — e
  // configuração que não faz nada é pior que configuração faltando, porque
  // alguém a preenche e espera efeito.
  if (tipo === 'STATUS' || listaUsadaPorCampo_(tipo)) {
    campos.ColunaDeCarimbo = String(dados.colunaDeCarimbo || '').trim();
    var mudouOCarimbo = !atual || normalizarParaComparar_(atual.ColunaDeCarimbo)
      !== normalizarParaComparar_(campos.ColunaDeCarimbo);
    if (campos.ColunaDeCarimbo && mudouOCarimbo) {
      conferirColunaDoCarimbo_(tipo, campos.CanalId, campos.ColunaDeCarimbo);
    }
  }
  if (tipo === 'STATUS') {
    // Status FINAL: fecha o caso e entra em "Concluídos". Só grava se a
    // planilha já tem a coluna — antes de rodar atualizarPGO ela não existe,
    // e campo sem coluna é recusado, o que impediria salvar o status inteiro.
    if (posicaoDaColuna_(estruturaDaAba_('CATALOGO'), 'Final') >= 0) {
      campos.Final = dados.final === true ? 'SIM' : 'NAO';
    }
  }

  if (id) {
    // RENOMEAR MEXE SÓ NA LISTA (Etapa 85, decisão do PO: "ignorando que há
    // dados na planilha (…) ele vai na aba catálogo e altera o nome"). O nome
    // novo vale no formulário dali em diante; os casos já gravados ficam com o
    // texto de antes — sem efeito cascata. Antes, conferir se o item estava
    // gravado em algum caso lia a base coluna por coluna (49 idas na RET) e a
    // tela desistia nos 40 segundos sem dizer nada. Os cartões de Painéis que
    // contavam o item vão junto (é configuração, não caso).
    var renomeou = normalizarParaComparar_(atual.Nome) !== normalizarParaComparar_(nome);
    atualizarRegistro_('CATALOGO', id, campos);
    if (renomeou) renomearNosCartoes_(atual.Nome, nome, tipo, campos.CanalId);
    registrarAuditoria_('catalogo.editar', 'CATALOGO', id, tipo
      + (renomeou ? ' — "' + atual.Nome + '" virou "' + nome + '"' : ''));
    return id;
  }

  var criado = inserirRegistro_('CATALOGO', campos);
  registrarAuditoria_('catalogo.criar', 'CATALOGO', criado.__id, tipo);
  return criado.__id;
}

/**
 * O item renomeado leva junto os cartões que o contavam (Etapa 44).
 *
 * Relato do PO: os cards "não funcionam" e "ficam presos". A causa: o status
 * renomeado em Ajustes Gerais deixava o cartão apontando para o nome antigo —
 * contava zero, filtrava a fila para vazio e travava o salvar dos cartões.
 * Vale para o cartão de status e para o de valor de um campo cuja lista é a do
 * item renomeado.
 */
function renomearNosCartoes_(antigo, novo, tipo, canalDoItem) {
  var velho = normalizarParaComparar_(antigo);
  var doItem = converterParaIdentificador_(canalDoItem);
  var listaDaColuna = {};
  lerRegistros_('CAMPOS').forEach(function (campo) {
    var catalogo = String(lerConfiguracaoDoCampo_(campo).catalogo || '').toUpperCase();
    if (!catalogo) return;
    listaDaColuna[converterParaIdentificador_(campo.CanalId) + '|'
      + normalizarParaComparar_(campo.Cabecalho)] = catalogo;
  });
  lerRegistros_('PAINEIS').forEach(function (linha) {
    if (normalizarParaComparar_(linha.TipoWidget) !== 'cartao') return;
    if (normalizarParaComparar_(linha.Filtro) !== velho) return;
    var canal = converterParaIdentificador_(linha.CanalId);
    if (doItem && canal !== doItem) return;
    var dimensao = dimensaoDoCartao_(linha.CampoDimensao);
    var dele = (dimensao === 'situacao' && tipo === 'STATUS')
      || (dimensao === 'valor'
        && listaDaColuna[canal + '|' + normalizarParaComparar_(linha.CampoMedida)] === tipo);
    if (dele) atualizarRegistro_('PAINEIS', linha.__id, { Filtro: novo });
  });
}

/** Algum campo do formulário usa esta lista? É o que faz um item dela carimbar. */
function listaUsadaPorCampo_(tipo) {
  var procurada = normalizarParaComparar_(tipo);
  return lerRegistros_('CAMPOS').some(function (campo) {
    if (String(campo.TipoCampo || '') !== 'seletor') return false;
    return normalizarParaComparar_(lerConfiguracaoDoCampo_(campo).catalogo) === procurada;
  });
}

/**
 * Os canais em que um item de lista pode carimbar: o canal dele, ou — item de
 * todos os canais — os canais cujo formulário usa a lista (no status, todos).
 */
function canaisDoCarimbo_(tipo, canalId) {
  var doItem = converterParaIdentificador_(canalId);
  var ehStatus = normalizarParaComparar_(tipo) === 'status';
  var usam = {};
  if (!ehStatus) {
    lerRegistros_('CAMPOS').forEach(function (campo) {
      if (String(campo.TipoCampo || '') !== 'seletor') return;
      if (normalizarParaComparar_(lerConfiguracaoDoCampo_(campo).catalogo)
        !== normalizarParaComparar_(tipo)) return;
      usam[converterParaIdentificador_(campo.CanalId)] = true;
    });
  }
  return canaisVisiveis_().filter(function (canal) {
    var id = converterParaIdentificador_(canal.id);
    if (doItem) return id === doItem;
    return ehStatus || usam[id];
  });
}

/**
 * As colunas de uma base que podem receber o carimbo: as de DATA (do
 * contrato ou de um campo de data) e as colunas suas, criadas direto na
 * planilha — o sistema não sabe o tipo delas, e uma "Data da 1ª tentativa"
 * criada à mão tem de aparecer. Ficam de fora as de texto, número e lista:
 * carimbar data em "Nome do cliente" não tem volta.
 */
function colunasQueRecebemCarimbo_(nomeDaAba) {
  var estrutura = estruturaDaAba_(nomeDaAba);
  var suas = colunasSuasDaAba_(nomeDaAba);
  return estrutura.cabecalhos.filter(function (cabecalho, posicao) {
    if (!cabecalho || String(cabecalho).charAt(0) === '_') return false;
    var tipo = estrutura.tipos[posicao];
    return tipo === 'data' || tipo === 'dataHora'
      || suas[normalizarParaComparar_(cabecalho)] === true;
  });
}

/**
 * O que o menu "Coluna que recebe data e hora" oferece, canal por canal.
 *
 * Pedido do PO: escolher a coluna num MENU, e não escrevendo o nome — "assim
 * evitamos troca de nomes no meio do caminho". Vai junto quais canais usam a
 * lista, para o item "de todos os canais" mostrar só o que faz sentido.
 */
function opcoesDoCarimboDoItem(tipo) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var ehStatus = normalizarParaComparar_(tipo) === 'status';
  var carimba = ehStatus || listaUsadaPorCampo_(tipo);
  var usam = carimba ? canaisDoCarimbo_(tipo, '').map(function (canal) {
    return converterParaIdentificador_(canal.id);
  }) : [];

  return {
    carimba: carimba,
    canais: canaisVisiveis_().map(function (canal) {
      var colunas = [];
      try {
        colunas = carimba ? colunasQueRecebemCarimbo_(canal.aba) : [];
      } catch (erro) {
        colunas = [];   // aba ausente: o diagnóstico é quem explica
      }
      return {
        id: converterParaIdentificador_(canal.id),
        nome: String(canal.nome),
        usaALista: usam.indexOf(converterParaIdentificador_(canal.id)) >= 0,
        colunas: colunas
      };
    })
  };
}

/**
 * Recusa uma coluna de carimbo que nenhum canal do item aceita.
 *
 * Só é chamada quando a coluna MUDA: um status antigo, que carimba numa coluna
 * de antes desta regra, continua salvando como sempre.
 */
function conferirColunaDoCarimbo_(tipo, canalId, coluna) {
  var canais = canaisDoCarimbo_(tipo, canalId);
  var aceitas = [];
  var serve = canais.some(function (canal) {
    var daBase = [];
    try { daBase = colunasQueRecebemCarimbo_(canal.aba); } catch (erro) { daBase = []; }
    daBase.forEach(function (uma) { if (aceitas.indexOf(uma) < 0) aceitas.push(uma); });
    return daBase.some(function (uma) {
      return normalizarParaComparar_(uma) === normalizarParaComparar_(coluna);
    });
  });
  if (serve) return;
  throw new Error('A coluna "' + coluna + '" não recebe carimbo '
    + (canais.length === 1 ? 'em ' + canais[0].nome : 'nos canais deste item')
    + '. Escolha uma coluna de data, ou uma coluna sua'
    + (aceitas.length ? ': ' + aceitas.join(', ') : '') + '.');
}

/**
 * Em quantos casos este item de lista está gravado.
 *
 * Lê só as COLUNAS dos campos que usam a lista do item (o Assunto, para um
 * assunto; o Status, para um status) — e não a linha inteira de todas as
 * bases, que com 200 mil casos estouraria o tempo do Apps Script. Lista que
 * nenhum campo usa (Origem, Cargo, Disponibilidade) continua sendo procurada
 * em todas as colunas, como antes: não há como saber onde ela foi gravada.
 */
function quantosCasosUsam_(item) {
  var procurado = normalizarParaComparar_(item.Nome);
  var lista = String(item.Tipo || '').trim().toUpperCase();
  var doCanal = converterParaIdentificador_(item.CanalId);
  var campos = lerRegistros_('CAMPOS');
  var quantos = 0;

  canaisVisiveis_().forEach(function (canal) {
    if (doCanal && converterParaIdentificador_(canal.id) !== doCanal) return;
    var estrutura;
    try {
      estrutura = estruturaDaAba_(canal.aba);
    } catch (erro) {
      return;
    }

    var colunas = [];
    campos.forEach(function (campo) {
      if (converterParaIdentificador_(campo.CanalId) !== converterParaIdentificador_(canal.id)) return;
      if (String(lerConfiguracaoDoCampo_(campo).catalogo || '').trim().toUpperCase() !== lista) return;
      colunasDoCampo_(campo, { cabecalho: String(campo.Cabecalho || '') }).forEach(function (cabecalho) {
        if (posicaoDaColuna_(estrutura, cabecalho) >= 0 && colunas.indexOf(cabecalho) < 0) {
          colunas.push(cabecalho);
        }
      });
    });
    if (!colunas.length) {
      colunas = estrutura.cabecalhos.filter(function (cabecalho) {
        return cabecalho && String(cabecalho).charAt(0) !== '_';
      });
    }

    var linhasQueTem = {};
    colunas.forEach(function (cabecalho) {
      lerColunaInteira_(canal.aba, cabecalho).forEach(function (valor, i) {
        if (!linhasQueTem[i] && normalizarParaComparar_(valor) === procurado) {
          linhasQueTem[i] = true;
          quantos++;
        }
      });
    });
  });
  return quantos;
}

/* ============================================================================
   AS LISTAS EM SI — criar, renomear e excluir
   ============================================================================
   Pedido do PO: "na aba Ajustes Gerais quero que seja possível incluir,
   excluir ou editar quaisquer" listas. Antes só os ITENS se mexiam pela tela:
   uma lista nova tinha de ser criada à mão na planilha, porque a tela só
   mostrava as listas que já tinham algum item.

   A LISTA vira um registro na própria aba CATALOGO, com o tipo LISTA: o NOME
   é a chave (ASSUNTO, CLASSIFICACAO), que é o que os campos e os itens
   guardam; o RÓTULO é o nome que a pessoa lê ("Classificação"). É o que deixa
   uma lista recém-criada, ainda sem item, aparecer na tela.

   A CHAVE NÃO MUDA depois de criada: os itens e os campos apontam para ela, e
   trocá-la seria trocar em três lugares. Renomear troca só o nome na tela.
   ============================================================================ */

const RECC_TIPO_LISTA = 'LISTA';

/**
 * As listas que o próprio sistema usa por dentro — status, cargo,
 * disponibilidade e segmento. Os itens delas se editam e se excluem; a lista
 * inteira, não: sem ela, o cadastro de usuários, o de corretoras ou os
 * cartões do Trabalho perderiam o chão.
 */
const RECC_LISTAS_DO_SISTEMA = ['STATUS', 'CARGO', 'DISPONIBILIDADE', 'SEGMENTO',
  RECC_LISTA_DO_STATUS_DA_REUNIAO];

/** Tipos da aba CATALOGO que não são listas de formulário. */
const RECC_TIPOS_FORA_DAS_LISTAS = ['NIVEL_ACESSO', RECC_TIPO_LISTA];

/** "CANAL_ORIGEM" vira "Canal origem": o nome de quem ainda não ganhou um. */
function nomeLegivelDaLista_(chave) {
  var texto = String(chave || '').toLowerCase().replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.substring(1);
}

/** "Classificação do caso" vira "CLASSIFICACAO_DO_CASO". */
function chaveDaLista_(nome) {
  return String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

/**
 * Todas as listas, com o nome na tela, quantos itens têm e em quais campos
 * aparecem — "usada em Assunto (Mesa Diamante)" é o que responde "onde fica".
 */
function listasDeAjustes_() {
  var catalogo = lerRegistros_('CATALOGO');
  var porChave = {};
  function lista(chave) {
    if (!porChave[chave]) {
      porChave[chave] = { chave: chave, nome: '', idDoRegistro: '', quantos: 0,
        usadaEm: [], doSistema: RECC_LISTAS_DO_SISTEMA.indexOf(chave) >= 0 };
    }
    return porChave[chave];
  }

  catalogo.forEach(function (item) {
    var tipo = String(item.Tipo || '').trim().toUpperCase();
    if (!tipo || tipo === 'NIVEL_ACESSO') return;
    if (tipo === RECC_TIPO_LISTA) {
      var registrada = lista(String(item.Nome || '').trim().toUpperCase());
      registrada.nome = String(item.Rotulo || '').trim();
      registrada.idDoRegistro = item.__id;
      return;
    }
    lista(tipo).quantos++;
  });

  var nomesDosCanais = {};
  lerRegistros_('CANAIS').forEach(function (canal) {
    nomesDosCanais[converterParaIdentificador_(canal.Id)] = String(canal.Nome || '');
  });
  lerRegistros_('CAMPOS').forEach(function (campo) {
    var chave = String(lerConfiguracaoDoCampo_(campo).catalogo || '').trim().toUpperCase();
    if (!chave || !porChave[chave]) return;
    var canal = nomesDosCanais[converterParaIdentificador_(campo.CanalId)];
    porChave[chave].usadaEm.push(String(campo.Rotulo || campo.Cabecalho)
      + (canal ? ' (' + canal + ')' : ''));
  });

  // O status da Agenda da Mesa não é campo de formulário de caso: diz onde aparece.
  if (porChave[RECC_LISTA_DO_STATUS_DA_REUNIAO]) {
    porChave[RECC_LISTA_DO_STATUS_DA_REUNIAO].usadaEm.push('Status da reunião (Agenda da Mesa Diamante)');
  }

  return Object.keys(porChave).map(function (chave) {
    var uma = porChave[chave];
    if (!uma.nome) uma.nome = chave === RECC_LISTA_DO_STATUS_DA_REUNIAO
      ? 'Status da reunião' : nomeLegivelDaLista_(chave);
    return uma;
  }).sort(function (uma, outra) { return uma.nome.localeCompare(outra.nome, 'pt-BR'); });
}

function acharLista_(chave) {
  var procurada = String(chave || '').trim().toUpperCase();
  var achada = listasDeAjustes_().filter(function (lista) {
    return lista.chave === procurada;
  })[0];
  if (!achada) throw new Error('A lista ' + procurada + ' não existe.');
  return achada;
}

/** Cria uma lista vazia. Devolve a chave, que é o que os campos guardam. */
function criarLista(nome) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var legivel = String(nome || '').trim();
  if (!legivel) throw new Error('Dê um nome à lista.');
  var chave = chaveDaLista_(legivel);
  if (!chave) throw new Error('O nome da lista precisa ter ao menos uma letra ou número.');
  if (RECC_TIPOS_FORA_DAS_LISTAS.indexOf(chave) >= 0) {
    throw new Error('"' + legivel + '" é um nome reservado do sistema. Escolha outro.');
  }
  var existente = listasDeAjustes_().filter(function (lista) {
    return lista.chave === chave;
  })[0];
  if (existente) {
    throw new Error('Já existe a lista "' + existente.nome + '". Escolha outro nome.');
  }

  var criado = inserirRegistro_('CATALOGO', novoItemDeCatalogo_(RECC_TIPO_LISTA, '',
    chave, 0, ''));
  atualizarRegistro_('CATALOGO', criado.__id, { Rotulo: legivel });
  registrarAuditoria_('lista.criar', 'CATALOGO', criado.__id, chave + ' — ' + legivel);
  return chave;
}

/** Troca o nome que aparece na tela. A chave fica: os campos apontam para ela. */
function renomearLista(chave, nome) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var legivel = String(nome || '').trim();
  if (!legivel) throw new Error('Dê um nome à lista.');
  var lista = acharLista_(chave);
  if (lista.idDoRegistro) {
    atualizarRegistro_('CATALOGO', lista.idDoRegistro, { Rotulo: legivel });
  } else {
    // Lista que veio da instalação, sem registro: ganha um agora.
    var criado = inserirRegistro_('CATALOGO', novoItemDeCatalogo_(RECC_TIPO_LISTA, '',
      lista.chave, 0, ''));
    atualizarRegistro_('CATALOGO', criado.__id, { Rotulo: legivel });
  }
  registrarAuditoria_('lista.renomear', 'CATALOGO', lista.idDoRegistro, lista.chave
    + ' — ' + lista.nome + ' → ' + legivel);
  return true;
}

/**
 * Exclui a lista inteira, com todos os itens.
 *
 * Recusa a lista do sistema e a lista que algum campo usa — o campo ficaria
 * um seletor sem opção nenhuma. Os casos gravados não mudam: guardam o texto.
 */
function excluirLista(chave) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var lista = acharLista_(chave);
  if (lista.doSistema) {
    throw new Error('A lista "' + lista.nome + '" é usada por dentro do sistema e não '
      + 'pode ser excluída. Os itens dela se editam e se excluem um a um.');
  }
  if (lista.usadaEm.length) {
    throw new Error('A lista "' + lista.nome + '" é usada pelo campo ' + lista.usadaEm.join(', ')
      + '. Troque a lista desse campo em Cadastrar Caso, e exclua depois.');
  }
  var apagados = 0;
  lerRegistros_('CATALOGO').forEach(function (item) {
    var tipo = String(item.Tipo || '').trim().toUpperCase();
    var ehOItem = tipo === lista.chave;
    var ehORegistro = tipo === RECC_TIPO_LISTA
      && String(item.Nome || '').trim().toUpperCase() === lista.chave;
    if (!ehOItem && !ehORegistro) return;
    apagarRegistroDeVez_('CATALOGO', item.__id);
    if (ehOItem) apagados++;
  });
  registrarAuditoria_('lista.excluir', 'CATALOGO', '', lista.chave + ' — ' + lista.nome
    + ', com ' + apagados + ' item(ns)');
  return { nome: lista.nome, itens: apagados };
}

/** Em quantos casos o item está gravado — para o aviso antes de excluir. */
function usoDoItemDoCatalogo(id) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var item = buscarRegistros_('CATALOGO', 'Id', converterParaIdentificador_(id), 1)[0];
  if (!item) throw new Error('Item ' + id + ' não encontrado.');
  return { nome: String(item.Rotulo || item.Nome), casos: quantosCasosUsam_(item) };
}

/**
 * Exclui um item da lista, de vez — decisão do PO: "exclui, e os casos
 * mantêm o texto". O item some da lista e do formulário; o que já está
 * gravado nos casos fica como está. A tela avisa antes, dizendo em quantos.
 */
function excluirItemDoCatalogo(id) {
  // No cronômetro (Etapa 85): passando de 8 s, a aba ERROS diz onde foi o tempo.
  return cronometrado_('excluirItemDoCatalogo', excluirItemDoCatalogoSemRelogio_, arguments);
}

function excluirItemDoCatalogoSemRelogio_(id) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var alvo = converterParaIdentificador_(id);
  var item = buscarRegistros_('CATALOGO', 'Id', alvo, 1)[0];
  if (!item) throw new Error('Item ' + id + ' não encontrado.');
  var tipo = String(item.Tipo || '').trim().toUpperCase();
  if (RECC_TIPOS_FORA_DAS_LISTAS.indexOf(tipo) >= 0) {
    throw new Error('Este registro não é um item de lista.');
  }
  // Excluir também mexe só na lista (Etapa 85, decisão do PO): não conta os
  // casos — era a mesma leitura coluna por coluna do renomear.
  apagarRegistroDeVez_('CATALOGO', alvo);
  registrarAuditoria_('catalogo.excluir', 'CATALOGO', alvo, tipo + ' — ' + item.Nome
    + ' (os casos que já o têm mantêm o texto)');
  return { nome: String(item.Rotulo || item.Nome) };
}

// ============================================================================
// NÍVEIS DE ACESSO
// ============================================================================

function listarNiveisDeAcesso() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var quantosUsam = {};
  lerRegistros_('USUARIOS').forEach(function (usuario) {
    var nivel = converterParaIdentificador_(usuario.NivelAcessoId);
    quantosUsam[nivel] = (quantosUsam[nivel] || 0) + 1;
  });

  return lerRegistros_('CATALOGO')
    .filter(function (item) {
      return normalizarParaComparar_(item.Tipo) === 'nivelacesso';
    })
    .sort(function (um, outro) {
      return (Number(um.Ordem) || 0) - (Number(outro.Ordem) || 0);
    })
    .map(function (item) {
      var permissoes = lerPermissoesDoNivel_(item);
      return {
        id: item.__id,
        nome: String(item.Nome),
        ativo: normalizarParaComparar_(item.Ativo) === 'sim',
        escopo: permissoes.escopo,
        canais: permissoes.canais,
        telas: permissoes.telas,
        acoes: permissoes.acoes,
        escopoNaProdutividade: permissoes.escopoNaProdutividade,
        campos: permissoes.campos,
        defeito: permissoes.defeito,
        pessoas: quantosUsam[item.__id] || 0
      };
    });
}

/**
 * CRIA ou altera um nível de acesso.
 *
 * Sem `id`, nasce um nível novo; com `id`, muda o que esse nível pode. Criar
 * pela tela foi pedido pelo PO — "não consigo cadastrar novos níveis de acesso
 * e preciso ter essa funcionalidade" —, e faz sentido: a operação está se
 * formando, e os quatro níveis que vêm na instalação são um ponto de partida,
 * não a estrutura final dela.
 *
 * A MESMA FUNÇÃO faz as duas coisas de propósito. Toda a conferência que vale
 * para editar vale igual para criar: ação que não existe, escopo inventado,
 * alcance desconhecido, canal que foi apagado. Duas funções separadas
 * dividiriam essas travas em dois lugares, e um dia uma delas ficaria para
 * trás — é assim que nasce o caminho que valida menos.
 *
 * Duas travas existem para ninguém se trancar do lado de fora: o último nível
 * que abre Configurações não pode perder essa tela, e o último que mexe em
 * estrutura não pode perder essa ação. Criar um nível não mexe nelas — nível
 * novo não tem gente —, mas passa pela mesma porta.
 *
 * Devolve o Id do nível, criado ou alterado.
 */
function salvarNivelDeAcesso(dados) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);
  var id = converterParaIdentificador_(dados.id);
  var atual = id ? buscarRegistros_('CATALOGO', 'Id', id, 1)[0] : null;
  if (id && !atual) throw new Error('Nível ' + id + ' não encontrado.');

  var nome = String(dados.nome || (atual ? atual.Nome : '')).trim();
  if (!nome) {
    throw new Error('Dê um nome ao nível de acesso — é por ele que a pessoa '
      + 'escolhe o nível ao cadastrar alguém, e é ele que define a EQUIPE.');
  }

  /*
   * NOME REPETIDO É RECUSADO, e isto virou importante nesta rodada.
   *
   * O nível passou a ser a EQUIPE: quem tem o mesmo nível vê os números do
   * mesmo grupo. Dois níveis chamados "Operação" seriam duas equipes com o
   * mesmo nome na tela, e ninguém saberia em qual cadastrou quem.
   */
  lerRegistros_('CATALOGO').forEach(function (item) {
    if (normalizarParaComparar_(item.Tipo) !== 'nivelacesso') return;
    if (converterParaIdentificador_(item.Id) === id) return;
    if (normalizarParaComparar_(item.Nome) !== normalizarParaComparar_(nome)) return;
    throw new Error('Já existe um nível chamado "' + item.Nome + '". '
      + 'Como o nível também define a equipe, dois com o mesmo nome seriam '
      + 'duas equipes indistinguíveis na tela.');
  });

  var telas = Array.isArray(dados.telas) ? dados.telas : [];
  var acoes = Array.isArray(dados.acoes) ? dados.acoes : [];

  acoes.forEach(function (acao) {
    var conhecida = false;
    Object.keys(RECC_ACOES).forEach(function (chave) {
      if (RECC_ACOES[chave] === acao) conhecida = true;
    });
    if (!conhecida) throw new Error('Ação desconhecida: "' + acao + '".');
  });

  /*
   * O ALCANCE NA PRODUTIVIDADE RECC decide, sozinho, se a tela abre.
   *
   * A lista de telas é a fonte de verdade — é ela que `podeVerTela_` consulta
   * em todo lugar —, então o seletor ESCREVE nela em vez de virar um segundo
   * lugar para conferir. Escolher "Bloqueado" tira a tela; escolher qualquer
   * outra coisa põe. Assim não existe o estado em que o seletor diz uma coisa
   * e o menu faz outra.
   */
  var naProdutividade = String(dados.escopoNaProdutividade || 'EQUIPE').toUpperCase();
  if (!RECC_ESCOPOS_DA_PRODUTIVIDADE[naProdutividade]) {
    throw new Error('Alcance desconhecido na Produtividade RECC: "' +
      naProdutividade + '". Os alcances são ' +
      Object.keys(RECC_ESCOPOS_DA_PRODUTIVIDADE).join(', ') + '.');
  }

  telas = telas.filter(function (tela) { return tela !== 'produtividade'; });
  if (naProdutividade !== 'BLOQUEADO') telas.push('produtividade');
  if (!RECC_ESCOPOS[dados.escopo]) {
    throw new Error('Escopo desconhecido: "' + dados.escopo + '". Os escopos ' +
      'são ' + Object.keys(RECC_ESCOPOS).join(', ') + '.');
  }

  // Os canais que este nível enxerga. Lista vazia é TODOS, de propósito —
  // ver lerPermissoesDoNivel_. Cada Id é conferido contra os canais que
  // existem: guardar o Id de um canal apagado deixaria o nível enxergando
  // nada, sem nenhuma mensagem dizendo por quê.
  var canaisQueExistem = {};
  canaisVisiveis_().forEach(function (canal) {
    canaisQueExistem[converterParaIdentificador_(canal.id)] = canal.nome;
  });
  var canais = (Array.isArray(dados.canais) ? dados.canais : [])
    .map(function (umId) { return converterParaIdentificador_(umId); })
    .filter(function (umId) { return umId !== ''; });
  canais.forEach(function (umId) {
    if (!canaisQueExistem[umId]) {
      throw new Error('O canal ' + umId + ' não existe mais. Escolha outro, '
        + 'ou deixe nenhum marcado — nenhum marcado quer dizer todos.');
    }
  });

  exigirQueAlguemContinueEntrando_(id, telas, acoes);

  var configuracao = JSON.stringify({
    escopo: dados.escopo,
    canais: canais,
    telas: telas,
    acoes: acoes,
    escopoNaProdutividade: naProdutividade,
    campos: dados.campos && typeof dados.campos === 'object' ? dados.campos : {},
    componentes: {}
  });

  if (!atual) {
    // A ORDEM nasce no fim da lista. Sem isto o nível novo apareceria
    // misturado com os antigos, porque `Ordem` vazia lê como zero e zero
    // vem antes de tudo.
    var ultima = 0;
    lerRegistros_('CATALOGO').forEach(function (item) {
      if (normalizarParaComparar_(item.Tipo) !== 'nivelacesso') return;
      ultima = Math.max(ultima, Number(item.Ordem) || 0);
    });

    var criado = inserirRegistro_('CATALOGO', {
      Tipo: 'NIVEL_ACESSO',
      CanalId: '',
      Codigo: '',
      Nome: nome,
      Rotulo: nome,
      PaiId: '',
      Cor: '',
      Ordem: ultima + 1,
      Ativo: dados.ativo === false ? 'NAO' : 'SIM',
      Configuracao: configuracao
    });
    registrarAuditoria_('nivel.criar', 'CATALOGO', criado.__id, nome);
    return criado.__id;
  }

  atualizarRegistro_('CATALOGO', id, {
    Nome: nome,
    Rotulo: nome,
    Ativo: dados.ativo === false ? 'NAO' : 'SIM',
    Configuracao: configuracao
  });

  registrarAuditoria_('nivel.editar', 'CATALOGO', id, String(atual.Nome));
  return id;
}

/**
 * Impede a mudança que deixaria a instalação sem quem a administre.
 *
 * Não é zelo excessivo: tirar "configurações" do único nível que a tem
 * tranca todo mundo do lado de fora, e a única saída seria editar a planilha
 * na mão — coisa que nem todo mundo sabe fazer sob pressão.
 */
function exigirQueAlguemContinueEntrando_(idAlterado, telas, acoes) {
  var sobraramTelas = 0;
  var sobraramEstruturas = 0;

  listarNiveisDeAcesso().forEach(function (nivel) {
    var suasTelas = nivel.telas;
    var suasAcoes = nivel.acoes;
    var continuaAtivo = nivel.ativo;

    if (nivel.id === idAlterado) {
      suasTelas = telas;
      suasAcoes = acoes;
      continuaAtivo = true;
    }
    if (!continuaAtivo || !nivel.pessoas) return;

    if (suasTelas.indexOf('configuracoes') >= 0) sobraramTelas++;
    if (suasAcoes.indexOf(RECC_ACOES.ESTRUTURA) >= 0) sobraramEstruturas++;
  });

  if (!sobraramTelas) {
    throw new Error('Esta mudança deixaria NINGUÉM com acesso a Configurações. ' +
      'Dê essa tela a outro nível que tenha gente antes de tirá-la deste.');
  }
  if (!sobraramEstruturas) {
    throw new Error('Esta mudança deixaria ninguém podendo mexer na estrutura. ' +
      'Sem isso não é possível criar campo nem canal.');
  }
}

/**
 * O que a tela precisa saber para montar um nível de acesso: quais telas
 * existem, quais ações e quais escopos.
 *
 * A lista de telas NÃO é escrita aqui — vem de RECC_TELAS_DO_SISTEMA, a mesma
 * que o menu percorre. Se um dia nascer uma tela nova, ela aparece nos dois
 * lugares no mesmo instante.
 */
function opcoesDeNivelDeAcesso() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var oQueCadaAcaoFaz = {
    criar: 'Cadastrar casos novos',
    editar: 'Alterar casos já cadastrados',
    ocultar: 'Tirar um caso da tela (a linha permanece na planilha)',
    exportar: 'Baixar o que está vendo',
    importar: 'Trazer uma base inteira de outra planilha, de uma vez',
    configurar: 'Abrir Configurações e mexer em conteúdo e regra',
    estrutura: 'Criar coluna e canal — pede senha de administrador'
  };

  var oQueCadaEscopoAlcanca = {
    PROPRIOS: 'Só os casos em que a pessoa é a responsável',
    EQUIPE: 'Os casos de quem atende o mesmo canal que ela',
    CANAL: 'Todos os casos dos canais que ela enxerga',
    TODOS: 'Todos os casos, de todos os canais'
  };

  return {
    // A Produtividade RECC sai da lista de telas: ela tem um seletor próprio,
    // logo abaixo, que já liga e desliga. Duas caixas para a mesma tela é como
    // alguém desliga a metade e jura que desligou.
    telas: RECC_TELAS_DO_SISTEMA
      .filter(function (item) { return item.tela !== 'produtividade'; })
      .map(function (item) {
        return { chave: item.tela, titulo: item.titulo };
      }),
    produtividade: {
      // O nome de HOJE, que o administrador pode ter trocado. Escrever
      // "Produtividade RECC" fixo aqui faria a tela de níveis falar de uma
      // tela que o menu chama de outra coisa — é o achado 37.
      titulo: (titulosDasTelas().filter(function (uma) {
        return uma.tela === 'produtividade';
      })[0] || {}).titulo || 'Produtividade RECC',
      opcoes: Object.keys(RECC_ESCOPOS_DA_PRODUTIVIDADE).map(function (chave) {
        return { chave: chave, descricao: RECC_ESCOPOS_DA_PRODUTIVIDADE[chave] };
      })
    },
    acoes: Object.keys(RECC_ACOES).map(function (chave) {
      var acao = RECC_ACOES[chave];
      return { chave: acao, descricao: oQueCadaAcaoFaz[acao] || '' };
    }),
    escopos: Object.keys(RECC_ESCOPOS).map(function (chave) {
      return { chave: chave, descricao: oQueCadaEscopoAlcanca[chave] || '' };
    }),
    // Quais canais existem, para o nível escolher os dele. Nenhum marcado
    // quer dizer TODOS — é o caso de quem administra.
    canais: canaisVisiveis_().map(function (canal) {
      return { id: canal.id, nome: canal.nome, descricao: canal.descricao || '' };
    })
  };
}

// ============================================================================
// CANAIS DE TRABALHO
// ============================================================================

/**
 * Os canais, inclusive as desligadas — aqui se administra.
 *
 * Vem com as colunas da base junto porque quase toda escolha desta seção é
 * "qual coluna guarda isto": escrever o nome da coluna à mão é como navegar
 * sem Log Pose — funciona até o dia em que você erra uma letra e o painel
 * fica em branco sem dizer por quê.
 */
function listarCanaisConfiguraveis() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  return lerRegistros_('CANAIS')
    .sort(function (uma, outra) {
      return (Number(uma.Ordem) || 0) - (Number(outra.Ordem) || 0);
    })
    .map(function (canal) {
      var colunas = [];
      var situacoes = [];
      try {
        colunas = estruturaDaAba_(String(canal.Aba)).cabecalhos
          .filter(function (cabecalho) {
            return cabecalho && cabecalho.charAt(0) !== '_';
          });
        situacoes = listarCatalogo('STATUS', canal.__id).map(function (item) {
          return item.nome;
        });
      } catch (erro) {
        // Aba que não existe não derruba a tela: o canal aparece marcado, e o
        // administrador vê qual é o problema em vez de uma página branca.
        colunas = [];
      }

      return {
        id: canal.__id,
        nome: String(canal.Nome),
        descricao: String(canal.Descricao || ''),
        aba: String(canal.Aba),
        abaExiste: colunas.length > 0,
        colunaDaData: String(canal.ColunaDaData || ''),
        colunaDaHora: String(canal.ColunaDaHora || ''),
        colunaDoStatus: String(canal.ColunaDoStatus || ''),
        colunasDaFila: String(canal.ColunasDaFila || ''),
        colunasDaBusca: String(canal.ColunasDaBusca || ''),
        colunaDaFinalizacao: String(canal.ColunaDaFinalizacao || ''),
        colunaDaAreaResponsavel: String(canal.ColunaDaAreaResponsavel || ''),
        colunaDoValor: String(canal.ColunaDoValor || ''),
        situacoesDestacadas: String(canal.SituacoesDestacadas || ''),
        // As sub-abas e os filtros do Trabalho (Etapa 84), e os campos de
        // lista do canal — os que podem virar filtro.
        subAbasDoTrabalho: String(canal.SubAbasDoTrabalho || ''),
        filtrosDoTrabalho: String(canal.FiltrosDoTrabalho || ''),
        camposDeLista: camposAtivosDoCanal_(canal.Id).filter(function (campo) {
          return normalizarParaComparar_(campo.TipoCampo) === 'seletor';
        }).map(function (campo) {
          return { chave: String(campo.ChaveTecnica), rotulo: String(campo.Rotulo || campo.Cabecalho) };
        }),
        // Vazio vale SIM, igual ao resto do sistema: a tela mostra marcado.
        confereSusepBloqueada:
          normalizarParaComparar_(canal.ConfereSusepBloqueada) !== 'nao',
        slaHorasUteis: Number(canal.SlaHorasUteis) || 0,
        inicioDoExpediente: horaDoExpediente_(canal.InicioDoExpediente),
        fimDoExpediente: horaDoExpediente_(canal.FimDoExpediente),
        colunaDaPrimeiraResposta: String(canal.ColunaDaPrimeiraResposta || ''),
        colunaDaHoraDaPrimeiraResposta: String(canal.ColunaDaHoraDaPrimeiraResposta || ''),
        icone: String(canal.Icone || ''),
        ordem: Number(canal.Ordem) || 0,
        ativo: normalizarParaComparar_(canal.Ativo) === 'sim',
        colunasDaBase: colunas,
        situacoes: situacoes,
        // O aviso de retenção no Chat (Etapa 95). Só o canal que tem o status
        // Retido mostra a parte do Chat; o endereço não vem, só se existe.
        avisoNoChat: avisoNoChatParaATela_(canal),
        // Em que mês o caso conta, só na RET (Etapa 98): as datas extras e os prazos.
        competencia: competenciaParaATela_(canal)
      };
    });
}

/*
 * A COMPETÊNCIA DA RET EM CONFIGURAÇÕES (Etapa 98). A regra mora em
 * Indicadores.gs ("A COMPETÊNCIA DA RET"). Aqui: o que a tela mostra — os
 * feriados nacionais do ano, que o Prisma calcula, o 3º dia útil deste mês e
 * do próximo — e as DATAS EXTRAS (feriado da cidade, ponte), as únicas que o
 * PO digita. Elas moram numa chave da CONFIG (decisão do PO: "a+b").
 */
function competenciaParaATela_(linha) {
  try {
    if (!ehCanalComCompetencia_({ aba: String(linha.Aba) })) return null;
    var competencia = { terceiros: {}, feriados: {}, extras: null };
    var hoje = formatarData_(new Date(), 'yyyy-MM-dd');
    var ano = Number(hoje.slice(0, 4));
    var mes = Number(hoje.slice(5, 7));
    var mesAnterior = mes === 1 ? (ano - 1) + '-12' : ano + '-' + ('0' + (mes - 1)).slice(-2);
    var nacionais = feriadosNacionais_(ano);
    return {
      ano: ano,
      nacionais: Object.keys(nacionais).sort().map(function (dia) {
        return { data: diaParaLer_(dia), nome: nacionais[dia] };
      }),
      feriadosExtras: Object.keys(feriadosExtras_()).sort().map(diaParaLer_).join('\n'),
      desteMes: diaParaLer_(terceiroDiaUtilDoMesSeguinte_(mesAnterior, competencia)),
      doProximo: diaParaLer_(terceiroDiaUtilDoMesSeguinte_(hoje.slice(0, 7), competencia))
    };
  } catch (semCompetencia) {
    return null;
  }
}

/** 'aaaa-mm-dd' → 'dd/mm/aaaa'. */
function diaParaLer_(dia) {
  return dia.slice(8, 10) + '/' + dia.slice(5, 7) + '/' + dia.slice(0, 4);
}

/**
 * Configurações: grava as datas extras que não são dia útil, uma por linha, no
 * formato dd/mm/aaaa. Data que não existe (31/02) é recusada, e não ajeitada.
 */
function salvarFeriadosExtras(texto) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var datas = [];
  String(texto || '').split(/[\s;,]+/).forEach(function (pedaco) {
    var limpo = String(pedaco).trim();
    if (!limpo) return;
    var partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(limpo);
    var dia = partes ? textoDoDia_(Number(partes[3]), Number(partes[2]), Number(partes[1])) : '';
    var escrita = partes ? ('0' + partes[1]).slice(-2) + '/' + ('0' + partes[2]).slice(-2) + '/' + partes[3] : '';
    if (!partes || diaParaLer_(dia) !== escrita) {
      throw new Error('A data "' + limpo + '" não vale. Use dd/mm/aaaa, uma por linha (ex.: 25/01/2027).');
    }
    if (datas.indexOf(dia) < 0) datas.push(dia);
  });
  datas.sort();
  gravarConfiguracao_(RECC_CHAVE_DOS_FERIADOS_EXTRAS, datas.map(diaParaLer_).join('; '));
  registrarAuditoria_('retencao.feriados', 'CONFIG', '', datas.length + ' datas extras');
  return competenciaParaATela_({ Aba: 'BASE_RET' });
}

/**
 * Altera um canal que já existe.
 *
 * Muda o que o canal MOSTRA — nome, ícone, quais colunas viram fila, quais
 * situações viram cartão. Não muda onde ela mora: a aba é escolhida quando a
 * canal nasce, e trocá-la apontaria todos os casos já gravados para o lugar
 * errado. Criar canal novo é estrutura, e ainda não passa por aqui.
 */
function salvarCanal(dados) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);

  var id = converterParaIdentificador_(dados.id);
  var atual = buscarRegistros_('CANAIS', 'Id', id, 1)[0];
  if (!atual) throw new Error('Canal ' + id + ' não encontrado.');

  if (dados.aba && String(dados.aba) !== String(atual.Aba)) {
    throw new Error('A aba de um canal não muda por aqui: os casos já ' +
      'gravados moram nela. Crie outro canal apontando para a aba nova.');
  }

  var nome = String(dados.nome || '').trim();
  if (!nome) throw new Error('Dê um nome ao canal.');

  var estrutura = estruturaDaAba_(String(atual.Aba));
  ['colunaDaData', 'colunaDaHora', 'colunaDoStatus', 'colunaDaFinalizacao',
    'colunaDaAreaResponsavel', 'colunaDoValor',
    'colunaDaPrimeiraResposta', 'colunaDaHoraDaPrimeiraResposta'].forEach(function (chave) {
    conferirQueAColunaExiste_(estrutura, dados[chave], atual.Aba);
  });
  // As colunas da fila podem vir agrupadas — "Título: col, col; Título: col".
  // Conferimos coluna por coluna, ignorando os títulos: título é texto livre,
  // e é a coluna que precisa existir.
  String(dados.colunasDaBusca || '').split(',').forEach(function (pedaco) {
    conferirQueAColunaExiste_(estrutura, pedaco, atual.Aba);
  });
  String(dados.colunasDaFila || '').split(';').forEach(function (grupo) {
    var lista = grupo.indexOf(':') > 0
      ? grupo.substring(grupo.indexOf(':') + 1) : grupo;
    // "A + B" junta duas colunas numa linha só: as DUAS precisam existir.
    lista.split(',').forEach(function (pedaco) {
      pedaco.split('+').forEach(function (parte) {
        conferirQueAColunaExiste_(estrutura, parte, atual.Aba);
      });
    });
  });

  // Desligar o último canal ativo deixaria o Trabalho sem nada para mostrar,
  // e o cadastro sem formulário — o sistema inteiro pareceria quebrado.
  if (dados.ativo === false) {
    var outrasAtivas = lerRegistros_('CANAIS').filter(function (canal) {
      return converterParaIdentificador_(canal.Id) !== id
        && normalizarParaComparar_(canal.Ativo) === 'sim';
    });
    if (!outrasAtivas.length) {
      throw new Error('Este é o último canal ativo. Desligá-lo deixaria o ' +
        'Trabalho e o cadastro sem nenhuma base para trabalhar.');
    }
  }

  var sla = slaDoFormulario_(dados, atual);
  var doTrabalho = trabalhoDoFormulario_(dados, atual, estrutura);
  var doChat = avisoNoChatDoFormulario_(dados);

  atualizarRegistro_('CANAIS', id, Object.assign(sla, doTrabalho, doChat, {
    Nome: nome,
    Descricao: String(dados.descricao === undefined ? atual.Descricao : dados.descricao),
    ColunaDaData: String(dados.colunaDaData || ''),
    ColunaDaHora: String(dados.colunaDaHora || ''),
    ColunaDoStatus: String(dados.colunaDoStatus || ''),
    ColunasDaFila: String(dados.colunasDaFila || ''),
    ColunasDaBusca: String(dados.colunasDaBusca || ''),
    ColunaDaFinalizacao: String(dados.colunaDaFinalizacao || ''),
    ColunaDaAreaResponsavel: String(dados.colunaDaAreaResponsavel || ''),
    ColunaDoValor: String(dados.colunaDoValor || ''),
    SituacoesDestacadas: String(dados.situacoesDestacadas || ''),
    // A tela que não mandar o campo não mexe nele — nem para desligar, nem
    // para LIGAR. A tela de Configurações não tem esse campo: antes, salvar a
    // Mesa Diamante por ela gravava SIM e religava, sem aviso, a conferência
    // de SUSEP bloqueada que a Mesa não faz.
    ConfereSusepBloqueada: dados.confereSusepBloqueada === undefined
      ? String(atual.ConfereSusepBloqueada === undefined ? '' : atual.ConfereSusepBloqueada)
      : (dados.confereSusepBloqueada === false ? 'NAO' : 'SIM'),
    Icone: String(dados.icone || atual.Icone || ''),
    Ordem: Number(dados.ordem) || Number(atual.Ordem) || 0,
    Ativo: dados.ativo === false ? 'NAO' : 'SIM'
  }));

  esquecerEstruturaLida_();
  registrarAuditoria_('canal.editar', 'CANAIS', id, nome);
  return true;
}

/** O aviso de retenção no Chat do canal, para a tela de Configurações (Etapa 95). */
function avisoNoChatParaATela_(linha) {
  try {
    if (posicaoDaColuna_(estruturaDaAba_('CANAIS'), 'MetaDeRetencoesPorDia') < 0) return null;
    var canal = { id: linha.Id, aba: String(linha.Aba) };
    if (!statusQueAvisaNoChat_(canal)) return null;
    var metaDoMes = converterParaNumero_(linha.MetaDeRetencaoDoMes);
    var metaDoDia = converterParaNumero_(linha.MetaDeRetencoesPorDia);
    return {
      ligado: normalizarParaComparar_(linha.AvisoDeRetencaoNoChat) === 'sim',
      metaDoMes: metaDoMes === '' ? '' : metaDoMes,
      metaDoDia: metaDoDia === '' ? '' : metaDoDia,
      temWebhook: webhookDoCanal_(linha.Id) !== '',
      // Etapa 96: para saber QUAL é a conversa — o começo do endereço (o código
      // do espaço) e o nome que o PO deu; a chave e o token nunca vêm.
      enderecoParcial: enderecoParcialDoChat_(webhookDoCanal_(linha.Id)),
      nomeDaConversa: nomeDaConversaDoChat_(linha.Id)
    };
  } catch (semAviso) {
    return null;
  }
}

/**
 * O aviso no Chat vindo de Configurações: `avisoNoChat` = { ligado, metaDoMes,
 * metaDoDia }. A tela que não mandar não mexe em nada. O endereço do Chat NÃO
 * passa por aqui (ver salvarWebhookDoChat, que pede a senha).
 */
function avisoNoChatDoFormulario_(dados) {
  var pedido = dados.avisoNoChat;
  if (!pedido || typeof pedido !== 'object') return {};
  if (posicaoDaColuna_(estruturaDaAba_('CANAIS'), 'MetaDeRetencoesPorDia') < 0) return {};
  function numero(valor, nome, inteiro) {
    if (valor === '' || valor === null || valor === undefined) return '';
    var n = converterParaNumero_(valor);
    if (n === '' || n < 0 || (inteiro && Math.round(n) !== n)) {
      throw new Error('A ' + nome + ' precisa ser um número' + (inteiro ? ' inteiro' : '') + ', zero ou maior.');
    }
    return n;
  }
  return {
    AvisoDeRetencaoNoChat: pedido.ligado === true ? 'SIM' : 'NAO',
    MetaDeRetencaoDoMes: numero(pedido.metaDoMes, 'meta do mês', false),
    MetaDeRetencoesPorDia: numero(pedido.metaDoDia, 'meta do dia', true)
  };
}

/**
 * As sub-abas e os filtros do Trabalho vindos de Configurações (Etapa 84),
 * conferidos — ou nada, numa planilha que ainda não rodou a atualização. Campo
 * que a tela não mandou fica como está.
 *
 * `subAbasDoTrabalho`: null ou '' desliga; um objeto { abas, status, ordem }
 * liga. Cada status precisa existir no canal; a coluna da condição, na base.
 * `filtrosDoTrabalho`: as chaves dos campos, em ordem, até 7 (Etapa 93); vazio =
 * os de sempre (até 6).
 */
function trabalhoDoFormulario_(dados, atual, estrutura) {
  var colunasDeCanais = estruturaDaAba_('CANAIS');
  if (posicaoDaColuna_(colunasDeCanais, 'SubAbasDoTrabalho') < 0) return {};
  var saida = {};

  if (dados.subAbasDoTrabalho !== undefined) {
    var pedido = dados.subAbasDoTrabalho;
    if (typeof pedido === 'string') {
      try { pedido = pedido.trim() ? JSON.parse(pedido) : null; } catch (erro) {
        throw new Error('As sub-abas do Trabalho não vieram num formato que eu entenda.');
      }
    }
    if (!pedido) {
      saida.SubAbasDoTrabalho = '';
    } else {
      var existentes = {};
      listarCatalogo('STATUS', atual.Id).forEach(function (item) {
        existentes[normalizarParaComparar_(item.nome)] = item.nome;
      });
      var vistos = {};
      var status = (pedido.status || []).map(function (regra) {
        var nome = String(regra.status || '').trim();
        if (!nome) return null;
        var chave = normalizarParaComparar_(nome);
        if (!existentes[chave]) {
          throw new Error('O status "' + nome + '" não existe neste canal. Crie em Ajustes Gerais.');
        }
        var coluna = String(regra.coluna || '').trim();
        var saiCom = (Array.isArray(regra.saiCom) ? regra.saiCom : String(regra.saiCom || '').split(','))
          .map(function (valor) { return String(valor).trim(); })
          .filter(function (valor) { return valor; });
        if (vistos[chave] && !coluna) {
          throw new Error('O status "' + nome + '" está duas vezes na aba 1.');
        }
        vistos[chave] = true;
        var feita = { status: existentes[chave] };
        var rotulo = String(regra.rotulo || '').trim();
        if (rotulo && normalizarParaComparar_(rotulo) !== chave) feita.rotulo = rotulo;
        if (coluna) {
          conferirQueAColunaExiste_(estrutura, coluna, atual.Aba);
          if (!saiCom.length) {
            throw new Error('O status "' + nome + '" tem a coluna "' + coluna + '", mas nenhum '
              + 'valor que tira o caso da aba 1. Escreva os valores, ou tire a coluna.');
          }
          feita.coluna = coluna;
          feita.saiCom = saiCom;
        }
        return feita;
      }).filter(function (regra) { return regra; });
      if (!status.length) {
        throw new Error('Escolha ao menos um status para a aba 1, ou desligue as sub-abas.');
      }
      var abas = (pedido.abas || []).map(function (nome) { return String(nome || '').trim(); });
      var ordem = (pedido.ordem || []).map(function (um) {
        return RECC_ORDENS_DA_SUB_ABA.indexOf(um) >= 0 ? um : 'antigos';
      });
      saida.SubAbasDoTrabalho = JSON.stringify({
        abas: [abas[0] || 'Casos em aberto', abas[1] || 'Casos concluídos'],
        status: status,
        ordem: [ordem[0] || 'antigos', ordem[1] || 'recentes']
      });
    }
  }

  if (dados.filtrosDoTrabalho !== undefined) {
    var lista = (Array.isArray(dados.filtrosDoTrabalho) ? dados.filtrosDoTrabalho
      : String(dados.filtrosDoTrabalho || '').split(','))
      .map(function (chave) { return String(chave || '').trim(); })
      .filter(function (chave) { return chave; });
    var deLista = {};
    camposAtivosDoCanal_(atual.Id).forEach(function (campo) {
      if (normalizarParaComparar_(campo.TipoCampo) === 'seletor') {
        deLista[normalizarParaComparar_(campo.ChaveTecnica)] = String(campo.ChaveTecnica);
      }
    });
    var unicas = [];
    lista.forEach(function (chave) {
      var achada = deLista[normalizarParaComparar_(chave)];
      if (!achada) throw new Error('O filtro "' + chave + '" não é um campo de lista ligado neste canal.');
      if (unicas.indexOf(achada) < 0) unicas.push(achada);
    });
    if (unicas.length > RECC_FILTROS_ESCOLHIDOS_NO_TRABALHO) {
      throw new Error('O Trabalho mostra até ' + RECC_FILTROS_ESCOLHIDOS_NO_TRABALHO + ' filtros.');
    }
    saida.FiltrosDoTrabalho = unicas.join(', ');
  }
  return saida;
}

/**
 * Os campos do SLA vindos de Configurações, conferidos — ou nada, numa
 * planilha que ainda não rodou a atualização e não tem as colunas.
 *
 * Campo que a tela não mandou fica como está: quem salva o canal por outro
 * caminho não pode desligar o SLA da Mesa por omissão.
 */
function slaDoFormulario_(dados, atual) {
  var colunasDeCanais = estruturaDaAba_('CANAIS');
  if (posicaoDaColuna_(colunasDeCanais, 'SlaHorasUteis') < 0) return {};

  function ouOAtual(chave, cabecalho) {
    return dados[chave] === undefined ? atual[cabecalho] : dados[chave];
  }
  var horas = Number(String(ouOAtual('slaHorasUteis', 'SlaHorasUteis') || 0)
    .replace(',', '.'));
  if (!isFinite(horas) || horas < 0) {
    throw new Error('O SLA é em horas úteis: um número, como 6. Zero desliga.');
  }
  var inicio = horaDoExpediente_(ouOAtual('inicioDoExpediente', 'InicioDoExpediente'));
  var fim = horaDoExpediente_(ouOAtual('fimDoExpediente', 'FimDoExpediente'));
  if (horas > 0) {
    if (!inicio || !fim) {
      throw new Error('Com SLA, o expediente precisa de início e fim, no formato '
        + '08:15 e 18:30 — é só dentro dele que o prazo corre.');
    }
    if (minutosDaHoraDoExpediente_(inicio) >= minutosDaHoraDoExpediente_(fim)) {
      throw new Error('O expediente termina antes de começar: ' + inicio + ' até ' + fim + '.');
    }
  }
  return {
    SlaHorasUteis: horas,
    InicioDoExpediente: inicio,
    FimDoExpediente: fim,
    ColunaDaPrimeiraResposta: String(ouOAtual('colunaDaPrimeiraResposta',
      'ColunaDaPrimeiraResposta') || ''),
    ColunaDaHoraDaPrimeiraResposta: String(ouOAtual('colunaDaHoraDaPrimeiraResposta',
      'ColunaDaHoraDaPrimeiraResposta') || '')
  };
}

/**
 * "8:15", "08:15" ou uma hora de planilha viram "08:15". Vazio ou torto: "".
 */
function horaDoExpediente_(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (Object.prototype.toString.call(valor) === '[object Date]') {
    return isNaN(valor.getTime()) ? ''
      : formatarData_(valor, 'HH:mm');
  }
  var partes = /^(\d{1,2})[:h](\d{2})$/.exec(String(valor).trim());
  if (!partes) return '';
  var hora = Number(partes[1]);
  var minuto = Number(partes[2]);
  if (hora > 23 || minuto > 59) return '';
  return (hora < 10 ? '0' : '') + hora + ':' + partes[2];
}

function minutosDaHoraDoExpediente_(texto) {
  var partes = String(texto || '').split(':');
  return Number(partes[0]) * 60 + Number(partes[1]);
}


/**
 * Cria um CANAL NOVO: a aba na planilha e a linha dela em CANAIS.
 *
 * Pedido do PO: "na canais de trabalho devo conseguir cadastrar novos canais".
 * Faz sentido — a operação está se formando, e o VG nasceu de um pedido assim.
 * Até agora nascer um canal exigia mexer no código do instalador.
 *
 * DOIS CAMINHOS, e a diferença entre eles é o que já existe na planilha:
 *
 *   ABA QUE NÃO EXISTE  nasce com a coluna `id` e as quatro de controle, e
 *                       nada mais. Os campos do formulário são criados depois,
 *                       um a um, em Cadastrar Caso — é lá que se escolhe nome,
 *                       tipo e obrigatoriedade de cada um. Inventar aqui um
 *                       "analista" e um "status" seria chutar os nomes das
 *                       colunas de uma operação que ainda não existe.
 *
 *   ABA QUE JÁ EXISTE   (com `aproveitarAAba`) o canal passa a apontar para a
 *                       aba como ela está. O cabeçalho dela NÃO é tocado: as
 *                       colunas que já estão lá são registradas em CAMPOS, e
 *                       as de controle são acrescentadas se faltarem. É o
 *                       caminho de quem já tem a base na planilha e só quer
 *                       que o PGO a trabalhe.
 *
 * O que o canal novo NÃO ganha: cartão, gráfico, status e meta. Nada disso é
 * chutado. A tela diz os próximos passos, e cada um é uma escolha de quem
 * conduz a operação.
 *
 * Pede senha de administrador, como toda ação que escreve na estrutura.
 */
function criarCanal(dados) {
  exigirPermissao_(RECC_ACOES.ESTRUTURA);
  exigirSenhaDeAdministrador_();
  dados = dadosDaTela_(dados);

  var nome = String(dados.nome || '').trim();
  if (!nome) {
    throw new Error('Dê um nome ao canal — é ele que aparece no seletor do '
      + 'Trabalho e em todo relatório.');
  }

  var aproveitar = dados.aproveitarAAba === true;
  var nomeDaAba = String(dados.aba || '').trim() || nomeDeAbaSugerido_(nome);

  conferirQueONomeDaAbaServe_(nomeDaAba);

  lerRegistros_('CANAIS').forEach(function (canal) {
    if (normalizarParaComparar_(canal.Nome) === normalizarParaComparar_(nome)) {
      throw new Error('Já existe um canal chamado "' + canal.Nome + '".');
    }
    if (normalizarParaComparar_(canal.Aba) === normalizarParaComparar_(nomeDaAba)) {
      throw new Error('A aba "' + nomeDaAba + '" já é a base do canal "'
        + canal.Nome + '". Duas canais na mesma aba mostrariam os mesmos casos '
        + 'em dois lugares, e cada uma com as suas regras.');
    }
  });

  var planilha = planilhaAtiva_();
  var abaExistente = planilha.getSheetByName(nomeDaAba);
  var temDado = abaExistente && quantasLinhasPreenchidas_(abaExistente) > 0;

  if (temDado && !aproveitar) {
    throw new Error('A aba "' + nomeDaAba + '" já existe e tem dado dentro. '
      + 'Escolha outro nome de aba, ou marque "aproveitar a aba que já existe" '
      + '— aí o canal passa a trabalhar essa base como ela está, sem mexer no '
      + 'cabeçalho dela.');
  }

  if (temDado) {
    // A aba fica COMO ESTÁ. Só confere o mínimo e acrescenta o que falta.
    var estrutura = estruturaDaAba_(nomeDaAba, true);
    if (posicaoDaColuna_(estrutura, 'Id') < 0) {
      throw new Error('A aba "' + nomeDaAba + '" não tem coluna de Id, e sem '
        + 'ela o sistema não sabe de qual linha cada caso é — nem para abrir, '
        + 'nem para editar. Crie uma coluna chamada "id" na aba e tente de '
        + 'novo.');
    }
    garantirColunasDeControle_(nomeDaAba, true);
  } else {
    // Aba nova, ou aba vazia que estava sobrando: nasce no tamanho exato.
    criarAbaDoContrato_(planilha, {
      aba: nomeDaAba,
      titulo: nome,
      controle: true,
      // Pré-formatar linha custa célula do orçamento de 10 milhões, e canal
      // novo começa sem volume. Duzentas é espaço para começar; a grade
      // cresce sozinha quando encher, em garantirLinhasNaGrade_.
      reserva: 200,
      colunas: [{ cabecalho: 'id', tipo: 'identificador', protegido: true }]
        .concat(colunasDeControleDe_(true))
    });
  }

  esquecerEstruturaLida_();

  var ultima = 0;
  lerRegistros_('CANAIS').forEach(function (canal) {
    ultima = Math.max(ultima, Number(canal.Ordem) || 0);
  });

  var criado = inserirRegistro_('CANAIS', {
    Nome: nome,
    Descricao: String(dados.descricao || ''),
    Aba: nomeDaAba,
    ColunaDaData: '',
    ColunaDaHora: '',
    ColunaDoStatus: '',
    ColunasDaFila: '',
    ColunasDaBusca: '',
    ColunaDaFinalizacao: '',
    ColunaDaAreaResponsavel: '',
    ColunaDoValor: '',
    SituacoesDestacadas: '',
    // Canal novo nasce conferindo: é o lado seguro, e desligar é um clique.
    ConfereSusepBloqueada: true,
    Icone: String(dados.icone || ''),
    Ordem: ultima + 1,
    Ativo: true
  });

  esquecerEstruturaLida_();

  /*
   * AS COLUNAS SÓ SÃO REGISTRADAS AGORA, depois de a linha de CANAIS existir.
   *
   * `registrarColunaEmCampos_` descobre o CanalId procurando, em CANAIS, quem
   * aponta para esta aba. Chamado antes, ele não acha ninguém e grava o campo
   * com CanalId vazio — o campo existe em CAMPOS e NÃO aparece em Cadastrar
   * Caso, porque `listarCamposDoCanal` filtra por canal. O canal nasceria com
   * o formulário vazio e a planilha cheia de colunas, sem nenhum erro no
   * caminho. Foi exatamente o que aconteceu na primeira versão desta função.
   */
  var colunasRegistradas = temDado ? registrarColunasQueJaExistem_(nomeDaAba) : [];

  esquecerEstruturaLida_();
  registrarAuditoria_('canal.criar', 'CANAIS', criado.__id,
    nome + ' — aba ' + nomeDaAba + (temDado ? ' (aba aproveitada)' : ''));

  return {
    id: criado.__id,
    nome: nome,
    aba: nomeDaAba,
    abaAproveitada: !!temDado,
    colunasRegistradas: colunasRegistradas,
    proximosPassos: [
      'Em Cadastrar Caso, crie os campos do formulário deste canal.',
      'Volte aqui e aponte a coluna da data e a coluna da situação.',
      'Em Configurações › Ajustes Gerais, cadastre as situações deste canal.',
      'Em Níveis de acesso, marque quem enxerga este canal.'
    ]
  };
}

/**
 * O nome de aba que o sistema sugere para um canal chamado X.
 *
 * `BASE_` na frente porque é assim que se chamam as abas de caso, e o prefixo
 * é o que separa, de olho, a base do que é cadastro ou configuração.
 *
 * Acento e espaço saem: nome de aba com acento atravessa o Apps Script sem
 * problema, mas atravessa fórmula, exportação e Power BI com tropeço — e
 * descobrir isso depois custa mais do que o acento ali vale.
 */
function nomeDeAbaSugerido_(nome) {
  // NÃO usa `normalizarParaComparar_` aqui: aquela função também tira os
  // espaços, e "Auto Frota" sairia como BASE_AUTOFROTA — uma palavra só, que
  // ninguém reconhece de relance na barra de abas da planilha. Aqui o espaço
  // precisa virar "_", e não desaparecer.
  var semAcento = String(nome || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  var limpo = semAcento.toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return 'BASE_' + (limpo || 'NOVO');
}

/**
 * Recusa um nome de aba que o sistema não pode usar.
 *
 * Os dois prefixos reservados são os que o próprio sistema gera ou espera:
 * `ANALISE_` é do gerador de análises, que apaga e refaz essas abas; e um
 * nome que já é do contrato apontaria o canal novo para a base de outro.
 */
function conferirQueONomeDaAbaServe_(nomeDaAba) {
  var nome = String(nomeDaAba || '').trim();
  if (!nome) throw new Error('Diga em que aba este canal vai gravar.');

  if (nome.indexOf(RECC_PREFIXO_ANALISE) === 0) {
    throw new Error('O prefixo "' + RECC_PREFIXO_ANALISE + '" é das abas de '
      + 'análise, que o sistema apaga e refaz. Um canal ali perderia os casos '
      + 'na próxima geração. Escolha outro nome.');
  }
  if (RECC_ESQUEMA[nome]) {
    throw new Error('A aba "' + nome + '" é do contrato do sistema. Escolha '
      + 'outro nome: duas coisas na mesma aba sempre acabam em dado perdido.');
  }
  if (nome.charAt(0) === '_') {
    throw new Error('Nome de aba não começa com "_": esse prefixo marca o que '
      + 'é de sistema, e o Power BI o usa para saber o que ignorar.');
  }
}

/**
 * Registra em CAMPOS as colunas que JÁ EXISTEM numa aba aproveitada.
 *
 * Sem isto, o canal apontaria para uma base cheia de colunas e o Cadastrar
 * Caso dele apareceria vazio: quem lista os campos do formulário é CAMPOS, e
 * não o cabeçalho da aba.
 *
 * As colunas de controle ficam de fora — elas são do sistema, e ninguém as
 * digita. O tipo de cada coluna nasce TEXTO, que é o padrão seguro: ele
 * aceita qualquer conteúdo, e quem souber que a coluna é data ou dinheiro
 * troca o tipo em Cadastrar Caso. Chutar o tipo pela amostra gravaria um
 * número onde havia um código com zero à esquerda.
 */
function registrarColunasQueJaExistem_(nomeDaAba) {
  var estrutura = estruturaDaAba_(nomeDaAba, true);
  var jaEmCampos = {};
  lerRegistros_('CAMPOS').forEach(function (campo) {
    if (normalizarParaComparar_(campo.Aba) !== normalizarParaComparar_(nomeDaAba)) return;
    jaEmCampos[normalizarParaComparar_(campo.Cabecalho)] = true;
  });

  var registradas = [];
  estrutura.cabecalhos.forEach(function (cabecalho, posicao) {
    var texto = String(cabecalho || '').trim();
    if (!texto || texto.charAt(0) === '_') return;
    if (normalizarParaComparar_(texto) === 'id') return;
    if (jaEmCampos[normalizarParaComparar_(texto)]) return;

    registrarColunaEmCampos_(nomeDaAba, texto, RECC_TIPO_DE_DADO.TEXTO, posicao + 1);
    registradas.push(texto);
  });
  return registradas;
}

/**
 * Recusa o nome de uma coluna que não existe na base do canal.
 *
 * Sem esta conferência o erro só apareceria no Trabalho, dias depois, como
 * uma coluna em branco — e ninguém ligaria a coisa à letra trocada aqui.
 */
function conferirQueAColunaExiste_(estrutura, nomeDaColuna, nomeDaAba) {
  var nome = String(nomeDaColuna || '').trim();
  if (!nome) return;
  if (posicaoDaColuna_(estrutura, nome) >= 0) return;

  throw new Error('A coluna "' + nome + '" não existe na aba ' + nomeDaAba +
    '. As colunas dela são: ' + estrutura.cabecalhos.filter(function (cabecalho) {
      return cabecalho && cabecalho.charAt(0) !== '_';
    }).join(', ') + '.');
}

// ============================================================================
// CARTÕES DOS PAINÉIS
// ============================================================================

/** Quantos cartões uma operação aguenta antes de virar parede de números. */
const RECC_MAXIMO_DE_CARTOES = 12;

/**
 * Os cartões de uma tela, para um canal, e as opções que a tela oferece.
 *
 * Vem tudo junto porque a tela abre mostrando as duas coisas: a lista de
 * cartões e o que cada um pode contar.
 */
function listarCardsDoPainel(tela, idDoCanal) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var canal = canalQueEuPossoVer_(idDoCanal, quem);
  var alvo = normalizarParaComparar_(tela) || 'trabalho';

  // `grupo` é só para a tela separar o menu em partes (optgroup): com os
  // valores de cada campo, ele deixou de caber numa lista corrida.
  var oQueContar = [
    { chave: 'total', rotulo: 'Total de casos', filtro: '', grupo: 'Status' }
  ];
  situacoesDoCanal_(canal).forEach(function (situacao) {
    // O cartão aponta para o que está GRAVADO no caso, e mostra o rótulo.
    oQueContar.push({
      chave: 'situacao', rotulo: situacao.nome, filtro: situacao.gravadoComo,
      grupo: 'Status'
    });
  });
  if (canal.colunaDaFinalizacao && canal.colunaDaAreaResponsavel) {
    oQueContar.push({
      chave: 'naCelula', rotulo: 'Finalizados na célula', filtro: '',
      grupo: 'Status'
    });
  }

  // "Já passaram por" conta pelo CARIMBO, e não pelo status de hoje.
  //
  // É a diferença entre "quantos estão em 1º contato" e "quantos já foram
  // contatados". O primeiro zera assim que o caso avança; o segundo não, e é
  // esse que a operação usa para medir produtividade. Uma opção por status que
  // declarou coluna de carimbo, e só se a coluna existe de verdade na base —
  // oferecer uma que não existe seria oferecer um cartão que nunca aparece.
  var estruturaDaBase = estruturaDaAba_(canal.aba);
  situacoesDoCanal_(canal).forEach(function (situacao) {
    if (!situacao.colunaDeCarimbo) return;
    if (posicaoDaColuna_(estruturaDaBase, situacao.colunaDeCarimbo) < 0) return;
    oQueContar.push({
      chave: 'preenchido',
      rotulo: 'Já passaram por: ' + situacao.nome,
      filtro: situacao.colunaDeCarimbo,
      grupo: 'Já passaram por (carimbo)'
    });
  });

  oQueContar = oQueContar.concat(opcoesDeCartaoPelasColunas_(canal, oQueContar));

  var cartoes = lerRegistros_('PAINEIS')
    .filter(function (linha) {
      if (normalizarParaComparar_(linha.Tela) !== alvo) return false;
      if (normalizarParaComparar_(linha.TipoWidget) !== 'cartao') return false;
      if (converterParaIdentificador_(linha.CanalId)
        !== converterParaIdentificador_(canal.id)) return false;
      return !cartaoFoiRemovido_(linha);
    })
    .sort(function (um, outro) {
      return (Number(um.Ordem) || 0) - (Number(outro.Ordem) || 0);
    })
    .map(function (linha) {
      var cartao = {
        id: linha.__id,
        titulo: String(linha.Titulo || ''),
        dimensao: dimensaoDoCartao_(linha.CampoDimensao) || 'total',
        filtro: String(linha.Filtro || ''),
        coluna: String(linha.CampoMedida || ''),
        cor: tomValido_(linha.Cor),
        ordem: Number(linha.Ordem) || 0,
        mostrar: normalizarParaComparar_(linha.Ativo) === 'sim'
      };
      // Etapa 44: o cartão que aponta para um status ou coluna que NÃO EXISTE
      // MAIS vem marcado — a tela mostra o motivo, para trocar ou remover. Antes
      // ele travava o salvar da lista inteira, e nenhum cartão saía mais.
      cartao.naoExiste = motivoDoCartaoQueNaoExiste_(cartao, canal, estruturaDaBase);
      return cartao;
    });

  return {
    tela: alvo,
    canal: { id: canal.id, nome: canal.nome, icone: canal.icone,
      descricao: canal.descricao },
    maximo: RECC_MAXIMO_DE_CARTOES,
    tons: RECC_TONS,
    oQueContar: oQueContar,
    cartoes: cartoes
  };
}

/**
 * O cartão que a pessoa REMOVEU, e não o que ela só escondeu (Etapa 50).
 *
 * Os dois ficam desligados na aba, e a diferença é a ordem: quem esconde um
 * cartão (tira o "Mostrar") continua no lugar dele, com Ordem 1, 2, 3…; quem o
 * remove recebe Ordem 0 (ver salvarCardsDoPainel). O editor lista o escondido —
 * para dar como religá-lo — e não o removido. Antes listava os dois, e o cartão
 * removido voltava, desmarcado e no topo, na hora de recarregar. A linha do
 * removido continua na planilha: religar à mão é pôr Ativo SIM e uma Ordem.
 */
function cartaoFoiRemovido_(linha) {
  return normalizarParaComparar_(linha.Ativo) !== 'sim' && !(Number(linha.Ordem) > 0);
}

/**
 * Por que este cartão não conta mais nada — ou vazio, quando está tudo certo.
 * Acontece quando o status é renomeado ou apagado em Ajustes Gerais, ou a
 * coluna some da planilha.
 */
function motivoDoCartaoQueNaoExiste_(cartao, canal, estrutura) {
  if (cartao.dimensao === 'situacao') {
    var existe = situacoesDoCanal_(canal).some(function (situacao) {
      return normalizarParaComparar_(situacao.gravadoComo) === normalizarParaComparar_(cartao.filtro);
    });
    return existe ? '' : 'O status "' + cartao.filtro + '" não existe mais no canal. Troque o '
      + 'que o cartão conta, ou remova o cartão.';
  }
  var coluna = cartao.dimensao === 'valor' ? cartao.coluna
    : (cartao.dimensao === 'preenchido' ? cartao.filtro : '');
  if (coluna && posicaoDaColuna_(estrutura, coluna) < 0) {
    return 'A coluna "' + coluna + '" não existe mais na aba ' + canal.aba + '. Troque o que o '
      + 'cartão conta, ou remova o cartão.';
  }
  return '';
}

/** Tipos de coluna que são data ou hora: ficam de fora dos cartões por coluna. */
const RECC_TIPOS_DE_DATA_PARA_OS_CARTOES = ['data', 'dataHora', 'hora'];

/**
 * Os cartões que contam pelas OUTRAS colunas da base — pedido do PO: "os cards
 * estão limitados apenas a status? Vamos aumentar o leque para demais colunas,
 * menos as de data".
 *
 * Duas formas, conforme a coluna:
 *   - campo de LISTA (do catálogo ou escrita no campo) e SIM/NÃO: um cartão
 *     por valor — "Tentativa: 1ª tentativa de contato sem sucesso";
 *   - qualquer outra coluna (texto, número, as suas): "Preenchida: X",
 *     quantos casos têm alguma coisa escrita nela.
 *
 * Fica de fora: data e hora (a contagem por data é o carimbo, "Já passaram
 * por"), a coluna do status (já tem os cartões dela), as colunas técnicas
 * ("_…") e as que outra opção já cobre. Lista vinda de um cadastro (usuários,
 * corretoras) vira "Preenchida": são milhares de valores, e um cartão por
 * corretora não é cartão, é tabela.
 */
function opcoesDeCartaoPelasColunas_(canal, jaOferecidas) {
  var estrutura = estruturaDaAba_(canal.aba);
  var doStatus = normalizarParaComparar_(canal.colunaDoStatus);

  var cobertas = {};
  jaOferecidas.forEach(function (opcao) {
    if (opcao.chave === 'preenchido') cobertas[normalizarParaComparar_(opcao.filtro)] = true;
  });

  // O campo do formulário de cada coluna, para saber o nome na tela e a lista.
  var campoDaColuna = {};
  lerRegistros_('CAMPOS').forEach(function (campo) {
    if (converterParaIdentificador_(campo.CanalId)
      !== converterParaIdentificador_(canal.id)) return;
    campoDaColuna[normalizarParaComparar_(campo.Cabecalho)] = campo;
  });

  var valores = [];
  var preenchidas = [];
  estrutura.cabecalhos.forEach(function (cabecalho, posicao) {
    var chave = normalizarParaComparar_(cabecalho);
    if (!chave || String(cabecalho).charAt(0) === '_') return;
    // O id está em todo caso: "Preenchida: id" seria o Total com outro nome.
    if (chave === doStatus || chave === 'id' || cobertas[chave]) return;
    var tipo = estrutura.tipos[posicao];
    if (RECC_TIPOS_DE_DATA_PARA_OS_CARTOES.indexOf(tipo) >= 0) return;

    var campo = campoDaColuna[chave];
    var nome = campo ? String(campo.Rotulo || cabecalho) : cabecalho;
    var opcoes = opcoesDeValorDoCartao_(campo, tipo, canal);

    if (opcoes.length) {
      opcoes.forEach(function (opcao) {
        valores.push({ chave: 'valor', rotulo: nome + ': ' + opcao.rotulo,
          filtro: opcao.valor, coluna: cabecalho, grupo: 'Valor de um campo' });
      });
      return;
    }
    preenchidas.push({ chave: 'preenchido', rotulo: 'Preenchida: ' + nome,
      filtro: cabecalho, grupo: 'Coluna preenchida' });
  });
  return valores.concat(preenchidas);
}

/**
 * Os valores que um cartão pode contar numa coluna: os itens da lista do
 * campo, ou Sim e Não. Vazio quando a coluna não é de valores fechados.
 */
function opcoesDeValorDoCartao_(campo, tipo, canal) {
  var tipoDoCampo = campo ? String(campo.TipoCampo || '') : '';
  if (tipo === 'simOuNao' || tipoDoCampo === 'simOuNao') {
    return [{ valor: 'SIM', rotulo: 'Sim' }, { valor: 'NAO', rotulo: 'Não' }];
  }
  if (!campo || tipoDoCampo !== 'seletor') return [];

  var configuracao = lerConfiguracaoDoCampo_(campo);
  // Campo que grava em mais de uma coluna (o produto, a proposta) não tem o
  // valor da lista inteiro em coluna nenhuma.
  if (configuracao.separaEm || configuracao.partirEm || configuracao.listaDe) return [];
  return opcoesDoCampo_(configuracao, canal.id);
}

/**
 * Grava a lista inteira de cartões de uma vez.
 *
 * A tela edita todos juntos e aperta Salvar uma vez só — então o servidor
 * recebe a lista inteira e a torna verdade. Gravar cartão por cartão deixaria
 * a tela e a planilha em estados diferentes se a conexão caísse no meio.
 *
 * Remover um cartão NÃO toca em caso nenhum: o cartão é uma forma de contar,
 * e apagar a conta não apaga o que foi contado.
 */
function salvarCardsDoPainel(tela, idDoCanal, cartoes) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var canal = canalQueEuPossoVer_(idDoCanal, quem);
  var alvo = normalizarParaComparar_(tela) || 'trabalho';
  var lista = Array.isArray(cartoes) ? cartoes : [];

  if (lista.length > RECC_MAXIMO_DE_CARTOES) {
    throw new Error('São no máximo ' + RECC_MAXIMO_DE_CARTOES + ' cartões por ' +
      'operação, e você mandou ' + lista.length + '. Acima disso a tela vira ' +
      'uma parede de números pequenos, que ninguém lê.');
  }

  var situacoes = situacoesDoCanal_(canal).map(function (s) {
    return s.gravadoComo;
  });

  // O que já está gravado, por Id. A conferência abaixo vale para o cartão
  // NOVO ou MUDADO: um cartão antigo que aponta para um status renomeado não
  // pode impedir de salvar a lista — nem de removê-lo (Etapa 44, o "card
  // preso" do PO). Ele segue gravado e aparece marcado na tela.
  var comoEstava = {};
  lerRegistros_('PAINEIS').forEach(function (linha) {
    comoEstava[converterParaIdentificador_(linha.__id)] = [
      normalizarParaComparar_(dimensaoDoCartao_(linha.CampoDimensao)),
      normalizarParaComparar_(linha.Filtro), normalizarParaComparar_(linha.CampoMedida)].join('|');
  });
  function mudou(cartao) {
    var id = converterParaIdentificador_(cartao.id);
    if (!id || !comoEstava[id]) return true;
    return comoEstava[id] !== [normalizarParaComparar_(cartao.dimensao),
      normalizarParaComparar_(cartao.filtro),
      normalizarParaComparar_(cartao.dimensao === 'valor' ? cartao.coluna : '')].join('|');
  }

  lista.forEach(function (cartao, posicao) {
    // Card que chega vazio é página antiga ou tela quebrada: recado, e não erro
    // cru do JavaScript (item 96).
    if (!cartao || typeof cartao !== 'object') {
      throw new Error('O card ' + (posicao + 1) + ' chegou vazio da tela. Recarregue a '
        + 'página (Ctrl+F5) e tente de novo.');
    }
    if (!String(cartao.titulo || '').trim()) {
      throw new Error('Todo cartão precisa de um nome — é o que a pessoa lê ' +
        'em cima do número.');
    }
    cartao.dimensao = dimensaoDoCartao_(cartao.dimensao);
    if (!cartao.dimensao) {
      throw new Error('Não sei contar isso. As contagens são: total, ' +
        'situacao, naCelula, preenchido e valor.');
    }
    if (!mudou(cartao)) return;
    if (cartao.dimensao === 'preenchido') {
      // A coluna tem de existir AGORA, e não na hora de desenhar. Guardar um
      // cartão que aponta para coluna inexistente cria um cartão que some da
      // tela sem explicação — e quem o criou vai jurar que salvou.
      conferirQueAColunaExiste_(estruturaDaAba_(canal.aba), cartao.filtro, canal.aba);
    }
    if (cartao.dimensao === 'valor') {
      // O cartão "valor" aponta para DUAS coisas: a coluna e o valor nela.
      if (!String(cartao.coluna || '').trim() || !String(cartao.filtro || '').trim()) {
        throw new Error('O card "' + String(cartao.titulo).trim() + '" conta um '
          + 'valor de campo, e precisa da coluna e do valor.');
      }
      conferirQueAColunaExiste_(estruturaDaAba_(canal.aba), cartao.coluna, canal.aba);
    }
    if (cartao.dimensao === 'situacao') {
      var existe = situacoes.some(function (nome) {
        return normalizarParaComparar_(nome) === normalizarParaComparar_(cartao.filtro);
      });
      if (!existe) {
        throw new Error('A situação "' + cartao.filtro + '" não existe no canal ' +
          canal.nome + '. As situações dele são: ' + situacoes.join(', ') + '.');
      }
    }
  });

  // O que estava lá antes, para saber o que sobrou de fora e desligar.
  var jaGravados = lerRegistros_('PAINEIS').filter(function (linha) {
    if (normalizarParaComparar_(linha.Tela) !== alvo) return false;
    if (normalizarParaComparar_(linha.TipoWidget) !== 'cartao') return false;
    return converterParaIdentificador_(linha.CanalId)
      === converterParaIdentificador_(canal.id);
  });
  var continuam = {};

  lista.forEach(function (cartao, posicao) {
    var campos = {
      Tela: alvo,
      CanalId: canal.id,
      Titulo: String(cartao.titulo).trim(),
      TipoWidget: 'cartao',
      CampoDimensao: cartao.dimensao,
      // No cartão "valor", a coluna onde o valor é procurado. Nos outros
      // cartões não há medida — um gráfico usa este campo para outra coisa.
      CampoMedida: cartao.dimensao === 'valor' ? String(cartao.coluna).trim() : '',
      Agregacao: 'contagem',
      Limite: 0,
      // O Filtro é o que o cartão aponta: o nome do status, ou — quando conta
      // pelo carimbo — o nome da coluna. Nas outras contagens não há para onde
      // apontar, e um valor sobrando ali só confundiria quem for ler a aba.
      Filtro: (cartao.dimensao === 'situacao' || cartao.dimensao === 'preenchido'
        || cartao.dimensao === 'valor')
        ? String(cartao.filtro || '') : '',
      Ordem: posicao + 1,
      Largura: 1,
      Cor: tomValido_(cartao.cor),
      VisivelPara: String(cartao.visivelPara || ''),
      Ativo: cartao.mostrar === false ? 'NAO' : 'SIM'
    };

    var id = converterParaIdentificador_(cartao.id);
    if (id && buscarRegistros_('PAINEIS', 'Id', id, 1)[0]) {
      atualizarRegistro_('PAINEIS', id, campos);
      continuam[id] = true;
      return;
    }
    continuam[inserirRegistro_('PAINEIS', campos).__id] = true;
  });

  // Cartão que a tela não mandou de volta foi removido lá. Ele é DESLIGADO,
  // não apagado: a linha continua na planilha, e nenhum caso é tocado — um
  // cartão é uma forma de contar, e apagar a conta não apaga o que foi
  // contado. Em PAINEIS quem desliga é a coluna Ativo, porque a aba não tem
  // exclusão lógica (ela não é base operacional).
  jaGravados.forEach(function (linha) {
    if (!continuam[linha.__id]) {
      atualizarRegistro_('PAINEIS', linha.__id, { Ativo: 'NAO', Ordem: 0 });
    }
  });

  registrarAuditoria_('painel.cartoes', 'PAINEIS', '',
    canal.nome + ' · ' + lista.length + ' cartões');
  return true;
}

// ============================================================================
// IDENTIDADE E SEGURANÇA
// ============================================================================

/** Nome, subtítulo, operação, logo, cor e o rodapé do menu. */
function salvarIdentidade(dados) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);

  var mudancas = {
    'IDENTIDADE.NOME': String(dados.nome || '').trim(),
    'IDENTIDADE.NOME_LONGO': String(dados.nomeLongo || '').trim(),
    'IDENTIDADE.OPERACAO': String(dados.operacao || '').trim(),
    'IDENTIDADE.COR_PRIMARIA': String(dados.corPrimaria || '').trim(),
    'IDENTIDADE.PLATAFORMA': String(dados.plataforma || '').trim(),
    'IDENTIDADE.FABRICANTE': String(dados.fabricante || '').trim(),
    'IDENTIDADE.FRASE': String(dados.frase || '').trim()
  };

  if (!mudancas['IDENTIDADE.NOME']) {
    throw new Error('O sistema precisa de um nome — ele aparece na barra ' +
      'superior e no título da janela.');
  }
  if (mudancas['IDENTIDADE.COR_PRIMARIA']
    && !/^#[0-9A-Fa-f]{6}$/.test(mudancas['IDENTIDADE.COR_PRIMARIA'])) {
    throw new Error('A cor precisa estar no formato #RRGGBB, como #0B77CE.');
  }

  Object.keys(mudancas).forEach(function (chave) {
    gravarConfiguracao_(chave, mudancas[chave]);
  });

  // OS NOMES DAS TELAS NO MENU.
  //
  // Eles moravam em MENU.TITULOS desde o começo e nunca tiveram onde ser
  // editados — configuração sem tela é configuração que ninguém usa. Foi o
  // que apareceu quando a operação quis chamar o Trabalho de "Trabalho".
  //
  // O que identifica a tela é a CHAVE, nunca o texto: renomear aqui não mexe
  // em rota, em nível de acesso nem em endereço guardado.
  if (dados.titulosDasTelas && typeof dados.titulosDasTelas === 'object') {
    var titulos = {};
    RECC_TELAS_DO_SISTEMA.forEach(function (item) {
      var escolhido = String(dados.titulosDasTelas[item.tela] || '').trim();
      // Nome em branco volta ao de fábrica. Menu com item sem nome é um
      // buraco na lateral, e ninguém descobre para onde ele leva.
      titulos[item.tela] = escolhido || item.titulo;
    });
    gravarConfiguracao_('MENU.TITULOS', JSON.stringify(titulos));
  }

  registrarAuditoria_('identidade.editar', 'CONFIG', '', mudancas['IDENTIDADE.NOME']);
  return lerIdentidadeVisual_();
}

/**
 * Como cada tela se chama hoje, e como ela se chamaria de fábrica.
 *
 * A tela de Configurações precisa das duas coisas: o nome atual, para
 * preencher o campo, e o de fábrica, para mostrar como dica — sem ele,
 * ninguém sabe ao que volta se apagar o texto.
 */
function titulosDasTelas() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var guardados = {};
  try {
    guardados = JSON.parse(valorDaConfiguracao_('MENU.TITULOS', '{}'));
  } catch (erro) {
    guardados = {};
  }

  return RECC_TELAS_DO_SISTEMA.map(function (item) {
    return {
      tela: item.tela,
      titulo: guardados[item.tela] || item.titulo,
      deFabrica: item.titulo
    };
  });
}

/** Grava uma chave da aba CONFIG, criando a linha se ela não existir. */
function gravarConfiguracao_(chave, valor) {
  var alvo = normalizarParaComparar_(chave);
  var linhas = lerRegistros_('CONFIG');

  for (var i = 0; i < linhas.length; i++) {
    if (normalizarParaComparar_(linhas[i].Chave) === alvo) {
      atualizarRegistro_('CONFIG', linhas[i].__id, {
        Valor: valor,
        AtualizadoPor: (usuarioAtual_().usuario || {}).Id || '',
        Data: new Date()
      });
      return linhas[i].__id;
    }
  }
  return inserirRegistro_('CONFIG', {
    Chave: chave,
    Valor: valor,
    Descricao: '',
    AtualizadoPor: (usuarioAtual_().usuario || {}).Id || '',
    Data: new Date()
  }).__id;
}

/** Define ou troca a senha de administrador. Chamada pelo navegador. */
function definirSenhaDeAdministrador(senhaNova, senhaAtual) {
  exigirPermissao_(RECC_ACOES.ESTRUTURA);
  definirSenhaDeAdministrador_(senhaNova, senhaAtual);
  registrarAuditoria_('seguranca.senha', 'CONFIG', '', '');
  return true;
}

/** Libera a sessão para as ações sem volta. Chamada pelo navegador. */
function liberarComSenha(senha) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  return conferirSenhaDeAdministrador_(senha);
}

// ============================================================================
// ESTRUTURA DA PLANILHA
// ============================================================================

/**
 * O laudo da estrutura, pronto para a tela.
 *
 * Só lê. Coluna que sumiu e coluna que apareceu são mostradas lado a lado
 * para o administrador decidir — o sistema não adivinha que uma virou a
 * outra. Adivinhar erraria calado, e o dado iria para a coluna errada.
 */
function conferirEstruturaDaPlanilha() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var laudo = conferirEstrutura_();

  return {
    ok: laudo.ok,
    abas: laudo.abas.map(function (aba) {
      return {
        aba: aba.aba,
        existe: aba.existe,
        linhas: aba.linhas,
        faltando: aba.faltando,
        aMais: aba.aMais,
        doFormulario: aba.doFormulario || []
      };
    })
  };
}

/** As últimas ações registradas, da mais recente para a mais antiga. */
function listarAuditoria(quantas) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var limite = Number(quantas) || 50;
  // O que está na fila ainda não chegou à aba (Etapa 61): descarrega antes,
  // para a trilha mostrar o que acabou de acontecer.
  descarregarAFilaDaAuditoria_(5000);

  var nomes = {};
  lerRegistros_('USUARIOS').forEach(function (usuario) {
    nomes[usuario.__id] = String(usuario.Nome);
  });

  return lerRegistros_('AUDITORIA', { ultimas: limite })
    .reverse()
    .map(function (linha) {
      return {
        dataHora: linha.DataHora
          ? formatarData_(new Date(linha.DataHora), 'dd/MM/yyyy HH:mm')
          : '',
        quem: nomes[converterParaIdentificador_(linha.UsuarioId)] || 'Sem dados',
        acao: String(linha.Acao || ''),
        entidade: String(linha.Entidade || ''),
        registro: String(linha.RegistroId || ''),
        detalhe: String(linha.Detalhe || '')
      };
    });
}

/**
 * Os erros mais recentes, para Configurações › Estrutura (Etapa 64). Quem vê é
 * quem configura — decisão do PO. Descarrega a fila antes, como a trilha.
 */
function listarErros(quantos) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  if (!planilhaAtiva_().getSheetByName('ERROS')) return [];
  descarregarAFilaDosErros_(5000);

  var nomes = {};
  lerRegistros_('USUARIOS').forEach(function (usuario) {
    nomes[usuario.__id] = String(usuario.Nome);
  });
  return lerRegistros_('ERROS', { ultimas: Number(quantos) || 40 })
    .reverse()
    .map(function (linha) {
      return {
        dataHora: linha.DataHora
          ? formatarData_(new Date(linha.DataHora), 'dd/MM/yyyy HH:mm')
          : '',
        quem: nomes[converterParaIdentificador_(linha.UsuarioId)] || (linha.UsuarioId ? 'Sem dados' : 'o sistema'),
        origem: String(linha.Origem || ''),
        onde: String(linha.Onde || ''),
        mensagem: String(linha.Mensagem || ''),
        detalhe: String(linha.Detalhe || '')
      };
    });
}

// ============================================================================
// O ARQUIVO DA AUDITORIA — o que tem mais de 2 meses vai para outra planilha
// ============================================================================

/*
 * POR QUE EXISTE. Pedido do PO: "vamos implementar um arquivamento dos dados
 * de auditoria para cada 2 meses. Eu incluo o id da planilha destino e o
 * sistema transporta os dados e em seguida apaga da planilha principal."
 *
 * A auditoria só cresce: cada ajuste de configuração, cada importação e cada
 * exclusão vira uma linha. Ela não pesa na tela — a trilha lê só as últimas —,
 * mas ocupa célula do teto de 10 milhões da planilha.
 *
 * O QUE VAI: as linhas com mais de 2 meses (decisão do PO). Os 2 últimos
 * meses ficam, que é o que alguém costuma vir procurar.
 *
 * A ORDEM É A REGRA: copia, CONFERE a cópia, e só então apaga. Se a cópia
 * falhar no meio, nada é apagado — a auditoria fica com as linhas e o arquivo
 * pode ficar com parte delas repetida, que é o erro que dá para consertar.
 * O contrário (apagar e depois copiar) perderia o rastro de vez.
 */
var RECC_CHAVE_DO_ARQUIVO_DA_AUDITORIA = 'AUDITORIA.ARQUIVO_ID';
var RECC_CHAVE_DO_ULTIMO_ARQUIVAMENTO = 'AUDITORIA.ARQUIVADA_EM';
var RECC_CHAVE_DO_QUANTO_FOI_ARQUIVADO = 'AUDITORIA.ARQUIVADAS';
var RECC_MESES_QUE_A_AUDITORIA_GUARDA = 2;

/** O que a tela mostra: o Id, o último arquivamento e até quando iria hoje. */
function configuracaoDoArquivoDaAuditoria() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var ultimo = dataDoUltimoArquivamento_();
  return {
    planilhaId: String(valorDaConfiguracao_(RECC_CHAVE_DO_ARQUIVO_DA_AUDITORIA, '')).trim(),
    meses: RECC_MESES_QUE_A_AUDITORIA_GUARDA,
    ultimoEm: ultimo
      ? formatarData_(ultimo, 'dd/MM/yyyy HH:mm') : '',
    ultimoQuantas: Number(valorDaConfiguracao_(RECC_CHAVE_DO_QUANTO_FOI_ARQUIVADO, 0)) || 0,
    linhasNaAuditoria: Math.max(
      ultimaLinhaComConteudo_(estruturaDaAba_('AUDITORIA')) - 1, 0),
    arquivariaAte: formatarData_(limiteDoArquivamento_(new Date()), 'dd/MM/yyyy')
  };
}

/**
 * Aponta a planilha de arquivo — ou desliga, com o Id em branco.
 *
 * Confere antes de gravar, como a planilha de cadastros: guardar um Id que
 * não abre faria o arquivamento falhar só daqui a dois meses, quando ninguém
 * lembra mais o que foi digitado.
 */
function salvarArquivoDaAuditoria(planilhaId) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  exigirSenhaDeAdministrador_();

  var id = String(planilhaId || '').trim();
  if (id) abrirArquivoDaAuditoria_(id);

  gravarConfiguracao_(RECC_CHAVE_DO_ARQUIVO_DA_AUDITORIA, id);
  registrarAuditoria_('auditoria.configurar', 'CONFIG', '',
    id ? 'arquivo em ' + id : 'arquivo desligado');
  return configuracaoDoArquivoDaAuditoria();
}

/** O botão "Arquivar agora". Pede a senha: apaga linha da planilha. */
function arquivarAuditoriaAgora() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  exigirSenhaDeAdministrador_();

  var resultado = arquivarAuditoria_(new Date());
  return {
    arquivadas: resultado.arquivadas,
    ate: resultado.ate,
    configuracao: configuracaoDoArquivoDaAuditoria()
  };
}

/** Quando o acionador rodou pela última vez — guardado a cada chamada. */
const RECC_BATIMENTO_DO_ACIONADOR_DA_AUDITORIA = 'AUDITORIA.ACIONADOR_RODOU';

/**
 * Para o ACIONADOR DE TEMPO — o PO cria no editor do Apps Script, mensal.
 *
 * Roda de 2 em 2 meses: o acionador mensal chama todo mês, e esta função só
 * arquiva quando o último arquivamento foi há 2 meses ou mais. Conta por MÊS
 * do calendário, e não por milissegundo: o acionador do dia 1º às 8h pode
 * disparar às 8h01 num mês e às 7h59 no outro, e contar no relógio faria um
 * arquivamento escorregar um mês inteiro por dois minutos.
 *
 * Sem planilha de arquivo apontada, não faz nada e não reclama — o acionador
 * pode estar ligado numa instalação que ainda não decidiu para onde mandar.
 *
 * Mesmo chamada por fora do acionador, ela não faz nada que o acionador não
 * faria: obedece aos mesmos 2 meses, e copia antes de apagar.
 */
function arquivarAuditoriaAgendada() {
  // O batimento do acionador (Etapa 64): o diagnóstico confere se ele roda.
  try {
    PropertiesService.getScriptProperties()
      .setProperty(RECC_BATIMENTO_DO_ACIONADOR_DA_AUDITORIA, String(new Date().getTime()));
  } catch (erro) { /* o batimento é aviso, não pode impedir o arquivamento */ }
  var id = String(valorDaConfiguracao_(RECC_CHAVE_DO_ARQUIVO_DA_AUDITORIA, '')).trim();
  if (!id) return { arquivou: false, motivo: 'sem planilha de arquivo' };

  var agora = new Date();
  var ultimo = dataDoUltimoArquivamento_();
  if (ultimo) {
    var meses = (agora.getFullYear() * 12 + agora.getMonth())
      - (ultimo.getFullYear() * 12 + ultimo.getMonth());
    if (meses < RECC_MESES_QUE_A_AUDITORIA_GUARDA) {
      return { arquivou: false, motivo: 'o último foi há menos de 2 meses' };
    }
  }

  var resultado = arquivarAuditoria_(agora);
  return { arquivou: true, arquivadas: resultado.arquivadas, ate: resultado.ate };
}

/** Linha com DataHora ANTES deste dia vai para o arquivo. */
function limiteDoArquivamento_(agora) {
  return new Date(agora.getFullYear(),
    agora.getMonth() - RECC_MESES_QUE_A_AUDITORIA_GUARDA, agora.getDate());
}

function dataDoUltimoArquivamento_() {
  var guardado = valorDaConfiguracao_(RECC_CHAVE_DO_ULTIMO_ARQUIVAMENTO, '');
  if (Object.prototype.toString.call(guardado) === '[object Date]') return guardado;
  var m = String(guardado).match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/);
  if (!m) return '';
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
    Number(m[4] || 0), Number(m[5] || 0));
}

/** Abre a planilha de arquivo, ou explica por que não abriu. */
function abrirArquivoDaAuditoria_(id, deQue) {
  var planilha;
  try {
    planilha = SpreadsheetApp.openById(id);
  } catch (erro) {
    throw new Error('Não consegui abrir a planilha ' + (deQue || 'de arquivo da auditoria') + ': '
      + (erro.message || erro) + ' Confira o Id (o pedaço do endereço entre '
      + '/d/ e /edit) e se esta conta tem acesso a ela.');
  }
  // Apontar para a própria planilha não arquivaria nada: copiaria a linha
  // para o fim da mesma aba e apagaria do começo.
  if (planilha.getId() === planilhaAtiva_().getId()) {
    throw new Error('Esse é o Id desta mesma planilha. ' + (deQue
      ? 'A planilha ' + deQue + ' precisa ser OUTRA.'
      : 'O arquivo da auditoria precisa ser OUTRA planilha.'));
  }
  return planilha;
}

/**
 * O arquivamento em si: copia, confere, apaga.
 *
 * Só as linhas do COMEÇO da aba: a auditoria é escrita sempre no fim, então
 * as mais velhas estão em cima. Parar na primeira linha nova — em vez de
 * caçar linha velha no meio — deixa o apagar num bloco só, que é uma ida à
 * planilha em vez de uma por linha.
 */
function arquivarAuditoria_(agora) {
  var id = String(valorDaConfiguracao_(RECC_CHAVE_DO_ARQUIVO_DA_AUDITORIA, '')).trim();
  if (!id) {
    throw new Error('Informe antes o Id da planilha de arquivo da auditoria.');
  }
  var destino = abrirArquivoDaAuditoria_(id);
  var limite = limiteDoArquivamento_(agora);
  var quantas = 0;
  descarregarAFilaDaAuditoria_(10000);   // a fila vai para a aba antes do corte (Etapa 61)

  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 30000)) {
    throw new Error('A planilha está ocupada com outra gravação. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_('AUDITORIA');
    var estrutura = estruturaDaAba_('AUDITORIA', true);
    var iData = exigirPosicaoDaColuna_(estrutura, 'DataHora');
    var iId = exigirPosicaoDaColuna_(estrutura, 'Id');
    var total = ultimaLinhaComConteudo_(estrutura) - 1;
    var largura = estrutura.cabecalhos.length;

    var valores = total > 0
      ? estrutura.aba.getRange(2, 1, total, largura).getValues() : [];
    while (quantas < valores.length) {
      var quando = converterParaDataEHora_(valores[quantas][iData]);
      if (!quando || quando.getTime() >= limite.getTime()) break;
      quantas++;
    }

    if (quantas) {
      var velhas = valores.slice(0, quantas);
      copiarParaOArquivo_(destino, estrutura, velhas, iId);

      // Apagar TODAS as linhas de dados com a grade justa daria erro no
      // Sheets ("não dá para apagar todas as linhas não congeladas").
      garantirLinhasNaGrade_(estrutura.aba, quantas + 2);
      estrutura.aba.deleteRows(2, quantas);
      // A grade encolheu: toda posição guardada aponta para outra linha.
      esquecerEstruturaLida_('AUDITORIA');
    }
  } finally {
    trava.releaseLock();
  }

  var ate = formatarData_(limite, 'dd/MM/yyyy');
  gravarConfiguracao_(RECC_CHAVE_DO_ULTIMO_ARQUIVAMENTO,
    formatarData_(agora, 'yyyy-MM-dd HH:mm'));
  gravarConfiguracao_(RECC_CHAVE_DO_QUANTO_FOI_ARQUIVADO, String(quantas));
  registrarAuditoria_('auditoria.arquivar', 'AUDITORIA', '',
    quantas + ' linha(s) de antes de ' + ate + ' → ' + id);

  return { arquivadas: quantas, ate: ate };
}

/**
 * Escreve as linhas na aba AUDITORIA da planilha de arquivo, e confere.
 *
 * As colunas casam pelo NOME, como em todo o sistema: se a auditoria ganhar
 * uma coluna um dia, ela nasce no fim do cabeçalho do arquivo, e as linhas
 * antigas de lá ficam em branco nela — nada escorrega para a coluna vizinha.
 */
function copiarParaOArquivo_(destino, estrutura, linhas, iId, nomeDaAbaLa) {
  // A aba de lá: AUDITORIA, ou HIST_<aba> no histórico da base (Etapa 66).
  var nomeLa = nomeDaAbaLa || 'AUDITORIA';
  var aba = destino.getSheetByName(nomeLa) || destino.insertSheet(nomeLa);

  var larguraLa = aba.getLastColumn();
  var cabecalhoLa = larguraLa
    ? aba.getRange(1, 1, 1, larguraLa).getValues()[0].map(function (v) {
      return String(v === null || v === undefined ? '' : v).trim();
    })
    : [];
  var ondeLa = {};
  cabecalhoLa.forEach(function (cab, i) {
    if (cab) ondeLa[normalizarParaComparar_(cab)] = i;
  });

  var formatosDaqui = formatosDaLinha_(estrutura);
  var formatosLa = cabecalhoLa.map(function () { return '@'; });
  estrutura.cabecalhos.forEach(function (cab, i) {
    var chave = normalizarParaComparar_(cab);
    if (!cab || ondeLa[chave] !== undefined) {
      if (cab) formatosLa[ondeLa[chave]] = formatosDaqui[i];
      return;
    }
    ondeLa[chave] = cabecalhoLa.length;
    cabecalhoLa.push(cab);
    formatosLa.push(formatosDaqui[i]);
  });

  if (aba.getMaxColumns() < cabecalhoLa.length) {
    aba.insertColumnsAfter(aba.getMaxColumns(),
      cabecalhoLa.length - aba.getMaxColumns());
  }
  aba.getRange(1, 1, 1, cabecalhoLa.length).setNumberFormat('@')
    .setValues([cabecalhoLa]);

  var paraEscrever = linhas.map(function (linha) {
    var saida = cabecalhoLa.map(function () { return ''; });
    estrutura.cabecalhos.forEach(function (cab, i) {
      if (cab) saida[ondeLa[normalizarParaComparar_(cab)]] = linha[i];
    });
    return saida;
  });

  var inicio = Math.max(aba.getLastRow(), 1) + 1;
  garantirLinhasNaGrade_(aba, inicio + linhas.length - 1);
  var faixa = aba.getRange(inicio, 1, linhas.length, cabecalhoLa.length);
  faixa.setNumberFormats(paraEscrever.map(function () { return formatosLa; }));
  faixa.setValues(paraEscrever);

  // CONFERE antes de quem chamou apagar: relê os Ids que acabaram de ir.
  var iIdLa = ondeLa[normalizarParaComparar_(estrutura.cabecalhos[iId])];
  var lidos = aba.getRange(inicio, iIdLa + 1, linhas.length, 1).getValues();
  for (var i = 0; i < linhas.length; i++) {
    if (converterParaIdentificador_(lidos[i][0])
      !== converterParaIdentificador_(linhas[i][iId])) {
      throw new Error('A cópia para a planilha de arquivo não confere na linha '
        + (inicio + i) + ' da aba ' + nomeLa + '. Nada foi apagado daqui.');
    }
  }
}

/* ============================================================================
 * O HISTÓRICO DA BASE (Etapa 66)
 * ============================================================================
 * Achado da análise de 29/10: a planilha estava em metade do teto de 10 milhões
 * de células, e toda leitura fica mais lenta com ela cheia. Decisões do PO:
 *
 *   - sai o caso ENCERRADO (status marcado como Final em Configurações ›
 *     Ajustes) que entrou há MAIS DE 13 MESES (pela data do caso). A
 *     Produtividade oferece os últimos 12: nenhum número das telas muda. Caso
 *     aberto nunca sai, por mais antigo que seja;
 *   - vai para uma PLANILHA DE HISTÓRICO própria, uma aba por canal
 *     (HIST_BASE_RET...), e o Buscar Caso também procura lá;
 *   - botão "Arquivar agora" (com a senha) e acionador mensal, como a auditoria.
 *
 * COPIA, CONFERE, APAGA — nessa ordem, com a trava na mão. E roda duas vezes
 * sem estragar: o caso que já está no histórico (uma rodada que caiu entre
 * copiar e apagar) não é copiado de novo, só sai daqui. No máximo 5.000 casos
 * e 150 pedaços contínuos por canal por vez — cada pedaço é uma exclusão, e a
 * trava fica na mão enquanto isso (uns 15 segundos, no pior caso); o resto vai
 * na próxima, e a resposta diz quantos faltam.
 */
var RECC_CHAVE_DO_HISTORICO_DA_BASE = 'BASE.HISTORICO_ID';
var RECC_CHAVE_DO_ULTIMO_ARQUIVAMENTO_DA_BASE = 'BASE.ULTIMO_ARQUIVAMENTO';
var RECC_CHAVE_DO_QUANTO_FOI_ARQUIVADO_DA_BASE = 'BASE.QUANTO_FOI_ARQUIVADO';
const RECC_BATIMENTO_DO_ACIONADOR_DA_BASE = 'BASE.ACIONADOR_RODOU';
const RECC_MESES_QUE_A_BASE_GUARDA = 13;
const RECC_CASOS_ARQUIVADOS_POR_VEZ = 5000;
const RECC_PEDACOS_ARQUIVADOS_POR_VEZ = 150;
// Quanto tempo um arquivamento repete rodadas, soltando a trava entre uma e
// outra para quem estiver gravando passar: o botão volta em um minuto, o
// acionador da noite usa quatro (dos seis do Apps Script).
const RECC_SEGUNDOS_DO_ARQUIVAMENTO_PELO_BOTAO = 60;
const RECC_SEGUNDOS_DO_ARQUIVAMENTO_AGENDADO = 240;
const RECC_PREFIXO_DO_HISTORICO = 'HIST_';
// E a planilha das abas ANALISE_* (Etapa 66): vazia, elas ficam aqui.
var RECC_CHAVE_DA_PLANILHA_DAS_ANALISES = 'ANALISES.PLANILHA_ID';

/** Caso com a data ANTES deste dia (e encerrado) vai para o histórico. */
function limiteDoHistoricoDaBase_(agora) {
  return new Date(agora.getFullYear(), agora.getMonth() - RECC_MESES_QUE_A_BASE_GUARDA,
    agora.getDate());
}

/** O que a seção Estrutura mostra do histórico e da planilha das análises. */
function configuracaoDoArquivoDaBase() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  var ultimo = String(valorDaConfiguracao_(RECC_CHAVE_DO_ULTIMO_ARQUIVAMENTO_DA_BASE, '') || '');
  return {
    planilhaId: String(valorDaConfiguracao_(RECC_CHAVE_DO_HISTORICO_DA_BASE, '')).trim(),
    meses: RECC_MESES_QUE_A_BASE_GUARDA,
    ultimoEm: ultimo,
    ultimoQuantos: Number(valorDaConfiguracao_(RECC_CHAVE_DO_QUANTO_FOI_ARQUIVADO_DA_BASE, 0)) || 0,
    arquivariaAte: formatarData_(limiteDoHistoricoDaBase_(new Date()), 'dd/MM/yyyy'),
    planilhaDasAnalises: String(valorDaConfiguracao_(RECC_CHAVE_DA_PLANILHA_DAS_ANALISES, '')).trim()
  };
}

/** Aponta a planilha de histórico — ou desliga, com o Id em branco. Confere antes. */
function salvarHistoricoDaBase(planilhaId) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  exigirSenhaDeAdministrador_();
  var id = String(planilhaId || '').trim();
  if (id) abrirArquivoDaAuditoria_(id, 'de histórico da base');
  gravarConfiguracao_(RECC_CHAVE_DO_HISTORICO_DA_BASE, id);
  registrarAuditoria_('base.configurar', 'CONFIG', '', id ? 'histórico em ' + id : 'histórico desligado');
  return configuracaoDoArquivoDaBase();
}

/**
 * Aponta a planilha das análises. As abas ANALISE_* passam a ser escritas lá,
 * e cada uma SAI DAQUI quando for gerada de novo (o acionador das análises
 * leva todas na primeira noite). Quem aponta tabela dinâmica ou Power BI para
 * elas reaponta uma vez — está escrito na tela.
 */
function salvarPlanilhaDasAnalises(planilhaId) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  exigirSenhaDeAdministrador_();
  var id = String(planilhaId || '').trim();
  if (id) abrirArquivoDaAuditoria_(id, 'das análises');
  gravarConfiguracao_(RECC_CHAVE_DA_PLANILHA_DAS_ANALISES, id);
  planilhaDasAnalisesAberta = null;
  registrarAuditoria_('analise.planilha', 'CONFIG', '', id ? 'análises em ' + id : 'análises nesta planilha');
  return configuracaoDoArquivoDaBase();
}

/** O botão "Arquivar agora". Pede a senha: apaga linha da base. */
function arquivarBaseAgora() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  exigirSenhaDeAdministrador_();
  var resultado = arquivarBase_(new Date(), RECC_SEGUNDOS_DO_ARQUIVAMENTO_PELO_BOTAO);
  resultado.configuracao = configuracaoDoArquivoDaBase();
  return resultado;
}

/** Para o ACIONADOR DE TEMPO, mensal — criado no editor do Apps Script. */
function arquivarBaseAgendada() {
  try {
    PropertiesService.getScriptProperties()
      .setProperty(RECC_BATIMENTO_DO_ACIONADOR_DA_BASE, String(new Date().getTime()));
  } catch (erro) { /* o batimento é aviso, não pode impedir o arquivamento */ }
  var id = String(valorDaConfiguracao_(RECC_CHAVE_DO_HISTORICO_DA_BASE, '')).trim();
  if (!id) return { arquivou: false, motivo: 'sem planilha de histórico' };
  return arquivarBase_(new Date(), RECC_SEGUNDOS_DO_ARQUIVAMENTO_AGENDADO);
}

/**
 * O arquivamento: canal por canal, copia, confere, apaga — e repete enquanto
 * houver o que levar e couber nos `segundos` (sem eles, uma rodada só).
 */
function arquivarBase_(agora, segundos) {
  var id = String(valorDaConfiguracao_(RECC_CHAVE_DO_HISTORICO_DA_BASE, '')).trim();
  if (!id) throw new Error('Informe antes o Id da planilha de histórico da base.');
  var destino = abrirArquivoDaAuditoria_(id, 'de histórico da base');
  var limite = limiteDoHistoricoDaBase_(agora);
  var ate = new Date().getTime() + (Number(segundos) || 0) * 1000;
  var porCanal = {};
  var arquivados = 0;
  var faltam = 0;

  var canais = canaisVisiveis_().map(function (umCanal) {
    var canal = canalPeloId_(umCanal.id);
    var finais = {};
    situacoesDoCanal_(canal).forEach(function (situacao) {
      if (situacao.final) finais[situacao.chave] = true;
    });
    porCanal[canal.id] = { canal: canal.nome, arquivados: 0, faltam: 0 };
    if (!canal.colunaDaData || !canal.colunaDoStatus || !Object.keys(finais).length) {
      porCanal[canal.id].motivo = 'sem coluna de data, de status ou status Final';
      return null;
    }
    return { canal: canal, finais: finais };
  }).filter(function (um) { return um; });

  do {
    faltam = 0;
    canais.forEach(function (um) {
      var feito = arquivarUmCanal_(um.canal, um.finais, limite, destino);
      porCanal[um.canal.id].arquivados += feito.arquivados;
      porCanal[um.canal.id].faltam = feito.faltam;
      arquivados += feito.arquivados;
      faltam += feito.faltam;
    });
  } while (faltam > 0 && new Date().getTime() < ate);
  porCanal = Object.keys(porCanal).map(function (chave) { return porCanal[chave]; });

  var antesDe = formatarData_(limite, 'dd/MM/yyyy');
  gravarConfiguracao_(RECC_CHAVE_DO_ULTIMO_ARQUIVAMENTO_DA_BASE,
    formatarData_(agora, 'dd/MM/yyyy HH:mm'));
  gravarConfiguracao_(RECC_CHAVE_DO_QUANTO_FOI_ARQUIVADO_DA_BASE, String(arquivados));
  registrarAuditoria_('base.arquivar', 'BASE', '', arquivados + ' caso(s) encerrados de antes de '
    + antesDe + ' → ' + id + (faltam ? ' · faltam ' + faltam : ''));
  return { arquivados: arquivados, faltam: faltam, ate: antesDe, porCanal: porCanal };
}

function arquivarUmCanal_(canal, finais, limite, destino) {
  var trava = LockService.getScriptLock();
  if (!esperarATrava_(trava, 30000)) {
    throw new Error('A planilha está ocupada com outra gravação. Tente de novo.');
  }
  try {
    esquecerEstruturaLida_(canal.aba);
    var estrutura = estruturaDaAba_(canal.aba, true);
    var total = quantidadeDeRegistros_(estrutura);
    if (total <= 0) return { arquivados: 0, faltam: 0 };
    var iData = exigirPosicaoDaColuna_(estrutura, canal.colunaDaData);
    var iStatus = exigirPosicaoDaColuna_(estrutura, canal.colunaDoStatus);
    var iId = exigirPosicaoDaColuna_(estrutura, 'Id');
    var largura = estrutura.cabecalhos.length;
    var coluna = function (i) {
      return estrutura.aba.getRange(2, i + 1, total, 1).getValues()
        .map(function (linha) { return linha[0]; });
    };
    var datas = coluna(iData);
    var status = coluna(iStatus);

    var linhas = [];
    for (var k = 0; k < total; k++) {
      var quando = converterParaData_(datas[k]);
      if (quando && quando.getTime() < limite.getTime()
        && finais[normalizarParaComparar_(status[k])]) linhas.push(k + 2);
    }
    if (!linhas.length) return { arquivados: 0, faltam: 0 };
    var todas = linhas.length;
    var corridas = corridasDeLinhas_(linhas).slice(0, RECC_PEDACOS_ARQUIVADOS_POR_VEZ);
    linhas = [];
    corridas.forEach(function (corrida) {
      for (var n = corrida.inicio; n <= corrida.fim; n++) linhas.push(n);
    });
    if (linhas.length > RECC_CASOS_ARQUIVADOS_POR_VEZ) {
      linhas = linhas.slice(0, RECC_CASOS_ARQUIVADOS_POR_VEZ);
      corridas = corridasDeLinhas_(linhas);
    }
    var faltam = todas - linhas.length;

    // As linhas inteiras, como estão — lidas em blocos (um buraco pequeno é
    // lido junto: sai mais barato que outra ida).
    var porLinha = {};
    blocosDeLinhas_(linhas).forEach(function (bloco) {
      estrutura.aba.getRange(bloco.inicio, 1, bloco.fim - bloco.inicio + 1, largura).getValues()
        .forEach(function (valoresDaLinha, k) { porLinha[bloco.inicio + k] = valoresDaLinha; });
    });
    var valores = linhas.map(function (n) { return porLinha[n]; });

    // Rodar duas vezes não estraga: o que já está lá não vai de novo.
    var nomeLa = RECC_PREFIXO_DO_HISTORICO + canal.aba;
    var jaLa = idsQueJaEstaoLa_(destino, nomeLa, estrutura.cabecalhos[iId]);
    var novas = valores.filter(function (linha) {
      return !jaLa[converterParaIdentificador_(linha[iId])];
    });
    if (novas.length) copiarParaOArquivo_(destino, estrutura, novas, iId, nomeLa);

    // Apaga de baixo para cima: apagar em cima subiria as linhas de baixo.
    garantirLinhasNaGrade_(estrutura.aba, total + 2);
    corridas.slice().reverse().forEach(function (corrida) {
      estrutura.aba.deleteRows(corrida.inicio, corrida.fim - corrida.inicio + 1);
    });
    esquecerEstruturaLida_(canal.aba);
    return { arquivados: linhas.length, faltam: faltam };
  } finally {
    trava.releaseLock();
  }
}

/** As linhas, em corridas EXATAMENTE contínuas: [{ inicio, fim }]. */
function corridasDeLinhas_(numerosDeLinha) {
  var corridas = [];
  numerosDeLinha.slice().sort(function (um, outro) { return um - outro; })
    .forEach(function (linha) {
      var ultima = corridas[corridas.length - 1];
      if (ultima && linha === ultima.fim + 1) ultima.fim = linha;
      else corridas.push({ inicio: linha, fim: linha });
    });
  return corridas;
}

/** Os Ids que a aba do histórico já tem: { id: true }. */
function idsQueJaEstaoLa_(destino, nomeLa, cabecalhoDoId) {
  var aba = destino.getSheetByName(nomeLa);
  if (!aba || aba.getLastRow() < 2) return {};
  var cabecalhos = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0];
  var onde = -1;
  cabecalhos.forEach(function (cabecalho, i) {
    if (normalizarParaComparar_(cabecalho) === normalizarParaComparar_(cabecalhoDoId)) onde = i;
  });
  if (onde < 0) return {};
  var ids = {};
  aba.getRange(2, onde + 1, aba.getLastRow() - 1, 1).getValues().forEach(function (linha) {
    var id = converterParaIdentificador_(linha[0]);
    if (id) ids[id] = true;
  });
  return ids;
}

/* ############################################################################
   #
   #  SEÇÃO 2 de 2 · AS ABAS ANALISE_* QUE O SISTEMA GERA
   #
   ############################################################################ */

/**
 * As abas ANALISE_* que o sistema gera
 * ============================================================================
 * O pedido: *"permitir criar uma aba exclusiva que irá criar uma aba no
 * planilhas para análise de dados."*
 *
 * O administrador monta uma RECEITA — canal, colunas, filtros, período — e o
 * sistema escreve o resultado numa aba nova, chamada `ANALISE_<Nome>`, pronta
 * para tabela dinâmica ou para o Power BI apontar.
 *
 * ---------------------------------------------------------------------------
 * TRÊS DECISÕES QUE VALEM ESTAR ESCRITAS
 * ---------------------------------------------------------------------------
 *
 * 1. É UM RETRATO, E NÃO UMA FÓRMULA. A aba recebe VALORES gravados de uma
 *    vez. Poderia ser uma aba de `=FILTER(...)`, e seria "sempre atualizada" —
 *    mas uma fórmula que varre 30 mil linhas recalcula a cada abertura da
 *    planilha, e com três abas dessas a planilha inteira fica lenta para todo
 *    mundo, o dia todo. Retrato é estável: pesa uma vez, quando alguém pede.
 *
 * 2. SÓ ESCREVE EM ABA COM O PREFIXO `ANALISE_`. É a trava mais importante
 *    deste arquivo. Uma análise chamada "BASE_RET" apagaria a base de
 *    produção — e nenhuma outra proteção do sistema pegaria isso, porque
 *    apagar seria exatamente o que o código se propôs a fazer.
 *
 * 3. REGERAR PEDE SENHA; CRIAR PELA PRIMEIRA VEZ, NÃO. Criar uma aba nova não
 *    destrói nada. Regerar apaga o retrato anterior — e quem tinha uma tabela
 *    dinâmica apontada para ele vê os números mudarem embaixo dela.
 *
 * ---------------------------------------------------------------------------
 * A ABA GERADA NÃO ESTÁ NO CONTRATO
 * ---------------------------------------------------------------------------
 * `conferirEstrutura_` não reclama dela, e o instalador não a cria. É saída,
 * não é base: pode ser apagada à mão a qualquer momento, e a próxima geração
 * a refaz. A RECEITA é que está no contrato, na aba `ANALISES`.
 * ============================================================================
 */

/** O prefixo obrigatório. Nenhuma aba sem ele é escrita por este arquivo. */
var RECC_PREFIXO_DA_ANALISE = 'ANALISE_';

/**
 * Teto de linhas por aba gerada.
 *
 * Não é medo de dado: é o teto de 10 milhões de células da planilha. Uma
 * análise de 50 mil linhas por 39 colunas são 1,95 milhão de células — um
 * quinto do orçamento inteiro numa aba só, que é saída e não base.
 */
var RECC_MAXIMO_DA_ANALISE = 50000;

// ============================================================================
// A RECEITA
// ============================================================================

/**
 * Traduz a linha da aba ANALISES para o formato que a tela usa.
 *
 * Vem junto o estado da aba GERADA — existe? quantas linhas? de quando? —
 * porque é isso que a tela precisa mostrar, e é o que separa "a análise está
 * configurada" de "a análise está pronta para usar".
 */
function analiseDaLinha_(linha, canais) {
  var canal = canais.filter(function (uma) {
    return String(uma.id) === String(linha.CanalId);
  })[0];

  var nomeDaAba = nomeDaAbaDeAnalise_(linha.Nome);
  var aba = null;
  try {
    aba = nomeDaAba ? planilhaDasAnalises_().getSheetByName(nomeDaAba) : null;
  } catch (erro) { aba = null; }   // a planilha das análises não abriu: "não gerada"

  return {
    id: linha.__id,
    nome: String(linha.Nome || ''),
    descricao: String(linha.Descricao || ''),
    canalId: String(linha.CanalId || ''),
    canalNome: canal ? canal.nome : '(canal desligada)',
    colunas: separarPorVirgula_(linha.Colunas),
    filtros: lerFiltrosEscritos_(linha.Filtros),
    dias: Number(linha.Dias) || 0,
    ordem: Number(linha.Ordem) || 0,
    ativo: normalizarParaComparar_(linha.Ativo) === 'sim',
    aba: nomeDaAba,
    abaExiste: !!aba,
    geradaEm: linha.GeradaEm
      ? formatarData_(new Date(linha.GeradaEm), 'dd/MM/yyyy HH:mm')
      : '',
    linhasGeradas: Number(linha.Linhas) || 0
  };
}

/** O nome da aba de uma análise. Vazio se o nome não serve. */
function nomeDaAbaDeAnalise_(nome) {
  var limpo = String(nome || '').trim();
  if (!limpo) return '';
  return RECC_PREFIXO_DA_ANALISE + limpo;
}

/** 'a, b , c' → ['a', 'b', 'c']. Pedaço vazio some. */
function separarPorVirgula_(texto) {
  return String(texto || '')
    .split(',')
    .map(function (pedaco) { return pedaco.trim(); })
    .filter(function (pedaco) { return pedaco.length > 0; });
}

/**
 * 'Status=Pendente; Canal=Chat' → [{ coluna: 'Status', valor: 'Pendente' }, …]
 *
 * Pedaço sem '=' é ignorado em silêncio, e é o único silêncio deste arquivo:
 * quem grava o filtro é a tela, com seletores — o texto solto só existe para
 * quem editar a aba ANALISES na mão, e aí meio filtro é melhor que nenhum.
 */
function lerFiltrosEscritos_(texto) {
  return String(texto || '')
    .split(';')
    .map(function (pedaco) {
      var corte = pedaco.indexOf('=');
      if (corte < 0) return null;
      return {
        coluna: pedaco.substring(0, corte).trim(),
        valor: pedaco.substring(corte + 1).trim()
      };
    })
    .filter(function (filtro) { return filtro && filtro.coluna; });
}

/** O caminho de volta: a lista de filtros vira o texto que a aba guarda. */
function escreverFiltros_(filtros) {
  return (filtros || [])
    .filter(function (filtro) {
      return filtro && String(filtro.coluna || '').trim();
    })
    .map(function (filtro) {
      return String(filtro.coluna).trim() + '=' + String(filtro.valor || '').trim();
    })
    .join(';');
}

// ============================================================================
// O QUE A TELA CHAMA
// ============================================================================

/** Todas as análises montadas, com o estado da aba de cada uma. */
function listarAnalises() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var canais = canaisVisiveis_();
  return lerRegistros_('ANALISES')
    .map(function (linha) { return analiseDaLinha_(linha, canais); })
    .sort(function (uma, outra) { return uma.ordem - outra.ordem; });
}

/**
 * O que a tela oferece para montar uma análise: os canais, e de cada uma as
 * colunas e os filtros possíveis.
 *
 * Sai da estrutura da planilha, e não de uma lista escrita aqui: coluna nova
 * na base aparece como opção sozinha, no dia seguinte.
 */
function opcoesDeAnalise() {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);

  return {
    maximo: RECC_MAXIMO_DA_ANALISE,
    prefixo: RECC_PREFIXO_DA_ANALISE,
    canais: canaisQueEuVejo_(quem).map(function (canal) {
      var estrutura = estruturaDaAba_(canal.aba);
      return {
        id: canal.id,
        nome: canal.nome,
        aba: canal.aba,
        temColunaDeData: !!canal.colunaDaData,
        colunaDaData: canal.colunaDaData || '',
        // As de controle ficam de fora da escolha: são do sistema, e numa
        // tabela dinâmica só atrapalham. A geração acrescenta o que precisa.
        colunas: estrutura.cabecalhos.filter(function (cabecalho) {
          return String(cabecalho).charAt(0) !== '_';
        }),
        filtros: filtrosPossiveisDaAnalise_(canal)
      };
    })
  };
}

/**
 * Os campos do canal que dão para usar como filtro: os que já são lista.
 *
 * Não é `filtrosDoCanal_`, do Trabalho, por um motivo só: lá o teto é QUATRO,
 * porque cinco caixas de seleção em cima da fila viram uma parede. Aqui não há
 * parede — escolhe-se um filtro por vez, num formulário —, e cortar em quatro
 * deixaria de fora justamente o campo pelo qual alguém quer recortar.
 */
function filtrosPossiveisDaAnalise_(canal) {
  var achados = [];
  camposAtivosDoCanal_(canal.id).forEach(function (campo) {
    // Sem quem: aqui só interessam os SELETORES e as opções deles, para
    // montar um filtro. Valor padrão e trava por cargo são coisas do
    // formulário de cadastro, e não de uma receita de análise.
    var descricao = campoParaATela_(campo, canal.id, RECC_VISIBILIDADE.EDICAO, null);
    if (descricao.tipo !== 'seletor' || !descricao.opcoes.length) return;
    achados.push({
      cabecalho: descricao.cabecalho,
      rotulo: descricao.rotulo,
      opcoes: descricao.opcoes
    });
  });
  return achados;
}

/**
 * Cria ou altera uma receita de análise. Não gera nada — quem gera é
 * `gerarAnalise`.
 *
 * Salvar e gerar são separados de propósito: montar a receita é ajuste, e
 * ajuste não pode custar trinta segundos de espera a cada campo mexido.
 */
function salvarAnalise(dados) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);

  var nome = String(dados.nome || '').trim();
  conferirNomeDaAnalise_(nome);

  var canal = canalQueEuPossoVer_(dados.canalId, quem);
  var estrutura = estruturaDaAba_(canal.aba);

  var colunas = separarPorVirgula_(dados.colunas);
  colunas.forEach(function (cabecalho) {
    if (posicaoDaColuna_(estrutura, cabecalho) < 0) {
      throw new Error('O canal ' + canal.nome + ' não tem a coluna "' + cabecalho
        + '". As colunas dela são: ' + estrutura.cabecalhos.join(', ') + '.');
    }
  });

  var filtros = dados.filtros || [];
  filtros.forEach(function (filtro) {
    if (posicaoDaColuna_(estrutura, filtro.coluna) < 0) {
      throw new Error('Não dá para filtrar por "' + filtro.coluna
        + '": o canal ' + canal.nome + ' não tem essa coluna.');
    }
  });

  var id = converterParaIdentificador_(dados.id);
  var repetida = lerRegistros_('ANALISES').filter(function (linha) {
    return normalizarParaComparar_(linha.Nome) === normalizarParaComparar_(nome)
      && converterParaIdentificador_(linha.Id) !== id;
  })[0];
  if (repetida) {
    throw new Error('Já existe uma análise chamada "' + nome + '". Duas com o '
      + 'mesmo nome escreveriam na mesma aba, e a segunda apagaria a primeira.');
  }

  var campos = {
    Nome: nome,
    Descricao: String(dados.descricao || '').trim(),
    CanalId: canal.id,
    Colunas: colunas.join(','),
    Filtros: escreverFiltros_(filtros),
    Dias: Math.max(0, Number(dados.dias) || 0),
    Ordem: Number(dados.ordem) || 0,
    Ativo: dados.ativo === false ? false : true
  };

  if (id) {
    atualizarRegistro_('ANALISES', id, campos);
    registrarAuditoria_('analise.editar', 'ANALISES', id, nome);
    return id;
  }
  var criada = inserirRegistro_('ANALISES', campos);
  registrarAuditoria_('analise.criar', 'ANALISES', criada.__id, nome);
  return criada.__id;
}

/**
 * O nome vira nome de aba, e nome de aba tem regra.
 *
 * Espaço, acento e pontuação funcionariam na aba, mas obrigam a citá-la entre
 * aspas simples em toda fórmula — `='ANALISE_Ret Vida'!A1` — e é o tipo de
 * detalhe que ninguém lembra na hora de montar a tabela dinâmica.
 */
function conferirNomeDaAnalise_(nome) {
  if (!nome) throw new Error('Dê um nome à análise. Ele vira o nome da aba.');
  if (!/^[A-Za-z0-9_]+$/.test(nome)) {
    throw new Error('O nome "' + nome + '" tem caractere que complica na '
      + 'planilha. Use só letras sem acento, números e _ — o nome vira o nome '
      + 'da aba, e aba com espaço ou acento precisa de aspas em toda fórmula.');
  }
  if (nome.length > 40) {
    throw new Error('O nome tem ' + nome.length + ' caracteres, e o limite é '
      + '40 — com o prefixo ANALISE_ a aba não pode passar de 50.');
  }
}

/** Tira a análise da tela. A linha e a aba gerada permanecem. */
function ocultarAnalise(idDaAnalise) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var alvo = converterParaIdentificador_(idDaAnalise);
  var atual = buscarRegistros_('ANALISES', 'Id', alvo, 1)[0];
  if (!atual) throw new Error('Esta análise não existe.');

  ocultarRegistro_('ANALISES', alvo, quem.usuario.Id);
  registrarAuditoria_('analise.ocultar', 'ANALISES', alvo, String(atual.Nome));
  return true;
}

// ============================================================================
// OS SINALIZADORES
// ============================================================================

/*
 * Os sinalizadores de prazo — RET, Mesa e o VG, que ainda não definiu.
 *
 * Pedido do PO: "devo conseguir ajustar na aba de configurações", numa seção
 * própria, "Sinalizadores". Cada linha da aba SINALIZADORES é um sinalizador
 * de um canal; o que ele faz está em Indicadores.gs. Ajustar prazo, margem do
 * amarelo ou a coluna de onde se conta é conteúdo — pede a permissão de
 * configurar, e não a senha de administrador: não mexe em estrutura nenhuma.
 */

/** Todos os sinalizadores, com o nome do canal e a regra por extenso. */
function listarSinalizadores() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  if (!planilhaAtiva_().getSheetByName('SINALIZADORES')) return [];

  var nomes = {};
  canaisVisiveis_().forEach(function (canal) {
    nomes[converterParaIdentificador_(canal.id)] = canal.nome;
  });
  return lerRegistros_('SINALIZADORES')
    .map(function (linha) {
      var sinalizador = sinalizadorDaLinha_(linha);
      sinalizador.canalNome = nomes[sinalizador.canalId] || '(canal que não existe mais)';
      sinalizador.regra = regraDoSinalizador_(sinalizador);
      return sinalizador;
    })
    .sort(function (um, outro) {
      return um.canalNome.localeCompare(outro.canalNome) || um.ordem - outro.ordem;
    });
}

/**
 * O que a tela oferece para montar um sinalizador: os canais e, de cada um, as
 * colunas que dão para escolher — todas, só as de data e só as de hora.
 *
 * Sai da estrutura da planilha: coluna nova na base aparece como opção sozinha.
 */
function opcoesDeSinalizador() {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);

  return {
    // Falso numa planilha que ainda não rodou atualizarPGO(): a tela explica o
    // que fazer, em vez de oferecer um formulário que não tem onde gravar.
    abaExiste: !!planilhaAtiva_().getSheetByName('SINALIZADORES'),
    expedientePadrao: RECC_EXPEDIENTE_PADRAO,
    canais: canaisQueEuVejo_(quem).map(function (canal) {
      var estrutura = estruturaDaAba_(canal.aba);
      var colunas = [];
      var deData = [];
      var deHora = [];
      estrutura.cabecalhos.forEach(function (cabecalho, i) {
        if (!cabecalho || cabecalho.charAt(0) === '_') return;
        colunas.push(cabecalho);
        var tipo = estrutura.tipos[i];
        if (tipo === RECC_TIPO_DE_DADO.DATA || tipo === RECC_TIPO_DE_DADO.DATA_HORA) {
          deData.push(cabecalho);
        }
        if (tipo === RECC_TIPO_DE_DADO.HORA) deHora.push(cabecalho);
      });
      // As colunas que são campo com lista de opções, com as opções: é com elas
      // que a tela monta os valores da condição de parada.
      var comLista = {};
      lerRegistros_('CAMPOS').forEach(function (campo) {
        if (String(campo.Aba) !== canal.aba) return;
        var opcoes = opcoesDoCampo_(lerConfiguracaoDoCampo_(campo), canal.id)
          .map(function (opcao) { return opcao.valor; });
        if (opcoes.length) comLista[String(campo.Cabecalho)] = opcoes;
      });
      return {
        id: canal.id, nome: canal.nome, aba: canal.aba,
        colunaDaData: canal.colunaDaData || '',
        colunas: colunas, colunasDeData: deData, colunasDeHora: deHora,
        situacoes: situacoesDoCanal_(canal).map(function (uma) { return uma.gravadoComo; }),
        colunasComLista: comLista
      };
    })
  };
}

/** Cria ou altera um sinalizador. */
function salvarSinalizador(dados) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);
  dados = dadosDaTela_(dados);
  if (!planilhaAtiva_().getSheetByName('SINALIZADORES')) {
    throw new Error('A aba SINALIZADORES ainda não existe nesta planilha. '
      + 'Rode atualizarPGO() no editor do Apps Script.');
  }

  if (posicaoDaColuna_(estruturaDaAba_('SINALIZADORES'), 'StatusComCondicao') < 0) {
    throw new Error('A aba SINALIZADORES desta planilha ainda não tem as colunas da '
      + 'condição de parada. Rode atualizarPGO() no editor do Apps Script.');
  }

  var nome = String(dados.nome || '').trim();
  if (!nome) throw new Error('Dê um nome ao sinalizador: é ele que aparece no selo.');
  if (nome.length > 40) {
    throw new Error('O nome tem ' + nome.length + ' caracteres, e o limite é 40 — '
      + 'o selo fica embaixo da situação, numa coluna estreita.');
  }

  var canal = canalQueEuPossoVer_(dados.canalId, quem);
  var estrutura = estruturaDaAba_(canal.aba);

  var prazo = Number(String(dados.prazo === undefined ? 0 : dados.prazo).replace(',', '.'));
  var aviso = Number(String(dados.aviso === undefined ? 0 : dados.aviso).replace(',', '.'));
  if (!isFinite(prazo) || prazo < 0 || !isFinite(aviso) || aviso < 0) {
    throw new Error('Prazo e aviso são números, como 3 ou 48. Zero no prazo desliga.');
  }
  var ligado = dados.ativo === false ? false : true;
  if (ligado && prazo <= 0) {
    throw new Error('Um sinalizador ligado precisa de prazo maior que zero — com '
      + 'zero ele não sinaliza nada. Defina o prazo, ou deixe-o desligado.');
  }
  // O aviso só importa com prazo: o VG nasce desligado, com prazo zero.
  if (prazo > 0 && aviso >= prazo) {
    throw new Error('O amarelo acende quando faltam ' + aviso + ' para o prazo '
      + 'acabar, mas o prazo todo é ' + prazo + ': o caso já nasceria amarelo. '
      + 'Use um aviso menor que o prazo.');
  }

  var unidade = normalizarParaComparar_(dados.unidade).indexOf('hora') === 0 ? 'horas' : 'dias';

  // As colunas precisam existir — e a de data precisa ser de data, a de hora
  // de hora. Conferir o tipo evita o sinalizador que "funciona" e nunca conta,
  // porque aponta para uma coluna de texto.
  var quandoVale = String(dados.colunaQueLiga || '').trim();
  var colunaDaData = String(dados.colunaDaData || '').trim();
  var colunaDaHora = String(dados.colunaDaHora || '').trim();
  [quandoVale, colunaDaData, colunaDaHora].forEach(function (coluna) {
    conferirQueAColunaExiste_(estrutura, coluna, canal.aba);
  });
  function tipoDe(coluna) { return estrutura.tipos[posicaoDaColuna_(estrutura, coluna)]; }
  if (colunaDaData && tipoDe(colunaDaData) !== RECC_TIPO_DE_DADO.DATA
    && tipoDe(colunaDaData) !== RECC_TIPO_DE_DADO.DATA_HORA) {
    throw new Error('"' + colunaDaData + '" não é uma coluna de data, e é de uma data '
      + 'que o prazo começa a contar.');
  }
  if (colunaDaHora && tipoDe(colunaDaHora) !== RECC_TIPO_DE_DADO.HORA) {
    throw new Error('"' + colunaDaHora + '" não é uma coluna de hora.');
  }

  /*
   * A CONDIÇÃO DE PARADA — "este status só encerra o prazo quando esta coluna
   * tiver um destes valores". Os quatro juntos, ou nenhum: metade da regra não
   * para nada e não avisa. Cada parte é conferida, porque um valor com a
   * digitação errada nunca encerraria o prazo, e o caso ficaria vermelho para
   * sempre sem ninguém entender por quê.
   */
  // Pedido sem NENHUM dos quatro campos da condição vem de uma tela antiga, de
  // antes de eles existirem: ela não está pedindo para tirar a condição, só não
  // sabe dela. Salvar assim mantém a que o sinalizador já tem.
  var idDoSinalizador = converterParaIdentificador_(dados.id);
  var existente = idDoSinalizador
    ? buscarRegistros_('SINALIZADORES', 'Id', idDoSinalizador, 1)[0] : null;
  var semCondicaoNoPedido = ['statusComCondicao', 'colunaDaCondicao', 'valoresDaCondicao',
    'colunaDaDataDaCondicao'].every(function (chave) { return dados[chave] === undefined; });
  var condicao = semCondicaoNoPedido && existente
    ? { status: String(existente.StatusComCondicao || ''),
      coluna: String(existente.ColunaDaCondicao || ''),
      valores: valoresDaCondicaoDoSinalizador_(existente.ValoresDaCondicao),
      data: String(existente.ColunaDaDataDaCondicao || '') }
    : conferirACondicaoDeParada_(canal, estrutura, dados);

  // O expediente: em branco vale o padrão; preenchido, tem de ser legível e
  // terminar depois de começar.
  var inicio = horaDoExpediente_(dados.inicioDoExpediente) || RECC_EXPEDIENTE_PADRAO.abre;
  var fim = horaDoExpediente_(dados.fimDoExpediente) || RECC_EXPEDIENTE_PADRAO.fecha;
  if (String(dados.inicioDoExpediente || '').trim() && !horaDoExpediente_(dados.inicioDoExpediente)
    || String(dados.fimDoExpediente || '').trim() && !horaDoExpediente_(dados.fimDoExpediente)) {
    throw new Error('O expediente é em horas, como 08:15 e 18:30.');
  }
  if (minutosDaHoraDoExpediente_(inicio) >= minutosDaHoraDoExpediente_(fim)) {
    throw new Error('O expediente termina antes de começar: ' + inicio + ' até ' + fim + '.');
  }

  var id = converterParaIdentificador_(dados.id);
  var repetido = lerRegistros_('SINALIZADORES').filter(function (linha) {
    return converterParaIdentificador_(linha.CanalId) === converterParaIdentificador_(canal.id)
      && normalizarParaComparar_(linha.Nome) === normalizarParaComparar_(nome)
      && converterParaIdentificador_(linha.Id) !== id;
  })[0];
  if (repetido) {
    throw new Error('O canal ' + canal.nome + ' já tem um sinalizador chamado "' + nome
      + '". Dois com o mesmo nome apareceriam iguais embaixo da situação.');
  }

  var campos = {
    CanalId: canal.id, Nome: nome, Prazo: prazo, Unidade: unidade,
    AvisoFaltando: aviso, ColunaQueLiga: quandoVale, ColunaDaData: colunaDaData,
    ColunaDaHora: colunaDaHora, InicioDoExpediente: inicio, FimDoExpediente: fim,
    Ordem: Number(dados.ordem) || 0, Ativo: ligado,
    StatusComCondicao: condicao.status, ColunaDaCondicao: condicao.coluna,
    ValoresDaCondicao: condicao.valores.join('; '),
    ColunaDaDataDaCondicao: condicao.data
  };

  if (id) {
    atualizarRegistro_('SINALIZADORES', id, campos);
    registrarAuditoria_('sinalizador.editar', 'SINALIZADORES', id, canal.nome + ': ' + nome);
    return id;
  }
  var criado = inserirRegistro_('SINALIZADORES', campos);
  registrarAuditoria_('sinalizador.criar', 'SINALIZADORES', criado.__id,
    canal.nome + ': ' + nome);
  return criado.__id;
}

/**
 * Confere a condição de parada que a tela mandou e devolve a que vai ser
 * guardada: { status, coluna, valores, data } — tudo vazio quando não há.
 *
 * O status é conferido contra os do canal, e escrito como o canal o grava; a
 * coluna precisa existir; a data precisa ser de data e hora (a hora em que o
 * prazo parou conta, e uma data sem hora pararia sempre na abertura do dia);
 * e os valores, quando a coluna é um campo com lista, precisam ser opções
 * dela — escritos como a lista os escreve.
 */
function conferirACondicaoDeParada_(canal, estrutura, dados) {
  var vazio = { status: '', coluna: '', valores: [], data: '' };
  var status = String(dados.statusComCondicao || '').trim();
  var coluna = String(dados.colunaDaCondicao || '').trim();
  var data = String(dados.colunaDaDataDaCondicao || '').trim();
  var valores = (Array.isArray(dados.valoresDaCondicao) ? dados.valoresDaCondicao
    : String(dados.valoresDaCondicao || '').split(';'))
    .map(function (valor) { return String(valor).trim(); })
    .filter(function (valor) { return valor !== ''; });

  if (!status && !coluna && !data && !valores.length) return vazio;
  if (!status || !coluna || !data || !valores.length) {
    throw new Error('A condição de parada pede os quatro: o status, a coluna, os '
      + 'valores e a coluna da data. Preencha todos, ou deixe todos em branco.');
  }

  var situacoes = situacoesDoCanal_(canal);
  var doStatus = situacoes.filter(function (uma) {
    return condicaoBate_({ valores: [uma.gravadoComo] }, status);
  })[0];
  if (!doStatus) {
    throw new Error('O status "' + status + '" não existe no canal ' + canal.nome
      + '. Os status são: ' + situacoes.map(function (uma) { return uma.gravadoComo; }).join(', ') + '.');
  }

  conferirQueAColunaExiste_(estrutura, coluna, canal.aba);
  conferirQueAColunaExiste_(estrutura, data, canal.aba);
  if (estrutura.tipos[posicaoDaColuna_(estrutura, data)] !== RECC_TIPO_DE_DADO.DATA_HORA) {
    throw new Error('"' + data + '" não é uma coluna de data e hora. É nela que o '
      + 'sistema anota QUANDO a condição passou a valer.');
  }

  var campo = lerRegistros_('CAMPOS').filter(function (outro) {
    return String(outro.Aba) === canal.aba
      && normalizarParaComparar_(outro.Cabecalho) === normalizarParaComparar_(coluna);
  })[0];
  var opcoes = campo ? opcoesDoCampo_(lerConfiguracaoDoCampo_(campo), canal.id)
    .map(function (opcao) { return opcao.valor; }) : [];
  var certos = valores.map(function (valor) {
    if (!opcoes.length) return valor;
    var achada = opcoes.filter(function (opcao) {
      return condicaoBate_({ valores: [opcao] }, valor);
    })[0];
    if (achada === undefined) {
      throw new Error('"' + valor + '" não é uma opção de "' + coluna + '". As opções são: '
        + opcoes.join(', ') + '.');
    }
    return achada;
  });

  return { status: doStatus.gravadoComo, coluna: coluna, valores: certos, data: data };
}

/** Tira o sinalizador da tela e do selo. A linha permanece na planilha. */
function ocultarSinalizador(idDoSinalizador) {
  var quem = exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var alvo = converterParaIdentificador_(idDoSinalizador);
  var atual = buscarRegistros_('SINALIZADORES', 'Id', alvo, 1)[0];
  if (!atual) throw new Error('Este sinalizador não existe.');

  ocultarRegistro_('SINALIZADORES', alvo, quem.usuario.Id);
  registrarAuditoria_('sinalizador.ocultar', 'SINALIZADORES', alvo, String(atual.Nome));
  return true;
}

// ============================================================================
// A GERAÇÃO
// ============================================================================

/**
 * Escreve a aba `ANALISE_<Nome>`.
 *
 * Pede senha de administrador quando a aba JÁ EXISTE: regerar apaga o retrato
 * anterior, e quem tinha uma tabela dinâmica apontada para ele vê os números
 * mudarem embaixo dela. Criar pela primeira vez não destrói nada, e por isso
 * não pede.
 */
function gerarAnalise(idDaAnalise) {
  var quem = exigirPermissao_(RECC_ACOES.ESTRUTURA);

  var alvo = converterParaIdentificador_(idDaAnalise);
  var linha = buscarRegistros_('ANALISES', 'Id', alvo, 1)[0];
  if (!linha) throw new Error('Esta análise não existe.');

  var receita = analiseDaLinha_(linha, canaisVisiveis_());
  if (!receita.ativo) {
    throw new Error('A análise "' + receita.nome + '" está desligada. '
      + 'Ligue-a antes de gerar.');
  }
  if (receita.abaExiste) exigirSenhaDeAdministrador_();

  var canal = canalQueEuPossoVer_(receita.canalId, quem);
  var conteudo = montarConteudoDaAnalise_(receita, canal);

  escreverAbaDeAnalise_(receita.aba, conteudo.cabecalhos, conteudo.linhas);

  atualizarRegistro_('ANALISES', alvo, {
    GeradaEm: new Date(),
    GeradaPor: quem.usuario.Id,
    Linhas: conteudo.linhas.length
  });
  registrarAuditoria_('analise.gerar', 'ANALISES', alvo,
    receita.aba + ': ' + conteudo.linhas.length + ' linha(s)');

  return {
    nome: receita.nome,
    aba: receita.aba,
    linhas: conteudo.linhas.length,
    colunas: conteudo.cabecalhos.length,
    truncada: conteudo.truncada
  };
}

/**
 * Os dados da análise, já filtrados e recortados nas colunas escolhidas.
 *
 * O ALCANCE DE QUEM GERA NÃO SE APLICA AQUI, e é decisão, não esquecimento.
 * Dois motivos:
 *
 * 1. A aba gerada mora na MESMA planilha que a base. Quem consegue abrir
 *    ANALISE_Diamante consegue abrir BASE_RET ao lado — recortar por alcance
 *    não esconderia nada de ninguém, só deixaria a análise incompleta.
 * 2. O gatilho de horário roda sem ninguém logado. Se o recorte dependesse de
 *    quem gerou, a MESMA análise teria conteúdos diferentes conforme o botão
 *    ou o horário a tivesse gerado — e ninguém saberia qual dos dois está na
 *    aba naquele momento.
 *
 * Quem pode gerar é controlado onde tem de ser: `gerarAnalise` exige a
 * permissão de estrutura.
 */
function montarConteudoDaAnalise_(receita, canal) {
  var estrutura = estruturaDaAba_(canal.aba);

  var cabecalhos = receita.colunas.length
    ? receita.colunas
    : estrutura.cabecalhos.filter(function (cabecalho) {
      return String(cabecalho).charAt(0) !== '_';
    });

  var registros = lerRegistros_(canal.aba);

  if (receita.dias > 0) {
    registros = filtrarPeloPeriodo_(registros, canal, receita.dias, 0);
  }

  receita.filtros.forEach(function (filtro) {
    var procurado = normalizarParaComparar_(filtro.valor);
    registros = registros.filter(function (registro) {
      return normalizarParaComparar_(registro[filtro.coluna]) === procurado;
    });
  });

  var truncada = registros.length > RECC_MAXIMO_DA_ANALISE;
  if (truncada) registros = registros.slice(0, RECC_MAXIMO_DA_ANALISE);

  var linhas = registros.map(function (registro) {
    return cabecalhos.map(function (cabecalho) {
      var valor = registro[cabecalho];
      return valor === undefined || valor === null ? '' : valor;
    });
  });

  return { cabecalhos: cabecalhos, linhas: linhas, truncada: truncada };
}

/**
 * Escreve a aba, do zero.
 *
 * A TRAVA: recusa qualquer nome que não comece com `ANALISE_`. É a única
 * proteção que separa esta função de um apagador de base — e por isso ela é a
 * primeira linha, antes de qualquer outra coisa.
 *
 * A aba é REAPROVEITADA quando já existe, em vez de apagada e recriada. Apagar
 * mudaria o identificador interno dela, e todo Power BI ou tabela dinâmica
 * apontado para aquela aba perderia o alvo em silêncio.
 */
/** A planilha onde moram as abas ANALISE_* — a das análises, ou esta. */
var planilhaDasAnalisesAberta = null;
function planilhaDasAnalises_() {
  var id = String(valorDaConfiguracao_(RECC_CHAVE_DA_PLANILHA_DAS_ANALISES, '')).trim();
  if (!id) return planilhaAtiva_();
  if (!planilhaDasAnalisesAberta || planilhaDasAnalisesAberta.getId() !== id) {
    planilhaDasAnalisesAberta = abrirArquivoDaAuditoria_(id, 'das análises');
  }
  return planilhaDasAnalisesAberta;
}

function escreverAbaDeAnalise_(nomeDaAba, cabecalhos, linhas) {
  if (String(nomeDaAba || '').indexOf(RECC_PREFIXO_DA_ANALISE) !== 0) {
    throw new Error('Recusado: "' + nomeDaAba + '" não começa com '
      + RECC_PREFIXO_DA_ANALISE + '. Este é o único lugar do sistema que '
      + 'reescreve uma aba inteira, e ele só faz isso nas abas que ele mesmo '
      + 'gera.');
  }

  var planilha = planilhaDasAnalises_();
  var aba = planilha.getSheetByName(nomeDaAba);
  if (!aba) aba = planilha.insertSheet(nomeDaAba);

  var totalDeLinhas = linhas.length + 1;
  var totalDeColunas = Math.max(1, cabecalhos.length);

  ajustarGrade_(aba, totalDeLinhas, totalDeColunas);
  aba.getRange(1, 1, aba.getMaxRows(), aba.getMaxColumns()).clearContent();

  aba.getRange(1, 1, 1, totalDeColunas).setValues([cabecalhos]);
  aba.getRange(1, 1, 1, totalDeColunas).setFontWeight('bold');
  if (linhas.length) {
    aba.getRange(2, 1, linhas.length, totalDeColunas).setValues(linhas);
  }
  aba.setFrozenRows(1);
  esquecerEstruturaLida_(nomeDaAba);
  // Etapa 66: com a planilha das análises apontada, a cópia antiga desta aba
  // SAI DAQUI — é o que deixa a planilha principal leve.
  if (planilha.getId() !== planilhaAtiva_().getId()) {
    var antiga = planilhaAtiva_().getSheetByName(nomeDaAba);
    if (antiga) planilhaAtiva_().deleteSheet(antiga);
  }
  return aba;
}

/**
 * Deixa a grade da aba com exatamente o tamanho pedido.
 *
 * Célula vazia também consome o teto de 10 milhões da planilha. Uma aba nova
 * nasce com 1000 por 26 = 26 mil células; três análises pequenas deixadas no
 * tamanho de fábrica gastam mais espaço do que os dados que elas mostram.
 */
function ajustarGrade_(aba, linhas, colunas) {
  var linhasAgora = aba.getMaxRows();
  if (linhas > linhasAgora) aba.insertRowsAfter(linhasAgora, linhas - linhasAgora);
  // Uma linha tem de sobrar: o Google Planilhas não aceita aba sem nenhuma.
  if (linhas < linhasAgora) aba.deleteRows(linhas + 1, linhasAgora - linhas);

  var colunasAgora = aba.getMaxColumns();
  if (colunas > colunasAgora) {
    aba.insertColumnsAfter(colunasAgora, colunas - colunasAgora);
  }
  if (colunas < colunasAgora) {
    aba.deleteColumns(colunas + 1, colunasAgora - colunas);
  }
}

/**
 * Regera todas as análises ligadas, uma atrás da outra.
 *
 * É esta a função para apontar um gatilho de horário no editor do Apps Script
 * (Acionadores › Adicionar acionador › `atualizarAnalisesAgendadas` › Baseado
 * em tempo). Ela é a única do arquivo que NÃO pede senha nem permissão: um
 * gatilho de horário roda sem ninguém logado, e uma senha ali não teria quem
 * digitar.
 *
 * Uma análise que estoura não derruba as outras: o erro é anotado e a próxima
 * segue. Uma aba com nome inválido não pode deixar as outras cinco sem
 * atualizar.
 */
function atualizarAnalisesAgendadas() {
  var canais = canaisVisiveis_();
  var feitas = [];
  var falharam = [];

  lerRegistros_('ANALISES').forEach(function (linha) {
    var receita = analiseDaLinha_(linha, canais);
    if (!receita.ativo) return;

    try {
      var canal = canalPeloId_(receita.canalId);
      var conteudo = montarConteudoDaAnalise_(receita, canal);
      escreverAbaDeAnalise_(receita.aba, conteudo.cabecalhos, conteudo.linhas);
      atualizarRegistro_('ANALISES', linha.__id, {
        GeradaEm: new Date(),
        GeradaPor: '',
        Linhas: conteudo.linhas.length
      });
      feitas.push(receita.aba + ' (' + conteudo.linhas.length + ')');
    } catch (erro) {
      falharam.push(receita.nome + ': ' + erro.message);
      registrarErro_('servidor', 'análise agendada', 'Análise ' + receita.nome + ' falhou: '
        + erro.message, receita.aba);
    }
  });

  registrarAuditoria_('analise.agendada', 'ANALISES', '',
    feitas.length + ' gerada(s)'
    + (falharam.length ? ', ' + falharam.length + ' com erro' : ''));

  return { geradas: feitas, falharam: falharam };
}

// ============================================================================
// A PLANILHA DE CADASTROS — a segunda base
// ============================================================================

/**
 * Onde os cadastros moram hoje, e o que cabe neles.
 *
 * Duas bases: a OPERACIONAL, que guarda caso, e a de CADASTROS, que guarda
 * corretora, SUSEP bloqueada, produto e as duas listas de analista. A segunda
 * é opcional — sem ela configurada, tudo continua morando aqui, como sempre
 * morou.
 */
function configuracaoDosCadastros() {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);

  var id = String(valorDaConfiguracao_(RECC_CHAVE_DA_PLANILHA_DE_CADASTROS, '')).trim();
  var deFora = abasQueVemDeFora_();

  return {
    planilhaId: id,
    ligada: !!id,
    abas: RECC_ABAS_QUE_PODEM_VIR_DE_FORA.map(function (nome) {
      var esquema = RECC_ESQUEMA[nome];
      return {
        aba: nome,
        titulo: esquema ? esquema.titulo : nome,
        // Etapa 55: esta lista mora na segunda base? (A tela marca a caixa.)
        naSegundaBase: deFora.indexOf(nome) >= 0,
        // As colunas que o PGO procura naquela aba. A planilha de cadastros
        // pode ter outras no meio — elas são lidas e ignoradas —, mas estas
        // precisam estar lá com estes nomes.
        colunas: esquema
          ? esquema.colunas.filter(function (coluna) {
            return coluna.cabecalho.charAt(0) !== '_';
          }).map(function (coluna) { return coluna.cabecalho; })
          : []
      };
    })
  };
}

/**
 * Aponta a planilha de cadastros — ou desliga, com o Id em branco.
 *
 * CONFERE ANTES DE GRAVAR, e a falha DERRUBA. Guardar um Id que não abre
 * deixaria a Tabela de Corretoras e o selo da SUSEP com recado de erro para
 * sempre, e ninguém saberia se o Id estava errado, se a planilha sumiu ou se
 * faltou compartilhar — que são três conversas diferentes.
 *
 * A conferência olha ABA POR ABA e cobra as colunas que o PGO procura. Um Id
 * certo apontando para uma planilha sem as colunas certas abre sem reclamar e
 * devolve lista vazia depois, que é o pior dos dois mundos.
 */
function salvarConfiguracaoDosCadastros(dados) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  // Apontar a segunda base muda de onde o sistema INTEIRO lê os cadastros.
  // É mudança de estrutura, e passa pela mesma porta que as outras.
  exigirSenhaDeAdministrador_();

  var id = String((dados || {}).planilhaId || '').trim();
  // Quais listas vão para lá (Etapa 55). Sem a escolha — página antiga —, as
  // quatro, como antes.
  var abas = Array.isArray((dados || {}).abas)
    ? dados.abas.map(function (nome) { return String(nome).trim().toUpperCase(); })
      .filter(function (nome) { return RECC_ABAS_QUE_PODEM_VIR_DE_FORA.indexOf(nome) >= 0; })
    : RECC_ABAS_QUE_PODEM_VIR_DE_FORA.slice();
  if (id && !abas.length) {
    throw new Error('Marque pelo menos uma lista para morar na planilha de cadastros — '
      + 'ou apague o Id para desligá-la.');
  }

  if (id) {
    var laudo = conferirPlanilhaDeCadastros(id, abas);
    if (!laudo.abre) throw new Error(laudo.recado);
    if (laudo.faltando.length) {
      throw new Error('A planilha abriu, mas não está pronta:\n\n'
        + laudo.faltando.join('\n')
        + '\n\nAcerte a planilha de cadastros e tente de novo. Enquanto isso, '
        + 'os cadastros continuam onde estão.');
    }
  }

  gravarConfiguracao_(RECC_CHAVE_DA_PLANILHA_DE_CADASTROS, id);
  gravarConfiguracao_(RECC_CHAVE_DAS_ABAS_DE_FORA, id ? abas.join(',') : '');
  registrarAuditoria_('cadastros.configurar', 'CONFIG', '',
    id ? 'ligada em ' + id + ' · ' + abas.join(', ') : 'desligada');

  // A estrutura lida em memória aponta para a planilha antiga. Sem esquecer,
  // a próxima leitura desta execução ainda viria do lugar errado.
  esquecerEstruturaLida_();
  return configuracaoDosCadastros();
}

/**
 * Confere uma planilha de cadastros SEM ligar nada.
 *
 * É o botão "testar a ligação": responde se abre, quais abas tem e o que falta
 * em cada uma — antes de a operação depender dela.
 */
function conferirPlanilhaDeCadastros(planilhaId, abasEscolhidas) {
  exigirPermissao_(RECC_ACOES.CONFIGURAR);
  // Só as listas que vão morar lá (Etapa 55); sem escolha, as quatro.
  var abasParaConferir = Array.isArray(abasEscolhidas) && abasEscolhidas.length
    ? RECC_ABAS_QUE_PODEM_VIR_DE_FORA.filter(function (nome) {
      return abasEscolhidas.map(function (uma) { return String(uma).trim().toUpperCase(); })
        .indexOf(nome) >= 0;
    })
    : RECC_ABAS_QUE_PODEM_VIR_DE_FORA;

  var id = String(planilhaId || '').trim();
  if (!id) {
    return { abre: false, recado: 'Informe o Id da planilha de cadastros. '
      + 'Ele é o pedaço do endereço entre /d/ e /edit.', abas: [], faltando: [] };
  }

  var planilha;
  try {
    planilha = SpreadsheetApp.openById(id);
  } catch (erro) {
    return {
      abre: false,
      recado: 'Não consegui abrir: ' + (erro.message || erro)
        + ' Confira o Id e se esta conta tem acesso à planilha — é quase '
        + 'sempre o acesso.',
      abas: [],
      faltando: []
    };
  }

  var faltando = [];
  var avisos = [];
  var achadas = [];

  abasParaConferir.forEach(function (nome) {
    var aba = planilha.getSheetByName(nome);
    if (!aba) {
      faltando.push('• Falta a aba "' + nome + '".');
      return;
    }

    var largura = aba.getLastColumn();
    var cabecalhos = largura
      ? aba.getRange(1, 1, 1, largura).getValues()[0].map(function (v) {
        return normalizarParaComparar_(v);
      })
      : [];

    var esquema = RECC_ESQUEMA[nome];
    var ausentes = (esquema ? esquema.colunas : [])
      .filter(function (coluna) {
        if (coluna.cabecalho.charAt(0) === '_') return false;
        // O nome de dentro ou o da planilha (Etapa 103): "Nome" ou "Nome_colab".
        return cabecalhos.indexOf(normalizarParaComparar_(coluna.cabecalho)) < 0
          && cabecalhos.indexOf(normalizarParaComparar_(nomeNaPlanilha_(nome, coluna.cabecalho))) < 0;
      });
    // Coluna nova que a segunda base pode ainda não ter: vira aviso.
    ausentes.filter(function (coluna) { return coluna.opcionalNaBaseDeFora; })
      .forEach(function (coluna) {
        avisos.push('• A aba "' + nome + '" está sem a coluna ' + coluna.cabecalho
          + '. Ela funciona sem; acrescente a coluna para usar o que ela guarda.');
      });
    ausentes = ausentes
      .filter(function (coluna) { return !coluna.opcionalNaBaseDeFora; })
      .map(function (coluna) { return coluna.cabecalho; });

    if (ausentes.length) {
      faltando.push('• A aba "' + nome + '" está sem: ' + ausentes.join(', ') + '.');
    }

    /*
     * EDITAR DAQUI é outra pergunta, e por isso é um aviso e não uma falta.
     *
     * Para o PGO gravar na aba ela precisa de Id e das colunas de controle —
     * é nelas que mora a exclusão lógica. Uma lista montada por outra área
     * provavelmente não as tem, e ela continua servindo para LER, que é metade
     * do que se quer dela. Exigi-las para poder ligar transformaria um cadastro
     * útil em nenhum.
     */
    var semEscrita = RECC_COLUNAS_PARA_ESCREVER_DE_FORA.filter(function (coluna) {
      return cabecalhos.indexOf(normalizarParaComparar_(coluna)) < 0;
    });
    if (semEscrita.length) {
      avisos.push('• A aba "' + nome + '" vai abrir só para LEITURA: faltam '
        + semEscrita.join(', ') + '. Acrescente essas colunas se quiser '
        + 'cadastrar e editar por aqui.');
    }

    achadas.push({
      aba: nome,
      linhas: Math.max(aba.getLastRow() - 1, 0),
      completa: ausentes.length === 0,
      podeEditar: semEscrita.length === 0,
      faltaParaEditar: semEscrita
    });
  });

  var soLeitura = achadas.filter(function (uma) { return !uma.podeEditar; }).length;

  return {
    abre: true,
    recado: faltando.length
      ? 'A planilha abriu, mas ' + faltando.length + ' aba(s) precisam de ajuste.'
      : 'Tudo certo: as ' + achadas.length + ' abas estão lá, com as colunas '
        + 'que o PGO procura.'
        + (soLeitura
          ? ' ' + soLeitura + ' delas vão abrir só para leitura — veja abaixo.'
          : ' E todas aceitam cadastrar e editar por aqui.'),
    nome: planilha.getName(),
    abas: achadas,
    faltando: faltando,
    avisos: avisos,
    // O que acrescentar numa aba para ela virar editável pelo PGO. A tela
    // mostra isto junto do aviso, para ninguém precisar adivinhar.
    colunasParaEditar: RECC_COLUNAS_PARA_ESCREVER_DE_FORA
  };
}

/**
 * O botão "Aplicar mudanças da planilha agora", em Configurações › Estrutura.
 *
 * A configuração fica guardada por 5 minutos no cache (Etapa 42). Salvar pelas
 * telas já limpa o cache na hora; quem mexeu DIRETO na planilha — numa aba como
 * CONFIG, CANAIS, CAMPOS, CATALOGO, USUARIOS, SINALIZADORES ou PAINEIS — aperta
 * este botão em vez de esperar.
 */
function aplicarMudancasDaPlanilha() {
  exigirPermissao_(RECC_ACOES.ESTRUTURA);
  esquecerEstruturaLida_();
  registrarAuditoria_('cache.limpar', 'CONFIG', '', 'Aplicou as mudanças feitas direto na planilha');
  return { abas: RECC_ABAS_DO_CACHE.slice(), minutos: RECC_SEGUNDOS_DO_CACHE / 60 };
}
