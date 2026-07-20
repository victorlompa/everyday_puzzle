import { describe, expect, it } from "vitest";
import { buildCatalog, canonicalKey, DEFAULT_CATALOG } from "../src/shapes.js";

describe("canonicalKey", () => {
  it("treats rotations of the same shape as equal", () => {
    const horizontal = canonicalKey([[0, 0], [0, 1], [0, 2]]);
    const vertical = canonicalKey([[0, 0], [1, 0], [2, 0]]);
    expect(horizontal).toBe(vertical);
  });

  it("treats reflections of the same shape as equal", () => {
    const original = canonicalKey([[0, 0], [0, 1], [1, 0]]);
    const rotated90 = canonicalKey([[0, 0], [1, 0], [0, -1]]);
    expect(original).toBe(rotated90);
  });

  it("treats different shapes as different", () => {
    const straight3 = canonicalKey([[0, 0], [0, 1], [0, 2]]);
    const lTromino = canonicalKey([[0, 0], [0, 1], [1, 0]]);
    expect(straight3).not.toBe(lTromino);
  });

  it("is translation-invariant", () => {
    const atOrigin = canonicalKey([[0, 0], [0, 1], [0, 2]]);
    const shifted = canonicalKey([[5, 5], [5, 6], [5, 7]]);
    expect(atOrigin).toBe(shifted);
  });
});

describe("buildCatalog", () => {
  it("matches known shapes from the default catalog regardless of position", () => {
    const catalog = buildCatalog(DEFAULT_CATALOG);
    expect(catalog.match([[5, 5], [6, 5], [7, 5]])).toBe("I3");
    expect(catalog.match([[0, 0], [0, 1], [0, 2], [0, 3]])).toBe("I4");
    expect(catalog.match([[2, 2], [2, 3], [3, 2], [3, 3]])).toBe("O");
  });

  it("returns null for shapes outside the catalog", () => {
    const catalog = buildCatalog(DEFAULT_CATALOG);
    expect(catalog.match([[0, 0], [0, 1]])).toBeNull();
  });

  it("rejects catalogs with duplicate shapes under rotation/reflection", () => {
    expect(() =>
      buildCatalog([
        { name: "A", cells: [[0, 0], [0, 1], [0, 2]] },
        { name: "B", cells: [[0, 0], [1, 0], [2, 0]] },
      ]),
    ).toThrow();
  });
});
