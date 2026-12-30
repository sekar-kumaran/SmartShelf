import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Tag, Package, AlertTriangle, Eye, EyeOff, Search } from 'lucide-react';

const CATEGORY_COLORS = {
  'Personal Care & Hygiene': '#a78bfa',
  'Biscuits & Bakery': '#fbbf24',
  'Snacks & Namkeen': '#f97316',
  'Beverages': '#38bdf8',
  'Instant Foods & Sauces': '#fb7185',
  'Staples & Spices': '#4ade80',
  'Confectionery': '#e879f9',
  'Packaged Foods': '#94a3b8',
};

function getColor(category) {
  return CATEGORY_COLORS[category] || '#94a3b8';
}

export default function ShelfViewer({ imageUrl, result }) {
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [showBoxes, setShowBoxes] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showGaps, setShowGaps] = useState(true);
  const [filterText, setFilterText] = useState('');

  const filteredDetections = useMemo(() => {
    const dets = result?.detections || [];
    if (!filterText.trim()) return dets;
    const q = filterText.toLowerCase();
    return dets.filter(
      (d) => d.class_name.toLowerCase().includes(q) || (d.category || '').toLowerCase().includes(q)
    );
  }, [result, filterText]);

  useEffect(() => {
    if (!imageUrl || !result) return;
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;

    const draw = () => {
      const ctx = canvas.getContext('2d');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);

      const scaleX = img.naturalWidth / result.image_width;
      const scaleY = img.naturalHeight / result.image_height;
      const baseStroke = Math.max(2, Math.round(canvas.width / 480));
      const fontSize = Math.max(12, Math.round(canvas.width / 82));

      // Draw OOS void gaps
      if (showGaps) {
        result.out_of_stock_gaps?.forEach((gap) => {
          const { x1, y1, width, height } = gap.bbox;
          const gx = x1 * scaleX;
          const gy = y1 * scaleY;
          const gw = width * scaleX;
          const gh = height * scaleY;
          ctx.save();
          ctx.fillStyle = 'rgba(244, 63, 94, 0.2)';
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = baseStroke;
          ctx.setLineDash([8, 5]);
          ctx.fillRect(gx, gy, gw, gh);
          ctx.strokeRect(gx, gy, gw, gh);
          ctx.setLineDash([]);
          ctx.fillStyle = '#f43f5e';
          ctx.font = `bold ${fontSize}px Plus Jakarta Sans, sans-serif`;
          const ly = Math.max(fontSize + 4, gy + fontSize + 4);
          ctx.fillText('OOS Gap', gx + 6, ly);
          ctx.restore();
        });
      }

      // Draw product bounding boxes
      if (showBoxes) {
        filteredDetections.forEach((det) => {
          const color = getColor(det.category);
          const isHovered = det.id === hoveredId;
          const { x1, y1, width, height } = det.bbox;
          const bx = x1 * scaleX;
          const by = y1 * scaleY;
          const bw = width * scaleX;
          const bh = height * scaleY;

          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = isHovered ? baseStroke * 2.2 : baseStroke;
          ctx.fillStyle = isHovered ? `${color}33` : `${color}14`;
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeRect(bx, by, bw, bh);

          if (showLabels) {
            ctx.font = `700 ${fontSize}px Plus Jakarta Sans, sans-serif`;
            const label = `${det.class_name.slice(0, 18)} ${(det.confidence * 100).toFixed(0)}%`;
            const padX = 8;
            const boxH = fontSize + 8;
            const textW = ctx.measureText(label).width + padX * 2;
            // Clamp label inside image bounds so top-edge detections are never clipped
            const lx = Math.max(0, Math.min(bx, canvas.width - textW));
            const ly = by - boxH >= 0 ? by - boxH : Math.min(by, canvas.height - boxH);
            ctx.fillStyle = color;
            ctx.fillRect(lx, ly, textW, boxH);
            ctx.fillStyle = '#07090e';
            ctx.fillText(label, lx + padX, ly + fontSize + 1);
          }
          ctx.restore();
        });
      }
    };

    if (img.complete) draw();
    else img.onload = draw;
  }, [imageUrl, result, hoveredId, showBoxes, showLabels, showGaps, filteredDetections]);

  if (!imageUrl || !result) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Viewer toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn ${showBoxes ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
            onClick={() => setShowBoxes((v) => !v)}
          >
            {showBoxes ? <Eye size={13} /> : <EyeOff size={13} />} Boxes
          </button>
          <button
            type="button"
            className={`btn ${showLabels ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
            onClick={() => setShowLabels((v) => !v)}
          >
            <Tag size={13} /> Labels
          </button>
          <button
            type="button"
            className={`btn ${showGaps ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
            onClick={() => setShowGaps((v) => !v)}
          >
            <AlertTriangle size={13} /> OOS Gaps
          </button>
        </div>

        <span style={{
          padding: '4px 10px',
          borderRadius: 'var(--radius-full)',
          background: 'rgba(59, 130, 246, 0.12)',
          border: '1px solid rgba(59, 130, 246, 0.28)',
          fontSize: '0.72rem',
          fontFamily: 'var(--font-mono)',
          color: '#60a5fa',
        }}>
          {result.inference_time_ms?.toFixed(0)} ms · {result.model_version}
        </span>
      </div>

      {/* Annotated canvas */}
      <div style={{ position: 'relative', borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#0b0f17' }}>
        <img ref={imgRef} src={imageUrl} alt="Uploaded shelf" style={{ display: 'none' }} />
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />
        <div style={{
          position: 'absolute',
          bottom: '10px',
          left: '10px',
          display: 'flex',
          gap: '6px',
          flexWrap: 'wrap',
        }}>
          <div className="badge badge-green" style={{ backdropFilter: 'blur(8px)', background: 'rgba(7, 9, 14, 0.78)' }}>
            <Package size={12} /> {result.total_items_detected} items
          </div>
          <div className="badge badge-blue" style={{ backdropFilter: 'blur(8px)', background: 'rgba(7, 9, 14, 0.78)' }}>
            <Tag size={12} /> {result.unique_skus_detected} SKUs
          </div>
          {result.out_of_stock_gaps?.length > 0 && (
            <div className="badge badge-rose" style={{ backdropFilter: 'blur(8px)', background: 'rgba(7, 9, 14, 0.78)' }}>
              <AlertTriangle size={12} /> {result.out_of_stock_gaps.length} OOS gap{result.out_of_stock_gaps.length !== 1 ? 's' : ''}
            </div>
          )}
        </div>
      </div>

      {/* Detection list with live search */}
      <div style={{
        padding: '1rem',
        borderRadius: 'var(--radius-md)',
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid var(--border-subtle)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
          <p style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Detections ({filteredDetections.length}{filteredDetections.length !== (result.detections?.length || 0) ? ` / ${result.detections?.length}` : ''})
          </p>
          {(result.detections?.length || 0) > 0 && (
            <div style={{ position: 'relative', minWidth: '180px', maxWidth: '260px', flex: '1 1 180px' }}>
              <Search size={13} color="var(--text-dim)" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                id="detection-filter-input"
                name="detection_filter"
                type="text"
                className="text-input"
                placeholder="Filter detected SKU..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                style={{ padding: '5px 10px 5px 30px', fontSize: '0.76rem' }}
              />
            </div>
          )}
        </div>

        <div style={{ maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {filteredDetections.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textAlign: 'center', padding: '1.25rem 0' }}>
              {result.detections?.length === 0
                ? 'No products detected at this confidence threshold. Try lowering Confidence to 0.08–0.15 and click Re-run.'
                : 'No detections match your filter.'}
            </p>
          ) : (
            filteredDetections.map((det) => (
              <div
                key={det.id}
                onMouseEnter={() => setHoveredId(det.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: hoveredId === det.id ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                  border: `1px solid ${hoveredId === det.id ? 'rgba(59, 130, 246, 0.35)' : 'transparent'}`,
                  transition: 'var(--transition)',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <div style={{ width: '9px', height: '9px', borderRadius: '50%', background: getColor(det.category), flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: '0.81rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{det.class_name}</p>
                    <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{det.category}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                  {det.shelf_row && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      Row {det.shelf_row}
                    </span>
                  )}
                  <span style={{
                    fontSize: '0.74rem',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    color: det.confidence >= 0.5 ? '#10b981' : det.confidence >= 0.25 ? '#fbbf24' : '#f43f5e',
                  }}>
                    {(det.confidence * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
