# Roteiro do teste com usuários — TP4

**Quem participa:** alunos que fazem ou já fizeram AEDs III (cada membro aplica com pelo menos 3; total de 12).
**Duração:** cerca de 10 minutos por pessoa (tarefas + formulário).
**Quando:** só depois do sistema pronto e publicado no GitHub Pages.

## Antes de começar (aplicador)

1. Abrir o link do GitHub Pages num navegador e clicar em **"Limpar arquivo"**.
2. Dizer ao participante, com estas palavras ou parecidas:
   > "Este site é um cadastro de produtos que guarda tudo num vetor de bytes, como se fosse um arquivo. Vou pedir algumas tarefas. Não existe resposta errada: quem está sendo testado é o sistema, não você. Tente fazer sozinho e vá falando o que está pensando."
3. Não ajudar durante as tarefas. Se a pessoa travar por mais de 1 minuto, pode dar uma dica e anotar **"com ajuda"**.
4. Para cada tarefa, anotar na ficha abaixo: concluiu (Sim / Com ajuda / Não) e observações (onde hesitou, o que comentou).

## Produtos usados no teste

| # | Nome | Descrição | Preço | Quantidade | Data de cadastro |
|---|------|-----------|------:|-----------:|------------------|
| 1 | Teclado Mecânico ABNT2 | Switch marrom, iluminação RGB | 249,90 | 15 | 20/11/2026 |
| 2 | Mouse Sem Fio | Sensor óptico de 1600 DPI | 89,50 | 40 | 21/11/2026 |
| 3 | Cabo USB-C | 1 metro, carga rápida | 29,99 | 120 | 22/11/2026 |

(São os mesmos três primeiros de `Produto.EXEMPLOS`.)

## Tarefas (ler uma de cada vez para o participante)

| # | Tarefa | O que se espera ver |
|---|--------|---------------------|
| T1 | Cadastre os três produtos da tabela acima. | Três registros no vetor, cada um com lápide, tamanho e campos coloridos; o último ID no cabeçalho vira 3. |
| T2 | No vetor de bytes, encontre onde está o **preço** do Mouse Sem Fio. | A pessoa passa o mouse sobre os bytes e acha os 4 bytes do preço do registro 2. |
| T3 | Procure os produtos que tenham **"cabo"** no nome. | Só o Cabo USB-C aparece. |
| T4 | Mude a quantidade do Teclado de 15 para **14**. | O registro é sobrescrito **no mesmo lugar** (mesmo tamanho). |
| T5 | Mude o nome do Cabo USB-C para **"Cabo USB-C para USB-C Trançado 2 metros"**. | O registro antigo fica com lápide `*` e o novo vai para o **fim** do vetor. |
| T6 | Exclua o **Mouse Sem Fio**. | A lápide do registro 2 vira `*`; os bytes continuam lá, apagados. |
| T7 | Procure por **"mouse"**. | Nenhum resultado (o registro está excluído). |
| T8 | Recarregue a página (F5). | Tudo continua lá. |
| T9 | Explique com suas palavras: por que o Cabo foi para o fim e o Teclado não? | Resposta oral; anotar se a pessoa entendeu (tamanho maior não cabe no espaço antigo). |

## Ficha do aplicador (uma por participante)

Participante nº: ___  Aplicador: ________  Data: ___/___/2026
Situação em AEDs III: ( ) cursando  ( ) já cursou

| Tarefa | Concluiu (Sim / Com ajuda / Não) | Observações |
|--------|----------------------------------|-------------|
| T1 | | |
| T2 | | |
| T3 | | |
| T4 | | |
| T5 | | |
| T6 | | |
| T7 | | |
| T8 | | |
| T9 | (Entendeu / Entendeu em parte / Não) | |

## Depois das tarefas

Pedir para a pessoa responder o formulário (`formulario-likert.md`, versão Google Forms) **sem o aplicador olhando**. Agradecer.

Passar a ficha para o M2 (foto ou digitada) junto com o horário em que a pessoa respondeu o formulário.
