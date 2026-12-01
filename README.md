# TP4 — Visualização do CRUD de produtos em vetor de bytes

Trabalho prático 4 de Algoritmos e Estruturas de Dados III — Ciência da Computação, PUC Minas.

- **Página publicada:** https://o-goulart.github.io/AEDS3-TP4/
- **Vídeo de demonstração:** https://youtu.be/6LI-1itHSSA

## Participantes

| Participante | Parte do trabalho |
|---|---|
| Otoniel Goulart | M1 — o "arquivo" em bytes |
| Henrique Paes de Carvalho | M2 — produto em bytes, busca e material da avaliação com usuários |
| Paulo Campos Bezerra | M3 — visualização dos bytes e vídeo |
| Enzo Russo | M4 — tela, integração e entrega |

## O que o sistema faz

É uma página web que permite incluir, alterar, excluir e buscar produtos enquanto mostra, byte a byte, o que acontece no arquivo. O público são os alunos de AEDs III: a ideia é enxergar o cabeçalho, a lápide, o indicador de tamanho e os campos de cada registro, e acompanhar como cada operação muda o arquivo.

Não há arquivo em disco. O conteúdo que estaria nele fica em um **vetor de bytes** (`Int8Array`), e todas as operações são feitas nesse vetor. A página usa apenas HTML, CSS e JavaScript puros, sem frameworks.

### Como executar

Basta abrir o `index.html` em um navegador. Não há instalação nem etapa de compilação.

## Estrutura do arquivo

O formato segue o do `Arquivo.java` visto na disciplina:

| Parte | Conteúdo | Tamanho |
|---|---|---|
| Cabeçalho | último ID usado (int) | 4 bytes |
| Lápide | `' '` = ativo, `'*'` = excluído | 1 byte |
| Tamanho | número de bytes do produto (short) | 2 bytes |
| Dados | campos do produto | variável |

Cada registro é a sequência lápide + tamanho + dados. O cabeçalho aparece uma única vez, no início. Os campos do produto são:

| Campo | Tipo | Tamanho | Cor na tela |
|---|---|---|---|
| `id` | int | 4 bytes | azul |
| `nome` | string | 2 + N bytes | verde |
| `descricao` | string | 2 + N bytes | verde-água |
| `preco` | float | 4 bytes | roxo |
| `quantidade` | int | 4 bytes | rosa |
| `dataCadastro` | date (dias desde 01/01/1970) | 4 bytes | laranja |

Nas strings, os 2 primeiros bytes guardam o comprimento N do texto em UTF-8. Todos os números são gravados em big-endian. As conversões usam o `ByteStream.js` da pasta [Conversoes](https://github.com/kutova/AEDsIII/tree/main/Conversoes) do professor, sem alterações.

### Armazenamento

O vetor é salvo no LocalStorage, na chave `tp4-arquivo`, como um vetor de números (um por byte):

```
[0,0,0,5,32,0,74,0,0,0,1,0,23,84,101,99,108,97,100,111, ...]
```

Nenhum vetor de objetos é armazenado. A tabela de produtos é montada a cada operação, decodificando os registros do vetor.

## Operações

### Tela principal

À esquerda ficam o formulário, a busca e a tabela; à direita, o arquivo em bytes, com a legenda de cores. A cor ao lado de cada campo do formulário é a mesma dos bytes desse campo.

![Tela principal com os dados de exemplo](telas/1-tela-principal.png)

### Inclusão

Incrementa o último ID no cabeçalho e grava o novo registro no fim do vetor. Os bytes gravados ficam realçados.

![Inclusão de um produto](telas/2-inclusao.png)

### Busca

Pode ser feita por parte do nome, ignorando acentos e maiúsculas, ou por ID. As duas varrem o vetor de bytes e ignoram os registros excluídos. Quando há um único resultado, os bytes dele são realçados.

![Busca por nome](telas/3-busca.png)

### Alteração

**Quando o novo registro cabe no espaço antigo**, ele é sobrescrito no mesmo lugar. O indicador de tamanho não muda, e os bytes que não forem mais usados aparecem como "sobra".

![Alteração no mesmo lugar](telas/4-alteracao-no-lugar.png)

**Quando não cabe**, o registro antigo recebe a lápide `*` e o novo é gravado no fim, com o mesmo ID. A posição antiga e a nova são indicadas na tela.

![Alteração com o registro movido para o fim](telas/5-alteracao-no-fim.png)

### Exclusão

Pede confirmação em uma janela modal. A exclusão é lógica: apenas a lápide muda para `*`. Os outros bytes continuam no vetor e aparecem apagados.

![Confirmação da exclusão](telas/6-modal-exclusao.png)

![Registro excluído](telas/7-exclusao.png)

### Mensagens de sucesso e de erro

O resultado de cada operação aparece em um aviso (toast). Se houver dados inválidos, o aviso lista os problemas, os campos são marcados e nada é gravado. Se o navegador não conseguir salvar no LocalStorage, isso também é informado.

![Mensagens de erro de validação](telas/8-erros.png)

### Visualização dos bytes

- Passar o mouse sobre um byte mostra o campo, o registro, a posição e o valor, e contorna os outros bytes do mesmo campo.
- O botão do topo alterna entre hexadecimal e decimal.
- O botão "Ver bytes" de cada produto localiza o registro dele no vetor.

![Detalhe de um byte do preço](telas/9-detalhe-do-byte.png)

### Dados de exemplo e limpar arquivo

- **Dados de exemplo:** lê um arquivo binário pronto, de 343 bytes, e grava os 5 produtos dele pelo próprio `Arquivo`. Se já houver dados, pede confirmação antes de substituí-los.
- **Limpar arquivo:** depois da confirmação, apaga todos os registros. Resta o cabeçalho, com o último ID igual a 0.

## Classes e arquivos

As "classes" foram implementadas como objetos JavaScript, um por arquivo:

| Arquivo | Objeto | Responsabilidade |
|---|---|---|
| `js/ByteStream.js` | `ByteStream` | Biblioteca do professor: converte tipos para bytes e de volta |
| `js/arquivo.js` | `Arquivo` | Operações no vetor: `criar`, `ler`, `atualizar`, `excluir`, `percorrer`, `bytes`, `mapa` e `limpar`; salva e carrega do LocalStorage |
| `js/produto.js` | `Produto` | Entidade: `paraBytes`, `deBytes`, `mapaCampos` e `validar` |
| `js/busca.js` | `Busca` | `porNome`, que varre o vetor com `Arquivo.percorrer` |
| `js/visualizador.js` | `Visualizador` | `desenhar`: grade colorida de bytes, legenda, detalhes e realces |
| `js/app.js` | — | Liga a tela aos outros módulos: formulário, tabela, busca, modal e toasts |
| `index.html` | — | Página principal |
| `css/estilo.css`, `css/visualizador.css` | — | Estilos da página e da visualização |

### Testes

| Página | O que confere | Resultado |
|---|---|---|
| `teste.html` | Conversão do produto em bytes, validação e busca | 36 de 36 testes passam |
| `teste-roteiro.html` | Tarefas T1 a T8 do roteiro, com os módulos reais | 84 de 84 verificações passam |
| `teste-visualizador.html` | Demonstração isolada da visualização, com um arquivo simulado | conferência visual |

> Ao rodar, o `teste-roteiro.html` apaga o arquivo de produtos salvo no navegador.

## Avaliação com usuários

A avaliação usa um [roteiro com 9 tarefas](avaliacao/roteiro.md) e um [formulário Likert com 9 afirmações](avaliacao/formulario-likert.md), sendo 5 de utilidade e 4 de usabilidade. O `avaliacao/consolidar.html` calcula as médias a partir das respostas.

A avaliação foi feita em 30/11/2026 com **16 alunos** de Ciência da Computação: 2 cursando AEDs III e 14 que já cursaram. Foi aplicada em grupo, em uma mesma sessão: os participantes usaram o sistema seguindo as tarefas do roteiro e depois responderam ao formulário. O resultado completo, com a distribuição das notas e a análise, está em [avaliacao/resultados.md](avaliacao/resultados.md). As respostas, sem os nomes dos participantes, estão em [avaliacao/respostas-anonimas.csv](avaliacao/respostas-anonimas.csv).

| Item | Afirmação resumida | Média das respostas |
|---|---|--:|
| 1 | O vetor de bytes ajudou a entender como um registro é guardado | 4,88 |
| 2 | Entendo para que servem a lápide e o indicador de tamanho | 4,69 |
| 3 | Ficou claro o que acontece quando o registro alterado não cabe | 4,94 |
| 4 | Cores e legenda facilitam identificar os campos | 4,81 |
| 5 | Usaria ou recomendaria a ferramenta para estudar | 4,63 |
| | **Utilidade (itens 1 a 5)** | **4,79** |
| 6 | Foi fácil incluir, alterar, excluir e buscar | 4,88 |
| 7 | As mensagens de sucesso e de erro foram claras | 4,88 |
| 8 | Consegui fazer as tarefas sem ajuda | 4,88 |
| 9 | A tela é organizada e fácil de entender | 4,88 |
| | **Usabilidade (itens 6 a 9)** | **4,88** |
| | **Média geral** | **4,83** |

Os participantes consideram a visualização útil para entender como registros são guardados em bytes e fácil de usar: 99% das respostas foram 4 ou 5, e ninguém discordou de nenhuma afirmação. O ponto mais claro foi a alteração em que o registro não cabe no espaço antigo (4,94). Nos comentários, a interface foi o aspecto mais elogiado, e nenhum problema foi apontado.

Como limitações, as notas ficaram concentradas no máximo (7 participantes deram 5 em todas as afirmações), a amostra foi recrutada pelo próprio grupo, só 2 participantes estavam cursando a disciplina e a aplicação em grupo não registrou individualmente quais tarefas cada um concluiu sozinho. Numa próxima versão, recomenda-se aplicar o teste individualmente, com mais alunos que ainda cursam AEDs III e com perguntas abertas mais direcionadas.

## Checklist

**A página web com a visualização interativa do CRUD de produtos foi criada?**
Sim. A inclusão, a alteração, a exclusão e a busca funcionam pelo `index.html`, publicado em https://o-goulart.github.io/AEDS3-TP4/, e cada operação é mostrada no vetor de bytes.

**Há um vídeo de até 5 minutos demonstrando o uso da visualização?**
Sim: https://youtu.be/6LI-1itHSSA (duração: 04:33). O vídeo mostra inclusão, consulta, alteração no mesmo lugar e no fim do arquivo, exclusão, persistência após recarregar a página e o vetor de bytes no LocalStorage.

**O trabalho foi criado apenas com HTML, CSS e JS?**
Sim. Não há frameworks nem bibliotecas externas. O único código de terceiros é o `ByteStream.js` do professor, indicado no enunciado.

**O relatório do trabalho foi entregue no APC?**
Ainda não. Em 30/11/2026, o relatório de AEDs III ainda não estava disponível no APC. Ele será entregue até o prazo do plano de trabalho (15/12/2026).

**O trabalho está completo e funcionando sem erros de execução?**
Sim. Todas as operações funcionam na página publicada, sem erros no console do navegador. Os testes automáticos passam (`teste.html`: 36 de 36; `teste-roteiro.html`: 84 de 84), e a avaliação com 16 alunos foi feita usando o sistema.

**O trabalho é original e não a cópia de um trabalho de outro grupo?**
Sim. Todo o código foi desenvolvido pelo grupo. O único código de terceiros é o `ByteStream.js` do professor, indicado no enunciado.
