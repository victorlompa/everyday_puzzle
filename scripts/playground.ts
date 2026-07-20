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

  console.log("\nSolucao de referencia (1 letra = 1 peca):");
  console.log(renderBoard(puzzle.solution, (cell) => cellLabel.get(cell) ?? "?"));

  console.log(
    `\nArestas fixadas (givens): ${puzzle.fixedEdges.length} + ${puzzle.hints.size} pista(s) de celula`,
  );
  if (puzzle.hints.size > 0) {
    console.log(
      "Pistas:",
      [...puzzle.hints.entries()].map(([cell, shape]) => `celula ${cell} = ${shape}`).join(", "),
    );
  }

  console.log("\nTabuleiro do jogador (givens + pistas aparecem, o resto e' pra deduzir):");
  console.log(
    renderBoard(puzzle.player, (cell) => {
      const hintShape = puzzle.hints.get(cell);
      if (!hintShape) return " ";
      return (letterForShape.get(hintShape) ?? "?").toLowerCase();
    }),
  );

  const found = solve(puzzle.player, puzzle.rules, { limit: 2 });
  console.log(`\nSolucoes encontradas a partir dos givens: ${found.length} (1 = unica, confirma o puzzle)`);
}

showPuzzle(
  "Catalogo classico (I3, I4, O, T, L)",
  generatePuzzle({
    width: 5,
    height: 3,
    rules: { catalog: DEFAULT_CATALOG },
    random: mulberry32(42),
  }),
);

showPuzzle(
  "Formato livre, tamanho 3 a 5, com 1 pista",
  generatePuzzle({
    width: 5,
    height: 4,
    rules: { sizeBounds: { min: 3, max: 5 } },
    random: mulberry32(7),
    hintCount: 1,
  }),
);

const { puzzle: randomGame, activeRules } = createRandomGame({
  difficulty: "medio",
  random: mulberry32(3),
});
console.log("\nRegras deste jogo:", activeRules);
showPuzzle("Jogo aleatorio (formato irregular, dificuldade media)", randomGame);
