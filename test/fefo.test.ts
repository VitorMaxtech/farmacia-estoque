import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isoDate } from "../src/dates.js";
import { planFefo, type LotBalance } from "../src/fefo.js";

const today = isoDate("2026-11-27");
const lot = (name: string, expiresOn: string, quantity: number): LotBalance => ({
  lot: name,
  expiresOn: isoDate(expiresOn),
  quantity,
});

describe("planFefo", () => {
  it("takes from the lot that expires first, whatever order they come in", () => {
    const lots = [lot("LATE", "2027-12-31", 10), lot("SOON", "2026-12-15", 10)];
    assert.deepEqual(planFefo(lots, 3, today), [{ lot: "SOON", quantity: 3 }]);
  });

  it("spills over to the next lot when the first is not enough", () => {
    const lots = [lot("A", "2026-12-01", 2), lot("B", "2027-01-01", 5)];
    assert.deepEqual(planFefo(lots, 4, today), [
      { lot: "A", quantity: 2 },
      { lot: "B", quantity: 2 },
    ]);
  });

  it("never sells from an expired lot", () => {
    const lots = [lot("OLD", "2026-11-26", 50), lot("OK", "2027-01-01", 1)];
    assert.deepEqual(planFefo(lots, 1, today), [{ lot: "OK", quantity: 1 }]);
    assert.equal(planFefo(lots, 2, today), null);
  });

  it("sells on the expiry day itself", () => {
    assert.deepEqual(planFefo([lot("LAST", "2026-11-27", 1)], 1, today), [{ lot: "LAST", quantity: 1 }]);
  });

  it("breaks ties by lot number, so the result is deterministic", () => {
    const a = [lot("L2", "2027-01-01", 5), lot("L1", "2027-01-01", 5)];
    const b = a.toReversed();
    assert.deepEqual(planFefo(a, 1, today), [{ lot: "L1", quantity: 1 }]);
    assert.deepEqual(planFefo(b, 1, today), [{ lot: "L1", quantity: 1 }]);
  });

  it("returns null instead of a partial plan", () => {
    assert.equal(planFefo([lot("A", "2027-01-01", 3)], 4, today), null);
  });

  it("does not change its input", () => {
    const lots = [lot("B", "2027-02-01", 1), lot("A", "2027-01-01", 1)];
    const before = structuredClone(lots);
    planFefo(lots, 2, today);
    assert.deepEqual(lots, before);
  });
});
