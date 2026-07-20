import { describe, expect, it } from "vitest";
import { FULL_CATALOG } from "../src/fullCatalog.js";
import { createRandomGame, type Difficulty } from "../src/gamesetup.js";
import { mulberry32 } from "../src/random.js";
import { solve } from "../src/solver.js";
import { validatePuzzle } from "../src/validate.js";

describe("createRandomGame", () => {
  it.each<Difficulty>(["small", "medium", "large", "extreme"])(
    "produces a valid, uniquely-solvable game for difficulty=%s",
    (difficulty) => {
      const { puzzle, activeRules } = createRandomGame({ difficulty, random: mulberry32(7) });
      expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
      expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
      expect(activeRules.length).toBeGreaterThanOrEqual(1);
      expect(activeRules.length).toBeLessThanOrEqual(4);
    },
  );

  it("is deterministic for a given seed", () => {
    const a = createRandomGame({ difficulty: "small", random: mulberry32(99) });
    const b = createRandomGame({ difficulty: "small", random: mulberry32(99) });
    expect(a.activeRules).toEqual(b.activeRules);
    expect(a.puzzle.fixedEdges).toEqual(b.puzzle.fixedEdges);
  });

  it("forces the symbols rule when ruleOverrides.useSymbols is set", () => {
    const { puzzle, activeRules } = createRandomGame({
      difficulty: "small",
      random: mulberry32(42),
      ruleOverrides: { useSymbols: true, symbolCount: 3, pieces: { kind: "none" } },
    });
    expect(puzzle.rules.symbols?.count).toBe(3);
    expect(activeRules.some((r) => r.includes("one of each of 3 symbol"))).toBe(true);
    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
  });

  it("respects explicit forbidIdenticalAdjacent/shapeCellCount overrides", () => {
    const { puzzle, activeRules } = createRandomGame({
      difficulty: "small",
      random: mulberry32(5),
      ruleOverrides: { useSymbols: false, forbidIdenticalAdjacent: false, shapeCellCount: 0 },
    });
    expect(puzzle.rules.symbols).toBeUndefined();
    expect(puzzle.rules.forbidIdenticalAdjacent).toBe(false);
    expect(puzzle.shapeCells.size).toBe(0);
    expect(activeRules).not.toContain("identical pieces can't touch");
  });

  it("uses an exact catalog override when given one", () => {
    const chosen = FULL_CATALOG.filter((s) => ["monomino", "domino", "I3", "L3"].includes(s.name));
    const { puzzle } = createRandomGame({
      difficulty: "small",
      random: mulberry32(3),
      ruleOverrides: { pieces: { kind: "catalog", shapes: chosen }, forbidIdenticalAdjacent: false },
    });
    const usedNames = puzzle.rules.catalog!.map((s) => s.name);
    expect(usedNames.length).toBeGreaterThan(0);
    for (const name of usedNames) {
      expect(["monomino", "domino", "I3", "L3"]).toContain(name);
    }
    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
  });

  it("uses an exact sizeBounds override when given one", () => {
    const { puzzle } = createRandomGame({
      difficulty: "small",
      random: mulberry32(4),
      ruleOverrides: { pieces: { kind: "sizeBounds", min: 2, max: 3 } },
    });
    expect(puzzle.rules.sizeBounds).toEqual({ min: 2, max: 3 });
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
  });

  it("combines an explicit piece rule with symbols when both are requested", () => {
    const { puzzle, activeRules } = createRandomGame({
      difficulty: "small",
      random: mulberry32(6),
      ruleOverrides: {
        pieces: { kind: "sizeBounds", min: 3, max: 5 },
        useSymbols: true,
        symbolCount: 1,
      },
    });
    expect(puzzle.rules.sizeBounds).toEqual({ min: 3, max: 5 });
    expect(puzzle.rules.symbols?.count).toBe(1);
    expect(activeRules.some((r) => r.includes("sizeBounds") || r.includes("cells"))).toBe(true);
    expect(activeRules.some((r) => r.includes("one of each of 1 symbol"))).toBe(true);
    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
  });

  it("throws when neither a piece rule nor symbols is active", () => {
    expect(() =>
      createRandomGame({
        difficulty: "small",
        random: mulberry32(1),
        ruleOverrides: { pieces: { kind: "none" }, useSymbols: false },
      }),
    ).toThrow();
  });

  it("uses an irregular (non-rectangular) board shape at least some of the time", () => {
    let sawIrregular = false;
    for (let seed = 0; seed < 15; seed++) {
      const { puzzle } = createRandomGame({ difficulty: "medium", random: mulberry32(seed) });
      const mask = puzzle.activeMask;
      if (mask && mask.some((active) => !active)) {
        sawIrregular = true;
        break;
      }
    }
    expect(sawIrregular).toBe(true);
  });
});
