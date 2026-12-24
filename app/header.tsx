import Link from "next/link";
import { Icon } from "./icons";

export default function Header({ active }: { active: "order" | "history" | "items" }) {
  return <header><div className="bar">
    <Link className="brand" href="/"><span className="mark"/>Punto Sencillo</Link>
    <nav aria-label="Navegación principal">
      <Link href="/" className={active === "order" ? "active" : ""}><Icon name="bag"/>Nueva orden</Link>
      <Link href="/items" className={active === "items" ? "active" : ""}><Icon name="box"/>Productos</Link>
      <Link href="/history" className={active === "history" ? "active" : ""}><Icon name="history"/>Historial</Link>
    </nav>
  </div></header>;
}
