# Proposal: Lembretes

## Why

Última capacidade do SDD. O RF11 pede um painel rápido, estilo post-it, para
anotações do dia a dia — o que ela escreveria num papel colado no monitor.

É a menor change do projeto, e a spec deve refletir isso. A tentação aqui é
transformar um post-it em gerenciador de tarefas, com prazo, status, categoria e
notificação. Cada um desses campos é defensável isoladamente e nenhum foi pedido.

## What Changes

Incluído:

- Criação em um campo, sem formulário nem modal.
- Painel com os lembretes, os fixados primeiro.
- Fixar e desafixar.
- Edição e exclusão.
- Texto criptografado em repouso.
- Painel presente na rota própria e no dashboard.

Excluído:

- Estado de concluído. O RF11 pede criação e remoção; um lembrete resolvido é
  apagado. Acrescentar "concluído" duplicaria o quadro de estudos com outro nome.
- Prazo, data de vencimento e notificação. Lembrete com prazo é compromisso, e
  compromisso vai na agenda.
- Categorias, labels ou cores escolhidas por ela. A prioridade com labels é do
  quadro de estudos; um post-it com taxonomia deixa de ser post-it. A variação de
  cor do `design-ref` fica só como decoração, sem significado e sem ser gravada.
- Vínculo formal com paciente ou atendimento — ver Riscos.
- Adaptação para celular. A change 06 adapta.

## Abordagem

Capacidade nova sem acoplamento: delta spec inteiramente `ADDED`, sem `MODIFIED`
sobre as seis specs promovidas. O módulo lê e escreve só a sua tabela.

Criação em campo único com Enter, sem abrir nada. A diferença entre anotar em um
campo e abrir um modal decide se o painel é usado ou abandonado — a comparação é
com um papel e uma caneta ao lado do teclado, e qualquer fricção a mais perde
dessa.

## Riscos

- **Nome de paciente no texto.** É o uso natural: "confirmar horário com a Bia",
  "levar o material do João". Diferente do quadro de estudos, onde a menção seria
  incidental, aqui ela é esperada. Por isso o texto é cifrado em repouso.
- **Painel visível no consultório.** Lembretes no dashboard ficam na tela que fica
  aberta com paciente na sala. O post-it de papel tem a mesma exposição e ela já
  convive com isso, mas o digital acumula e persiste. O painel é recolhível, com o
  estado lembrado, e o conteúdo dos lembretes não aparece recolhido.
- **Painel que vira lista infinita.** Sem estado de concluído, o painel só encolhe
  quando ela apaga. Fixar resolve o caso de o importante ser empurrado para baixo;
  se em uso real a lista crescer demais, a resposta é um arquivamento na change 06,
  não um campo de status agora.
