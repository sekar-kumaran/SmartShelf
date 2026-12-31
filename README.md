# VIF SmartShelf

**Two-Stage Indian Retail Shelf Vision & Event-Driven Microservices (`v0.5.0-microservices`)**

An end-to-end computer-vision platform for Indian kirana stores and supermarkets. Upload any shelf photo to detect physical products, identify FMCG brands/SKUs across **1,816 classes**, cluster items into horizontal shelf tiers, flag out-of-stock (OOS) void gaps, and stream audit events through **Apache Kafka** into a **NestJS** analytics microservice.

---

## Architecture (2-Stage CV + Event-Driven Microservices)

```text
[React 18 + Vite Web App (:3000)]
        │  /api, /health, /static proxy (Nginx in Docker)
        ▼
[FastAPI Inference Service (:8000)]  ──► publishes `shelf.audit.completed` ──► [Apache Kafka (KRaft) :9092]
        │                                                                                  │
        ├── Stage A — 1-Class Product Detector (YOLOv8s, imgsz=960)                        ▼
        │     product_detector.pt (22.58 MB) / product_detector.onnx (44.58 MB)  [NestJS Audit Gateway (:3001)]
        │     High-recall localization of every physical product on the shelf      (Node.js + TypeScript + KafkaJS)
        │                                                                          • Consumes `shelf.audit.completed`
        ├── Stage B — 1,816-SKU Recognizer (YOLOv8s, imgsz=640, 100+20 epochs)     • Idempotent dedup by `audit_id`
        │     best.pt (23.97 MB) / best.onnx (47.44 MB)                            • Exposes /health, /api/v1/events,
        │     IoU-matched (≥ 0.40) brand/SKU labeling; unmatched stay              • /api/v1/summary
        │     honestly labeled "Retail Product"
        │
        └── ShelfIntelligence Engine
              Row clustering · Brand facing share · OOS void gap detection · Compliance score
```

When `product_detector.pt` is absent, `ShelfDetector` automatically falls back to single-stage `best.pt` inference (and to a lightweight heuristic demo mode if PyTorch/Ultralytics weights are unavailable).

---

## Verified Held-Out Test Benchmarks

Dataset: **Grocery_Items.v45i.yolo26** (IIT Patna / Roboflow Universe, Public Domain) — **5,983 images** (`4,922` train / `750` val / `311` test), **76,306 bounding boxes**, **1,816 Indian FMCG SKU classes**.  
Trained on **Kaggle `2× Tesla T4` GPUs (DDP)** with AdamW + cosine LR schedule.

### Model Progression (Test Split: 311 Images)

| Model | Task | Test mAP@50 | Test mAP@50–95 | Precision | Recall | T4 Latency |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `v0.1.0` (Colab 15-ep SGD) | 1,816 SKUs | 27.17% | 18.41% | 30.89% | 29.97% | 10.58 ms |
| `v0.3.0` Stage 1 (100 ep) | 1,816 SKUs | 46.52% | 32.52% | 47.74% | 50.32% | 11.60 ms |
| **`v0.3.0` Stage 2 Winner (100+20 ep)** | **1,816 SKUs** | **47.07%** | **33.32%** | **49.00%** | **51.08%** | **11.46 ms (~87 FPS)** |
| **`Stage A` (`imgsz=960`, 45 ep)** | **1-class `product`** | **71.79%** *(Val peak 78.87%)* | **47.87%** | **77.67%** | **76.06%** | **19.14 ms (~52 FPS)** |

### Unseen Real-World Indian Supermarket Evaluation (`conf=0.25`, CPU)

| Shelf Image | Stage B Only (`v0.3.0`) | **2-Stage Fusion (`v0.4.0-2stage`)** | Warm CPU Speed |
| :--- | ---: | ---: | ---: |
| `Shelf #1` (test split, baby-pants packs) | 2 items | **6 items (2 tiers)** | 3,311 ms cold |
| Unseen `GREENS_HYPER_MARKET_1.jpg` (4288×3216) | 23 items | **104 items** *(33 named SKUs + 71 counted)* | **884 ms** |
| Unseen `Supermarket_Rice_Brands_02.jpg` (3603×1856) | 1 item | **25 items** *(Rice 0.55, 0.52 · 4 tiers)* | **553 ms** |

---

## Features

- **Vision Inspector:** Drag-and-drop or browse shelf photos (JPEG/PNG/WebP up to 10 MB), optional Store/Aisle label, 1-click Quick Test Samples, confidence & NMS IoU sliders, interactive `Boxes` / `Labels` / `OOS Gaps` toggles, edge-clamped labels, hover-synced SKU filter list.
- **Shelf Intelligence:** Detected item count, unique SKUs, shelf occupancy %, compliance score, inferred row-by-row Shelf Tier Map, Brand Facing Distribution bars, and OOS gap alerts.
- **SKU Catalog (`1,816` classes):** Live search, category pills, and pagination backed by `/api/v1/catalog`.
- **Audit Log:** Automatically records every live shelf scan (in-memory store with 3 initial sample audits).
- **Live Model Card Modal:** Reads real verified metrics, architecture, training pipeline, and SHA-256 hashes from `/api/v1/model-info`.
- **Responsive UI:** Tested on desktop (`1440×900`) and mobile (`390×844`) with 0 console errors.
- **Observability:** Prometheus metrics exposed at `/metrics` and readiness/liveness probes at `/health/ready` and `/health/live`.

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health/live` | Liveness probe |
| `GET` | `/health/ready` | Readiness probe (`model_loaded`, `model_version`, real `device`) |
| `GET` | `/metrics` | Prometheus-formatted inference telemetry |
| `GET` | `/api/v1/model-info` | Live model metadata, `detection_mode`, and test metrics |
| `POST` | `/api/v1/predict` | Multipart image upload (`file`, `confidence`, `iou`, optional `store_name`) |
| `GET` | `/api/v1/sample-shelves` | Lists sample shelf test images served from `/static/samples` |
| `GET` | `/api/v1/catalog` | Search, category filter, and paginate all 1,816 SKUs |
| `GET` / `POST` | `/api/v1/audits` | Retrieve or save shelf audit records (FastAPI) |

### NestJS Audit Gateway (`:3001`, Kafka Consumer Microservice)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health + live Kafka consumer connection status |
| `GET` | `/api/v1/events` | Lists consumed `shelf.audit.completed` events (`?limit=&store=`) |
| `GET` | `/api/v1/summary` | Real-time aggregated KPIs (total scans, items, OOS alerts, avg occupancy/compliance, top brands) |
| `POST` | `/api/v1/events` | Direct REST ingest fallback (deduplicated by `audit_id`) |

Interactive OpenAPI docs are available at `http://127.0.0.1:8000/docs`.

---

## Repository Structure

```text
SmartShelf/
├── apps/
│   ├── web/                                   # React 18 + Vite responsive frontend
│   │   └── src/components/                    # Navbar, UploadPanel, ShelfViewer, AnalyticsPanel, CatalogPanel, AuditHistory, ModelCardModal
│   ├── services/
│   │   ├── inference-api/                     # FastAPI inference API (Python 3.11 + Kafka producer)
│   │   │   ├── app/api/v1/endpoints/          # health, inference, catalog, audits, metrics
│   │   │   ├── app/core/config.py             # Pydantic settings (v0.4.0-2stage + Kafka config)
│   │   │   ├── app/schemas/detection.py       # Request/response schemas
│   │   │   ├── app/services/detector.py       # 2-stage IoU fusion engine
│   │   │   ├── app/services/event_publisher.py # Fault-tolerant Kafka producer singleton
│   │   │   ├── app/services/shelf_intelligence.py # Row clustering, OOS gaps, compliance
│   │   │   └── tests/                         # pytest suite (12 tests)
│   │   └── audit-gateway/                     # NestJS + TypeScript + KafkaJS consumer microservice
│   │       └── src/audit/                     # controller, service, Kafka consumer, unit tests
├── artifacts/models/smartshelf/               # Metadata, metrics, class_mapping, training CSVs (binaries .gitignore'd)
├── ml/
│   ├── configs/                               # Training & MLflow YAML configs
│   ├── notebooks/
│   │   ├── VIF_SmartShelf_StageA_ProductDetector.ipynb  # Stage A 1-class (imgsz=960) Kaggle pipeline
│   │   └── VIF_SmartShelf_Kaggle_Pipeline.ipynb         # Stage B 1,816-SKU (100+20 ep) Kaggle pipeline
│   └── src/                                   # CLI train/evaluate/export/inspection utilities
├── infra/docker/                              # API & Web Dockerfiles
├── docs/                                      # Architecture & benchmark documentation
├── docker-compose.yml                         # Local multi-service setup
└── dvc.yaml                                   # Data/pipeline tracking spec
```

> **Note:** Large binary weights (`*.pt`, `*.onnx`) and the raw dataset (`Grocery_Items.v45i.yolo26/`) are intentionally excluded via `.gitignore`. Place `product_detector.pt` and `best.pt` in `artifacts/models/smartshelf/` to run full 2-stage inference.

---

## Quick Start (Local Development)

**Prerequisites:** Python 3.11+, Node.js 18+

```bash
# 1. Clone the repository
git clone https://github.com/sekar-kumaran/SmartShelf.git
cd SmartShelf

# 2. Backend (FastAPI inference API on :8000)
cd apps/services/inference-api
uvicorn app.main:app --host 127.0.0.1 --port 8000

# 3. Frontend (React + Vite on :3000, in a new terminal)
cd apps/web
npm install
npm run dev -- --host 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000/` in your browser.

### Running Full Distributed Stack with Docker Compose

```bash
# Starts PostgreSQL + Apache Kafka (KRaft) + FastAPI + NestJS Audit Gateway + React/Nginx + MLflow
docker compose up --build
```

### Running Tests & Production Build

```bash
# Backend tests (FastAPI)
cd apps/services/inference-api
pytest -q

# Audit Gateway build & unit tests (NestJS + TypeScript)
cd apps/services/audit-gateway
npm test

# Frontend production build (React + Vite)
cd apps/web
npm run build
```

---

## Known Limitations & Next Steps

- **Stage A (`71.79% mAP@50`) vs Stage B (`47.07% mAP@50`):** Physical product counting and OOS detection are strong across unseen stores; fine-grained 1,816-SKU identification is moderate because 4,922 training images average ~2.7 images/class. Rare or unseen products may be labeled generically as `"Retail Product"` or occasionally misclassified.
- **Audit persistence:** Audit history is currently stored in memory (`_audit_store`) for easy local startup without requiring a running database; PostgreSQL/Alembic wiring is scoped for production deployment.
- **Row occupancy heuristic:** Overall shelf occupancy and per-tier fullness currently use geometric heuristics rather than calibrated physical shelf widths.
- **Planned upgrade:** Replace Stage B with a cropped-box visual embedding matcher (e.g., DINOv2 / CLIP) or collapse sparse tail SKUs into brand-level groups.

---

## License

- **Dataset:** Public Domain (IIT Patna / Roboflow Universe).
- **Application code:** MIT License (see repository docs).
