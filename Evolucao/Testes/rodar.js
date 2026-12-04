/**
 * ============================================================================
 * RECC — rodar.js · roda a suíte inteira
 * ============================================================================
 *   node RECC/Testes/rodar.js
 *
 * Cada etapa tem o seu arquivo de testes. Este aqui só chama todos e conta o
 * resultado. O critério de aceite é CINCO execuções seguidas sem falha —
 * rodar uma vez não detecta teste instável.
 * ============================================================================
 */

const { resumo } = require('./ferramentas');
const { rodarTestesDaFundacao } = require('./testes-fundacao');
const { rodarTestesDeAcesso } = require('./testes-acesso');
const { rodarTestesDaCasca } = require('./testes-casca');
const { rodarTestesDeCadastro } = require('./testes-cadastro');
const { rodarTestesDoTrabalho } = require('./testes-trabalho');
const { rodarTestesDeConfiguracoes } = require('./testes-configuracoes');
const { rodarTestesDeBusca } = require('./testes-busca');
const { rodarTestesDaProdutividade } = require('./testes-produtividade');
const { rodarTestesSemMinhaPerformance } = require('./testes-sem-minha-performance');
const { rodarTestesDeCorretoras } = require('./testes-corretoras');
const { rodarTestesDeAnalise } = require('./testes-analise');
const { rodarTestesDeImportacao } = require('./testes-importacao');
const { rodarTestesDeCadastrosDeFora } = require('./testes-cadastros-de-fora');
const { rodarTestesDeDiagnostico } = require('./testes-diagnostico');
const { rodarTestesDeSinalizadores } = require('./testes-sinalizadores');
const { rodarTestesDaVarredura } = require('./testes-varredura');
const { rodarTestesDoCampoCondicional } = require('./testes-condicional');
const { rodarTestesDaParadaDaRet } = require('./testes-parada-da-ret');
const { rodarTestesDaDescricaoEDoInicioDoPrazo } = require('./testes-descricao-e-inicio-do-prazo');
const { rodarTestesDoChatDaMesa } = require('./testes-chat-da-mesa');
const { rodarTestesDasColunasSuas } = require('./testes-colunas-suas');
const { rodarTestesDosCardsEDosCarimbos } = require('./testes-cards-e-carimbos');
const { rodarTestesDoTrabalhoRapido } = require('./testes-trabalho-rapido');
const { rodarTestesDaVarreduraGeral } = require('./testes-varredura-geral');
const { rodarTestesDoRetidoTentativaELote } = require('./testes-retido-tentativa-e-lote');
const { rodarTestesDeVelocidade } = require('./testes-velocidade');
const { rodarTestesDosCardsFiltrosEBusca } = require('./testes-cards-filtros-e-busca');
const { rodarTestesDaImportacaoDaRet } = require('./testes-importacao-da-ret');
const { rodarTestesDaProdutividadeDaRet } = require('./testes-produtividade-da-ret');
const { rodarTestesDasTentativas } = require('./testes-tentativas');
const { rodarTestesDoDeParaLembrado } = require('./testes-depara-lembrado');
const { rodarTestesDasColunasForaDaRet } = require('./testes-colunas-fora-da-ret');
const { rodarTestesDasSusepsNaSegundaBase } = require('./testes-suseps-na-segunda-base');
const { rodarTestesDoLimparFiltros } = require('./testes-limpar-filtros');
const { rodarTestesDosPopupsDaImportacao } = require('./testes-popups-da-importacao');
const { rodarTestesDaImportacaoEmPassos } = require('./testes-importacao-em-passos');
const { rodarTestesDaBuscaComLocalizador } = require('./testes-busca-com-localizador');
const { rodarTestesDasSubAbasDoTrabalho } = require('./testes-sub-abas-do-trabalho');
const { rodarTestesDoRaioXDaVelocidade } = require('./testes-raio-x-da-velocidade');
const { rodarTestesDaMedicaoEPrimeiraEntrega } = require('./testes-medicao-e-primeira-entrega');
const { rodarTestesDaGravacaoSimultanea } = require('./testes-gravacao-simultanea');
const { rodarTestesDasAlteracoesNaoSalvas } = require('./testes-alteracoes-nao-salvas');
const { rodarTestesDeDesempenhoDoTrabalhoEDaBusca } = require('./testes-desempenho-do-trabalho-e-da-busca');
const { rodarTestesDePesquisarPor } = require('./testes-pesquisar-por');
const { rodarTestesDoVisual190 } = require('./testes-visual-190');
const { rodarTestesDeUX190 } = require('./testes-ux-190');
const { rodarTestesDaDataDaFinalizacao } = require('./testes-data-da-finalizacao');
const { rodarTestesDa193 } = require('./testes-193');
const { rodarTestesDa194 } = require('./testes-194');
const { rodarTestesDa195 } = require('./testes-195');
const { rodarTestesDa196 } = require('./testes-196');
const { rodarTestesDa197 } = require('./testes-197');
const { rodarTestesDa198 } = require('./testes-198');
const { rodarTestesDa199 } = require('./testes-199');
const { rodarTestesDa200 } = require('./testes-200');
const { rodarTestesDoEnvioUnico } = require('./testes-envio-unico');
const { rodarTestesDoFusoDoProjeto } = require('./testes-fuso-do-projeto');
const { rodarTestesDaAuditoriaForaDaTrava } = require('./testes-auditoria-fora-da-trava');
const { rodarTestesDaLimpeza } = require('./testes-limpeza-do-que-nao-e-usado');
const { rodarTestesDaBuscaRapida } = require('./testes-busca-rapida');
const { rodarTestesDoRegistroDeErros } = require('./testes-registro-de-erros');
const { rodarTestesDoPeriodoPelaData } = require('./testes-periodo-pela-data');
const { rodarTestesDoHistoricoDaBase } = require('./testes-historico-da-base');
const { rodarTestesDaCaraDeSistema } = require('./testes-cara-de-sistema');
const { rodarTestesDosAjustesDaProdutividade } = require('./testes-ajustes-da-produtividade');
const { rodarTestesDaBuscaNaPlanilhaToda } = require('./testes-busca-na-planilha-toda');
const { rodarTestesDoAvisoDePrazoSemPeriodo } = require('./testes-aviso-de-prazo-sem-periodo');
const { rodarTestesDoCronometro } = require('./testes-cronometro');
const { rodarTestesDosFiltrosComVariasOpcoes } = require('./testes-filtros-com-varias-opcoes');
const { rodarTestesDoRelatorioDeCasos } = require('./testes-relatorio-de-casos');
const { rodarTestesDaLeituraLeveDoAviso } = require('./testes-leitura-leve-do-aviso');
const { rodarTestesDoAcabamento } = require('./testes-acabamento');
const { rodarTestesDoQueAAbaErrosMostrou } = require('./testes-o-que-a-aba-erros-mostrou');
const { rodarTestesDoRetidoAcumulado } = require('./testes-retido-acumulado');
const { rodarTestesDaMudancaDeStatusAgendada } = require('./testes-mudanca-de-status-agendada');
const { rodarTestesDaAgendaDaMesa } = require('./testes-agenda-da-mesa');
const { rodarTestesDaHoraDaFinalizacao } = require('./testes-hora-da-finalizacao');

rodarTestesDaFundacao();
rodarTestesDeAcesso();
rodarTestesDaCasca();
rodarTestesDeCadastro();
rodarTestesDoTrabalho();
rodarTestesDeConfiguracoes();
rodarTestesDeBusca();
rodarTestesDaProdutividade();
rodarTestesSemMinhaPerformance();
rodarTestesDeCorretoras();
rodarTestesDeAnalise();
rodarTestesDeImportacao();
rodarTestesDeCadastrosDeFora();
rodarTestesDeDiagnostico();
rodarTestesDeSinalizadores();
rodarTestesDaVarredura();
rodarTestesDoCampoCondicional();
rodarTestesDaParadaDaRet();
rodarTestesDaDescricaoEDoInicioDoPrazo();
rodarTestesDoChatDaMesa();
rodarTestesDasColunasSuas();
rodarTestesDosCardsEDosCarimbos();
rodarTestesDoTrabalhoRapido();
rodarTestesDaVarreduraGeral();
rodarTestesDoRetidoTentativaELote();
rodarTestesDeVelocidade();
rodarTestesDosCardsFiltrosEBusca();
rodarTestesDaImportacaoDaRet();
rodarTestesDaProdutividadeDaRet();
rodarTestesDasTentativas();
rodarTestesDoDeParaLembrado();
rodarTestesDasColunasForaDaRet();
rodarTestesDasSusepsNaSegundaBase();
rodarTestesDoLimparFiltros();
rodarTestesDosPopupsDaImportacao();
rodarTestesDaImportacaoEmPassos();
rodarTestesDaBuscaComLocalizador();
rodarTestesDasSubAbasDoTrabalho();
rodarTestesDoRaioXDaVelocidade();
rodarTestesDaMedicaoEPrimeiraEntrega();
rodarTestesDaGravacaoSimultanea();
rodarTestesDasAlteracoesNaoSalvas();
rodarTestesDeDesempenhoDoTrabalhoEDaBusca();
rodarTestesDePesquisarPor();
rodarTestesDoVisual190();
rodarTestesDeUX190();
rodarTestesDaDataDaFinalizacao();
rodarTestesDa193();
rodarTestesDa194();
rodarTestesDa195();
rodarTestesDa196();
rodarTestesDa197();
rodarTestesDa198();
rodarTestesDa199();
rodarTestesDa200();
rodarTestesDoEnvioUnico();
rodarTestesDoFusoDoProjeto();
rodarTestesDaAuditoriaForaDaTrava();
rodarTestesDaLimpeza();
rodarTestesDaBuscaRapida();
rodarTestesDoRegistroDeErros();
rodarTestesDoPeriodoPelaData();
rodarTestesDoHistoricoDaBase();
rodarTestesDaCaraDeSistema();
rodarTestesDosAjustesDaProdutividade();
rodarTestesDaBuscaNaPlanilhaToda();
rodarTestesDoAvisoDePrazoSemPeriodo();
rodarTestesDoCronometro();
rodarTestesDosFiltrosComVariasOpcoes();
rodarTestesDoRelatorioDeCasos();
rodarTestesDaLeituraLeveDoAviso();
rodarTestesDoAcabamento();
rodarTestesDoQueAAbaErrosMostrou();
rodarTestesDoRetidoAcumulado();
rodarTestesDaMudancaDeStatusAgendada();
rodarTestesDaAgendaDaMesa();
rodarTestesDaHoraDaFinalizacao();

const { passaram, falhas } = resumo();
console.log('\n' + '-'.repeat(60));
if (falhas.length) {
  console.log(passaram + ' passaram, ' + falhas.length + ' FALHARAM');
  process.exitCode = 1;
} else {
  console.log(passaram + ' testes, todos passaram');
}
console.log('-'.repeat(60) + '\n');
