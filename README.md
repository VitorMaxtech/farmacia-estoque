# 💊 farmacia-estoque

**Pharmacy stock by lot and expiry date**, in TypeScript with no runtime dependencies. Sales follow **FEFO** (first expired, first out), prescription-only medicines need a prescription, and every change is recorded in an **append-only ledger**.

About 400 lines of code, 28 tests, and a [devnotes](devnotes/) folder explaining every decision.

## Highlights

- **FEFO planner:** a pure function that picks lots by earliest expiry, skips expired ones and is all-or-nothing ([note 01](devnotes/01-fefo.md)).
- **A ledger, not a counter:** receipts, sales, discards and count adjustments are frozen entries; balances are derived from them ([note 02](devnotes/02-ledger.md)).
- **Dates done right:** calendar days in UTC, impossible dates rejected, and an injected clock so tests can travel in time ([note 03](devnotes/03-dates-and-clock.md)).
- **Types that prevent bugs:** a branded `IsoDate`, a discriminated union of movements, and a `never` exhaustiveness check ([note 04](devnotes/04-types-that-prevent-bugs.md)).
- **`Result` instead of exceptions** for everyday failures, and **idempotent sales** via `saleId` ([note 05](devnotes/05-result-and-idempotency.md)).

## Run it

Node 22 or newer.

```bash
npm install     # dev-only: typescript and @types/node
npm test        # type-checks, compiles and runs the 28 tests
npm run demo    # one week at a pharmacy, step by step
```

## Example

```ts
const inv = new Inventory(() => isoDate("2026-11-27"));
inv.addProduct({ sku: "DIP500", name: "Dipirona 500mg", requiresPrescription: false });

inv.receive({ sku: "DIP500", lot: "A", expiresOn: isoDate("2026-12-02"), quantity: 4 });
inv.receive({ sku: "DIP500", lot: "B", expiresOn: isoDate("2027-11-30"), quantity: 20 });

inv.dispense({ sku: "DIP500", quantity: 6, saleId: "S-001" });
// { ok: true, value: [ { lot: "A", quantity: 4 }, { lot: "B", quantity: 2 } ] }

inv.dispense({ sku: "DIP500", quantity: 6, saleId: "S-001" });
// { ok: false, error: { code: "duplicate_sale", saleId: "S-001" } }
```

## Structure

```
src/
  types.ts       Product, Batch, Movement, Result and error types
  dates.ts       calendar-day helpers
  fefo.ts        the FEFO planner (pure)
  inventory.ts   the Inventory: receive, dispense, discardExpired, adjust, queries
  cli.ts         guided demo
test/            node:test, one file per source file
devnotes/        what was done and why, with study exercises
```

## Scope

Stock only: no prices, no persistence, no HTTP. Each of those is a **Study** exercise in the devnotes. HTTP APIs are covered by [pizzaria-api](https://github.com/VitorMaxtech/pizzaria-api).
