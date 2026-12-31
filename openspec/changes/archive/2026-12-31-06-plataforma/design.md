# Design: Plataforma

## Modelo de dados

Uma migration, em `Sessao`:

```
Sessao  ...campos existentes...
        criadoEm       DateTime    -- já existe
        expiraEm       DateTime    -- já existe; passa a ser criadoEm + 7 dias, fixo
        ultimoAcessoEm DateTime    -- novo; base das 8 horas
        bloqueadaEm    DateTime?   -- novo; preenchido enquanto bloqueada
```

A migration encerra as sessões abertas, cujo `expiraEm` ainda segue a regra antiga: a
profissional faz login uma vez.

## Decisões

### Três prazos em vez de um

A 01 definiu 30 minutos de inatividade para proteger a tela aberta no
consultório. Levada ao celular como está, a regra pediria senha cinco vezes por
dia, e a resposta previsível seria uma senha curta — trocando uma proteção real
por uma aparente.

Separar os prazos resolve cada situação com o que ela pede:

| Situação | Prazo | Onde é avaliado |
| --- | --- | --- |
| Tela aberta e esquecida | 30 min sem interação, app visível | cliente, que registra o bloqueio no servidor |
| Aparelho pego por outra pessoa | 8 h sem requisição autenticada | servidor |
| Credencial velha demais | 7 dias desde o login | servidor |

O servidor não distingue segundo plano de aplicativo fechado, e não precisa: nos dois
casos deixam de chegar requisições. Avaliar as 8 horas nele também cobre o iOS, que
encerra aplicativos em segundo plano e apagaria uma contagem feita no cliente.

Requisição automática não é interação. A contagem dos 30 minutos olha toque, teclado e
rolagem, não tráfego.

### O bloqueio vale no servidor

Só na tela, o bloqueio cairia com um recarregar de página. A API responde `423` a uma
sessão bloqueada, e o layout renderiza a tela de bloqueio sem buscar os dados da rota.
`423` e não `401`, porque `401` já significa sessão inexistente e leva ao login.

### Bloqueio não é logout

Bloquear mantém a sessão no servidor e a rota em que ela estava; reautenticar
devolve a tela. Logout destrói a sessão.

A distinção importa porque bloquear precisa ser barato. Se bloquear custasse
perder o lugar e começar de novo, ela não bloquearia, e o botão viraria enfeite.

A tela de bloqueio não é uma navegação: a URL fica, e o conteúdo da rota é desmontado.
Esconder com CSS deixaria o texto acessível a quem inspecionasse. O cache de consultas
também é descartado, e a tela busca os dados de novo ao voltar.

Desmontar perderia o texto ainda não salvo do editor. Antes de bloquear, ele salva o
rascunho e entrega o trecho pendente a um provider acima do bloqueio, só em memória.
Com o texto retido ali, recarregar ou fechar a aba bloqueada perde apenas o que não
chegou ao servidor.

### Service worker guarda shell, nunca dados

Cache de respostas da API é o que um service worker faz por padrão, e aqui seria
um furo: prontuário cifrado em coluna no Postgres e em claro no Cache Storage do
celular.

As páginas têm o mesmo problema: o servidor as entrega já com nome de paciente e dados
da tela, no HTML e nas respostas de navegação do Next.

A estratégia é explícita: em cache, só os estáticos com hash, os ícones e uma página
`offline` sem dados, servida quando a navegação falha. Todo o resto vai sempre pela rede. A regra precisa ser por lista de permissão, não por exclusão — uma rota
nova nasceria cacheada se a regra fosse "cacheia tudo menos X".

Consequência aceita: sem rede, o aplicativo abre e não mostra dado nenhum. É o
comportamento correto para este sistema.

### Navegação inferior, não gaveta

Abaixo de 768px a sidebar vira barra inferior fixa com os seis destinos. Gaveta
esconderia a navegação atrás de um toque a mais, e ela troca de módulo o tempo
todo — agenda, paciente, prontuário na mesma sequência.

Seis destinos cabem em 390px com ícone e rótulo curto. Se não couberem, o corte é
mover Estudos e Lembretes para um sétimo item "Mais", não reduzir os alvos abaixo
de 44px.

### Kanban vira seções empilhadas, não colunas roláveis

Colunas roláveis horizontalmente são a saída comum e são ruins: a pessoa não vê
que há mais conteúdo ao lado, e a rolagem horizontal briga com a vertical da
página.

Um agrupamento por vez com seletor mostra a contagem dos três, o que preserva a
informação que as colunas davam de relance.

### Editor de prontuário em tela cheia

Em tela estreita, abrir a evolução ocupa a tela inteira, sem shell nem navegação
inferior, com o `textarea` ocupando o espaço disponível acima do teclado.

Permitir escrever no celular é decisão em aberto — ver a pergunta no proposal.
A spec foi escrita permitindo, porque bloquear uma capacidade que ela talvez
precise é pior do que uma versão apertada dela. O rascunho no servidor, que a 02
construiu, é o que torna isso seguro: se o teclado atrapalhar e ela sair, o texto
sobrevive.

### Tabelas que viram cards

A convenção do `project.md`, corrigida na 04, diz que dado tabular usa `<table>`
com `<th scope>` e que a lista sai de componente único com os dados separados da
apresentação. Agora esse crédito é cobrado.

As duas listagens afetadas: pacientes e receita por paciente. Em ambas o
componente recebe as linhas prontas e escolhe a apresentação pela largura. A
marcação ampla continua `<table>`, porque leitor de tela depende dela para dado
tabular.

## Arquitetura

Nenhum módulo novo na API. A mudança de sessão é no `auth` existente, com duas rotas:
`POST /auth/bloquear` e `POST /auth/desbloquear`.

```
apps/web/src/
├── app/
│   ├── manifest.ts
│   └── (app)/layout.tsx          # escolhe sidebar ou navegação inferior
├── components/shell/
│   ├── navegacao-inferior.tsx
│   └── tela-bloqueio.tsx
└── lib/
    ├── sw.ts                     # service worker: shell sim, /api nunca
    └── usar-largura.ts           # ponto de corte único, 768px
```

O ponto de corte vive em um lugar só, exportado como constante e como media
query. Espalhar `768` por vinte componentes garante que algum fique para trás na
próxima mudança.

## Frontend

- A escolha entre apresentação estreita e ampla é por CSS onde possível, e por
  JavaScript só onde a estrutura muda de verdade — kanban e calendário. CSS não
  sofre com hidratação; JavaScript renderiza a largura errada no primeiro quadro.
- Onde for por JavaScript, o primeiro render não deve piscar: a decisão precisa
  estar disponível antes da pintura, não depois de um efeito.
- `viewport-fit=cover` no meta, `env(safe-area-inset-*)` no shell e na navegação
  inferior.
- Ícones maskable em 192 e 512, mais o ícone do iOS. `theme-color` do token
  `--raiz-marrom`.

## Testes

- Nenhuma rolagem horizontal em 320px, em todas as rotas.
- Alvos tocáveis de 44px em todas as rotas, medidos e não inspecionados.
- Service worker não guarda resposta de `/api` nem página autenticada, verificado abrindo o
  Cache Storage após navegar pelo sistema.
- Bloqueio por inatividade não deixa texto de evolução no DOM.
- Sessão bloqueada recebe `423` da API, e recarregar a página não desbloqueia.
- Bloquear com texto não salvo e reautenticar devolve o texto integral.
- Retomada após 8 horas em segundo plano exige reautenticação; após 2 horas, não.
- Validade absoluta de 7 dias exige login completo.
- Reagendar por toque produz o mesmo encadeamento que arrastar.
- Mudar status por menu produz o mesmo resultado que arrastar.
- Agenda em 390px exibe a visão diária e preserva a preferência semanal.
- Comparação visual contra o `design-ref` em 390px e em 1280px.
