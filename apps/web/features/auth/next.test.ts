import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "./next.ts";

describe("safeNext", () => {
  it("keeps an invite link", () => assert.equal(safeNext("/convite/M_Ex4lftm3mRJBJxjYwFuA5c2pX7Duz7mP4ActiaJVE"), "/convite/M_Ex4lftm3mRJBJxjYwFuA5c2pX7Duz7mP4ActiaJVE"));
  for (const bad of ["https://evil.test/convite/aaaaaaaaaaaaaaaaaaaaaaaa", "//evil.test", "/me", "/convite/../me", "/convite/short", "/convite/aaaaaaaaaaaaaaaaaaaaaaaa?x=1", null, 7]) {
    it(`refuses ${String(bad)}`, () => assert.equal(safeNext(bad), null));
  }
});
