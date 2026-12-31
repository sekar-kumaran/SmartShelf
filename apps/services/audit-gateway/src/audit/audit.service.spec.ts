import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  it('ingests events idempotently and computes accurate summary metrics', () => {
    const svc = new AuditService();

    const ok1 = svc.recordEvent({
      audit_id: 'audit_001',
      store_name: 'Sri Ganesh Kirana',
      timestamp: '2026-12-31T06:00:00Z',
      items_detected: 24,
      unique_skus: 8,
      occupancy_pct: 80,
      compliance_score: 90,
      void_gaps_count: 1,
      dominant_brand: 'Britannia',
    });
    const dup = svc.recordEvent({
      audit_id: 'audit_001',
      store_name: 'Sri Ganesh Kirana',
      timestamp: '2026-12-31T06:00:00Z',
      items_detected: 24,
      unique_skus: 8,
      occupancy_pct: 80,
      compliance_score: 90,
      void_gaps_count: 1,
      dominant_brand: 'Britannia',
    });
    const ok2 = svc.recordEvent({
      audit_id: 'audit_002',
      store_name: 'Apna Bazaar',
      timestamp: '2026-12-31T06:05:00Z',
      items_detected: 10,
      unique_skus: 4,
      occupancy_pct: 60,
      compliance_score: 70,
      void_gaps_count: 3,
      dominant_brand: 'Britannia',
    });

    assert.equal(ok1, true);
    assert.equal(dup, false);
    assert.equal(ok2, true);
    assert.equal(svc.listEvents(10).length, 2);
    assert.equal(svc.listEvents(10, 'apna').length, 1);

    const summary = svc.getSummary();
    assert.equal(summary.total_audits, 2);
    assert.equal(summary.total_items_counted, 34);
    assert.equal(summary.total_oos_alerts, 4);
    assert.equal(summary.avg_occupancy_pct, 70);
    assert.equal(summary.avg_compliance_score, 80);
    assert.equal(summary.top_brands[0].brand, 'Britannia');
    assert.equal(summary.top_brands[0].audits, 2);
  });
});
