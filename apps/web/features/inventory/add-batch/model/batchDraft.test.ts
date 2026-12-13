import { describe, expect, it, vi } from "vitest";

// The entity barrel reaches the Server Actions, which jsdom must not load.
vi.mock("server-only", () => ({}));

import { bagQty, draftProblem, emptyDraft, totalQty } from "./batchDraft";
import { partyLabel, toPartyRef } from "./partyRef";

const ready = {
  ...emptyDraft(1),
  componentId: "c1",
  manufacturer: "Murata",
  bags: ["500", "250"],
};

describe("batch drafts", () => {
  it("accepts bags of different sizes and totals them", () => {
    expect(draftProblem(ready, ["c1"])).toBeNull();
    expect(totalQty(ready.bags)).toBe(750);
  });

  it("refuses a typed component, a missing manufacturer and a bad bag", () => {
    expect(draftProblem({ ...ready, componentId: "typed" }, ["c1"])).toMatch(/component/);
    expect(draftProblem({ ...ready, manufacturer: " " }, ["c1"])).toMatch(/made it/);
    expect(draftProblem({ ...ready, bags: ["5", ""] }, ["c1"])).toMatch(/Bag 2/);
  });

  it("refuses a bin with no location", () => {
    expect(draftProblem({ ...ready, rack: "S1", bin: "1" }, ["c1"])).toMatch(/location/);
    expect(draftProblem({ ...ready, rack: "S1", location: "A" }, ["c1"])).toBeNull();
  });

  it.each(["", "0", "-1", "1.5", "1e3", "abc"])("%j is not a bag quantity", (text) => {
    expect(bagQty(text)).toBeNull();
  });
});

describe("party refs", () => {
  const options = [{ value: "m1", label: "Murata" }];

  it("tells a pick from a typed name", () => {
    expect(toPartyRef("m1", options)).toEqual({ id: "m1" });
    expect(toPartyRef(" Yageo ", options)).toEqual({ name: "Yageo" });
    expect(toPartyRef("  ", options)).toBeUndefined();
    expect(partyLabel("m1", options)).toBe("Murata");
  });
});
