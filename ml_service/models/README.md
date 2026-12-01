# SALTURE Machine Learning Model Directory

This folder holds the YOLOv8 detector used by the website and its archived versions.

## Files

| File | Purpose |
| --- | --- |
| `saltfine_yolov8.pt` | **Live model.** `predict.py` loads this file for every analysis. |
| `saltfine_yolov8.onnx` | ONNX export of the live model, for onnxruntime / Raspberry Pi. Not in the repository; written by `train_yolo.py`, `pipeline.py promote` / `rollback` and the Dev Dashboard's **Export ONNX**. The app does not use it for grading; the Dev Dashboard only shows its file details. |
| `saltfine_yolov8_synthetic.pt` / `.onnx` | Smoke-test model trained on generated images (local only, not in the repository). Not accurate on real photos and not used by the app. |
| `versions/` | Archived copies of live models, saved before training or replacing one. `versions/history.json` lists them. |

## Model

- **Architecture:** YOLOv8n (detection), first trained from the COCO base weights `yolov8n.pt` (not in the repository; Ultralytics downloads it when needed). The live model was trained on the batch 1 photos.
- **Classes:**

| Index | Class | Meaning |
| :---: | --- | --- |
| `0` | `salt_crystal` | Salt crystal |
| `1` | `impurity` | Black specks, sand, clay, shell grit |

## Grading (`predict.py`)

1. The model detects crystals and impurities in the photo and draws a highlighted copy of it.
2. The impurity area as a percentage of the detected area is reported as `contamination_area_pct`.
3. The grade follows from that percentage. The default threshold is `FOOD_GRADE_MAX_IMPURITY_PCT = 0.20`:
   - At or below 0.20%: `Preprocessed Food Goods`
   - Above 0.20%: `Industrial Goods`

   The Dev Dashboard's Settings page can change the threshold used by website uploads and sorting cycles (`predict.py
   --threshold`). The grade ranges shown on screen do not follow a changed value, so keep it at 0.20% unless the
   standard itself changes.
4. If nothing is detected, there is nothing to grade. The script exits with code 3 and reports no grade.

There is no fallback. If the weights are missing or fail to load, `predict.py` prints `{"error": ...}` and exits non-zero. The backend then reports the error and saves no record.

## Retraining

- `train_yolo.py`: trains a model and saves `saltfine_yolov8.pt` and `.onnx` here.
- `pipeline.py`: the full fine-tune flow (label, train, evaluate, promote). See [`ml_service/FINETUNE.md`](../FINETUNE.md).

Before a new model replaces `saltfine_yolov8.pt`, the current one is archived in `versions/`. To go back to an earlier version, use `pipeline.py rollback --version <name>`.
