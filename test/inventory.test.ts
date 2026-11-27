import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { addDays, isoDate } from "../src/dates.js";
import { Inventory, signedQuantity } from "../src/inventory.js";
import type { IsoDate, Result } from "../src/types.js";

// DEVNOTE 03: the test controls the clock.
let today: IsoDate;
let inv: Inventory;

/** Unwraps a Result, failing the test with the error if it was not ok. */
function must<T, E>(result: Result<T, E>): T {
  if (!result.ok) assert.fail(`expected ok, got ${JSON.stringify(result.error)}`);
  return result.value;
}

/** Returns the error code of a failed Result. */
function errorCode<T, E extends { code: string }>(result: Result<T, E>): string {
  if (result.ok) assert.fail(`expected an error, got ${JSON.stringify(result.value)}`);
  return result.error.code;
}

beforeEach(() => {
  today = isoDate("2026-11-27");
  inv = new Inventory(() => today);
  inv.addProduct({ sku: "DIP", name: "Dipirona", requiresPrescription: false });
  inv.addProduct({ sku: "AMX", name: "Amoxicilina", requiresPrescription: true });
});

describe("receiving stock", () => {
  it("adds units to a lot, and the same lot can arrive twice", () => {
    must(inv.receive({ sku: "DIP", lot: "L1", expiresOn: isoDate("2027-06-30"), quantity: 10 }));
    must(inv.receive({ sku: "DIP", lot: "L1", expiresOn: isoDate("2027-06-30"), quantity: 5 }));
    assert.equal(inv.available("DIP"), 15);
  });

  it("rejects bad deliveries", () => {
    const exp = isoDate("2027-06-30");
    assert.equal(errorCode(inv.receive({ sku: "NOPE", lot: "L", expiresOn: exp, quantity: 1 })), "unknown_product");
    for (const quantity of [0, -3, 1.5, Number.NaN]) {
      assert.equal(errorCode(inv.receive({ sku: "DIP", lot: "L", expiresOn: exp, quantity })), "invalid_quantity");
    }
    assert.equal(
      errorCode(inv.receive({ sku: "DIP", lot: "L", expiresOn: addDays(today, -1), quantity: 1 })),
      "already_expired",
    );
  });

  it("refuses a known lot number with a different expiry date", () => {
    must(inv.receive({ sku: "DIP", lot: "L1", expiresOn: isoDate("2027-06-30"), quantity: 1 }));
    const result = inv.receive({ sku: "DIP", lot: "L1", expiresOn: isoDate("2027-07-31"), quantity: 1 });
    assert.equal(errorCode(result), "lot_expiry_mismatch");
  });

  it("throws on a duplicate product (a setup bug, not a daily situation)", () => {
    assert.throws(() => inv.addProduct({ sku: "DIP", name: "again", requiresPrescription: false }));
  });
});

describe("dispensing", () => {
  beforeEach(() => {
    must(inv.receive({ sku: "DIP", lot: "SOON", expiresOn: addDays(today, 10), quantity: 3 }));
    must(inv.receive({ sku: "DIP", lot: "LATE", expiresOn: addDays(today, 300), quantity: 10 }));
    must(inv.receive({ sku: "AMX", lot: "M1", expiresOn: addDays(today, 200), quantity: 5 }));
  });

  it("uses FEFO across lots and records one sale line per lot", () => {
    const plan = must(inv.dispense({ sku: "DIP", quantity: 5, saleId: "S1" }));
    assert.deepEqual(plan, [
      { lot: "SOON", quantity: 3 },
      { lot: "LATE", quantity: 2 },
    ]);
    const sales = inv.history("DIP").filter((m) => m.kind === "sale");
    assert.equal(sales.length, 2);
    assert.equal(inv.available("DIP"), 8);
  });

  it("is all-or-nothing when stock is short", () => {
    const result = inv.dispense({ sku: "DIP", quantity: 14, saleId: "S1" });
    assert.deepEqual(result, {
      ok: false,
      error: { code: "insufficient_stock", sku: "DIP", requested: 14, available: 13 },
    });
    assert.equal(inv.available("DIP"), 13);
    assert.equal(inv.history().filter((m) => m.kind === "sale").length, 0);
  });

  it("requires a prescription for prescription-only products", () => {
    for (const prescriptionId of [undefined, "", "   "]) {
      const input = { sku: "AMX", quantity: 1, saleId: `S-${prescriptionId}` };
      const result = inv.dispense(prescriptionId === undefined ? input : { ...input, prescriptionId });
      assert.equal(errorCode(result), "prescription_required");
    }
    must(inv.dispense({ sku: "AMX", quantity: 1, saleId: "S9", prescriptionId: "RX-1" }));
    const sale = inv.history("AMX").find((m) => m.kind === "sale");
    assert.equal(sale?.kind === "sale" && sale.prescriptionId, "RX-1");
  });

  it("does not take stock twice for the same sale id", () => {
    must(inv.dispense({ sku: "DIP", quantity: 1, saleId: "S1" }));
    assert.equal(errorCode(inv.dispense({ sku: "DIP", quantity: 1, saleId: "S1" })), "duplicate_sale");
    assert.equal(inv.available("DIP"), 12);
  });

  it("a failed sale id can be retried", () => {
    errorCode(inv.dispense({ sku: "DIP", quantity: 99, saleId: "S1" }));
    must(inv.dispense({ sku: "DIP", quantity: 1, saleId: "S1" }));
  });
});

describe("expiry", () => {
  beforeEach(() => {
    must(inv.receive({ sku: "DIP", lot: "SOON", expiresOn: addDays(today, 5), quantity: 4 }));
    must(inv.receive({ sku: "DIP", lot: "LATE", expiresOn: addDays(today, 100), quantity: 6 }));
  });

  it("warns about lots expiring soon, soonest first", () => {
    const alerts = inv.expiringWithin(30);
    assert.deepEqual(
      alerts.map((a) => [a.lot, a.daysLeft, a.quantity]),
      [["SOON", 5, 4]],
    );
    assert.equal(inv.expiringWithin(4).length, 0);
  });

  it("expired units stop counting as available and can be discarded", () => {
    today = addDays(today, 6); // time passes: SOON is now expired
    assert.equal(inv.available("DIP"), 6);

    const discarded = inv.discardExpired();
    assert.equal(discarded.length, 1);
    assert.deepEqual(
      inv.lots("DIP").map((l) => [l.lot, l.quantity]),
      [["SOON", 0], ["LATE", 6]],
    );
    assert.equal(inv.discardExpired().length, 0, "discarding twice does nothing");
  });
});

describe("physical count", () => {
  beforeEach(() => {
    must(inv.receive({ sku: "DIP", lot: "L1", expiresOn: addDays(today, 100), quantity: 10 }));
  });

  it("records the difference, not the new number", () => {
    const m = must(inv.adjust({ sku: "DIP", lot: "L1", counted: 7, reason: "monthly count" }));
    assert.equal(m?.kind === "adjustment" && m.delta, -3);
    assert.equal(inv.available("DIP"), 7);
  });

  it("records nothing when the count matches", () => {
    assert.equal(must(inv.adjust({ sku: "DIP", lot: "L1", counted: 10, reason: "ok" })), null);
    assert.equal(inv.history().length, 1);
  });

  it("validates the count", () => {
    assert.equal(errorCode(inv.adjust({ sku: "DIP", lot: "NOPE", counted: 1, reason: "x" })), "unknown_lot");
    assert.equal(errorCode(inv.adjust({ sku: "DIP", lot: "L1", counted: -1, reason: "x" })), "invalid_count");
    assert.equal(errorCode(inv.adjust({ sku: "DIP", lot: "L1", counted: 1, reason: " " })), "missing_reason");
  });
});

describe("ledger", () => {
  it("stock always equals the sum of the movements", () => {
    must(inv.receive({ sku: "DIP", lot: "L1", expiresOn: addDays(today, 3), quantity: 10 }));
    must(inv.receive({ sku: "DIP", lot: "L2", expiresOn: addDays(today, 90), quantity: 10 }));
    must(inv.dispense({ sku: "DIP", quantity: 4, saleId: "S1" }));
    must(inv.adjust({ sku: "DIP", lot: "L2", counted: 9, reason: "broken box" }));
    today = addDays(today, 4);
    inv.discardExpired();

    const fromLedger = inv.history("DIP").reduce((sum, m) => sum + signedQuantity(m), 0);
    const fromLots = inv.lots("DIP").reduce((sum, l) => sum + l.quantity, 0);
    assert.equal(fromLedger, fromLots);
    assert.equal(fromLots, 9);
  });

  it("entries are frozen: history can't be rewritten from outside", () => {
    must(inv.receive({ sku: "DIP", lot: "L1", expiresOn: addDays(today, 30), quantity: 10 }));
    const [entry] = inv.history();
    assert.throws(() => {
      (entry as { quantity: number }).quantity = 1_000;
    }, TypeError);
    assert.equal(inv.available("DIP"), 10);
  });
});
