import Link from "next/link";
import { Icon } from "./icons";

export default function Header({ active, workflow }: {
  active: "order" | "history" | "items";
  workflow?: { selected: "products" | "summary"; disabled: boolean; select: (tab: "products" | "summary") => void };
}) {
  return <header className="main-header">
    <div className="bar minimal-bar workflow-navigation-bar">
      <div className="workflow-left">
        <Link href="/history" className={"header-nav-link workflow-history" + (active === "history" ? " active" : "")} aria-label="Historial" aria-current={active === "history" ? "page" : undefined}><Icon name="history"/><span>Historial</span></Link>
      </div>
      <div className="brand header-brand" aria-label="Punto Sencillo"><span className="mark" aria-hidden="true"/><span className="header-wordmark">Punto Sencillo</span></div>
      <div className="workflow-tabs" role="group" aria-label="Flujo de orden">
        {workflow ? <>
        <button type="button" className="workflow-tab" aria-current={workflow.selected === "products" ? "page" : undefined}
          disabled={workflow.disabled} onClick={() => workflow.select("products")}>Productos</button>
        <button type="button" className="workflow-tab" aria-current={workflow.selected === "summary" ? "page" : undefined}
          disabled={workflow.disabled} onClick={() => workflow.select("summary")}>Resumen</button>
        </> : <>
          <Link href="/orders" className="workflow-tab">Productos</Link>
          <Link href="/orders/review" className="workflow-tab">Resumen</Link>
        </>}
      </div>
    </div>
  </header>;
}
