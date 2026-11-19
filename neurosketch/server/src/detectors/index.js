import * as mock from './mock.js';
import * as http from './http.js';

// Para adicionar outro motor (ex.: rede neural em ONNX), crie o arquivo com
// `detect(buffer, mimetype)` e registre aqui. Ele deve devolver
// [{ key, value, probabilities }] com as chaves de catalog.json.
const registry = { mock, http };

export function getDetector() {
  const key = process.env.DETECTOR || (process.env.MODEL_URL ? 'http' : 'mock');
  const d = registry[key];
  if (!d) throw new Error(`DETECTOR desconhecido: ${key}. Use: ${Object.keys(registry).join(', ')}`);
  return d;
}
