export default function ImagePreview({ src, loading }) {
  return (
    <div className="frame">
      <img src={src} alt="Desenho enviado" />
      {loading && <div className="scan" aria-label="Analisando" />}
    </div>
  );
}
