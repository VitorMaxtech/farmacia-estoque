# 01 · FEFO: first expired, first out

## What

When a customer buys 6 boxes, the system decides **which lots** they come from: always the lot that **expires first**, skipping expired lots. `planFefo` is a pure function that returns a plan like `[{lot: "A", quantity: 4}, {lot: "B", quantity: 2}]`, or `null` if there isn't enough sellable stock.

`Inventory.dispense` then works in two phases: **plan** (check everything, decide lots) and **write** (record one sale line per lot).

## Why

- **Pharmacies lose money on expired stock.** FIFO (first *in*, first out) isn't enough: a lot that arrived later can expire sooner. FEFO is the standard rule for medicines and food.
- **A pure function is easy to trust.** No database, no clock, no side effects: the tests just pass lots in and check the plan out.
- **Deterministic ties:** two lots with the same expiry are ordered by lot number, so the result never depends on storage order (there's a test that reverses the input).
- **Plan, then write = all or nothing.** If the plan fails (not enough stock), nothing was written. We never record half a sale.

## Trade-offs

- The plan reads the current balances and writes right after. That's safe here because JavaScript runs this synchronously. With a real database and concurrent sales, you'd need a transaction and row locks (`SELECT … FOR UPDATE`), or two cashiers could sell the same last box.
- Real pharmacies sometimes need to override FEFO (a customer asks for a specific lot). Not supported.

## Study

1. Why does `planFefo` return `null` instead of a partial plan? Who would misuse a partial plan?
2. Find where `toSorted` is used. Why not `sort`? (Hint: test "does not change its input".)
3. **Exercise:** add an optional `lot` to `dispense` to force a specific lot, still refusing expired ones.
4. **Exercise:** write FIFO next to FEFO and a test where they disagree.
