# criptografia Specification

## Purpose
Comportamento das colunas cifradas quando algo dá errado: conteúdo que não pode ser
decifrado, preservação do dado original, rastro em log e chave incompatível com o
banco. O que é cifrado e o que é auditado fica na spec de cada módulo.

## Requirements

### Requirement: Conteúdo ilegível não derruba a consulta

O sistema MUST devolver um marcador de conteúdo ilegível no lugar de cada campo cifrado
que não puder ser decifrado, mantendo os demais campos e registros da resposta.

O marcador MUST aparecer também na exportação do prontuário, para que a lacuna seja
visível. A leitura que falhou MUST NOT gerar `EVOLUCAO_LIDA`, porque nenhum texto foi
entregue.

#### Scenario: Agenda com um motivo ilegível

- GIVEN um mês com atendimentos e um deles com motivo ilegível na coluna
- WHEN a agenda do mês é consultada
- THEN todos os atendimentos são devolvidos
- AND o histórico do paciente mostra o marcador só no motivo afetado

#### Scenario: Lembretes com um texto ilegível

- GIVEN lembretes e um deles ilegível
- WHEN o painel é aberto
- THEN os demais aparecem normalmente e o afetado mostra o marcador

#### Scenario: Prontuário e exportação

- GIVEN um paciente com uma evolução ilegível entre outras
- WHEN o prontuário é exportado
- THEN o PDF é gerado com todas as evoluções e o marcador na afetada
- AND a trilha registra `EVOLUCAO_LIDA` só para as que foram decifradas

### Requirement: Conteúdo ilegível é preservado

O sistema MUST NOT gravar o marcador como conteúdo nem sobrescrever um lembrete ou
rascunho ilegível. O dado original pode ser recuperável com a chave correta ou um
backup. Exclusão e descarte continuam possíveis, por serem atos explícitos.

#### Scenario: Gravar o marcador

- GIVEN o texto do marcador
- WHEN ele é enviado como conteúdo de qualquer campo cifrado
- THEN a API responde `422` e nada é gravado

#### Scenario: Editar lembrete ilegível

- GIVEN um lembrete ilegível
- WHEN a edição é enviada
- THEN a API responde `409` e a coluna permanece como estava
- AND a interface não oferece a edição, mas permite excluir

#### Scenario: Rascunho ilegível

- GIVEN um rascunho de evolução ilegível
- WHEN o prontuário é aberto
- THEN a interface avisa que ele não pode ser lido e oferece o descarte
- AND só depois do descarte permite escrever nova evolução naquele destino
- AND a API responde `409` a um salvamento por cima dele

#### Scenario: Retificar evolução ilegível

- GIVEN uma evolução vigente ilegível
- WHEN a profissional a retifica
- THEN o campo do texto corrigido abre vazio
- AND a versão ilegível permanece intacta no histórico

### Requirement: Falha com rastro no log

O sistema MUST registrar em log cada consulta com campo ilegível, com modelo, campo e
ids afetados, e todo erro interno respondido como `500`. O log MUST NOT conter texto
clínico, valor cifrado, mensagem de erro nem parâmetros da requisição.

#### Scenario: Campo ilegível

- GIVEN um lembrete ilegível
- WHEN a lista é consultada
- THEN o log traz `Lembrete.texto` e o id do lembrete, sem o valor da coluna

#### Scenario: Erro interno

- GIVEN uma requisição que falha por erro não previsto
- WHEN a API responde `500`
- THEN o log traz o método, o padrão da rota, a classe do erro e a pilha
- AND a mensagem do erro não aparece no log nem na resposta

### Requirement: Chave incompatível impede a subida

O sistema MUST recusar a inicialização quando houver ao menos 5 valores cifrados na
amostra lida do banco e nenhum puder ser decifrado com a chave configurada.

#### Scenario: Chave trocada

- GIVEN um banco com dados cifrados por outra chave
- WHEN a API inicia
- THEN ela não sobe e a mensagem aponta `RAIZ_CHAVE_CRIPTOGRAFIA`

#### Scenario: Linha corrompida com a chave certa

- GIVEN a chave correta e uma linha ilegível entre outras legíveis
- WHEN a API inicia
- THEN ela sobe normalmente
