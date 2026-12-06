# Electronics ERP - FRD

Dec 6, 2026 · @Obafemi Olorede

## 1. Purpose, scope and conventions

This document states what the MVP must do, module by module. It follows the PRD. Request and response shapes live in the API Contracts document, and architecture in the System Design document.

**Conventions**

- Requirement IDs follow FR-\<MODULE>-\<nn>. Priority M means must have for the MVP, S means should have if time allows.
- Quantities are whole numbers. Timestamps are stored in UTC.
- System codes: R-YYYY-NNNN for receipts, B-YYYY-NNNN for batches, S-YYYY-NNNN for shipments.
- Active means isActive is true. Inactive records disappear from pickers but stay in history.
- Every transaction stores who created it and when.

**Glossary**

| Term | Meaning |
| --- | --- |
| Component | A purchasable part used on the PCB or in assembly |
| Lot | The remaining quantity from one receipt line, opening balance or increase adjustment |
| Movement | An append-only ledger row that changes stock by a signed quantity |
| On hand | Sum of remaining quantity across a component's lots, equal to the sum of its movements |
| BOM | The components and quantity per unit a product needs |
| Batch | One production run of a product |
| Good quantity | Finished units that passed and enter finished stock |
| Scrap quantity | Units that failed. Their components are consumed but no finished stock is added |
| Distributor | A customer who receives finished products |

## 2. Roles and permission matrix

Y means allowed. The API enforces every row, and the UI hides what a role cannot use.

| Action | ADMIN | STORE | PRODUCTION |
| --- | --- | --- | --- |
| Manage users | Y | - | - |
| View suppliers | Y | Y | - |
| Manage suppliers | Y | Y | - |
| View distributors | Y | Y | Y |
| Manage distributors | Y | Y | - |
| View components | Y | Y | Y |
| Manage components | Y | Y | - |
| View products and BOM | Y | Y | Y |
| Manage products and BOM | Y | - | - |
| Create and view receipts | Y | Y | - |
| View stock | Y | Y | Y |
| Component adjustments and opening balance | Y | Y | - |
| Finished goods adjustments | Y | - | Y |
| View batches | Y | Y | Y |
| Create, edit, cancel and complete batches | Y | - | Y |
| View shipments | Y | Y | Y |
| Create shipments | Y | - | Y |
| Traceability views | Y | Y | Y |
| Dashboard | Y | Y | Y |

## 3. Auth and user management

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-AUTH-01 | A seed script creates the first ADMIN from SEED\_ADMIN\_EMAIL and SEED\_ADMIN\_PASSWORD with mustChangePassword true. It does nothing if an admin already exists. | M |
| FR-AUTH-02 | Login takes email and password. On success it sets an httpOnly session cookie and returns the user. Inactive users cannot log in. Errors never reveal whether an email exists. | M |
| FR-AUTH-03 | Logout clears the session cookie. | M |
| FR-AUTH-04 | A me endpoint returns the current user, role and mustChangePassword flag. | M |
| FR-AUTH-05 | Change password requires the current password. The new password has at least 10 characters and differs from the current one. It clears mustChangePassword. | M |
| FR-AUTH-06 | While mustChangePassword is true, every endpoint except me, logout and change-password returns 403 PASSWORD\_CHANGE\_REQUIRED. | M |
| FR-AUTH-07 | Admin creates a user with name, email and role. The system generates a 14 character temporary password, returns it once, stores only its hash and sets mustChangePassword. | M |
| FR-AUTH-08 | Admin lists, views and updates users (name, role, active status). | M |
| FR-AUTH-09 | Admin resets a user's password. A new temporary password is returned once and mustChangePassword is set. | M |
| FR-AUTH-10 | The last active admin cannot be deactivated or demoted, and an admin cannot deactivate themselves. | M |
| FR-AUTH-11 | Role and active status are read from the database on every request, so changes apply immediately. | M |
| FR-AUTH-12 | Login is rate limited to 10 attempts per 15 minutes per IP and email. | M |
| FR-AUTH-13 | There is no public registration endpoint or page. | M |
| FR-AUTH-14 | Email is unique ignoring case and stored in lowercase. | M |

## 4. Master data: suppliers, distributors, components

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-MD-01 | A supplier has name (required, unique ignoring case), contact name, email, phone, address, notes and an active flag. | M |
| FR-MD-02 | A distributor has the same fields as a supplier. | M |
| FR-MD-03 | A component has SKU (required, unique, uppercase, immutable after creation), name, description, manufacturer, manufacturer part number, unit (default pcs), reorder level (default 0) and an active flag. | M |
| FR-MD-04 | List endpoints support search (q), active filter, pagination and sorting. | M |
| FR-MD-05 | Deactivate and reactivate happen through update. Suppliers and distributors can always be deactivated. A component cannot be deactivated while on hand is above 0 or it appears in the BOM of an active product. | M |
| FR-MD-06 | Inactive records cannot be chosen in new receipts, batches, shipments or BOMs, but stay visible in history and filters. | M |
| FR-MD-07 | No master record can be hard deleted in the MVP. | M |
| FR-MD-08 | The component list shows on hand and a low-stock flag, true when reorder level is above 0 and on hand is at or below it. | M |
| FR-MD-09 | Duplicates return 409 with DUPLICATE\_SKU or DUPLICATE\_NAME. | M |

## 5. Products and BOM

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-PRD-01 | A product has SKU (unique, immutable), name, description and an active flag. | M |
| FR-PRD-02 | A BOM is a set of component and quantity-per-unit pairs. A component appears once, quantity is a positive whole number, and only active components are allowed. | M |
| FR-PRD-03 | Setting a BOM replaces the whole list in one request. | M |
| FR-PRD-04 | BOM edits never change existing batches, because each batch holds its own snapshot. | M |
| FR-PRD-05 | Product detail shows the BOM with each component's on hand and the number of units currently buildable: the minimum over BOM lines of floor(on hand / quantity per unit). | M |
| FR-PRD-06 | A product cannot be deactivated while it has DRAFT batches. | M |
| FR-PRD-07 | A product with an empty BOM can exist but cannot be used for a batch. | M |

## 6. Goods receipts

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-RCV-01 | A receipt has a supplier, receivedAt (default now, not in the future), an optional delivery reference and note, and 1 to 200 lines. | M |
| FR-RCV-02 | A line has a component, a quantity above 0 and an optional lot reference such as a supplier lot or date code. A component appears once per receipt. | M |
| FR-RCV-03 | The supplier and all components must be active. | M |
| FR-RCV-04 | Saving is atomic. It creates the receipt, its lines, one lot per line (received and remaining equal the line quantity) and one RECEIPT movement per line. | M |
| FR-RCV-05 | The system issues the code R-YYYY-NNNN. Codes are unique, and gaps are acceptable. | M |
| FR-RCV-06 | Receipts are immutable. There is no edit or delete in the MVP. | M |
| FR-RCV-07 | Receipts can be listed by supplier, date range and a search on code or reference. Detail shows each line with its component and lot. | M |
| FR-RCV-08 | Only ADMIN and STORE can create or view receipts. | M |

## 7. Stock ledger and adjustments

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-STK-01 | On hand per component equals the sum of remaining quantity over its lots and the sum of its movements. On hand can never go below 0. | M |
| FR-STK-02 | The component stock list shows on hand, reorder level and a low flag, with search and a low-only filter. | M |
| FR-STK-03 | Component stock detail shows lots oldest first (supplier, received date, lot reference, remaining) and a paginated movement history (type, signed quantity, reference, user, time). | M |
| FR-STK-04 | An adjustment has component, direction (INCREASE or DECREASE), quantity above 0, reason (COUNT\_CORRECTION, DAMAGED, LOST, FOUND, OTHER) and a note. The note is required for OTHER and has at least 5 characters. | M |
| FR-STK-05 | An INCREASE creates a lot with source ADJUSTMENT and no supplier. A DECREASE consumes the oldest lots first and fails with INSUFFICIENT\_STOCK if on hand is lower. | M |
| FR-STK-06 | Opening balance loads up to 500 lines of component and quantity in one atomic request. It creates lots with source OPENING. It is rejected for any component that already has movements (OPENING\_BALANCE\_EXISTS), listing those components. | M |
| FR-STK-07 | Finished stock is shown per product with the remaining quantity of each batch (good minus shipped, plus or minus adjustments). | M |
| FR-STK-08 | A finished-goods adjustment has product, batch, direction, quantity, reason and note. A decrease cannot exceed the batch's remaining quantity. | M |
| FR-STK-09 | Ledger rows are append-only. No endpoint updates or deletes them, and the repository exposes only insert and read for movements. | M |
| FR-STK-10 | A script compares, per component, the sum of lot remaining quantity to the sum of movements and reports any difference. | S |

## 8. Production batches

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-BAT-01 | Create a draft with an active product that has a non-empty BOM, plannedQty above 0 and a note. The system issues B-YYYY-NNNN and snapshots the current BOM into the batch. | M |
| FR-BAT-02 | Planned quantity and note can be edited while the batch is DRAFT. A DRAFT batch can be cancelled with no stock effect. | M |
| FR-BAT-03 | The requirements view lists each snapshot line with required (quantity per unit times planned quantity), on hand, shortfall and an ok flag, plus an overall canBuild. It is advisory and reserves nothing. | M |
| FR-BAT-04 | Complete takes goodQty (0 or more), scrapQty (0 or more, default 0) and an optional note. Good plus scrap must be above 0. Units consumed equal good plus scrap. | M |
| FR-BAT-05 | Completion deducts quantity per unit times units consumed for every component, taking lots oldest first (received date, then creation time), with one BATCH\_USE movement per lot touched. | M |
| FR-BAT-06 | If any component is short, nothing is written. The response lists each short component with required, available and missing. | M |
| FR-BAT-07 | Completion adds goodQty to finished stock as BATCH\_OUTPUT when above 0, stores good and scrap, and sets COMPLETED with completedAt and completedBy. | M |
| FR-BAT-08 | Steps 05 to 07 run in one serializable transaction. Serialization conflicts are retried up to 3 times. | M |
| FR-BAT-09 | A batch can be completed only once. COMPLETED and CANCELLED batches are read-only. | M |
| FR-BAT-10 | Batch detail shows status, quantities, the BOM snapshot, components consumed with lot and supplier, and shipments of its output. | M |
| FR-BAT-11 | Batch lists filter by status, product, date range and code search. ADMIN and PRODUCTION create, edit, cancel and complete. All roles read. | M |
| FR-BAT-12 | Batch trace returns the components consumed grouped by lot (supplier, receipt code, quantity) and the shipments (distributor, quantity, date). | M |

## 9. Shipments and traceability

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-SHP-01 | A shipment has an active distributor, shippedAt (default now, not in the future), reference, note and 1 to 100 lines of batch and quantity. A batch appears once per shipment. | M |
| FR-SHP-02 | Each batch must be COMPLETED, and the line quantity cannot exceed that batch's remaining finished quantity. | M |
| FR-SHP-03 | Saving is atomic. It creates the shipment, its lines and a negative SHIPMENT finished movement per line, and issues S-YYYY-NNNN. | M |
| FR-SHP-04 | Shipments are immutable in the MVP. | M |
| FR-SHP-05 | Shipments list by distributor, date range, batch and code search, with a detail view. | M |
| FR-SHP-06 | Supplier trace returns the lots received from the supplier, the batches that consumed each lot with quantity, and the shipments and distributors of each batch. | M |
| FR-SHP-07 | Because a shipment line is per batch, the supplier to distributor link is at batch level. Every distributor that received a batch is potentially affected by any lot that batch consumed. The UI states this. | M |
| FR-SHP-08 | ADMIN and PRODUCTION create shipments. All roles read shipments and traces. | M |

## 10. Dashboard

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-DSH-01 | One summary request returns the low-stock count and the 10 components furthest below their reorder level. | M |
| FR-DSH-02 | The summary returns the number of DRAFT batches and the 5 most recent drafts. | M |
| FR-DSH-03 | The summary returns the 5 latest receipts and the 5 latest shipments. | M |
| FR-DSH-04 | The summary returns finished goods on hand per product. | M |
| FR-DSH-05 | All roles can view the dashboard. It loads in under 1 second for the expected data size. | M |

## 11. Business rules and status lifecycles

| ID | Rule |
| --- | --- |
| BR-01 | On hand never goes below 0, for components or finished goods. |
| BR-02 | The ledger is append-only. Corrections are new adjustment entries. |
| BR-03 | Lots are consumed oldest first by received date, ties broken by creation time. |
| BR-04 | Consumption uses the batch's BOM snapshot, never the live BOM. |
| BR-05 | Remaining finished quantity of a batch is good quantity minus shipped, plus or minus adjustments. |
| BR-06 | Codes are issued by the system from a per-year counter and are never reused. |
| BR-07 | New transactions can reference only active master records. |
| BR-08 | Every transaction stores its creator. |
| BR-09 | Quantities are whole numbers up to 1,000,000,000. |
| BR-10 | receivedAt and shippedAt cannot be in the future. |

**Batch lifecycle**

| From | Action | To | Who |
| --- | --- | --- | --- |
| (new) | Create | DRAFT | ADMIN, PRODUCTION |
| DRAFT | Edit | DRAFT | ADMIN, PRODUCTION |
| DRAFT | Complete | COMPLETED | ADMIN, PRODUCTION |
| DRAFT | Cancel | CANCELLED | ADMIN, PRODUCTION |
| COMPLETED | none | terminal | - |
| CANCELLED | none | terminal | - |

**User lifecycle:** created active with mustChangePassword true, then active after the first password change. ADMIN can deactivate and reactivate at any time, subject to FR-AUTH-10.

## 12. Edge case handling

Each row maps a PRD edge case to the system response and error code. Codes are listed in the API Contracts document.

| Case | System behaviour | Code | HTTP |
| --- | --- | --- | --- |
| Component short at completion | Reject, list shortages, write nothing | INSUFFICIENT\_STOCK | 409 |
| Completing a batch twice | Reject | BATCH\_NOT\_DRAFT | 409 |
| Concurrent transactions conflict after 3 retries | Reject, ask the user to retry | CONCURRENT\_UPDATE | 409 |
| Batch for a product with an empty BOM | Reject | BOM\_EMPTY | 409 |
| Inactive supplier, component, product or distributor referenced | Reject | INACTIVE\_REFERENCE | 409 |
| Shipping more than a batch has left | Reject | INSUFFICIENT\_FINISHED\_STOCK | 409 |
| Shipping a draft or cancelled batch | Reject | BATCH\_NOT\_COMPLETED | 409 |
| Opening balance for a component with movements | Reject, list components | OPENING\_BALANCE\_EXISTS | 409 |
| Duplicate SKU | Reject | DUPLICATE\_SKU | 409 |
| Duplicate supplier or distributor name | Reject | DUPLICATE\_NAME | 409 |
| Email already used | Reject | EMAIL\_TAKEN | 409 |
| Demoting or deactivating the last admin | Reject | LAST\_ADMIN | 409 |
| Deactivating a component with stock or in an active BOM | Reject | IN\_USE | 409 |
| Duplicate component or batch lines in one request | Reject with the offending line | VALIDATION\_ERROR | 400 |
| Date in the future | Reject | VALIDATION\_ERROR | 400 |
| Action before first password change | Reject | PASSWORD\_CHANGE\_REQUIRED | 403 |
| Too many login attempts | Reject | TOO\_MANY\_REQUESTS | 429 |

## 13. Acceptance criteria

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | A fresh database and seed variables | The seed script runs twice | One admin exists and the second run changes nothing |
| AC-02 | A user with mustChangePassword true | They call any module endpoint | They get 403 PASSWORD\_CHANGE\_REQUIRED until the password is changed |
| AC-03 | A STORE user | They try to create a batch | They get 403 FORBIDDEN |
| AC-04 | A receipt with 3 lines | It is saved | 3 lots and 3 RECEIPT movements exist and on hand rises by each quantity |
| AC-05 | A receipt line fails validation | The receipt is saved | Nothing is written, including the other lines |
| AC-06 | A component with lots of 100 (older) and 50 (newer) | A batch consumes 120 | The older lot drops to 0, the newer to 30, and two BATCH\_USE movements exist |
| AC-07 | A batch where one component is short by 5 | It is completed | 409 INSUFFICIENT\_STOCK lists that component with missing 5 and no stock changes |
| AC-08 | A batch with good 90 and scrap 10 | It is completed | Components for 100 units are deducted and finished stock rises by 90 |
| AC-09 | A completed batch | Complete is sent again | 409 BATCH\_NOT\_DRAFT and no further deduction |
| AC-10 | Two completions racing for the same last parts | Both run at once | One succeeds, the other gets INSUFFICIENT\_STOCK or retries and succeeds, and on hand is never negative |
| AC-11 | A batch with 90 finished units | A shipment of 100 is created | 409 INSUFFICIENT\_FINISHED\_STOCK |
| AC-12 | A supplier whose lots fed two batches shipped to two distributors | Supplier trace is requested | Both batches and both distributors appear with quantities |
| AC-13 | The only active admin | They are deactivated or demoted | 409 LAST\_ADMIN |
| AC-14 | A component with movements | Opening balance is posted for it | 409 OPENING\_BALANCE\_EXISTS |
