import type { MetadataRoute } from "next";
import { COR_FUNDO, COR_TEMA } from "@/lib/tema";

const icone = (tamanho: number, purpose: "any" | "maskable") => ({
  src: `/icones/raiz-${tamanho}.png`,
  sizes: `${tamanho}x${tamanho}`,
  type: "image/png",
  purpose,
});

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Raíz",
    short_name: "Raíz",
    description: "Gestão de consultório de psicologia",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: COR_FUNDO,
    theme_color: COR_TEMA,
    icons: [icone(192, "any"), icone(192, "maskable"), icone(512, "any"), icone(512, "maskable")],
  };
}
