import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const catalog = require('../catalog.json');

export const name = 'mock';
export const demo = true;

// Resultados determinísticos por imagem, só para ver a interface sem o modelo.
export async function detect(buffer) {
  const h = createHash('sha256').update(buffer).digest();
  return Object.entries(catalog).map(([key, meta], i) => {
    const values = Object.keys(meta.values);
    const raw = values.map((_, j) => 0.15 + h[(i * 3 + j) % h.length] / 255);
    const sum = raw.reduce((a, b) => a + b, 0);
    const probabilities = Object.fromEntries(values.map((v, j) => [v, +(raw[j] / sum).toFixed(4)]));
    const value = values.reduce((a, b) => (probabilities[a] >= probabilities[b] ? a : b));
    return { key, value, probabilities };
  });
}
