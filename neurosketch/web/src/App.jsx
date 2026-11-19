import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeImage, getHealth } from './api.js';
import CaptureZone from './components/CaptureZone.jsx';
import ImagePreview from './components/ImagePreview.jsx';
import ResultsPanel from './components/ResultsPanel.jsx';

function pillOf(h) {
  if (h == null) return ['…', ''];
  if (!h.ok) return [h.provider === 'http' ? 'Modelo offline' : 'API offline', 'pill-bad'];
  if (h.demo) return ['Modo demo', 'pill-warn'];
  if (!h.ready) return ['Modelo não treinado', 'pill-warn'];
  return ['Modelo ativo', 'pill-ok'];
}

export default function App() {
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);
  const urlRef = useRef(null);

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth({ ok: false }));
  }, []);

  const handleFile = useCallback(async (file) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(file);
    setPreview(urlRef.current);
    setResult(null);
    setError('');
    setStatus('loading');
    try {
      setResult(await analyzeImage(file));
      setStatus('done');
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  }, []);

  const reset = () => {
    setPreview(null);
    setResult(null);
    setStatus('idle');
    setError('');
  };

  const [pillText, pillClass] = pillOf(health);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <path d="M4 20 C9 4, 15 24, 24 8" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
            <circle cx="4" cy="20" r="2.6" fill="var(--accent-2)" />
            <circle cx="14" cy="14" r="2.6" fill="var(--ink)" stroke="var(--accent)" strokeWidth="1.5" />
            <circle cx="24" cy="8" r="2.6" fill="var(--accent-2)" />
          </svg>
          <span>NeuroSketch</span>
        </div>
        <span className={`pill ${pillClass}`}>{pillText}</span>
      </header>

      <main className="layout">
        <section className="stage">
          {!preview ? (
            <>
              <div className="hero">
                <h1>Fotografe o desenho. A rede <em>lê</em> como ele ocupa a folha.</h1>
                <p>Envie uma foto de um desenho ou garatuja e veja a análise da organização espacial.</p>
              </div>
              <CaptureZone onFile={handleFile} />
            </>
          ) : (
            <>
              <ImagePreview src={preview} loading={status === 'loading'} />
              <button className="btn ghost" onClick={reset}>Novo desenho</button>
            </>
          )}
        </section>

        <ResultsPanel status={status} result={result} error={error} />
      </main>
    </div>
  );
}
