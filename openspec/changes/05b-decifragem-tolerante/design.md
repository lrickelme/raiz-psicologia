# Design: Decifragem tolerante

## Decisões

### Marcador no próprio campo

O campo volta com `CONTEUDO_ILEGIVEL`, uma constante de `packages/shared`. O tipo
continua `string`, então agenda, histórico, prontuário e PDF o exibem sem mudar de
contrato, e nenhuma tela mostra um vazio que pareça ausência de registro. No PDF isso
importa mais: a exportação mostra a lacuna em vez de omiti-la.

Um campo `ilegivel: boolean` ao lado de cada texto obrigaria toda tela a tratá-lo, e a
que esquecesse mostraria um texto vazio.

### O marcador não entra no banco

A extensão recusa com `422` a gravação de um texto igual ao marcador. É o único ponto
por onde passa toda escrita cifrada, então vale também para rotas futuras.

### O original não é sobrescrito

O dado ilegível pode voltar a ser legível com a chave certa ou um backup. Por isso:

- **Lembrete:** editar responde `409`. Fixar e excluir continuam permitidos; excluir é
  um ato explícito.
- **Rascunho:** salvar por cima responde `409`. A tela avisa e pede o descarte
  explícito antes de uma nova evolução.
- **Evolução:** retificar continua permitido, porque cria outra versão e preserva a
  anterior. O campo abre vazio, e não com o marcador.

### Leitura que falhou não é `EVOLUCAO_LIDA`

O evento significa texto decifrado e devolvido. Registrar uma leitura que não entregou
o texto tornaria a trilha falsa. A tentativa fica no log.

### Log sem conteúdo

Uma linha por consulta e campo, com a quantidade e até 20 ids, para que um banco todo
ilegível não gere milhares de linhas por tela. O valor cifrado não é registrado.

O filtro de erros passa a registrar o que vira `500`: classe, código e pilha, com o
padrão da rota. A mensagem fica de fora porque a do Prisma traz os argumentos da
consulta, e a URL porque a busca de pacientes leva nome.

### Chave errada impede a subida

Na inicialização, a API tenta decifrar até 5 valores recentes de cada campo cifrado. Se
houver ao menos 5 valores e nenhum abrir, ela não sobe. É o mesmo princípio da chave
ausente, já em vigor desde a 01. Com menos de 5, não dá para distinguir chave errada de
linha corrompida, e a API sobe.
