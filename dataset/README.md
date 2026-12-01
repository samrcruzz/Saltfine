# SALTURE dataset

Photos and labels used to train and test the YOLOv8 impurity detector.

| Path | What it is | In this repository |
| --- | --- | --- |
| `batches.json` | List of photo batches, and the fixed test photos (`holdout`) that are never trained on | Yes |
| `test/` | Batch 1: original photos, JPG copies, hand-checked impurity boxes (`impurities_manual.json`) and YOLO labels. Despite the folder name, these photos are used for training, except the `holdout` photo `IMG_0688` | Yes |
| `augmented/` | Extra images made from batch 1, with and without impurities | Yes |
| `batches/<name>/` | Later photo batches: originals, JPG copies, labels, previews and the review file | **No.** They are too large for GitHub, so keep your own backup |
| `train/`, `val/` | Placeholder folders from an early version. No current script reads them | Empty folders only |

`batches.json` also lists batch 2, but its photos and labels are not in this repository. On another computer,
training skips batch 2 and uses batch 1 only, unless you copy `dataset/batches/` over.

To add and label new photos, then fine-tune the model, see [`ml_service/FINETUNE.md`](../ml_service/FINETUNE.md).
