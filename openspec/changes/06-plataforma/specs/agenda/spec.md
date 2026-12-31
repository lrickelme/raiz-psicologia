# Delta for Agenda

## MODIFIED Requirements

### Requirement: Visualizações de calendário

O sistema SHALL oferecer visualização diária, semanal e mensal da agenda, com a
semanal como padrão ao abrir o módulo. A visualização escolhida MUST persistir
entre acessos.

Abaixo de 768px, a visão semanal MUST NOT ser oferecida: quem a tem como preferência
vê a diária. A diária e a mensal continuam disponíveis. Sete colunas em tela estreita produzem células ilegíveis, e
oferecer a visão assim é pior do que não oferecê-la.

A preferência salva MUST ser preservada, e a escolha de visão feita em tela estreita
não a altera: voltar ao desktop devolve a visão que
ela havia escolhido.

#### Scenario: Alternância de visão

- GIVEN a agenda aberta na visão semanal
- WHEN a profissional seleciona a visão mensal
- THEN o calendário reflete o mesmo período de referência na nova granularidade
- AND a preferência é restaurada no próximo acesso

#### Scenario: Densidade da visão mensal

- GIVEN, em tela ampla, um dia com mais atendimentos do que cabem na célula do mês
- WHEN a visão mensal é renderizada
- THEN a célula mostra os primeiros atendimentos e um indicador de quantidade restante
- AND acionar o indicador abre o dia na visão diária

#### Scenario: Carregamento por período

- GIVEN dois anos de atendimentos no banco
- WHEN uma visão de calendário é aberta
- THEN a API retorna apenas os atendimentos do intervalo visível mais uma margem
- AND a renderização ocorre em menos de dois segundos

#### Scenario: Colapso em tela estreita

- GIVEN a visão semanal como preferência salva
- WHEN a agenda é aberta em viewport de 390px
- THEN a visão diária é exibida
- AND a preferência de visão semanal permanece salva

#### Scenario: Volta ao desktop

- GIVEN a agenda usada em tela estreita, exibindo a visão diária
- WHEN é aberta em viewport de 1280px
- THEN a visão semanal salva é exibida de novo

#### Scenario: Visão mensal em tela estreita

- GIVEN a agenda em viewport de 390px
- WHEN a visão mensal é selecionada
- THEN cada dia mostra apenas indicador de quantidade de atendimentos
- AND tocar um dia abre a visão diária correspondente

#### Scenario: Navegação entre dias

- GIVEN a visão diária em tela estreita
- WHEN a profissional avança ou retrocede um dia
- THEN existe controle tocável para isso, sem depender de gesto
- AND a data em exibição fica sempre visível

## ADDED Requirements

### Requirement: Reagendamento

O sistema SHALL permitir mover um atendimento `AGENDADO` para outro horário,
preservando paciente, duração e valor congelado.

O reagendamento MUST estar disponível por caminho que não dependa de arrastar,
com resultado idêntico ao do arrastar. O encadeamento definido no requisito
"Remarcação encadeada" vale para os dois caminhos.

#### Scenario: Arrastar no calendário

- GIVEN um atendimento `AGENDADO` na visão semanal em tela ampla
- WHEN a profissional o arrasta para outro horário livre
- THEN a interface pede o motivo antes de confirmar
- AND a validação de sobreposição é aplicada antes de confirmar

#### Scenario: Reagendar por toque

- GIVEN um atendimento `AGENDADO` exibido em viewport de 390px
- WHEN a profissional abre o atendimento e escolhe reagendar
- THEN um seletor de data e hora é apresentado
- AND confirmar produz o mesmo encadeamento e as mesmas validações do arrastar

#### Scenario: Mover atendimento encerrado

- GIVEN um atendimento `REALIZADO`, `CANCELADO`, `REMARCADO` ou `FALTA`
- WHEN a profissional tenta reagendá-lo, por qualquer caminho
- THEN a operação é recusada
