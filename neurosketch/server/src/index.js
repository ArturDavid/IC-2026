import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDetector } from './detectors/index.js';
import authRouter, { requireAuth } from './auth.js';

const require = createRequire(import.meta.url);
const catalog = require('./catalog.json');
const order = Object.keys(catalog);

const app = express();
const webDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    file.mimetype.startsWith('image/') ? cb(null, true) : cb(new Error('Envie apenas imagens.')),
});

app.use(cors());
app.use(express.json({ limit: '16kb' }));
app.use('/api/auth', authRouter);

const detector = getDetector();

app.get('/api/health', async (_req, res) => {
  const s = detector.status ? await detector.status() : { ok: true, ready: true };
  res.json({ ...s, provider: detector.name, demo: detector.demo });
});

app.get('/api/catalog', (_req, res) => res.json(catalog));

// Junta a saída crua do modelo com os textos do catálogo.
function enrich(raw) {
  return [...raw]
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    .map((a) => {
      const meta = catalog[a.key] ?? {};
      const labels = meta.values ?? {};
      const valueOrder = Object.keys(labels);
      const options = Object.entries(a.probabilities)
        .map(([value, probability]) => ({ value, label: labels[value] ?? value, probability }))
        .sort((x, y) => valueOrder.indexOf(x.value) - valueOrder.indexOf(y.value));
      return {
        key: a.key,
        name: meta.name ?? a.key,
        description: meta.description ?? '',
        value: a.value,
        valueLabel: labels[a.value] ?? a.value,
        confidence: a.probabilities[a.value],
        options,
      };
    });
}

app.post('/api/analyze', requireAuth, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhuma imagem enviada.' });
  const t0 = Date.now();
  try {
    const raw = await detector.detect(req.file.buffer, req.file.mimetype);
    res.json({
      id: randomUUID(),
      provider: detector.name,
      demo: detector.demo,
      latencyMs: Date.now() - t0,
      attributes: enrich(raw),
    });
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: err.message || 'Falha ao processar a imagem.' });
  }
});

app.use(express.static(webDist));

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message });
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`NeuroSketch API :${port} (detector: ${detector.name})`));
