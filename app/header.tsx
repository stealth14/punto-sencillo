import Link from "next/link";
import { Icon } from "./icons";

type OrderAction = { active: boolean; disabled: boolean; onClick: () => void };

export default function Header({ active, orderAction, backAction }: {
  active: "order" | "history" | "items";
  orderAction?: OrderAction;
  backAction?: { disabled: boolean; onClick: () => void };
}) {
  const cancelling = orderAction?.active ?? false;
  const label = cancelling ? "Cancelar orden" : "Nueva orden";
  if (backAction) return <header className="main-header">
    <div className="bar minimal-bar direct-navigation-bar">
      <button className="header-nav-link history-nav-left" type="button" onClick={backAction.onClick} disabled={backAction.disabled}><Icon name="arrowLeft"/><span>Volver</span></button>
      <div className="brand header-brand"><span className="mark" aria-hidden="true"/><span className="header-wordmark">Punto Sencillo</span></div>
      <span/>
    </div>
  </header>;
  return <header className="main-header">
    <div className="bar minimal-bar direct-navigation-bar">
      <Link href="/history" className={"header-nav-link history-nav-left" + (active === "history" ? " active" : "")} aria-label="Historial" aria-current={active === "history" ? "page" : undefined}>
        <Icon name="history"/><span>Historial</span>
      </Link>
      <Link className="brand header-brand" href="/orders"><span className="mark" aria-hidden="true"/><span className="header-wordmark">Punto Sencillo</span></Link>
      {orderAction ? <button type="button" className={"header-nav-link order-action-nav " + (cancelling ? "cancel-order-action" : "new-order-action")}
        aria-label={label} disabled={orderAction.disabled} onClick={orderAction.onClick}>
        <Icon name={cancelling ? "close" : "plus"}/><span>{label}</span>
      </button> : <Link href="/orders" className="header-nav-link order-action-nav new-order-action" aria-label={label}>
        <Icon name="plus"/><span>{label}</span>
      </Link>}
    </div>
  </header>;
}
