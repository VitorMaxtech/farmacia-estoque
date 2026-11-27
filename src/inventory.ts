// The stock of one pharmacy: products, lots and the movement ledger.

import { daysBetween, isExpired } from "./dates.js";
import { planFefo, type LotBalance } from "./fefo.js";
import {
  fail,
  ok,
  type AdjustError,
  type Allocation,
  type Batch,
  type DispenseError,
  type IsoDate,
  type Movement,
  type Product,
  type ReceiveError,
  type Result,
} from "./types.js";

export interface ExpiryAlert {
  sku: string;
  name: string;
  lot: string;
  expiresOn: IsoDate;
  quantity: number;
  daysLeft: number;
}

/**
 * How much a movement changes the stock: + for entries, - for exits.
 * DEVNOTE 04: the `never` check makes the compiler fail if someone adds a new
 * kind of movement and forgets to handle it here.
 */
export function signedQuantity(m: Movement): number {
  switch (m.kind) {
    case "receipt":
      return m.quantity;
    case "sale":
    case "discard":
      return -m.quantity;
    case "adjustment":
      return m.delta;
    default: {
      const unhandled: never = m;
      throw new Error(`unknown movement: ${JSON.stringify(unhandled)}`);
    }
  }
}

const key = (sku: string, lot: string) => `${sku}#${lot}`;
const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

export class Inventory {
  // DEVNOTE 06: real private fields (#), not just `private`: they don't exist
  // outside the class even at runtime.
  readonly #products = new Map<string, Product>();
  readonly #batches = new Map<string, Batch>();
  readonly #ledger: Movement[] = [];
  readonly #saleIds = new Set<string>();
  // DEVNOTE 03: the clock is injected, so tests can say "today is X".
  readonly #today: () => IsoDate;

  constructor(today: () => IsoDate) {
    this.#today = today;
  }

  // ------------------------------------------------------------ catalog

  addProduct(product: Product): void {
    // A duplicate SKU is a setup bug, not a daily situation, so it throws.
    if (this.#products.has(product.sku)) {
      throw new Error(`product ${product.sku} already exists`);
    }
    this.#products.set(product.sku, { ...product });
  }

  // ------------------------------------------------------------ entries

  receive(input: { sku: string; lot: string; expiresOn: IsoDate; quantity: number }): Result<
    Batch,
    ReceiveError
  > {
    const { sku, lot, expiresOn, quantity } = input;
    if (!this.#products.has(sku)) return fail({ code: "unknown_product", sku });
    if (!isPositiveInt(quantity)) return fail({ code: "invalid_quantity", quantity });
    if (isExpired(expiresOn, this.#today())) return fail({ code: "already_expired", lot, expiresOn });

    // The same lot can arrive twice (two deliveries), but a lot number has one
    // expiry date. A different one means a typo or a wrong box.
    const known = this.#batches.get(key(sku, lot));
    if (known && known.expiresOn !== expiresOn) {
      return fail({ code: "lot_expiry_mismatch", lot, known: known.expiresOn, received: expiresOn });
    }

    const batch = known ?? { sku, lot, expiresOn };
    this.#batches.set(key(sku, lot), batch);
    this.#record({ kind: "receipt", on: this.#today(), sku, lot, quantity });
    return ok(batch);
  }

  // -------------------------------------------------------------- exits

  dispense(input: {
    sku: string;
    quantity: number;
    saleId: string;
    prescriptionId?: string;
  }): Result<Allocation[], DispenseError> {
    const { sku, quantity, saleId, prescriptionId } = input;
    const product = this.#products.get(sku);
    if (!product) return fail({ code: "unknown_product", sku });
    if (!isPositiveInt(quantity)) return fail({ code: "invalid_quantity", quantity });
    if (product.requiresPrescription && !prescriptionId?.trim()) {
      return fail({ code: "prescription_required", sku });
    }
    // DEVNOTE 05: the same sale sent twice (a double click, a retry after a
    // timeout) must not take stock twice.
    if (this.#saleIds.has(saleId)) return fail({ code: "duplicate_sale", saleId });

    const today = this.#today();
    const plan = planFefo(this.lots(sku), quantity, today);
    if (!plan) {
      return fail({ code: "insufficient_stock", sku, requested: quantity, available: this.available(sku) });
    }

    // DEVNOTE 01: plan first, then write. Every check already passed, so we
    // never end up with half a sale recorded.
    for (const { lot, quantity: q } of plan) {
      this.#record({
        kind: "sale",
        on: today,
        sku,
        lot,
        quantity: q,
        saleId,
        ...(prescriptionId ? { prescriptionId } : {}),
      });
    }
    this.#saleIds.add(saleId);
    return ok(plan);
  }

  /** Moves every expired lot that still has units to "discarded". */
  discardExpired(): Movement[] {
    const today = this.#today();
    const created: Movement[] = [];
    for (const batch of this.#batches.values()) {
      const quantity = this.#balance(batch.sku, batch.lot);
      if (quantity > 0 && isExpired(batch.expiresOn, today)) {
        const m: Movement = {
          kind: "discard",
          on: today,
          sku: batch.sku,
          lot: batch.lot,
          quantity,
          reason: "expired",
        };
        this.#record(m);
        created.push(m);
      }
    }
    return created;
  }

  /** Physical count: records the difference instead of overwriting the number. */
  adjust(input: { sku: string; lot: string; counted: number; reason: string }): Result<
    Movement | null,
    AdjustError
  > {
    const { sku, lot, counted, reason } = input;
    if (!this.#batches.has(key(sku, lot))) return fail({ code: "unknown_lot", sku, lot });
    if (!Number.isInteger(counted) || counted < 0) return fail({ code: "invalid_count", counted });
    if (!reason.trim()) return fail({ code: "missing_reason" });

    const delta = counted - this.#balance(sku, lot);
    if (delta === 0) return ok(null); // the count matches: nothing to record
    const m: Movement = { kind: "adjustment", on: this.#today(), sku, lot, delta, reason };
    this.#record(m);
    return ok(m);
  }

  // ------------------------------------------------------------ queries

  /** Units per lot of one product, including expired lots not yet discarded. */
  lots(sku: string): LotBalance[] {
    return [...this.#batches.values()]
      .filter((b) => b.sku === sku)
      .map((b) => ({ lot: b.lot, expiresOn: b.expiresOn, quantity: this.#balance(sku, b.lot) }));
  }

  /** Units that can be sold today (expired lots don't count). */
  available(sku: string): number {
    const today = this.#today();
    return this.lots(sku)
      .filter((l) => !isExpired(l.expiresOn, today))
      .reduce((sum, l) => sum + l.quantity, 0);
  }

  /** Lots with stock that expire within `days` days, soonest first. */
  expiringWithin(days: number): ExpiryAlert[] {
    const today = this.#today();
    const alerts: ExpiryAlert[] = [];
    for (const b of this.#batches.values()) {
      const quantity = this.#balance(b.sku, b.lot);
      const daysLeft = daysBetween(today, b.expiresOn);
      if (quantity > 0 && daysLeft >= 0 && daysLeft <= days) {
        const name = this.#products.get(b.sku)?.name ?? b.sku;
        alerts.push({ sku: b.sku, name, lot: b.lot, expiresOn: b.expiresOn, quantity, daysLeft });
      }
    }
    return alerts.sort((a, b) => a.daysLeft - b.daysLeft || a.sku.localeCompare(b.sku));
  }

  /** The full ledger (or one product's), oldest first. A new array of frozen entries. */
  history(sku?: string): readonly Movement[] {
    return this.#ledger.filter((m) => sku === undefined || m.sku === sku);
  }

  // DEVNOTE 02: the ledger is append-only. Frozen entries can't be edited later,
  // not even by code that got them from history().
  #record(m: Movement): void {
    this.#ledger.push(Object.freeze(m));
  }

  // DEVNOTE 02: the balance is always derived from the ledger.
  #balance(sku: string, lot: string): number {
    let total = 0;
    for (const m of this.#ledger) {
      if (m.sku === sku && m.lot === lot) total += signedQuantity(m);
    }
    return total;
  }
}
