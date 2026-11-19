// Detector real: encaminha a imagem para o model-service (Python).
export const name = 'http';
export const demo = false;

const configuredModelUrl = process.env.MODEL_URL || 'http://localhost:8000';
const MODEL_URL = /^https?:\/\//i.test(configuredModelUrl)
  ? configuredModelUrl.replace(/\/+$/, '')
  : `http://${configuredModelUrl.replace(/\/+$/, '')}`;
const MODEL_TOKEN = process.env.MODEL_TOKEN;

export async function status() {
  try {
    const res = await fetch(`${MODEL_URL}/health`, { signal: AbortSignal.timeout(2000) });
    const data = await res.json();
    return { ok: true, ready: Boolean(data.model_loaded) };
  } catch {
    return { ok: false, ready: false };
  }
}

export async function detect(buffer, mimetype) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimetype }), 'upload');
  let res;
  try {
    res = await fetch(`${MODEL_URL}/predict`, {
      method: 'POST',
      headers: MODEL_TOKEN ? { 'x-model-token': MODEL_TOKEN } : {},
      body: form,
    });
  } catch {
    throw new Error(`Serviço de modelo indisponível em ${MODEL_URL}. Ele está rodando?`);
  }
  if (res.status === 503) throw new Error('Modelo ainda não treinado. Rode model-service/train.py (veja o README).');
  if (res.status === 422) throw new Error('Não encontrei um desenho nessa foto. Tente com mais contraste e a folha inteira visível.');
  if (res.status === 400) throw new Error('Não consegui ler essa imagem. Tente outro arquivo.');
  if (!res.ok) throw new Error(`Erro no serviço de modelo (${res.status}).`);
  return (await res.json()).attributes; // [{ key, value, probabilities:{valor: p} }]
}
