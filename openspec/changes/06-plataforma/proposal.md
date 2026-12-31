# Proposal: Plataforma

## Why

O Raíz está inteiro e só funciona em desktop. A profissional vai usá-lo como
aplicativo instalado na tela de início do iPhone, e hoje nenhuma tela foi
construída para isso.

Esta é a dívida que a 01 contraiu conscientemente. O ROADMAP registra o custo e
as três restrições que as changes 01 a 05 respeitaram para limitá-lo: sem largura
fixa em pixel no shell, nada essencial atrás de `hover`, listagem saindo de
componente único. Elas valem agora como crédito.

A change também corrige um requisito que, se chegasse ao celular como está, tornaria
o aplicativo inutilizável: a sessão que expira em 30 minutos de inatividade.
Reabrir o app cinco vezes por dia exigiria digitar a senha cinco vezes, e o
resultado previsível é uma senha curta — pior do que o problema que a regra
protegia.

## What Changes

Incluído:

- Shell responsivo: navegação inferior abaixo de 768px, sidebar acima.
- Instalação como aplicativo: manifest, ícones, modo standalone, áreas seguras.
- Shell em cache para abrir sem rede, com aviso claro. Nenhum dado em cache.
- Modelo de sessão revisto: inatividade em primeiro plano, validade absoluta,
  reautenticação após longo tempo em segundo plano, e bloqueio manual imediato.
- Adaptação das telas das changes 01 a 05 para largura estreita.
- Alvos tocáveis de 44px e nenhuma ação essencial dependente de `hover`.

Excluído:

- **Dado clínico em cache no dispositivo.** O service worker guarda o shell e os
  estáticos, nunca respostas da API nem páginas autenticadas. Prontuário em armazenamento do navegador
  contraria a criptografia de coluna que o projeto mantém desde a 01, e nenhum
  ganho de conveniência paga isso.
- Notificação push. Exige decidir o que notificar e com que texto — lembrete de
  atendimento com nome de paciente na tela de bloqueio é problema próprio. Vira
  change se ela pedir.
- Autenticação por biometria. A tela de bloqueio desta change aceita a senha; Face
  ID é melhoria sobre ela, não pré-requisito.
- Escrita offline com sincronização. Sincronizar registro clínico é caro e
  arriscado, e só se justifica se ela de fato atender sem rede.

## Abordagem

Mobile-first a partir de agora, mas sem reescrever o que existe: cada tela ganha
o comportamento estreito e mantém o largo. O `design-ref` continua sendo a
referência da visão ampla, e a comparação visual passa a rodar em duas larguras.

A ordem é shell, sessão, telas. O shell primeiro porque toda tela vive dentro
dele e adaptar conteúdo antes do contêiner é medir duas vezes. A sessão em
seguida porque é mudança de comportamento no servidor, e as telas não deveriam
ser testadas num modelo de autenticação que vai mudar.

As telas vão por ordem de uso em trânsito: agenda, pacientes e prontuário antes
de financeiro e estudos. Se a change precisar ser cortada no meio, o que ficar de
fora é o que ela menos abre no celular.

## Riscos

- **Kanban de três colunas.** A change 04 construiu o quadro de estudos em
  colunas, com arrastar entre elas. Três colunas não cabem em 390px e arrastar em
  toque é ruim. O caminho por menu já foi exigido naquela change exatamente para
  este momento, então o que falta é a apresentação.
- **Prontuário em tela estreita.** É a única tela do sistema onde ela digita por
  vários minutos. Escrever evolução em 390px é experiência bem diferente de ler, e
  a decisão de permitir ou não está em aberto — ver a pergunta no fim.
- **Celular perdido.** O aplicativo instalado dá acesso a prontuário, e a validade
  absoluta de 7 dias significa que um aparelho desbloqueado nas mãos erradas abre
  o sistema. A proteção primária é a tela de bloqueio do próprio aparelho, que não
  é nossa; o que esta change acrescenta é reautenticação depois de longo tempo em
  segundo plano e um bloqueio manual imediato, os dois aplicados no servidor.
- **Navegador fechado no computador.** O cookie passa a durar 7 dias, então fechar o
  navegador deixa de encerrar a sessão. Reabri-lo em menos de 8 horas, sem ter
  bloqueado, entra direto. Num computador compartilhado, o caminho é bloquear ou sair.
- **Verificação em duas larguras.** Dobrar as larguras dobra o custo de conferir
  cada cenário. O script de comparação visual roda hoje só em 1440px e
  precisa ser adaptado; os cenários de spec também são conferidos nas duas larguras.

## Pergunta em aberto

Ela escreve evolução pelo celular, ou só consulta?

A spec foi escrita permitindo escrever, com editor em tela cheia, porque bloquear
uma capacidade que ela talvez precise é pior do que oferecer uma versão apertada.
Mas se ela responder que só consulta, a tela de prontuário no celular fica bem
mais simples, e vale ajustar antes de construir.
