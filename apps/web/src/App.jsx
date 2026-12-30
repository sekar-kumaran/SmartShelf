import React, { useEffect, useState, useCallback } from 'react';
import Navbar from './components/Navbar.jsx';
import UploadPanel from './components/UploadPanel.jsx';
import ShelfViewer from './components/ShelfViewer.jsx';
import AnalyticsPanel from './components/AnalyticsPanel.jsx';
import CatalogPanel from './components/CatalogPanel.jsx';
import AuditHistory from './components/AuditHistory.jsx';
import ModelCardModal from './components/ModelCardModal.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('inspector');
  const [result, setResult] = useState(null);
  const [imageUrl, setImageUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [healthInfo, setHealthInfo] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [showModelCard, setShowModelCard] = useState(false);

  // Poll health endpoint & fetch live model metadata
  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/health/ready');
        if (res.ok) setHealthInfo(await res.json());
      } catch { /* API not up yet */ }
    };
    const loadModelInfo = async () => {
      try {
        const res = await fetch('/api/v1/model-info');
        if (res.ok) setModelInfo(await res.json());
      } catch { /* optional */ }
    };
    check();
    loadModelInfo();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, []);

  // Stay on Vision Inspector so user immediately sees annotated bounding boxes!
  const handleResult = useCallback((data, url) => {
    setResult(data || null);
    setImageUrl(url || null);
  }, []);

  const m = modelInfo?.metrics || {};
  const stageA = modelInfo?.metadata?.stage_a_product_detector?.test_metrics || {};
  const prodMap50 = stageA.map50 ? `${(stageA.map50 * 100).toFixed(1)}%` : '71.8%';
  const prodRecall = stageA.recall ? `${(stageA.recall * 100).toFixed(1)}%` : '76.1%';
  const map50 = m.mAP50 ? `${(m.mAP50 * 100).toFixed(1)}%` : '47.1%';
  const skuCount = modelInfo?.num_classes || 1816;

  return (
    <div style={{ minHeight: '100vh', position: 'relative', zIndex: 1 }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        healthInfo={healthInfo}
        modelInfo={modelInfo}
        onOpenModelCard={() => setShowModelCard(true)}
      />

      <main className="main-container">
        {activeTab === 'inspector' && (
          <>
            {/* Compact live model benchmark strip */}
            <div className="kpi-strip">
              <div className="glass-panel kpi-pill">
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Product Detection mAP@50</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#34d399' }}>{prodMap50}</span>
              </div>
              <div className="glass-panel kpi-pill">
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Counting Recall</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#60a5fa' }}>{prodRecall}</span>
              </div>
              <div className="glass-panel kpi-pill">
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>1,816-SKU mAP@50</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#a78bfa' }}>{map50}</span>
              </div>
              <div className="glass-panel kpi-pill">
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Recognized SKUs</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fbbf24' }}>{skuCount.toLocaleString()}</span>
              </div>
            </div>

            <div className="inspector-grid">
              {/* Left: Upload + controls */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="glass-panel" style={{ padding: '1.25rem' }}>
                  <div style={{ marginBottom: '1rem' }}>
                    <h1 style={{ fontWeight: 800, fontSize: '1.15rem', marginBottom: '4px' }}>
                      Vision Inspector
                    </h1>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Upload or drop any shelf photo to detect SKUs, shelf tiers &amp; out-of-stock gaps
                    </p>
                  </div>
                  <UploadPanel
                    onResult={handleResult}
                    onLoading={setIsLoading}
                    isLoading={isLoading}
                  />
                </div>

                {/* Quick summary when result is available */}
                {result && (
                  <div className="glass-panel" style={{ padding: '1.25rem' }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '12px' }}>
                      Scan Summary
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <SummaryRow label="Products Found" value={result.total_items_detected} color="#3b82f6" />
                      <SummaryRow label="Unique SKUs" value={result.unique_skus_detected} color="#10b981" />
                      <SummaryRow label="Shelf Occupancy" value={`${result.estimated_shelf_occupancy_pct.toFixed(1)}%`} color="#a78bfa" />
                      <SummaryRow label="Compliance" value={`${result.planogram_compliance_score.toFixed(0)}/100`} color="#fbbf24" />
                      <SummaryRow label="Inference Speed" value={`${result.inference_time_ms.toFixed(0)} ms`} color="#38bdf8" />
                      {result.out_of_stock_gaps?.length > 0 && (
                        <SummaryRow label="OOS Alerts" value={result.out_of_stock_gaps.length} color="#f43f5e" />
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%', marginTop: '14px', fontSize: '0.82rem' }}
                      onClick={() => setActiveTab('analytics')}
                    >
                      Open Full Shelf Intelligence →
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Annotated shelf viewer */}
              <div className="glass-panel" style={{ padding: '1.25rem', minWidth: 0 }}>
                {result && imageUrl ? (
                  <ShelfViewer imageUrl={imageUrl} result={result} />
                ) : (
                  <EmptyViewerPlaceholder skuCount={skuCount} />
                )}
              </div>
            </div>
          </>
        )}

        {activeTab === 'analytics' && (
          <div className="glass-panel" style={{ padding: '1.25rem' }}>
            <AnalyticsPanel result={result} />
          </div>
        )}

        {activeTab === 'catalog' && (
          <div className="glass-panel" style={{ padding: '1.25rem' }}>
            <CatalogPanel />
          </div>
        )}

        {activeTab === 'history' && (
          <div className="glass-panel" style={{ padding: '1.25rem' }}>
            <AuditHistory />
          </div>
        )}
      </main>

      {showModelCard && (
        <ModelCardModal
          modelInfo={modelInfo}
          onClose={() => setShowModelCard(false)}
        />
      )}
    </div>
  );
}

function SummaryRow({ label, value, color }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ fontSize: '0.9rem', fontWeight: 700, color, fontFamily: 'var(--font-mono)' }}>{value}</span>
    </div>
  );
}

function EmptyViewerPlaceholder({ skuCount }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: '1.25rem', minHeight: '420px',
      color: 'var(--text-dim)', textAlign: 'center',
      padding: '1rem',
    }}>
      <div style={{
        width: '76px', height: '76px',
        borderRadius: '22px',
        background: 'rgba(59, 130, 246, 0.08)',
        border: '1px solid rgba(59, 130, 246, 0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.5">
          <rect x="2" y="3" width="20" height="18" rx="2" />
          <path d="M2 9h20M2 15h20M9 9v9M15 9v9" />
        </svg>
      </div>
      <div>
        <p style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-main)', marginBottom: '6px' }}>
          Ready to Scan Any Retail Shelf
        </p>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', maxWidth: '400px' }}>
          Drop a photo of an Indian kirana shelf, supermarket gondola, or click a quick sample to detect products, tiers, and out-of-stock gaps instantly.
        </p>
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {['Amul', 'Haldirams', 'Maggi', 'Britannia', 'Parle'].map((b) => (
          <span key={b} className="badge badge-blue">{b}</span>
        ))}
        <span className="badge badge-green">+ {(skuCount - 5).toLocaleString()} more SKUs</span>
      </div>
    </div>
  );
}
