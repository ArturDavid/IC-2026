const pct = (p) => `${Math.round(p * 100)}%`;

export default function ResultsPanel({ status, result, error }) {
  return (
    <aside className="panel" aria-live="polite">
      <h2>Organização espacial</h2>

      {status === 'idle' && <p className="muted">Os resultados aparecem aqui depois que você enviar um desenho.</p>}

      {status === 'loading' && (
        <ul className="list">
          {[0, 1, 2, 3, 4].map((i) => <li key={i} className="skeleton" />)}
        </ul>
      )}

      {status === 'error' && <p className="err">{error}</p>}

      {status === 'done' && result && (
        <>
          <p className="meta">{result.attributes.length} atributos · {result.latencyMs} ms</p>
          {result.demo && (
            <p className="note">Resultados de demonstração. Conecte o modelo treinado para ver a análise real.</p>
          )}
          <ul className="list">
            {result.attributes.map((a) => (
              <li key={a.key} className="card">
                <div className="card-head">
                  <span className="attr-name">{a.name}</span>
                  <span className="mono">{pct(a.confidence)}</span>
                </div>
                <strong className="attr-value">{a.valueLabel}</strong>
                <ul className="opts">
                  {a.options.map((o) => (
                    <li key={o.value} className={o.value === a.value ? 'on' : ''}>
                      <span>{o.label}</span>
                      <div className="bar"><i style={{ width: pct(o.probability) }} /></div>
                      <span className="mono">{pct(o.probability)}</span>
                    </li>
                  ))}
                </ul>
                {a.description && <p>{a.description}</p>}
              </li>
            ))}
          </ul>
          <p className="foot">Estimativa automática de apoio à análise. Não substitui a avaliação de um profissional.</p>
        </>
      )}
    </aside>
  );
}
