import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { addDays, daysBetween, isExpired, isoDate } from "../src/dates.js";

describe("isoDate", () => {
  it("accepts real dates", () => {
    assert.equal(isoDate("2028-02-29"), "2028-02-29"); // leap year
  });

  it("rejects dates that don't exist or are badly formatted", () => {
    for (const bad of ["2027-02-29", "2027-13-01", "2027-02-30", "27-02-01", "2027-2-1", "31/12/2027", ""]) {
      assert.throws(() => isoDate(bad), RangeError, bad);
    }
  });
});

describe("date math", () => {
  it("adds days across months and years", () => {
    assert.equal(addDays(isoDate("2026-12-30"), 3), "2027-01-02");
    assert.equal(addDays(isoDate("2027-03-01"), -1), "2027-02-28");
  });

  it("counts days between dates", () => {
    assert.equal(daysBetween(isoDate("2026-11-27"), isoDate("2026-12-04")), 7);
    assert.equal(daysBetween(isoDate("2026-12-04"), isoDate("2026-11-27")), -7);
  });

  it("a product is still sellable on its expiry day", () => {
    const expiry = isoDate("2027-01-31");
    assert.equal(isExpired(expiry, isoDate("2027-01-31")), false);
    assert.equal(isExpired(expiry, isoDate("2027-02-01")), true);
  });
});
