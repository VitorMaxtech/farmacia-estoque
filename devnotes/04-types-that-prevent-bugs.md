# 04 · Types that prevent bugs

## What

Three TypeScript techniques:

1. **Branded type** `IsoDate`: a `string` the compiler only accepts if it came from `isoDate()`. Passing `"31/12/2027"` directly is a compile error.
2. **Discriminated union** `Movement`: four shapes sharing a `kind` field. After `if (m.kind === "sale")`, TypeScript knows `m.saleId` exists.
3. **Exhaustiveness check** with `never` in `signedQuantity`: if someone adds a fifth movement kind and forgets this switch, the build fails.

Plus strict compiler options in `tsconfig.json`: `strict`, `noUncheckedIndexedAccess` (array access may be `undefined`), `exactOptionalPropertyTypes` (an optional field can't be set to `undefined` explicitly).

## Why

- **Catch the bug before running anything.** A wrong date format is found by `tsc`, not by a customer.
- **Unions model reality.** An adjustment has a signed `delta`; a sale has a `saleId`. One big type with every field optional would allow nonsense like a sale without a sale id.
- **`never` turns "remember to update X" into a compiler error.** That's the kind of rule people forget and AI-generated code often misses.

## Trade-offs

- Brands exist only at compile time. Data from JSON or an HTTP body must still go through `isoDate()` at runtime.
- Strict options make some code more verbose (see the spread `...(prescriptionId ? { prescriptionId } : {})` in `dispense`, needed by `exactOptionalPropertyTypes`).

## Study

1. In `signedQuantity`, delete the `case "adjustment"` and run `npx tsc`. Read the error.
2. Why does the test use `sale?.kind === "sale" && sale.prescriptionId` instead of just `sale.prescriptionId`?
3. **Exercise:** add a `transfer` movement (stock sent to another branch). Follow the compiler errors until it builds.
4. **Exercise:** create a branded `Sku` type. Where does it help, and where is it just noise?
