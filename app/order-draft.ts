import { type OrderItem, type TableNumber, validItem, validTableNumber } from "./models";

export type ReviewDraft = { items: OrderItem[]; category: string; active?: boolean; creationId?: string; tableNumber?: TableNumber };
const reviewDrafts = new Map<string, ReviewDraft>();
const reviewKey = (id?: string) => `order-review:${id ? "edit:" + id : "new"}`;

// Session storage preserves the review across reloads; memory covers SPA navigation when storage is blocked.
export function readReviewDraft(id?: string, storage?: Storage): ReviewDraft | undefined {
  const key = reviewKey(id);
  if (!storage && reviewDrafts.has(key)) return reviewDrafts.get(key);
  try {
    const raw = (storage ?? window.sessionStorage).getItem(key);
    if (raw) {
      const value = JSON.parse(raw);
      if (value && typeof value.category === "string" && Array.isArray(value.items) && value.items.every(validItem) && (value.tableNumber === undefined || validTableNumber(value.tableNumber))) return value;
    }
  } catch { /* Fall back to the in-memory draft. */ }
  return storage ? undefined : reviewDrafts.get(key);
}

export function writeReviewDraft(id: string | undefined, draft: ReviewDraft, storage?: Storage) {
  const key = reviewKey(id);
  if (!storage) reviewDrafts.set(key, draft);
  try { (storage ?? window.sessionStorage).setItem(key, JSON.stringify(draft)); } catch { /* Memory retains the draft. */ }
}

export function clearReviewDraft(id?: string, storage?: Storage) {
  const key = reviewKey(id);
  if (!storage) reviewDrafts.delete(key);
  try { (storage ?? window.sessionStorage).removeItem(key); } catch { /* Storage may be unavailable. */ }
}

export function takeReviewDraft(id?: string, storage?: Storage): ReviewDraft | undefined {
  const draft = readReviewDraft(id, storage);
  if (draft) clearReviewDraft(id, storage);
  return draft;
}

let savedNotice = false;
export function markOrderSaved() { savedNotice = true; }
export function takeOrderSavedNotice() { const saved = savedNotice; savedNotice = false; return saved; }
