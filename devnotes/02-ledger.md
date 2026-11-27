# 02 · A ledger, not a counter

## What

There is no `quantity` column being edited. Every change to stock is a **movement** appended to a list (the ledger): `receipt`, `sale`, `discard`, `adjustment`. The balance of a lot is the **sum of its movements**:

```
receipt  +20
sale      -2
adjustment -5   (count found 13, system said 18)
= 13
```

Entries are frozen with `Object.freeze` when recorded, and there is no method to edit or delete one. A wrong count is fixed with **a new adjustment**, never by rewriting history.

## Why

- **Audit.** For medicines, "where did these 5 boxes go?" must have an answer: who, when, why. A counter only knows the current number.
- **Controlled medicines** need a record of every sale with its prescription. The `sale` movement carries `prescriptionId`.
- **Bugs become visible.** If the balance looks wrong, you can replay the ledger and find the exact line. The test "stock always equals the sum of the movements" checks this invariant.
- **Same idea as bank statements and accounting** (double-entry bookkeeping), and as event sourcing in software.

## Trade-offs

- **Performance:** computing a balance walks the whole ledger, O(n). Fine for a demo; a real system keeps a cached balance per lot (updated in the same transaction) or periodic snapshots.
- Everything is in memory: restarting the program loses the data. Persisting means saving the ledger (an exercise below).

## Study

1. Why is `adjust` recording `delta: -5` better than setting the quantity to 13?
2. What does `Object.freeze` protect against? What does it NOT protect against? (Hint: is it deep?)
3. **Exercise:** save the ledger to a JSON file and load it back on startup. Which state must be rebuilt from it (`#batches`, `#saleIds`)?
4. **Exercise:** add a cached balance `Map` and keep it correct. Which test would catch a mistake?
