import { describe, expect, it } from "vitest";

import { roleCanAccess } from "./roles";
import { ROUTES } from "./routes";

/**
 * The FRD section 2 matrix, asserted directly.
 *
 * The sidebar and the account menu both gate on this function, and neither is
 * assertable over HTTP: nav is client-rendered and the account menu lives in a
 * Radix portal that only exists while open. The predicate is the real contract.
 */
describe("roleCanAccess", () => {
  it("lets every role reach the dashboard, inventory, production and trace", () => {
    for (const role of ["ADMIN", "STORE", "PRODUCTION"] as const) {
      expect(roleCanAccess(role, ROUTES.DASHBOARD)).toBe(true);
      expect(roleCanAccess(role, ROUTES.INVENTORY)).toBe(true);
      expect(roleCanAccess(role, ROUTES.PRODUCTION)).toBe(true);
      expect(roleCanAccess(role, ROUTES.TRACE)).toBe(true);
      expect(roleCanAccess(role, ROUTES.PRODUCTS)).toBe(true);
    }
  });

  it("keeps intake to admin and store — production reads the shelf, never adds to it", () => {
    expect(roleCanAccess("ADMIN", ROUTES.INVENTORY_NEW)).toBe(true);
    expect(roleCanAccess("STORE", ROUTES.INVENTORY_NEW)).toBe(true);
    expect(roleCanAccess("PRODUCTION", ROUTES.INVENTORY_NEW)).toBe(false);
  });

  it("keeps user management to admin", () => {
    expect(roleCanAccess("ADMIN", ROUTES.USERS)).toBe(true);
    expect(roleCanAccess("STORE", ROUTES.USERS)).toBe(false);
    expect(roleCanAccess("PRODUCTION", ROUTES.USERS)).toBe(false);
  });

  /**
   * Regression: merging manufacturers (readable by all three) with suppliers
   * (admin/store) under /sources briefly locked production out of both. The
   * route stays open and the Suppliers TAB is hidden instead.
   */
  it("lets production reach /sources, because manufacturers live there", () => {
    expect(roleCanAccess("PRODUCTION", ROUTES.SOURCES)).toBe(true);
    expect(roleCanAccess("STORE", ROUTES.SOURCES)).toBe(true);
    expect(roleCanAccess("ADMIN", ROUTES.SOURCES)).toBe(true);
  });

  it("matches a prefix only on a segment boundary", () => {
    expect(roleCanAccess("STORE", "/production/abc")).toBe(true);
    expect(roleCanAccess("STORE", "/production-secrets")).toBe(false);
  });

  it("gives admin everything", () => {
    expect(roleCanAccess("ADMIN", "/anything/at/all")).toBe(true);
  });
});
