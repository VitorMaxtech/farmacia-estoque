// DEVNOTE 01: FEFO, "First Expired, First Out".
// A pure function: same input, same output, no database, no clock.

import { isExpired } from "./dates.js";
import type { Allocation, IsoDate } from "./types.js";

export interface LotBalance {
  lot: string;
  expiresOn: IsoDate;
  quantity: number;
}

/**
 * Decides which lots a sale should come from.
 * Returns null when the sellable stock is not enough. Nothing is changed here.
 */
export function planFefo(
  lots: readonly LotBalance[],
  quantity: number,
  today: IsoDate,
): Allocation[] | null {
  const sellable = lots
    .filter((l) => l.quantity > 0 && !isExpired(l.expiresOn, today))
    // Earliest expiry first. Same expiry? Order by lot number, so the result
    // never depends on the order the lots happened to be stored in.
    .toSorted((a, b) =>
      a.expiresOn === b.expiresOn ? a.lot.localeCompare(b.lot) : a.expiresOn < b.expiresOn ? -1 : 1,
    );

  const plan: Allocation[] = [];
  let missing = quantity;
  for (const lot of sellable) {
    if (missing === 0) break;
    const take = Math.min(lot.quantity, missing);
    plan.push({ lot: lot.lot, quantity: take });
    missing -= take;
  }
  return missing === 0 ? plan : null;
}
