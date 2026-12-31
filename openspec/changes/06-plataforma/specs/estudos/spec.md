# Delta for Estudos

## MODIFIED Requirements

### Requirement: Arrastar entre colunas

A profissional SHALL poder mudar o status de um tópico arrastando o cartão de uma
coluna do quadro para outra, e a mudança MUST ser persistida no ato, com as
mesmas regras da mudança pelo cartão. Arrastar MUST NOT ser o único caminho: o
menu e a caixa de conclusão do cartão continuam disponíveis.

Abaixo de 768px, onde não há colunas lado a lado, o menu e a caixa de conclusão são o
caminho oferecido, e arrastar MUST NOT ser exigido para nenhuma operação.

#### Scenario: Arrastar para "Em estudo"

- GIVEN um tópico em "A estudar"
- WHEN a profissional o arrasta e solta na coluna "Em estudo"
- THEN ele aparece em "Em estudo"
- AND, depois de recarregar a página, continua lá

#### Scenario: Arrastar para "Concluídos"

- GIVEN um tópico em "Em estudo"
- WHEN a profissional o solta em "Concluídos"
- THEN ele fica concluído, com o instante de conclusão definido pelo servidor

#### Scenario: Arrastar de volta de "Concluídos"

- GIVEN um tópico concluído
- WHEN a profissional o solta em "A estudar"
- THEN ele volta a "A estudar", sem instante de conclusão

#### Scenario: Menu e arrastar são equivalentes

- GIVEN dois tópicos iguais em "A estudar"
- WHEN um é movido para "Em estudo" pelo menu e o outro arrastando
- THEN os dois ficam no mesmo estado, pela mesma requisição

#### Scenario: Soltar fora de uma coluna

- GIVEN um tópico em "A estudar"
- WHEN a profissional o arrasta e o solta fora das colunas, ou na própria coluna
- THEN nada muda e nenhuma requisição de mudança de estado é feita

#### Scenario: Menu em tela estreita

- GIVEN um tópico exibido em viewport de 390px
- WHEN a profissional muda seu status pelo menu do cartão
- THEN o resultado persistido é idêntico ao do arrastar
- AND o tópico sai do agrupamento exibido e passa a contar no agrupamento de destino

#### Scenario: Concluir em tela estreita

- GIVEN um tópico em "Em estudo", em viewport de 390px
- WHEN a profissional o marca como concluído pelo menu
- THEN a data de conclusão é registrada pelo servidor
- AND o tópico passa a contar no agrupamento Concluídos

#### Scenario: Reabrir em tela estreita

- GIVEN um tópico concluído, exibido no agrupamento Concluídos
- WHEN a profissional o reabre pelo menu
- THEN a data de conclusão é descartada
- AND o tópico volta a "A estudar" com sua prioridade preservada

### Requirement: Quadro de estudos

O sistema SHALL apresentar os tópicos em três colunas ("A estudar", "Em estudo" e
"Concluídos"), cada uma com contador. O cabeçalho SHALL exibir o total de
pendentes (as duas primeiras colunas) e o de concluídos no mês corrente, no fuso
`America/Sao_Paulo`.

Nas duas colunas pendentes, a ordem MUST seguir a ordem da label (mais
prioritária primeiro), com os tópicos sem label por último e, dentro do mesmo
nível, os mais antigos primeiro.

A coluna "Concluídos" SHALL mostrar os cinco concluídos mais recentes e, quando
houver mais, um acesso ao histórico informando quantos ficaram de fora.

Em tela ampla, as três colunas ficam lado a lado. Abaixo de 768px, o sistema MUST
apresentar uma de cada vez, em largura cheia, com um seletor que mostra a contagem das
três. Três colunas em 390px dariam cerca de 120px cada, onde o título de um tópico não
cabe. A ordem, os contadores e o limite de "Concluídos" são os mesmos nas duas larguras.

#### Scenario: Ordenação por prioridade

- GIVEN em "A estudar": um tópico sem label criado ontem, um "Baixa" criado hoje e
  um "Alta" criado hoje
- WHEN o quadro é aberto
- THEN a ordem é "Alta", "Baixa" e, por último, o tópico sem label

#### Scenario: Ordem segue a label, não o nome

- GIVEN a label "Alta" renomeada para "Urgente", sem mudar de ordem
- WHEN o quadro é aberto
- THEN os tópicos "Urgente" continuam no topo

#### Scenario: Contadores do cabeçalho

- GIVEN três tópicos em "A estudar", dois em "Em estudo", quatro concluídos neste
  mês e oito em meses anteriores
- WHEN o quadro é aberto
- THEN o cabeçalho mostra "5 pendentes · 4 concluídos este mês"
- AND a coluna "Concluídos" mostra o contador 12, cinco cartões e "+ 7 no
  histórico"

#### Scenario: Virada de mês no fuso local

- GIVEN um tópico concluído em 30/09 às 22h em São Paulo (01/10 em UTC)
- WHEN o quadro é aberto em 30/09
- THEN ele conta entre os concluídos deste mês

#### Scenario: Quadro vazio

- GIVEN nenhum tópico cadastrado
- WHEN o quadro é aberto
- THEN cada coluna mostra estado vazio
- AND a ação "+ Novo tópico" continua disponível

#### Scenario: Três colunas em tela ampla

- GIVEN o quadro em viewport de 1280px
- WHEN é renderizado
- THEN os três agrupamentos aparecem lado a lado
- AND cada cartão exibe sua prioridade

#### Scenario: Seções empilhadas em tela estreita

- GIVEN o quadro em viewport de 390px
- WHEN é renderizado
- THEN um agrupamento é exibido por vez, em largura cheia
- AND um seletor permite trocar entre A estudar, Em estudo e Concluídos
- AND o seletor indica a quantidade de tópicos de cada agrupamento

#### Scenario: Agrupamento selecionado por padrão

- GIVEN o quadro aberto em tela estreita
- WHEN nenhuma escolha anterior existe
- THEN "A estudar" é o agrupamento exibido

#### Scenario: Agrupamento vazio em tela estreita

- GIVEN o agrupamento "Em estudo" sem nenhum tópico
- WHEN ele é selecionado em tela estreita
- THEN seu estado vazio é exibido
- AND o seletor continua mostrando os três agrupamentos
