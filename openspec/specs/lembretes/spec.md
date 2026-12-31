# lembretes Specification

## Purpose
Painel de anotações rápidas do dia a dia, estilo post-it, na rota própria e no
dashboard: anotar em um campo, fixar, editar e excluir, com o texto cifrado em
repouso e sem trilha de auditoria.

## Requirements

### Requirement: Criação em um campo

O sistema SHALL permitir criar lembrete digitando o texto em um campo único e
confirmando, sem abrir formulário, modal ou etapa adicional.

O texto MUST ter no mínimo um caractere e no máximo 500. O limite existe para
manter o painel legível: lembrete que não cabe em um post-it é outra coisa, e
provavelmente pertence à agenda ou ao quadro de estudos.

Enter MUST confirmar e Shift+Enter MUST quebrar a linha.

#### Scenario: Anotar

- GIVEN o painel de lembretes aberto
- WHEN a profissional digita o texto e confirma
- THEN o lembrete é criado e aparece no painel sem recarregar a página
- AND o campo fica vazio e com o foco, pronto para a próxima anotação

#### Scenario: Texto vazio

- GIVEN o campo de novo lembrete
- WHEN a profissional confirma com o campo em branco ou só com espaços
- THEN nada é criado
- AND nenhum erro é exibido, porque não houve tentativa real de anotar

#### Scenario: Texto longo demais

- GIVEN o campo de novo lembrete
- WHEN o texto passa de 500 caracteres
- THEN a API responde `422`
- AND a interface indica o limite antes do envio
- AND, na interface, o texto não é cortado nem enviado enquanto exceder o limite

#### Scenario: Falha ao gravar

- GIVEN um lembrete confirmado
- WHEN a gravação falha
- THEN a interface informa a falha
- AND o texto volta ao campo, sem apagar o que já tiver sido digitado depois

### Requirement: Fixar lembrete

O sistema SHALL permitir fixar e desafixar lembretes. Os fixados MUST aparecer
antes dos demais no painel.

Sem fixar, o lembrete que importa é empurrado para baixo pelos recentes, que é
exatamente o oposto do que um post-it faz.

#### Scenario: Fixar

- GIVEN um lembrete antigo no fim do painel
- WHEN a profissional o fixa
- THEN ele passa para o topo, visualmente distinto dos não fixados
- AND permanece lá quando novos lembretes são criados

#### Scenario: Ordem

- GIVEN lembretes fixados e não fixados
- WHEN o painel é exibido
- THEN os fixados aparecem primeiro, e dentro de cada parte a ordem é cronológica
      decrescente de criação

#### Scenario: Desafixar

- GIVEN um lembrete fixado
- WHEN a profissional o desafixa
- THEN ele volta à ordem cronológica entre os não fixados

### Requirement: Edição e exclusão

O sistema SHALL permitir editar o texto de um lembrete e excluí-lo
definitivamente.

Exclusão aqui é definitiva, ao contrário de paciente, atendimento e evolução.
Lembrete não é registro clínico nem financeiro: cumprido o seu propósito, ele não
tem valor histórico, e obrigá-la a conviver com o acúmulo transformaria o painel
em lixeira.

#### Scenario: Editar

- GIVEN um lembrete existente
- WHEN a profissional altera o texto
- THEN a alteração é persistida
- AND a posição do lembrete no painel não muda

#### Scenario: Desistir da edição

- GIVEN um lembrete em edição
- WHEN a profissional pressiona Escape ou confirma com o texto vazio
- THEN a edição é encerrada
- AND o texto original permanece

#### Scenario: Excluir

- GIVEN um lembrete existente
- WHEN a profissional o exclui
- THEN ele é removido definitivamente
- AND a remoção não pede confirmação, porque o texto é curto e recriá-lo custa
      menos que confirmar toda vez

#### Scenario: Duplo clique ao excluir

- GIVEN dois ou mais lembretes no painel
- WHEN a profissional dá um duplo clique em "Excluir"
- THEN só aquele lembrete é removido, e não o que sobe para o lugar dele

### Requirement: Texto criptografado em repouso

O sistema MUST armazenar o texto do lembrete criptografado em repouso, usando o
mesmo mecanismo de coluna já empregado em evolução e em motivo de atendimento.

O uso esperado inclui nome de paciente — "confirmar horário com a Bia" — e isso
não é desvio, é o que um lembrete de consultório contém. Diferente do quadro de
estudos, onde cifrar inviabilizaria agrupamento e busca, aqui o painel é ordenado
por data e não tem busca, de modo que a criptografia não custa funcionalidade
nenhuma.

#### Scenario: Texto não legível no banco

- GIVEN um lembrete gravado
- WHEN a coluna de texto é lida diretamente no Postgres
- THEN o conteúdo não aparece em claro

### Requirement: Leitura não auditada

O acesso ao painel de lembretes MUST NOT gerar registro na trilha de auditoria.

A trilha existe para rastrear acesso a registro clínico, e é consultada quando se
pergunta quem viu o prontuário de quem. Lembrete é ferramenta de trabalho aberta
dezenas de vezes por dia; auditá-la encheria a trilha de ruído e enfraqueceria
justamente o seu valor como evidência.

A criptografia e a auditoria resolvem problemas diferentes, e esta change usa uma
sem a outra deliberadamente.

#### Scenario: Sem registro na trilha

- GIVEN o painel de lembretes sendo consultado
- WHEN a listagem é carregada
- THEN nenhum registro é gravado na trilha de auditoria

### Requirement: Painel acessível de onde ela trabalha

O sistema SHALL exibir o painel de lembretes na rota própria e também no
dashboard.

Lembrete que exige navegar até ele deixa de ser lembrete. O painel no dashboard
é o que cumpre o "rápido" do requisito.

#### Scenario: Painel no dashboard

- GIVEN lembretes registrados
- WHEN o dashboard é aberto
- THEN o painel aparece ao lado dos atendimentos do dia
- AND permite anotar e excluir sem sair da tela

#### Scenario: Painel recolhido

- GIVEN o painel de lembretes no dashboard
- WHEN a profissional o recolhe
- THEN o texto dos lembretes deixa de ser exibido
- AND o estado recolhido é lembrado no próximo acesso
- AND o texto não é sequer carregado enquanto o painel estiver recolhido

#### Scenario: Painel vazio

- GIVEN nenhum lembrete registrado
- WHEN o painel é exibido
- THEN um estado vazio é apresentado com o campo de anotação disponível
- AND nenhuma área em branco é renderizada no lugar da lista
