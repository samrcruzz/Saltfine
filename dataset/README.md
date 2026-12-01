# SALTURE dataset

Photos and labels used to train and test the YOLOv8 impurity detector.

| Path | What it is | In this repository |
| --- | --- | --- |
| `batches.json` | List of photo batches, and the fixed test photos (`holdout`) that are never trained on | Yes |
| `test/` | Batch 1: original photos, JPG copies, hand-checked impurity boxes (`impurities_manual.json`) and YOLO labels. Despite the folder name, these photos are used for training, except the `holdout` photo `IMG_0688` | Yes |
| `augmented/` | Extra images made from batch 1, with and without impurities | Yes |
| `batches/<name>/` | Later photo batches: originals, JPG copies, YOLO labels, previews and the review file | **Only the impurity box files** (below). Photos are too large for GitHub, so keep your own backup |
| `train/`, `val/` | Placeholder folders from an early version. No current script reads them | Empty folders only |

## Batch 2 label files

The repository has batch 2's impurity boxes but **not its photos**. On another computer, training skips batch 2
and uses batch 1 only, until you copy the batch 2 photos into `dataset/batches/batch-2/jpg/`.

**No batch 2 photo has been marked checked, so do not treat these boxes as hand-checked.** Boxes are
`[x1, y1, x2, y2]` in pixels at 2016 px width.

| File | What it holds |
| --- | --- |
| `batches/batch-2/impurities_manual.json` | The review file. The 60 photos in `_round` were drafted by Claude (AI); the other photos still hold model v1's automatic proposals; the gray-background `pure_` photos are excluded. `IMG_20261130_134847` also has one large box that covers mostly salt: check it before using |
| `batches/batch-2/round1_unreviewed_drafts.json` | Snapshot used for the 2026-12-01 training run on unreviewed drafts, without that large box. The model from that run was not adopted |

With only these files, `pipeline.py prelabel` and `review_server.py` stop because there are no photos, so the
boxes are not overwritten. A normal training run uses only photos listed in `_checked`.

To add and label new photos, then fine-tune the model, see [`ml_service/FINETUNE.md`](../ml_service/FINETUNE.md).
