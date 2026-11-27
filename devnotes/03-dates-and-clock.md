# 03 · Dates without time zones, and an injected clock

## What

- Expiry dates are plain **calendar days** in ISO format (`"2027-03-31"`), not `Date` objects with hours.
- All date math (`addDays`, `daysBetween`) runs in **UTC**.
- `isoDate()` validates input, including impossible dates like `2027-02-30`.
- A product is sellable **up to and including** its expiry day.
- The `Inventory` doesn't call `new Date()`. It receives a function that says what day it is: `new Inventory(() => today)`.

## Why

- **`Date` has hours and time zones.** `new Date("2027-03-31")` is midnight UTC, which is still March 30th in Brazil (UTC−3). Mixing local and UTC is a classic off-by-one-day bug. Staying in UTC for day math avoids it, including daylight saving jumps.
- **ISO strings sort correctly as text:** `"2027-01-31" < "2027-02-01"`. Comparing them needs no parsing.
- **`new Date("2027-02-30")` doesn't fail**, it silently becomes March 2nd. `isoDate` round-trips the value to catch it.
- **An injected clock makes time testable.** The test sets `today`, then moves it 6 days forward to watch a lot expire. With `new Date()` inside the class, that test would need to wait 6 real days or patch globals.

## Trade-offs

- Brazilian boxes often print only month/year ("VAL 03/2027"), meaning the end of that month. The caller must convert it to `2027-03-31` before calling `receive`.
- "Today" is a UTC day here. A pharmacy open at 22:00 in Brazil is already on "tomorrow" in UTC. A real system would compute today in `America/Sao_Paulo`.

## Study

1. Why is the comparison `expiresOn < today` and not `<=`? Which test pins this?
2. What does `new Date("2027-03-31").getDate()` return on a computer set to Brazil time? Try it.
3. **Exercise:** write `fromBoxLabel("03/2027")` returning `"2027-03-31"` (careful with February and leap years).
4. **Exercise:** compute `today` for `America/Sao_Paulo` using `Intl.DateTimeFormat`.
