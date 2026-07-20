import { generatePuzzle, type GeneratedPuzzle } from "../src/generator.js";
import { mulberry32 } from "../src/random.js";
import { DEFAULT_CATALOG } from "../src/shapes.js";

export function buildSamplePuzzle(seed = 42): GeneratedPuzzle {
  return generatePuzzle({
    width: 5,
    height: 3,
    rules: { catalog: DEFAULT_CATALOG },
    random: mulberry32(seed),
  });
}
