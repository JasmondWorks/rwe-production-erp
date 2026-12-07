# Electronics ERP - System Design Document

Dec 6, 2026 · @Obafemi Olorede

## 1. Introduction and architecture overview

The system is two deployable apps in one repository: a Next.js web app for the UI, and an Express API that owns all business logic and talks to PostgreSQL through Prisma. This document covers architecture, data model, key flows, and the functional and non-functional requirements for the backend and the frontend.

**Key decisions**

- Next.js is UI only. There are no Next.js API routes, so business rules live in one place.
- The browser calls only the web origin. Next.js rewrites /api/v1/\* to the Express API, so the session cookie is first-party and production needs no CORS setup.
- Stock is a ledger of movements over lots. On hand is derived, and supplier traceability comes from the lots.
- Every multi-row change runs in one database transaction, and stock-changing flows use Serializable isolation.
- Zod schemas validate every request at runtime and supply the TypeScript types.

**Architecture at a glance**

&#91;embedded content: architecture · browser, Next.js, Express, PostgreSQL\]

The browser only talks to the Next.js origin. Next.js forwards /api/v1 calls to Express, which owns validation, authorization and every transaction, and is the only component that reaches PostgreSQL.

## 2. Tech stack and repo structure

| Layer | Choice | Notes |
| --- | --- | --- |
| Runtime | Node.js 22 LTS, TypeScript strict | Same language across the repo |
| API framework | Express 5 | Async handlers, no extra framework |
| Validation | Zod | Request DTOs, env config, and response DTOs in tests |
| ORM and database | Prisma, PostgreSQL 16 | Migrations committed to the repo |
| Auth | JWT in an httpOnly cookie, argon2id hashing | No refresh token in the MVP |
| API hardening | helmet, express-rate-limit, cors (dev only) |  |
| Logging | pino and pino-http | JSON logs with request id |
| API tests | Vitest, Supertest, real Postgres in Docker |  |
| Web | Next.js App Router, React, Tailwind CSS | UI built from the existing component skill |
| Web data | Server components for first load, TanStack Query for mutations and cache |  |
| Web forms and tables | React Hook Form with the Zod resolver, TanStack Table | Forms reuse the API's request schemas |
| E2E tests | Playwright | Three core flows |
| Tooling | npm workspaces, ESLint, Prettier |  |
| Infra | Docker, docker compose locally, EC2 with a reverse proxy, GitHub Actions |  |

**Repository layout**

```
erp/
  apps/
    api/
      prisma/            schema.prisma, migrations/, seed.ts
      src/
        app.ts  server.ts  contracts.ts   (contracts re-exports DTOs for the web app)
        config/env.ts
        shared/
          db/prisma.ts  errors/  http/respond.ts  http/validate.ts
          middleware/  authenticate.ts authorize.ts passwordGate.ts errorHandler.ts rateLimit.ts
          utils/       codes.ts pagination.ts
        modules/
          auth/ users/ suppliers/ distributors/ components/ products/
          receipts/ stock/ batches/ shipments/ trace/ dashboard/ health/
      tests/ unit/ integration/
    web/
      src/
        app/          route groups: (public) (auth) (app)
        features/     one folder per module: api.ts hooks.ts columns.tsx components/
        components/   ui kit, layout, data-table, form fields
        lib/          api/ auth/ format.ts
        middleware.ts
  docker-compose.yml
  package.json        (workspaces)
  .github/workflows/
```

## 3. Backend architecture

Express 5 with TypeScript. Business logic lives in services. Each module is a vertical slice that owns its routes, controller, service, DTOs and repository. There is no base repository.

**Layer rules**

| Layer | Does | Never does |
| --- | --- | --- |
| routes | Declare paths and attach middleware: authenticate, authorize, validate | Contain logic |
| controller | Read validated input, call one service function, send the response | Call Prisma or hold business rules |
| service | Business rules, transactions, orchestration, throw AppError | Touch req or res |
| dtos | Zod schemas for params, query, body and responses, plus inferred types | Import services or repositories |
| repository | Prisma queries for that module's tables, each function takes an optional db client | Hold business rules or call other modules |

Cross-module calls go service to service. A module never imports another module's repository.

**Module template**

```
modules/components/
  components.routes.ts
  components.controller.ts
  components.service.ts
  components.repository.ts
  dtos/
    create-component.dto.ts
    update-component.dto.ts
    list-components.query.dto.ts
    component.response.dto.ts
    index.ts
```

**Middleware order:** requestId, pino-http, helmet, cors (dev only), JSON body parser with a 1 MB limit, rate limit on login, routes, notFound, errorHandler. Inside a protected route: authenticate, passwordGate, authorize(roles), validate(schemas), controller.

**Validation middleware.** Express 5 makes req.query read-only, so parsed values go to req.valid.

```ts
export const validate = (s: { params?: ZodTypeAny; query?: ZodTypeAny; body?: ZodTypeAny }) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const issues: { in: string; path: string; message: string }[] = [];
    req.valid = {};
    for (const key of ['params', 'query', 'body'] as const) {
      const schema = s[key];
      if (!schema) continue;
      const r = schema.safeParse(req[key]);
      if (r.success) req.valid[key] = r.data;
      else issues.push(...r.error.issues.map((i) => ({ in: key, path: i.path.join('.'), message: i.message })));
    }
    if (issues.length) return next(new ValidationError(issues));
    next();
  };
```

**One module, four layers**

```ts
// components.routes.ts
router.use(authenticate, passwordGate);
router.get('/', authorize('ADMIN', 'STORE', 'PRODUCTION'), validate({ query: listComponentsQuery }), controller.list);
router.post('/', authorize('ADMIN', 'STORE'), validate({ body: createComponentBody }), controller.create);

// components.controller.ts
export const create: RequestHandler = async (req, res) => {
  const data = await componentsService.create(req.valid.body as CreateComponentBody, req.user!);
  created(res, data);
};

// components.repository.ts  (plain functions, no base class)
export const componentsRepository = {
  findBySku: (sku: string, db: Db = prisma) => db.component.findUnique({ where: { sku } }),
  insert: (data: Prisma.ComponentCreateInput, db: Db = prisma) => db.component.create({ data }),
};

// components.service.ts
export const componentsService = {
  async create(input: CreateComponentBody, user: AuthUser) {
    if (await componentsRepository.findBySku(input.sku)) throw new ConflictError('DUPLICATE_SKU');
    return toComponentResponse(await componentsRepository.insert(input));
  },
};
```

**Transactions.** A service opens the transaction and passes tx to every repository call. `Db` is `PrismaClient | Prisma.TransactionClient`.

```ts
export async function withSerializableTx<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: 'Serializable', timeout: 10_000 });
    } catch (e) {
      const conflict = e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034';
      if (!conflict || attempt >= 3) throw conflict ? new ConflictError('CONCURRENT_UPDATE') : e;
      await sleep(50 * attempt + Math.random() * 50);
    }
  }
}
```

**Errors.** AppError carries code, HTTP status, message and details. Subclasses: ValidationError (400), UnauthenticatedError (401), ForbiddenError (403), NotFoundError (404), ConflictError (409). The error handler maps AppError to the error envelope, maps Prisma P2002 to a 409 and anything else to INTERNAL\_ERROR 500 without leaking the stack.

**Modules:** auth, users, suppliers, distributors, components, products, receipts, stock, batches, shipments, trace, dashboard, health.

## 4. Data model (Prisma schema)

Back-relation fields on User are included. All ids are UUIDs, all timestamps UTC.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  ADMIN
  STORE
  PRODUCTION
}
enum BatchStatus {
  DRAFT
  COMPLETED
  CANCELLED
}
enum LotSource {
  RECEIPT
  ADJUSTMENT
  OPENING
}
enum MovementType {
  RECEIPT
  BATCH_USE
  ADJUSTMENT
}
enum FinishedMovementType {
  BATCH_OUTPUT
  SHIPMENT
  ADJUSTMENT
}
enum AdjustmentReason {
  OPENING_BALANCE
  COUNT_CORRECTION
  DAMAGED
  LOST
  FOUND
  OTHER
}

model User {
  id                 String   @id @default(uuid())
  name               String
  email              String   @unique
  passwordHash       String
  role               Role
  isActive           Boolean  @default(true)
  mustChangePassword Boolean  @default(true)
  lastLoginAt        DateTime?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
  receipts           Receipt[]
  movements          StockMovement[]
  finishedMovements  FinishedStockMovement[]
  batchesCreated     Batch[]  @relation("BatchCreatedBy")
  batchesCompleted   Batch[]  @relation("BatchCompletedBy")
  shipments          Shipment[]
}

model Supplier {
  id          String   @id @default(uuid())
  name        String   @unique
  contactName String?
  email       String?
  phone       String?
  address     String?
  notes       String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  receipts    Receipt[]
  lots        StockLot[]
}

model Distributor {
  id          String   @id @default(uuid())
  name        String   @unique
  contactName String?
  email       String?
  phone       String?
  address     String?
  notes       String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  shipments   Shipment[]
}

model Component {
  id            String   @id @default(uuid())
  sku           String   @unique
  name          String
  description   String?
  manufacturer  String?
  mpn           String?
  unit          String   @default("pcs")
  reorderLevel  Int      @default(0)
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  bomItems      BomItem[]
  batchBomItems BatchBomItem[]
  receiptLines  ReceiptLine[]
  lots          StockLot[]
  movements     StockMovement[]
}

model Product {
  id          String   @id @default(uuid())
  sku         String   @unique
  name        String
  description String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  bomItems    BomItem[]
  batches     Batch[]
  finished    FinishedStockMovement[]
}

model BomItem {
  id          String    @id @default(uuid())
  productId   String
  componentId String
  qtyPerUnit  Int
  product     Product   @relation(fields: [productId], references: [id], onDelete: Cascade)
  component   Component @relation(fields: [componentId], references: [id])
  @@unique([productId, componentId])
}

model Receipt {
  id          String   @id @default(uuid())
  code        String   @unique
  supplierId  String
  receivedAt  DateTime
  reference   String?
  note        String?
  createdById String
  createdAt   DateTime @default(now())
  supplier    Supplier @relation(fields: [supplierId], references: [id])
  createdBy   User     @relation(fields: [createdById], references: [id])
  lines       ReceiptLine[]
  @@index([supplierId, receivedAt])
}

model ReceiptLine {
  id          String    @id @default(uuid())
  receiptId   String
  componentId String
  qty         Int
  lotRef      String?
  receipt     Receipt   @relation(fields: [receiptId], references: [id])
  component   Component @relation(fields: [componentId], references: [id])
  lot         StockLot?
  movements   StockMovement[]
  @@unique([receiptId, componentId])
}

model StockLot {
  id            String    @id @default(uuid())
  componentId   String
  supplierId    String?
  receiptLineId String?   @unique
  source        LotSource
  qtyReceived   Int
  qtyRemaining  Int
  lotRef        String?
  receivedAt    DateTime
  createdAt     DateTime  @default(now())
  component     Component @relation(fields: [componentId], references: [id])
  supplier      Supplier? @relation(fields: [supplierId], references: [id])
  receiptLine   ReceiptLine? @relation(fields: [receiptLineId], references: [id])
  movements     StockMovement[]
  @@index([componentId, receivedAt, createdAt])
}

model StockMovement {
  id            String           @id @default(uuid())
  componentId   String
  lotId         String
  qty           Int
  type          MovementType
  batchId       String?
  receiptLineId String?
  reason        AdjustmentReason?
  note          String?
  createdById   String
  createdAt     DateTime         @default(now())
  component     Component        @relation(fields: [componentId], references: [id])
  lot           StockLot         @relation(fields: [lotId], references: [id])
  batch         Batch?           @relation(fields: [batchId], references: [id])
  receiptLine   ReceiptLine?     @relation(fields: [receiptLineId], references: [id])
  createdBy     User             @relation(fields: [createdById], references: [id])
  @@index([componentId, createdAt])
  @@index([batchId])
  @@index([lotId])
}

model Batch {
  id            String      @id @default(uuid())
  code          String      @unique
  productId     String
  status        BatchStatus @default(DRAFT)
  plannedQty    Int
  goodQty       Int?
  scrapQty      Int?
  note          String?
  createdById   String
  completedById String?
  createdAt     DateTime    @default(now())
  completedAt   DateTime?
  cancelledAt   DateTime?
  product       Product     @relation(fields: [productId], references: [id])
  createdBy     User        @relation("BatchCreatedBy", fields: [createdById], references: [id])
  completedBy   User?       @relation("BatchCompletedBy", fields: [completedById], references: [id])
  bomItems      BatchBomItem[]
  movements     StockMovement[]
  finished      FinishedStockMovement[]
  shipmentLines ShipmentLine[]
  @@index([status, createdAt])
  @@index([productId])
}

model BatchBomItem {
  id          String    @id @default(uuid())
  batchId     String
  componentId String
  qtyPerUnit  Int
  batch       Batch     @relation(fields: [batchId], references: [id], onDelete: Cascade)
  component   Component @relation(fields: [componentId], references: [id])
  @@unique([batchId, componentId])
}

model FinishedStockMovement {
  id             String               @id @default(uuid())
  productId      String
  batchId        String
  qty            Int
  type           FinishedMovementType
  shipmentLineId String?              @unique
  reason         AdjustmentReason?
  note           String?
  createdById    String
  createdAt      DateTime             @default(now())
  product        Product              @relation(fields: [productId], references: [id])
  batch          Batch                @relation(fields: [batchId], references: [id])
  shipmentLine   ShipmentLine?        @relation(fields: [shipmentLineId], references: [id])
  createdBy      User                 @relation(fields: [createdById], references: [id])
  @@index([batchId])
  @@index([productId])
}

model Shipment {
  id            String      @id @default(uuid())
  code          String      @unique
  distributorId String
  shippedAt     DateTime
  reference     String?
  note          String?
  createdById   String
  createdAt     DateTime    @default(now())
  distributor   Distributor @relation(fields: [distributorId], references: [id])
  createdBy     User        @relation(fields: [createdById], references: [id])
  lines         ShipmentLine[]
  @@index([distributorId, shippedAt])
}

model ShipmentLine {
  id          String   @id @default(uuid())
  shipmentId  String
  batchId     String
  qty         Int
  shipment    Shipment @relation(fields: [shipmentId], references: [id])
  batch       Batch    @relation(fields: [batchId], references: [id])
  movement    FinishedStockMovement?
  @@unique([shipmentId, batchId])
}

model Counter {
  key   String @id
  value Int
}
```

**Constraints added in the first migration as raw SQL**

- CHECK on StockLot: qtyRemaining >= 0 and qtyRemaining <= qtyReceived.
- CHECK on StockMovement and FinishedStockMovement: qty <> 0.
- Trigger on both movement tables that rejects UPDATE and DELETE.
- Partial index on StockLot (componentId, receivedAt) where qtyRemaining > 0, used by FIFO allocation.

**Derived values (not stored):** on hand per component is the sum of lot qtyRemaining. Finished remaining per batch is the sum of its FinishedStockMovement quantities.

## 5. Key flows, transactions and concurrency

**Complete a batch** (the critical path)

```ts
withSerializableTx(async (tx) => {
  const batch = await batchesRepository.findWithSnapshot(id, tx);
  if (!batch) throw new NotFoundError();
  if (batch.status !== 'DRAFT') throw new ConflictError('BATCH_NOT_DRAFT');
  const units = good + scrap;
  const needs = batch.bomItems.map((i) => ({ componentId: i.componentId, required: i.qtyPerUnit * units }));
  // FOR UPDATE, ordered by componentId, receivedAt, createdAt
  const lots = await stockService.lockOpenLots(tx, needs.map((n) => n.componentId));
  const shortages = findShortages(needs, lots);
  if (shortages.length) throw new ConflictError('INSUFFICIENT_STOCK', { shortages });
  const plan = allocateFifo(needs, lots); // [{ lotId, componentId, qty }]
  await stockService.consumeLots(tx, plan, { batchId: id, userId });
  if (good > 0) await stockService.addFinished(tx, { productId: batch.productId, batchId: id, qty: good, userId });
  return batchesRepository.markCompleted(id, { good, scrap, userId }, tx);
});
```

consumeLots runs a guarded update per lot (`UPDATE stock_lot SET qty_remaining = qty_remaining - $qty WHERE id = $id AND qty_remaining >= $qty`) and fails if no row changed. It then inserts one BATCH\_USE movement per lot.

**Create a receipt.** In one transaction: check the supplier and components are active, issue the code, insert the receipt and lines, insert one lot per line, insert one RECEIPT movement per line.

**Create a shipment.** In one serializable transaction: load each batch, require status COMPLETED, compute remaining as the sum of that batch's finished movements, reject a line that exceeds it, insert the shipment, lines and negative SHIPMENT movements, and issue the code.

**Adjustments.** An increase creates a lot (source ADJUSTMENT) and a movement. A decrease allocates oldest lots first, exactly like batch consumption, and rejects if on hand is lower. Opening balance is a bulk increase with source OPENING, guarded by a check that each component has no movements.

**Code issuing.** Inside the same transaction: `INSERT INTO counter (key, value) VALUES ($key, 1) ON CONFLICT (key) DO UPDATE SET value = counter.value + 1 RETURNING value`, where key looks like RECEIPT-2026. The code is the prefix, the year and the value padded to 4 digits. A rollback also undoes the counter, so codes stay gapless in practice.

**Concurrency.** Stock-changing flows run at Serializable isolation. Postgres aborts conflicting transactions with 40001, Prisma reports P2034, and withSerializableTx retries up to 3 times before returning CONCURRENT\_UPDATE. Locking lots in a fixed order avoids deadlocks.

**Invariants**

| Invariant | Enforced by |
| --- | --- |
| Lot remaining is between 0 and received | CHECK constraint and the guarded update |
| Per component, the sum of lot remaining equals the sum of movements | Single-transaction writes and the check:stock script |
| A batch's finished remaining is never negative | Check inside the serializable transaction |
| The ledger is append-only | Repositories expose insert and read only, plus a database trigger rejecting UPDATE and DELETE |
| A batch completes once | Status check inside the serializable transaction |

## 6. Auth and security design

| Area | Design |
| --- | --- |
| Session | JWT (HS256) with sub, iat and exp, stored in the cookie erp\_session. Flags: httpOnly, Secure in production, SameSite=Lax, path /, 12 hour lifetime. No refresh token in the MVP, the user logs in again. |
| Per-request check | authenticate verifies the JWT, loads the user (id, role, isActive, mustChangePassword) from the database, rejects missing or inactive users with 401, and attaches req.user. Role changes and deactivation apply on the next request. |
| Password gate | While mustChangePassword is true, only me, logout and change-password are reachable. Everything else returns 403 PASSWORD\_CHANGE\_REQUIRED. |
| Authorization | authorize(...roles) per route using the matrix in the FRD. The permission map lives in one file so a change is one edit. |
| Passwords | argon2id hashes. Minimum length 10. Temporary passwords are 14 characters from an unambiguous alphabet generated with crypto.randomInt, shown once and never logged. |
| Login protection | express-rate-limit at 10 attempts per 15 minutes per IP and email. Identical error for unknown email and wrong password. |
| CSRF | SameSite=Lax cookie, same-origin proxy, JSON-only mutation endpoints (415 for other content types) and an Origin header check on non-GET requests against WEB\_ORIGIN. |
| Input safety | Zod validation on every input, strict body schemas that reject unknown keys, and no request body passed to Prisma without mapping (no mass assignment). |
| Transport and headers | TLS at the reverse proxy when a domain exists, helmet defaults, request body limit 1 MB. |
| Secrets | Environment variables only, validated at boot. JWT\_SECRET at least 32 random characters. |
| Logging | No passwords, tokens or cookies in logs. Request id and user id on every line. |
| Audit | Every transaction row stores createdById and createdAt. Ledger rows are append-only. |

## 7. Backend functional requirements

| ID | Requirement | Pri |
| --- | --- | --- |
| BFR-01 | The API serves all routes under /api/v1, grouped by module as listed in the API Contracts. | M |
| BFR-02 | Every route that takes input validates params, query and body with Zod before the controller runs. Body schemas reject unknown keys. | M |
| BFR-03 | Every protected route runs authenticate, passwordGate, then authorize. | M |
| BFR-04 | Controllers hold no business logic or Prisma calls. Services use no Express types. Repositories hold no business rules. | M |
| BFR-05 | There is no base repository. Each module owns its own repository functions, and each function accepts an optional db client. | M |
| BFR-06 | Multi-row writes run in a single transaction opened by the service and passed to repositories. | M |
| BFR-07 | Receipts, batch completion, shipments, adjustments and opening balance run at Serializable isolation with up to 3 retries. | M |
| BFR-08 | All successes use the standard envelope and all failures map to the error code catalog. | M |
| BFR-09 | List endpoints paginate (default 20, maximum 100) and return page metadata. | M |
| BFR-10 | R-, B- and S- codes are issued from the Counter table inside the writing transaction. | M |
| BFR-11 | A seed script creates the first admin. A check:stock script verifies the lot and movement invariant. | M |
| BFR-12 | GET /health reports that the process is up and that the database answers a trivial query. | M |
| BFR-13 | Environment variables are validated with Zod at boot, and the process exits on invalid configuration. | M |
| BFR-14 | Prisma migrations are committed and applied with migrate deploy on release. | M |
| BFR-15 | An OpenAPI document is generated from the Zod DTOs and served at /api/docs outside production. | S |

## 8. Backend non-functional requirements

Sizing assumption: 10 users, 5,000 components, 50 products, about 100,000 ledger rows per year.

| Category | Requirement | Target |
| --- | --- | --- |
| Performance | Read endpoints | p95 under 300 ms |
| Performance | Component list with on hand, 5,000 rows, paginated | Under 500 ms |
| Performance | Complete a batch with 50 BOM lines | Under 1 s |
| Performance | Save a receipt with 200 lines | Under 1.5 s |
| Data integrity | No negative stock and invariants hold under concurrent load | Verified by a test with 20 parallel completions |
| Availability | Business hours uptime, automatic restart, health check | 99% |
| Backup and recovery | Nightly pg\_dump, 14 daily and 8 weekly copies kept off the server | RPO 24 h, RTO 4 h, restore tested before the pilot and each quarter |
| Security | OWASP ASVS level 1 practices, dependency audit in CI | No high severity findings at release |
| Observability | JSON logs with request id and user id, errors logged with stack, slow query warning | Slow means over 500 ms |
| Maintainability | TypeScript strict, lint clean, migrations in version control | Coverage of service critical paths at 90% |
| Scalability | Stateless process, single instance is enough | Horizontal scale not required for the MVP |
| Time and locale | Store UTC, return ISO 8601, quantities as integers |  |
| Compatibility | Node.js 22 LTS, PostgreSQL 16 |  |

## 9. Frontend architecture

Next.js App Router with React and Tailwind. Server components load the first view of each page, client components handle forms and mutations. The UI is built from your existing component skill, and session handling comes from your auth skill. The integration points are below.

**Data flow**

- Server components call the API through serverApi(), which forwards the incoming session cookie to API\_INTERNAL\_URL.
- Client components call clientApi(), a thin fetch wrapper to the same-origin /api/v1 path (rewritten by Next.js to Express). It sends credentials, unwraps the envelope and throws a typed ApiError with code and field details.
- Mutations use TanStack Query. On success they invalidate the relevant queries and call router.refresh() so server-rendered data updates.
- Types and request schemas come from the standalone @erp/contracts package (packages/contracts), which both apps depend on and neither owns. Forms reuse the request schemas through the Zod resolver, so client and server validate identically.

**Auth integration points (for the auth skill)**

| Concern | Contract |
| --- | --- |
| Session cookie | erp\_session, set by Express, httpOnly, never read by JavaScript |
| Current user | GET /auth/me returns user, role and mustChangePassword |
| Route protection | middleware.ts redirects to /login when the cookie is absent. The (app) layout calls me, redirects to /login on 401 and to /change-password when mustChangePassword is true |
| Role guards | requireRole(...roles) in layouts and pages, and navigation filtered by role |
| Logout | POST /auth/logout then redirect to /login |

**Routes**

| Path | Purpose | Roles |
| --- | --- | --- |
| /login | Sign in | Public |
| /change-password | Forced or voluntary password change | Any signed-in user |
| / | Dashboard | All |
| /components, /components/\[id\] | List, create, edit, lots and history | All view, ADMIN and STORE manage |
| /suppliers | List and manage | ADMIN, STORE |
| /distributors | List and manage | All view, ADMIN and STORE manage |
| /products, /products/\[id\] | List, create, BOM editor, buildable units | All view, ADMIN manage |
| /receipts, /receipts/new, /receipts/\[id\] | Goods in | ADMIN, STORE |
| /stock, /stock/finished | Component and finished stock | All |
| /stock/adjust, /stock/opening-balance | Adjustments and import | ADMIN, STORE (finished adjustments: ADMIN, PRODUCTION) |
| /batches, /batches/new, /batches/\[id\] | Plan, complete, trace | All view, ADMIN and PRODUCTION act |
| /shipments, /shipments/new, /shipments/\[id\] | Ship to distributors | All view, ADMIN and PRODUCTION create |
| /trace | Batch and supplier tracing | All |
| /users | User administration | ADMIN |

**Error handling.** ApiError codes map to messages in one file. VALIDATION\_ERROR details map onto form fields, INSUFFICIENT\_STOCK renders the shortage list, 401 goes to /login, 403 shows a not-allowed page, and unexpected errors show a retry banner with the request id.

## 10. Frontend functional requirements

| ID | Requirement | Pri |
| --- | --- | --- |
| FFR-01 | Login page with email and password, inline error, and redirect to the page the user asked for. | M |
| FFR-02 | Change-password page. When mustChangePassword is true it is the only reachable page. | M |
| FFR-03 | App shell with navigation filtered by role and a user menu with logout. | M |
| FFR-04 | Every list page has search, API-driven filters, server pagination, sortable columns, a loading state, an empty state and an error state with retry. | M |
| FFR-05 | Every form validates with the same Zod request schema before submit, shows field errors inline, maps API field errors, and disables submit while pending. | M |
| FFR-06 | The components page shows on hand and a low-stock badge. Component detail shows lots (with supplier) and movement history. | M |
| FFR-07 | Product detail has a BOM editor (add, remove, change quantity, save as one request) and shows buildable units. | M |
| FFR-08 | Receipt form: supplier picker, delivery reference, dynamic lines with component search and quantity, and a review step before saving. | M |
| FFR-09 | Opening balance import: CSV upload (SKU and quantity), client-side parse, SKUs resolved to component ids from the component list, preview with per-row errors, submit only when all rows are valid. | M |
| FFR-10 | Adjustment form with direction, reason and note, showing current on hand and the resulting value. | M |
| FFR-11 | Batch page: create draft, requirements table with shortfalls highlighted and a can-build banner, complete dialog with good and scrap inputs, a summary of components that will be deducted, and a warning when the total exceeds the plan. | M |
| FFR-12 | An INSUFFICIENT\_STOCK response renders the shortage list inside the dialog. | M |
| FFR-13 | Shipment form: distributor picker and lines chosen from COMPLETED batches with remaining quantity shown and quantity capped. | M |
| FFR-14 | Trace page: search by batch code or supplier and show supplier, lots, batches, shipments and distributors, with the batch-level caveat text. | M |
| FFR-15 | Users page (ADMIN): list, create, edit role, deactivate, reset password. The temporary password appears once in a dialog with a copy button and a warning. | M |
| FFR-16 | Dashboard cards: low stock, draft batches, recent receipts and shipments, finished goods. | M |
| FFR-17 | Completing a batch, creating a shipment and decreasing stock require an explicit confirm step. | M |
| FFR-18 | Toasts for success and failure. 401 redirects to login and 403 shows a not-allowed page. | M |
| FFR-19 | Dates show in the user's local time zone and quantities use thousands separators. | M |
| FFR-20 | Print-friendly receipt and shipment detail pages. | S |

## 11. Frontend non-functional requirements

| Category | Requirement | Target |
| --- | --- | --- |
| Performance | Largest contentful paint on office Wi-Fi | Under 2.5 s |
| Performance | Lists paginated server-side, no list loads more than 100 rows | Always |
| Responsiveness | Desktop first, fully usable on tablet. Receipts, stock lookup and batch completion work on a phone. | Down to 360 px width |
| Accessibility | Labelled inputs, visible focus, keyboard-operable dialogs and tables, sufficient contrast | WCAG 2.1 AA for core flows |
| Browser support | Current versions of Chrome, Edge, Safari and Firefox |  |
| Security | No tokens in localStorage, output escaped by React, CSP header, no inline secrets in the bundle |  |
| Resilience | Failed requests keep user input, show a retry, and never auto-retry a mutation |  |
| Consistency | One component kit, one form pattern, one table pattern across modules | Enforced by shared components |
| Observability | Client errors reported with the API request id | Optional error tracker |
| Testing | Playwright covers login to receipt, batch completion, and shipment with trace | Runs in CI |
| Localization | English only, quantities as whole numbers, local time zone display |  |

## 12. Deployment, environments, CI/CD

**Environments**

| Environment | Setup |
| --- | --- |
| Local | docker compose runs Postgres. The API runs with tsx watch and the web app with next dev. |
| Production | One EC2 instance running Docker: a reverse proxy (Caddy, or nginx without a domain), the web container, the API container (internal network only) and Postgres with a mounted volume. A managed Postgres is the upgrade path. |

**Request path in production:** browser, reverse proxy, Next.js, rewrite of /api/v1/\* to http://api:4000, Express. Only the proxy port is public. With no custom domain, the app is reachable on the instance's public IP over HTTP, and the Secure cookie flag must be turned off until TLS exists (COOKIE\_SECURE=false). Adding a domain and TLS is the first hardening step.

**Environment variables**

| Variable | App | Purpose |
| --- | --- | --- |
| DATABASE\_URL | api | Postgres connection string |
| JWT\_SECRET | api | At least 32 random characters |
| COOKIE\_SECURE | api | true in production with TLS |
| WEB\_ORIGIN | api | Allowed origin for the CSRF origin check and dev CORS |
| SEED\_ADMIN\_EMAIL, SEED\_ADMIN\_PASSWORD | api | First admin, used once by the seed script |
| PORT, LOG\_LEVEL, NODE\_ENV | api | Runtime settings |
| API\_INTERNAL\_URL | web | Where Next.js forwards /api/v1 and where server components call the API |

**CI (GitHub Actions, every pull request):** install, lint, typecheck, run API tests against a Postgres service container, build both apps.

**CD (push to main):** build and tag images, SSH to the instance, pull, run `prisma migrate deploy`, restart containers, wait for /health, and roll back to the previous image tag if the health check fails.

**Backups:** a nightly cron runs pg\_dump, compresses it and uploads it to an object storage bucket, then prunes to 14 daily and 8 weekly copies. A restore into a scratch database is rehearsed before the pilot.

## 13. Testing, observability, key decisions

**Test strategy**

| Level | Scope | Tooling |
| --- | --- | --- |
| Unit | Pure logic: FIFO allocation, shortage detection, code formatting, DTO schemas | Vitest |
| Integration | Services and routes against a real Postgres: receipts, batch completion, shipments, adjustments, auth and roles | Vitest, Supertest, Docker Postgres |
| Concurrency | 20 parallel batch completions competing for the same lots. Assert no negative lots and invariants intact | Vitest with Promise.all |
| End to end | Login to receipt, batch completion with shortage then success, shipment and trace | Playwright |

**Must-have API tests:** each AC in the FRD, role denial for every route group, validation failure shape, rollback on partial failure, and double completion.

**Observability.** Structured JSON logs with request id and user id. A log line per request with status and duration, warnings for transactions that retry, and errors with stack. The check:stock script runs nightly and logs any invariant difference.

**Decision log**

| ID | Decision | Reason |
| --- | --- | --- |
| D-01 | Ledger of movements over lots, with on hand derived | Auditable, supports supplier traceability, corrections without editing history |
| D-02 | FIFO lot consumption | Gives batch to supplier traceability without extra data entry |
| D-03 | Separate Express API, Next.js as UI only | One home for business rules, clean role of each app |
| D-04 | Same-origin proxy through Next.js rewrites | First-party cookie, no CORS, works on a bare IP |
| D-05 | Serializable transactions with retry | Simple correctness for contended stock at this scale |
| D-06 | BOM snapshot on each batch | BOM edits cannot corrupt drafts in flight |
| D-07 | Whole-number quantities | Electronic components are counted in pieces |
| D-08 | One JWT in an httpOnly cookie, no refresh token | Simplest safe option for an internal tool |
| D-09 | No base repository, repository functions take an optional db client | Explicit per-module queries and easy transactions |
| D-10 | Shipment lines reference batches, not lots | Matches how goods are physically shipped. Supplier to distributor tracing is at batch level |
