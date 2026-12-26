import { addOrderItem, type Item, type ItemVariant, type OrderItem } from "./models";

type Picker = { type: "products" } | { type: "variant"; product: Item };

export type CheckoutState = {
  step: 1 | 2;
  items: OrderItem[];
  picker: Picker;
  category: string;
  confirmationOpen: boolean;
  notice: string;
  lastAddedItemId?: string;
};

export type CheckoutAction =
  | { type: "load"; items: OrderItem[]; editing: boolean; active?: boolean; category?: string; notice?: string }
  | { type: "begin" }
  | { type: "cancelOrder" }
  | { type: "selectVariant"; product: Item }
  | { type: "backFromVariant" }
  | { type: "category"; category: string }
  | { type: "add"; product: Item; variant?: ItemVariant; lineId: string }
  | { type: "adjust"; id: string; delta: number }
  | { type: "remove"; id: string }
  | { type: "toggleCrossout"; id: string }
  | { type: "clear" }
  | { type: "requestConfirmation" }
  | { type: "cancelConfirmation" }
  | { type: "confirmed" };

export function initialCheckout(): CheckoutState {
  return { step: 1, items: [], picker: { type: "products" }, category: "", confirmationOpen: false, notice: "" };
}

export function checkoutReducer(state: CheckoutState, action: CheckoutAction): CheckoutState {
  switch (action.type) {
    case "load":
      return action.editing || action.active ? { ...initialCheckout(), step: 2, items: action.items, category: action.category ?? "" } : { ...initialCheckout(), category: action.category ?? "", notice: action.notice ?? "" };
    case "begin":
      return state.step === 2 ? state : { ...initialCheckout(), step: 2, category: state.category };
    case "cancelOrder":
      return state.step === 2 && !state.confirmationOpen ? initialCheckout() : state;
    case "confirmed":
      return initialCheckout();
  }

  if (action.type === "category") return state.confirmationOpen ? state : { ...state, category: action.category };
  if (state.step !== 2) return state;
  if (action.type === "cancelConfirmation") return { ...state, confirmationOpen: false };
  if (state.confirmationOpen) return state;

  switch (action.type) {
    case "selectVariant":
      return state.picker.type === "products" && action.product.variants?.length ? { ...state, picker: { type: "variant", product: action.product } } : state;
    case "backFromVariant":
      return { ...state, picker: { type: "products" } };
    case "add": {
      // Each direct product tap adds one unit; a variant selection can finish only once.
      if (state.picker.type === "variant") {
        if (state.picker.product.id !== action.product.id || !action.variant) return state;
      } else if (action.variant || action.product.variants?.length) return state;
      const items = addOrderItem(state.items, action.product, action.variant, action.lineId);
      const added = items.find(item => !state.items.some(previous => previous.id === item.id && previous.quantity === item.quantity));
      // Keep the most recently added product at the top of the new-order summary.
      return { ...state, items: added ? [added, ...items.filter(item => item.id !== added.id)] : items, picker: { type: "products" }, lastAddedItemId: added?.id };
    }
    case "adjust":
      return { ...state, lastAddedItemId: undefined, items: state.items.map(item => item.id === action.id && !item.crossedOut
        ? { ...item, quantity: Math.min(9999, item.quantity + action.delta) } : item).filter(item => item.quantity > 0) };
    case "toggleCrossout":
      return { ...state, lastAddedItemId: undefined, items: state.items.map(item => item.id === action.id
        ? { ...item, crossedOut: !item.crossedOut } : item) };
    case "remove":
      return { ...state, lastAddedItemId: undefined, items: state.items.filter(item => item.id !== action.id) };
    case "clear":
      return { ...state, lastAddedItemId: undefined, items: [] };
    case "requestConfirmation":
      return state.items.length ? { ...state, confirmationOpen: true } : state;
    default:
      return state;
  }
}
