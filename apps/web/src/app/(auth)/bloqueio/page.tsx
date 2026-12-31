import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obterSessao } from "@/features/auth/sessao-servidor";
import { BloqueioDaPagina } from "./bloqueio-da-pagina";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Bloqueado · Raíz" };

/**
 * O que o proxy entrega no lugar de qualquer tela enquanto a sessão está
 * bloqueada, sem mudar o endereço. Nenhum dado além do e-mail da conta.
 */
export default async function BloqueioPage() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/login");
  if (!sessao.bloqueada) redirect("/");
  return <BloqueioDaPagina email={sessao.usuario.email} />;
}
