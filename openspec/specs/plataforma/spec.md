# plataforma Specification

## Purpose
Como o aplicativo se comporta em qualquer aparelho: layout no celular e no desktop,
instalação na tela de início, abertura sem rede sem guardar dado de paciente,
interação por toque e bloqueio manual.

## Requirements

### Requirement: Layout responsivo

O sistema MUST funcionar a partir de 320px de largura. Nenhuma tela SHALL exigir
rolagem horizontal em nenhuma largura a partir desse mínimo.

O ponto de corte entre apresentação estreita e ampla é 768px.

#### Scenario: Shell em tela estreita

- GIVEN a aplicação aberta em viewport de 390px
- WHEN qualquer rota autenticada é renderizada
- THEN a sidebar dá lugar a navegação inferior fixa
- AND o conteúdo ocupa a largura disponível sem corte lateral

#### Scenario: Shell em tela ampla

- GIVEN a aplicação aberta em viewport de 1280px
- WHEN qualquer rota autenticada é renderizada
- THEN a sidebar persistente do guia Raíz é exibida
- AND o conteúdo ocupa a largura restante ao lado dela, sem rolagem horizontal da página

#### Scenario: Largura mínima

- GIVEN qualquer tela autenticada em viewport de 320px
- WHEN ela é renderizada
- THEN não há rolagem horizontal
- AND nenhum controle fica parcialmente fora da tela

#### Scenario: Listagens em tela estreita

- GIVEN uma listagem apresentada como tabela na visão ampla
- WHEN a mesma listagem é aberta abaixo de 768px
- THEN cada registro aparece como card empilhado
- AND nenhum dado que identifica o registro é omitido na conversão

### Requirement: Instalação na tela de início

O sistema SHALL ser instalável como aplicativo na tela de início do iOS e do
Android, por meio de web app manifest. Instalado, MUST abrir em modo standalone,
sem barra de endereço.

#### Scenario: Instalação no iPhone

- GIVEN a aplicação aberta no Safari do iOS
- WHEN a profissional usa "Adicionar à Tela de Início"
- THEN o ícone instalado é o ícone do Raíz, não uma captura da página
- AND o nome exibido é "Raíz"
- AND abrir o ícone inicia em modo standalone

#### Scenario: Áreas seguras

- GIVEN a aplicação em modo standalone em aparelho com notch e indicador inferior
- WHEN qualquer tela é renderizada
- THEN nenhum conteúdo ou controle fica sob o notch ou sob o indicador
- AND a cor de fundo das áreas seguras acompanha o tema Raíz

#### Scenario: Navegação inferior e área segura

- GIVEN a navegação inferior em modo standalone
- WHEN a tela é renderizada
- THEN os alvos da navegação ficam acima do indicador inferior do sistema
- AND não são atingidos por toques destinados ao indicador

### Requirement: Shell disponível sem rede

O sistema SHALL manter em cache o shell da aplicação e seus estáticos, de modo
que abrir o aplicativo sem conexão exiba a interface com aviso, e não tela em
branco nem erro do navegador.

O service worker MUST NOT guardar em cache respostas da API nem o HTML e os dados de
navegação das páginas autenticadas, que saem do servidor já com dados. O que abre sem
rede é uma página estática própria. Nenhum dado de
paciente, atendimento, evolução, lembrete ou receita pode ficar em
armazenamento do dispositivo — a criptografia de coluna que o projeto mantém
desde a 01 perderia o sentido se os mesmos dados ficassem em claro no navegador.

#### Scenario: Abrir sem conexão

- GIVEN a aplicação instalada e o aparelho sem conexão
- WHEN a profissional abre o aplicativo
- THEN o shell é exibido com aviso claro de ausência de conexão
- AND nenhuma tela em branco ou erro genérico do navegador é mostrado

#### Scenario: Conexão perdida durante o uso

- GIVEN a aplicação aberta e uma requisição que falha por falta de rede
- WHEN o erro ocorre
- THEN a interface distingue ausência de conexão de erro do servidor
- AND oferece repetir a operação quando a conexão voltar

#### Scenario: Nenhum dado em cache

- GIVEN a aplicação usada com conexão e depois aberta sem conexão
- WHEN qualquer tela de dados é acessada
- THEN nenhum conteúdo de paciente, atendimento, evolução, lembrete ou receita é
      exibido a partir de cache local
- AND o armazenamento do navegador não contém esses dados

### Requirement: Interação por toque

O sistema MUST NOT depender de `hover` para revelar ação ou informação essencial.
Todo alvo tocável SHALL ter no mínimo 44 por 44 pixels de área efetiva.

Toda operação disponível por arrastar MUST ter caminho equivalente que não
dependa de arrastar, com resultado idêntico.

#### Scenario: Ação sem hover

- GIVEN um card de paciente, de atendimento ou de tópico de estudo
- WHEN a interface é usada por toque
- THEN todas as ações do item são alcançáveis sem passar o cursor
- AND estão visíveis ou atrás de um controle explícito

#### Scenario: Alvos tocáveis

- GIVEN qualquer tela em viewport de 390px
- WHEN seus controles são medidos
- THEN nenhum alvo acionável tem área efetiva menor que 44 por 44 pixels

#### Scenario: Equivalência ao arrastar

- GIVEN uma operação que no desktop é feita arrastando
- WHEN a profissional usa o caminho alternativo por toque
- THEN o resultado persistido é idêntico ao do arrastar
- AND isso vale para reagendar atendimento e para mudar o status de um tópico

#### Scenario: Campos de formulário

- GIVEN um formulário aberto no celular
- WHEN um campo recebe foco
- THEN o teclado apresentado corresponde ao tipo do campo
- AND o campo focado não fica encoberto pelo teclado

### Requirement: Dashboard em tela estreita

O sistema SHALL empilhar os painéis do dashboard em tela estreita, com os
atendimentos do dia antes dos lembretes.

#### Scenario: Ordem dos painéis

- GIVEN o dashboard aberto em viewport de 390px
- WHEN é renderizado
- THEN o painel de atendimentos do dia aparece primeiro
- AND o painel de lembretes aparece em seguida, mantendo o recolhimento

### Requirement: Bloqueio manual imediato

O sistema SHALL oferecer, de qualquer tela, uma ação que bloqueia o aplicativo na
hora, exigindo reautenticação para voltar.

O aplicativo instalado dá acesso a prontuário num aparelho que circula fora do
consultório. Entregar o celular a alguém, ou largá-lo na mesa, precisa de uma
resposta mais rápida do que esperar a inatividade.

#### Scenario: Bloquear agora

- GIVEN a aplicação aberta em qualquer tela
- WHEN a profissional aciona o bloqueio
- THEN a tela de bloqueio é exibida imediatamente
- AND nenhum dado da tela anterior permanece legível
- AND voltar exige reautenticação

#### Scenario: Bloqueio não é logout

- GIVEN a aplicação bloqueada manualmente
- WHEN a profissional reautentica
- THEN ela retorna à tela em que estava
- AND a sessão do servidor não foi destruída, apenas desbloqueada

### Requirement: Verificação em duas larguras

Toda tela entregue por esta change MUST ser conferida em 390px e em 1280px. O
script de comparação visual contra o `design-ref` SHALL rodar nas duas larguras.

#### Scenario: Comparação visual

- GIVEN o script de comparação visual
- WHEN executado ao fim de cada seção de telas
- THEN produz resultado para 390px e para 1280px
- AND as capturas de cada largura ficam disponíveis com as do `design-ref`, para revisão humana de espaçamento, cor e tipografia
