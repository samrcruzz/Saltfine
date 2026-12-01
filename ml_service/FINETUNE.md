# Adding new photos: fine-tune instead of retraining from zero

`pipeline.py` grows the dataset batch by batch and **fine-tunes the live model**
(`models/saltfine_yolov8.pt`). A new model only goes live if it beats the current
one on the same validation photos, and every old version is kept so you can roll back.

The examples add a new batch called `batch-3`: `batch-2` already exists (its photos are not in the
repository).

Run everything from `ml_service/` with the venv:

```powershell
cd C:\Users\Samuel\SaltFine\ml_service
.\.venv\Scripts\Activate.ps1
```

## One command: `auto` (recommended)

```powershell
python pipeline.py auto D:\photos\batch3 --batch batch-3 --holdout IMG_1203
```

1. **Archive**: originals copied read-only to `dataset/batches/batch-3/originals/`
2. **Auto-label**: the current model proposes impurities, OpenCV labels the salt
3. **⏸ Your review**: a review page opens in your browser (`http://127.0.0.1:8765`, local only)
4. **Labels → augment (50 + 50) → fine-tune → compare**, all automatic after you click *Finish & close*
5. **Promote**: the new model goes live **only if it beats the current one**; otherwise the old one stays

The command is **safe to stop and re-run**: progress is stored in
`dataset/batches/batch-3/state.json` (`ingested → prelabeled → reviewed → augmented → trained`)
and it continues from where it stopped. Review edits are saved on every change.

### The review page

**Only photos marked checked are used for training** (every batch added with `ingest`,
including batch-2, has `"checked_only": true` in `dataset/batches.json`). Opening or
editing a photo does not check it. Box every **clear** impurity piece (one you can
recognise without zooming in), one box per piece; tiny specks are not counted. A clear
piece left unboxed teaches the model that it is not an impurity.

| Do | How |
|----|-----|
| Confirm a photo's boxes are right | **C** (or *Mark checked*); press again to undo. The next unchecked photo opens |
| Add a missed impurity | drag a box on the photo (mode **impurity**, red) |
| Mark "not sure" | press **U** (or *Draw: uncertain*), drag a box (amber). Not trained, and kept out of pure-salt images |
| Remove a wrong box | click it, press **Delete** |
| Zoom / pan / fit | mouse wheel / right-drag or Space+drag / **0** |
| Next / previous photo | **N** / **P** (or arrow keys) |
| Show/hide salt boxes | **S** (off by default; salt is labelled automatically; view only) |
| Reject a bad photo | **X** (excluded photos are not used at all) |
| Done | **Finish & close** |

If `impurities_manual.json` has a `_round` list, the page shows those photos first
(button *Showing: round 1* switches to all photos). A copy of the JSON as it was when
the page was started is kept in `impurities_manual.json.bak`.

Useful options: `--no-wait` (label now, review later: re-run `auto --batch batch-3`),
`--no-promote` (never switch the live model automatically), `--augment 0`,
`--epochs 25`, `--imgsz 1280` (matches the app's inference size, ~4× slower).

## Two-round labeling (large batches)

1. Round 1: `python review_server.py --batch batch-2`, correct and check the round's photos
   (include **all** of the batch's holdout photos that have impurities).
2. Train: `python pipeline.py finetune --imgsz 1280 --batch 2 --epochs 80`
   (on a 10 GB GPU, batch 8 at 1280 px runs out of memory with dense salt photos).
   To train on boxes nobody has reviewed (for example machine drafts), keep a snapshot
   JSON in the batch folder and add `--unreviewed-drafts <that file>` (to `finetune` and to
   `compare`). It uses the whole `_round` without marking anything checked, and
   `compare.json` records it. The scores are then less trustworthy.
3. Round 2, only if the new model is better: let it propose boxes for the other photos,
   then check those. Checked photos are never overwritten:
   `python pipeline.py prelabel --batch batch-2 --force --weights runs/finetune_YYYYMMDD_HHMMSS/weights/best.pt`

## Manual steps (what `auto` runs for you)

| # | Command | What it does |
|---|---------|--------------|
| 1 | `python pipeline.py ingest D:\photos\batch3 --batch batch-3 --holdout IMG_1203` | Archives the originals **read-only** in `dataset/batches/batch-3/originals/`, makes JPG working copies, registers the batch in `dataset/batches.json`. `--holdout` (optional, recommended: 1 photo per batch) adds a photo to the fixed validation set. |
| 2 | `python pipeline.py prelabel --batch batch-3` | The **current model** proposes impurity boxes → `impurities_manual.json`; salt boxes come from the OpenCV rules. Writes YOLO labels + tagged previews. |
| 3 | `python review_server.py --batch batch-3` | Opens the review page (above). Or edit `impurities_manual.json` by hand: delete wrong boxes, add missed pieces (`[x1, y1, x2, y2]` in pixels at 2016 px width). Optional keys `_uncertain` / `_no_paste` work like in batch 1. |
| 4 | `python pipeline.py prelabel --batch batch-3 --from-json` | Regenerates labels from your corrected JSON. For `checked_only` batches, `split`, `finetune` and `compare` do this for the checked photos automatically. |
| 5 | `python pipeline.py augment --batch batch-3 --count 50` | *(optional)* 50 pure-salt + 50 with-impurity images from this batch. |
| 6 | `python pipeline.py finetune` | Merges **all** batches (old + new, so nothing is forgotten), fine-tunes from the live model (25 epochs, AdamW lr 0.0003, ~8 min on CPU), then **compares** live vs candidate on the validation photos at 1280 px. Never touches the live model. |
| 7 | `python pipeline.py promote --run runs/finetune_YYYYMMDD_HHMMSS` | Only if step 6 printed **RECOMMEND PROMOTE**. The old model is archived in `models/versions/` first; ONNX is re-exported. |

The app (`predict.py`, `highlight.py`) always uses `models/saltfine_yolov8.pt`, so a
promoted model is live immediately. No other changes are needed.

## Versions and rollback

```powershell
python pipeline.py versions              # list v1, v2, ... and which is live
python pipeline.py rollback --version v1 # restore an earlier model
```

## How "better" is decided (step 6)

Impurities decide grading, so they are checked first (differences under 0.005 count as a tie):

1. Impurity AP50 drops, or impurity recall drops by more than 0.05 → **keep live model**
2. Impurity AP50 improves → **promote**
3. Impurities tied and overall mAP50-95 improves (better salt boxes) → **promote**
4. Otherwise → keep live model

`promote` refuses a candidate that `compare` rejected unless you add `--force`.

## Rules of thumb

- **Always fine-tune on old + new data** (the pipeline does this). Training on the new
  photos alone makes the model forget the old scenes.
- **Keep the holdout photos fixed.** Change `holdout` in `dataset/batches.json` only when
  you deliberately want a new benchmark. Scores before and after the change are not comparable.
- **Fine-tune ≠ resume.** Ultralytics' `resume` only continues an interrupted run.
- After several batches (or a big change in camera/lighting), a full retrain
  can still beat stacked fine-tunes. Run it without touching the live model, then compare:
  `python train_yolo.py --data datasets/saltfine-real/data.yaml --name retrain --no-install`
  → `python pipeline.py compare --run runs/retrain` → `promote` if recommended.
