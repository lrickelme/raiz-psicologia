import { redirect } from "next/navigation";
import { AvisoConexao } from "@/components/conexao/aviso-conexao";
import { BarraSuperior } from "@/components/shell/barra-superior";
import { NavegacaoInferior } from "@/components/shell/navegacao-inferior";
import { Sidebar } from "@/components/shell/sidebar";
import { Bloqueio } from "@/features/auth/bloqueio";
import { obterSessao } from "@/features/auth/sessao-servidor";
import { iniciais } from "@/lib/formatar";
import { Providers } from "./providers";

// Toda rota autenticada é dinâmica (project.md): nada aqui entra em cache estático.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // O proxy já barrou quem chega sem sessão; aqui é a checagem que vale também
  // para o prefetch, que o proxy deixa passar.
  const sessao = await obterSessao();
  if (!sessao) redirect("/login");

  // O proxy já troca a tela pela de bloqueio; isto cobre o que passa por fora dele.
  if (sessao.bloqueada) return null;

  const { nome, email } = sessao.usuario;

  // As duas navegações vão no HTML e o CSS mostra a da largura: escolher por
  // JavaScript pintaria a errada no primeiro quadro.
  return (
    <Bloqueio email={email}>
      <div className="flex min-h-dvh flex-col bg-raiz-areia ampla:flex-row">
        <BarraSuperior />
        <Sidebar perfil={{ nome, registro: "CRP —", iniciais: iniciais(nome) }} />
        <main className="flex min-w-0 flex-1 flex-col bg-raiz-areia ampla:pt-[env(safe-area-inset-top)] ampla:pr-[env(safe-area-inset-right)]">
          <AvisoConexao />
          <Providers>{children}</Providers>
        </main>
        <NavegacaoInferior />
      </div>
    </Bloqueio>
  );
}
