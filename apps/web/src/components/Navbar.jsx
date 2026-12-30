import React from 'react';
import { Eye, BarChart2, BookOpen, Clock, ShieldCheck, Store } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, healthInfo, modelInfo, onOpenModelCard }) {
  const skuCount = modelInfo?.num_classes || 1816;
  const versionLabel = healthInfo?.model_version || modelInfo?.model_version || 'v0.3.0-100ep-ft';
  const tabs = [
    { id: 'inspector', label: 'Inspector', fullLabel: 'Vision Inspector', icon: Eye },
    { id: 'analytics', label: 'Analytics', fullLabel: 'Shelf Intelligence', icon: BarChart2 },
    { id: 'catalog', label: 'Catalog', fullLabel: `SKU Catalog (${skuCount.toLocaleString()})`, icon: BookOpen },
    { id: 'history', label: 'History', fullLabel: 'Audit Log', icon: Clock },
  ];

  const isOnline = healthInfo?.status === 'ready';

  return (
    <header className="navbar-header">
      <div className="navbar-inner">
        {/* Brand identity */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '11px',
            background: 'linear-gradient(135deg, #3b82f6 0%, #10b981 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)',
            flexShrink: 0,
          }}>
            <Store size={20} color="#fff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>
                VIF <span style={{ color: '#3b82f6' }}>SmartShelf</span>
              </span>
              <span className="badge badge-blue" style={{ fontSize: '0.68rem' }}>
                {versionLabel}
              </span>
            </div>
            <p className="mobile-hide" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              Indian Kirana &amp; Retail Vision Intelligence
            </p>
          </div>
        </div>

        {/* Navigation tabs (scrollable on mobile) */}
        <nav className="nav-tabs" aria-label="Main navigation">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`nav-tab-btn ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} color={isActive ? '#60a5fa' : 'currentColor'} />
                <span className="mobile-hide">{tab.fullLabel}</span>
                <span style={{ display: 'none' }} className="mobile-only-label">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Status / Model Card Action */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            padding: '5px 11px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
          }}>
            <div className={`pulse-dot ${isOnline ? 'online' : ''}`} />
            <span>
              {isOnline ? `Live · ${(healthInfo.device || 'cpu').toUpperCase()}` : 'Offline'}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenModelCard}
            className="btn btn-secondary"
            style={{ fontSize: '0.72rem', padding: '6px 10px' }}
          >
            <ShieldCheck size={14} color="#10b981" />
            <span>Model</span>
          </button>
        </div>
      </div>
      <style>{`
        @media (max-width: 640px) {
          .mobile-only-label { display: inline !important; }
        }
      `}</style>
    </header>
  );
}
