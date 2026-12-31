import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Os testes ponta a ponta constroem em pasta própria, para não disputar a
  // `.next` com um `next dev` em andamento (e2e/preparar-ambiente.ts).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Endereço do service worker muda a cada build, e o cache dele é refeito.
  env: { VERSAO_BUILD: Date.now().toString(36) },
  headers: async () => [
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
  ],
};

export default nextConfig;
