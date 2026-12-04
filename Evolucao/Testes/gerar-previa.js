/**
 * ============================================================================
 * RECC — gerar-previa.js · o sistema rodando fora do Apps Script
 * ============================================================================
 *   node RECC/Testes/gerar-previa.js [pasta-de-saida]
 *
 * Monta as telas com o MESMO código do servidor e escreve arquivos .html que
 * abrem em qualquer navegador. Serve para ver e clicar sem precisar publicar
 * no Apps Script a cada mudança.
 *
 * A única coisa trocada é a ponte: no lugar do google.script.run, entra um
 * substituto que responde com o pacote de partida de verdade — o mesmo que a
 * função pacoteDePartida devolveria. Assim a prévia mostra o menu já filtrado
 * pelo nível de acesso, e não uma maquete desenhada à mão.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { carregar } = require('./ferramentas');

const PASTA_PADRAO = path.join(__dirname, '..', 'previa');
// O que a tela manda ao abrir: "Por data" sem as datas — o servidor resolve
// do dia 1 do mês até hoje (Etapa 56).
const ABERTURA = { tipo: 'intervalo', de: '', ate: '' };

/**
 * Substitui o google.script.run por respostas vindas do servidor de verdade.
 *
 * As respostas NÃO são inventadas: cada uma é o que a função do servidor
 * devolveu durante a geração. É por isso que a prévia mostra o formulário
 * real, com os campos, as seções e as listas que o administrador veria.
 *
 * CADA CHAMADA GANHA O SEU PRÓPRIO PAR DE RETORNOS, como no Apps Script de
 * verdade — `withSuccessHandler` devolve um objeto novo, não o mesmo. A
 * primeira versão guardava um par só, e duas chamadas ao mesmo tempo se
 * atropelavam: a resposta da consulta de SUSEP chegava na mão de quem tinha
 * pedido o formulário. O produto estava certo; o substituto é que mentia.
 */
/**
 * As funções que GRAVAM, todas recusando com a mesma frase.
 *
 * Uma prévia que fingisse ter salvo seria pior do que uma que não salva:
 * a pessoa fecharia a aba achando que mudou a configuração da operação.
 */
function gravacoesRecusadas(nomes) {
  return nomes.map(function (nome) {
    return "      " + nome + ": function () {\n"
      + "        setTimeout(function () {\n"
      + "          if (aoDarErrado) {\n"
      + "            aoDarErrado(new Error(\"Esta é uma prévia: ela lê o "
      + "servidor de verdade, mas não grava. No sistema publicado esta ação "
      + "seria gravada na planilha e registrada na auditoria.\"));\n"
      + "          }\n"
      + "        }, 160);\n"
      + "      },\n";
  }).join('');
}

/**
 * As conferências de importação que a prévia sabe responder.
 *
 * Cada uma é chamada no servidor de verdade, com o mesmo texto que a tela vai
 * mandar — a prévia guarda a RESPOSTA, não uma imitação dela. É a mesma ideia
 * do resto do arquivo: o que aparece na prévia saiu do sistema, e não de um
 * JSON escrito à mão que envelhece sozinho.
 */
/**
 * PGO_GRAVAR_CHAMADAS=arquivo.json guarda as chamadas às funções PÚBLICAS que a
 * prévia faz ao servidor de verdade, com os argumentos de verdade — a outra
 * metade da matéria-prima da varredura geral (a primeira vem do ponta a ponta).
 */
const chamadasGravadas = [];
function comGravacao(chamar) {
  if (!process.env.PGO_GRAVAR_CHAMADAS) return chamar;
  return function (expressao) {
    const alvo = chamar(expressao);
    const semArgumento = /^([A-Za-z0-9]*[A-Za-z0-9])\(\)$/.exec(expressao);
    if (semArgumento) {
      chamadasGravadas.push({ nome: semArgumento[1], args: [] });
      return alvo;
    }
    if (typeof alvo !== 'function' || !/^[A-Za-z0-9]*[A-Za-z0-9]$/.test(expressao)) return alvo;
    return function () {
      const args = Array.prototype.slice.call(arguments);
      try {
        chamadasGravadas.push({ nome: expressao, args: JSON.parse(JSON.stringify(args)) });
      } catch (erro) { /* argumento que não vira JSON não atravessa a fronteira */ }
      return alvo.apply(null, args);
    };
  };
}

function conferenciasDeExemplo(chamar) {
  const exemplos = {
    corretoras: [
      'SUSEP\tCorretora\tSucursal\tSegmento\tConsultor',
      'RET10A\tCorretora Aurora\t12\tDiamante\tMarina Alencar',
      'RET11B\tSouza & Filhos Seguros\t12\tDiamante\tMarina Alencar',
      'RET12C\tAgência Litoral\t58\tDemais corretoras\tRogério Pinto',
      '\tSem SUSEP nenhuma\t12\tDiamante\t'
    ].join('\n'),
    susepsBloqueadas: [
      'SUSEP;Corretora;Sucursal;Coordenador comercial',
      'RET20D;Corretora Meridiano;12;Coordenação Sul',
      'RET21E;Corretora Sul;58;Coordenação Norte',
      ';Sem SUSEP nenhuma;12;Coordenação Sul'
    ].join('\n')
  };

  const conferidos = {};
  Object.keys(exemplos).forEach((tipo) => {
    conferidos[tipo + '|' + exemplos[tipo]] =
      chamar('conferirImportacao')(tipo, exemplos[tipo]);
  });
  return conferidos;
}

function pontePreparada(respostas) {
  return '<script>\n'
    + '/* Substituto do google.script.run, só para a prévia. No Apps Script\n'
    + '   de verdade este trecho não existe. */\n'
    + 'var google = { script: { run: (function () {\n'
    + '  var respostas = ' + JSON.stringify(respostas, null, 2) + ';\n'
    + '\n'
    + '  function novaChamada(aoDarCerto, aoDarErrado) {\n'
    + '    function responder(valor) {\n'
    + '      setTimeout(function () { if (aoDarCerto) aoDarCerto(valor); }, 90);\n'
    + '    }\n'
    + '    function recusar(mensagem) {\n'
    + '      setTimeout(function () {\n'
    + '        if (aoDarErrado) aoDarErrado(new Error(mensagem));\n'
    + '      }, 90);\n'
    + '    }\n'
    + '    return {\n'
    + '      withSuccessHandler: function (f) { return novaChamada(f, aoDarErrado); },\n'
    + '      withFailureHandler: function (f) { return novaChamada(aoDarCerto, f); },\n'
    + '      pacoteDePartida: function () { responder(respostas.pacoteDePartida); },\n'
    + '      salvarTemaDoUsuario: function (tema) { responder(tema); },\n'
    // F3 (Etapa 90): na prévia o rascunho não vai a lugar nenhum — só responde.
    + '      guardarRascunho: function () { responder({ guardado: true }); },\n'
    + '      apagarRascunho: function () { responder(true); },\n'
    // Etapa 95: na prévia nada vai ao Google Chat — só responde.
    + '      avisarRetencaoNoChat: function () { responder({ enviado: false, motivo: \'prévia\' }); },\n'
    + '      salvarWebhookDoChat: function (canal, endereco) { responder({ configurado: !!endereco }); },\n'
    + '      testarAvisoNoChat: function () { responder({ ok: true }); },\n'
    + '      salvarAvisoDoChat: function () { responder(true); },\n'
    // As datas extras da RET (Etapa 98): a prévia devolve o bloco como veio.
    + '      salvarFeriadosExtras: function (texto) {\n'
    + '        var ret = (respostas.configuracoes.canais || []).filter(function (c) { return c.competencia; })[0];\n'
    + '        var bloco = ret ? JSON.parse(JSON.stringify(ret.competencia)) : { nacionais: [], desteMes: "", doProximo: "" };\n'
    + '        bloco.feriadosExtras = String(texto || "").trim();\n'
    + '        responder(bloco);\n'
    + '      },\n'
    + '      formularioDoCanal: function (idDoCanal) {\n'
    + '        responder(respostas.formularios[idDoCanal]);\n'
    + '      },\n'
    + '      consultarSusep: function (susep) {\n'
    + '        var digitos = String(susep || "").replace(/\\D/g, "");\n'
    + '        responder(respostas.suseps[digitos] || {\n'
    + '          situacao: "NAO_ENCONTRADA", segmento: "Não encontrado",\n'
    + '          mensagem: "SUSEP não encontrada no cadastro de canais"\n'
    + '        });\n'
    + '      },\n'
    + '      conferirPropostaRepetida: function (proposta, idDoCanal, data, idDoCaso) {\n'
    // Proposta pela metade o servidor não confere: devolve VAZIA. O substituto
    // diz o mesmo, senão a prévia mostraria um selo que o sistema não mostra.
    + '        if (!/^\\d+-\\d+$/.test(String(proposta || "").trim())) {\n'
    + '          return responder({ situacao: "VAZIA", mensagem: "" });\n'
    + '        }\n'
    + '        responder(respostas.propostas[String(proposta) + "|" + (idDoCaso || "")]\n'
    + '          || respostas.propostas.avulsa || { situacao: "VAZIA", mensagem: "" });\n'
    + '      },\n'
    // As sub-abas do Trabalho (Etapa 84): um painel gravado por aba.
    + '      resumoDoCanal: function (idDoCanal, filtros, periodo, quantos, aviso, subAba, pagina) {\n'
    + '        var painel = respostas.paineis[idDoCanal].abas[Number(subAba) === 2 ? 2 : 1];\n'
    + '        var chave = "";\n'
    + '        Object.keys(filtros || {}).forEach(function (campo) {\n'
    + '          if (filtros[campo] && campo !== "busca") chave = campo + "=" + filtros[campo];\n'
    + '        });\n'
    + '        var variante = painel.variantes[chave];\n'
    + '        var resumo = {};\n'
    + '        Object.keys(painel.base).forEach(function (k) { resumo[k] = painel.base[k]; });\n'
    + '        if (variante) {\n'
    + '          resumo.cartoes = variante.cartoes;\n'
    + '          resumo.fila = variante.fila;\n'
    + '          resumo.total = variante.total;\n'
    + '        }\n'
    // A busca digitada, aproximada: a prévia não tem a base, só a fila que
    // guardou — procura nela, para a caixa de busca responder alguma coisa.
    + '        var termo = String((filtros || {}).busca || "").trim().toLowerCase();\n'
    + '        if (termo) {\n'
    + '          resumo.fila = resumo.fila.filter(function (caso) {\n'
    + '            return JSON.stringify(caso.celulas).toLowerCase().indexOf(termo) >= 0;\n'
    + '          });\n'
    + '          resumo.total = resumo.fila.length;\n'
    + '        }\n'
    // A página da fila (Etapa 97): a prévia guardou a fila desde o começo; a
    // página pedida é cortada dela, como o servidor faz.
    + '        if (quantos !== "todos") {\n'
    + '          var tamanho = Number(quantos) > 0 ? Number(quantos) : 5;\n'
    + '          var paginas = Math.max(1, Math.ceil(resumo.total / tamanho));\n'
    + '          var atual = Math.min(Math.max(1, Number(pagina) || 1), paginas);\n'
    + '          resumo.fila = resumo.fila.slice((atual - 1) * tamanho);\n'
    + '          resumo.pagina = { atual: atual, paginas: paginas, tamanho: tamanho, inicio: (atual - 1) * tamanho };\n'
    + '        }\n'
    + '        responder(resumo);\n'
    + '      },\n'
    + '      casoParaEditar: function (idDoCanal, idDoCaso) {\n'
    + '        responder(respostas.paineis[idDoCanal].paraEditar[idDoCaso]);\n'
    + '      },\n'
    + '      situacoesParaTrocar: function (idDoCanal, idDoCaso) {\n'
    + '        responder(respostas.paineis[idDoCanal].situacoes[idDoCaso]);\n'
    + '      },\n'
    + '      camposDaSituacao: function () {\n'
    + '        responder([]);\n'
    + '      },\n'
    + '      aplicarMudancasDaPlanilha: function () {\n'
    + '        responder({ abas: [], minutos: 5 });\n'
    + '      },\n'
    + '      listarCardsDoPainel: function (tela, idDoCanal) {\n'
    + '        responder(respostas.configuracoes.cards[idDoCanal]);\n'
    + '      },\n'
    + '      opcoesDaImportacaoDeCasos: function (idDoCanal) {\n'
    + '        responder(respostas.importacao[idDoCanal]);\n'
    + '      },\n'
    // Conferir e importar dependem do que a pessoa COLA na hora, e a prévia não
    // tem servidor para ler aquilo. Recusam com o motivo, em vez de devolver
    // um laudo inventado: um laudo falso na prévia ensinaria a confiar nele.
    + '      conferirImportacaoDeCasos: function () {\n'
    + '        recusar("Na prévia não dá para conferir uma importação: o laudo '
    + 'sai de ler o que você colou, e aqui não há servidor para ler.");\n'
    + '      },\n'
    + '      configuracaoDosCadastros: function () {\n'
    + '        responder(respostas.configuracoes.cadastros);\n'
    + '      },\n'
    // Conferir abre uma planilha DE VERDADE, e a prévia não tem servidor para
    // isso. Recusa com o motivo, em vez de inventar um laudo — laudo falso
    // numa prévia ensinaria a confiar nele.
    + '      conferirPlanilhaDeCadastros: function () {\n'
    + '        recusar("Na prévia não dá para conferir a planilha de '
    + 'cadastros: isso abre outra planilha de verdade, e aqui não há '
    + 'servidor para abrir.");\n'
    + '      },\n'
    // O chat entra pela Importação (Etapa 39). As opções são as do servidor de
    // verdade; conferir e gravar ficam com o servidor, que a prévia não tem.
    + '      opcoesDaImportacaoDoChat: function () {\n'
    + '        responder(respostas.configuracoes.chatDaImportacao);\n'
    + '      },\n'
    + '      conferirImportacaoDoChat: function () {\n'
    + '        recusar("Na prévia não dá para conferir uma importação: quem lê e traduz '
    + 'as linhas é o servidor, e aqui não há servidor.");\n'
    + '      },\n'
    + '      configuracaoDoLegado: function () {\n'
    + '        responder(respostas.busca.legado);\n'
    + '      },\n'
    + '      opcoesDaBusca: function () {\n'
    + '        responder(respostas.busca.opcoes);\n'
    + '      },\n'
    + '      tabelaDeCorretoras: function (procurar, segmento) {\n'
    + '        var chave = String(procurar || "") + "|" + String(segmento || "");\n'
    + '        responder(respostas.corretoras.tabelas[chave]\n'
    + '          || respostas.corretoras.tabelas["|"]);\n'
    + '      },\n'
    + '      origemDosCadastros: function () {\n'
    + '        responder(respostas.corretoras.origem);\n'
    + '      },\n'
    + '      resumoDasSusepsBloqueadas: function () {\n'
    + '        responder(respostas.corretoras.bloqueadas);\n'
    + '      },\n'
    + '      exportarCorretoras: function () {\n'
    + '        responder(respostas.corretoras.exportado);\n'
    + '      },\n'
    + '      opcoesDaImportacao: function () {\n'
    + '        responder(respostas.corretoras.importacoes);\n'
    + '      },\n'
    // A prévia confere de verdade: o texto colado vai para a MESMA função do
    // servidor que confere na produção, gravada aqui com as respostas de
    // alguns textos de exemplo. Colar outra coisa responde honestamente que a
    // prévia não tem essa resposta, em vez de inventar uma.
    //
    // A tela manda uma FONTE desde que o PO pediu importar de outra planilha
    // pelo Id. A prévia não tem planilha nenhuma atrás dela, então esse
    // caminho responde dizendo isso — e não "não tenho essa resposta", que
    // mandaria a pessoa procurar um exemplo que não existe.
    + '      conferirImportacao: function (tipo, fonte) {\n'
    + '        var pedido = fonte || {};\n'
    + '        if (typeof pedido !== "string" && pedido.tipo === "planilha") {\n'
    + '          return recusar("A prévia não abre outra planilha: ela é uma "\n'
    + '            + "cópia estática, sem Google Planilhas por trás. No sistema "\n'
    + '            + "de verdade, o Id e a aba são lidos na hora.");\n'
    + '        }\n'
    + '        var texto = typeof pedido === "string" ? pedido : pedido.texto;\n'
    + '        var chave = tipo + "|" + String(texto || "").trim();\n'
    + '        var achado = respostas.corretoras.conferidos[chave];\n'
    + '        if (achado) return responder(achado);\n'
    + '        return recusar("Esta é uma prévia: ela responde pelos exemplos "\n'
    + '          + "gravados. No sistema de verdade, qualquer texto colado é "\n'
    + '          + "conferido na hora.");\n'
    + '      },\n'
    + '      aplicarImportacao: function () {\n'
    + '        return recusar("A prévia não grava — ela é uma cópia estática "\n'
    + '          + "do sistema, sem planilha por trás.");\n'
    + '      },\n'
    + '      produtividadeDaEquipe: function (idDoCanal) {\n'
    + '        responder(respostas.analitico.paineis[idDoCanal]);\n'
    + '      },\n'
    + '      detalharComponente: function (idDoCanal, idDoComponente, ponto) {\n'
    + '        var chave = idDoCanal + "|" + idDoComponente + "|" + ponto;\n'
    + '        responder(respostas.analitico.detalhes[chave]\n'
    + '          || { titulo: "", ponto: ponto, colunas: [], casos: [], total: 0 });\n'
    + '      },\n'
    + '      exportarComponente: function (idDoCanal, idDoComponente) {\n'
    + '        responder(respostas.analitico.exportados[idDoComponente]);\n'
    + '      },\n'
    // O relatório de casos (Etapa 73): as opções de cada canal e o relatório
    // "todos os casos" já feito — a prévia não recorta, só mostra o caminho.
    + '      opcoesDoRelatorio: function (idDoCanal) {\n'
    + '        responder(respostas.analitico.relatorios[idDoCanal].opcoes);\n'
    + '      },\n'
    + '      relatorioDeCasos: function (idDoCanal, pedido) {\n'
    + '        var feito = respostas.analitico.relatorios[idDoCanal];\n'
    + '        responder(pedido && pedido.soConferir ? feito.conferido : feito.arquivo);\n'
    + '      },\n'
    // A Agenda da Mesa (Etapa 79): o formulário é o do servidor; as reuniões
    // são de exemplo, porque a prévia não tem segunda base.
    + '      agendaDaMesa: function () { responder(respostas.agenda); },\n'
    + '      formularioDaReuniao: function () {\n'
    + '        responder({ canal: respostas.agenda.canal, campos: respostas.agenda.campos });\n'
    + '      },\n'
    + '      registrarReuniao: function () {\n'
    + '        return recusar("A prévia não grava — ela é uma cópia estática "\n'
    + '          + "do sistema, sem planilha por trás.");\n'
    + '      },\n'
    + '      salvarReuniao: function () {\n'
    + '        return recusar("A prévia não grava — ela é uma cópia estática "\n'
    + '          + "do sistema, sem planilha por trás.");\n'
    + '      },\n'
    // A busca da prévia procura nos resultados que o servidor de verdade
    // devolveu para alguns termos. Termo que não foi gravado responde vazio,
    // e a tela diz honestamente que não achou — em vez de fingir.
    + '      buscarCasos: function (termo) {\n'
    + '        var chave = String(termo || "").toLowerCase().trim();\n'
    + '        responder(respostas.busca.resultados[chave]\n'
    + '          || { termo: termo, total: 0,\n'
    + '               origens: respostas.busca.origensVazias });\n'
    + '      },\n'
    + '      excluirCaso: function () {\n'
    + '        setTimeout(function () {\n'
    + '          if (aoDarErrado) {\n'
    + '            aoDarErrado(new Error("Esta é uma prévia: nada é alterado."));\n'
    + '          }\n'
    + '        }, 150);\n'
    + '      },\n'
    + '      cadastrarCaso: function () {\n'
    + '        setTimeout(function () {\n'
    + '          if (aoDarErrado) {\n'
    + '            aoDarErrado(new Error("Esta é uma prévia: nada é gravado. '
    + 'No sistema publicado, o caso seria registrado na planilha."));\n'
    + '          }\n'
    + '        }, 200);\n'
    + '      },\n'
    // A tela de Configurações: tudo o que ela LÊ vem do servidor de verdade,
    // e tudo o que ela GRAVA é recusado com uma frase só. Assim dá para
    // navegar as sete seções e ver as propriedades de cada item sem que a
    // prévia finja ter gravado algo que não gravou.
    + '      resumoDasConfiguracoes: function () {\n'
    + '        responder(respostas.configuracoes.resumo);\n'
    + '      },\n'
    + '      opcoesDeConfiguracaoDeCampo: function () {\n'
    + '        responder(respostas.configuracoes.opcoesDeCampo);\n'
    + '      },\n'
    + '      opcoesDeNivelDeAcesso: function () {\n'
    + '        responder(respostas.configuracoes.opcoesDeNivel);\n'
    + '      },\n'
    + '      listarCamposDoCanal: function (idDoCanal) {\n'
    + '        responder(respostas.configuracoes.campos[idDoCanal]);\n'
    + '      },\n'
    + '      listarUsuarios: function () {\n'
    + '        responder(respostas.configuracoes.usuarios);\n'
    + '      },\n'
    + '      listarNiveisDeAcesso: function () {\n'
    + '        responder(respostas.configuracoes.niveis);\n'
    + '      },\n'
    + '      listarCatalogo: function (tipo) {\n'
    + '        responder(respostas.configuracoes.listas[tipo] || []);\n'
    + '      },\n'
    + '      opcoesDoCarimboDoItem: function (tipo) {\n'
    + '        responder(respostas.configuracoes.carimboDasListas[tipo]\n'
    + '          || { carimba: false, canais: [] });\n'
    + '      },\n'
    + '      listarCanaisConfiguraveis: function () {\n'
    + '        responder(respostas.configuracoes.canais);\n'
    + '      },\n'
    + '      opcoesDosGraficos: function (idDoCanal) {\n'
    + '        responder(respostas.configuracoes.opcoesDoGrafico[idDoCanal]);\n'
    + '      },\n'
    + '      listarComponentesDoPainel: function (idDoCanal) {\n'
    + '        responder(respostas.configuracoes.componentes[idDoCanal]);\n'
    + '      },\n'
    + '      opcoesDeAnalise: function () {\n'
    + '        responder(respostas.configuracoes.opcoesDeAnalise);\n'
    + '      },\n'
    + '      listarAnalises: function () {\n'
    + '        responder(respostas.configuracoes.analises);\n'
    + '      },\n'
    + '      opcoesDeSinalizador: function () {\n'
    + '        responder(respostas.configuracoes.opcoesDeSinalizador);\n'
    + '      },\n'
    + '      listarSinalizadores: function () {\n'
    + '        responder(respostas.configuracoes.sinalizadores);\n'
    + '      },\n'
    // Etapa 100: o analisador mostra o que a base de exemplo tem; excluir recusa.
    + '      propostasRepetidas: function () {\n'
    + '        responder(respostas.configuracoes.propostasRepetidas);\n'
    + '      },\n'
    + '      excluirPropostaRepetida: function () {\n'
    + '        recusar("Esta é uma prévia: nada é excluído.");\n'
    + '      },\n'

    + '      conferirEstruturaDaPlanilha: function () {\n'
    + '        responder(respostas.configuracoes.laudo);\n'
    + '      },\n'
    + '      diagnosticoDoSistema: function () {\n'
    + '        responder(respostas.configuracoes.diagnostico);\n'
    + '      },\n'
    + '      raioXDaVelocidade: function () {\n'
    + '        responder(respostas.configuracoes.raioX);\n'
    + '      },\n'
    + '      listarAuditoria: function () {\n'
    + '        responder(respostas.configuracoes.trilha);\n'
    + '      },\n'
    + '      listarErros: function () {\n'
    + '        responder(respostas.configuracoes.erros);\n'
    + '      },\n'
    + '      configuracaoDoArquivoDaAuditoria: function () {\n'
    + '        responder(respostas.configuracoes.arquivoDaAuditoria);\n'
    + '      },\n'
    + '      configuracaoDoArquivoDaBase: function () {\n'
    + '        responder(respostas.configuracoes.arquivoDaBase);\n'
    + '      },\n'
    + gravacoesRecusadas(['salvarCampo', 'criarCampo', 'excluirCampo', 'reordenarCampos',
      'criarCanal',
      'salvarItemDoCatalogo', 'criarLista', 'renomearLista', 'excluirLista',
      'usoDoItemDoCatalogo', 'excluirItemDoCatalogo',
      'salvarNivelDeAcesso', 'salvarUsuario',
      'desativarUsuario', 'salvarCanal', 'salvarIdentidade', 'definirLogo',
      'definirSenhaDeAdministrador', 'liberarComSenha', 'salvarCardsDoPainel',
      'editarCaso', 'alterarSituacaoDoCaso', 'salvarComponentesDoPainel',
      'salvarCorretora', 'ocultarCorretora', 'bloquearSusep',
      'desbloquearSusep',
      'salvarAnalise', 'gerarAnalise', 'ocultarAnalise',
      'salvarConfiguracaoDoLegado', 'importarAtendimentosDoChat', 'importarCasos',
      'salvarConfiguracaoDosCadastros', 'salvarArquivoDaAuditoria',
      'arquivarAuditoriaAgora', 'salvarSinalizador', 'ocultarSinalizador',
      'salvarHistoricoDaBase', 'salvarPlanilhaDasAnalises', 'arquivarBaseAgora'])
    + '    };\n'
    + '  }\n'
    + '\n'
    + '  return novaChamada(null, null);\n'
    + '})() } };\n'
    + '<\/script>\n';
}

function gerar(pastaDeSaida) {
  const { ambiente, chamar: chamarDoSistema } = carregar('ana.martins@exemplo.com');
  const chamar = comGravacao(chamarDoSistema);

  // Uma instalação inteira, do zero, igual à que o PO vai rodar no editor.
  chamar('instalarRECC()');

  // Dois casos DE EXEMPLO, só na prévia. O instalador de verdade não semeia
  // dado nenhum — mas uma prévia com a barra dizendo "nenhum registro ainda"
  // não mostraria como a data do último registro se comporta.
  const hoje = new Date();
  const comZero = (n) => (n < 10 ? '0' : '') + n;
  const diasAtras = (dias) => {
    const data = new Date(hoje);
    data.setDate(data.getDate() - dias);
    return comZero(data.getDate()) + '/' + comZero(data.getMonth() + 1)
      + '/' + data.getFullYear();
  };
  const escreverData = (data) => comZero(data.getDate()) + '/'
    + comZero(data.getMonth() + 1) + '/' + data.getFullYear();
  const mesAnoDeHoje = comZero(hoje.getMonth() + 1) + '/' + hoje.getFullYear();

  // Alguns casos no período ANTERIOR, para os cartões terem com o que
  // comparar — senão a prévia mostraria a variação sempre em branco.
  // ------------------------------------------------------------------ CANAL
  // A Mesa Diamante trata CORRETORA: transmissão de proposta, contato com o
  // corretor, prioridade. Poucos casos, e cada um com nome e sobrenome.
  chamar('inserirVariosRegistros_')('BASE_MESA', [
    { Analista: 'Ana Martins', Status: 'Concluído', Canal: 'E-mail',
      'Data de entrada': diasAtras(44), 'Nome do segurado': 'Caso do mês passado',
      'Data da finalização': diasAtras(43) },
    { Analista: 'Diego Castilho', Status: 'Pendente', Canal: 'Chat',
      'Data de entrada': diasAtras(38), 'Nome do segurado': 'Outro do mês passado' }
  ]);

  chamar('inserirVariosRegistros_')('BASE_MESA', [
    { Analista: 'Ana Martins', Status: 'Transmissão pendente', Canal: 'E-mail',
      'Data de entrada': diasAtras(6), 'Horário': '09:14',
      'Nome do segurado': 'Vanessa Duarte Lima', 'Documento (CPF)': '00012345678',
      Corretora: 'Corretora ABC', SUSEP: 'RET00J', Ramo: 'Vida individual',
      'Título do e-mail': 'Proposta parada na transmissão há três dias', Assunto: 'Alteração cadastral' },
    { Analista: 'Ana Martins', Status: 'Pendente', Canal: 'Chat',
      'Data de entrada': diasAtras(5), 'Horário': '11:02',
      'Nome do segurado': 'Otávio Bandeira', 'Documento (CPF)': '00098765432',
      Corretora: 'Corretora XYZ', Ramo: 'Vida em grupo',
      'Título do e-mail': 'Corretor pede prioridade na análise', Assunto: 'Cobrança' },
    { Analista: 'Diego Castilho', Status: '1º contato realizado', Canal: 'Telefone',
      'Data de entrada': diasAtras(4), 'Horário': '14:36',
      'Nome do segurado': 'Luciana Prado', 'Documento (CPF)': '00033344455',
      Corretora: 'Corretora ABC', SUSEP: 'RET00J', Ramo: 'Vida individual',
      'Título do e-mail': 'Retorno sobre documentação pendente', Assunto: 'Alteração cadastral' },
    { Analista: 'Diego Castilho', Status: '2º contato realizado', Canal: 'Telefone',
      'Data de entrada': diasAtras(3), 'Horário': '10:20',
      'Nome do segurado': 'Beatriz Nogueira', 'Documento (CPF)': '00077788899',
      Corretora: 'Corretora ABC', SUSEP: 'RET00J', Ramo: 'Vida em grupo',
      'Título do e-mail': 'Segunda tentativa — corretor não retornou', Assunto: 'Cancelamento' },
    { Analista: 'Ana Martins', Status: 'Não trabalhado', Canal: 'Site',
      'Data de entrada': diasAtras(2), 'Horário': '08:45',
      'Nome do segurado': 'Gustavo Rezende', 'Documento (CPF)': '00011122233',
      Corretora: 'Corretora XYZ', Ramo: 'Vida em grupo',
      'Título do e-mail': 'Entrou hoje, ainda sem tratativa', Assunto: 'Cobrança' },
    // De propósito com uma SUSEP que NÃO está no cadastro de canais: é o
    // achado da Tabela de Corretoras, e a prévia precisa mostrá-lo.
    { Analista: 'Diego Castilho', Status: 'Pendente', Canal: 'Corretora',
      'Data de entrada': diasAtras(2), 'Horário': '15:10',
      'Nome do segurado': 'Helena Braga', 'Documento (CPF)': '00044455566',
      Corretora: 'Corretora Sul Atlântico', SUSEP: 'RET02B', Ramo: 'Vida individual',
      'Título do e-mail': 'Corretora que ainda não está no cadastro', Assunto: 'Cancelamento' },
    { Analista: 'Ana Martins', Status: 'Concluído', Canal: 'E-mail',
      'Data de entrada': diasAtras(1), 'Horário': '16:47',
      'Nome do segurado': 'Ricardo Costa', 'Documento (CPF)': '00055566677',
      Corretora: 'Corretora ABC', SUSEP: 'RET00J', Ramo: 'Vida individual',
      'Data da finalização': diasAtras(1), 'horário da finalização': '17:30',
      'Título do e-mail': 'Resolvido no primeiro contato, sem encaminhar', Assunto: 'Segunda via' },
    { Analista: 'Diego Castilho', Status: 'Concluído', Canal: 'Ouvidoria',
      'Data de entrada': diasAtras(1), 'Horário': '13:05',
      'Nome do segurado': 'Juliana Prado', 'Documento (CPF)': '00099900011',
      Corretora: 'Corretora XYZ', Ramo: 'Vida individual',
      'Data da finalização': diasAtras(1), 'Área responsável': 'Sinistro',
      'Título do e-mail': 'Encaminhado para Sinistro', Assunto: 'Sinistro' }
  ]);

  // Três casos EM ANDAMENTO, para o selo das 48 horas úteis mostrar as três
  // cores (verde, amarelo e vermelho): o carimbo é data E hora, como o sistema
  // grava de verdade.
  const horasAtras = (horas) => new Date(hoje.getTime() - horas * 3600000);
  // O caso do meio fica no AMARELO (faltam 5 das 48 horas úteis) qualquer que
  // seja o dia da semana: anda para trás de 15 em 15 minutos, contando só o
  // expediente, com a mesma conta do sistema. É ele que faz o aviso dos casos
  // perto de vencer aparecer também na Mesa.
  const horasUteisAtras = (horas) => {
    const agora = chamar('relogioDeParede_')(hoje);
    let quando = new Date(hoje);
    while (chamar('minutosUteisEntre_')(chamar('relogioDeParede_')(quando), agora, 495, 1110)
      < horas * 60) {
      quando = new Date(quando.getTime() - 15 * 60000);
    }
    return quando;
  };
  chamar('inserirVariosRegistros_')('BASE_MESA', [
    { Analista: 'Ana Martins', Status: 'Em andamento', Canal: 'E-mail',
      'Data de entrada': diasAtras(1), 'Horário': '10:05',
      'Nome do segurado': 'Camila Teixeira', Corretora: 'Corretora ABC', SUSEP: 'RET00J',
      Ramo: 'Vida individual', 'Título do e-mail': 'Encaminhado hoje para a Cobrança', Assunto: 'Cobrança',
      'Área responsável': 'Cobrança', 'Data do encaminhamento': horasAtras(3),
      'Data em andamento': horasAtras(5) },
    { Analista: 'Diego Castilho', Status: 'Em andamento', Canal: 'Telefone',
      'Data de entrada': diasAtras(5), 'Horário': '09:40',
      'Nome do segurado': 'Rodrigo Alves', Corretora: 'Corretora XYZ', Ramo: 'Vida em grupo',
      'Título do e-mail': 'Aguardando o retorno do Comercial', Assunto: 'Cancelamento',
      'Área responsável': 'Comercial', 'Data do encaminhamento': horasAtras(76),
      'Data em andamento': horasUteisAtras(43) },
    { Analista: 'Ana Martins', Status: 'Em andamento', Canal: 'Chat',
      'Data de entrada': diasAtras(12), 'Horário': '15:20',
      'Nome do segurado': 'Fernanda Lopes', Corretora: 'Corretora ABC', SUSEP: 'RET00J',
      Ramo: 'Vida em grupo', 'Título do e-mail': 'A área não respondeu', Assunto: 'Sinistro',
      'Área responsável': 'Sinistro', 'Data do encaminhamento': horasAtras(24 * 12),
      'Data em andamento': horasAtras(24 * 13) }
  ]);

  // ------------------------------------------------------------------- RET
  /*
   * O VG — Vida em Grupo, o canal piloto.
   *
   * Os quatro casos existem para uma coisa que nenhum outro canal mostra: o
   * ALERTA VERMELHO. Dois estão dentro dos limites e dois estouram — um pela
   * vigência (menos de 18 meses) e outro pela margem (abaixo de 25,5%). Sem
   * um caso em alerta na prévia, ninguém consegue CONFERIR o alerta antes de
   * a operação começar a usar.
   */
  const mesesAtras = (meses) => {
    const quando = new Date();
    quando.setMonth(quando.getMonth() - meses);
    return escreverData(quando);
  };

  chamar('inserirVariosRegistros_')('BASE_VG', [
    {
      'Data do protocolo da solicitação': diasAtras(3), Analista: 'Ana Martins',
      'TK/Assunto': 'TK-88410 · Renovação com reajuste', Entrada: diasAtras(4),
      CNPJ: '11222333000181', Subestipulante: 'Metalúrgica Andrade',
      'Início da vigência': mesesAtras(42), 'Meses de vigência': 42,
      'Quantidade de vidas': 148, 'MOVSINT/MOVESEG': 'MOVSINT',
      SUSEP: 'RET00J', Periodicidade: 'Mensal', Lead: 'Renovação',
      Status: 'Retido', 'Motivo da liberação ou recusa': 'Manteve com reajuste menor',
      'Prêmio mensal': 14820.5, 'Prêmio anual': 177846,
      'Margem de contribuição': 31.2, 'Quantidade de parcelas vencidas': 0,
      Obs: '', 'Mês e ano': mesAnoDeHoje
    },
    {
      // ALERTA pela VIGÊNCIA: 9 meses, abaixo dos 18.
      'Data do protocolo da solicitação': diasAtras(2), Analista: 'Marcos Vieira',
      'TK/Assunto': 'TK-88455 · Inadimplência 2 parcelas', Entrada: diasAtras(2),
      CNPJ: '44555666000122', Subestipulante: 'Transportes Vale Verde',
      'Início da vigência': mesesAtras(9), 'Meses de vigência': 9,
      'Quantidade de vidas': 62, 'MOVSINT/MOVESEG': 'MOVESEG',
      SUSEP: 'RET01A', Periodicidade: 'Trimestral', Lead: 'Inadimplência',
      Status: 'Aguardando', 'Motivo da liberação ou recusa': '',
      'Prêmio mensal': 5240, 'Prêmio anual': 62880,
      'Margem de contribuição': 28.4, 'Quantidade de parcelas vencidas': 2,
      Obs: 'Contato agendado com o RH.', 'Mês e ano': mesAnoDeHoje
    },
    {
      // ALERTA pela MARGEM: 19,8%, abaixo dos 25,5%.
      'Data do protocolo da solicitação': diasAtras(6), Analista: 'Ana Martins',
      'TK/Assunto': 'TK-88302 · Pedido de cancelamento', Entrada: diasAtras(6),
      CNPJ: '77888999000155', Subestipulante: 'Clínica São Bento',
      'Início da vigência': mesesAtras(27), 'Meses de vigência': 27,
      'Quantidade de vidas': 31, 'MOVSINT/MOVESEG': 'MOVSINT',
      SUSEP: 'RET02B', Periodicidade: 'Anual', Lead: 'Cobrança',
      Status: 'Negado', 'Motivo da liberação ou recusa': 'Margem não comporta desconto',
      'Prêmio mensal': 2110.75, 'Prêmio anual': 25329,
      'Margem de contribuição': 19.8, 'Quantidade de parcelas vencidas': 1,
      Obs: '', 'Mês e ano': mesAnoDeHoje
    },
    {
      'Data do protocolo da solicitação': diasAtras(9), Analista: 'Patrícia Nunes',
      'TK/Assunto': 'TK-88190 · Reativação', Entrada: diasAtras(10),
      CNPJ: '99000111000133', Subestipulante: 'Construtora Horizonte',
      'Início da vigência': mesesAtras(63), 'Meses de vigência': 63,
      'Quantidade de vidas': 410, 'MOVSINT/MOVESEG': 'MOVESEG',
      SUSEP: 'RET03C', Periodicidade: 'Semestral', Lead: 'Reativação',
      Status: 'Reativado', 'Motivo da liberação ou recusa': 'Cliente quitou o débito',
      'Prêmio mensal': 39400, 'Prêmio anual': 472800,
      'Margem de contribuição': 27, 'Quantidade de parcelas vencidas': 0,
      Obs: '', 'Mês e ano': mesAnoDeHoje
    },
    {
      // EXATAMENTE 18 meses: a vigência sai em AMARELO — a faixa do meio,
      // pedido do PO. Sem ele, a prévia só mostraria o vermelho e o verde.
      'Data do protocolo da solicitação': diasAtras(1), Analista: 'Marcos Vieira',
      'TK/Assunto': 'TK-88501 · Revisão de reajuste', Entrada: diasAtras(1),
      CNPJ: '22333444000166', Subestipulante: 'Padaria Grand Line',
      'Início da vigência': mesesAtras(18), 'Meses de vigência': 18,
      'Quantidade de vidas': 24, 'MOVSINT/MOVESEG': 'MOVSINT',
      SUSEP: 'RET04D', Periodicidade: 'Mensal', Lead: 'Renovação',
      Status: 'Aguardando', 'Motivo da liberação ou recusa': '',
      'Prêmio mensal': 1890, 'Prêmio anual': 22680,
      'Margem de contribuição': 29.5, 'Quantidade de parcelas vencidas': 0,
      Obs: '', 'Mês e ano': mesAnoDeHoje
    }
  ]);

  // A RET trata RETENÇÃO: o cliente pediu para cancelar, e o analista
  // tenta manter. A demanda é outra, e por isso as colunas são outras —
  // proposta, apólice, prêmio, motivo do cancelamento, tentativas de contato.
  chamar('inserirVariosRegistros_')('BASE_RET', [
    { analista: 'Marcos Vieira', status: 'Concluído',
      'data de recepção do protocolo': diasAtras(41),
      'nome do cliente': 'Retenção do mês passado', protocolo: 'RET-2026-0891' },
    { analista: 'Patrícia Nunes', status: 'Pendente',
      'data de recepção do protocolo': diasAtras(36),
      'nome do cliente': 'Outra do mês passado', protocolo: 'RET-2026-0892' }
  ]);

  // O Status proposta, montado como o PO monta pelas telas de Configurações: a
  // lista, o campo, "só quando o Status for Retido" e a parada do prazo do
  // Retido. A senha de administrador é só da prévia: o instalador de verdade
  // não define senha nenhuma — quem define é o primeiro administrador.
  chamar('definirSenhaDeAdministrador')('previa-do-recc', '');
  chamar('liberarComSenha')('previa-do-recc');
  const retDaPrevia = chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_RET');
  const listaDaProposta = chamar('criarLista')('Status proposta');
  ['Transmitido', 'Aguardando transmissão', 'Sem alteração'].forEach((nome, i) => {
    chamar('salvarItemDoCatalogo')({ tipo: listaDaProposta, canalId: '', nome: nome,
      ordem: i + 1, ativo: true, cor: ['bom', 'atencao', 'destaque'][i] });
  });
  chamar('criarCampo')(retDaPrevia.id, { rotulo: 'Status proposta', tipo: 'seletor',
    secao: 'Seguro', descricao: 'Aparece só quando o status é Retido.' });
  const campoDaProposta = chamar('listarCamposDoCanal')(retDaPrevia.id)
    .find((c) => c.cabecalho === 'Status proposta');
  chamar('salvarCampo')({ id: campoDaProposta.id, rotulo: 'Status proposta', secao: 'Seguro',
    descricao: 'Aparece só quando o status é Retido.', tipo: 'seletor',
    catalogo: listaDaProposta, obrigatorio: false, ativo: true,
    mostrarSe: { campo: 'status', valores: ['Retido'] } });
  // Etapa 93: o Tipo de emissão do PO, como 7º filtro do Trabalho da RET.
  const listaDaEmissao = chamar('criarLista')('Tipo de emissão');
  ['PPW', 'Emissão manual', 'Salesforce', 'Kivida'].forEach((nome, i) => {
    chamar('salvarItemDoCatalogo')({ tipo: listaDaEmissao, canalId: '', nome, ordem: i + 1, ativo: true });
  });
  chamar('criarCampo')(retDaPrevia.id, { rotulo: 'Tipo de emissão', tipo: 'seletor', secao: 'Seguro' });
  const campoDaEmissao = chamar('listarCamposDoCanal')(retDaPrevia.id).find((c) => c.rotulo === 'Tipo de emissão');
  chamar('salvarCampo')({ id: campoDaEmissao.id, rotulo: 'Tipo de emissão', secao: 'Seguro', tipo: 'seletor',
    catalogo: listaDaEmissao, obrigatorio: false, ativo: true });
  chamar('esquecerCacheDaConfiguracao_()');
  chamar('acrescentarOTipoDeEmissaoNosFiltrosDaRet_')([], []);
  const sinalizadorDaRet = chamar('listarSinalizadores')()
    .find((k) => String(k.canalId) === String(retDaPrevia.id));
  chamar('salvarSinalizador')({ id: sinalizadorDaRet.id, nome: sinalizadorDaRet.nome,
    canalId: sinalizadorDaRet.canalId, prazo: sinalizadorDaRet.prazo,
    unidade: sinalizadorDaRet.unidade, aviso: sinalizadorDaRet.aviso, colunaQueLiga: '',
    colunaDaData: '', colunaDaHora: '',
    inicioDoExpediente: sinalizadorDaRet.inicioDoExpediente,
    fimDoExpediente: sinalizadorDaRet.fimDoExpediente, ordem: sinalizadorDaRet.ordem,
    ativo: true, statusComCondicao: 'Retido', colunaDaCondicao: 'Status proposta',
    valoresDaCondicao: ['Transmitido', 'Sem alteração'],
    colunaDaDataDaCondicao: 'Data do status proposta' });

  // Três Retidos, um em cada situação do prazo: esperando a transmissão (no
  // prazo e fora dele) e já transmitido.
  const horasAtrasDaRet = (horas) => new Date(hoje.getTime() - horas * 3600000);
  chamar('inserirVariosRegistros_')('BASE_RET', [
    { analista: 'Ana Martins', status: 'Retido', 'Status proposta': 'Aguardando transmissão',
      'data de recepção do protocolo': diasAtras(1),
      'nome do cliente': 'Retido aguardando 1', protocolo: 'RET-2026-1201', canal: 'Telefone' },
    { analista: 'Marcos Vieira', status: 'Retido', 'Status proposta': 'Transmitido',
      'Data do status proposta': horasAtrasDaRet(30),
      'data de recepção do protocolo': diasAtras(3),
      'nome do cliente': 'Retido transmitido', protocolo: 'RET-2026-1202', canal: 'E-mail' },
    { analista: 'Patrícia Nunes', status: 'Retido', 'Status proposta': 'Aguardando transmissão',
      'data de recepção do protocolo': diasAtras(9),
      'nome do cliente': 'Retido aguardando 9', protocolo: 'RET-2026-1203', canal: 'Site' }
  ]);

  // Casos recém-cadastrados, para o selo da RET mostrar verde e amarelo (os de
  // sete dias ou mais, abaixo, já mostram o vermelho).
  chamar('inserirVariosRegistros_')('BASE_RET', [
    { analista: 'Ana Martins', status: 'Pendente',
      'data de recepção do protocolo': diasAtras(0),
      'nome do cliente': 'Cliente Fictício 101', protocolo: 'RET-2026-1101', canal: 'Telefone' },
    { analista: 'Marcos Vieira', status: 'Pendente',
      'data de recepção do protocolo': diasAtras(2),
      'nome do cliente': 'Cliente Fictício 102', protocolo: 'RET-2026-1102', canal: 'E-mail' },
    { analista: 'Patrícia Nunes', status: 'Pendente',
      'data de recepção do protocolo': diasAtras(4),
      'nome do cliente': 'Cliente Fictício 103', protocolo: 'RET-2026-1103', canal: 'Site' }
  ]);

  chamar('inserirVariosRegistros_')('BASE_RET', [
    {
      'data de recepção do protocolo': diasAtras(7), analista: 'Ana Martins',
      SUSEP: 'RET00J', segmento: 'Diamante',
      'Código origem da proposta': '0000000101', 'número da proposta': '0000010024',
      'nome do cliente': 'Cliente Fictício 024', 'cod produto': '0000000031',
      produto: 'Prestamista', sistema: 'SIVIDA',
      'valor do prêmio': 1284.9, 'valor do prêmio retido': 1284.9,
      'prêmio mensal': 107.08, canal: 'Corretora',
      protocolo: 'RET-2026-1024', cod_sucursal: '0000000012', cod_ramo: '0000000993',
      Num_apolice: '0000020024', CPF: '00900000001', status: 'Concluído',
      'Forma de pagamento': 'Débito em conta',
      'motivo do cancelamento': 'Outros', 'e-mail': 'cliente24@example.invalid',
      'telefones de contato': '11900000024', 'tentativas de contato': 2,
      'data da transmissão': diasAtras(2),
      descrição: 'Cliente aceitou manter com desconto na renovação.'
    },
    {
      'data de recepção do protocolo': diasAtras(6), analista: 'Patrícia Nunes',
      SUSEP: '7654321', segmento: 'Demais corretoras',
      'Código origem da proposta': '0000000102', 'número da proposta': '0000010023',
      'nome do cliente': 'Cliente Fictício 023', 'cod produto': '0000000032',
      produto: 'Vida Coletiva', sistema: 'SIVIDA',
      'valor do prêmio': 3410.5, 'valor do prêmio retido': 0,
      'prêmio mensal': 0, canal: 'Telefone',
      protocolo: 'RET-2026-1023', cod_sucursal: '0000000012', cod_ramo: '0000000993',
      Num_apolice: '0000020023', CPF: '00900000002', status: 'Não trabalhado',
      'Forma de pagamento': 'Boleto',
      'motivo do cancelamento': 'Coberturas', 'e-mail': 'cliente23@example.invalid',
      'telefones de contato': '11900000023', 'tentativas de contato': 0,
      descrição: 'Entrou na fila hoje, sem contato ainda.'
    },
    {
      'data de recepção do protocolo': diasAtras(5), analista: 'Marcos Vieira',
      SUSEP: 'RET00J', segmento: 'Diamante',
      'Código origem da proposta': '0000000103', 'número da proposta': '0000010022',
      'nome do cliente': 'Cliente Fictício 022', 'cod produto': '0000000033',
      produto: 'Vida Individual', sistema: 'SIVIDA',
      'valor do prêmio': 890, 'valor do prêmio retido': 0,
      'prêmio mensal': 0, canal: 'E-mail',
      protocolo: 'RET-2026-1022', cod_sucursal: '0000000012', cod_ramo: '0000000993',
      Num_apolice: '0000020022', CPF: '00900000003', status: '2º contato realizado', 'Data do 1º contato': diasAtras(4), 'Data do 2º contato': diasAtras(3),
      'Forma de pagamento': 'Cartão de crédito',
      'motivo do cancelamento': 'Dificuldade financeira',
      'e-mail': 'cliente22@example.invalid',
      'telefones de contato': '11900000022', 'tentativas de contato': 1,
      descrição: 'Cliente pediu para retornar na segunda-feira.'
    },
    {
      'data de recepção do protocolo': diasAtras(4), analista: 'Ana Martins',
      SUSEP: 'RET00J', segmento: 'Diamante',
      'Código origem da proposta': '0000000104', 'número da proposta': '0000010021',
      'nome do cliente': 'Cliente Fictício 021', 'cod produto': '0000000031',
      produto: 'Prestamista', sistema: 'SIVIDA',
      'valor do prêmio': 2140.75, 'valor do prêmio retido': 2140.75,
      'prêmio mensal': 178.4, canal: 'Corretora',
      protocolo: 'RET-2026-1021', cod_sucursal: '0000000012', cod_ramo: '0000000993',
      Num_apolice: '0000020021', CPF: '00900000004', status: '1º contato realizado', 'Data do 1º contato': diasAtras(2),
      'Forma de pagamento': 'PIX',
      'motivo do cancelamento': 'Aumento do prêmio na renovação',
      'e-mail': 'cliente21@example.invalid',
      'telefones de contato': '11900000021', 'tentativas de contato': 3,
      descrição: 'Negociação em andamento com a área comercial.'
    },
    {
      'data de recepção do protocolo': diasAtras(3), analista: 'Marcos Vieira',
      SUSEP: '7654321', segmento: 'Demais corretoras',
      'Código origem da proposta': '0000000105', 'número da proposta': '0000010020',
      'nome do cliente': 'Cliente Fictício 020', 'cod produto': '0000000032',
      produto: 'Vida Coletiva', sistema: 'SIVIDA',
      'valor do prêmio': 5620, 'valor do prêmio retido': 0,
      'prêmio mensal': 0, canal: 'Ouvidoria',
      protocolo: 'RET-2026-1020', cod_sucursal: '0000000012', cod_ramo: '0000000993',
      Num_apolice: '0000020020', CPF: '00900000005', status: 'Pendente', 'Data do 1º contato': diasAtras(2),
      'Forma de pagamento': 'Boleto',
      'motivo do cancelamento': 'Proposta de concorrente',
      'e-mail': 'cliente20@example.invalid',
      'telefones de contato': '11900000020', 'tentativas de contato': 2,
      descrição: 'Enviada proposta de contraoferta; aguardando resposta.'
    },
    {
      'data de recepção do protocolo': diasAtras(2), analista: 'Ana Martins',
      SUSEP: 'RET00J', segmento: 'Diamante',
      'Código origem da proposta': '0000000106', 'número da proposta': '0000010019',
      'nome do cliente': 'Cliente Fictício 019', 'cod produto': '0000000033',
      produto: 'Vida Individual', sistema: 'SIVIDA',
      'valor do prêmio': 1180.4, 'valor do prêmio retido': 1180.4,
      'prêmio mensal': 98.37, canal: 'Site',
      protocolo: 'RET-2026-1019', cod_sucursal: '0000000012', cod_ramo: '0000000993',
      Num_apolice: '0000020019', CPF: '00900000006', status: 'Concluído',
      'Forma de pagamento': 'Débito em conta',
      'motivo do cancelamento': 'Portabilidade',
      'e-mail': 'cliente19@example.invalid',
      'telefones de contato': '11900000019', 'tentativas de contato': 1,
      'data da transmissão': diasAtras(1),
      'Novo cod origem proposta': '0000000201', 'novo numero da proposta': '0000010119',
      descrição: 'Portabilidade revertida; nova proposta emitida.'
    },
    {
      'data de recepção do protocolo': diasAtras(1), analista: 'Marcos Vieira',
      SUSEP: 'RET00J', segmento: 'Diamante',
      'Código origem da proposta': '0000000107', 'número da proposta': '0000010018',
      'nome do cliente': 'Cliente Fictício 018', 'cod produto': '0000000031',
      produto: 'Prestamista', sistema: 'SIVIDA',
      'valor do prêmio': 760.2, 'valor do prêmio retido': 0,
      'prêmio mensal': 0, canal: 'URA',
      protocolo: 'RET-2026-1018', cod_sucursal: '0000000012', cod_ramo: '0000000993',
      Num_apolice: '0000020018', CPF: '00900000007', status: 'Aguardando transmissão',
      'Forma de pagamento': 'Boleto',
      'motivo do cancelamento': 'Insatisfação com atendimento',
      'e-mail': 'cliente18@example.invalid',
      'telefones de contato': '11900000018', 'tentativas de contato': 0,
      descrição: 'Chegou pela URA; sem tratativa até agora.'
    }
  ]);

  // A história de cada caso. Na prévia os casos entram direto na base, sem
  // passar pelo cadastro — então a trilha ficaria vazia, e o modal abriria
  // sem histórico nenhum. Aqui escrevemos os passos que o cadastro teria
  // escrito, para a prévia mostrar como a tela fica com um caso vivido.
  const donos = chamar('lerRegistros_("USUARIOS")');
  const porNome = {};
  donos.forEach((usuario) => { porNome[usuario.Nome] = usuario.Id; });

  [['BASE_RET', 'analista'], ['BASE_MESA', 'Analista']].forEach(([aba, coluna]) => {
    chamar('lerRegistros_')(aba).forEach((caso) => {
      chamar('inserirRegistro_')('AUDITORIA', {
        DataHora: new Date(), UsuarioId: porNome[caso[coluna]] || '',
        Acao: 'caso.criar', Entidade: aba, RegistroId: caso.__id, Detalhe: aba
      });
      if (String(caso.status || caso.Status || '').indexOf('Conclu') === 0) {
        chamar('inserirRegistro_')('AUDITORIA', {
          DataHora: new Date(), UsuarioId: porNome[caso[coluna]] || '',
          Acao: 'caso.status', Entidade: aba, RegistroId: caso.__id,
          Detalhe: 'de "1º contato realizado" para "Concluído"'
        });
      }
    });
  });

  // Nome, cargo e canal de EXEMPLO, para a barra superior mostrar como fica
  // na operação. O instalador cria o primeiro administrador com o nome tirado
  // do e-mail, e quem ajusta depois é o próprio administrador.
  const eu = chamar('usuarioAtual_()').usuario;
  const cargo = chamar('lerRegistros_("CATALOGO")')
    .find((item) => item.Tipo === 'CARGO' && item.Nome === 'Analista RET');
  chamar('atualizarRegistro_')('USUARIOS', eu.Id, {
    Nome: 'Ana Martins',
    CargoId: cargo.Id,
  });

  // Os outros analistas, para os seletores de responsável terem gente dentro.
  // Só na prévia: o instalador de verdade cadastra um administrador e mais
  // ninguém — quem cadastra o time é o administrador, em Configurações.
  const nivelOperacao = chamar('lerRegistros_("CATALOGO")')
    .find((i) => i.Tipo === 'NIVEL_ACESSO' && i.Nome === 'Operação');
  //
  // COM CANAL, e um deles de FÉRIAS. As duas coisas são o que a Importação
  // mostra agora: ela divide o lote só entre quem é do canal escolhido, e
  // quem está de férias aparece embaixo, fora da divisão, com o motivo. Sem
  // canal nenhum aqui, a tela da prévia abriria com a lista vazia — que é o
  // comportamento certo e a pior foto possível para o README.
  const canalDaRet = chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_RET');
  const canalDaMesa = chamar('canaisVisiveis_()').find((c) => c.aba === 'BASE_MESA');
  [['Diego Castilho', 'diego@exemplo.com', canalDaMesa.id, 'Disponível'],
   ['Marcos Vieira', 'marcos@exemplo.com', canalDaRet.id, 'Disponível'],
   ['Patrícia Nunes', 'patricia@exemplo.com', canalDaRet.id, 'Férias']]
    .forEach(([nome, email, canalId, disponibilidade]) => {
      chamar('salvarUsuario')({
        nome, email, canalId, disponibilidade,
        nivelAcessoId: nivelOperacao.Id, ativo: true
      });
    });
  // E quem abre a prévia é da RET, senão o painel dela nasce sem equipe.
  chamar('atualizarRegistro_')('USUARIOS', eu.Id, { CanalId: canalDaRet.id });
  chamar('esquecerEstruturaLida_()');

  // Uma coluna SUA na RET — escrita direto na planilha, sem campo —, com valor em
  // dois casos: é o que "Trabalhar no caso" deixa corrigir ali mesmo, e o que o
  // laudo da Estrutura cita como "coluna sua", sem alarme.
  const abaDaRet = ambiente.planilha.getSheetByName('BASE_RET');
  abaDaRet.insertColumnsBefore(3, 1);
  abaDaRet.getRange(1, 3).setNumberFormat('@');
  abaDaRet.getRange(1, 3).setValue('Observação da operação');
  chamar('esquecerEstruturaLida_()');
  chamar('lerRegistros_')('BASE_RET').slice(-2).forEach((caso, i) => {
    chamar('atualizarRegistro_')('BASE_RET', caso.__id,
      { 'Observação da operação': i ? 'Cliente pediu retorno após 14h' : 'ligar  depois  das 14h' });
  });

  const pacote = chamar('pacoteDePartida()');

  // O formulário de cado canal e alguns exemplos de SUSEP, para a tela de
  // cadastro funcionar de verdade dentro da prévia.
  // As SUSEPs vêm com LETRA, como a operação as escreve — "RET00J". É o
  // formato que o PO confirmou, e a prévia precisa mostrar isso: uma SUSEP só
  // de dígito na foto do README ensinaria o formato errado.
  chamar('inserirVariosRegistros_')('CORRETORAS', [
    { SUSEP: 'RET00J', Corretora: 'Corretora ABC', Sucursal: '12',
      Segmento: 'Diamante', Consultor: 'Marina Alencar' },
    { SUSEP: 'RET01A', Corretora: 'Corretora Horizonte', Sucursal: '12',
      Segmento: 'Diamante', Consultor: 'Marina Alencar' },
    { SUSEP: 'RET02B', Corretora: 'Agência Central', Sucursal: '58',
      Segmento: 'Demais corretoras', Consultor: 'Rogério Pinto' },
    { SUSEP: 'RET03C', Corretora: 'Corretora Novo Norte', Sucursal: '58',
      Segmento: 'Demais corretoras', Consultor: '' }
  ]);
  // A planilha dos ATENDIMENTOS DO CHAT, que a Produtividade da Mesa soma aos
  // casos do sistema. Os cabeçalhos são de outro sistema ("Atendente", e não
  // "Analista"), e a planilha NÃO traz a corretora nem o consultor: eles vêm do
  // cadastro, pela SUSEP — é isso que a prévia precisa mostrar. Há de propósito
  // um nome em duas grafias, um analista que não é usuário, uma SUSEP fora do
  // cadastro e uma linha sem SUSEP.
  const linhaDoChat = (dias, hora, atendente, susep, assunto, ramo) =>
    [diasAtras(dias) + (hora ? ' ' + hora : ''), atendente, susep, assunto, ramo];
  const idDoChat = ambiente.criarPlanilhaExterna('Atendimentos', [
    ['Data', 'Atendente', 'SUSEP', 'Assunto', 'Ramo'],
    linhaDoChat(0, '09:12', 'Ana Martins', 'RET00J', 'Cancelamento', 'Vida Individual'),
    linhaDoChat(0, '10:40', 'Diego Castilho', 'RET00J', 'Cobrança', 'VG'),
    linhaDoChat(1, '14:05', 'diego castilho', 'RET01A', 'Segunda via', 'Vida em grupo'),
    linhaDoChat(2, '11:30', 'Ana Martins', 'RET02B', 'Sinistro', 'Vida Individual'),
    linhaDoChat(3, '16:20', 'Bianca Souza', 'RET00J', 'Cancelamento', 'Vida Individual'),
    linhaDoChat(4, '08:55', 'Bianca Souza', 'RET03C', 'Alteração cadastral', 'VG'),
    linhaDoChat(5, '13:45', 'Diego Castilho', 'RET00J', 'Cobrança', 'Vida Individual'),
    linhaDoChat(6, '15:10', 'Ana Martins', 'RET04D', 'Cancelamento', 'Vida Individual'),
    linhaDoChat(7, '09:30', 'Bianca Souza', 'RET01A', 'Cobrança', 'Vida em grupo'),
    linhaDoChat(9, '10:15', 'Ana Martins', 'RET00J', 'Segunda via', 'Vida Individual'),
    linhaDoChat(12, '17:00', 'Diego Castilho', 'RET02B', 'Cancelamento', 'VG'),
    linhaDoChat(15, '12:20', 'Bianca Souza', '', 'Cobrança', ''),
    linhaDoChat(40, '09:00', 'Ana Martins', 'RET00J', 'Cancelamento', 'Vida Individual')
  ]);
  // Pela porta de verdade: a importação do chat, com o de-para da tela.
  chamar('importarAtendimentosDoChat')({
    fonte: { tipo: 'planilha', planilhaId: idDoChat, aba: 'Atendimentos' },
    dePara: [{ daFonte: 'Data', paraAColuna: 'Data' }, { daFonte: 'Atendente', paraAColuna: 'Analista' },
      { daFonte: 'SUSEP', paraAColuna: 'SUSEP' }, { daFonte: 'Assunto', paraAColuna: 'Assunto' },
      { daFonte: 'Ramo', paraAColuna: 'Ramo' }],
    origem: 'Chat de outubro'
  });

  // Os dois tipos de bloqueio e uma linha antiga, sem tipo — as três
  // etiquetas que a lista mostra.
  chamar('inserirRegistro_')('SUSEP_BLOQUEADAS', {
    SUSEP: 'RET99Z', NomeCorretora: 'Corretora XYZ', Sucursal: '12',
    CoordenadorComercial: 'Coordenação Sul', BloqueadaEm: new Date(),
    BloqueadaPor: 'Companhia'
  });
  chamar('inserirRegistro_')('SUSEP_BLOQUEADAS', {
    SUSEP: 'RET98Y', NomeCorretora: 'Corretora Litoral', Sucursal: '58',
    CoordenadorComercial: 'Coordenação Norte', BloqueadaEm: new Date(),
    BloqueadaPor: 'Corretora'
  });
  chamar('inserirRegistro_')('SUSEP_BLOQUEADAS', {
    SUSEP: 'RET97X', NomeCorretora: 'Corretora Antiga', Sucursal: '12',
    CoordenadorComercial: '', BloqueadaEm: new Date()
  });

  const formularios = {};
  const paineis = {};
  pacote.canais.forEach((canal) => {
    formularios[canal.id] = chamar('formularioDoCanal')(canal.id);

    // O painel sem filtro, e uma variação por opção de cada filtro. Guardar
    // só o que muda (cartões, fila e totais) evita repetir as listas de
    // opções em dezenas de cópias.
    // Sem período (Etapa 84): um painel por sub-aba — o canal sem sub-abas
    // responde igual nas duas.
    function painelDaAba(subAba) {
      const base = chamar('resumoDoCanal')(canal.id, {}, null, '', true, subAba);
      const variantes = {};
      base.filtrosDisponiveis.forEach((filtro) => {
        filtro.opcoes.forEach((opcao) => {
          const escolha = {};
          escolha[filtro.chave] = opcao.valor;
          const resumo = chamar('resumoDoCanal')(canal.id, escolha, null, '', false, subAba);
          variantes[filtro.chave + '=' + opcao.valor] = {
            cartoes: resumo.cartoes, fila: resumo.fila, total: resumo.total
          };
        });
      });
      return { base, variantes };
    }
    const abas = { 1: painelDaAba(1), 2: painelDaAba(2) };
    const base = { fila: abas[1].base.fila.concat(abas[2].base.fila) };

    // "Trabalhar no caso" abre direto a edição: a leitura saiu do sistema, e
    // a prévia não guarda mais a resposta dela.
    const paraEditar = {};
    const situacoes = {};
    base.fila.forEach((caso) => {
      paraEditar[caso.id] = chamar('casoParaEditar')(canal.id, caso.id);
      situacoes[caso.id] = chamar('situacoesParaTrocar')(canal.id, caso.id);
    });

    paineis[canal.id] = { abas, paraEditar, situacoes };
  });
  const suseps = {
    '1234567': chamar('consultarSusep')('1234567'),
    '7654321': chamar('consultarSusep')('7654321')
  };

  // O selo da proposta repetida, respondido pelo servidor de verdade para a
  // proposta de cada caso da prévia — no cadastro (sem Id) e na edição do
  // próprio caso (com o Id, que sai da conta). Proposta que não está na base
  // da prévia é única de verdade, e a resposta dela também vem do servidor.
  const propostas = { avulsa: null };
  pacote.canais.forEach((canal) => {
    const paraEditar = (paineis[canal.id] || {}).paraEditar || {};
    Object.keys(paraEditar).forEach((id) => {
      const proposta = String((paraEditar[id].valores || {}).numerodaproposta || '');
      if (!proposta) return;
      propostas[proposta + '|'] = chamar('conferirPropostaRepetida')(proposta, canal.id, '', '');
      propostas[proposta + '|' + id] =
        chamar('conferirPropostaRepetida')(proposta, canal.id, '', id);
      if (!propostas.avulsa) {
        propostas.avulsa = chamar('conferirPropostaRepetida')('9-9999999', canal.id, '', '');
      }
    });
  });

  // Uma senha de administrador, só na prévia, para o diálogo das ações sem
  // desfazer aparecer. O instalador de verdade não define senha nenhuma —
  // quem define é o primeiro administrador, na própria tela.
  // (definida acima, junto do Status proposta.)

  // A tela de Configurações, respondida pelo servidor de verdade.
  const opcoesDeCampo = chamar('opcoesDeConfiguracaoDeCampo()');
  const camposPorCanal = {};
  pacote.canais.forEach((canal) => {
    camposPorCanal[canal.id] = chamar('listarCamposDoCanal')(canal.id);
  });
  const listas = {};
  const carimboDasListas = {};
  opcoesDeCampo.tiposDeCatalogo.forEach((tipo) => {
    listas[tipo] = chamar('listarCatalogo')(tipo, '');
    carimboDasListas[tipo] = chamar('opcoesDoCarimboDoItem')(tipo);
  });

  const cards = {};
  const opcoesDoGrafico = {};
  const componentes = {};
  const importacao = {};
  pacote.canais.forEach((canal) => {
    cards[canal.id] = chamar('listarCardsDoPainel')('trabalho', canal.id);
    opcoesDoGrafico[canal.id] = chamar('opcoesDosGraficos')(canal.id);
    componentes[canal.id] = chamar('listarComponentesDoPainel')(canal.id);
    importacao[canal.id] = chamar('opcoesDaImportacaoDeCasos')(canal.id);
  });

  const configuracoes = {
    cards: cards,
    cadastros: chamar('configuracaoDosCadastros()'),
    chatDaImportacao: chamar('opcoesDaImportacaoDoChat()'),
    arquivoDaAuditoria: chamar('configuracaoDoArquivoDaAuditoria()'),
    arquivoDaBase: chamar('configuracaoDoArquivoDaBase()'),
    resumo: chamar('resumoDasConfiguracoes()'),
    opcoesDeCampo: opcoesDeCampo,
    opcoesDeNivel: chamar('opcoesDeNivelDeAcesso()'),
    campos: camposPorCanal,
    usuarios: chamar('listarUsuarios()'),
    niveis: chamar('listarNiveisDeAcesso()'),
    listas: listas,
    carimboDasListas: carimboDasListas,
    canais: chamar('listarCanaisConfiguraveis()'),
    laudo: chamar('conferirEstruturaDaPlanilha()'),
    trilha: chamar('listarAuditoria')(40),
    erros: chamar('listarErros')(40),
    opcoesDoGrafico: opcoesDoGrafico,
    componentes: componentes,
    opcoesDeAnalise: chamar('opcoesDeAnalise()'),
    analises: chamar('listarAnalises()'),
    opcoesDeSinalizador: chamar('opcoesDeSinalizador()'),
    sinalizadores: chamar('listarSinalizadores()'),
    propostasRepetidas: chamar('propostasRepetidas()'),
    diagnostico: chamar('diagnosticoDoSistema()'),
    raioX: chamar('raioXDaVelocidade()')
  };

  // A busca, com alguns termos já procurados de verdade. A prévia é estática:
  // guardamos a resposta que o servidor deu para cada um.
  const termosDeExemplo = ['ret-2026', 'cliente fictício 021', '00900000001',
    'vanessa', 'corretora abc', '1234567'];
  const resultadosDaBusca = {};
  termosDeExemplo.forEach((termo) => {
    resultadosDaBusca[termo] = chamar('buscarCasos')(termo, [], false);
  });
  const opcoesDaBusca = chamar('opcoesDaBusca()');

  const busca = {
    opcoes: opcoesDaBusca,
    legado: chamar('configuracaoDoLegado()'),
    resultados: resultadosDaBusca,
    origensVazias: opcoesDaBusca.canais.map((canal) => ({
      tipo: 'canal', id: canal.id, nome: canal.nome, icone: canal.icone,
      colunas: [], casos: [], aviso: ''
    }))
  };

  // A Produtividade RECC, calculado de verdade para cado canal — e o
  // detalhamento de cada ponto de cada gráfico, para os cliques funcionarem.
  const paineisAnaliticos = {};
  const detalhesDoPainel = {};
  const exportados = {};
  pacote.canais.forEach((canal) => {
    const analitico = chamar('produtividadeDaEquipe')(canal.id, {}, ABERTURA);
    paineisAnaliticos[canal.id] = analitico;
    analitico.componentes.forEach((componente) => {
      exportados[componente.id] =
        chamar('exportarComponente')(canal.id, componente.id, {}, ABERTURA);
      componente.pontos.forEach((ponto) => {
        detalhesDoPainel[canal.id + '|' + componente.id + '|' + ponto.chave] =
          chamar('detalharComponente')(canal.id, componente.id, ponto.chave, {}, ABERTURA);
      });
    });
  });
  const relatorios = {};
  pacote.canais.forEach((canal) => {
    const opcoes = chamar('opcoesDoRelatorio')(canal.id);
    const pedido = { relatorio: 'todos', periodo: ABERTURA,
      colunas: opcoes.colunas.filter((c) => c.marcada).map((c) => c.cabecalho) };
    relatorios[canal.id] = {
      opcoes,
      conferido: chamar('relatorioDeCasos')(canal.id, Object.assign({ soConferir: true }, pedido)),
      arquivo: chamar('relatorioDeCasos')(canal.id, pedido)
    };
  });
  // A Agenda da Mesa, com o formulário de verdade e três reuniões de exemplo.
  const mesaDaPrevia = pacote.canais.filter((canal) => canal.aba === 'BASE_MESA')[0];
  const reuniaoDeExemplo = (linha, data, corretora, assunto, status, r1, r2) => ({ linha, valores: {
    data, gerente: 'Gerente Fictício', consultor: 'Consultor Fictício', corretora, analista: 'Ana Martins',
    area: 'Comercial', segurado: 'Estipulante Fictício', participantes: 'Corretor; Mesa', assunto,
    obs: '', acoes: 'Enviar proposta revisada', chamado: '', status, report1: r1, report2: r2, report3: '' } });
  const agenda = mesaDaPrevia ? {
    canal: { id: mesaDaPrevia.id, nome: mesaDaPrevia.nome },
    campos: chamar('formularioDaAgenda_')(chamar('canalPeloId_')(mesaDaPrevia.id), chamar('usuarioAtual_()')),
    total: 3,
    reunioes: [
      reuniaoDeExemplo(4, '05/11/2026', 'Corretora Fictícia Sul', 'Renovação da carteira', 'Pendente', '', ''),
      reuniaoDeExemplo(3, '14/10/2026', 'Corretora Fictícia Norte', 'Sinistralidade', 'Acompanhar por 3 meses', '29/10/2026', ''),
      reuniaoDeExemplo(2, '10/09/2026', 'Corretora Fictícia Centro', 'Cobrança', 'Concluído', '25/09/2026', '10/10/2026')],
    podeRegistrar: true,
    podeEditar: true
  } : null;

  const analitico = {
    paineis: paineisAnaliticos,
    detalhes: detalhesDoPainel,
    exportados: exportados,
    relatorios: relatorios
  };

  // Uma dos canais da prévia mostra o aviso de janela parcial, para ele poder
  // ser VISTO. Sem isto, o aviso mais importante do sistema em volume alto
  // seria o único pedaço que ninguém consegue olhar antes de a base crescer.
  const canalDoAviso = pacote.canais[0].id;
  analitico.paineis[canalDoAviso].truncada = true;
  analitico.paineis[canalDoAviso].linhasLidas = 5000;

  // A Tabela de Corretoras, com alguns filtros já respondidos.
  const tabelasDeCorretoras = { '|': chamar('tabelaDeCorretoras')('', '') };
  tabelasDeCorretoras['|'].segmentos.forEach((seg) => {
    tabelasDeCorretoras['|' + seg] = chamar('tabelaDeCorretoras')('', seg);
  });
  const corretoras = {
    tabelas: tabelasDeCorretoras,
    origem: chamar('origemDosCadastros()'),
    bloqueadas: chamar('resumoDasSusepsBloqueadas')(''),
    exportado: chamar('exportarCorretoras')('', ''),
    importacoes: chamar('opcoesDaImportacao()'),
    conferidos: conferenciasDeExemplo(chamar)
  };

  // E a mesma instalação vista por quem não está cadastrado.
  ambiente.definirEmail('nao.cadastrado@exemplo.com');
  const telaSemAcesso = chamar('doGet()').getContent();
  ambiente.definirEmail('ana.martins@exemplo.com');

  const paginaDoSistema = chamar('doGet()').getContent().replace(
    '</head>',
    pontePreparada({
      pacoteDePartida: pacote, formularios, suseps, propostas, paineis, configuracoes,
      busca, analitico, corretoras, importacao, agenda
    })
      + '</head>');

  fs.mkdirSync(pastaDeSaida, { recursive: true });
  fs.writeFileSync(path.join(pastaDeSaida, 'sistema.html'), paginaDoSistema);
  fs.writeFileSync(path.join(pastaDeSaida, 'sem-acesso.html'), telaSemAcesso);

  console.log('Prévia gerada em ' + pastaDeSaida);
  if (process.env.PGO_GRAVAR_CHAMADAS) {
    fs.writeFileSync(process.env.PGO_GRAVAR_CHAMADAS, JSON.stringify(chamadasGravadas));
    console.log('  ' + chamadasGravadas.length + ' chamadas gravadas em ' + process.env.PGO_GRAVAR_CHAMADAS);
  }
  console.log('  sistema.html    ' + paginaDoSistema.length + ' bytes  ('
    + pacote.menu.length + ' itens de menu, nível ' + pacote.usuario.nivelAcesso
    + ', ' + Object.keys(formularios).length + ' formulários, '
    + Object.keys(paineis).length + ' painéis, '
    + configuracoes.resumo.secoes.length + ' seções de configuração)');
  console.log('  sem-acesso.html ' + telaSemAcesso.length + ' bytes');
  return { paginaDoSistema, telaSemAcesso, pacote };
}

if (require.main === module) {
  gerar(process.argv[2] ? path.resolve(process.argv[2]) : PASTA_PADRAO);
}

module.exports = { gerar };
