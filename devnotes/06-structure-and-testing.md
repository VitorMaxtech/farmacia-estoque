# 06 · Structure and testing

## What

```
src/types.ts      shared types: Product, Batch, Movement, Result, errors
src/dates.ts      calendar-day helpers (pure)
src/fefo.ts       the FEFO planner (pure)
src/inventory.ts  the Inventory class: state + rules
src/cli.ts        a guided demo (npm run demo)
test/             one test file per source file, with node:test
```

- **No runtime dependencies.** TypeScript and `@types/node` are dev-only; tests use Node's built-in `node:test` and `node:assert/strict`.
- **Pure functions at the edges, state in one class.** `dates.ts` and `fefo.ts` are pure and tested directly; `Inventory` composes them.
- **Private `#fields`:** real runtime privacy, not only the compile-time `private` keyword.
- 28 tests, including **invariants** ("stock equals the sum of movements") and **time travel** with the injected clock.

## Why

- Pure functions are the easiest code to test and to review: input → output.
- `node:test` is enough for this size and avoids configuring Jest or Vitest.
- Tests read as rules: "a product is still sellable on its expiry day", "is all-or-nothing when stock is short". A reviewer can check the rules without reading the code.

## Trade-offs

- Tests run on the compiled output (`dist/`), so `npm test` compiles first. Newer Node versions can run `.ts` files directly; the one this was built on can't.
- No HTTP API here on purpose: project 1 (pizzaria-api) covered HTTP. This one focuses on domain modeling.

## Study

1. Which test would fail if FEFO were replaced with FIFO? Which if `isExpired` used `<=`?
2. Why is `must()` in the tests better than `assert.ok(result.ok)` followed by `result.value`?
3. **Exercise:** put a Fastify (or `node:http`) API on top of `Inventory`: `POST /receipts`, `POST /sales`, `GET /alerts?days=30`. Map each error `code` to an HTTP status.
