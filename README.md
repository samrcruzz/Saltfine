# SALTURE

Automated Sea Salt Impurity & Purity Classification System

---

## System Overview

SALTURE is an industrial quality evaluation and sorting platform for sea salt. The system captures optical imagery of sea salt crystals, detects insoluble foreign matter (such as sand, clay, and dark particulate specks) using computer vision and machine learning, calculates physical purity percentage, and automatically routes batches into designated sorting bins.

---

## Impurity Grading Tiers

| Insoluble Impurities | Quality Grade Tier | Standard Compliance & Visual Criteria | Automated Sorter Routing |
| :--- | :--- | :--- | :--- |
| **≤ 0.20%** | **Preprocessed Food Goods** | Food-Grade (Codex CXS 150 & RA 8172 compliant, max 0.20% insoluble matter) | **Food Bin** (Ejector 1) |
| **> 0.20%** | **Industrial Goods** | Industrial-Grade (Chemical / non-food manufacturing applications) | **Industrial Bin** (Ejector 2) |

---

## Project Structure

```
Saltfine/
├── frontend/                     # React 19 + TypeScript + Vite + Tailwind CSS (Port 5173)
│   ├── src/                      # UI Components, Live Result, Lab CV Inspector, Records, Reports, Dev Dashboard
│   ├── package.json
│   └── tsconfig.json
│
├── backend/                      # Express.js 5 + TypeScript + Node.js (Port 5000)
│   ├── src/                      # REST API, sign-in, PostgreSQL Pool (pg) + Auto-Fallback In-Memory Store
│   ├── seed/users.json           # Accounts created on first start
│   ├── package.json
│   └── tsconfig.json
│
├── ml_service/                   # Python Machine Learning Subsystem (YOLOv8)
│   ├── models/saltfine_yolov8.pt # Live model the website uses
│   ├── models/versions/          # Archived models, for rollback
│   ├── predict.py                # YOLOv8 inference for one photo (no fallback: errors out if the model cannot run)
│   ├── highlight.py              # Draws the detected impurities in red
│   ├── pipeline.py               # Add photos, label, fine-tune, compare, promote, rollback
│   ├── review_server.py          # Local page for checking impurity boxes before training
│   ├── FINETUNE.md               # How to train with new photos
│   └── requirements.txt          # Python dependencies
│
└── dataset/                      # Training photos and labels (see dataset/README.md)
    ├── batches.json              # Photo batches and the fixed test photos
    ├── test/                     # Batch 1 photos and hand-checked impurity boxes
    ├── augmented/                # Extra training images made from batch 1
    └── batches/                  # Later photo batches: only their impurity box files are in Git, not the photos
```

---

## Quickstart

> **New laptop?** Follow [SETUP.md](SETUP.md): every step from installing Git/Node/Python/PostgreSQL to a
> working website and model, with fixes for common errors (in Filipino).

### Run the website with one command
From the **main folder** (`Saltfine`, not `backend` or `frontend`):
```bash
npm run setup   # once: installs the backend and frontend packages
npm run dev     # starts the backend (port 5000) and frontend (port 5173) together
```
Then open **http://localhost:5173**. Press `Ctrl+C` once to stop both. If the website is already running,
`npm run dev` says so instead of failing. You still need `backend/.env` (copy `backend/.env.example`, see
[SETUP.md](SETUP.md)) and the ML service set up (step 1 below).

### 1. Setup ML Service
From the main folder, using Windows paths. The backend uses `ml_service/.venv` when it exists.
```bash
py -3.15 -m venv ml_service/.venv
ml_service/.venv/Scripts/python.exe -m pip install -r ml_service/requirements.txt
```
For an NVIDIA GPU, install the CUDA build of PyTorch first (see `ml_service/requirements.txt`). To train with
new photos, see [ml_service/FINETUNE.md](ml_service/FINETUNE.md).

### 2. Start Backend API
```bash
cd backend
npm install
npm run dev
```
*API runs on **http://localhost:5000** (auto-connects to PostgreSQL on port 5432 or uses in-memory store).*

#### Who can do what
The main dashboard opens without a sign-in. Only the **Dev Dashboard** and deleting records need a `dev` account.

| Who | Can do |
|-----|--------|
| Anyone, no sign-in (a signed-in `viewer` account gets the same) | Live Result, Lab & Image Analysis, Salt Records and Reports (including exports), uploading photos and triggering sorting cycles |
| `dev` account | Everything above, plus the Dev Dashboard and deleting or clearing records through the API |

**Dev Dashboard:** open `http://localhost:5173/#/dev` and sign in with a `dev` account (type the address; the main
dashboard has no link to it). It has five pages:

| Page | What it is for |
|------|----------------|
| Diagnostics | Python/GPU, model file, database and upload status; clear uploads and test records |
| Training | Fine-tune, train from scratch, export ONNX, job output |
| Dataset | Rebuild labels, augment, rebuild the train/val split, open the review page |
| Versions | Promote a training run or restore an earlier model |
| Settings | Grading threshold and detection settings, default batch mass, user accounts |

> ⚠️ **Anyone who can reach the server** can upload photos, trigger cycles, view images and add records without
> signing in. `POST /api/records` saves the values it is sent, so run the website only on a network you trust.
>
> ⚠️ **Promote**, **Clear Uploads** and **Clear Test Records** do not ask for confirmation. Promoting a run that has
> no comparison result forces it to replace the live model. Clear Uploads deletes every uploaded file, including
> the photos that saved records show.

Accounts are stored in `backend/data/users.json` (git-ignored, passwords hashed). On a fresh clone that file is
created on first start from `backend/seed/users.json`, so these accounts already exist:

| Username | Role |
|----------|------|
| `sam` | `dev` |
| `ana` | `viewer` |

Ask the project owner for their passwords, and change them with `npm run users -- passwd <name>` after setup.
Account changes only touch `data/users.json`; to change the pre-existing accounts for everyone, copy it
over `backend/seed/users.json` and commit.

Manage accounts in the Dev Dashboard (Settings page) or from `backend/`:
```bash
npm run users -- add sam --role dev        # asks for the password (min. 8 characters)
npm run users -- add ana --role viewer
npm run users -- list
npm run users -- passwd ana                # also signs ana out everywhere
npm run users -- role ana dev
npm run users -- remove ana
```
Set `AUTH_SECRET` in `backend/.env` (see `.env.example`) so people stay signed in across server restarts.
Open the dashboard at `http://localhost:5173` (not `127.0.0.1`), the same host name as the API, so the sign-in cookie is sent.
The dashboard talks to `VITE_API_BASE_URL` (default `http://localhost:5000`). Demo mode (`VITE_DEMO_MODE=true` in
`frontend/.env`) runs the main dashboard without a backend on simulated data instead; it is off by
default and everything it shows is labelled DEMO. The backend's `SEED_DEMO_DATA=true` likewise pre-fills the
in-memory store with simulated records marked DEMO (off by default).

#### Measured values only
Every grade, impurity percentage, count and timing in a record comes from `ml_service/predict.py` running the
YOLOv8 model on the photo; the batch mass is what the operator enters (default 100 g, changeable in the Dev
Dashboard). The 0.20% grading threshold can also be changed there, but the grade ranges shown on screen and in the
table above do not follow it, so keep it at 0.20% unless the standard itself changes. If the model cannot run
(missing weights or Python packages) or finds nothing to grade, the upload or cycle fails with an error and no
record is saved. Run `ml_service/.venv/Scripts/python ml_service/predict.py <photo>` to check the model directly.

### 3. Start Frontend Dashboard
```bash
cd frontend
npm install
npm run dev
```
*Dashboard runs on **http://localhost:5173**.*
