# Electronics ERP - API Contracts

Dec 6, 2026 · @Obafemi Olorede

## 1. Conventions and shared schemas

These contracts are the source for the Zod DTOs in each module's dtos folder. Request schemas are enforced at runtime by the validate middleware. Response schemas document the shape and are also asserted in integration tests.

| Topic | Convention |
| --- | --- |
| Base URL | /api/v1, same origin through the Next.js proxy |
| Format | JSON in UTF-8. Mutations require Content-Type: application/json (otherwise 415) |
| Auth | httpOnly cookie erp\_session set by login. Roles are listed per endpoint |
| IDs | UUID strings |
| Dates | ISO 8601 UTC strings, for example 2026-12-06T09:30:00.000Z |
| Quantities | Whole numbers |
| Pagination | page (default 1) and limit (default 20, maximum 100). Lists return meta |
| Empty success | 204 with no body |
| Validation | Zod on params, query and body. Body schemas are strict and reject unknown keys |
| Defaults | Defaults live only in create schemas, so a PATCH never resets a field |

**Success envelope**

```json
{ "data": {}, "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 } }
```

`meta` appears only on paginated lists.

**Error envelope**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "in": "body", "path": "lines.0.qty", "message": "Number must be greater than 0" }],
    "requestId": "4f7c9a2e"
  }
}
```

**Shared schemas (shared/schemas.ts)**

```ts
import { z } from 'zod';

export const id = z.string().uuid();
export const idParam = z.object({ id });
export const dt = z.string().datetime();
export const qty = z.number().int().positive().max(1_000_000_000);
export const nonNegQty = z.number().int().min(0).max(1_000_000_000);
export const text = (max = 255) => z.string().trim().min(1).max(max);
export const optionalText = (max = 1000) => z.string().trim().max(max).optional();
export const sku = z.string().trim().toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9._-]{1,39}$/, 'Use 2 to 40 letters, digits, dot, dash or underscore');
export const email = z.string().trim().toLowerCase().email().max(255);
export const roleEnum = z.enum(['ADMIN', 'STORE', 'PRODUCTION']);
export const boolQuery = z.enum(['true', 'false']).transform((v) => v === 'true');
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const dateRangeQuery = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() });
export const sortDir = z.enum(['asc', 'desc']).default('asc');
export const notFuture = (d: Date) => d.getTime() <= Date.now() + 60_000; // 1 minute clock skew
export const uniqueBy = <T>(pick: (v: T) => string) => (a: T[]) => new Set(a.map(pick)).size === a.length;
export const nonEmptyObject = (v: object) => Object.keys(v).length > 0;
```

**Health:** GET /health, public, returns 200 `{ "data": { "status": "ok", "db": "up", "time": "..." } }`, or 503 when the database does not answer.

## 2. Auth and users

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | /auth/login | Public | body: loginBody | 200 user, sets cookie | 400, 401 INVALID\_CREDENTIALS, 403 ACCOUNT\_DISABLED, 429 |
| POST | /auth/logout | Any signed in | none | 204, clears cookie | 401 |
| GET | /auth/me | Any signed in | none | 200 user | 401 |
| POST | /auth/change-password | Any signed in | body: changePasswordBody | 204 | 400 INVALID\_CURRENT\_PASSWORD, 401 |
| GET | /users | ADMIN | query: listUsersQuery | 200 paged users | 401, 403 |
| POST | /users | ADMIN | body: createUserBody | 201 user and temporaryPassword | 400, 409 EMAIL\_TAKEN |
| GET | /users/:id | ADMIN | params: idParam | 200 user | 404 |
| PATCH | /users/:id | ADMIN | params, body: updateUserBody | 200 user | 400, 404, 409 LAST\_ADMIN |
| POST | /users/:id/reset-password | ADMIN | params: idParam | 200 temporaryPassword | 404 |

The temporary password is returned once and never again. Login, logout, me and change-password stay reachable while mustChangePassword is true. Every other route returns 403 PASSWORD\_CHANGE\_REQUIRED.

```ts
// modules/auth/dtos
export const loginBody = z.object({ email, password: z.string().min(1).max(200) }).strict();

export const changePasswordBody = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10).max(200),
}).strict().refine((v) => v.currentPassword !== v.newPassword, {
  path: ['newPassword'],
  message: 'New password must differ from the current one',
});

export const userResponse = z.object({
  id, name: z.string(), email: z.string(), role: roleEnum, isActive: z.boolean(),
  mustChangePassword: z.boolean(), lastLoginAt: dt.nullable(), createdAt: dt,
});

// modules/users/dtos
export const createUserBody = z.object({ name: text(120), email, role: roleEnum }).strict();

export const updateUserBody = z.object({
  name: text(120).optional(),
  role: roleEnum.optional(),
  isActive: z.boolean().optional(),
}).strict().refine(nonEmptyObject, 'At least one field is required');

export const listUsersQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  role: roleEnum.optional(),
  isActive: boolQuery.optional(),
});

export const createUserResponse = z.object({ user: userResponse, temporaryPassword: z.string() });
```

**Example: POST /auth/login, 200**

```json
{
  "data": {
    "user": {
      "id": "b6f1c0de-2b1a-4c1e-9d55-7a3c9e1f0a11",
      "name": "Store Lead",
      "email": "store@example.com",
      "role": "STORE",
      "isActive": true,
      "mustChangePassword": false,
      "lastLoginAt": "2026-12-06T09:30:00.000Z",
      "createdAt": "2026-11-20T10:00:00.000Z"
    }
  }
}
```

## 3. Suppliers and distributors

Both resources share the same shapes. Replace /suppliers with /distributors for the second set.

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /suppliers | ADMIN, STORE | query: listPartiesQuery | 200 paged | 401, 403 |
| POST | /suppliers | ADMIN, STORE | body: createSupplierBody | 201 supplier | 400, 409 DUPLICATE\_NAME |
| GET | /suppliers/:id | ADMIN, STORE | params: idParam | 200 supplier | 404 |
| PATCH | /suppliers/:id | ADMIN, STORE | params, body: updateSupplierBody | 200 supplier | 400, 404, 409 DUPLICATE\_NAME |
| GET | /suppliers/:id/trace | All | params: idParam | 200 supplierTraceResponse | 404 |
| GET | /distributors | All | query: listPartiesQuery | 200 paged | 401 |
| POST | /distributors | ADMIN, STORE | body: createDistributorBody | 201 distributor | 400, 409 DUPLICATE\_NAME |
| GET | /distributors/:id | All | params: idParam | 200 distributor | 404 |
| PATCH | /distributors/:id | ADMIN, STORE | params, body: updateDistributorBody | 200 distributor | 400, 404, 409 DUPLICATE\_NAME |

The supplier trace response is defined in section 9. Name uniqueness ignores case.

```ts
const partyFields = {
  name: text(160),
  contactName: optionalText(120),
  email: email.optional(),
  phone: z.string().trim().max(40).optional(),
  address: optionalText(300),
  notes: optionalText(1000),
};

export const createSupplierBody = z.object(partyFields).strict();

export const updateSupplierBody = z.object(partyFields).partial()
  .extend({ isActive: z.boolean().optional() })
  .strict().refine(nonEmptyObject, 'At least one field is required');

export const listPartiesQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  isActive: boolQuery.optional(),
  sort: z.enum(['name', 'createdAt']).default('name'),
  dir: sortDir,
});

export const partyResponse = z.object({
  id, name: z.string(), contactName: z.string().nullable(), email: z.string().nullable(),
  phone: z.string().nullable(), address: z.string().nullable(), notes: z.string().nullable(),
  isActive: z.boolean(), createdAt: dt, updatedAt: dt,
});

// Distributors reuse these shapes: createDistributorBody = createSupplierBody, and so on.
```

## 4. Components

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /components | All | query: listComponentsQuery | 200 paged components with onHand and isLow | 401 |
| POST | /components | ADMIN, STORE | body: createComponentBody | 201 component | 400, 409 DUPLICATE\_SKU |
| GET | /components/:id | All | params: idParam | 200 component | 404 |
| PATCH | /components/:id | ADMIN, STORE | params, body: updateComponentBody | 200 component | 400, 404, 409 IN\_USE when deactivating a component that has stock or is in an active BOM |

The SKU cannot be changed after creation, so it is absent from the update schema.

```ts
const componentBase = {
  name: text(160),
  description: optionalText(500),
  manufacturer: optionalText(120),
  mpn: optionalText(80),
  unit: z.string().trim().min(1).max(20),
  reorderLevel: nonNegQty,
};

export const createComponentBody = z.object({
  sku,
  ...componentBase,
  unit: componentBase.unit.default('pcs'),
  reorderLevel: componentBase.reorderLevel.default(0),
}).strict();

export const updateComponentBody = z.object(componentBase).partial()
  .extend({ isActive: z.boolean().optional() })
  .strict().refine(nonEmptyObject, 'At least one field is required');

export const listComponentsQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  isActive: boolQuery.optional(),
  lowStock: boolQuery.optional(),
  sort: z.enum(['sku', 'name', 'onHand', 'createdAt']).default('sku'),
  dir: sortDir,
});

export const componentResponse = z.object({
  id, sku: z.string(), name: z.string(),
  description: z.string().nullable(), manufacturer: z.string().nullable(), mpn: z.string().nullable(),
  unit: z.string(), reorderLevel: z.number(), isActive: z.boolean(),
  onHand: z.number(), isLow: z.boolean(), createdAt: dt, updatedAt: dt,
});
```

## 5. Products and BOM

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /products | All | query: listProductsQuery | 200 paged products | 401 |
| POST | /products | ADMIN | body: createProductBody | 201 product | 400, 409 DUPLICATE\_SKU |
| GET | /products/:id | All | params: idParam | 200 productDetailResponse (BOM and buildable units) | 404 |
| PATCH | /products/:id | ADMIN | params, body: updateProductBody | 200 product | 400, 404, 409 IN\_USE when deactivating a product with draft batches |
| PUT | /products/:id/bom | ADMIN | params, body: putBomBody | 200 productDetailResponse | 400, 404, 409 INACTIVE\_REFERENCE |

PUT replaces the whole BOM in one transaction. An empty items array clears it. Existing batches are not affected.

```ts
export const createProductBody = z.object({ sku, name: text(160), description: optionalText(500) }).strict();

export const updateProductBody = z.object({
  name: text(160).optional(),
  description: optionalText(500),
  isActive: z.boolean().optional(),
}).strict().refine(nonEmptyObject, 'At least one field is required');

export const listProductsQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  isActive: boolQuery.optional(),
});

export const putBomBody = z.object({
  items: z.array(z.object({ componentId: id, qtyPerUnit: qty }).strict()).max(500)
    .refine(uniqueBy((i) => i.componentId), 'A component can appear only once'),
}).strict();

export const productResponse = z.object({
  id, sku: z.string(), name: z.string(), description: z.string().nullable(),
  isActive: z.boolean(), createdAt: dt, updatedAt: dt,
});

export const productDetailResponse = productResponse.extend({
  bom: z.array(z.object({
    componentId: id, sku: z.string(), name: z.string(), qtyPerUnit: z.number(), onHand: z.number(),
  })),
  buildableUnits: z.number().nullable(), // null when the BOM is empty
});
```

## 6. Receipts

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /receipts | ADMIN, STORE | query: listReceiptsQuery | 200 paged receipts | 401, 403 |
| POST | /receipts | ADMIN, STORE | body: createReceiptBody | 201 receipt with lines and lot ids | 400, 404, 409 INACTIVE\_REFERENCE, 409 CONCURRENT\_UPDATE |
| GET | /receipts/:id | ADMIN, STORE | params: idParam | 200 receipt | 404 |

Receipts are immutable. There is no PATCH or DELETE.

```ts
export const createReceiptBody = z.object({
  supplierId: id,
  receivedAt: z.coerce.date().refine(notFuture, 'Cannot be in the future').optional(),
  reference: optionalText(80),
  note: optionalText(500),
  lines: z.array(z.object({ componentId: id, qty, lotRef: optionalText(80) }).strict())
    .min(1).max(200)
    .refine(uniqueBy((l) => l.componentId), 'A component can appear only once per receipt'),
}).strict();

export const listReceiptsQuery = pageQuery.merge(dateRangeQuery).extend({
  supplierId: id.optional(),
  q: z.string().trim().max(80).optional(), // code or reference
});

export const receiptResponse = z.object({
  id, code: z.string(),
  supplier: z.object({ id, name: z.string() }),
  receivedAt: dt, reference: z.string().nullable(), note: z.string().nullable(),
  createdBy: z.object({ id, name: z.string() }), createdAt: dt,
  lines: z.array(z.object({
    id, component: z.object({ id, sku: z.string(), name: z.string() }),
    qty: z.number(), lotRef: z.string().nullable(), lotId: id,
  })),
});
```

**Example request: POST /receipts**

```json
{
  "supplierId": "0f6d2a4c-71c8-4a0e-8e73-0d5b6d1c9a10",
  "reference": "DN-48213",
  "lines": [
    { "componentId": "7a1b3c55-0d9e-4f21-a8c4-3b2e9f10d6a2", "qty": 5000, "lotRef": "DC2448" },
    { "componentId": "c3e8f9a0-52b7-4d1c-9a66-1e0f7b4c2d93", "qty": 200 }
  ]
}
```

Response: 201 with `data` shaped as receiptResponse and a generated code such as R-2026-0007.

## 7. Stock

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /stock/components | All | query: stockListQuery | 200 paged stock rows | 401 |
| GET | /stock/components/:componentId | All | params: componentIdParam | 200 component stock with lots | 404 |
| GET | /stock/components/:componentId/movements | All | params, query: movementsQuery | 200 paged movements | 404 |
| POST | /stock/adjustments | ADMIN, STORE | body: adjustComponentBody | 201 movements created | 400, 404, 409 INSUFFICIENT\_STOCK |
| POST | /stock/opening-balance | ADMIN, STORE | body: openingBalanceBody | 201 count of lots created | 400, 404, 409 OPENING\_BALANCE\_EXISTS |
| GET | /stock/finished | All | query: pageQuery | 200 finished stock by product and batch | 401 |
| POST | /stock/finished/adjustments | ADMIN, PRODUCTION | body: adjustFinishedBody | 201 movement | 400, 404, 409 INSUFFICIENT\_FINISHED\_STOCK |

```ts
export const adjustmentReason = z.enum(['COUNT_CORRECTION', 'DAMAGED', 'LOST', 'FOUND', 'OTHER']);

const adjustmentCore = {
  direction: z.enum(['INCREASE', 'DECREASE']),
  qty,
  reason: adjustmentReason,
  note: z.string().trim().min(5).max(500).optional(),
};
const needsNote = (v: { reason: string; note?: string }) => v.reason !== 'OTHER' || !!v.note;
const noteRule = { path: ['note'], message: 'Note is required when reason is OTHER' };

export const adjustComponentBody = z.object({ componentId: id, ...adjustmentCore }).strict().refine(needsNote, noteRule);
export const adjustFinishedBody = z.object({ productId: id, batchId: id, ...adjustmentCore }).strict().refine(needsNote, noteRule);

export const openingBalanceBody = z.object({
  note: optionalText(500),
  lines: z.array(z.object({ componentId: id, qty }).strict()).min(1).max(500)
    .refine(uniqueBy((l) => l.componentId), 'A component can appear only once'),
}).strict();

export const componentIdParam = z.object({ componentId: id });

export const stockListQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  lowOnly: boolQuery.optional(),
  sort: z.enum(['sku', 'name', 'onHand']).default('sku'),
  dir: sortDir,
});

export const movementsQuery = pageQuery.merge(dateRangeQuery).extend({
  type: z.enum(['RECEIPT', 'BATCH_USE', 'ADJUSTMENT']).optional(),
});

export const stockRowResponse = z.object({
  componentId: id, sku: z.string(), name: z.string(), unit: z.string(),
  onHand: z.number(), reorderLevel: z.number(), isLow: z.boolean(),
});

export const componentStockResponse = z.object({
  component: stockRowResponse,
  lots: z.array(z.object({
    id, source: z.enum(['RECEIPT', 'ADJUSTMENT', 'OPENING']),
    supplier: z.object({ id, name: z.string() }).nullable(),
    receiptCode: z.string().nullable(), lotRef: z.string().nullable(),
    receivedAt: dt, qtyReceived: z.number(), qtyRemaining: z.number(),
  })), // oldest first
});

export const movementResponse = z.object({
  id, type: z.enum(['RECEIPT', 'BATCH_USE', 'ADJUSTMENT']), qty: z.number(), // signed
  lotId: id, batchCode: z.string().nullable(), receiptCode: z.string().nullable(),
  reason: z.string().nullable(), note: z.string().nullable(),
  createdBy: z.object({ id, name: z.string() }), createdAt: dt,
});

export const finishedStockResponse = z.object({
  productId: id, sku: z.string(), name: z.string(), onHand: z.number(),
  batches: z.array(z.object({ batchId: id, code: z.string(), remaining: z.number() })),
});
```

Opening balance conflict example (409): `details.components` lists each component that already has movements, with id and SKU.

## 8. Batches

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /batches | All | query: listBatchesQuery | 200 paged batches | 401 |
| POST | /batches | ADMIN, PRODUCTION | body: createBatchBody | 201 batch with BOM snapshot | 400, 404, 409 BOM\_EMPTY, 409 INACTIVE\_REFERENCE |
| GET | /batches/:id | All | params: idParam | 200 batchResponse | 404 |
| PATCH | /batches/:id | ADMIN, PRODUCTION | params, body: updateBatchBody | 200 batch | 400, 404, 409 BATCH\_NOT\_DRAFT |
| GET | /batches/:id/requirements | All | params: idParam | 200 requirementsResponse | 404 |
| POST | /batches/:id/complete | ADMIN, PRODUCTION | params, body: completeBatchBody | 200 batch | 400, 404, 409 BATCH\_NOT\_DRAFT, 409 INSUFFICIENT\_STOCK, 409 CONCURRENT\_UPDATE |
| POST | /batches/:id/cancel | ADMIN, PRODUCTION | params: idParam | 200 batch | 404, 409 BATCH\_NOT\_DRAFT |
| GET | /batches/:id/trace | All | params: idParam | 200 batchTraceResponse | 404 |

```ts
export const batchStatus = z.enum(['DRAFT', 'COMPLETED', 'CANCELLED']);

export const createBatchBody = z.object({ productId: id, plannedQty: qty, note: optionalText(500) }).strict();

export const updateBatchBody = z.object({
  plannedQty: qty.optional(),
  note: z.string().trim().max(500).nullable().optional(),
}).strict().refine(nonEmptyObject, 'At least one field is required');

export const completeBatchBody = z.object({
  goodQty: nonNegQty,
  scrapQty: nonNegQty.default(0),
  note: optionalText(500),
}).strict().refine((v) => v.goodQty + v.scrapQty > 0, { path: ['goodQty'], message: 'Enter at least one unit' });

export const listBatchesQuery = pageQuery.merge(dateRangeQuery).extend({
  status: batchStatus.optional(),
  productId: id.optional(),
  q: z.string().trim().max(40).optional(),
});

export const batchResponse = z.object({
  id, code: z.string(), status: batchStatus,
  product: z.object({ id, sku: z.string(), name: z.string() }),
  plannedQty: z.number(), goodQty: z.number().nullable(), scrapQty: z.number().nullable(),
  note: z.string().nullable(),
  bomSnapshot: z.array(z.object({ componentId: id, sku: z.string(), name: z.string(), qtyPerUnit: z.number() })),
  createdBy: z.object({ id, name: z.string() }), createdAt: dt,
  completedAt: dt.nullable(), cancelledAt: dt.nullable(),
});

export const requirementsResponse = z.object({
  batchId: id, plannedQty: z.number(), canBuild: z.boolean(),
  lines: z.array(z.object({
    componentId: id, sku: z.string(), name: z.string(), qtyPerUnit: z.number(),
    required: z.number(), onHand: z.number(), shortfall: z.number(), ok: z.boolean(),
  })),
});

export const batchTraceResponse = z.object({
  batch: z.object({
    id, code: z.string(), status: batchStatus, goodQty: z.number().nullable(),
    scrapQty: z.number().nullable(), completedAt: dt.nullable(),
    product: z.object({ id, sku: z.string(), name: z.string() }),
  }),
  consumption: z.array(z.object({
    component: z.object({ id, sku: z.string(), name: z.string() }),
    lotId: id, lotRef: z.string().nullable(), receiptCode: z.string().nullable(), receivedAt: dt,
    supplier: z.object({ id, name: z.string() }).nullable(), qty: z.number(),
  })),
  shipments: z.array(z.object({
    shipmentId: id, code: z.string(), shippedAt: dt, qty: z.number(),
    distributor: z.object({ id, name: z.string() }),
  })),
});
```

**Example request: POST /batches/:id/complete**

```json
{ "goodQty": 90, "scrapQty": 10 }
```

**Example error: 409 when parts are short**

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Not enough stock to complete this batch",
    "details": {
      "shortages": [
        { "componentId": "7a1b3c55-0d9e-4f21-a8c4-3b2e9f10d6a2", "sku": "RES-10K-0603", "required": 1000, "available": 940, "missing": 60 }
      ]
    },
    "requestId": "9d21b7c0"
  }
}
```

## 9. Shipments and supplier trace

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /shipments | All | query: listShipmentsQuery | 200 paged shipments | 401 |
| POST | /shipments | ADMIN, PRODUCTION | body: createShipmentBody | 201 shipment with lines | 400, 404, 409 INACTIVE\_REFERENCE, 409 BATCH\_NOT\_COMPLETED, 409 INSUFFICIENT\_FINISHED\_STOCK, 409 CONCURRENT\_UPDATE |
| GET | /shipments/:id | All | params: idParam | 200 shipment | 404 |
| GET | /suppliers/:id/trace | All | params: idParam | 200 supplierTraceResponse | 404 |

Shipments are immutable. Shipment lines reference batches, so the supplier to distributor link in the trace is at batch level: every distributor that received a batch is potentially affected by every lot that batch consumed.

```ts
export const createShipmentBody = z.object({
  distributorId: id,
  shippedAt: z.coerce.date().refine(notFuture, 'Cannot be in the future').optional(),
  reference: optionalText(80),
  note: optionalText(500),
  lines: z.array(z.object({ batchId: id, qty }).strict()).min(1).max(100)
    .refine(uniqueBy((l) => l.batchId), 'A batch can appear only once per shipment'),
}).strict();

export const listShipmentsQuery = pageQuery.merge(dateRangeQuery).extend({
  distributorId: id.optional(),
  batchId: id.optional(),
  q: z.string().trim().max(80).optional(), // code or reference
});

export const shipmentResponse = z.object({
  id, code: z.string(),
  distributor: z.object({ id, name: z.string() }),
  shippedAt: dt, reference: z.string().nullable(), note: z.string().nullable(),
  createdBy: z.object({ id, name: z.string() }), createdAt: dt,
  lines: z.array(z.object({
    id, batch: z.object({ id, code: z.string(), productName: z.string() }), qty: z.number(),
  })),
});

export const supplierTraceResponse = z.object({
  supplier: z.object({ id, name: z.string() }),
  lots: z.array(z.object({
    lotId: id, component: z.object({ id, sku: z.string(), name: z.string() }),
    receiptCode: z.string().nullable(), receivedAt: dt,
    qtyReceived: z.number(), qtyRemaining: z.number(),
    batches: z.array(z.object({
      batchId: id, code: z.string(), qtyUsed: z.number(),
      shipments: z.array(z.object({
        shipmentId: id, code: z.string(), qty: z.number(),
        distributor: z.object({ id, name: z.string() }),
      })),
    })),
  })),
});
```

## 10. Dashboard

| Method | Path | Roles | Validation | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | /dashboard/summary | All | none | 200 dashboardResponse | 401 |

```ts
export const dashboardResponse = z.object({
  lowStock: z.object({
    count: z.number(),
    items: z.array(z.object({
      componentId: id, sku: z.string(), name: z.string(), onHand: z.number(), reorderLevel: z.number(),
    })), // up to 10, furthest below reorder level first
  }),
  draftBatches: z.object({
    count: z.number(),
    items: z.array(z.object({
      id, code: z.string(), productName: z.string(), plannedQty: z.number(), createdAt: dt,
    })), // up to 5, newest first
  }),
  recentReceipts: z.array(z.object({
    id, code: z.string(), supplierName: z.string(), receivedAt: dt, lineCount: z.number(),
  })), // 5
  recentShipments: z.array(z.object({
    id, code: z.string(), distributorName: z.string(), shippedAt: dt, totalQty: z.number(),
  })), // 5
  finishedStock: z.array(z.object({ productId: id, sku: z.string(), name: z.string(), onHand: z.number() })),
});
```

## 11. Error code catalog

`details` is an array of `{ in, path, message }` for VALIDATION\_ERROR, and an object with context for the conflict codes.

| Code | HTTP | When |
| --- | --- | --- |
| VALIDATION\_ERROR | 400 | Params, query or body failed Zod validation |
| INVALID\_CURRENT\_PASSWORD | 400 | Current password is wrong on change-password |
| UNAUTHENTICATED | 401 | Missing, invalid or expired session, or the user is inactive |
| INVALID\_CREDENTIALS | 401 | Wrong email or password at login |
| FORBIDDEN | 403 | The role cannot perform this action |
| ACCOUNT\_DISABLED | 403 | Login attempted by an inactive user |
| PASSWORD\_CHANGE\_REQUIRED | 403 | mustChangePassword is true |
| NOT\_FOUND | 404 | The resource or a referenced id does not exist |
| UNSUPPORTED\_MEDIA\_TYPE | 415 | A mutation was not sent as application/json |
| TOO\_MANY\_REQUESTS | 429 | Login rate limit reached |
| DUPLICATE\_SKU | 409 | SKU already used by a component or product |
| DUPLICATE\_NAME | 409 | Supplier, distributor name already used (ignoring case) |
| EMAIL\_TAKEN | 409 | Email already used by a user |
| LAST\_ADMIN | 409 | Would leave the system with no active admin |
| IN\_USE | 409 | Deactivation blocked by stock, an active BOM or draft batches |
| INACTIVE\_REFERENCE | 409 | A referenced supplier, component, product or distributor is inactive |
| BOM\_EMPTY | 409 | A batch was requested for a product with no BOM |
| BATCH\_NOT\_DRAFT | 409 | Edit, cancel or complete on a batch that is not a draft |
| BATCH\_NOT\_COMPLETED | 409 | Shipment or trace action needs a completed batch |
| INSUFFICIENT\_STOCK | 409 | Component stock is lower than required. Details list the shortages |
| INSUFFICIENT\_FINISHED\_STOCK | 409 | Finished quantity of a batch is lower than requested |
| OPENING\_BALANCE\_EXISTS | 409 | A component in the opening balance already has movements |
| CONCURRENT\_UPDATE | 409 | Serialization conflict persisted after retries. The client may retry |
| INTERNAL\_ERROR | 500 | Unexpected failure. The response carries a requestId and no stack |
