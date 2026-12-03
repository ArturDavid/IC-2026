export async function analyzeImage(file) {
  const body = new FormData();
  body.append('image', file);
  const res = await fetch('/api/analyze', { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Falha ao analisar a imagem.');
  return data;
}

export async function getHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('API offline');
  return res.json();
}

async function authRequest(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Não foi possível autenticar.');
  return data.user;
}

export async function register(name, email, password) {
  return authRequest('/api/auth/register', { name, email, password });
}

export async function login(email, password) {
  return authRequest('/api/auth/login', { email, password });
}

export async function getCurrentUser() {
  const res = await fetch('/api/auth/me');
  if (res.status === 401) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Não foi possível verificar a sessão.');
  return data.user;
}

export async function logout() {
  const res = await fetch('/api/auth/logout', { method: 'POST' });
  if (!res.ok) throw new Error('Não foi possível encerrar a sessão.');
}
