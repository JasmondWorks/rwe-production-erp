# Electronics ERP - Gaps and Considerations

Dec 6, 2026 · @Obafemi Olorede

## 1. How to read this

The PRD, FRD, System Design and API Contracts define the MVP. This document lists what they leave out and what could still hurt the project: gaps in data, inventory, production, cost, security, operations and rollout, plus the decisions to settle early.

Each table row has a timing tag.

| Tag | Meaning |
| --- | --- |
| Before pilot | Settle or prepare before real data goes in, even though no feature is built |
| Phase 2 | Build after the pilot proves the core loop |
| Phase 3 | Build when the business needs the depth |

The last two sections give the phase roadmap and a decision log with a recommended default for each open decision.

## 2. Data and migration

| Gap | Why it matters | Suggested default | When |
| --- | --- | --- | --- |
| Opening stock count | The whole ledger rests on the first numbers. A bad count poisons every later report. | Freeze movements for one day, count every SKU, two-person sign-off, then run the opening balance import. | Before pilot |
| Master data cleanup | Duplicate SKUs and unclear part numbers make stock unreadable. | Agree a SKU naming format, merge duplicates, record manufacturer and part number for every component. | Before pilot |
| Parallel run | Users trust a system only after it matches reality. | Run the spreadsheet and the system side by side for two weeks and reconcile daily. | Before pilot |
| CSV templates | Import errors waste the first day. | Ship ready templates for opening balance and BOM with a sample row. | Before pilot |
| BOM source | BOMs usually come from a design tool export. Typing them by hand invites mistakes. | MVP: manual entry. Add BOM CSV import after the pilot. | Phase 2 |
| Historical data | Importing old movements is slow and error-prone. | Start fresh from the opening balance. Keep the old spreadsheet read-only as an archive. | Decision |
| Retention and archiving | The ledger grows without bound. | About 100,000 rows a year is fine. Revisit archiving after five years. | Phase 3 |

## 3. Inventory depth

| Gap | Why it matters | Suggested default | When |
| --- | --- | --- | --- |
| Units and pack sizes | Parts arrive on reels or cut tape but are consumed by the piece. | Count everything in pieces. Add purchase unit conversion later. | Phase 2 |
| Lot attributes | Date code, moisture sensitivity level and RoHS status matter for quality and compliance. | Keep the free-text lot reference now. Add structured fields after the pilot. | Phase 2 |
| Quarantine and incoming inspection | Bad parts should not be usable until checked. | Add a HELD lot status that blocks consumption until released. | Phase 2 |
| Cycle counting | Periodic counts catch drift early. | A weekly spot-check list in the pilot, then a scheduled count workflow with a variance report. | Phase 2 |
| Alternate parts | Shortages are often solved by an approved substitute. | Store alternates per BOM line and let completion draw from them when the primary is short. | Phase 2 |
| Consumables | Solder, flux and packaging are used but not on the BOM. | Track only if counted. Otherwise treat as overhead and adjust periodically. | Decision |
| Storage locations | Finding parts costs time. | A free-text shelf field on the component first, then proper locations and bins. | Phase 3 |
| Reservations | Two drafts can promise the same parts. | The requirements check is advisory in the MVP. Reservations come with MRP. | Phase 3 |
| Reorder logic | A fixed reorder level ignores lead time and usage. | Fixed level now. Lead-time and usage-based suggestions later. | Phase 3 |
| Obsolescence | Suppliers discontinue parts. | Record an end-of-life flag on a component and surface it on the dashboard. | Phase 3 |

## 4. Production

| Gap | Why it matters | Suggested default | When |
| --- | --- | --- | --- |
| Partial completion | A batch of 500 may be finished over several days. The MVP allows one completion per batch. | Split big runs into several batches. Revisit after the pilot. | Decision |
| Batch reversal | A wrong good or scrap count currently needs manual adjustments on both sides. | Admin-only reversal that writes mirror movements against the same lots. | Phase 2 (high) |
| Receipt voiding | A receipt entered against the wrong supplier cannot be undone. | Allow voiding only while none of its lots has been consumed. | Phase 2 (high) |
| Scrap reasons and yield | One scrap number hides why boards fail. | Reason codes per scrap entry and a yield report per product. | Phase 2 |
| Rework | Failed boards are often repaired and recovered. | A rework record that moves units from scrap back to good with the parts consumed. | Phase 2 |
| BOM versioning | Engineering changes alter BOMs. Batches already snapshot their BOM, but history of BOM changes is not kept. | Version BOMs with an effective date and a change note. | Phase 2 |
| Bare PCB and product revisions | The bare board is a purchased part and hardware revisions change what is built. | Model the PCB as a component in the BOM. Use a new product SKU per hardware revision. | Decision |
| Serial numbers and test results | Batch-level tracing cannot say which boards passed which tests. | Per-unit serials with pass or fail. The PCB test platform you are planning could supply these results. | Phase 3 |
| Work in progress stages | Large runs pass through placement, reflow, through-hole, test and packing. | Add stage tracking only if the company asks for it. | Phase 3 |
| Outsourced assembly | Parts may sit at a contract manufacturer. | A consignment location per partner. | Phase 3 |

## 5. Procurement and cost

| Gap | Why it matters | Suggested default | When |
| --- | --- | --- | --- |
| Unit cost capture | Costing later needs the price paid at receipt. Adding the column after go-live means a migration and missing history. | Add a nullable unit cost and currency to receipt lines now, hidden in the UI. | Decision |
| Purchase orders | Without a PO there is nothing to match deliveries against and no view of what is on order. | PO with expected quantities and dates, and a receipt that links to it. | Phase 2 |
| Supplier catalogue | Lead time, minimum order and price breaks drive what to order. | A supplier-component link with price, lead time and MOQ. | Phase 2 |
| Landed cost | Freight, customs and duties change real cost. | Allocate extra charges across receipt lines by value or weight. | Phase 2 |
| Currency | Parts are bought in foreign currency and sold in another. | Store currency and rate on each receipt, report in a base currency. | Phase 2 |
| Product cost and margin | The owner will ask what each product costs. | Batch cost from FIFO lot costs, divided by good units. | Phase 2 |
| Supplier quality | Late or bad deliveries should affect who you buy from. | On-time and reject rates per supplier from receipts and holds. | Phase 3 |
| Authorized sources | Counterfeit parts are a real risk in electronics. | An authorized-distributor flag on suppliers and a warning for unflagged ones. | Phase 2 |
| Sales and invoicing | Distributors will want prices, orders and invoices. | Keep outside the system until accounting integration is planned. | Phase 3 |

## 6. Security and compliance

| Gap | Why it matters | Suggested default | When |
| --- | --- | --- | --- |
| Audit log for master data | The ledger records transactions, but BOM, reorder level and user role changes leave no trace. | An audit table for updates to BOMs, components, users and roles with before and after values. | Phase 2 (high) |
| Encrypted backups | Backups hold supplier contacts and the company's BOMs. | Encrypt dumps before upload and restrict the bucket. | Before pilot |
| Secrets handling | A leaked JWT secret lets anyone sign in as admin. | Generate strong secrets, keep them out of git, and rotate if a laptop or server is lost. | Before pilot |
| BOM confidentiality | BOMs are intellectual property. | Limit data export and review who holds ADMIN. | Before pilot |
| Password reset and 2FA | Admin-only resets do not scale and passwords can leak. | Email-based reset and optional two-factor for admins. | Phase 2 |
| Session control | A lost device keeps its session until expiry. | Session list with revoke, and shorter lifetimes for admins. | Phase 2 |
| Approvals | A single user can adjust large quantities. | Require a second approver above a quantity threshold. | Phase 3 |
| Regulatory traceability | Markets may require RoHS, REACH or CE records and recall readiness. | Confirm which apply and attach the documents to lots and products. | Phase 3 |
| Dependency hygiene | Vulnerable packages become a breach. | Automated dependency updates and an audit step in CI. | Ongoing |

## 7. Operations

| Gap | Why it matters | Suggested default | When |
| --- | --- | --- | --- |
| Restore drills | A backup that has never been restored is a hope. | Restore into a scratch database before the pilot and each quarter. | Before pilot |
| Uptime monitoring | Nobody notices an outage until a build is blocked. | An external uptime check on /health with an alert to the owner. | Before pilot |
| Outage fallback | Power or internet will fail on the floor. | A paper fallback form and a rule for back-filling entries when service returns. | Before pilot |
| Safe releases | A migration can break production data. | Backup before every migrate deploy and a tested rollback to the previous image. | Before pilot |
| Support process | Users need to know who to call and how to report a bug. | One channel, one owner, a response target, and a bug template. | Before pilot |
| Documentation | The system outlives the memory of its builder. | A short user guide, a runbook for deploy, restore and admin reset, and a data dictionary. | Before pilot |
| Disk and database growth | A full disk stops the system. | Disk alert at 80% and a quarterly size review. | Before pilot |
| Server single point of failure | One instance means downtime on failure. | Instance snapshots plus off-site dumps. A managed database is the next step. | Phase 2 |
| Hardware | Typing SKUs on a phone is slow. | Tablets for the floor, and later barcode labels and a scanner. | Phase 2 |
| Notifications | Low stock should reach people, not just the dashboard. | Email or chat alert for low stock and failed backups. | Phase 2 |

## 8. Adoption and rollout

| Gap | Why it matters | Suggested default | When |
| --- | --- | --- | --- |
| Named champion | Tools die without someone who owns daily use. | One person on the floor owns adoption and reports problems. | Before pilot |
| Training | Three roles with different screens. | A 30 minute walkthrough per role and a one-page quick guide each. | Before pilot |
| Pilot scope | A full launch hides problems. | One product line, two weeks parallel run, daily reconciliation, success criteria from the PRD. | Before pilot |
| Working rules | Rules decide whether numbers stay right. | Receive every delivery the same day, complete batches the same shift, adjust only with a reason. | Before pilot |
| Who may adjust stock | Adjustments are the easiest way to hide errors. | STORE and ADMIN only, weekly review of all adjustments. | Decision |
| Retiring the spreadsheet | A parallel sheet forever means two truths. | Set a date after the pilot, make the sheet read-only, and announce it. | Before pilot |
| Feedback loop | The first month produces many small fixes. | A weekly 30 minute review and one prioritized list. | Before pilot |
| Commercial terms | Hosting, support and ownership are unclear if unwritten. | A short agreement covering scope, change requests, support window, who pays for hosting, data ownership and source code handover. | Before pilot |

## 9. Phase roadmap

| Phase | Theme | Contents |
| --- | --- | --- |
| MVP | Core loop and trust | Everything in the PRD MVP scope |
| Phase 2 | Control and accuracy | Batch reversal, receipt voiding, partial completion, audit log for master data, BOM CSV import, purchase orders with receipt matching, unit cost and landed cost, supplier catalogue, quarantine hold, scrap reasons and rework, returns, barcode labels and scanning, email reset and notifications |
| Phase 3 | Depth and integration | Serial numbers and test results, locations and bins, reservations and MRP, product costing and margins, WIP stages, supplier APIs, accounting export, approvals, custom roles, multi-warehouse |

Gate between phases: the pilot success metrics from the PRD hold for four consecutive weeks, and the Phase 2 list is re-ranked using what the pilot users actually struggled with.

## 10. Decision log

Open decisions to settle with the company, each with a recommended default so work is not blocked.

| # | Decision | Options | Recommended default | Needed by |
| --- | --- | --- | --- | --- |
| 1 | Partial batch completion | One completion per batch, or several | One completion. Split large runs into batches. Revisit after the pilot | Before M3 |
| 2 | Consumables such as solder and packaging | Put on BOMs, or treat as overhead | Track only what is actually counted. Otherwise adjust periodically | Before M1 data load |
| 3 | Bare PCB handling | Component in the BOM, or separate | Component in the BOM | Before M1 |
| 4 | Capture unit cost now | Add nullable cost fields, or add later | Add nullable unit cost and currency to receipt lines, hidden in the UI | Before M2 migration |
| 5 | Domain and TLS | Start on a bare IP, or buy a domain first | Buy a domain before the pilot and enable the Secure cookie | Before M5 |
| 6 | Who may adjust stock | Everyone, or STORE and ADMIN with review | STORE and ADMIN, weekly review of adjustments | Before M2 |
| 7 | SKU naming convention | Free-form, or structured | Structured, for example CATEGORY-VALUE-PACKAGE, agreed before import | Before M1 data load |
| 8 | Product revisions | A revision field, or a new SKU per revision | New SKU per hardware revision | Before M1 |
| 9 | Backup location | Same server, or object storage | Encrypted object storage off the server | Before M5 |
| 10 | Batch reversal timing | In the MVP, or Phase 2 | Phase 2, with manual adjustments as the pilot workaround | Before M3 |
