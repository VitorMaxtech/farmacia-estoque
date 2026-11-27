# Devnotes: farmacia-estoque

Short notes on **what** was done and **why**. In the code, `// DEVNOTE NN` points to the note that explains that part.

| # | Note | Where in the code |
| --- | --- | --- |
| 01 | [FEFO: first expired, first out](01-fefo.md) | `fefo.ts`, `Inventory.dispense` |
| 02 | [A ledger, not a counter](02-ledger.md) | `Movement`, `#record`, `#balance` |
| 03 | [Dates without time zones, and an injected clock](03-dates-and-clock.md) | `dates.ts`, `new Inventory(() => today)` |
| 04 | [Types that prevent bugs](04-types-that-prevent-bugs.md) | `types.ts`, `signedQuantity` |
| 05 | [Result instead of exceptions, and idempotent sales](05-result-and-idempotency.md) | `Result`, `duplicate_sale` |
| 06 | [Structure and testing](06-structure-and-testing.md) | the whole project, `test/` |

Each note ends with a **Study** section: questions to answer out loud and small changes to try.
