// Arquivo de produtos representado por um vetor de bytes (Int8Array).
//
// Cabeçalho: último ID (int, 4 bytes)
// Registro:  lápide (1 byte: ' ' ativo, '*' excluído) + tamanho (short, 2 bytes) + bytes do produto

const Arquivo = (() => {
  const CHAVE = "tp4-arquivo";
  const TAM_CABECALHO = 4;
  const ATIVO = 32;     // ' '
  const EXCLUIDO = 42;  // '*'

  let vetor = carregar();

  const arquivo = {
    ultimaOperacao: null,

    criar(produto) {
      const id = ultimoId() + 1;
      vetor.set(ByteStream.writeInt(id), 0);
      produto.id = id;

      const inicio = anexar(Produto.paraBytes(produto));
      arquivo.ultimaOperacao = { tipo: "criar", inicio, tamanho: tamanhoRegistro(inicio) };
      salvar();
      return id;
    },

    ler(id) {
      const reg = buscar(id);
      return reg ? Produto.deBytes(vetor, reg.endereco + 3) : null;
    },

    atualizar(produto) {
      const reg = buscar(produto.id);
      if (!reg) return false;

      const novos = Produto.paraBytes(produto);

      // cabe no espaço antigo: sobrescreve no lugar, mantendo o tamanho original
      if (novos.length <= reg.tamanho) {
        vetor.set(novos, reg.endereco + 3);
        arquivo.ultimaOperacao = { tipo: "atualizar", inicio: reg.endereco, tamanho: tamanhoRegistro(reg.endereco) };
      } else {
        // não cabe: marca a lápide e grava o registro novo no fim
        vetor[reg.endereco] = EXCLUIDO;
        const inicio = anexar(novos);
        arquivo.ultimaOperacao = {
          tipo: "atualizar",
          inicio,
          tamanho: tamanhoRegistro(inicio),
          anterior: { inicio: reg.endereco, tamanho: tamanhoRegistro(reg.endereco) }
        };
      }
      salvar();
      return true;
    },

    excluir(id) {
      const reg = buscar(id);
      if (!reg) return false;

      vetor[reg.endereco] = EXCLUIDO;
      arquivo.ultimaOperacao = { tipo: "excluir", inicio: reg.endereco, tamanho: tamanhoRegistro(reg.endereco) };
      salvar();
      return true;
    },

    // Chama fn para cada registro, na ordem do vetor. Se fn retornar true, a varredura para.
    percorrer(fn) {
      let pos = TAM_CABECALHO;
      while (pos < vetor.length) {
        const tamanho = ByteStream.readShort(vetor, pos + 1);
        const registro = {
          endereco: pos,
          lapide: vetor[pos] === EXCLUIDO ? "*" : " ",
          excluido: vetor[pos] === EXCLUIDO,
          tamanho,
          dados: vetor.slice(pos + 3, pos + 3 + tamanho)
        };
        if (fn(registro) === true) return;
        pos += 3 + tamanho;
      }
    },

    bytes() {
      return vetor.slice();
    },

    // Regiões do vetor, para a visualização: cabeçalho, lápide, tamanho, campos e sobra
    mapa() {
      const regioes = [{ tipo: "cabecalho", inicio: 0, tamanho: TAM_CABECALHO }];

      arquivo.percorrer(reg => {
        const id = ByteStream.readInt(vetor, reg.endereco + 3);
        const base = { id, excluido: reg.excluido };
        const inicioDados = reg.endereco + 3;

        regioes.push({ tipo: "lapide", inicio: reg.endereco, tamanho: 1, ...base });
        regioes.push({ tipo: "tamanho", inicio: reg.endereco + 1, tamanho: 2, ...base });

        let usados = 0;
        for (const c of Produto.mapaCampos(vetor, inicioDados)) {
          regioes.push({ tipo: "campo", campo: c.campo, inicio: c.inicio, tamanho: c.tamanho, ...base });
          usados += c.tamanho;
        }

        // bytes que sobraram de um registro alterado no lugar com dados menores
        if (usados < reg.tamanho) {
          regioes.push({ tipo: "sobra", inicio: inicioDados + usados, tamanho: reg.tamanho - usados, ...base });
        }
      });

      return regioes;
    },

    limpar() {
      vetor = new Int8Array(TAM_CABECALHO);
      arquivo.ultimaOperacao = null;
      salvar();
    }
  };

  function ultimoId() {
    return ByteStream.readInt(vetor, 0);
  }

  function tamanhoRegistro(endereco) {
    return 3 + ByteStream.readShort(vetor, endereco + 1);
  }

  // Registro ativo com o id informado (ou null)
  function buscar(id) {
    let achado = null;
    arquivo.percorrer(reg => {
      if (!reg.excluido && ByteStream.readInt(reg.dados, 0) === id) {
        achado = reg;
        return true;
      }
    });
    return achado;
  }

  // Grava lápide + tamanho + dados no fim do vetor e devolve o endereço do registro
  function anexar(dados) {
    const inicio = vetor.length;
    const novo = new Int8Array(inicio + 3 + dados.length);
    novo.set(vetor, 0);
    novo[inicio] = ATIVO;
    novo.set(ByteStream.writeShort(dados.length), inicio + 1);
    novo.set(dados, inicio + 3);
    vetor = novo;
    return inicio;
  }

  function salvar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(Array.from(vetor)));
    } catch (e) {
      console.warn("Não foi possível salvar no localStorage:", e);
    }
  }

  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE));
      if (Array.isArray(salvo) && salvo.length >= TAM_CABECALHO) {
        return Int8Array.from(salvo);
      }
    } catch (e) {
      // sem localStorage ou conteúdo inválido: começa um arquivo vazio
    }
    return new Int8Array(TAM_CABECALHO);
  }

  return arquivo;
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Arquivo;
}
