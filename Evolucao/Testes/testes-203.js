/**
 * ============================================================================
 * PGO — testes-203.js · os nomes novos das colunas (Etapa 103)
 * ============================================================================
 * Pedido do PO (15/12/2026), com a planilha "Ajuste de nomes" (De → Para):
 *   - BASE_RET e BASE_MESA com os nomes novos na linha 1;
 *   - ANALISTAS_CENTRAL e ANALISTAS_COBRANCA só com Id, Nome_colab, Cargo_colab,
 *     _Ativo, _Visivel, _Excluido_em, _Excluido_por e _Origem;
 *   - o rodapé: "Prisma - RECC".
 * Decisões dele: na Mesa, a última mudança de status e quem mudou têm os nomes
 * da RET (1); Area_responsavel_caso, sem o erro de digitação (2); o VG fica como
 * está (3); a Mesa perde "Mudar status em/para" (4); Matricula e Equipe saem,
 * as listas moram nesta planilha, e o _Excluido_em/_Excluido_por vale em todas
 * as abas (5); as telas mostram o nome amigável (6a).
 *
 * As duas camadas: na planilha, o nome novo; dentro do Prisma (código,
 * configurações, telas), o nome de sempre. A tradução mora em estruturaDaAba_.
 * ============================================================================
 */

const { carregar, secao, teste, igual, verdadeiro, contem, celula, colunaNaPlanilha, NOMES_NA_PLANILHA }
  = require('./ferramentas');

const linha1 = (t, aba) => {
  const folha = t.ambiente.planilha.getSheetByName(aba);
  return folha.getRange(1, 1, 1, folha.getLastColumn()).getValues()[0].map(String);
};

function instalado() {
  const t = carregar('primeiro.adm@exemplo.com');
  t.chamar('instalarRECC()');
  const canais = t.chamar('canaisVisiveis_()');
  t.ret = canais.find((c) => c.aba === 'BASE_RET');
  t.mesa = canais.find((c) => c.aba === 'BASE_MESA');
  return t;
}

/** Uma planilha "de antes da 2.03": os cabeçalhos voltam aos nomes antigos, com dado dentro. */
function planilhaAntiga() {
  const t = instalado();
  const voltar = (aba, pares) => {
    const folha = t.ambiente.planilha.getSheetByName(aba);
    const cabecalhos = linha1(t, aba);
    pares.forEach(([antigo, novo]) => {
      const i = cabecalhos.indexOf(novo);
      if (i >= 0) folha.getRange(1, i + 1).setValue(antigo);
    });
  };
  voltar('BASE_RET', NOMES_NA_PLANILHA.BASE_RET);
  voltar('BASE_MESA', NOMES_NA_PLANILHA.BASE_MESA);
  // A Mesa ainda com o agendamento, um deles preenchido.
  const mesa = t.ambiente.planilha.getSheetByName('BASE_MESA');
  const largura = mesa.getLastColumn();
  mesa.insertColumnsAfter(largura, 2);
  mesa.getRange(1, largura + 1, 1, 2).setValues([['Mudar status em', 'Mudar status para']]);
  // As listas de analistas do jeito antigo.
  ['ANALISTAS_CENTRAL', 'ANALISTAS_COBRANCA'].forEach((aba) => {
    const folha = t.ambiente.planilha.getSheetByName(aba);
    folha.getRange(1, 1, 1, folha.getMaxColumns()).clearContent();
    if (folha.getMaxColumns() < 9) folha.insertColumnsAfter(folha.getMaxColumns(), 9 - folha.getMaxColumns());
    folha.getRange(1, 1, 1, 9).setValues([['Id', 'Nome', 'Matricula', 'Equipe', 'Ativo',
      '_Visivel', '_ExcluidoEm', '_ExcluidoPor', '_Origem']]);
  });
  // O carimbo da exclusão sem o sublinhado, numa aba de cadastro.
  const usuarios = t.ambiente.planilha.getSheetByName('USUARIOS');
  const deUsuarios = linha1(t, 'USUARIOS');
  usuarios.getRange(1, deUsuarios.indexOf('_Excluido_em') + 1).setValue('_ExcluidoEm');
  t.chamar('gravarConfiguracao_')('IDENTIDADE.PLATAFORMA', 'PGO — Prisma Gestão Operacional');
  t.chamar('esquecerEstruturaLida_()');
  t.chamar('esquecerCacheDaConfiguracao_()');
  return t;
}

function rodarTestesDa203() {
  console.log('\nEtapa 103: os nomes novos das colunas');

  /* ----------------------------------------------------------------------- */
  secao('A planilha nasce com os nomes do PO');

  teste('BASE_RET: cada coluna da instalação com o "Para" da planilha do PO', () => {
    const t = instalado();
    const escritos = linha1(t, 'BASE_RET');
    const doContrato = t.chamar('esquemaDaAba_')('BASE_RET').colunas.map((c) => c.cabecalho)
      .filter((c) => c.charAt(0) !== '_');
    doContrato.forEach((deDentro) => {
      const par = NOMES_NA_PLANILHA.BASE_RET.find((um) => um[0].toLowerCase() === deDentro.toLowerCase());
      verdadeiro(!!par, 'a tabela tem "' + deDentro + '"');
      verdadeiro(escritos.indexOf(par[1]) >= 0, deDentro + ' → ' + par[1]);
    });
    igual(escritos[0], 'Id_caso');
    verdadeiro(escritos.indexOf('Valor_premio_retido') >= 0 && escritos.indexOf('Data_reteve') >= 0);
    verdadeiro(escritos.indexOf('Mudar_status_em') >= 0, 'a RET continua com o agendamento');
  });

  teste('BASE_MESA: os nomes do PO, com os da RET para a última mudança e sem o agendamento', () => {
    const t = instalado();
    const escritos = linha1(t, 'BASE_MESA');
    ['Id_caso', 'Analista_responsavel_e-mail', 'Area_responsavel_caso', 'Data_ultimo_status',
      'Colab_alteracao_status', 'Data_finalizacao', 'Horario_finalizacao'].forEach((nome) =>
      verdadeiro(escritos.indexOf(nome) >= 0, nome));
    verdadeiro(escritos.indexOf('Area_resposanvel_caso') < 0, 'sem o erro de digitação');
    verdadeiro(!escritos.some((c) => /mudar.?status/i.test(c)), 'sem Mudar status em/para');
  });

  teste('as listas de analistas: só as oito colunas, na ordem do PO', () => {
    const t = instalado();
    ['ANALISTAS_CENTRAL', 'ANALISTAS_COBRANCA'].forEach((aba) =>
      igual(linha1(t, aba).join('|'), 'Id|Nome_colab|Cargo_colab|_Ativo|_Visivel|_Excluido_em|_Excluido_por|_Origem', aba));
  });

  teste('o carimbo da exclusão com o sublinhado em todas as abas que o têm', () => {
    const t = instalado();
    t.ambiente.planilha.getSheets().forEach((aba) => {
      const escritos = linha1(t, aba.getName());
      verdadeiro(escritos.indexOf('_ExcluidoEm') < 0 && escritos.indexOf('_ExcluidoPor') < 0, aba.getName());
    });
    verdadeiro(linha1(t, 'USUARIOS').indexOf('_Excluido_em') >= 0);
  });

  teste('o VG fica como está', () => {
    const t = instalado();
    const escritos = linha1(t, 'BASE_VG');
    verdadeiro(escritos.indexOf('Data da última mudança de status') >= 0 && escritos.indexOf('Mudar status em') >= 0);
  });

  teste('o rodapé nasce "Prisma - RECC"', () => {
    const t = instalado();
    igual(t.chamar('valorDaConfiguracao_')('IDENTIDADE.PLATAFORMA', ''), 'Prisma - RECC');
  });

  /* ----------------------------------------------------------------------- */
  secao('Dentro do Prisma, o nome de sempre');

  teste('o caso é lido e gravado pelo nome de sempre, e cai na coluna do nome novo', () => {
    const t = instalado();
    const novo = t.chamar('cadastrarCaso')(t.ret.id, { nomedocliente: 'Cliente Novo', status: 'Retido',
      valordopremioretido: '1.234,56', statusproposta: 'Transmitido' });
    const lido = t.chamar('lerRegistros_')('BASE_RET').find((c) => c.__id === novo.id);
    igual(lido['nome do cliente'], 'Cliente Novo');
    igual(lido['valor do prêmio retido'], 1234.56);
    verdadeiro(!('Nome_segurado' in lido), 'a chave do registro é a de dentro');
    const folha = t.ambiente.planilha.getSheetByName('BASE_RET');
    const cabecalhos = linha1(t, 'BASE_RET');
    igual(folha.getRange(2, cabecalhos.indexOf('Nome_segurado') + 1).getValue(), 'Cliente Novo', 'na planilha');
    igual(folha.getRange(2, cabecalhos.indexOf('Valor_premio_retido') + 1).getValue(), 1234.56);
    igual(celula(t.ambiente.planilha, 'BASE_RET', 2, 'nome do cliente'), 'Cliente Novo');
  });

  teste('os dois nomes acham a mesma coluna', () => {
    const t = instalado();
    const estrutura = t.chamar('estruturaDaAba_')('BASE_RET');
    const pos = t.chamar('posicaoDaColuna_');
    igual(pos(estrutura, 'Valor_premio_retido'), pos(estrutura, 'valor do prêmio retido'));
    igual(pos(estrutura, 'Status_caso'), pos(estrutura, 'status'));
    verdadeiro(pos(estrutura, 'status') >= 0);
    const daMesa = t.chamar('estruturaDaAba_')('BASE_MESA');
    igual(pos(daMesa, 'Area_responsavel_caso'), pos(daMesa, 'Área responsável'));
    igual(pos(daMesa, 'Data_ultimo_status'), pos(daMesa, 'Data da última mudança de status'));
  });

  teste('as telas mostram o nome amigável: a fila e os campos com o nome de sempre', () => {
    const t = instalado();
    const fila = JSON.stringify(t.chamar('colunasDaFila_')(t.chamar('canalPeloId_')(t.ret.id)));
    contem(fila, 'nome do cliente');
    verdadeiro(fila.indexOf('Nome_segurado') < 0, 'o nome da planilha não aparece na fila');
    const campos = t.chamar('listarCamposDoCanal')(t.ret.id);
    verdadeiro(campos.some((c) => c.rotulo === 'Nome do cliente'));
  });

  teste('a lista de analistas lê o Nome_colab e respeita o _Ativo', () => {
    const t = instalado();
    t.chamar('inserirVariosRegistros_')('ANALISTAS_CENTRAL', [
      { Nome: 'Aline da Central', Ativo: 'SIM', Cargo_colab: 'Analista' },
      { Nome: 'Saiu da Central', Ativo: 'NAO' }]);
    igual(t.chamar('nomesAtivosDoCadastro_')('ANALISTAS_CENTRAL').map((o) => o.valor || o).join(','), 'Aline da Central');
    const folha = t.ambiente.planilha.getSheetByName('ANALISTAS_CENTRAL');
    igual(folha.getRange(2, 2).getValue(), 'Aline da Central', 'o nome está no Nome_colab');
    igual(folha.getRange(2, 3).getValue(), 'Analista', 'o cargo no Cargo_colab');
  });

  /* ----------------------------------------------------------------------- */
  secao('A migração de uma planilha que já está em uso');

  teste('antes de migrar, o Prisma já funciona com os nomes antigos na planilha', () => {
    const t = planilhaAntiga();
    verdadeiro(linha1(t, 'BASE_RET').indexOf('nome do cliente') >= 0, 'a planilha está com o nome antigo');
    const novo = t.chamar('cadastrarCaso')(t.ret.id, { nomedocliente: 'Antes da migração', status: 'Pendente' });
    igual(t.chamar('lerRegistros_')('BASE_RET').find((c) => c.__id === novo.id)['nome do cliente'], 'Antes da migração');
  });

  teste('o atualizarPGO troca os cabeçalhos, e o dado das linhas fica onde estava', () => {
    const t = planilhaAntiga();
    const novo = t.chamar('cadastrarCaso')(t.ret.id, { nomedocliente: 'Com dado', status: 'Retido',
      valordopremioretido: '500,00', statusproposta: 'Transmitido' });
    const recado = t.chamar('atualizarPGO()');
    contem(recado, 'BASE_RET: ');
    contem(recado, 'nome do cliente → Nome_segurado');
    const escritos = linha1(t, 'BASE_RET');
    verdadeiro(escritos.indexOf('Nome_segurado') >= 0 && escritos.indexOf('nome do cliente') < 0);
    verdadeiro(escritos.indexOf('Valor_premio_retido') >= 0);
    const lido = t.chamar('lerRegistros_')('BASE_RET').find((c) => c.__id === novo.id);
    igual(lido['nome do cliente'], 'Com dado');
    igual(lido['valor do prêmio retido'], 500);
    const daMesa = linha1(t, 'BASE_MESA');
    verdadeiro(daMesa.indexOf('Area_responsavel_caso') >= 0 && daMesa.indexOf('Data_ultimo_status') >= 0);
  });

  teste('a Mesa perde o agendamento, e o recado diz se havia dado', () => {
    const t = planilhaAntiga();
    const mesa = t.ambiente.planilha.getSheetByName('BASE_MESA');
    const cabecalhos = linha1(t, 'BASE_MESA');
    t.chamar('cadastrarCaso')(t.mesa.id, { nomedosegurado: 'Agendado', status: 'Em andamento' });
    mesa.getRange(2, cabecalhos.indexOf('Mudar status para') + 1).setValue('Concluído');
    t.chamar('esquecerEstruturaLida_()');
    const recado = t.chamar('atualizarPGO()');
    contem(recado, 'BASE_MESA.Mudar status para apagada (tinha 1 célula(s) preenchida(s))');
    contem(recado, 'BASE_MESA.Mudar status em apagada (estava vazia)');
    verdadeiro(!linha1(t, 'BASE_MESA').some((c) => /mudar.?status/i.test(c)));
    igual(t.chamar('lerRegistros_')('BASE_MESA')[0]['Nome do segurado'], 'Agendado', 'o caso continua inteiro');
  });

  teste('as listas: Nome e Ativo trocados, Matricula e Equipe apagadas, Cargo_colab criado no lugar', () => {
    const t = planilhaAntiga();
    const folha = t.ambiente.planilha.getSheetByName('ANALISTAS_CENTRAL');
    folha.getRange(2, 1, 1, 9).setValues([['0000000001', 'Rita', '123', 'Central A', 'NAO', 'SIM', '', '', 'PLANILHA']]);
    t.chamar('esquecerEstruturaLida_()');
    const recado = t.chamar('atualizarPGO()');
    contem(recado, 'ANALISTAS_CENTRAL.Matricula apagada (tinha 1 célula(s) preenchida(s))');
    contem(recado, 'ANALISTAS_CENTRAL.Cargo_colab criada');
    igual(linha1(t, 'ANALISTAS_CENTRAL').join('|'),
      'Id|Nome_colab|Cargo_colab|_Ativo|_Visivel|_Excluido_em|_Excluido_por|_Origem');
    const rita = t.chamar('lerRegistros_')('ANALISTAS_CENTRAL')[0];
    igual(rita.Nome, 'Rita');
    igual(rita.Ativo, 'NAO', 'o _Ativo ficou com o que o Ativo tinha');
    igual(String(rita.Cargo_colab || ''), '');
  });

  teste('o _ExcluidoEm vira _Excluido_em, e o rodapé vira "Prisma - RECC"', () => {
    const t = planilhaAntiga();
    t.chamar('atualizarPGO()');
    verdadeiro(linha1(t, 'USUARIOS').indexOf('_Excluido_em') >= 0);
    igual(t.chamar('valorDaConfiguracao_')('IDENTIDADE.PLATAFORMA', ''), 'Prisma - RECC');
  });

  teste('o rodapé escolhido pelo PO não é atropelado', () => {
    const t = planilhaAntiga();
    t.chamar('gravarConfiguracao_')('IDENTIDADE.PLATAFORMA', 'Outro nome');
    t.chamar('atualizarPGO()');
    igual(t.chamar('valorDaConfiguracao_')('IDENTIDADE.PLATAFORMA', ''), 'Outro nome');
  });

  teste('rodar de novo não muda nada', () => {
    const t = planilhaAntiga();
    t.chamar('atualizarPGO()');
    const antes = ['BASE_RET', 'BASE_MESA', 'ANALISTAS_CENTRAL', 'USUARIOS'].map((aba) => linha1(t, aba).join('|'));
    const recado = t.chamar('atualizarPGO()');
    contem(recado, 'as colunas já estavam com os nomes novos');
    igual(['BASE_RET', 'BASE_MESA', 'ANALISTAS_CENTRAL', 'USUARIOS'].map((aba) => linha1(t, aba).join('|')).join('\n'),
      antes.join('\n'));
  });

  teste('a instalação nova não tem o que migrar', () => {
    const t = instalado();
    contem(t.chamar('atualizarPGO()'), 'as colunas já estavam com os nomes novos');
  });

  teste('a versão é a 2.03 (a próxima etapa troca este número)', () => {
    const t = carregar('primeiro.adm@exemplo.com');
    igual(t.chamar('RECC_VERSAO').numero, '2.03');
  });
}

module.exports = { rodarTestesDa203, colunaNaPlanilha };
