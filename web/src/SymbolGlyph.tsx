const GLYPHS = ["●", "■", "▲", "◆", "★"];
const COLORS = ["#c62828", "#1565c0", "#2e7d32", "#e65100", "#6a1b9a"];

export interface SymbolGlyphProps {
  readonly symbolType: number;
  readonly size?: number;
}

export function SymbolGlyph({ symbolType, size = 18 }: SymbolGlyphProps) {
  return (
    <span
      style={{
        fontSize: size,
        lineHeight: 1,
        color: COLORS[symbolType % COLORS.length],
        userSelect: "none",
      }}
    >
      {GLYPHS[symbolType % GLYPHS.length]}
    </span>
  );
}
