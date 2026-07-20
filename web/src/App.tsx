import { useState } from "react";
import "./App.css";
import { BoardGrid } from "./BoardGrid";
import { createRandomGame, mulberry32, solve, type Difficulty, type RandomGame } from "./engine";
import { PALETTE } from "./palette";
import { RulesPanel } from "./RulesPanel";
import { usePaintSession } from "./usePaintSession";

const BLANK_DIMENSIONS: Record<Difficulty, { width: number; height: number }> = {
  pequeno: { width: 4, height: 3 },
  medio: { width: 5, height: 4 },
  grande: { width: 6, height: 6 },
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
  const [difficulty, setDifficulty] = useState<Difficulty>("pequeno");
  const [tool, setTool] = useState<Tool>({ kind: "color", index: 0 });
  const [generated, setGenerated] = useState<RandomGame | null>(null);
  const [viewingSolution, setViewingSolution] = useState(false);
  const [uniqueCheck, setUniqueCheck] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const session = usePaintSession({
    width: BLANK_DIMENSIONS.pequeno.width,
    height: BLANK_DIMENSIONS.pequeno.height,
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
        const game = createRandomGame({ difficulty, random: mulberry32(Date.now() ^ Math.floor(Math.random() * 1e9)) });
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
        ? "Nenhuma solucao possivel com o que foi pintado - ha uma contradicao."
        : solutions.length === 1
          ? "Solucao unica confirmada - so existe um jeito de completar este tabuleiro."
          : "Mais de uma solucao possivel a partir daqui.",
    );
  };

  return (
    <div className="app">
      <h1>The Artisan of Glimmith - editor base</h1>

      <section className="panel">
        <h2>Tabuleiro</h2>
        <div className="row">
          <label>
            Tamanho
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              <option value="pequeno">Pequeno</option>
              <option value="medio">Medio</option>
              <option value="grande">Grande</option>
            </select>
          </label>
          <button onClick={startBlankBoard}>Novo tabuleiro em branco</button>
          <button onClick={generateRandomPuzzle} disabled={busy}>
            {busy ? "Gerando..." : "Gerar puzzle aleatorio"}
          </button>
          {generated && (
            <button onClick={toggleSolutionView}>
              {viewingSolution ? "Ver tabuleiro do jogador" : "Ver solucao"}
            </button>
          )}
        </div>
      </section>

      <section className="panel">
        <h2>Pintar pecas</h2>
        <div className="paint-columns">
          <div className="color-column">
            <p className="hint-text">
              Escolha uma cor e clique (ou clique e arraste) pra pintar celulas - isso so desenha a
              peca, sem mexer em paredes. Ctrl+click numa celula pintada fecha as paredes ao redor
              so daquela peca. Use o apagador pra desfazer uma celula sem mexer no resto, ou a
              ferramenta de apagar paredes pra abrir as paredes ao redor de uma celula.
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
                title="Apagar cor da celula"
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
              Apagar paredes
            </button>
            {session.lastError && <p className="error-banner">{session.lastError}</p>}
          </div>

          <div className="board-column">
            <BoardGrid
              board={session.board}
              cellGroup={session.cellGroup}
              violatingCells={session.violatingCells}
              onPaint={applyTool}
              onSeal={session.sealPiece}
            />
          </div>

          <RulesPanel rules={session.rules} />
        </div>
      </section>

      <section className="panel">
        <h2>Debug</h2>
        {generated && (
          <p className="hint-text">
            Tentativas de geracao ate achar um puzzle valido: {generated.attempts}
          </p>
        )}
        <p>
          {session.validation.valid
            ? "Tabuleiro valido ate agora."
            : `${session.validation.errors.length} problema(s) encontrado(s):`}
        </p>
        {!session.validation.valid && (
          <ul>
            {session.validation.errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        )}
        <button onClick={checkUniqueSolution}>Checar solucao unica</button>
        {uniqueCheck && <p>{uniqueCheck}</p>}
      </section>
    </div>
  );
}
