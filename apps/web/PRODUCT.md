# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three roles, all internal staff of a single electronics manufacturer. Access is
invite-only — there is no registration, and an admin creates every account.

- **Storekeeper (`STORE`)** — the primary user. Logs each physical bag, carton
  or reel into inventory as it arrives, often standing with the bag in hand and
  a supplier's note beside it. Maintains the component catalogue behind it.
- **Production lead (`PRODUCTION`)** — starts a production run by choosing the
  exact bags each BOM line will draw from, then closes out sub-batches as units
  come off the line. Reads stock but never adds to it.
- **Administrator (`ADMIN`)** — everything above, plus user management.

Both store and production work from **either a phone or a desktop**, so no
screen size is the exception: the layout must stay usable and complete at every
width rather than degrading to a cramped fallback.

## Product Purpose

Track electronic components from the manufacturer and supplier they came from,
through assembly, to the finished unit — so that two questions are answerable
from recorded fact rather than inference:

1. Given a finished unit, exactly which bag did each of its components come from?
2. Given a bad bag, exactly which units contain it?

Success is answering the second question in one query during a recall, with no
guesswork about which parts went where.

## Positioning

**Provenance is recorded, not inferred.** The usual approach allocates stock
FIFO and reconstructs history from allocation order, which only *approximates*
which bag fed which unit. Here the operator names the exact bags a run draws
from, and closing a sub-batch writes an immutable snapshot of bag-to-component.
A recall reads rows that were written at the time, so two bags of the same part
used in the same run affect provably disjoint sets of units.

The unit of inventory is therefore the **physical bag**, not a quantity. Each
one gets a printed code (`CB-2026-0042`) at intake that is its only identity for
the rest of its life.

## Operating Context

- **Intake happens with the bag in hand.** The person counting must never be
  sent to a master-data screen mid-count, which is why manufacturer and supplier
  accept a typed name that creates the entity on the spot.
- **Codes move onto physical objects.** Saving an intake prints a label on an
  **ordinary A4/Letter printer** that is taped to the bag. Minted codes:
  `CB-YYYY-NNNN` for a bag, `PB-YYYY-NNNN-A` for a block of finished units.
- **A bag running dry is a routine event, not an error.** It forces a sub-batch
  close-out before a swap, which is what keeps each block's provenance
  unambiguous.
- **One ID is shared by every unit in a sub-batch.** Units are not individually
  serialised.

## Capabilities and Constraints

**Scope is two flows plus the master data they need**: add to inventory, and run
a production batch. Shipments, shipment lines, distributors and the delivery
wrapper were deliberately removed — their absence is the design, not a gap.

- **Manufacturer is optional.** It is not always known at intake. Supplier is
  optional too; only the component and quantity are required.
- **The ledger is append-only.** `ComponentMovement` and `FinishedMovement`
  reject UPDATE and DELETE at the database level; corrections are new rows.
  Quantities are whole numbers.
- **Auth is one 12-hour session cookie**, no refresh token. Role and active
  status are read from the database on every request, so a change applies to
  the next request.
- `apps/api` and `apps/web` deploy separately and share only `@erp/contracts`;
  neither imports the other.
- Terminology that must stay consistent: a **bag** is one physical container; a
  **component** is a type and value; a **sub-batch** is a block of units sharing
  one ID; a **run** is a production batch.

## Brand Commitments

None. "Electronics ERP" is a placeholder and there is no existing logo, palette
or style guide to honour — the visual identity is open.

## Evidence on Hand

- `docs/` — PRD, FRD, System Design Document, API Contracts and Gaps. **Partly
  stale**: still describes FIFO allocation, a `Receipt` model, shipments and
  distributors, all of which contradict the built system. `CLAUDE.md` wins on
  conflict.
- `apps/api/prisma/seed-demo.ts` — a complete worked scenario (7 bags, a 4-line
  BOM, a run that exhausts a bag and swaps) used to walk the model end to end.
- `/design` — a live component reference page.
- No customers, testimonials, benchmarks, pricing or press exist. Future work
  must not invent any.

## Product Principles

1. **Record provenance, never infer it.** If a screen would have to guess which
   bag fed which unit, the data model is wrong, not the screen.
2. **The printed code is the product's spine.** It is how a physical object and
   a database row stay the same thing; it should be unmistakable everywhere it
   appears.
3. **Never block the count.** Intake is done under time pressure with hands
   full; missing master data is created inline, and unknown facts stay optional.
4. **Removed is not missing.** Shipments, distributors and deliveries were cut
   deliberately; do not reintroduce them to complete a pattern.
5. **Every width is a real width.** The same work happens on a phone on the
   floor and a desktop at a desk.

## Accessibility & Inclusion

No formal standard (WCAG level) has been established — **open decision**. The
confirmed requirement is full responsiveness across phone and desktop. Existing
practice to preserve: semantic controls over hand-rolled ones, visible focus
rings on every interactive element, and errors announced rather than only
coloured.
