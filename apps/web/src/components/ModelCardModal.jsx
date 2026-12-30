import React from 'react';
import { X, Database, Shield, Cpu, Layers, BarChart2 } from 'lucide-react';

export default function ModelCardModal({ modelInfo, onClose }) {
  const version = modelInfo?.model_version || 'v0.3.0-100ep-ft';
  const metrics = modelInfo?.metrics || {};
  const meta = modelInfo?.metadata || {};
  const training = meta.training || {};
  const artifact = meta.artifact || {};
  const numClasses = modelInfo?.num_classes || 1816;
  const s1 = metrics.all_stages?.stage1_100ep;
  const s2 = metrics.all_stages?.stage2_finetuned;

  const pct = (v) => (typeof v === 'number' ? `${(v * 100).toFixed(2)}%` : '—');

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(7, 9, 14, 0.86)',
        backdropFilter: 'blur(8px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%', maxWidth: '760px', maxHeight: '90vh',
          overflowY: 'auto', padding: '1.5rem',
          display: 'flex', flexDirection: 'column', gap: '1.25rem',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px', height: '42px', borderRadius: '13px',
              background: 'linear-gradient(135deg, #3b82f6 0%, #10b981 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
            }}>
              <Cpu size={20} color="#fff" />
            </div>
            <div>
              <h2 style={{ fontWeight: 800, fontSize: '1.15rem' }}>Model &amp; Dataset Card</h2>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                VIF SmartShelf — {version} ({(modelInfo?.active_device || 'cpu').toUpperCase()})
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '6px' }}>
            <X size={20} />
          </button>
        </div>

        {/* Stage A 1-Class Product Detector metrics */}
        {meta.stage_a_product_detector?.test_metrics && (
          <Section icon={BarChart2} title="Stage A: 1-Class Product Detector (960×960)" badge="Counting & OOS">
            <Table rows={[
              ['mAP @ 0.50 IoU (Test)', `${pct(meta.stage_a_product_detector.test_metrics.map50)} (Val Peak: ${pct(meta.stage_a_product_detector.val_map50_peak)})`],
              ['mAP @ 0.50:0.95 IoU', pct(meta.stage_a_product_detector.test_metrics.map50_95)],
              ['Precision / Recall', `${pct(meta.stage_a_product_detector.test_metrics.precision)} / ${pct(meta.stage_a_product_detector.test_metrics.recall)}`],
              ['T4 GPU Latency', `${meta.stage_a_product_detector.test_metrics.inference_speed_ms_t4} ms/frame (~${Math.round(1000 / meta.stage_a_product_detector.test_metrics.inference_speed_ms_t4)} FPS)`],
              ['Artifacts', `${meta.stage_a_product_detector.filename} · ${meta.stage_a_product_detector.onnx_filename}`],
            ]} />
          </Section>
        )}

        {/* Live test metrics */}
        <Section icon={BarChart2} title="Stage B: 1,816-SKU Recognizer (Test Split, 311 Images)" badge="Live Metrics">
          <Table rows={[
            ['Winning Stage', metrics.winner_stage || 'stage2_finetuned'],
            ['mAP @ 0.50 IoU', `${pct(metrics.mAP50)}${s1 ? ` (Stage 1: ${pct(s1.mAP50)} · Old v0.1.0: 27.17%)` : ''}`],
            ['mAP @ 0.50:0.95 IoU', `${pct(metrics.mAP50_95)}${s1 ? ` (Stage 1: ${pct(s1.mAP50_95)} · Old v0.1.0: 18.41%)` : ''}`],
            ['Precision', `${pct(metrics.precision)}${s1 ? ` (Stage 1: ${pct(s1.precision)})` : ''}`],
            ['Recall', `${pct(metrics.recall)}${s1 ? ` (Stage 1: ${pct(s1.recall)})` : ''}`],
            ['T4 GPU Latency', metrics.inference_speed_ms ? `${metrics.inference_speed_ms.toFixed(2)} ms/frame (~${Math.round(1000 / metrics.inference_speed_ms)} FPS)` : '11.46 ms/frame (~87 FPS)'],
            ...(s2 ? [['Stage 2 Gain vs Stage 1', `+${((s2.mAP50 - s1.mAP50) * 100).toFixed(2)} pts mAP@50, +${((s2.mAP50_95 - s1.mAP50_95) * 100).toFixed(2)} pts mAP@50–95`]] : []),
          ]} />
        </Section>

        {/* Model architecture */}
        <Section icon={Cpu} title="Model Architecture & Artifacts" badge={(meta.architecture || 'yolov8s').replace('yolov', 'YOLOv')}>
          <Table rows={[
            ['Architecture', `Ultralytics ${(meta.architecture || 'yolov8s').replace('yolov', 'YOLOv')} — anchor-free detection head`],
            ['Classes', `${numClasses.toLocaleString()} authentic Indian FMCG SKUs`],
            ['Input Resolution', '640 × 640 × 3 (RGB, letterboxed)'],
            ['Training Hardware', training.training_hardware || 'Kaggle 2× Tesla T4 GPU (DDP)'],
            ['PyTorch Weights', `best.pt (${artifact.size_mb || 23.97} MB)${artifact.sha256 ? ` · SHA256 ${artifact.sha256.slice(0, 12)}…` : ''}`],
            ['ONNX Export', `best.onnx (${artifact.onnx_size_mb || 47.44} MB, opset ${artifact.onnx_opset || 17}, dynamic)`],
          ]} />
        </Section>

        {/* Training pipeline */}
        <Section icon={Layers} title="2-Stage Training Pipeline" badge="100 + 20 Epochs">
          <Table rows={[
            ['Stage 1 (Base)', `${training.stage1_epochs || 100} epochs · ${training.stage1_optimizer || 'AdamW (lr0=0.001, cos_lr=True, close_mosaic=10)'}`],
            ['Stage 2 (Fine-Tune)', `${training.stage2_finetune_epochs || 20} epochs · ${training.stage2_optimizer || 'AdamW (lr0=0.00015, cos_lr=True, mosaic=0.0, mixup=0.0)'}`],
            ['Effective Batch', `batch=${training.batch_size || 8} (2× T4 DDP, accumulated to nbs=${training.nominal_batch_size || 64})`],
            ['Augmentations', 'HSV jitter (kirana lighting), mosaic, mixup, scale, horizontal flip (flipud=0.0)'],
          ]} />
        </Section>

        {/* Dataset section */}
        <Section icon={Database} title="Dataset: Grocery Items v45i" badge="Public Domain">
          <Table rows={[
            ['Source', 'IIT Patna, Roboflow Universe'],
            ['Total Images', '5,983 (Train: 4,922 / Valid: 750 / Test: 311)'],
            ['Annotations', '76,306 normalized retail bounding boxes'],
            ['Top Brands', 'Amul, Maggi, Britannia, Haldirams, Parle, Cadbury, Sunfeast, Catch, Vim'],
          ]} />
        </Section>

        {/* License */}
        <Section icon={Shield} title="License & Responsible Use" badge="Public Domain">
          <div style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(16, 185, 129, 0.06)',
            border: '1px solid rgba(16, 185, 129, 0.2)',
            fontSize: '0.78rem',
            color: 'var(--text-muted)',
            lineHeight: 1.65,
          }}>
            Designed exclusively for retail inventory intelligence and planogram compliance. Dataset is Public Domain (IIT Patna / Roboflow Universe).
          </div>
        </Section>

        <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-end' }} onClick={onClose}>
          Close Card
        </button>
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, badge, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <Icon size={15} color="#3b82f6" />
        <h3 style={{ fontWeight: 700, fontSize: '0.92rem' }}>{title}</h3>
        <span className="badge badge-blue">{badge}</span>
      </div>
      {children}
    </div>
  );
}

function Table({ rows }) {
  return (
    <div style={{ borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
      {rows.map(([label, value], i) => (
        <div key={i} className="info-row" style={{
          background: i % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
          borderBottom: i < rows.length - 1 ? '1px solid var(--border-subtle)' : 'none',
        }}>
          <span className="info-label">{label}</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-main)', wordBreak: 'break-word' }}>{value}</span>
        </div>
      ))}
    </div>
  );
}
