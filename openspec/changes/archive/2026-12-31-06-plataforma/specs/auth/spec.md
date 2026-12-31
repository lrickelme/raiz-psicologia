# Delta for Auth

## REMOVED Requirements

### Requirement: Expiração de sessão por inatividade

**Reason**: um prazo único de 30 minutos no servidor obrigaria a digitar a senha a
cada reabertura do aplicativo instalado.

**Migration**: substituído por "Expiração de sessão" e "Tela de bloqueio". Os 30
minutos passam a valer para a tela visível e levam ao bloqueio, não ao fim da sessão.

## ADDED Requirements

### Requirement: Expiração de sessão

O sistema SHALL distinguir três prazos, porque protegem situações diferentes:

- **Inatividade em primeiro plano**: 30 minutos sem interação com a aplicação
  visível levam à tela de bloqueio. A interface conta o prazo, porque só ela sabe
  se há interação, e registra o bloqueio no servidor. Protege a tela esquecida aberta no
  consultório, com paciente na sala.
- **Retomada após segundo plano**: reabrir o aplicativo depois de mais de 8 horas
  em segundo plano exige reautenticação. O servidor aplica o prazo, como mais de 8
  horas sem requisição autenticada. Limita a janela em que um aparelho
  perdido ou emprestado abre o sistema, sem punir quem o usa várias vezes ao dia.
- **Validade absoluta**: 7 dias após o login, independentemente de uso, exigem
  login completo.

O último acesso MUST ser atualizado a cada requisição autenticada. Isso não estende a
validade absoluta, contada do login. O cookie de sessão MUST durar até o fim da
validade absoluta, para sobreviver ao fechamento do aplicativo.

Tratar os três casos com o mesmo prazo de 30 minutos tornaria o aplicativo
instalado inutilizável — reabri-lo cinco vezes por dia exigiria digitar a senha
cinco vezes, e o resultado previsível é uma senha curta, pior do que o problema
que a regra protegia.

#### Scenario: Tela esquecida aberta

- GIVEN a aplicação aberta e visível, sem interação há 30 minutos
- WHEN a profissional volta ao dispositivo
- THEN a tela de bloqueio é exibida, exigindo reautenticação
- AND a sessão está bloqueada também no servidor

#### Scenario: Reabertura no mesmo dia

- GIVEN o aplicativo instalado, usado há duas horas e desde então em segundo plano
- WHEN a profissional o abre de novo
- THEN a aplicação abre autenticada
- AND a contagem de inatividade em primeiro plano recomeça

#### Scenario: Reabertura no dia seguinte

- GIVEN o aplicativo em segundo plano desde a noite anterior, mais de 8 horas
- WHEN a profissional o abre pela manhã
- THEN a tela de bloqueio é exibida
- AND a sessão do servidor continua existindo, bastando reautenticar
- AND isso vale mesmo que o sistema do aparelho tenha encerrado o aplicativo

#### Scenario: Limite absoluto

- GIVEN uma sessão iniciada há mais de 7 dias
- WHEN a profissional abre o aplicativo
- THEN é exigido login completo, independentemente de uso recente
- AND a sessão anterior é destruída no servidor

#### Scenario: Aviso antes do bloqueio por inatividade

- GIVEN a aplicação visível, a dois minutos do bloqueio por inatividade
- WHEN a interface detecta a proximidade
- THEN exibe aviso com opção de continuar
- AND a escolha de continuar reinicia a contagem sem recarregar a página

### Requirement: Tela de bloqueio

O sistema SHALL distinguir bloqueio de logout. Bloqueio esconde o conteúdo e
pede reautenticação, preservando a sessão no servidor e a tela em que ela
estava. Logout destrói a sessão e volta ao login.

A tela de bloqueio MUST NOT exibir nenhum dado de paciente, atendimento,
evolução, lembrete ou receita, nem no fundo nem em prévia.

O bloqueio MUST valer no servidor: enquanto a sessão estiver bloqueada, a API SHALL
responder `423` a toda rota autenticada, exceto consultar o estado da sessão,
reautenticar e sair. Um bloqueio só na tela seria desfeito recarregando a página.

A reautenticação SHALL pedir a senha, com o mesmo limite de tentativas e os mesmos
eventos de auditoria do login.

#### Scenario: Conteúdo escondido

- GIVEN a tela de prontuário aberta
- WHEN a aplicação é bloqueada, por inatividade ou manualmente
- THEN nenhum texto de evolução permanece legível na tela
- AND nenhum dado é recuperável rolando ou redimensionando

#### Scenario: Retorno ao lugar

- GIVEN a aplicação bloqueada na tela de prontuário de um paciente
- WHEN a profissional reautentica
- THEN ela retorna àquela mesma tela

#### Scenario: Logout a partir do bloqueio

- GIVEN a tela de bloqueio exibida
- WHEN a profissional escolhe sair em vez de reautenticar
- THEN a sessão é destruída no servidor
- AND o cookie é expirado no navegador

#### Scenario: Recarregar não desbloqueia

- GIVEN a aplicação bloqueada
- WHEN a página é recarregada, ou o aplicativo é fechado e reaberto
- THEN a tela de bloqueio continua exibida
- AND nenhum dado clínico vem no HTML da página

#### Scenario: API recusa sessão bloqueada

- GIVEN uma sessão bloqueada
- WHEN uma requisição com o cookie dela pede dados de paciente
- THEN a API responde `423` sem os dados

#### Scenario: Senha incorreta no bloqueio

- GIVEN a tela de bloqueio exibida
- WHEN a senha errada é enviada
- THEN a sessão continua bloqueada
- AND `LOGIN_FALHA` é registrado na trilha e conta para o limite de tentativas

#### Scenario: Bloquear sem conexão

- GIVEN a aplicação aberta e sem rede
- WHEN a profissional a bloqueia
- THEN o conteúdo é escondido na hora
- AND o bloqueio é registrado no servidor assim que a conexão volta, antes de
  qualquer outra requisição
