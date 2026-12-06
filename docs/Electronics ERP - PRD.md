# Electronics ERP - PRD

Dec 6, 2026 · @Obafemi Olorede

## 1. Overview and problem statement

**Product:** Electronics ERP (working name), an internal web system that tracks components from supplier, through assembly, to the distributor who receives the finished product.

**Status:** Draft v0.1. **Audience:** the developer, the manufacturer's management and the pilot users.

**Problem statement.** The company buys components from many suppliers, stores them, and assembles products on a custom PCB. Stock counts live in spreadsheets or in people's heads. Nobody can say with confidence what is on the shelf, what a batch consumed, or whose parts ended up in which distributor's products. Shortages surface only when a build stops, and a bad component lot cannot be traced to the products and distributors that received it.

**Opportunity.** One source of truth where every component movement is recorded, every finished batch deducts its parts automatically, and every shipment links back to the suppliers whose parts it contains.

## 2. Goals and success metrics

The MVP succeeds if people trust the numbers and stop using the parallel spreadsheet. Targets are proposals to confirm with the company before the pilot.

| Goal | Metric | Target |
| --- | --- | --- |
| Trustworthy stock | Variance between system and physical count on spot checks | Within 2% per component by pilot week 4 |
| Fast batch close-out | Time from finished build to parts deducted | Under 2 minutes |
| End-to-end traceability | Time to answer which distributors received parts from a given supplier | Under 1 minute |
| Fewer stoppages | Builds blocked by an unplanned shortage | 50% fewer than the pilot baseline (measure the baseline first) |
| Adoption | Receipts, batches and shipments recorded in the system | 100% from pilot week 2, no parallel spreadsheet |

**Non-goals:** accounting, purchasing workflow, costing, and everything listed in section 9.

## 3. Users and roles

Three roles cover the MVP. Access is invite-only: there is no public registration, and the first admin is seeded.

| Role | Who | Main jobs | Pain today |
| --- | --- | --- | --- |
| ADMIN | Owner or operations manager | Manage users, master data and BOMs; review stock and traceability | No reliable view of stock or where parts went |
| STORE | Storekeeper | Receive deliveries, maintain components and suppliers, count and adjust stock | Manual entry, miscounts, no delivery history |
| PRODUCTION | Production lead | Plan and complete batches, ship finished goods | Manual deduction of parts, surprise shortages |

Expected scale: 3 to 10 users, one company, one store. Storekeepers and production leads often work on a phone or tablet on the floor, so receipts, stock lookup and batch completion must work on small screens.

## 4. Solution

A Next.js web app on an Express API backed by PostgreSQL. Every change to stock is an append-only movement, and on-hand quantity is always derived from movements, never typed in.

**Principles**

1. **Ledger, not counters.** Stock is the sum of movements, so every number can be explained and mistakes are corrected with a new entry.
2. **Lots give traceability.** Each receipt line creates a lot tied to its supplier. Batches consume the oldest lots first (FIFO), so supplier to batch to distributor tracing comes without extra data entry.
3. **One action closes a batch.** Enter good and scrap counts and the system deducts every component in one atomic step.
4. **Corrections are adjustments.** They carry a reason and a user and never edit history.
5. **Invite-only access** with three roles.

**Core loop**

1. Admin sets up suppliers, distributors, components, products and BOMs.
2. Store loads opening stock once, then records each delivery as a receipt.
3. Production creates a batch and sees whether stock covers it.
4. Production completes the batch with good and scrap counts. Parts deduct, finished goods increase.
5. Production records a shipment to a distributor against completed batches.
6. Anyone can trace a batch or a supplier forward to distributors and backward to suppliers.

## 5. Core entities

The distributor is a customer who buys finished products. Suppliers sell components. They are separate entities.

| Entity | What it represents | Key facts |
| --- | --- | --- |
| User | A person who can log in | Name, email, role, active flag |
| Supplier | Company that sells components | Name, contact details, active flag |
| Distributor | Company that receives finished products | Name, contact details, active flag |
| Component | A purchasable part | SKU, name, manufacturer and part number, unit, reorder level |
| Product | A finished item built on the custom PCB | SKU, name |
| BOM item | Quantity of one component one product needs | Product, component, quantity per unit |
| Receipt | One delivery from one supplier | Code, supplier, date, delivery reference, lines |
| Stock lot | Quantity from one receipt line, opening balance or adjustment still on the shelf | Component, supplier, received and remaining quantity |
| Stock movement | Append-only ledger row for component stock | Component, lot, signed quantity, type, user, time |
| Batch | One production run of a product | Code, product, planned, good and scrap quantity, status, BOM snapshot |
| Finished stock movement | Append-only ledger row for finished goods | Product, batch, signed quantity, type |
| Shipment | One delivery of finished goods to one distributor | Code, distributor, date, reference, lines of batch and quantity |

**Relationships:** a supplier has many receipts; a receipt line creates one lot; movements point to lots; a batch consumes lots through movements and produces finished stock; a shipment line draws finished stock from one batch.

## 6. Happy paths

**HP-1 Onboard the team**

1. The seeded admin logs in and is forced to set a new password.
2. Admin opens Users, creates a storekeeper and a production lead, and copies each temporary password (shown once).
3. Each person logs in and sets their own password.

**HP-2 Set up master data**

1. Admin or storekeeper adds suppliers, distributors and components.
2. Admin adds a product and defines its BOM (component and quantity per unit).

**HP-3 Load opening stock (once)**

1. Storekeeper uploads a CSV of counted quantities per component, reviews the preview, and confirms.
2. The system creates one opening lot per component and the matching ledger entries.

**HP-4 Receive a delivery**

1. Storekeeper picks the supplier, enters the delivery reference, and adds a line per component with quantity.
2. On save, each line becomes a lot and a ledger entry. On-hand quantities rise immediately.

**HP-5 Plan a batch**

1. Production creates a draft batch: product and planned quantity.
2. The requirements view shows needed, on hand and shortfall for every component.
3. If all components are covered, production proceeds with the build.

**HP-6 Complete a batch**

1. Production enters good and scrap counts.
2. The system deducts good plus scrap units worth of components, oldest lots first, and adds the good units to finished stock.
3. The batch becomes COMPLETED and cannot be completed again.

**HP-7 Ship to a distributor**

1. Production picks a distributor and adds lines of completed batch and quantity.
2. On save, finished stock for those batches falls and the shipment code is issued.

**HP-8 Trace**

1. Open a batch to see the lots (and suppliers) it consumed and the distributors that received it.
2. Open a supplier to see which batches used its parts and where those products went.

**HP-9 Spot a shortage early**

1. The dashboard lists components at or below their reorder level so the storekeeper can order before a build stops.

## 7. Edge cases

| ID | Scenario | Expected behaviour |
| --- | --- | --- |
| EC-01 | Batch needs more of a part than is on hand | Completion is rejected with a per-component shortfall list. Nothing is written. |
| EC-02 | Two batches complete at the same time and compete for the last parts | Transactions are serialized. The second may fail with insufficient stock, and serialization conflicts retry automatically. |
| EC-03 | Complete button double-clicked or request retried | The second request is rejected because the batch is no longer a draft. No double deduction. |
| EC-04 | Scrap in a build | Good plus scrap units worth of components are deducted. Only good units enter finished stock. |
| EC-05 | Total loss (good 0, scrap above 0) | Allowed. Parts deduct, no finished stock is added. |
| EC-06 | Good plus scrap exceeds the planned quantity | Allowed. Deduction follows the actual counts and the UI shows a warning. |
| EC-07 | BOM edited after a draft batch exists | The batch keeps its own BOM snapshot. New batches use the new BOM. |
| EC-08 | Product has no BOM | Batch creation is blocked. |
| EC-09 | One component shared by several products and drafts | No reservations in the MVP. Several drafts can look fine, and the shortage is caught at completion. |
| EC-10 | Short or partial delivery | Record what actually arrived. There is no PO matching in the MVP. |
| EC-11 | Receipt entered with a mistake | Receipts are immutable. Correct with adjustments carrying a reason and note. |
| EC-12 | Physical count differs from the system | Adjustment with a reason. Decreases consume the oldest lots first. |
| EC-13 | Decrease adjustment larger than on hand | Rejected. |
| EC-14 | Supplier, distributor or component deactivated | Hidden from pickers, history kept. A component with stock on hand or in an active BOM cannot be deactivated. |
| EC-15 | Duplicate SKU or duplicate supplier name | Rejected with a clear error. |
| EC-16 | Shipment quantity exceeds what remains of a batch | Rejected. |
| EC-17 | Shipping from a draft or cancelled batch | Rejected. |
| EC-18 | Wrong good or scrap counts entered at completion | MVP: fix with adjustments. Admin batch reversal is planned for the next phase. |
| EC-19 | Distributor returns units | Not modelled in the MVP. Record as a finished-goods increase with a note. |
| EC-20 | Last active admin is deactivated or demoted | Blocked. |
| EC-21 | User deactivated while logged in | Their next request fails immediately. |
| EC-22 | Forgotten password | Admin resets it and the new temporary password is shown once. |
| EC-23 | Opening balance imported twice | Blocked for any component that already has movements. |
| EC-24 | Connection drops during a save | Saves are atomic. The UI refetches before offering a retry. |
| EC-25 | Two users edit the same master record | Last write wins in the MVP. The record shows its last updated time. |

## 8. MVP scope

| Area | Included |
| --- | --- |
| Access | Seeded first admin, login, forced password change, three roles, user management with temporary passwords |
| Master data | Suppliers, distributors, components, products, BOM per product |
| Inventory | Opening balance import, receipts that create lots, stock views by component and lot, adjustments with reasons, low-stock flag |
| Production | Draft batches with BOM snapshot, requirements check, completion with good and scrap counts, cancel a draft |
| Distribution | Shipments with batch lines, finished stock by product and batch, finished-goods adjustments |
| Traceability | Batch trace (lots, suppliers, shipments, distributors) and supplier trace |
| Dashboard | Low-stock list, open draft batches, recent receipts and shipments |
| Platform | Who and when on every transaction, health endpoint, nightly database backup, CI |

## 9. Out of scope

| Item | Planned phase |
| --- | --- |
| Admin batch reversal and receipt voiding | Phase 2 (high priority) |
| Purchase orders and PO matching | Phase 2 |
| Supplier prices, costing, landed cost | Phase 2 |
| Barcode or QR scanning of reels and bins | Phase 2 |
| Incoming inspection, quarantine, QC results | Phase 2 |
| Returns and RMA from distributors | Phase 2 |
| BOM versioning, engineering change control, alternate parts | Phase 2 |
| Forgot-password and invite by email, notifications | Phase 2 |
| Serial number per board | Phase 3 |
| Multiple warehouses and bins | Phase 3 |
| Reservations, MRP and auto-reorder | Phase 3 |
| Accounting and supplier API integrations | Phase 3 |
| Multi-company, approval workflows, offline mode, native mobile app | Phase 3 |

## 10. Assumptions, risks, dependencies

**Assumptions:** one company and one physical store; quantities are whole numbers; up to 5,000 components, 50 products and 10 users; reliable internet at the site; English interface.

**Dependencies:** a server with PostgreSQL and a fixed address, the company's component list, BOMs and counted opening stock, and a named pilot storekeeper and production lead.

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Wrong counts destroy trust and people go back to spreadsheets | High | Counted opening import, weekly spot checks in the pilot, every adjustment logged with a reason |
| Data entry is slower than the old way | High | Keyboard-friendly forms, CSV import, receipts in under a minute, test with the real storekeeper early |
| Scrap and rework make BOM-based deduction inaccurate | Medium | Operators enter good and scrap counts, adjustments for the rest, weekly variance review |
| Messy master data (duplicate SKUs, unclear part numbers) | Medium | Unique SKU rule, clean the component list before import |
| One developer and scope creep | Medium | Fixed MVP list, out-of-scope table, phase gates |
| Concurrent completions fight over the last parts | Low | Serializable transactions with retry |
| Server or data loss | High | Nightly backups and a restore test before the pilot |

## 11. Open questions

- [ ] Does scrap need a reason code per batch, or is one number enough?
- [ ] Is batch-level traceability enough, or do they need a serial number per board?
- [ ] Are parts counted in pieces even when bought on reels or cut tape?
- [ ] Is stock held in one place or in bins and shelves that must be tracked?
- [ ] Do distributors return defective units, and what happens to them?
- [ ] Who owns BOM changes: engineering or the admin?
- [ ] What defines low stock: a fixed reorder level per component or lead-time based?
- [ ] Is there a domain name for the server, or does the pilot start on a public IP?
- [ ] Is there an off-server location for database backups?

## 12. Release plan

Estimates assume one developer working full time. Adjust to real availability.

| Milestone | Scope | Exit criteria | Estimate |
| --- | --- | --- | --- |
| M0 Foundation | Monorepo, database, Prisma schema, seeded admin, auth, user management, CI | Admin logs in and creates users | Week 1 |
| M1 Master data | Suppliers, distributors, components, products, BOM | CRUD with validation and role checks | Week 2 |
| M2 Inventory | Opening balance, receipts and lots, stock views, adjustments | Stock reconciles with the ledger | Week 3 |
| M3 Production | Draft batches, requirements, completion, cancel | Completion tested including concurrency | Week 4 |
| M4 Distribution and trace | Shipments, finished stock, traces, dashboard | Trace answers in under a minute | Week 5 |
| M5 Pilot | Deploy, backups, import real data, train users, fix issues | Section 2 metrics on track | Weeks 6 to 7 |
