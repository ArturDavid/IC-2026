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
