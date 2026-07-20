import { useMemo, useState } from "react";
import "./App.css";
import { BoardGrid } from "./BoardGrid";
import { createRandomGame, mulberry32, normalize, solve, type Difficulty, type Offset, type RandomGame } from "./engine";
import { PALETTE } from "./palette";
import { RulesPanel } from "./RulesPanel";
import { usePaintSession } from "./usePaintSession";

const BLANK_DIMENSIONS: Record<Difficulty, { width: number; height: number }> = {
  small: { width: 4, height: 3 },
  medium: { width: 5, height: 4 },
  large: { width: 6, height: 6 },
  extreme: { width: 8, height: 7 },
};

type Tool = { kind: "color"; index: number } | { kind: "erase-color" } | { kind: "erase-walls" };

function regionColorMap(game: RandomGame): Map<number, number> {
  const colors = new Map<number, number>();
  game.puzzle.solutionRegions.forEach((region, i) => {
    for (const cell of region.cells) colors.set(cell, i % PALETTE.length);
  });
  return colors;
}

export default function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>("small");
  const [tool, setTool] = useState<Tool>({ kind: "color", index: 0 });
  const [generated, setGenerated] = useState<RandomGame | null>(null);
  const [viewingSolution, setViewingSolution] = useState(false);
  const [uniqueCheck, setUniqueCheck] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seedInput, setSeedInput] = useState("");
  const [lastSeed, setLastSeed] = useState<number | null>(null);
  const [lastSeedWasManual, setLastSeedWasManual] = useState(false);
  const [ruleForbidAdjacent, setRuleForbidAdjacent] = useState(true);
  const [ruleUseSymbols, setRuleUseSymbols] = useState(false);
  const [ruleSymbolCount, setRuleSymbolCount] = useState(3);
  const [ruleHintCount, setRuleHintCount] = useState(0);

  const shapeCellOverlay = useMemo(() => {
    const overlay = new Map<number, readonly Offset[]>();
    if (!generated) return overlay;
    const regionByCell = new Map<number, number>();
    generated.puzzle.solutionRegions.forEach((region, i) => {
      for (const cell of region.cells) regionByCell.set(cell, i);
    });
    for (const cell of generated.puzzle.hints.keys()) {
      const regionIndex = regionByCell.get(cell);
      if (regionIndex === undefined) continue;
      const region = generated.puzzle.solutionRegions[regionIndex]!;
      const offsets = region.cells.map(
        (c): Offset => [generated.puzzle.solution.rowOf(c), generated.puzzle.solution.colOf(c)],
      );
      overlay.set(cell, normalize(offsets));
    }
    return overlay;
  }, [generated]);

  const session = usePaintSession({
    width: BLANK_DIMENSIONS.small.width,
    height: BLANK_DIMENSIONS.small.height,
    activeMask: undefined,
    rules: { sizeBounds: { min: 1, max: 5 } },
  });

  const startBlankBoard = () => {
    const { width, height } = BLANK_DIMENSIONS[difficulty];
    setGenerated(null);
    setViewingSolution(false);
    setUniqueCheck(null);
    session.loadBoard({
      width,
      height,
      activeMask: undefined,
      rules: { sizeBounds: { min: 1, max: 5 } },
    });
  };

  const generateRandomPuzzle = () => {
    setBusy(true);
    setUniqueCheck(null);
    setTimeout(() => {
      try {
        const trimmed = seedInput.trim();
        const isManualSeed = trimmed !== "" && !Number.isNaN(Number(trimmed));
        const seed = isManualSeed
          ? Number(trimmed) >>> 0
          : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
        const game = createRandomGame({
          difficulty,
          random: mulberry32(seed),
          ruleOverrides: {
            forbidIdenticalAdjacent: ruleForbidAdjacent,
            hintCount: ruleHintCount,
            useSymbols: ruleUseSymbols,
            ...(ruleUseSymbols ? { symbolCount: ruleSymbolCount } : {}),
          },
        });
        setLastSeed(seed);
        setLastSeedWasManual(isManualSeed);
        // Deliberately don't write the seed back into seedInput: doing so would pin
        // every future "Generate" click to this same seed until manually cleared.
        setGenerated(game);
        setViewingSolution(false);
        session.loadBoard(
          { width: game.puzzle.width, height: game.puzzle.height, activeMask: game.puzzle.activeMask, rules: game.puzzle.rules },
          game.puzzle.player,
        );
      } catch (err) {
        alert(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    }, 0);
  };

  const toggleSolutionView = () => {
    if (!generated) return;
    const next = !viewingSolution;
    setViewingSolution(next);
    const puzzle = generated.puzzle;
    session.loadBoard(
      { width: puzzle.width, height: puzzle.height, activeMask: puzzle.activeMask, rules: puzzle.rules },
      next ? puzzle.solution : puzzle.player,
      next ? regionColorMap(generated) : undefined,
    );
  };

  const applyTool = (cellId: number) => {
    if (tool.kind === "color") session.paintCell(cellId, tool.index);
    else if (tool.kind === "erase-color") session.paintCell(cellId, null);
    else session.eraseWallsAt(cellId);
  };

  const checkUniqueSolution = () => {
    const solutions = solve(session.board, session.rules, { limit: 2 });
    setUniqueCheck(
      solutions.length === 0
        ? "No solution possible with what's painted so far - there's a contradiction."
        : solutions.length === 1
          ? "Unique solution confirmed - there's only one way to complete this board."
          : "More than one solution is possible from here.",
    );
  };

  return (
    <div className="app">
      <h1>The Artisan of Glimmith - base editor</h1>

      <section className="panel">
        <h2>Board</h2>
        <div className="row">
          <label>
            Size
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
              <option value="extreme">Extreme</option>
            </select>
          </label>
          <label>
            Seed
            <input
              type="text"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              placeholder="random"
              title="Leave blank for a random seed, or type a number to reproduce a specific puzzle"
              style={{ width: 110 }}
            />
          </label>
          <button onClick={startBlankBoard}>New blank board</button>
          <button onClick={generateRandomPuzzle} disabled={busy}>
            {busy ? "Generating..." : "Generate random puzzle"}
          </button>
          {generated && (
            <button onClick={toggleSolutionView}>
              {viewingSolution ? "View player board" : "View solution"}
            </button>
          )}
        </div>

        <div className="row">
          <label>
            <input
              type="checkbox"
              checked={ruleForbidAdjacent}
              onChange={(e) => setRuleForbidAdjacent(e.target.checked)}
            />
            Identical pieces can't touch
          </label>
          <label>
            <input
              type="checkbox"
              checked={ruleUseSymbols}
              onChange={(e) => setRuleUseSymbols(e.target.checked)}
            />
            One of each symbol
          </label>
          <label>
            symbol types
            <input
              type="number"
              min={2}
              max={5}
              value={ruleSymbolCount}
              disabled={!ruleUseSymbols}
              onChange={(e) => setRuleSymbolCount(Math.max(2, Math.min(5, Number(e.target.value) || 2)))}
            />
          </label>
          <label>
            piece-shape hints
            <input
              type="number"
              min={0}
              max={3}
              value={ruleHintCount}
              disabled={ruleUseSymbols}
              onChange={(e) => setRuleHintCount(Math.max(0, Math.min(3, Number(e.target.value) || 0)))}
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <h2>Paint pieces</h2>
        <div className="paint-columns">
          <div className="color-column">
            <p className="hint-text">
              Pick a color and click (or click and drag) to paint cells - this only draws the
              piece, without touching walls. Ctrl+click on a painted cell closes the walls around
              just that piece. Use the eraser to undo a single cell without affecting the rest, or
              the wall-erasing tool to open the walls around a cell.
            </p>
            <div className="color-grid">
              {PALETTE.slice(0, 4).map((color, i) => (
                <button
                  key={color.name}
                  className={`swatch ${tool.kind === "color" && tool.index === i ? "selected" : ""}`}
                  style={{ background: color.solid }}
                  onClick={() => setTool({ kind: "color", index: i })}
                  title={color.name}
                />
              ))}
              <button
                className={`swatch eraser ${tool.kind === "erase-color" ? "selected" : ""}`}
                onClick={() => setTool({ kind: "erase-color" })}
                title="Erase cell color"
              >
                X
              </button>
              {PALETTE.slice(4).map((color, i) => (
                <button
                  key={color.name}
                  className={`swatch ${tool.kind === "color" && tool.index === i + 4 ? "selected" : ""}`}
                  style={{ background: color.solid }}
                  onClick={() => setTool({ kind: "color", index: i + 4 })}
                  title={color.name}
                />
              ))}
            </div>
            <button
              className={`wall-eraser-tool ${tool.kind === "erase-walls" ? "selected" : ""}`}
              onClick={() => setTool({ kind: "erase-walls" })}
            >
              Erase walls
            </button>
            {session.lastError && <p className="error-banner">{session.lastError}</p>}
          </div>

          <div className="board-column">
            <BoardGrid
              board={session.board}
              cellGroup={session.cellGroup}
              violatingCells={session.violatingCells}
              shapeCellOverlay={shapeCellOverlay}
              symbolOverlay={session.rules.symbols?.cellSymbols}
              onPaint={applyTool}
              onSeal={session.sealPiece}
            />
            {generated && !viewingSolution && session.isComplete && (
              <button className="generate-next-button" onClick={generateRandomPuzzle} disabled={busy}>
                Puzzle complete - generate new puzzle
              </button>
            )}
          </div>

          <RulesPanel rules={session.rules} />
        </div>
      </section>

      <section className="panel">
        <h2>Debug</h2>
        {generated && (
          <p className="hint-text">
            Generation attempts until a valid puzzle was found: {generated.attempts}
          </p>
        )}
        {lastSeed !== null && (
          <p className="hint-text">
            Seed: {lastSeed} {!lastSeedWasManual && "(Randomly Generated)"}
          </p>
        )}
        <p>
          {session.validation.valid
            ? "Board valid so far."
            : `${session.validation.errors.length} problem(s) found:`}
        </p>
        {!session.validation.valid && (
          <ul>
            {session.validation.errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        )}
        <button onClick={checkUniqueSolution}>Check unique solution</button>
        {uniqueCheck && <p>{uniqueCheck}</p>}
      </section>
    </div>
  );
}
