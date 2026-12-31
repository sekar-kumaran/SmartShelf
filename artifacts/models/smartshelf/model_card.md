# VIF SmartShelf — Model Card (`v0.4.0-2stage`)

## System Overview
Two-stage retail shelf computer-vision pipeline combining high-recall generic product localization (**Stage A**) with fine-grained Indian FMCG SKU recognition (**Stage B**) via IoU-based fusion (`IoU ≥ 0.40`).

| Component | Architecture | Classes | Input | Weights | ONNX Export |
| :--- | :--- | ---: | :--- | :--- | :--- |
| **Stage A (`product_detector`)** | Ultralytics YOLOv8s | 1 (`product`) | 960×960 RGB | `product_detector.pt` (22.58 MB) | `product_detector.onnx` (44.58 MB, opset 17) |
| **Stage B (`best`)** | Ultralytics YOLOv8s | 1,816 SKUs | 640×640 RGB | `best.pt` (23.97 MB) | `best.onnx` (47.44 MB, opset 17) |

### Checksums (SHA-256)
- `product_detector.pt`: `02ef57115444041fb5eabb93acd2c9e657b6040432e7179c1fb5aad031a97981`
- `product_detector.onnx`: `9850683f8ef7792d02129348898d328c745fee5b47ae8be17c64f929e0c76065`
- `best.pt`: `b80b08f43af40a17e21e8be361395176a4a77a62c497a389622c01937078b1be`
- `best.onnx`: `1613d66d937b74f5a2164d1ec92100a935188bc416a51ba452c849c6a9f9c62a`

## Training Data
- **Dataset:** `Grocery_Items.v45i.yolo26` (IIT Patna / Roboflow Universe, Public Domain)
- **Splits:** 4,922 train / 750 val / 311 test (5,983 total images, 76,306 normalized bounding boxes)
- **Classes:** 1,816 Indian kirana & supermarket FMCG SKUs (Amul, Britannia, Cadbury, Haldirams, Maggi, Parle, Sunfeast, Catch, Vim, Dettol, etc.)

## Training Configuration
- **Hardware:** Kaggle `2× Tesla T4` GPU (DDP), `batch=8` (`4/GPU`, auto-accumulated to `nbs=64`)
- **Stage A:** `single_cls=True`, `imgsz=960`, 45 epochs, AdamW (`lr0=0.001`, `cos_lr=True`, `close_mosaic=10`) — ~88.5 min
- **Stage B (2-phase):**
  - Phase 1: 100 epochs, AdamW (`lr0=0.001`, `lrf=0.01`, `cos_lr=True`, `close_mosaic=10`) — ~88.5 min
  - Phase 2 (fine-tune): 20 epochs from Phase 1 `best.pt`, AdamW (`lr0=0.00015`, `lrf=0.05`, `cos_lr=True`, `mosaic=0.0`, `mixup=0.0`, `erasing=0.1`) — ~34.3 min

## Verified Held-Out Test Benchmarks (311 Images)

| Model | Test mAP@50 | Test mAP@50–95 | Precision | Recall | T4 Inference |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `v0.1.0` (Colab 15-ep SGD) | 27.17% | 18.41% | 30.89% | 29.97% | 10.58 ms |
| Stage B Phase 1 (100 ep) | 46.52% | 32.52% | 47.74% | 50.32% | 11.60 ms |
| **Stage B Winner (100+20 ep)** | **47.07%** | **33.32%** | **49.00%** | **51.08%** | **11.46 ms (~87 FPS)** |
| **Stage A (1-class `product`, `960×960`)** | **71.79%** *(Val peak 78.87%)* | **47.87%** | **77.67%** | **76.06%** | **19.14 ms (~52 FPS)** |

## Intended Use & Limitations
- **Primary use:** Human-in-the-loop retail shelf product counting, tier layout analysis, brand facing estimates, and out-of-stock gap flagging.
- **Out of scope:** Person tracking, biometric analysis, or fully unassisted SKU-level billing.
- **Limitations:** Sparse long-tail SKUs (<5 training instances) lower Stage B recall; unseen products are kept counted honestly as `"Retail Product"` by Stage A and may occasionally be mislabeled by Stage B. Performance degrades under severe occlusion, steep angles, or very dim lighting.
