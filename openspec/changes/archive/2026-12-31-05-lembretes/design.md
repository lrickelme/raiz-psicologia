# Design: Lembretes

## Modelo de dados

```
Lembrete  id, texto (criptografado), fixadoEm DateTime?, criadoEm, atualizadoEm
```

Uma tabela, cinco campos. Nenhuma existente é tocada.

### `fixadoEm` anulável em vez de `fixado Boolean`

Mesmo raciocínio de `concluidoEm` na change 04: um booleano responde "está
fixado?", a data responde também "desde quando?". Um booleano exigiria outro campo
para isso e abriria espaço para os dois divergirem.

A data não ordena nada: `fixadoEm` só separa fixados de não fixados, e dentro de
cada parte a ordem é `criadoEm` decrescente, como na spec. Uma regra só para as
duas partes é mais fácil de prever do que uma ordem própria para os fixados.

### Sem `status`, sem `prazo`, sem `categoria`

Os três são campos que um gerenciador de tarefas teria e que o RF11 não pede. Cada
um parece inofensivo sozinho; juntos transformam o post-it numa ferramenta que
compete com a agenda e com o quadro de estudos, e cria a dúvida de onde anotar o
quê.

## Decisões

### Criptografar sem auditar

Esta é a primeira change que usa uma das duas proteções sem a outra, e vale
registrar por quê.

Criptografia protege dado em repouso, e o texto de um lembrete contém nome de
paciente por uso normal, não por desvio. Custo aqui é zero: o painel ordena por
data e não tem busca, então a coluna cifrada não tira nada.

Auditoria responde "quem acessou o quê, quando", e é consultada diante de
questionamento sobre acesso a prontuário. O painel é aberto dezenas de vezes por
dia; auditá-lo inunda a trilha de eventos sem valor investigativo e dificulta
encontrar o que importa.

Comparando com as outras changes: evolução tem as duas; motivo de atendimento tem
as duas; quadro de estudos não tem nenhuma, porque cifrar custaria agrupamento e
busca e a menção a paciente ali seria incidental; lembrete tem só criptografia.

### Exclusão definitiva

O projeto recusa exclusão em paciente, atendimento e evolução, porque destruir
registro clínico ou financeiro apaga histórico com valor legal. Lembrete cumprido
não tem valor histórico, e a regra de preservação aplicada aqui produziria um
painel que só cresce — o oposto da função.

Sem confirmação ao excluir, inclusive. O texto é curto e recriá-lo custa menos do
que confirmar a cada vez; um diálogo de confirmação a cada post-it apagado é
fricção que não compra segurança nenhuma.

### Criação sem modal

Campo único, Enter confirma, foco permanece. A referência é papel e caneta ao lado
do teclado: qualquer etapa a mais perde dessa comparação, e um painel que perde
dessa comparação não é usado.

Por isso dois botões do `design-ref` ficam de fora: o "+ Novo lembrete" do
cabeçalho, que repetiria o campo logo abaixo, e o "Fixar" ao lado do campo, que
poria uma escolha no meio da anotação. Fixar é ação de cada lembrete já criado.

### Cor do post-it é decoração

O `design-ref` mostra post-its de cores variadas. A variação fica, com os tokens
do tema, mas a cor é derivada do `id` no frontend: não é gravada, não é escolhida
e não significa nada. Derivar do `id`, e não da posição, evita que o lembrete mude
de cor ao ser fixado ou quando outro é criado. Como a cor não informa, a distinção
dos fixados usa outro sinal, visível e exposto a leitor de tela.

### Painel no dashboard e recolhível

O dashboard hoje tem só os atendimentos do dia. O painel de lembretes ocupa o
espaço vazio com algo que ela consulta o tempo todo.

Mas essa é a tela aberta durante atendimento, e lembrete contém nome de paciente.
O recolhimento esconde o texto — não só colapsa visualmente — e o estado é
lembrado. É a mesma preocupação que manteve os números financeiros fora da tela
inicial, com uma resposta diferente porque aqui o conteúdo é operacional e ela
precisa vê-lo.

Estado de recolhido é preferência de visualização por dispositivo, e segue o mesmo
mecanismo já usado para a visão preferida do calendário na change 01: um cookie que
o servidor lê, para a página já nascer recolhida. Num estado lido só no navegador,
os textos piscariam na tela antes de sumir. Recolhido, o painel nem busca a lista.

O painel no dashboard foi confirmado em 31/12/2026, antes da Seção 3, depois de
levantada a dúvida sobre a exposição de nomes durante o atendimento.

### Enter confirma e nada se perde

O campo aceita quebra de linha com Shift+Enter. Acima de 500 caracteres ele avisa e
não envia, em vez de cortar: um limite rígido no campo truncaria um texto colado sem
dizer nada. Se a gravação falha, o texto volta ao campo. Na edição, Escape ou texto
vazio desistem; apagar um lembrete é só pelo "Excluir".

Como a exclusão não pede confirmação, o segundo clique de um duplo é ignorado. Sem
isso ele cairia no lembrete que sobe para o lugar do excluído.

## Arquitetura

```
apps/api/src/
└── lembretes/     controller, service, repository
```

Rotas fora da lista de recursos auditados do interceptor global da 01, como as de
estudos.

## Endpoints

```
GET    /api/v1/lembretes
POST   /api/v1/lembretes
PATCH  /api/v1/lembretes/:id
DELETE /api/v1/lembretes/:id
POST   /api/v1/lembretes/:id/fixar
POST   /api/v1/lembretes/:id/desafixar
```

`fixar` e `desafixar` como rotas próprias, não `PATCH` em `fixadoEm`: a data é do
servidor. Mesmo padrão das transições de `Atendimento` e de conclusão em estudos.

Sem paginação. São dezenas de lembretes, não milhares, e paginar um post-it é
resolver um problema que não existe. Se a lista crescer a ponto de incomodar, a
resposta certa é arquivamento, discutida na change 06.

## Frontend

```
apps/web/src/
├── app/(app)/lembretes/page.tsx
└── features/lembretes/
```

Componente único do painel, usado na rota e no dashboard, recebendo apenas se está
em modo recolhível. Dois componentes para a mesma lista divergiriam na primeira
alteração.

Client Component com TanStack Query: anotar e apagar mudam a lista o tempo todo, e
Server Component obrigaria ida ao servidor para refletir cada toque.

## Testes

- Texto ilegível ao ler a coluna direto no Postgres.
- Texto vazio ou só espaços não cria nada e não gera erro.
- Texto acima de 500 caracteres recusado com `422`.
- Fixados aparecem antes, e a ordem dentro de cada parte é cronológica decrescente.
- Desafixar devolve à ordem cronológica.
- Edição não altera a posição no painel.
- Nenhuma rota de lembretes grava na trilha de auditoria.
