# 05 · Result instead of exceptions, and idempotent sales

## What

- Operations a cashier hits every day (**out of stock, missing prescription, expired delivery**) return a `Result`: `{ ok: true, value }` or `{ ok: false, error: { code, ... } }`.
- **Programmer mistakes** (registering the same product twice at setup) still `throw`.
- Every sale has a `saleId`. Sending the same id twice returns `duplicate_sale` and takes no stock.

## Why

- **Exceptions are invisible in the signature.** A function that returns `Result<Allocation[], DispenseError>` tells the caller, in its type, every way it can fail, and TypeScript forces them to check `ok` before using `value`.
- **The error is data.** `insufficient_stock` carries `requested` and `available`, so the screen can say "only 13 left" without parsing a message.
- **Rule of thumb:** expected outcome → return it; bug or impossible state → throw it.
- **Idempotency:** a cashier double-clicks, or the network times out and the app retries. Without `saleId`, the same sale would take stock twice. With it, a retry is harmless. Payment APIs work the same way (idempotency keys).
- A **failed** sale doesn't reserve its id, so the cashier can fix the problem and retry with the same id (there's a test for it).

## Trade-offs

- `Result` is more verbose than `throw` for the caller. Helpers like `must()` in the tests show how to keep it readable.
- The used ids live in memory forever. A real system stores them with the sale and may expire old ones.

## Study

1. Find each `fail(...)` in `inventory.ts`. Could any of them be a `throw` instead? Argue both ways.
2. A duplicate `saleId` with a *different* quantity: should that be `duplicate_sale` or a different error? What do payment APIs do?
3. **Exercise:** on a duplicate `saleId`, return the original allocation as success instead of an error (true idempotency). What must be stored?
