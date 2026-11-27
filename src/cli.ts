// A guided demo:  npm run demo
// Tells a short story of one week at a pharmacy, printing each step.

import { addDays, isoDate } from "./dates.js";
import { Inventory } from "./inventory.js";
import type { IsoDate } from "./types.js";

let today: IsoDate = isoDate("2026-11-27");
const inv = new Inventory(() => today);

const step = (title: string) => console.log(`\n── ${title} ` + "─".repeat(Math.max(0, 60 - title.length)));
const show = (label: string, value: unknown) => console.log(`${label}:`, JSON.stringify(value));

inv.addProduct({ sku: "DIP500", name: "Dipirona 500mg (10 comp.)", requiresPrescription: false });
inv.addProduct({ sku: "AMX500", name: "Amoxicilina 500mg (21 cáps.)", requiresPrescription: true });

step(`${today}: deliveries arrive`);
show("lot A (expires in 5 days)", inv.receive({ sku: "DIP500", lot: "A", expiresOn: addDays(today, 5), quantity: 4 }));
show("lot B (expires next year)", inv.receive({ sku: "DIP500", lot: "B", expiresOn: isoDate("2027-11-30"), quantity: 20 }));
show("lot X (already expired)", inv.receive({ sku: "DIP500", lot: "X", expiresOn: addDays(today, -1), quantity: 5 }));
show("antibiotic lot M0 (expires in 3 days)", inv.receive({ sku: "AMX500", lot: "M0", expiresOn: addDays(today, 3), quantity: 2 }));
show("antibiotic lot M1", inv.receive({ sku: "AMX500", lot: "M1", expiresOn: isoDate("2027-06-30"), quantity: 10 }));

step("Expiry alert (next 30 days)");
console.table(inv.expiringWithin(30));

step("Sale of 6 Dipirona: FEFO takes lot A first");
show("allocation", inv.dispense({ sku: "DIP500", quantity: 6, saleId: "S-001" }));
show("same sale sent again", inv.dispense({ sku: "DIP500", quantity: 6, saleId: "S-001" }));

step("Antibiotic without, then with, a prescription");
show("no prescription", inv.dispense({ sku: "AMX500", quantity: 1, saleId: "S-002" }));
show("with prescription", inv.dispense({ sku: "AMX500", quantity: 1, saleId: "S-003", prescriptionId: "RX-2026-0042" }));

step("Physical count: lot B has 13 boxes on the shelf, not 18");
show("adjustment", inv.adjust({ sku: "DIP500", lot: "B", counted: 13, reason: "count 2026-11-27" }));

today = addDays(today, 7);
step(`${today}: one week later`);
show("expired lots discarded", inv.discardExpired());
show("Amoxicilina available (lot M1 only)", inv.available("AMX500"));
show("Dipirona available", inv.available("DIP500"));
show("asking for 20", inv.dispense({ sku: "DIP500", quantity: 20, saleId: "S-004" }));

step("Ledger for Dipirona (stock is the sum of these lines)");
console.table(inv.history("DIP500"));
