export interface PaletteColor {
  readonly name: string;
  readonly solid: string;
  readonly fill: string;
}

export const PALETTE: readonly PaletteColor[] = [
  { name: "vermelho", solid: "#ef5350", fill: "#fdd6d5" },
  { name: "laranja", solid: "#ffa726", fill: "#ffe6c2" },
  { name: "verde", solid: "#66bb6a", fill: "#d3ecd4" },
  { name: "teal", solid: "#26a69a", fill: "#c6ebe7" },
  { name: "azul", solid: "#42a5f5", fill: "#cfe8fc" },
  { name: "indigo", solid: "#5c6bc0", fill: "#dadeef" },
  { name: "roxo", solid: "#ab47bc", fill: "#ecd3f0" },
  { name: "rosa", solid: "#ec407a", fill: "#fbd3e1" },
];
