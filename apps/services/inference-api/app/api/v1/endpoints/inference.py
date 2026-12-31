"""
VIF SmartShelf — Inference & Shelf Intelligence API Endpoints
"""
import io
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, List
from fastapi import APIRouter, File, Form, UploadFile, HTTPException, Query, status
from PIL import Image

from app.core.config import get_settings
from app.schemas.detection import ShelfAnalysisResponse
from app.services.detector import ShelfDetector
from app.services.shelf_intelligence import ShelfIntelligence

router = APIRouter()


@router.post("/predict", response_model=ShelfAnalysisResponse, status_code=status.HTTP_200_OK)
async def predict_shelf(
    file: UploadFile = File(..., description="Shelf photo (JPEG/PNG/WebP)"),
    confidence: Optional[float] = Form(0.25, ge=0.01, le=1.0, description="Confidence threshold"),
    iou: Optional[float] = Form(0.45, ge=0.01, le=1.0, description="NMS IOU threshold"),
    store_name: Optional[str] = Form("Live Shelf Scan", description="Optional store label for audit history"),
):
    """
    Run product recognition and inventory intelligence on an uploaded kirana shelf image.
    Returns:
    - Bounding boxes and labels for each detected product
    - Inferred shelf rows/tiers
    - Out-of-stock void gaps
    - Brand facing distribution
    - Shelf occupancy percentage and planogram compliance score
    """
    settings = get_settings()

    # Content type check
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type: {file.content_type}. Please upload an image (JPEG/PNG/WebP).",
        )

    # Read bytes and validate size
    contents = await file.read()
    if len(contents) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image size exceeds maximum limit of {settings.max_upload_size_mb} MB.",
        )

    try:
        image = Image.open(io.BytesIO(contents))
        image.load()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Corrupt or unreadable image file: {str(e)}",
        )

    w, h = image.size
    detector = ShelfDetector.get_instance()
    raw_detections, elapsed_ms = detector.predict(
        image, conf_threshold=confidence, iou_threshold=iou
    )

    (
        clustered_detections,
        shelf_tiers,
        void_gaps,
        brand_breakdown,
        occupancy_pct,
        compliance_score,
    ) = ShelfIntelligence.analyze_shelf(raw_detections, image_width=w, image_height=h)

    unique_skus = len(set(d.class_id for d in clustered_detections))

    # MLOps Telemetry & Prometheus metrics recording
    try:
        from app.api.v1.endpoints.metrics import metrics_collector
        metrics_collector.record_inference(
            latency_ms=elapsed_ms,
            detections_count=len(clustered_detections),
            oos_gaps_count=len(void_gaps),
            occupancy_pct=occupancy_pct,
        )
    except Exception:
        pass

    audit_id = f"audit_{uuid.uuid4().hex[:12]}"
    timestamp_iso = datetime.now(timezone.utc).isoformat()

    # Record scan in live Audit History & publish Kafka event
    audit_record = {
        "audit_id": audit_id,
        "store_name": (store_name or "Live Shelf Scan").strip() or "Live Shelf Scan",
        "timestamp": timestamp_iso,
        "items_detected": len(clustered_detections),
        "unique_skus": unique_skus,
        "occupancy_pct": occupancy_pct,
        "compliance_score": compliance_score,
        "void_gaps_count": len(void_gaps),
        "dominant_brand": brand_breakdown[0].brand if brand_breakdown else "N/A",
        "model_version": settings.model_version,
        "inference_time_ms": elapsed_ms,
    }
    try:
        from app.api.v1.endpoints.audits import _audit_store
        _audit_store.insert(0, audit_record)
    except Exception:
        pass

    try:
        from app.services.event_publisher import KafkaEventPublisher
        KafkaEventPublisher.get_instance().publish_audit_completed(audit_record)
    except Exception:
        pass

    return ShelfAnalysisResponse(
        audit_id=audit_id,
        timestamp=timestamp_iso,
        image_width=w,
        image_height=h,
        total_items_detected=len(clustered_detections),
        unique_skus_detected=unique_skus,
        estimated_shelf_occupancy_pct=occupancy_pct,
        shelf_tiers=shelf_tiers,
        detections=clustered_detections,
        out_of_stock_gaps=void_gaps,
        brand_breakdown=brand_breakdown,
        planogram_compliance_score=compliance_score,
        inference_time_ms=elapsed_ms,
        model_version=settings.model_version,
    )


@router.get("/model-info")
async def get_model_info():
    """Returns live metadata and held-out test metrics for the active deployed model."""
    settings = get_settings()
    detector = ShelfDetector.get_instance()
    candidates = [
        Path("artifacts/models/smartshelf"),
        Path("../../../artifacts/models/smartshelf"),
        Path("d:/smartshelf/artifacts/models/smartshelf"),
    ]
    model_dir = next((p for p in candidates if (p / "model_metadata.json").exists()), None)
    metadata = {}
    metrics = {}
    if model_dir:
        try:
            metadata = json.loads((model_dir / "model_metadata.json").read_text(encoding="utf-8"))
        except Exception:
            pass
        if (model_dir / "metrics_test.json").exists():
            try:
                metrics = json.loads((model_dir / "metrics_test.json").read_text(encoding="utf-8"))
            except Exception:
                pass
    return {
        "model_version": settings.model_version,
        "model_loaded": detector.model_loaded,
        "detection_mode": detector.mode,
        "active_device": detector.device,
        "active_weights": detector.model_path,
        "stage_a_weights": detector.product_model_path,
        "num_classes": len(detector.classes),
        "metadata": metadata,
        "metrics": metrics,
    }


@router.get("/sample-shelves")
async def list_sample_shelves():
    """
    Returns a list of sample shelf image paths from the Indian Grocery dataset
    to enable instant 1-click test inference in the web frontend.
    """
    candidates = [
        Path("Grocery_Items.v45i.yolo26/test/images"),
        Path("../../Grocery_Items.v45i.yolo26/test/images"),
        Path("d:/smartshelf/Grocery_Items.v45i.yolo26/test/images"),
    ]
    samples = []
    for c in candidates:
        if c.exists():
            img_files = list(c.glob("*.jpg"))[:6]
            for img in img_files:
                samples.append({
                    "id": img.stem,
                    "filename": img.name,
                    "path": str(img.resolve()),
                    "label": f"Kirana Shelf Test {len(samples) + 1}"
                })
            break
    return {"samples": samples}
