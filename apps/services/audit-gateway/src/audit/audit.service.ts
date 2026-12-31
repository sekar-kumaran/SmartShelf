import { Injectable } from '@nestjs/common';
import { AuditSummary, ShelfAuditEvent } from './audit-event.interface';

@Injectable()
export class AuditService {
  private readonly maxEvents = 500;
  private readonly events: ShelfAuditEvent[] = [];
  private readonly seenIds = new Set<string>();

  /**
   * Idempotently ingest a shelf audit event (deduplicates by audit_id).
   */
  recordEvent(event: ShelfAuditEvent): boolean {
    if (!event.audit_id || this.seenIds.has(event.audit_id)) {
      return false;
    }
    this.seenIds.add(event.audit_id);
    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      const removed = this.events.pop();
      if (removed) {
        this.seenIds.delete(removed.audit_id);
      }
    }
    return true;
  }

  listEvents(limit = 50, store?: string): ShelfAuditEvent[] {
    const safeLimit = Math.max(1, Math.min(200, limit));
    const filtered = store
      ? this.events.filter((e) =>
          e.store_name.toLowerCase().includes(store.toLowerCase().trim()),
        )
      : this.events;
    return filtered.slice(0, safeLimit);
  }

  getSummary(): AuditSummary {
    const total = this.events.length;
    if (total === 0) {
      return {
        total_audits: 0,
        total_items_counted: 0,
        total_oos_alerts: 0,
        avg_occupancy_pct: 0,
        avg_compliance_score: 0,
        top_brands: [],
        last_event_at: null,
      };
    }

    let items = 0;
    let oos = 0;
    let occSum = 0;
    let compSum = 0;
    const brandFreq = new Map<string, number>();

    for (const ev of this.events) {
      items += ev.items_detected || 0;
      oos += ev.void_gaps_count || 0;
      occSum += ev.occupancy_pct || 0;
      compSum += ev.compliance_score || 0;
      const brand = ev.dominant_brand || 'N/A';
      if (brand !== 'N/A') {
        brandFreq.set(brand, (brandFreq.get(brand) ?? 0) + 1);
      }
    }

    const topBrands = Array.from(brandFreq.entries())
      .map(([brand, audits]) => ({ brand, audits }))
      .sort((a, b) => b.audits - a.audits)
      .slice(0, 8);

    return {
      total_audits: total,
      total_items_counted: items,
      total_oos_alerts: oos,
      avg_occupancy_pct: Number((occSum / total).toFixed(1)),
      avg_compliance_score: Number((compSum / total).toFixed(1)),
      top_brands: topBrands,
      last_event_at: this.events[0]?.timestamp ?? null,
    };
  }
}
