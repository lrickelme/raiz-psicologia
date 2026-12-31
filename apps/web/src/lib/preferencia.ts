const UM_ANO_S = 365 * 24 * 60 * 60;

/**
 * Preferência de visualização deste dispositivo. Em cookie, não em
 * localStorage: o servidor a lê e a página já renderiza do jeito certo, sem
 * piscar o padrão antes.
 */
export function salvarPreferencia(nome: string, valor: string): void {
  document.cookie = `${nome}=${valor}; path=/; max-age=${UM_ANO_S}; samesite=strict`;
}
