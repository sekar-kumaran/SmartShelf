export interface ShelfAuditEvent {
  audit_id: string;
  store_name: string;
  timestamp: string;
  items_detected: number;
  unique_skus: number;
  occupancy_pct: number;
  compliance_score: number;
  void_gaps_count: number;
  dominant_brand: string;
  model_version?: string;
  inference_time_ms?: number;
}

export interface AuditSummary {
  total_audits: number;
  total_items_counted: number;
  total_oos_alerts: number;
  avg_occupancy_pct: number;
  avg_compliance_score: number;
  top_brands: Array<{ brand: string; audits: number }>;
  last_event_at: string | null;
}
