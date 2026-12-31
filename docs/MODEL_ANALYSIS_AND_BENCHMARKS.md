# VIF SmartShelf — Model Analysis & Benchmarks (`v0.4.0-2stage`)

**Updated:** December 31, 2026  
**System Version:** `v0.4.0-2stage`  
**Active Engine:** Two-stage IoU fusion (`artifacts/models/smartshelf/product_detector.pt` + `artifacts/models/smartshelf/best.pt`)  
**Dataset:** `Grocery_Items.v45i.yolo26` — 5,983 images (4,922 train / 750 val / 311 test), 76,306 boxes, 1,816 SKU classes

---

## 1. Held-Out Test-Split Benchmarks (311 Images)

| Model | Task | Test mAP@50 | Test mAP@50–95 | Precision | Recall | T4 Latency |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `v0.1.0` (Colab 15-ep SGD) | 1,816 SKUs | 27.17% | 18.41% | 30.89% | 29.97% | 10.58 ms |
| Stage B Phase 1 (100 ep) | 1,816 SKUs | 46.52% | 32.52% | 47.74% | 50.32% | 11.60 ms |
| **Stage B Winner (100+20 ep)** | **1,816 SKUs** | **47.07%** | **33.32%** | **49.00%** | **51.08%** | **11.46 ms (~87 FPS)** |
| **Stage A (`imgsz=960`, 45 ep)** | **1-class `product`** | **71.79%** *(Val peak 78.87%)* | **47.87%** | **77.67%** | **76.06%** | **19.14 ms (~52 FPS)** |

Raw training curves are saved in:
- `artifacts/models/smartshelf/results_stageA.csv` (45 epochs)
- `artifacts/models/smartshelf/results_stage1.csv` (100 epochs)
- `artifacts/models/smartshelf/results_stage2.csv` (20 epochs)

---

## 2. Unseen Real-World Indian Supermarket Tests (`conf=0.25`, CPU)

| Photo | Stage B Only (`v0.3.0`) | **2-Stage Fusion (`v0.4.0-2stage`)** | Warm CPU Latency |
| :--- | ---: | ---: | ---: |
| `Shelf #1` (test split, baby-pants packs) | 2 items | **6 items (2 tiers)** | 3,311 ms cold |
| Unseen `GREENS_HYPER_MARKET_1.jpg` (4288×3216) | 23 items | **104 items** *(33 named SKUs + 71 counted)* | **884 ms** |
| Unseen `Supermarket_Rice_Brands_02.jpg` (3603×1856) | 1 item | **25 items** *(Rice 0.55, 0.52 · 4 tiers)* | **553 ms** |

---

## 3. System Verification Summary
- **Backend API (`apps/services/inference-api`):** `pytest` **11 passed, 0 failed** (covers health, inference schema, `v0.4.0-2stage` / `two_stage` mode, `/api/v1/model-info`, `/metrics`, `/api/v1/catalog`, `/api/v1/audits`, `/api/v1/sample-shelves`).
- **Frontend (`apps/web`):** `vite build` clean (**0 errors**); verified live in Chrome across desktop (`1440×900`) and mobile (`390×844`) with **0 console errors, 0 warnings, and 44/44 HTTP `200 OK` requests**.
- **Training Pipelines (`ml/notebooks`):**
  - `VIF_SmartShelf_StageA_ProductDetector.ipynb` (Stage A, 1-class `imgsz=960`)
  - `VIF_SmartShelf_Kaggle_Pipeline.ipynb` (Stage B, 100+20 epochs, crash-safe checkpointing & auto-resume)
