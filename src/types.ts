// Shared types for the whole project.

// DEVNOTE 04: a "branded" string. At runtime it is just "2027-03-31", but the
// compiler only accepts an IsoDate that went through isoDate() in dates.ts.
export type IsoDate = string & { readonly __brand: "IsoDate" };

export interface Product {
  sku: string;
  name: string;
  /** Antibiotics and controlled medicines can only be sold with a prescription. */
  requiresPrescription: boolean;
}

/** One lot (batch) as printed on the box: lot number and expiry date. */
export interface Batch {
  sku: string;
  lot: string;
  expiresOn: IsoDate;
}

// DEVNOTE 02: stock is never edited in place. Every change is a movement
// appended to a ledger, and balances are computed from it.
// DEVNOTE 04: a discriminated union; `kind` tells TypeScript which fields exist.
export type Movement =
  | { kind: "receipt"; on: IsoDate; sku: string; lot: string; quantity: number }
  | {
      kind: "sale";
      on: IsoDate;
      sku: string;
      lot: string;
      quantity: number;
      saleId: string;
      prescriptionId?: string;
    }
  | {
      kind: "discard";
      on: IsoDate;
      sku: string;
      lot: string;
      quantity: number;
      reason: "expired" | "damaged";
    }
  | {
      kind: "adjustment";
      on: IsoDate;
      sku: string;
      lot: string;
      /** Signed: +2 found two extra boxes, -1 one box was missing. */
      delta: number;
      reason: string;
    };

/** How many units to take from which lot. */
export interface Allocation {
  lot: string;
  quantity: number;
}

// DEVNOTE 05: expected business outcomes are returned, not thrown.
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const fail = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type ReceiveError =
  | { code: "unknown_product"; sku: string }
  | { code: "invalid_quantity"; quantity: number }
  | { code: "already_expired"; lot: string; expiresOn: IsoDate }
  | { code: "lot_expiry_mismatch"; lot: string; known: IsoDate; received: IsoDate };

export type DispenseError =
  | { code: "unknown_product"; sku: string }
  | { code: "invalid_quantity"; quantity: number }
  | { code: "prescription_required"; sku: string }
  | { code: "duplicate_sale"; saleId: string }
  | { code: "insufficient_stock"; sku: string; requested: number; available: number };

export type AdjustError =
  | { code: "unknown_lot"; sku: string; lot: string }
  | { code: "invalid_count"; counted: number }
  | { code: "missing_reason" };
