import { Board } from "../src/board.js";
import { createRandomGame } from "../src/gamesetup.js";
import { generatePuzzle } from "../src/generator.js";
import { mulberry32 } from "../src/random.js";
import { renderBoard } from "../src/render.js";
import { DEFAULT_CATALOG } from "../src/shapes.js";
import { solve } from "../src/solver.js";

const DISPLAY_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function showPuzzle(title: string, puzzle: ReturnType<typeof generatePuzzle>) {
  const letterForShape = new Map<string, string>();
  const cellLabel = new Map<number, string>();
  for (const region of puzzle.solutionRegions) {
    if (!letterForShape.has(region.shapeName)) {
      letterForShape.set(region.shapeName, DISPLAY_LETTERS[letterForShape.size % DISPLAY_LETTERS.length]!);
    }
    const letter = letterForShape.get(region.shapeName)!;
    for (const cell of region.cells) cellLabel.set(cell, letter);
  }
  console.log(`\n=== ${title} (${puzzle.width}x${puzzle.height}) ===`);

  console.log("\nReference solution (1 letter = 1 piece):");
  console.log(renderBoard(puzzle.solution, (cell) => cellLabel.get(cell) ?? "?"));

  console.log(
    `\nFixed edges (givens): ${puzzle.fixedEdges.length} + ${puzzle.shapeCells.size} shape-cell pin(s)`,
  );
  if (puzzle.shapeCells.size > 0) {
    console.log(
      "Shape-cell pins:",
      [...puzzle.shapeCells.entries()].map(([cell, shape]) => `cell ${cell} = ${shape}`).join(", "),
    );
  }

  console.log("\nPlayer board (givens + shape-cell pins shown, the rest is for you to deduce):");
  console.log(
    renderBoard(puzzle.player, (cell) => {
      const pinnedShape = puzzle.shapeCells.get(cell);
      if (!pinnedShape) return " ";
      return (letterForShape.get(pinnedShape) ?? "?").toLowerCase();
    }),
  );

  const found = solve(puzzle.player, puzzle.rules, { limit: 2 });
  console.log(`\nSolutions found from the givens: ${found.length} (1 = unique, confirms the puzzle)`);
}

showPuzzle(
  "Classic catalog (I3, I4, O, T, L)",
  generatePuzzle({
    width: 5,
    height: 3,
    rules: { catalog: DEFAULT_CATALOG },
    random: mulberry32(42),
  }),
);

showPuzzle(
  "Free-form shape, size 3 to 5, with 1 shape-cell pin",
  generatePuzzle({
    width: 5,
    height: 4,
    rules: { sizeBounds: { min: 3, max: 5 } },
    random: mulberry32(7),
    shapeCellCount: 1,
  }),
);

const { puzzle: randomGame, activeRules } = createRandomGame({
  difficulty: "medium",
  random: mulberry32(3),
});
console.log("\nRules for this game:", activeRules);
showPuzzle("Random game (irregular shape, medium difficulty)", randomGame);

{
  // Symbols rule: free-form regions, no fixed shape catalog - every piece must
  // contain exactly one of each symbol type. Seed a symbol layout on a 4x2 board
  // (matches the same trick gamesetup.ts uses) then generate from it.
  const width = 4;
  const height = 2;
  const symbolCount = 2;
  const seedRandom = mulberry32(11);
  const blank = new Board(width, height);
  const [seed] = solve(blank, { sizeBounds: { min: symbolCount, max: symbolCount + 2 } }, {
    limit: 1,
    random: seedRandom,
  });
  const cellSymbols = new Map<number, number>();
  if (seed) {
    for (const region of seed) {
      const chosen = [...region.cells].sort(() => seedRandom() - 0.5).slice(0, symbolCount);
      chosen.forEach((cell, symbolType) => cellSymbols.set(cell, symbolType));
    }
  }

  const symbolPuzzle = generatePuzzle({
    width,
    height,
    rules: { symbols: { count: symbolCount, cellSymbols } },
    random: mulberry32(11),
  });

  console.log(`\n=== Symbols rule (${width}x${height}, ${symbolCount} symbol types) ===`);
  console.log(
    "\nSymbol layout (digit = symbol type, blank = no symbol):",
    renderBoard(symbolPuzzle.solution, (cell) => {
      const symbol = cellSymbols.get(cell);
      return symbol !== undefined ? String(symbol) : " ";
    }),
  );
  const found = solve(symbolPuzzle.player, symbolPuzzle.rules, { limit: 2 });
  console.log(`\nSolutions found from the givens: ${found.length} (1 = unique, confirms the puzzle)`);
}

{
  // Combined rules: a shape/size rule *and* symbols on the same board - every piece
  // must be 3 to 5 cells *and* contain exactly one symbol (count: 1 is the simplest
  // case: one marked cell per piece, on top of the usual shape constraint). Seed the
  // symbol layout the same way gamesetup.ts does: solve the blank board with just the
  // shape rule, then mark 1 cell per found region.
  const width = 5;
  const height = 4;
  const shapeRule = { sizeBounds: { min: 3, max: 5 } };
  const seedRandom = mulberry32(21);
  const blank = new Board(width, height);
  const [seedSolution] = solve(blank, shapeRule, { limit: 1, random: seedRandom });
  const combinedSymbols = new Map<number, number>();
  if (seedSolution) {
    for (const region of seedSolution) combinedSymbols.set(region.cells[0]!, 0);
  }
  const combinedPuzzle = generatePuzzle({
    width,
    height,
    rules: { ...shapeRule, symbols: { count: 1, cellSymbols: combinedSymbols } },
    random: mulberry32(21),
  });
  console.log(`\n=== Combined rules: size 3-5 AND one symbol per piece ===`);
  console.log(renderBoard(combinedPuzzle.solution, (cell) => (combinedSymbols.has(cell) ? "*" : " ")));
  const combinedFound = solve(combinedPuzzle.player, combinedPuzzle.rules, { limit: 2 });
  console.log(`\nSolutions found from the givens: ${combinedFound.length} (1 = unique, confirms the puzzle)`);
}
