import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeImage, getCurrentUser, getHealth, logout } from './api.js';
import CaptureZone from './components/CaptureZone.jsx';
import ImagePreview from './components/ImagePreview.jsx';
import ResultsPanel from './components/ResultsPanel.jsx';
import AuthPanel from './components/AuthPanel.jsx';

function Brand() {
  return (
    <div className="brand">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <path d="M4 20 C9 4, 15 24, 24 8" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="4" cy="20" r="2.6" fill="var(--accent-2)" />
        <circle cx="14" cy="14" r="2.6" fill="var(--ink)" stroke="var(--accent)" strokeWidth="1.5" />
        <circle cx="24" cy="8" r="2.6" fill="var(--accent-2)" />
      </svg>
      <span>NeuroSketch</span>
    </div>
  );
}

function pillOf(h) {
  if (h == null) return ['…', ''];
  if (!h.ok) return [h.provider === 'http' ? 'Modelo offline' : 'API offline', 'pill-bad'];
  if (h.demo) return ['Modo demo', 'pill-warn'];
  if (!h.ready) return ['Modelo não treinado', 'pill-warn'];
  return ['Modelo ativo', 'pill-ok'];
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);
  const urlRef = useRef(null);

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch((e) => setAuthError(e.message))
      .finally(() => setAuthLoading(false));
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
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPreview(null);
    setResult(null);
    setStatus('idle');
    setError('');
  };

  const [pillText, pillClass] = pillOf(health);

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      reset();
      setUser(null);
    } catch (e) {
      setLogoutError(e.message);
    }
  };

  if (authLoading) {
    return (
      <div className="app auth-page">
        <header className="topbar"><Brand /></header>
        <p className="auth-loading">Verificando sua sessão…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app auth-page">
        <header className="topbar"><Brand /></header>
        <AuthPanel initialError={authError} onAuthenticated={setUser} />
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <Brand />
        <nav className="nav">
          <span className={`pill ${pillClass}`}>{pillText}</span>
          <span className="nav-user">{user.name}</span>
          <button type="button" className="nav-logout" onClick={handleLogout}>Sair</button>
        </nav>
      </header>

      {logoutError && <p className="auth-error logout-error" role="alert">{logoutError}</p>}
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
