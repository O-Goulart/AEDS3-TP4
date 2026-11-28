/*
 * busca.js — M2
 * Busca de produtos varrendo o vetor de bytes com Arquivo.percorrer (M1).
 * Não usa nenhum array de objetos guardado: cada chamada decodifica os
 * registros direto do vetor.
 *
 * Contrato:
 *   Busca.porNome(texto) -> [produtos]   (ativos, cujo nome contém o texto; ordenados por id)
 *
 * Regras da busca:
 *   - ignora maiúsculas/minúsculas e acentos ("acao" encontra "Ação");
 *   - texto vazio devolve todos os produtos ativos;
 *   - registros com lápide '*' nunca aparecem.
 *
 * Sobre o callback de Arquivo.percorrer(fn), fn({endereco, lapide, tamanho, dados}):
 *   - lapide pode vir como ' '/'*' ou como código numérico (32/42);
 *   - dados deve ser o vetor com os `tamanho` bytes do produto. Se vier o vetor
 *     inteiro do arquivo, o produto é lido a partir de endereco + 3.
 */
(function (global) {
  'use strict';

  function normalizar(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().trim();
  }

  function excluido(lapide) {
    return lapide === '*' || lapide === 42;
  }

  function produtoDoRegistro(r) {
    if (r.dados.length === r.tamanho) return global.Produto.deBytes(r.dados, 0);
    return global.Produto.deBytes(r.dados, r.endereco + 3);
  }

  // `arquivo` é opcional; serve para o teste.html passar um arquivo falso.
  function porNome(texto, arquivo) {
    // `const Arquivo` (M1) não vira window.Arquivo, por isso o typeof.
    const arq = arquivo || (typeof Arquivo !== 'undefined' ? Arquivo : global.Arquivo);
    if (!arq || typeof arq.percorrer !== 'function') throw new Error('Arquivo.percorrer não está disponível.');

    const alvo = normalizar(texto);
    const encontrados = [];
    arq.percorrer(function (r) {
      if (excluido(r.lapide)) return;
      const p = produtoDoRegistro(r);
      if (normalizar(p.nome).includes(alvo)) encontrados.push(p);
    });
    return encontrados.sort((a, b) => a.id - b.id);
  }

  global.Busca = { porNome, _normalizar: normalizar };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.Busca;
})(typeof window !== 'undefined' ? window : globalThis);
