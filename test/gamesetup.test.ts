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
      expect(activeRules.length).toBeLessThanOrEqual(3);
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
      ruleOverrides: { useSymbols: true, symbolCount: 3 },
    });
    expect(puzzle.rules.symbols?.count).toBe(3);
    expect(activeRules.some((r) => r.includes("one of each of 3 symbols"))).toBe(true);
    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
  });

  it("respects explicit forbidIdenticalAdjacent/hintCount overrides", () => {
    const { puzzle, activeRules } = createRandomGame({
      difficulty: "small",
      random: mulberry32(5),
      ruleOverrides: { useSymbols: false, forbidIdenticalAdjacent: false, hintCount: 0 },
    });
    expect(puzzle.rules.symbols).toBeUndefined();
    expect(puzzle.rules.forbidIdenticalAdjacent).toBe(false);
    expect(puzzle.hints.size).toBe(0);
    expect(activeRules).not.toContain("identical pieces can't touch");
  });

  it("uses an exact catalog override when given one", () => {
    const chosen = FULL_CATALOG.filter((s) => ["I3", "L3"].includes(s.name));
    const { puzzle } = createRandomGame({
      difficulty: "small",
      random: mulberry32(3),
      ruleOverrides: { catalog: chosen },
    });
    expect(puzzle.rules.catalog!.map((s) => s.name).sort()).toEqual(["I3", "L3"]);
    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
  });

  it("uses an exact sizeBounds override when given one", () => {
    const { puzzle } = createRandomGame({
      difficulty: "small",
      random: mulberry32(4),
      ruleOverrides: { sizeBounds: { min: 2, max: 3 } },
    });
    expect(puzzle.rules.sizeBounds).toEqual({ min: 2, max: 3 });
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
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
