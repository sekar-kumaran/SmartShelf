"""
VIF SmartShelf — Prometheus Metrics Endpoint
Exposes operational & ML telemetry for Grafana / Prometheus scraping.
"""
import time
from fastapi import APIRouter, Response

router = APIRouter()

# In-memory metrics storage (lightweight without external heavy dependencies)
class MetricsCollector:
    def __init__(self):
        self.request_count = 0
        self.total_latency_ms = 0.0
        self.total_detections = 0
        self.total_oos_gaps = 0
        self.last_occupancy_pct = 0.0

    def record_inference(self, latency_ms: float, detections_count: int, oos_gaps_count: int, occupancy_pct: float):
        self.request_count += 1
        self.total_latency_ms += latency_ms
        self.total_detections += detections_count
        self.total_oos_gaps += oos_gaps_count
        self.last_occupancy_pct = occupancy_pct

    def generate_prometheus_text(self) -> str:
        lines = [
            "# HELP smartshelf_inference_requests_total Total number of shelf inference requests processed.",
            "# TYPE smartshelf_inference_requests_total counter",
            f"smartshelf_inference_requests_total {self.request_count}",
            "",
            "# HELP smartshelf_inference_latency_seconds_sum Total inference duration in seconds.",
            "# TYPE smartshelf_inference_latency_seconds_sum counter",
            f"smartshelf_inference_latency_seconds_sum {self.total_latency_ms / 1000.0:.4f}",
            "",
            "# HELP smartshelf_inference_latency_seconds_count Number of inference latency measurements.",
            "# TYPE smartshelf_inference_latency_seconds_count counter",
            f"smartshelf_inference_latency_seconds_count {self.request_count}",
            "",
            "# HELP smartshelf_detections_total Total product SKUs recognized across all shelf audits.",
            "# TYPE smartshelf_detections_total counter",
            f"smartshelf_detections_total {self.total_detections}",
            "",
            "# HELP smartshelf_oos_gaps_total Total out-of-stock void gaps discovered.",
            "# TYPE smartshelf_oos_gaps_total counter",
            f"smartshelf_oos_gaps_total {self.total_oos_gaps}",
            "",
            "# HELP smartshelf_shelf_occupancy_ratio Most recent shelf inventory occupancy percentage (0.0 - 1.0).",
            "# TYPE smartshelf_shelf_occupancy_ratio gauge",
            f"smartshelf_shelf_occupancy_ratio {self.last_occupancy_pct / 100.0:.3f}",
            ""
        ]
        return "\n".join(lines)

metrics_collector = MetricsCollector()


@router.get("/metrics")
async def get_metrics():
    """Returns Prometheus formatted metrics."""
    return Response(content=metrics_collector.generate_prometheus_text(), media_type="text/plain; version=0.0.4")
