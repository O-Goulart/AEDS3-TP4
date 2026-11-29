/**
 * js/visualizador.js — Módulo M3 do TP4 (AEDs III)
 * Visualização do vetor de bytes do "arquivo" de Produtos.
 *
 * Contrato principal:
 *   Visualizador.desenhar(elemento, bytes, mapa, destaque [, opcoes])
 *     elemento : nó do DOM onde a visualização é desenhada (o conteúdo dele é substituído)
 *     bytes    : Int8Array vindo de Arquivo.bytes()
 *     mapa     : array vindo de Arquivo.mapa() → [{ tipo, inicio, tamanho, campo?, id?, excluido? }]
 *                tipo ∈ 'cabecalho' | 'lapide' | 'tamanho' | 'campo' | 'sobra'
 *     destaque : Arquivo.ultimaOperacao → { tipo, inicio, tamanho, anterior? } (ou null)
 *                anterior = { inicio, tamanho }: posição antiga do registro quando uma
 *                alteração não coube e o registro foi movido para o fim
 *     opcoes   : opcional → { bytesPorLinha, mostrarBarra, mostrarLegenda, rolarParaDestaque }
 *
 * Funções auxiliares:
 *   Visualizador.alternarFormato()   → alterna hex/decimal em todas as visualizações; devolve o formato novo
 *   Visualizador.definirFormato(f)   → f = 'hex' | 'dec'
 *   Visualizador.formatoAtual()      → 'hex' | 'dec'
 *   Visualizador.config              → ajustes globais (ver abaixo)
 *
 * Convenções de leitura (iguais ao DataOutputStream do Java usado no Arquivo.java):
 *   - números em big-endian; int = 4 B, short = 2 B, float = 4 B (IEEE 754)
 *   - string = short com o nº de bytes + bytes em UTF-8
 *   - date = int de 4 B (por padrão, dias desde 01/01/1970 — LocalDate.toEpochDay())
 *
 * Este arquivo não depende de nenhum outro módulo: só lê o que recebe por parâmetro.
 */
(function (global) {
  'use strict';

  // ------------------------------------------------------------------
  // Configuração global (pode ser alterada pelo grupo sem mexer no código)
  // ------------------------------------------------------------------
  const config = {
    bytesPorLinha: 16,        // quantos bytes por linha da grade
    unidadeData: 'dias',      // 'dias' (toEpochDay) ou 'segundos' (epoch em segundos)
    decimalComSinal: true,    // modo decimal mostra -128..127 (como o byte do Java / Int8Array)
    rolarParaDestaque: true   // rola a grade até o trecho da última operação
  };

  // Campos da entidade Produto, na ordem em que são gravados
  const CAMPOS_PRODUTO = {
    id:           { tipo: 'int' },
    nome:         { tipo: 'string' },
    descricao:    { tipo: 'string' },
    preco:        { tipo: 'float' },
    quantidade:   { tipo: 'int' },
    dataCadastro: { tipo: 'date' }
  };

  const NOMES_TIPO = {
    cabecalho: 'Cabeçalho',
    lapide: 'Lápide',
    tamanho: 'Tamanho do registro',
    folga: 'Sobra (espaço não usado do registro)',
    sobra: 'Sobra (espaço não usado do registro)',
    semmapa: 'Byte não descrito pelo mapa'
  };

  // Itens da legenda: a amostra usa exatamente as mesmas classes dos bytes
  const ITENS_LEGENDA = [
    ['vz-c-cabecalho',    'Cabeçalho — último ID (int, 4 B)'],
    ['vz-c-lapide',       "Lápide — ' ' ativo / '*' excluído (1 B)"],
    ['vz-c-tamanho',      'Tamanho do registro (short, 2 B)'],
    ['vz-c-id',           'id (int, 4 B)'],
    ['vz-c-nome',         'nome (string, 2 + N B)'],
    ['vz-c-descricao',    'descricao (string, 2 + N B)'],
    ['vz-c-preco',        'preco (float, 4 B)'],
    ['vz-c-quantidade',   'quantidade (int, 4 B)'],
    ['vz-c-dataCadastro', 'dataCadastro (date, 4 B)'],
    ['vz-c-folga',        'Sobra — espaço do registro que ficou livre após alterar com dados menores'],
    ['vz-c-semmapa',      'Byte fora do mapa'],
    ['vz-c-nome vz-excluido', 'Registro excluído (lápide = *)'],
    ['vz-c-nome vz-destaque', 'Trecho alterado na última operação'],
    ['vz-c-nome vz-excluido vz-destaque-anterior', 'Posição antiga do registro (alteração que não coube)']
  ];

  // ------------------------------------------------------------------
  // Estado interno
  // ------------------------------------------------------------------
  const estado = { formato: 'hex' };
  const contextos = new WeakMap();   // elemento → contexto do último desenho
  const ativos = new Set();          // elementos já desenhados (para alternarFormato)
  const decodificador = new TextDecoder('utf-8');
  let tooltip = null;

  // ------------------------------------------------------------------
  // Utilidades
  // ------------------------------------------------------------------

  /** Aceita Int8Array (esperado), outros TypedArrays, ArrayBuffer ou array de números. */
  function normalizarBytes(b) {
    if (b instanceof Int8Array) return b;
    if (b instanceof ArrayBuffer) return new Int8Array(b);
    if (ArrayBuffer.isView(b)) return new Int8Array(b.buffer, b.byteOffset, b.byteLength);
    if (Array.isArray(b)) return Int8Array.from(b);
    return new Int8Array(0);
  }

  function hex(n, digitos) {
    return n.toString(16).toUpperCase().padStart(digitos, '0');
  }

  /** Texto de um byte no formato atual. */
  function formatarByte(valorComSinal) {
    const semSinal = valorComSinal & 0xFF;
    if (estado.formato === 'hex') return hex(semSinal, 2);
    return String(config.decimalComSinal ? valorComSinal : semSinal);
  }

  /** Texto da coluna de posição (offset) no formato atual. */
  function formatarOffset(pos) {
    return estado.formato === 'hex' ? hex(pos, 4) : String(pos).padStart(5, '0');
  }

  function formatarFloat(f) {
    if (!Number.isFinite(f)) return String(f);
    // float de 32 bits tem ~7 dígitos significativos
    return Number(f.toPrecision(7)).toLocaleString('pt-BR', { maximumFractionDigits: 6 });
  }

  function formatarData(v) {
    const ms = config.unidadeData === 'segundos' ? v * 1000 : v * 86400000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return `${v} (int)`;
    const texto = d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
    return `${texto} (int ${v} = ${config.unidadeData} desde 01/01/1970)`;
  }

  function caractereVisivel(codigo) {
    if (codigo === 32) return "' ' (espaço)";
    if (codigo > 32 && codigo < 127) return `'${String.fromCharCode(codigo)}'`;
    return null;
  }

  // ------------------------------------------------------------------
  // Pré-processamento do mapa
  // ------------------------------------------------------------------

  /**
   * Monta o contexto usado no desenho:
   *  - copia e ordena os blocos do mapa;
   *  - agrupa blocos em registros (cada lápide abre um registro novo), propagando
   *    id e "excluído" para todos os bytes do registro;
   *  - descobre a "folga" (bytes dentro do tamanho do registro que nenhum campo cobre);
   *  - calcula, para cada byte, a qual bloco/grupo ele pertence.
   */
  function construirContexto(bytes, mapa, destaque, opcoes) {
    const n = bytes.length;
    const ctx = {
      bytes, n, opcoes,
      dv: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
      blocos: [], registros: [],
      dono: new Int32Array(n).fill(-1),  // índice do bloco que cobre cada byte
      folga: new Array(n).fill(null),    // registro dono de cada byte de folga
      grupoIni: new Int32Array(n),       // início do trecho contínuo (bloco/folga) de cada byte
      grupoFim: new Int32Array(n),       // fim (exclusivo) desse trecho
      destaque: null,
      spans: [], offsets: []
    };

    // 1) Blocos válidos, copiados (nunca alteramos o mapa do M1) e ordenados
    const entrada = Array.isArray(mapa) ? mapa : [];
    ctx.blocos = entrada
      .filter(b => b && Number.isInteger(b.inicio) && Number.isInteger(b.tamanho) && b.tamanho > 0)
      .map(b => Object.assign({}, b))
      .sort((a, b) => a.inicio - b.inicio);

    // 2) Agrupa em registros
    let reg = null;
    for (const b of ctx.blocos) {
      if (b.tipo === 'cabecalho') { reg = null; continue; }
      if (b.tipo === 'lapide') {
        reg = { indice: ctx.registros.length, id: null, excluido: false, inicio: b.inicio, fim: null, blocos: [] };
        // a verdade está no byte: '*' (42) = excluído
        if (b.inicio < n && bytes[b.inicio] === 42) reg.excluido = true;
        ctx.registros.push(reg);
      }
      if (!reg) continue;
      reg.blocos.push(b);
      if (b.id !== undefined && b.id !== null && reg.id === null) reg.id = b.id;
      if (b.excluido === true) reg.excluido = true;
      // fim do registro = depois do short de tamanho + valor do short
      if (b.tipo === 'tamanho' && b.inicio + 2 <= n) {
        reg.fim = b.inicio + 2 + ctx.dv.getInt16(b.inicio, false);
      }
    }
    for (const r of ctx.registros) {
      if (r.fim === null) {
        const ultimo = r.blocos[r.blocos.length - 1];
        r.fim = ultimo.inicio + ultimo.tamanho;
      }
      r.fim = Math.min(r.fim, n);
      for (const b of r.blocos) b.registro = r;
    }

    // 3) Byte → bloco (avisa sobre sobreposição, que indicaria erro no mapa)
    let sobreposto = false;
    ctx.blocos.forEach((b, idx) => {
      const fim = Math.min(b.inicio + b.tamanho, n);
      for (let i = Math.max(0, b.inicio); i < fim; i++) {
        if (ctx.dono[i] !== -1) sobreposto = true;
        ctx.dono[i] = idx;
      }
      if (b.inicio + b.tamanho > n) {
        console.warn('[Visualizador] bloco do mapa passa do fim do vetor:', b);
      }
    });
    if (sobreposto) console.warn('[Visualizador] o mapa tem blocos sobrepostos; vale o último.');

    // 4) Folga: bytes dentro de um registro não cobertos por nenhum bloco
    for (const r of ctx.registros) {
      for (let i = r.inicio; i < r.fim; i++) {
        if (ctx.dono[i] === -1) ctx.folga[i] = r;
      }
    }

    // 5) Trechos contínuos (para borda de início de bloco e realce no hover)
    const chave = i => ctx.dono[i] !== -1 ? 'b' + ctx.dono[i]
      : ctx.folga[i] ? 'f' + ctx.folga[i].indice : 'x';
    let ini = 0;
    for (let i = 1; i <= n; i++) {
      if (i === n || chave(i) !== chave(i - 1)) {
        for (let j = ini; j < i; j++) { ctx.grupoIni[j] = ini; ctx.grupoFim[j] = i; }
        ini = i;
      }
    }

    // 6) Destaque
    if (destaque && Number.isFinite(destaque.inicio) && destaque.tamanho > 0) {
      ctx.destaque = {
        tipo: destaque.tipo,
        inicio: Math.max(0, destaque.inicio),
        fim: Math.min(n, destaque.inicio + destaque.tamanho)
      };
      const a = destaque.anterior;
      if (a && Number.isFinite(a.inicio) && a.tamanho > 0) {
        ctx.destaque.anterior = { inicio: Math.max(0, a.inicio), fim: Math.min(n, a.inicio + a.tamanho) };
      }
    }
    return ctx;
  }

  function emDestaque(ctx, i) {
    return ctx.destaque !== null && i >= ctx.destaque.inicio && i < ctx.destaque.fim;
  }

  function emDestaqueAnterior(ctx, i) {
    const a = ctx.destaque && ctx.destaque.anterior;
    return !!a && i >= a.inicio && i < a.fim;
  }

  function registroDoByte(ctx, i) {
    const bi = ctx.dono[i];
    return bi !== -1 ? (ctx.blocos[bi].registro || null) : ctx.folga[i];
  }

  function classeDoBloco(b) {
    if (b.tipo === 'campo') return CAMPOS_PRODUTO[b.campo] ? 'vz-c-' + b.campo : 'vz-c-outro';
    if (b.tipo === 'sobra' || b.tipo === 'folga') return 'vz-c-folga';
    if (b.tipo === 'cabecalho' || b.tipo === 'lapide' || b.tipo === 'tamanho') return 'vz-c-' + b.tipo;
    return 'vz-c-outro';
  }

  function classesDoByte(ctx, i) {
    const bi = ctx.dono[i];
    const bloco = bi !== -1 ? ctx.blocos[bi] : null;
    const reg = registroDoByte(ctx, i);
    let cls = 'vz-byte ';
    cls += bloco ? classeDoBloco(bloco) : (reg ? 'vz-c-folga' : 'vz-c-semmapa');
    if (ctx.grupoIni[i] === i) cls += ' vz-ini';
    if (bloco && bloco.tipo === 'lapide' && bloco.inicio === i) cls += ' vz-ini-registro';
    if (reg && reg.excluido) cls += ' vz-excluido';
    if (emDestaque(ctx, i)) cls += ' vz-destaque';
    else if (emDestaqueAnterior(ctx, i)) cls += ' vz-destaque-anterior';
    return cls;
  }

  // ------------------------------------------------------------------
  // Decodificação
  // ------------------------------------------------------------------

  function cabe(ctx, pos, qtd) { return pos >= 0 && pos + qtd <= ctx.n; }

  /**
   * Strings: o bloco pode vir com o prefixo de 2 bytes incluído (2 + N) ou só com os N bytes.
   * Se os 2 primeiros bytes valem exatamente (tamanho - 2), consideramos que o prefixo está incluído.
   */
  function analisarString(ctx, b) {
    if (b._str) return b._str;
    let comPrefixo = false, inicioTexto = b.inicio, comprimento = b.tamanho;
    if (b.tamanho >= 2 && cabe(ctx, b.inicio, 2) && ctx.dv.getUint16(b.inicio, false) === b.tamanho - 2) {
      comPrefixo = true;
      inicioTexto = b.inicio + 2;
      comprimento = b.tamanho - 2;
    }
    const fim = Math.min(inicioTexto + comprimento, ctx.n);
    const fatia = new Uint8Array(ctx.bytes.buffer, ctx.bytes.byteOffset + inicioTexto, Math.max(0, fim - inicioTexto));
    b._str = { comPrefixo, inicioTexto, comprimento, texto: decodificador.decode(fatia) };
    return b._str;
  }

  /** Valor completo do bloco (campo inteiro), já em texto legível. */
  function valorDoBloco(ctx, b) {
    if (b._valor !== undefined) return b._valor;
    let v;
    const tamOk = q => cabe(ctx, b.inicio, q);
    try {
      if (b.tipo === 'cabecalho') {
        v = tamOk(4) ? `${ctx.dv.getInt32(b.inicio, false)} (último ID usado)` : '(truncado)';
      } else if (b.tipo === 'lapide') {
        const c = ctx.bytes[b.inicio] & 0xFF;
        v = c === 32 ? "' ' → registro ativo" : c === 42 ? "'*' → registro excluído" : `0x${hex(c, 2)} (valor inesperado)`;
      } else if (b.tipo === 'tamanho') {
        v = tamOk(2) ? `${ctx.dv.getInt16(b.inicio, false)} bytes de dados do produto` : '(truncado)';
      } else if (b.tipo === 'campo') {
        const tipo = CAMPOS_PRODUTO[b.campo] ? CAMPOS_PRODUTO[b.campo].tipo : null;
        if (tipo === 'int') v = tamOk(4) ? String(ctx.dv.getInt32(b.inicio, false)) : '(truncado)';
        else if (tipo === 'float') v = tamOk(4) ? formatarFloat(ctx.dv.getFloat32(b.inicio, false)) : '(truncado)';
        else if (tipo === 'date') v = tamOk(4) ? formatarData(ctx.dv.getInt32(b.inicio, false)) : '(truncado)';
        else if (tipo === 'string') {
          const s = analisarString(ctx, b);
          v = `"${s.texto}" (${s.comprimento} bytes)`;
        } else {
          v = '(campo desconhecido)';
        }
      } else {
        v = '—';
      }
    } catch (e) {
      v = '(não foi possível decodificar)';
    }
    b._valor = v;
    return v;
  }

  /** O que aquele byte isolado significa dentro do seu campo. */
  function significadoDoByte(ctx, b, i) {
    const u = ctx.bytes[i] & 0xFF;
    const k = i - b.inicio; // posição dentro do bloco (0-based)

    if (b.tipo === 'lapide') return caractereVisivel(u) || `0x${hex(u, 2)}`;

    if (b.tipo === 'campo' && CAMPOS_PRODUTO[b.campo] && CAMPOS_PRODUTO[b.campo].tipo === 'string') {
      const s = analisarString(ctx, b);
      if (s.comPrefixo && k < 2) return `prefixo de comprimento da string (byte ${k + 1} de 2)`;
      const ch = caractereVisivel(u);
      if (ch) return `caractere ${ch}`;
      if (u >= 0x80) return 'parte de um caractere UTF-8 de vários bytes (ex.: acento)';
      return `caractere de controle (código ${u})`;
    }

    // int, short, float, date: bytes de um número em big-endian
    const extra = b.tamanho > 1 ? (k === 0 ? ', o mais significativo' : k === b.tamanho - 1 ? ', o menos significativo' : '') : '';
    return `byte ${k + 1} de ${b.tamanho} do número (big-endian${extra})`;
  }

  /** Linhas [rótulo, valor] mostradas no tooltip do byte i. */
  function descreverByte(ctx, i) {
    const s = ctx.bytes[i];
    const u = s & 0xFF;
    const bi = ctx.dono[i];
    const bloco = bi !== -1 ? ctx.blocos[bi] : null;
    const reg = registroDoByte(ctx, i);
    const linhas = [];

    let titulo;
    if (!bloco) titulo = reg ? NOMES_TIPO.folga : NOMES_TIPO.semmapa;
    else if (bloco.tipo === 'campo') titulo = `Campo ${bloco.campo || '?'}`;
    else titulo = NOMES_TIPO[bloco.tipo] || bloco.tipo;

    if (bloco && bloco.tipo === 'cabecalho') linhas.push(['Registro', '— (cabeçalho do arquivo)']);
    else if (reg) linhas.push(['Registro', `id ${reg.id !== null ? reg.id : '?'} · ${reg.excluido ? 'EXCLUÍDO' : 'ativo'}`]);
    else linhas.push(['Registro', '—']);

    let posicao = `${i} (0x${hex(i, 4)})`;
    if (bloco) posicao += ` · byte ${i - bloco.inicio + 1} de ${bloco.tamanho}`;
    linhas.push(['Posição', posicao]);

    linhas.push(['Byte', `0x${hex(u, 2)} = ${u}` + (s < 0 ? ` (com sinal: ${s})` : '')]);

    const ehSobra = bloco && (bloco.tipo === 'sobra' || bloco.tipo === 'folga');
    if (ehSobra) {
      linhas.push(['Este byte', 'resto do registro antigo; não é lido, mas ainda ocupa espaço']);
    } else if (bloco) {
      linhas.push(['Este byte', significadoDoByte(ctx, bloco, i)]);
      if (bloco.tipo !== 'lapide') linhas.push(['Valor do campo', valorDoBloco(ctx, bloco)]);
      else linhas.push(['Valor', valorDoBloco(ctx, bloco)]);
    } else if (reg) {
      linhas.push(['Este byte', 'resto do registro antigo; não é lido, mas ainda ocupa espaço']);
    }

    if (emDestaque(ctx, i)) {
      linhas.push(['Última operação', ctx.destaque.tipo ? String(ctx.destaque.tipo) : 'sim']);
    } else if (emDestaqueAnterior(ctx, i)) {
      linhas.push(['Última operação', 'posição antiga deste registro (não coube e foi movido para o fim)']);
    }
    return { titulo, linhas };
  }

  // ------------------------------------------------------------------
  // Tooltip (um único elemento flutuante, compartilhado)
  // ------------------------------------------------------------------

  function obterTooltip() {
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.className = 'vz-tooltip';
      tooltip.setAttribute('role', 'tooltip');
      tooltip.hidden = true;
      document.body.appendChild(tooltip);
    }
    return tooltip;
  }

  function mostrarTooltip(ctx, i, evento) {
    const t = obterTooltip();
    const { titulo, linhas } = descreverByte(ctx, i);
    t.textContent = '';                       // só textContent: nada de innerHTML com dados do arquivo
    const h = document.createElement('div');
    h.className = 'vz-tooltip-titulo';
    h.textContent = titulo;
    t.appendChild(h);
    const dl = document.createElement('dl');
    for (const [rotulo, valor] of linhas) {
      const dt = document.createElement('dt'); dt.textContent = rotulo;
      const dd = document.createElement('dd'); dd.textContent = valor;
      dl.appendChild(dt); dl.appendChild(dd);
    }
    t.appendChild(dl);
    t.hidden = false;
    posicionarTooltip(evento);
  }

  function posicionarTooltip(evento) {
    if (!tooltip || tooltip.hidden) return;
    const margem = 14;
    const r = tooltip.getBoundingClientRect();
    let x = evento.clientX + margem;
    let y = evento.clientY + margem;
    if (x + r.width > window.innerWidth - 4) x = evento.clientX - r.width - margem;
    if (y + r.height > window.innerHeight - 4) y = evento.clientY - r.height - margem;
    tooltip.style.left = Math.max(4, x) + 'px';
    tooltip.style.top = Math.max(4, y) + 'px';
  }

  function esconderTooltip() {
    if (tooltip) tooltip.hidden = true;
  }

  /** Realça todos os bytes do mesmo campo/bloco enquanto o mouse está sobre um deles. */
  function marcarGrupo(ctx, i, ligar) {
    for (let j = ctx.grupoIni[i]; j < ctx.grupoFim[i]; j++) {
      ctx.spans[j].classList.toggle('vz-hover', ligar);
    }
  }

  function ligarEventos(ctx, grade) {
    let atual = -1;
    grade.addEventListener('mouseover', e => {
      const alvo = e.target.closest('.vz-byte');
      if (!alvo || !grade.contains(alvo)) return;
      const i = Number(alvo.dataset.i);
      if (i === atual) return;
      if (atual !== -1) marcarGrupo(ctx, atual, false);
      atual = i;
      marcarGrupo(ctx, i, true);
      mostrarTooltip(ctx, i, e);
    });
    grade.addEventListener('mousemove', posicionarTooltip);
    grade.addEventListener('mouseleave', () => {
      if (atual !== -1) marcarGrupo(ctx, atual, false);
      atual = -1;
      esconderTooltip();
    });
    grade.addEventListener('scroll', esconderTooltip, { passive: true });
  }

  // ------------------------------------------------------------------
  // Montagem do DOM
  // ------------------------------------------------------------------

  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  function textoResumo(ctx) {
    const excluidos = ctx.registros.filter(r => r.excluido).length;
    let t = `${ctx.n} bytes · ${ctx.registros.length} registro(s)`;
    if (excluidos) t += `, ${excluidos} excluído(s)`;
    if (ctx.destaque) {
      const d = ctx.destaque;
      t += ` · última operação: ${d.tipo || '?'} em ${d.inicio}–${d.fim - 1} (${d.fim - d.inicio} B)`;
      if (d.anterior) t += `; posição antiga ${d.anterior.inicio}–${d.anterior.fim - 1}`;
    }
    return t;
  }

  function montarBarra(ctx) {
    const barra = criar('div', 'vz-barra');
    const botao = criar('button', 'vz-botao-formato');
    botao.type = 'button';
    botao.addEventListener('click', () => alternarFormato());
    ctx.botao = botao;
    barra.appendChild(botao);
    barra.appendChild(criar('span', 'vz-resumo', textoResumo(ctx)));
    return barra;
  }

  function montarGrade(ctx) {
    const grade = criar('div', 'vz-grade');
    grade.setAttribute('aria-label', 'Bytes do arquivo de produtos');
    const bpl = ctx.opcoes.bytesPorLinha;
    const frag = document.createDocumentFragment();
    let celulas = null;

    if (ctx.n === 0) grade.appendChild(criar('p', 'vz-vazio', 'O arquivo está vazio (0 bytes).'));

    for (let i = 0; i < ctx.n; i++) {
      if (i % bpl === 0) {
        const linha = criar('div', 'vz-linha');
        const off = criar('span', 'vz-offset');
        off.dataset.pos = i;
        ctx.offsets.push(off);
        celulas = criar('span', 'vz-celulas');
        linha.appendChild(off);
        linha.appendChild(celulas);
        frag.appendChild(linha);
      }
      const span = criar('span', classesDoByte(ctx, i));
      span.dataset.i = i;
      ctx.spans.push(span);
      celulas.appendChild(span);
    }
    grade.appendChild(frag);
    ligarEventos(ctx, grade);
    return grade;
  }

  function montarLegenda() {
    const lista = criar('ul', 'vz-legenda');
    lista.setAttribute('aria-label', 'Legenda de cores');
    for (const [classes, texto] of ITENS_LEGENDA) {
      const item = criar('li', 'vz-legenda-item');
      const amostra = criar('span', 'vz-byte vz-amostra ' + classes, 'AB');
      amostra.setAttribute('aria-hidden', 'true');
      item.appendChild(amostra);
      item.appendChild(criar('span', 'vz-legenda-texto', texto));
      lista.appendChild(item);
    }
    return lista;
  }

  /** Atualiza só os textos (hex/dec) sem redesenhar; mantém rolagem e hover. */
  function aplicarFormato(ctx) {
    const dec = estado.formato === 'dec';
    ctx.raiz.classList.toggle('vz-formato-dec', dec);
    for (let i = 0; i < ctx.spans.length; i++) ctx.spans[i].textContent = formatarByte(ctx.bytes[i]);
    for (const off of ctx.offsets) off.textContent = formatarOffset(Number(off.dataset.pos));
    if (ctx.botao) {
      ctx.botao.textContent = dec ? 'Mostrar em hexadecimal' : 'Mostrar em decimal';
      ctx.botao.setAttribute('aria-pressed', String(dec));
      ctx.botao.title = dec ? 'Bytes em decimal; clique para hexadecimal' : 'Bytes em hexadecimal; clique para decimal';
    }
  }

  function rolarAteDestaque(ctx) {
    if (!ctx.destaque || !ctx.grade || ctx.destaque.inicio >= ctx.spans.length) return;
    const alvo = ctx.spans[ctx.destaque.inicio];
    const linha = alvo.parentNode.parentNode; // .vz-linha (offsetTop relativo à .vz-grade)
    const topo = linha.offsetTop;
    const g = ctx.grade;
    if (topo < g.scrollTop || topo > g.scrollTop + g.clientHeight - linha.offsetHeight) {
      g.scrollTop = Math.max(0, topo - g.clientHeight / 3);
    }
  }

  // ------------------------------------------------------------------
  // API pública
  // ------------------------------------------------------------------

  function desenhar(elemento, bytes, mapa, destaque, opcoes) {
    if (!elemento || typeof elemento.appendChild !== 'function') {
      throw new TypeError('Visualizador.desenhar: "elemento" precisa ser um nó do DOM.');
    }
    const o = Object.assign({
      bytesPorLinha: config.bytesPorLinha,
      rolarParaDestaque: config.rolarParaDestaque,
      mostrarBarra: true,
      mostrarLegenda: true
    }, opcoes || {});
    o.bytesPorLinha = Math.max(1, Math.floor(o.bytesPorLinha) || 16);

    // guarda a rolagem do desenho anterior (útil quando não há destaque)
    const anterior = contextos.get(elemento);
    const rolagemAnterior = anterior && anterior.grade ? anterior.grade.scrollTop : 0;

    const ctx = construirContexto(normalizarBytes(bytes), mapa, destaque, o);
    esconderTooltip();

    const raiz = criar('div', 'vz');
    ctx.raiz = raiz;
    if (o.mostrarBarra) raiz.appendChild(montarBarra(ctx));
    ctx.grade = montarGrade(ctx);
    raiz.appendChild(ctx.grade);
    if (o.mostrarLegenda) raiz.appendChild(montarLegenda());

    elemento.textContent = '';
    elemento.appendChild(raiz);
    aplicarFormato(ctx);

    ctx.grade.scrollTop = rolagemAnterior;
    if (o.rolarParaDestaque) rolarAteDestaque(ctx);

    contextos.set(elemento, ctx);
    ativos.add(elemento);
    return raiz;
  }

  function definirFormato(formato) {
    if (formato !== 'hex' && formato !== 'dec') {
      throw new RangeError("Visualizador.definirFormato: use 'hex' ou 'dec'.");
    }
    estado.formato = formato;
    for (const el of Array.from(ativos)) {
      if (!el.isConnected) { ativos.delete(el); continue; }
      const ctx = contextos.get(el);
      if (ctx) aplicarFormato(ctx);
    }
    return formato;
  }

  function alternarFormato() {
    return definirFormato(estado.formato === 'hex' ? 'dec' : 'hex');
  }

  global.Visualizador = Object.freeze({
    desenhar,
    alternarFormato,
    definirFormato,
    formatoAtual: () => estado.formato,
    config
  });
})(window);
