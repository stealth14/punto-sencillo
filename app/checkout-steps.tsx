import { Icon } from "./icons";

export type CheckoutStep = 1 | 2;

export default function CheckoutSteps({ step, busy, editing, back }: {
  step: CheckoutStep;
  busy: boolean;
  editing: boolean;
  back: () => void;
}) {
  return <ol className="checkout-steps" aria-label="Pasos de la orden">
    <li className={step === 1 ? "current" : "completed"} aria-current={step === 1 ? "step" : undefined}>
      {step === 2 && !editing ? <button type="button" className="step-label" disabled={busy} onClick={back}>
        <span className="step-number"><Icon name="check"/></span>Inicio
      </button> : <span className="step-label">
        <span className="step-number">{step === 2 ? <Icon name="check"/> : 1}</span>Inicio
      </span>}
    </li>
    <li className={step === 2 ? "current" : ""} aria-current={step === 2 ? "step" : undefined}>
      <span className="step-label"><span className="step-number">2</span>Productos</span>
    </li>
  </ol>;
}
