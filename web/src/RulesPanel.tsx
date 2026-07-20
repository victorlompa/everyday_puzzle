import { resolveRules, type PuzzleRules } from "./engine";
import { MiniShape } from "./MiniShape";
import { PALETTE } from "./palette";
import { HATCH_BACKGROUND, WALL_COLOR } from "./ruleStyles";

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
      <span className="hint-text">duas pecas iguais (aqui, dominos verticais) encostando</span>
    </div>
  );
}

export function RulesPanel({ rules }: RulesPanelProps) {
  const resolved = resolveRules(rules);
  const isFreeform = !rules.catalog && !!rules.sizeBounds;

  return (
    <div className="rules-panel">
      <h3>Pecas permitidas</h3>
      {isFreeform ? (
        <p className="hint-text">
          Qualquer formato conectado de {rules.sizeBounds!.min} a {rules.sizeBounds!.max} celulas
        </p>
      ) : (
        <div className="shape-list">
          {resolved.shapes.map((shape) => (
            <div key={shape.name} className="shape-entry">
              <MiniShape cells={shape.cells} />
              <span>{shape.name}</span>
            </div>
          ))}
        </div>
      )}

      {resolved.forbidIdenticalAdjacent && (
        <>
          <h3>Pecas iguais nao podem se encostar</h3>
          <AdjacencyExample />
        </>
      )}

      {resolved.hints.size > 0 && (
        <>
          <h3>Pistas</h3>
          <p className="hint-text">{resolved.hints.size} celula(s) ja mostram qual peca as cobre</p>
        </>
      )}
    </div>
  );
}
