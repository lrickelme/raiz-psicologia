import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  Hanken_Grotesk,
  IBM_Plex_Mono,
} from "next/font/google";
import { RegistrarSw } from "@/components/conexao/registrar-sw";
import { COR_TEMA } from "@/lib/tema";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
});

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Raíz · Sistema de Gestão",
  description: "Gestão de consultório de psicologia",
  // No iOS a página ocupa também a faixa da barra de status; quem a colore é o
  // `body::before` do globals.css.
  appleWebApp: { capable: true, title: "Raíz", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: COR_TEMA };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${bricolage.variable} ${hanken.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {children}
        <RegistrarSw />
      </body>
    </html>
  );
}
