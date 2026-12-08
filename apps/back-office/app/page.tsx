import { redirect } from "next/navigation";

/** El Back-Office no tiene portada: el sitio público vive en el Front-Office. */
export default function Home() {
  redirect("/aula");
}
