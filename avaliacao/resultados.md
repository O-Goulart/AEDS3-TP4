# Avaliação com usuários — resultados

## Como foi feito

- **Participantes:** 16 alunos de Ciência da Computação da PUC Minas (2 cursando AEDs III e 14 que já cursaram), recrutados pelos membros do grupo.
- **Data:** 30/11/2026, usando o site publicado em https://o-goulart.github.io/AEDS3-TP4/.
- **Procedimento:** a avaliação foi aplicada em grupo, em uma mesma sessão: os participantes usaram o sistema ao mesmo tempo, seguindo as tarefas do [roteiro](roteiro.md), e depois responderam ao [formulário](formulario-likert.md). O formulário tem 9 afirmações em escala Likert de 1 (discordo totalmente) a 5 (concordo totalmente): 5 sobre utilidade (1 a 5) e 4 sobre usabilidade (6 a 9).
- **Dados:** as respostas, sem os nomes dos participantes, estão em [respostas-anonimas.csv](respostas-anonimas.csv). A tabela abaixo foi gerada pelo [consolidar.html](consolidar.html).

## Médias do formulário

| Afirmação | n | Média | Desvio | Concordam (4–5) | 1 | 2 | 3 | 4 | 5 |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| 1. Ver o vetor de bytes me ajudou a entender como um registro é guardado num arquivo. | 16 | 4,88 | 0,50 | 94% | 0 | 0 | 1 | 0 | 15 |
| 2. Depois de usar o sistema, entendo melhor para que servem a lápide e o indicador de tamanho. | 16 | 4,69 | 0,60 | 94% | 0 | 0 | 1 | 3 | 12 |
| 3. Ficou claro o que acontece no arquivo quando um registro alterado não cabe mais no espaço antigo. | 16 | 4,94 | 0,25 | 100% | 0 | 0 | 0 | 1 | 15 |
| 4. As cores e a legenda facilitam identificar cada campo dentro dos bytes. | 16 | 4,81 | 0,40 | 100% | 0 | 0 | 0 | 3 | 13 |
| 5. Eu usaria esta ferramenta (ou recomendaria a um colega) para estudar AEDs III. | 16 | 4,63 | 0,50 | 100% | 0 | 0 | 0 | 6 | 10 |
| **Média — Utilidade** | 80 | 4,79 | 0,47 | 98% | 0 | 0 | 2 | 13 | 65 |
| 6. Foi fácil incluir, alterar, excluir e buscar produtos. | 16 | 4,88 | 0,34 | 100% | 0 | 0 | 0 | 2 | 14 |
| 7. As mensagens de sucesso e de erro deixaram claro o resultado de cada operação. | 16 | 4,88 | 0,34 | 100% | 0 | 0 | 0 | 2 | 14 |
| 8. Consegui fazer as tarefas sem precisar de ajuda. | 16 | 4,88 | 0,34 | 100% | 0 | 0 | 0 | 2 | 14 |
| 9. A tela é organizada e fácil de entender. | 16 | 4,88 | 0,34 | 100% | 0 | 0 | 0 | 2 | 14 |
| **Média — Usabilidade** | 64 | 4,88 | 0,33 | 100% | 0 | 0 | 0 | 8 | 56 |
| **Média geral** | 144 | 4,83 | 0,42 | 99% | 0 | 0 | 2 | 21 | 121 |

## Análise

**Utilidade.** A média das afirmações de utilidade foi 4,79, e 98% das respostas foram 4 ou 5. A afirmação mais bem avaliada foi a 3 (4,94): o que acontece quando um registro alterado não cabe mais no espaço antigo. É justamente a operação que a visualização mostra com mais destaque: a lápide do registro antigo vira `*`, ele fica apagado e o novo aparece no fim do vetor. As menores médias foram a da afirmação 5 (4,63), sobre usar ou recomendar a ferramenta para estudar, e a da 2 (4,69), sobre a lápide e o indicador de tamanho. Mesmo assim, ninguém discordou de nenhuma afirmação. As duas únicas notas neutras (3) vieram de um mesmo participante, nas afirmações 1 e 2.

**Usabilidade.** A média de usabilidade foi 4,88, e todas as respostas foram 4 ou 5. As quatro afirmações tiveram a mesma distribuição (14 notas 5 e 2 notas 4). Todos concordaram que conseguiram fazer as tarefas sem ajuda (afirmação 8) e que as mensagens de sucesso e de erro deixaram claro o resultado de cada operação (afirmação 7).

**Comentários.** Os 4 comentários sobre o que mais gostaram citam a interface ("bem intuitiva", "harmoniosa"). No campo sobre o que mudariam ou acharam confuso, o único comentário foi "Nada". Portanto, os participantes não apontaram problemas específicos.

**Limitações.** As notas ficaram muito concentradas no valor máximo: 7 dos 16 participantes deram 5 em todas as afirmações. Isso limita a capacidade do formulário de mostrar diferenças entre os itens. A amostra é pequena e foi recrutada pelos próprios membros do grupo, que provavelmente conhecem os participantes, o que pode ter favorecido avaliações positivas. Como a aplicação foi feita em grupo, numa mesma sessão, os participantes podem ter se ajudado ou trocado impressões, e não houve registro individual de quais tarefas cada um concluiu sozinho. Além disso, 14 dos 16 já tinham cursado AEDs III. Os alunos que estão cursando a disciplina, principal público-alvo da ferramenta, ficaram pouco representados (2).

**Conclusão.** Os resultados indicam que a visualização cumpriu o objetivo de ajudar a entender como registros são armazenados em um arquivo de bytes: o comportamento da alteração que não cabe no espaço antigo foi o ponto mais claro. A interface foi considerada fácil de usar, sem treinamento. Para uma próxima versão, valeria aplicar o teste individualmente, registrando a conclusão de cada tarefa, com mais alunos que ainda estão cursando a disciplina e com perguntas abertas mais direcionadas para levantar pontos de melhoria.
