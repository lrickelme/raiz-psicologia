# Proposal: Decifragem tolerante

## Why

Uma linha com coluna cifrada ilegível derruba a consulta inteira: `decifrar` lança, e
`GET /atendimentos` de um mês responde `500` por causa de um registro. Foi achado na
verificação da 03 e, desde a 05, vale também para os lembretes no dashboard. O erro
não deixa rastro: o filtro de erros o converte em resposta sem registrá-lo.

A causa pode ser uma restauração parcial, uma migração malfeita ou um byte corrompido.
Nesses casos a profissional precisa do resto da agenda, não de uma tela de erro.

## What Changes

Incluído:

- Campo ilegível volta com um marcador; o resto da resposta sai normal.
- Registro em log de modelo, campo e id, sem conteúdo.
- Proteção do dado original: o marcador nunca é gravado, e lembrete ou rascunho
  ilegível não é sobrescrito.
- Log de todo erro interno que vira `500`, sem mensagem nem dados da requisição.
- Recusa de subir quando a chave configurada não decifra nada do que há no banco.

Excluído:

- Recuperar ou reparar o conteúdo, e rotação de chave.
- Tela ou alerta de administração para registros ilegíveis.

## Riscos

- **Falha que deixa de gritar.** O `500` ao menos era visível. O marcador aparece no
  lugar do texto e cada leitura registra um erro no log.
- **Chave errada passa despercebida.** Com tolerância, a API subiria com tudo ilegível
  e novas gravações sairiam com a chave errada. A checagem na subida cobre isso.
