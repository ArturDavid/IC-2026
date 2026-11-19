import { useEffect, useRef, useState } from 'react';

export default function CaptureZone({ onFile }) {
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [camError, setCamError] = useState('');

  const stopCam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
  };
  useEffect(() => stopCam, []);

  const startCam = async () => {
    setCamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCamOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
    } catch {
      setCamError('Não foi possível acessar a câmera. Use o envio de arquivo.');
    }
  };

  const snap = () => {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob((blob) => {
      if (!blob) return;
      stopCam();
      onFile(new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  };

  const pick = (file) => file && file.type.startsWith('image/') && onFile(file);

  if (camOn) {
    return (
      <div className="cam">
        <video ref={videoRef} autoPlay playsInline muted />
        <div className="cam-actions">
          <button className="btn ghost" onClick={stopCam}>Cancelar</button>
          <button className="btn primary" onClick={snap}>Capturar</button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`drop ${drag ? 'drag' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
    >
      <svg className="drop-art" viewBox="0 0 120 80" aria-hidden="true">
        <rect x="6" y="6" width="108" height="68" rx="6" fill="none" stroke="currentColor" strokeDasharray="5 5" />
        <path d="M18 58 C40 20, 60 70, 102 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <p>Arraste uma imagem aqui</p>
      <div className="row">
        <button className="btn primary" onClick={() => inputRef.current?.click()}>Escolher / tirar foto</button>
        <button className="btn ghost" onClick={startCam}>Usar câmera</button>
      </div>
      {camError && <p className="err">{camError}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => pick(e.target.files[0])}
      />
    </div>
  );
}
