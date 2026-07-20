import { describe, expect, it } from "vitest";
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
