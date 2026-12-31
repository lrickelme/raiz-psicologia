"use client";

import { bloquear } from "@/lib/bloqueio";

const NO_SHELL =
  "ml-auto text-raiz-texto-inativo hover:bg-raiz-linho-claro/12 hover:text-raiz-areia focus-visible:outline-raiz-areia ampla:size-[34px]";

export function BotaoBloquear({ className = NO_SHELL }: { className?: string }) {
  return (
    <button
      type="button"
      aria-label="Bloquear agora"
      title="Bloquear agora"
      onClick={() => void bloquear()}
      className={`flex size-11 shrink-0 items-center justify-center rounded-raiz-campo focus-visible:outline-2 focus-visible:outline-offset-2 ${className}`}
    >
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
    </button>
  );
}
