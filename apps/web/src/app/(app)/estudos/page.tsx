import type { Metadata } from "next";
import { cookies } from "next/headers";
import { COOKIE_GRUPO, ehGrupo } from "@/features/estudos/preferencia";
import { Quadro } from "@/features/estudos/quadro";

export const metadata: Metadata = { title: "Estudos · Raíz" };

export default async function EstudosPage() {
  const salvo = (await cookies()).get(COOKIE_GRUPO)?.value;
  return <Quadro grupoInicial={ehGrupo(salvo) ? salvo : "A_ESTUDAR"} />;
}
