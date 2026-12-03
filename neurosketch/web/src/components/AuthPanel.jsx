import { useState } from 'react';
import { login, register } from '../api.js';

export default function AuthPanel({ onAuthenticated, initialError = '' }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = isRegister
        ? await register(name, email, password)
        : await login(email, password);
      onAuthenticated(user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  return (
    <section className="auth-card" aria-labelledby="auth-title">
      <div className="auth-heading">
        <span className="auth-icon" aria-hidden="true">✦</span>
        <div>
          <h1 id="auth-title">{isRegister ? 'Crie sua conta' : 'Que bom ter você de volta!'}</h1>
          <p>{isRegister ? 'Cadastre-se para começar a explorar.' : 'Entre para continuar no NeuroSketch.'}</p>
        </div>
      </div>

      <div className="auth-tabs" role="tablist" aria-label="Acesso à conta">
        <button
          type="button"
          role="tab"
          aria-selected={!isRegister}
          className="auth-tab"
          onClick={() => changeMode('login')}
        >
          Entrar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isRegister}
          className="auth-tab"
          onClick={() => changeMode('register')}
        >
          Criar conta
        </button>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        {isRegister && (
          <label>
            Seu nome
            <input
              autoComplete="name"
              maxLength={80}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        <label>
          E-mail
          <input
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            minLength={isRegister ? 8 : undefined}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {isRegister && <small>Use pelo menos 8 caracteres.</small>}
        </label>

        {error && <p className="auth-error" role="alert">{error}</p>}

        <button className="btn primary auth-submit" type="submit" disabled={busy}>
          {busy ? 'Aguarde…' : isRegister ? 'Criar minha conta' : 'Entrar'}
        </button>
      </form>

      <p className="auth-privacy">Sua senha é protegida e não fica visível no perfil.</p>
    </section>
  );
}
