import { resolveRules, type PuzzleRules } from "./engine";
import { MiniShape } from "./MiniShape";
import { PALETTE } from "./palette";
import { HATCH_BACKGROUND, WALL_COLOR } from "./ruleStyles";
import { SymbolGlyph } from "./SymbolGlyph";

export interface RulesPanelProps {
  readonly rules: PuzzleRules;
}

function AdjacencyExample() {
  const size = 22;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ position: "relative", width: size * 2, height: size * 2, border: `3px solid ${WALL_COLOR}` }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: size, height: size * 2, background: PALETTE[0]!.fill }} />
        <div style={{ position: "absolute", left: size, top: 0, width: size, height: size * 2, background: PALETTE[1]!.fill }} />
        <div style={{ position: "absolute", left: size - 1.5, top: 0, bottom: 0, width: 3, backgroundImage: HATCH_BACKGROUND }} />
      </div>
      <span style={{ fontSize: 20 }}>❌</span>
      <span className="hint-text">two identical pieces touching</span>
    </div>
  );
}

export function RulesPanel({ rules }: RulesPanelProps) {
  const resolved = resolveRules(rules);
  const isFreeform = !rules.catalog && !!rules.sizeBounds;

  return (
    <div className="rules-panel">
      {resolved.shapes && (
        <>
          <h3>Allowed pieces</h3>
          {isFreeform ? (
            <p className="hint-text">
              Any connected shape from {rules.sizeBounds!.min} to {rules.sizeBounds!.max} cells
            </p>
          ) : (
            <div className="shape-list">
              {resolved.shapes.map((shape) => (
                <div key={shape.name} className="shape-entry" title={shape.name}>
                  <MiniShape cells={shape.cells} />
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {resolved.symbols && (
        <>
          <h3>One of each symbol</h3>
          <div style={{ display: "flex", gap: 10, marginBottom: 8 }}>
            {Array.from({ length: resolved.symbols.count }, (_, i) => (
              <SymbolGlyph key={i} symbolType={i} size={20} />
            ))}
          </div>
          <p className="hint-text">
            {resolved.shapes ? "Every" : "Pieces can be any connected shape, of any size, but every"} piece
            must contain exactly one of each of the {resolved.symbols.count} symbol(s) shown above.
          </p>
        </>
      )}

      {resolved.forbidIdenticalAdjacent && (
        <>
          <h3>Identical pieces can't touch</h3>
          <AdjacencyExample />
        </>
      )}

      {resolved.shapeCellDefs.size > 0 && (
        <>
          <h3>Piece shape shown</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <MiniShape cells={[...resolved.shapeCellDefs.values()][0]!.cells} cellPx={11} color="#8d8d8d" />
            <span className="hint-text">
              {resolved.shapeCellDefs.size} cell(s) show the exact silhouette of the piece they belong to
            </span>
          </div>
        </>
      )}
    </div>
  );
}
