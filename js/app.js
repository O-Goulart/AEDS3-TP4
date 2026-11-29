/*
 * app.js — M4
 * Liga a tela (index.html) aos módulos Arquivo, Produto, Busca e Visualizador.
 *
 * Este arquivo não guarda produtos em memória nem escreve no localStorage: quem grava
 * o vetor de bytes é o Arquivo (M1). A tabela é sempre refeita lendo o vetor, e o
 * formulário só lembra o id do produto que está sendo alterado.
 */
(function () {
  'use strict';

  const CHAVE_ARQUIVO = 'tp4-arquivo';   // a mesma chave usada pelo arquivo.js
  const TAM_CABECALHO = 4;               // arquivo sem registros = só o cabeçalho
  const LIMITE_ID = 2147483647;

  // Arquivo binário pré-produzido com 5 produtos: cabeçalho (último ID = 5) seguido
  // dos registros (lápide + tamanho + bytes do produto), no mesmo formato do arquivo.js.
  const ARQUIVO_EXEMPLO = Int8Array.from([
    0, 0, 0, 5, 32, 0, 74, 0, 0, 0, 1, 0, 23, 84, 101, 99, 108, 97, 100, 111,
    32, 77, 101, 99, -61, -94, 110, 105, 99, 111, 32, 65, 66, 78, 84, 50, 0, 31, 83, 119,
    105, 116, 99, 104, 32, 109, 97, 114, 114, 111, 109, 44, 32, 105, 108, 117, 109, 105, 110, 97,
    -61, -89, -61, -93, 111, 32, 82, 71, 66, 67, 121, -26, 102, 0, 0, 0, 15, 0, 0, 81,
    41, 32, 0, 59, 0, 0, 0, 2, 0, 13, 77, 111, 117, 115, 101, 32, 83, 101, 109, 32,
    70, 105, 111, 0, 26, 83, 101, 110, 115, 111, 114, 32, -61, -77, 112, 116, 105, 99, 111, 32,
    100, 101, 32, 49, 54, 48, 48, 32, 68, 80, 73, 66, -77, 0, 0, 0, 0, 0, 40, 0,
    0, 81, 42, 32, 0, 52, 0, 0, 0, 3, 0, 10, 67, 97, 98, 111, 32, 85, 83, 66,
    45, 67, 0, 22, 49, 32, 109, 101, 116, 114, 111, 44, 32, 99, 97, 114, 103, 97, 32, 114,
    -61, -95, 112, 105, 100, 97, 65, -17, -21, -123, 0, 0, 0, 120, 0, 0, 81, 43, 32, 0,
    56, 0, 0, 0, 4, 0, 19, 77, 111, 110, 105, 116, 111, 114, 32, 50, 52, 34, 32, 70,
    117, 108, 108, 32, 72, 68, 0, 17, 80, 97, 105, 110, 101, 108, 32, 73, 80, 83, 44, 32,
    55, 53, 32, 72, 122, 68, 96, -64, 0, 0, 0, 0, 8, 0, 0, 81, 44, 32, 0, 83,
    0, 0, 0, 5, 0, 24, 70, 111, 110, 101, 32, 100, 101, 32, 79, 117, 118, 105, 100, 111,
    32, 66, 108, 117, 101, 116, 111, 111, 116, 104, 0, 39, 67, 97, 110, 99, 101, 108, 97, 109,
    101, 110, 116, 111, 32, 100, 101, 32, 114, 117, -61, -83, 100, 111, 44, 32, 98, 97, 116, 101,
    114, 105, 97, 32, 100, 101, 32, 51, 48, 32, 104, 67, -82, -13, 51, 0, 0, 0, 25, 0,
    0, 81, 45
  ]);

  const $ = id => document.getElementById(id);

  const campos = {
    nome: $('campo-nome'),
    descricao: $('campo-descricao'),
    preco: $('campo-preco'),
    quantidade: $('campo-quantidade'),
    dataCadastro: $('campo-data')
  };

  let idEmEdicao = null;                     // id do produto no formulário (null = inclusão)
  let filtro = { tipo: 'nome', texto: '' };  // busca que está aplicada na tabela
  let destaque = null;                       // trecho do vetor realçado no visualizador

  // ------------------------------------------------------------------
  // Toasts
  // ------------------------------------------------------------------

  const TITULOS_TOAST = { sucesso: 'Sucesso', erro: 'Erro', info: 'Aviso' };
  const DURACAO_TOAST = { sucesso: 5000, erro: 9000, info: 5000 };
  const MAX_TOASTS = 4;

  /** mensagem: texto ou lista de textos (mostrada como itens). */
  function avisar(tipo, mensagem) {
    const toast = elemento('div', 'toast toast-' + tipo);
    toast.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');

    const corpo = elemento('div', 'toast-corpo');
    corpo.appendChild(elemento('strong', null, TITULOS_TOAST[tipo]));
    if (Array.isArray(mensagem) && mensagem.length > 1) {
      const lista = elemento('ul');
      for (const m of mensagem) lista.appendChild(elemento('li', null, m));
      corpo.appendChild(lista);
    } else {
      corpo.appendChild(elemento('p', null, String(mensagem)));
    }

    const fechar = elemento('button', 'toast-fechar', '×');
    fechar.type = 'button';
    fechar.setAttribute('aria-label', 'Fechar mensagem');
    fechar.addEventListener('click', () => toast.remove());

    toast.append(corpo, fechar);
    const area = $('toasts');
    area.appendChild(toast);
    while (area.children.length > MAX_TOASTS) area.firstElementChild.remove();

    // o tempo só corre com o mouse fora do toast
    let relogio;
    const contar = () => { relogio = setTimeout(() => toast.remove(), DURACAO_TOAST[tipo]); };
    toast.addEventListener('mouseenter', () => clearTimeout(relogio));
    toast.addEventListener('mouseleave', contar);
    contar();
  }

  // ------------------------------------------------------------------
  // Modal de confirmação
  // ------------------------------------------------------------------

  let aoConfirmar = null;

  function confirmar({ titulo, texto, botao, acao }) {
    $('modal-titulo').textContent = titulo;
    $('modal-texto').textContent = texto;
    $('modal-confirmar').textContent = botao;
    aoConfirmar = acao;
    $('modal').showModal();
  }

  $('modal-cancelar').addEventListener('click', () => $('modal').close());
  $('modal-confirmar').addEventListener('click', () => {
    const acao = aoConfirmar;
    $('modal').close();
    if (acao) executar(acao);
  });
  // clique no fundo escuro (fora da caixa) cancela
  $('modal').addEventListener('click', e => { if (e.target === $('modal')) $('modal').close(); });

  // ------------------------------------------------------------------
  // Utilidades
  // ------------------------------------------------------------------

  // textContent em vez de innerHTML: o que o usuário digita nunca vira HTML
  function elemento(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  /** Roda uma operação; qualquer exceção vira uma mensagem de erro na tela. */
  function executar(acao) {
    try {
      acao();
    } catch (e) {
      console.error(e);
      avisar('erro', 'Não foi possível concluir a operação: ' + e.message);
    }
  }

  /** "249,90", "1.249,90" ou "249.90" → número; qualquer outra coisa → NaN. */
  function lerPreco(texto) {
    const t = texto.trim();
    if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
    if (/^-?\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
    return NaN;
  }

  function lerInteiro(texto) {
    const t = texto.trim();
    return /^-?\d+$/.test(t) ? Number(t) : NaN;
  }

  const formatarPreco = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const formatarData = data => data.split('-').reverse().join('/');

  /** O vetor gravado no localStorage é igual ao que está em memória? */
  function estaGravado() {
    try {
      return localStorage.getItem(CHAVE_ARQUIVO) === JSON.stringify(Array.from(Arquivo.bytes()));
    } catch (e) {
      return false;
    }
  }

  /** Mostra o sucesso só se os bytes chegaram de fato ao localStorage. */
  function avisarGravacao(mensagem) {
    if (estaGravado()) {
      avisar('sucesso', mensagem);
    } else {
      avisar('erro', 'A operação foi feita na tela, mas o navegador não conseguiu salvar o arquivo. ' +
        'A alteração será perdida ao recarregar a página.');
    }
  }

  function arquivoVazio() {
    return Arquivo.bytes().length <= TAM_CABECALHO;
  }

  /** Trecho do vetor ocupado pelo registro ativo com esse id (ou null). */
  function trechoDoRegistro(id) {
    let trecho = null;
    Arquivo.percorrer(reg => {
      if (reg.excluido || ByteStream.readInt(reg.dados, 0) !== id) return false;
      trecho = { tipo: 'consultar', inicio: reg.endereco, tamanho: 3 + reg.tamanho };
      return true;
    });
    return trecho;
  }

  // ------------------------------------------------------------------
  // Desenho da tela (sempre a partir do vetor de bytes)
  // ------------------------------------------------------------------

  function buscarProdutos() {
    if (filtro.tipo === 'id' && filtro.texto !== '') {
      const produto = Arquivo.ler(Number(filtro.texto));
      return produto ? [produto] : [];
    }
    return Busca.porNome(filtro.texto);
  }

  function desenharTabela() {
    const produtos = buscarProdutos();
    const filtrando = filtro.texto !== '';

    $('linhas').replaceChildren(...produtos.map(criarLinha));
    $('tabela').hidden = produtos.length === 0;
    $('btn-limpar-busca').hidden = !filtrando;

    const n = produtos.length;
    $('contagem').textContent = filtrando
      ? n + (n === 1 ? ' encontrado' : ' encontrados')
      : n + (n === 1 ? ' cadastrado' : ' cadastrados');

    const vazio = $('vazio');
    vazio.hidden = n > 0;
    vazio.textContent = filtrando
      ? (filtro.tipo === 'id'
        ? 'Nenhum produto com o ID ' + filtro.texto + '.'
        : 'Nenhum produto com “' + filtro.texto + '” no nome.')
      : 'Nenhum produto cadastrado. Preencha o formulário ou carregue os dados de exemplo.';
  }

  function criarLinha(p) {
    const tr = elemento('tr', p.id === idEmEdicao ? 'em-edicao' : null);
    tr.appendChild(elemento('td', 'num', String(p.id)));

    const produto = elemento('td', 'celula-produto');
    produto.appendChild(elemento('span', 'produto-nome', p.nome));
    if (p.descricao) produto.appendChild(elemento('span', 'produto-descricao', p.descricao));
    tr.appendChild(produto);

    tr.appendChild(elemento('td', 'num', formatarPreco(p.preco)));
    tr.appendChild(elemento('td', 'num', p.quantidade.toLocaleString('pt-BR')));
    tr.appendChild(elemento('td', 'data', formatarData(p.dataCadastro)));

    const acoes = elemento('td', 'acoes');
    const caixa = elemento('div', 'acoes-linha');
    caixa.append(
      botaoDaLinha('Ver bytes', p, '', () => verBytes(p.id)),
      botaoDaLinha('Alterar', p, '', () => editar(p.id)),
      botaoDaLinha('Excluir', p, 'botao-perigo-leve', () => pedirExclusao(p.id))
    );
    acoes.appendChild(caixa);
    tr.appendChild(acoes);
    return tr;
  }

  function botaoDaLinha(texto, produto, classe, acao) {
    const b = elemento('button', ('botao botao-pequeno ' + classe).trim(), texto);
    b.type = 'button';
    b.setAttribute('aria-label', texto + ': ' + produto.nome);
    b.addEventListener('click', () => executar(acao));
    return b;
  }

  function desenharBytes() {
    Visualizador.desenhar($('visualizacao'), Arquivo.bytes(), Arquivo.mapa(), destaque);
  }

  function atualizarTela() {
    desenharTabela();
    desenharBytes();
  }

  // ------------------------------------------------------------------
  // Formulário
  // ------------------------------------------------------------------

  function lerFormulario() {
    return {
      nome: campos.nome.value.trim(),
      descricao: campos.descricao.value.trim(),
      preco: lerPreco(campos.preco.value),
      quantidade: lerInteiro(campos.quantidade.value),
      dataCadastro: campos.dataCadastro.value
    };
  }

  function limparErros() {
    for (const c of Object.values(campos)) c.removeAttribute('aria-invalid');
  }

  // As mensagens vêm do Produto.validar (M2) e citam o campo; aqui só marcamos qual é.
  const CAMPO_DA_MENSAGEM = [
    ['nome', /\bnome\b/i],
    ['descricao', /descrição/i],
    ['preco', /preço/i],
    ['quantidade', /quantidade/i],
    ['dataCadastro', /\bdata\b/i]
  ];

  function marcarErros(erros) {
    let primeiro = null;
    for (const [campo, padrao] of CAMPO_DA_MENSAGEM) {
      if (!erros.some(e => padrao.test(e))) continue;
      campos[campo].setAttribute('aria-invalid', 'true');
      primeiro = primeiro || campos[campo];
    }
    if (primeiro) primeiro.focus();
  }

  function prepararInclusao() {
    idEmEdicao = null;
    $('form-produto').reset();
    campos.dataCadastro.value = Produto.hoje();
    limparErros();
    $('titulo-form').textContent = 'Novo produto';
    $('btn-salvar').textContent = 'Incluir produto';
    $('btn-cancelar').hidden = true;
  }

  function editar(id) {
    const p = Arquivo.ler(id);
    if (!p) { avisar('erro', 'O produto ' + id + ' não foi encontrado no arquivo.'); atualizarTela(); return; }

    idEmEdicao = id;
    limparErros();
    campos.nome.value = p.nome;
    campos.descricao.value = p.descricao;
    campos.preco.value = p.preco.toFixed(2).replace('.', ',');
    campos.quantidade.value = p.quantidade;
    campos.dataCadastro.value = p.dataCadastro;
    $('titulo-form').textContent = 'Alterar produto ' + id;
    $('btn-salvar').textContent = 'Salvar alteração';
    $('btn-cancelar').hidden = false;

    destaque = trechoDoRegistro(id);
    atualizarTela();
    $('titulo-form').scrollIntoView({ block: 'nearest' });
    campos.nome.focus();
  }

  // ------------------------------------------------------------------
  // Operações
  // ------------------------------------------------------------------

  function salvar() {
    const produto = lerFormulario();
    limparErros();

    const erros = Produto.validar(produto);
    if (erros.length) {
      avisar('erro', erros);
      marcarErros(erros);
      return;
    }
    if (idEmEdicao === null) incluir(produto);
    else alterar(Object.assign(produto, { id: idEmEdicao }));
  }

  function incluir(produto) {
    const id = Arquivo.criar(produto);
    destaque = Arquivo.ultimaOperacao;
    definirFiltro('nome', '');   // o produto novo precisa aparecer na tabela
    prepararInclusao();
    atualizarTela();
    avisarGravacao('“' + produto.nome + '” foi incluído com o ID ' + id + '.');
    campos.nome.focus();
  }

  function alterar(produto) {
    if (!Arquivo.atualizar(produto)) {
      avisar('erro', 'O produto ' + produto.id + ' não foi encontrado no arquivo. Nada foi alterado.');
      prepararInclusao();
      atualizarTela();
      return;
    }
    destaque = Arquivo.ultimaOperacao;
    const mudouDeLugar = Boolean(destaque.anterior);
    prepararInclusao();
    atualizarTela();
    avisarGravacao('“' + produto.nome + '” foi alterado. ' + (mudouDeLugar
      ? 'O registro não coube no espaço antigo e foi gravado no fim do arquivo.'
      : 'O registro foi sobrescrito no mesmo lugar.'));
  }

  function pedirExclusao(id) {
    const p = Arquivo.ler(id);
    if (!p) { avisar('erro', 'O produto ' + id + ' não foi encontrado no arquivo.'); atualizarTela(); return; }
    confirmar({
      titulo: 'Excluir produto?',
      texto: 'O produto “' + p.nome + '” (ID ' + id + ') será excluído. Não é possível desfazer.',
      botao: 'Excluir produto',
      acao: () => excluir(id, p.nome)
    });
  }

  function excluir(id, nome) {
    if (!Arquivo.excluir(id)) {
      avisar('erro', 'O produto ' + id + ' não foi encontrado no arquivo. Nada foi excluído.');
      atualizarTela();
      return;
    }
    destaque = Arquivo.ultimaOperacao;
    if (idEmEdicao === id) prepararInclusao();
    atualizarTela();
    avisarGravacao('“' + nome + '” foi excluído. A lápide do registro agora é “*”.');
  }

  function definirFiltro(tipo, texto) {
    filtro = { tipo, texto };
    $('busca-tipo').value = tipo;
    $('busca-texto').value = texto;
    ajustarCampoBusca();
  }

  function ajustarCampoBusca() {
    const porId = $('busca-tipo').value === 'id';
    $('busca-texto').placeholder = porId ? 'Número do ID' : 'Parte do nome';
    $('busca-texto').inputMode = porId ? 'numeric' : 'text';
  }

  function buscar() {
    const tipo = $('busca-tipo').value;
    let texto = $('busca-texto').value.trim();

    if (texto === '') {
      avisar('erro', tipo === 'id' ? 'Digite o ID que quer buscar.' : 'Digite parte do nome que quer buscar.');
      $('busca-texto').focus();
      return;
    }
    if (tipo === 'id') {
      const id = lerInteiro(texto);
      if (!(id >= 1 && id <= LIMITE_ID)) {
        avisar('erro', 'O ID deve ser um número inteiro maior que zero.');
        $('busca-texto').focus();
        return;
      }
      texto = String(id);
    }

    definirFiltro(tipo, texto);
    const achados = buscarProdutos();
    destaque = achados.length === 1 ? trechoDoRegistro(achados[0].id) : null;
    atualizarTela();

    if (achados.length === 0) avisar('info', 'A busca não encontrou nenhum produto.');
    else if (achados.length === 1) avisar('sucesso', '1 produto encontrado. Os bytes dele estão realçados no arquivo.');
    else avisar('sucesso', achados.length + ' produtos encontrados.');
  }

  function verBytes(id) {
    destaque = trechoDoRegistro(id);
    desenharBytes();
    $('visualizacao').scrollIntoView({ block: 'nearest' });
  }

  // ------------------------------------------------------------------
  // Dados de exemplo e limpeza
  // ------------------------------------------------------------------

  function pedirExemplos() {
    if (arquivoVazio()) { carregarExemplos(); return; }
    confirmar({
      titulo: 'Substituir o arquivo?',
      texto: 'Todos os registros atuais serão apagados e trocados pelos dados de exemplo. Não é possível desfazer.',
      botao: 'Substituir arquivo',
      acao: carregarExemplos
    });
  }

  /** Lê o arquivo binário de exemplo registro a registro e grava cada um pelo Arquivo. */
  function carregarExemplos() {
    Arquivo.limpar();
    let pos = TAM_CABECALHO;
    let total = 0;
    while (pos < ARQUIVO_EXEMPLO.length) {
      Arquivo.criar(Produto.deBytes(ARQUIVO_EXEMPLO, pos + 3));
      pos += 3 + ByteStream.readShort(ARQUIVO_EXEMPLO, pos + 1);
      total++;
    }
    destaque = null;
    definirFiltro('nome', '');
    prepararInclusao();
    atualizarTela();
    avisarGravacao(total + ' produtos de exemplo foram carregados.');
  }

  function pedirLimpeza() {
    if (arquivoVazio()) { avisar('info', 'O arquivo já está vazio.'); return; }
    confirmar({
      titulo: 'Limpar o arquivo?',
      texto: 'Todos os registros serão apagados, inclusive os já excluídos, e a contagem de IDs volta a zero. Não é possível desfazer.',
      botao: 'Limpar arquivo',
      acao: limparArquivo
    });
  }

  function limparArquivo() {
    Arquivo.limpar();
    destaque = null;
    definirFiltro('nome', '');
    prepararInclusao();
    atualizarTela();
    avisarGravacao('O arquivo foi limpo. Restou só o cabeçalho, com o último ID igual a 0.');
  }

  // ------------------------------------------------------------------
  // Eventos e início
  // ------------------------------------------------------------------

  $('form-produto').addEventListener('submit', e => { e.preventDefault(); executar(salvar); });
  $('form-produto').addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
  $('btn-cancelar').addEventListener('click', () => executar(() => {
    prepararInclusao();
    destaque = null;
    atualizarTela();
  }));

  $('form-busca').addEventListener('submit', e => { e.preventDefault(); executar(buscar); });
  $('busca-tipo').addEventListener('change', ajustarCampoBusca);
  $('btn-limpar-busca').addEventListener('click', () => executar(() => {
    definirFiltro('nome', '');
    destaque = null;
    atualizarTela();
  }));

  $('btn-exemplos').addEventListener('click', () => executar(pedirExemplos));
  $('btn-limpar').addEventListener('click', () => executar(pedirLimpeza));

  // Outra aba alterou o arquivo: recarrega, senão esta aba gravaria por cima com dados velhos.
  window.addEventListener('storage', e => {
    if (e.key === CHAVE_ARQUIVO || e.key === null) location.reload();
  });

  executar(() => {
    prepararInclusao();
    ajustarCampoBusca();
    atualizarTela();

    let salvo = null;
    try {
      salvo = localStorage.getItem(CHAVE_ARQUIVO);
    } catch (e) {
      avisar('erro', 'O navegador bloqueou o armazenamento local. Os dados serão perdidos ao fechar a página.');
      return;
    }
    if (salvo !== null && !estaGravado()) {
      avisar('erro', 'O arquivo salvo neste navegador está inválido e não pôde ser lido. ' +
        'A próxima gravação vai substituí-lo.');
    }
  });
})();
