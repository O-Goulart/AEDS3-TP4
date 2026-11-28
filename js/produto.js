/*
 * produto.js — M2
 * Entidade Produto e sua conversão para/de vetor de bytes.
 *
 * Layout do registro (big-endian, igual ao DataOutputStream do Java):
 *
 *   campo         tipo     bytes
 *   id            int      4
 *   nome          string   2 + N   (short com N = nº de bytes UTF-8, depois os N bytes)
 *   descricao     string   2 + N
 *   preco         float    4
 *   quantidade    int      4
 *   dataCadastro  date     4       (int: dias desde 01/01/1970, UTC)
 *
 * No objeto JS a data é uma string "AAAA-MM-DD" (o mesmo formato do <input type="date">).
 *
 * Contrato:
 *   Produto.paraBytes(p)              -> Int8Array
 *   Produto.deBytes(bytes, offset)    -> produto
 *   Produto.mapaCampos(bytes, offset) -> [{campo, inicio, tamanho}]
 *   Produto.validar(p)                -> [mensagens de erro]   ([] = válido)
 *
 * Toda leitura e escrita de bytes é feita com o ByteStream.js do professor
 * (pasta Conversoes), que precisa ser carregado antes deste arquivo.
 *
 * `bytes` pode ser Int8Array, Uint8Array ou array comum de números
 * (o que volta do JSON do localStorage). `offset` aponta para o 1º byte do
 * produto (já depois da lápide e do tamanho) e vale 0 se omitido.
 */
(function (global) {
  'use strict';

  const MS_POR_DIA = 86400000;
  const MAX_NOME = 100;        // caracteres
  const MAX_DESCRICAO = 500;   // caracteres
  const MAX_PRECO = 99999.99;  // acima disso o float de 4 bytes começa a perder os centavos
  const MAX_INT = 2147483647;

  const CAMPOS = ['id', 'nome', 'descricao', 'preco', 'quantidade', 'dataCadastro'];
  const TIPOS = { id: 'int', nome: 'string', descricao: 'string', preco: 'float', quantidade: 'int', dataCadastro: 'date' };

  // Biblioteca do professor (pasta Conversoes). No navegador vem do <script src="js/ByteStream.js">.
  // `const ByteStream` no topo de um <script> não vira window.ByteStream, por isso o typeof.
  const BS = typeof ByteStream !== 'undefined' ? ByteStream
    : (typeof require === 'function' ? require('./ByteStream.js') : null);
  if (!BS) throw new Error('produto.js precisa do js/ByteStream.js carregado antes.');

  // ---------- auxiliares de bytes (todos usando o ByteStream) ----------

  // O ByteStream só aceita vetores tipados; o JSON do localStorage vira array comum.
  function comoInt8(bytes) {
    return ArrayBuffer.isView(bytes) || bytes instanceof ArrayBuffer ? bytes : Int8Array.from(bytes);
  }

  function lerShort(bytes, inicio) {
    return BS.readShort(comoInt8(bytes), inicio);
  }

  // Junta os pedaços gerados pelos write* do ByteStream num único Int8Array.
  function juntar(partes) {
    const saida = new Int8Array(partes.reduce((s, p) => s + p.length, 0));
    let pos = 0;
    for (const p of partes) { saida.set(p, pos); pos += p.length; }
    return saida;
  }

  // Leitura sequencial com os read* do ByteStream.
  function Leitor(bytes, offset) { this.b = comoInt8(bytes); this.pos = offset || 0; }
  Leitor.prototype.int = function () { const v = BS.readInt(this.b, this.pos); this.pos += 4; return v; };
  Leitor.prototype.float = function () { const v = BS.readFloat(this.b, this.pos); this.pos += 4; return v; };
  Leitor.prototype.string = function () {
    const n = BS.readShort(this.b, this.pos);
    const v = BS.readString(this.b, this.pos);
    this.pos += 2 + n;
    return v;
  };
  Leitor.prototype.data = function () { const v = BS.readDate(this.b, this.pos); this.pos += 4; return v.toISOString().slice(0, 10); };

  // ---------- datas ----------
  function dataParaDias(data) {
    if (data instanceof Date) return Math.floor(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) / MS_POR_DIA);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(data));
    if (!m) return NaN;
    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    const d = new Date(ms);
    // rejeita datas que não existem (ex.: 2026-02-30)
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return NaN;
    return ms / MS_POR_DIA;
  }

  // "AAAA-MM-DD" -> "dd/mm/aaaa", o formato que o ByteStream.writeDate aceita
  function paraDiaMesAno(data) {
    if (data instanceof Date) return data;
    const [a, m, d] = String(data).split('-');
    return d + '/' + m + '/' + a;
  }

  function diasParaData(dias) {
    return new Date(dias * MS_POR_DIA).toISOString().slice(0, 10);
  }

  function hoje() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  // float de 4 bytes não guarda 249.90 exato (vira 249.89999389...); arredonda para centavos.
  function centavos(v) { return Math.round(v * 100) / 100; }

  // ---------- contrato ----------
  function paraBytes(p) {
    return juntar([
      BS.writeInt(p.id | 0),
      BS.writeString(p.nome == null ? '' : String(p.nome)),
      BS.writeString(p.descricao == null ? '' : String(p.descricao)),
      BS.writeFloat(Number(p.preco)),
      BS.writeInt(p.quantidade | 0),
      BS.writeDate(paraDiaMesAno(p.dataCadastro))
    ]);
  }

  function deBytes(bytes, offset) {
    const l = new Leitor(bytes, offset);
    return {
      id: l.int(),
      nome: l.string(),
      descricao: l.string(),
      preco: centavos(l.float()),
      quantidade: l.int(),
      dataCadastro: l.data()
    };
  }

  // Posições absolutas (no vetor recebido) de cada campo do produto que começa em `offset`.
  function mapaCampos(bytes, offset) {
    let pos = offset || 0;
    const mapa = [];
    for (const campo of CAMPOS) {
      const tamanho = TIPOS[campo] === 'string' ? 2 + lerShort(bytes, pos) : 4;
      mapa.push({ campo, inicio: pos, tamanho });
      pos += tamanho;
    }
    return mapa;
  }

  // Valor de um item de mapaCampos — útil para o tooltip do visualizador.
  function valorCampo(bytes, item) {
    const l = new Leitor(bytes, item.inicio);
    switch (TIPOS[item.campo]) {
      case 'string': return l.string();
      case 'float': return centavos(l.float());
      case 'date': return l.data();
      default: return l.int();
    }
  }

  function validar(p) {
    const erros = [];
    if (!p || typeof p !== 'object') return ['Produto inválido.'];

    const nome = typeof p.nome === 'string' ? p.nome.trim() : '';
    if (!nome) erros.push('Informe o nome do produto.');
    else if (nome.length > MAX_NOME) erros.push('O nome pode ter no máximo ' + MAX_NOME + ' caracteres.');

    if (p.descricao != null && typeof p.descricao !== 'string') erros.push('A descrição deve ser um texto.');
    else if ((p.descricao || '').length > MAX_DESCRICAO) erros.push('A descrição pode ter no máximo ' + MAX_DESCRICAO + ' caracteres.');

    const preco = p.preco === '' || p.preco == null ? NaN : Number(p.preco);
    if (!Number.isFinite(preco)) erros.push('Informe um preço válido.');
    else if (preco < 0) erros.push('O preço não pode ser negativo.');
    else if (preco > MAX_PRECO) erros.push('O preço máximo é R$ 99.999,99.');
    else if (Math.abs(preco * 100 - Math.round(preco * 100)) > 1e-6) erros.push('O preço pode ter no máximo 2 casas decimais.');

    const qtd = p.quantidade === '' || p.quantidade == null ? NaN : Number(p.quantidade);
    if (!Number.isInteger(qtd)) erros.push('A quantidade deve ser um número inteiro.');
    else if (qtd < 0) erros.push('A quantidade não pode ser negativa.');
    else if (qtd > MAX_INT) erros.push('Quantidade grande demais.');

    if (!Number.isFinite(dataParaDias(p.dataCadastro))) erros.push('Informe uma data de cadastro válida.');

    if (p.id != null && (!Number.isInteger(Number(p.id)) || Number(p.id) < 0)) erros.push('ID inválido.');

    return erros;
  }

  // Produtos usados no roteiro de teste com usuários e no botão "dados de exemplo".
  const EXEMPLOS = [
    { nome: 'Teclado Mecânico ABNT2', descricao: 'Switch marrom, iluminação RGB', preco: 249.90, quantidade: 15, dataCadastro: '2026-11-20' },
    { nome: 'Mouse Sem Fio', descricao: 'Sensor óptico de 1600 DPI', preco: 89.50, quantidade: 40, dataCadastro: '2026-11-21' },
    { nome: 'Cabo USB-C', descricao: '1 metro, carga rápida', preco: 29.99, quantidade: 120, dataCadastro: '2026-11-22' },
    { nome: 'Monitor 24" Full HD', descricao: 'Painel IPS, 75 Hz', preco: 899.00, quantidade: 8, dataCadastro: '2026-11-23' },
    { nome: 'Fone de Ouvido Bluetooth', descricao: 'Cancelamento de ruído, bateria de 30 h', preco: 349.90, quantidade: 25, dataCadastro: '2026-11-24' }
  ];

  global.Produto = {
    CAMPOS, TIPOS, EXEMPLOS,
    paraBytes, deBytes, mapaCampos, validar,
    valorCampo, lerShort, hoje,
    // expostos para os testes
    _dataParaDias: dataParaDias, _diasParaData: diasParaData
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.Produto;
})(typeof window !== 'undefined' ? window : globalThis);
