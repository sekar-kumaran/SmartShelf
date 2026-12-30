import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Camera, Zap, Image as ImageIcon, X, AlertCircle, Sparkles } from 'lucide-react';

export default function UploadPanel({ onResult, onLoading, isLoading }) {
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState(null);
  const [currentFile, setCurrentFile] = useState(null);
  const [storeName, setStoreName] = useState('');
  const [error, setError] = useState(null);
  const [confidence, setConfidence] = useState(0.25);
  const [iou, setIou] = useState(0.45);
  const [samples, setSamples] = useState([]);
  const fileRef = useRef();

  useEffect(() => {
    fetch('/api/v1/sample-shelves')
      .then((r) => r.json())
      .then((d) => setSamples(d.samples || []))
      .catch(() => {});
  }, []);

  const processFile = useCallback(async (file, confVal = null, iouVal = null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPEG, PNG, WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be smaller than 10 MB.');
      return;
    }
    setError(null);
    setCurrentFile(file);
    const url = URL.createObjectURL(file);
    setPreview(url);

    const c = confVal !== null ? confVal : confidence;
    const i = iouVal !== null ? iouVal : iou;

    const form = new FormData();
    form.append('file', file);
    form.append('confidence', c);
    form.append('iou', i);
    if (storeName.trim()) {
      form.append('store_name', storeName.trim());
    }

    try {
      onLoading(true);
      const res = await fetch('/api/v1/predict', { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Server error ${res.status}`);
      }
      const data = await res.json();
      onResult(data, url);
    } catch (e) {
      setError(e.message);
    } finally {
      onLoading(false);
    }
  }, [confidence, iou, storeName, onLoading, onResult]);

  const loadSample = useCallback(async (sample) => {
    try {
      onLoading(true);
      setError(null);
      const res = await fetch(`/static/samples/${sample.filename}`);
      if (!res.ok) throw new Error('Could not fetch sample image');
      const blob = await res.blob();
      const file = new File([blob], sample.filename, { type: 'image/jpeg' });
      processFile(file);
    } catch (err) {
      setError(`Failed to load sample: ${err.message}`);
      onLoading(false);
    }
  }, [processFile, onLoading]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    processFile(file);
  }, [processFile]);

  const onFileChange = useCallback((e) => {
    processFile(e.target.files[0]);
    e.target.value = '';
  }, [processFile]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Optional Store/Shelf label */}
      <div>
        <label htmlFor="store-name-input" style={{ display: 'block', fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '5px' }}>
          Store / Aisle Label <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>(optional)</span>
        </label>
        <input
          id="store-name-input"
          type="text"
          className="text-input"
          placeholder="e.g. Aisle 2 — Biscuits & Snacks"
          value={storeName}
          onChange={(e) => setStoreName(e.target.value)}
        />
      </div>

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click(); }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        style={{
          border: `2px dashed ${dragOver ? '#3b82f6' : 'var(--border-subtle)'}`,
          borderRadius: 'var(--radius-lg)',
          padding: preview ? '0.6rem' : '2rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.85rem',
          cursor: 'pointer',
          background: dragOver
            ? 'rgba(59, 130, 246, 0.09)'
            : preview
            ? 'rgba(0,0,0,0.2)'
            : 'rgba(255, 255, 255, 0.02)',
          transition: 'var(--transition)',
          position: 'relative',
          overflow: 'hidden',
          minHeight: '200px',
        }}
      >
        {preview ? (
          <>
            <img
              src={preview}
              alt="Shelf preview"
              style={{
                width: '100%',
                maxHeight: '240px',
                objectFit: 'cover',
                borderRadius: 'var(--radius-md)',
                opacity: isLoading ? 0.45 : 1,
                transition: 'opacity 0.3s',
              }}
            />
            {isLoading && (
              <div style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                background: 'rgba(7, 9, 14, 0.65)',
                backdropFilter: 'blur(4px)',
              }}>
                <div className="spinner" />
                <p style={{ color: '#60a5fa', fontSize: '0.85rem', fontWeight: 600 }}>
                  Analyzing shelf products...
                </p>
              </div>
            )}
            {!isLoading && (
              <button
                type="button"
                aria-label="Clear selected image"
                onClick={(e) => { e.stopPropagation(); setPreview(null); setCurrentFile(null); onResult(null, null); }}
                style={{
                  position: 'absolute',
                  top: '14px',
                  right: '14px',
                  background: 'rgba(7, 9, 14, 0.8)',
                  border: '1px solid var(--border-hover)',
                  borderRadius: '50%',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#fff',
                }}
              >
                <X size={15} />
              </button>
            )}
          </>
        ) : (
          <>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '18px',
              background: 'rgba(59, 130, 246, 0.12)',
              border: '1px solid rgba(59, 130, 246, 0.28)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Upload size={26} color="#3b82f6" />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontWeight: 700, fontSize: '0.96rem', marginBottom: '3px' }}>
                Drop a shelf photo here
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                JPEG · PNG · WebP up to 10 MB
              </p>
            </div>
            <span className="badge badge-blue">Browse or Take Photo</span>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={onFileChange}
        />
      </div>

      {/* Quick Test Samples */}
      {samples.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Quick Test Samples
            </span>
            <span className="badge badge-purple" style={{ fontSize: '0.66rem' }}>
              <Sparkles size={10} /> 1-Click
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
            {samples.slice(0, 3).map((s, idx) => (
              <button
                key={s.id}
                type="button"
                className="btn btn-secondary"
                disabled={isLoading}
                onClick={() => loadSample(s)}
                style={{ padding: '8px 6px', fontSize: '0.74rem' }}
              >
                <Camera size={13} color="#60a5fa" />
                <span>Shelf #{idx + 1}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Controls */}
      <div style={{
        padding: '1rem',
        borderRadius: 'var(--radius-md)',
        background: 'rgba(255,255,255,0.025)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}>
        <p style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Inference Controls
        </p>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <label htmlFor="conf-slider" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Confidence Threshold</label>
            <span className="badge badge-blue">{confidence.toFixed(2)}</span>
          </div>
          <input id="conf-slider" type="range" min={0.01} max={0.80} step={0.01} value={confidence}
            onChange={(e) => setConfidence(parseFloat(e.target.value))} />
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <label htmlFor="iou-slider" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>NMS IoU Threshold</label>
            <span className="badge badge-blue">{iou.toFixed(2)}</span>
          </div>
          <input id="iou-slider" type="range" min={0.1} max={0.9} step={0.01} value={iou}
            onChange={(e) => setIou(parseFloat(e.target.value))} />
        </div>

        <div style={{
          padding: '8px 10px',
          borderRadius: 'var(--radius-sm)',
          background: 'rgba(59, 130, 246, 0.08)',
          border: '1px solid rgba(59, 130, 246, 0.2)',
          fontSize: '0.72rem',
          color: '#93c5fd',
          lineHeight: 1.45,
        }}>
          Tip: <strong>0.20–0.30</strong> gives crisp accuracy for <strong>v0.4.0-2stage</strong>. Lower to <strong>0.08–0.15</strong> for very crowded or unseen store lighting.
        </div>

        <div style={{ display: 'flex', gap: '8px', flexDirection: 'column' }}>
          {preview && currentFile && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={isLoading}
              onClick={() => processFile(currentFile)}
            >
              <Zap size={15} />
              <span>Re-run at Conf {confidence.toFixed(2)}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: '100%' }}
            disabled={isLoading}
            onClick={() => fileRef.current?.click()}
          >
            <ImageIcon size={15} />
            <span>{preview ? 'Choose Different Image' : 'Select Shelf Image'}</span>
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div role="alert" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 12px',
          borderRadius: 'var(--radius-md)',
          background: 'rgba(244, 63, 94, 0.1)',
          border: '1px solid rgba(244, 63, 94, 0.35)',
          color: '#fb7185',
          fontSize: '0.8rem',
        }}>
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
