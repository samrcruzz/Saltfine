# SALTURE: Setup sa bagong laptop (Windows)

Sundin ito mula itaas pababa. Ang lahat ng command ay para sa **PowerShell**
(Start menu → i-type `PowerShell` → Enter). Kopyahin ang bawat command, i-paste, at pindutin ang Enter.

| Bahagi | Kailangan ba? | Tagal |
|--------|---------------|-------|
| 1–7: i-install at patakbuhin ang website + model | **Oo** | ~45–60 min (depende sa internet) |
| 8: pang-araw-araw na paggamit | Oo | 1 min |
| 9: pag-optimize (GPU, fine-tune ng model) | Opsyonal | 10–30 min |
| 10: kapag may error | Kung kailangan | |

**Dalhin / ihanda bago magsimula:**
- Internet at mga **5 GB** na libreng space (malaki ang PyTorch)
- Admin access sa laptop (para maka-install)
- Ang password ng mga account na `sam` (dev) at `ana` (viewer) na gamit mo sa website, o gagawa ka ng bago (step 7)
- Isang password na pipiliin mo para sa PostgreSQL (isulat mo, kakailanganin sa step 4)

---

## 1. I-install ang mga program (isang beses lang)

I-download at i-install ang mga ito. Default options lang ang piliin maliban sa nakasulat.

| Program | Saan kukunin | Tandaan |
|---------|--------------|---------|
| **Git** | https://git-scm.com/download/win | Default options lang |
| **Node.js 26 LTS** | https://nodejs.org | Piliin ang **LTS**, "Windows Installer (.msi)" |
| **Python 3.15** (64-bit) | https://www.python.org/downloads/windows/ | ✅ I-check ang **"Add python.exe to PATH"** sa unang screen |
| **PostgreSQL 18** | https://www.postgresql.org/download/windows/ | Ilagay ang password na pinili mo. Port `5432`. Hindi kailangan ang Stack Builder sa dulo (i-uncheck/Cancel) |
| VS Code (opsyonal) | https://code.visualstudio.com | Para madaling buksan ang mga file |

Pagkatapos mag-install, **isara at buksan ulit ang PowerShell**, tapos i-check:

```powershell
git --version
```
```powershell
node --version
```
```powershell
py --version
```

Dapat may lumabas na version number sa bawat isa (hal. `v26.x.x` sa Node, `Python 3.15.x` sa Python).
Kung "is not recognized" ang lumabas, tingnan ang [Bahagi 10](#10-kapag-may-error).

> Bakit Python 3.15? Ito ang version na ginagamit at na-test sa main laptop, at naka-set ang
> `ml_service/requirements.txt` para dito.

---

## 2. I-download ang code

Public ang repository, kaya walang login na kailangan.

```powershell
cd $HOME
```
```powershell
git clone https://github.com/samrcruzz/Saltfine.git
```
```powershell
cd Saltfine
```

Mga 200 MB ito (kasama ang dataset at ang trained model `ml_service/models/saltfine_yolov8.pt`).
Mapupunta ito sa `C:\Users\<pangalan>\Saltfine`, gaya ng sa main laptop.
**Mula ngayon, lahat ng command ay pinapatakbo mula sa folder na ito**, maliban kung sinabi.

> **Huwag ilagay sa Documents, Desktop, o OneDrive.** Madalas naka-sync sa OneDrive ang mga iyon (susubukan nitong
> i-upload ang ilang GB na packages), at mas mahaba ang path. Pumapalya ang install ng PyTorch kapag lumampas sa
> 260 characters ang path ng isang file.

---

## 3. I-install ang packages ng website

```powershell
npm run setup
```

Ini-install nito ang packages ng `backend` at `frontend`. Normal lang ang mga yellow na
`npm warn install-scripts ...`; hindi iyon error.

---

## 4. Gumawa ng `backend\.env` (settings ng server)

Kopyahin ang template:

```powershell
Copy-Item backend\.env.example backend\.env
```

Gumawa ng secret para sa sign-in (kopyahin ang mahabang text na lalabas):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Buksan ang file:

```powershell
notepad backend\.env
```

Palitan ang dalawang linyang ito, tapos **Save** (Ctrl+S) at isara ang Notepad:

```
PGPASSWORD=<ang password na inilagay mo sa PostgreSQL installer>
AUTH_SECRET=<ang mahabang text mula sa command sa itaas>
```

Huwag galawin ang ibang linya. (Hindi kailangan ng `frontend\.env`; `http://localhost:5000` na ang default.)

---

## 5. Gumawa ng database

```powershell
& "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U postgres saltfine_db
```

Hihingin nito ang PostgreSQL password (hindi lalabas ang tina-type mo, normal iyon). Kapag walang lumabas na error,
okay na. Ang mga table ay kusang gagawin ng backend sa unang takbo.

> **Kung lalaktawan mo ang PostgreSQL:** gagana pa rin ang website, pero mawawala ang lahat ng records kapag
> pinatay ang server ("in-memory store"). Para sa totoong gamit, i-setup ang PostgreSQL.

---

## 6. I-setup ang ML service (Python + YOLOv8 model)

Gagawa ito ng sariling Python environment (`ml_service\.venv`) na hinahanap ng backend.

```powershell
py -3.15 -m venv ml_service\.venv
```
```powershell
ml_service\.venv\Scripts\python.exe -m pip install --upgrade pip
```

> **May NVIDIA GPU ba ang laptop at gusto mo ng mas mabilis na analysis/training?** Gawin muna ang
> [9a](#9a-gamitin-ang-nvidia-gpu) bago ang susunod na command. Kung wala o hindi sigurado, ituloy lang.

```powershell
ml_service\.venv\Scripts\python.exe -m pip install -r ml_service\requirements.txt
```

Ito ang pinakamatagal (nagda-download ng PyTorch, OpenCV, Ultralytics). Hintayin hanggang bumalik ang prompt.

**I-test ang model** sa isang sample na litrato (kinokopya muna sa Temp para walang madagdag na file sa repo):

```powershell
Copy-Item dataset\test\jpg\IMG_0688.jpg $env:TEMP\salture_test.jpg
```
```powershell
ml_service\.venv\Scripts\python.exe ml_service\predict.py $env:TEMP\salture_test.jpg
```

Tama kung may lumabas na isang linya ng JSON na ganito (puwedeng bahagyang iba ang oras):

```
{"model_name": "SALTURE YOLOv8 Impurity Detector", ..., "predicted_grade": "Industrial Goods", ..., "impurity_count": 2, "salt_crystal_count": 1410, ...}
```

Kung `{"error": ...}` o "Application Control policy has blocked this file" ang lumabas, tingnan ang
[Bahagi 10](#10-kapag-may-error). **Huwag ituloy hangga't hindi gumagana ito**: kung hindi tumatakbo ang model,
mag-e-error ang bawat upload sa website (walang fallback/pekeng resulta).

---

## 7. Patakbuhin ang website

Mula sa main folder (`C:\Users\<pangalan>\Saltfine`):

```powershell
npm run dev
```

Hintayin ang linyang:

```
[salture] Ready. Open http://localhost:5173  (press Ctrl+C to stop)
```

Tingnan din sa output na may `✅ PostgreSQL connected successfully`. Kung `ℹ️ PostgreSQL not connected: ...`,
sinasabi nito kung bakit (tingnan ang Bahagi 10).

Buksan sa browser: **http://localhost:5173**
(gamitin ang `localhost`, **hindi** `127.0.0.1`, para gumana ang sign-in).

**Hindi na kailangang mag-sign in** para sa main dashboard: Live Result, Lab & Image Analysis, Salt Records, Reports,
pag-upload ng litrato at pag-trigger ng cycle.

**Dev Dashboard** (training, dataset, model versions, settings, accounts): i-type ang
**http://localhost:5173/#/dev** (walang link papunta rito sa main dashboard), tapos mag-sign in gamit ang `dev` account.

**Mga account:**
- Ang `sam` (dev) at `ana` (viewer) ay kusang nagagawa sa unang takbo, gamit ang **parehong password** gaya sa main laptop.
- Kung gusto mo ng bagong account o palitan ang password, magbukas ng **pangalawang** PowerShell window:

```powershell
cd $HOME\Saltfine\backend
```
```powershell
npm run users -- add <pangalan> --role dev
```
```powershell
npm run users -- passwd sam
```

(Min. 8 characters ang password. `viewer` = kapareho lang ng walang sign-in (buong main dashboard); `dev` = lahat
iyon, plus ang Dev Dashboard at pag-delete ng records. Puwede ring mag-manage ng account sa Dev Dashboard →
**Settings**.)

> ⚠️ **Kahit sinong makaka-access sa server** ay puwedeng mag-upload, mag-trigger ng cycle, makakita ng mga litrato
> at magdagdag ng record (pati ng sariling mga value) nang walang sign-in. Gamitin lang sa network na pinagkakatiwalaan.
>
> ⚠️ Sa Dev Dashboard, **walang confirmation** ang **Promote**, **Clear Uploads** at **Clear Test Records**. Kapag
> walang comparison result ang isang training run, pinipilit ng Promote na palitan nito ang live model. Binubura ng
> Clear Uploads ang **lahat** ng na-upload na file, pati ang mga litratong makikita sa mga naka-save na record.
> Huwag munang pindutin habang nagte-test.

**Para itigil:** pindutin ang `Ctrl+C` isang beses sa window ng `npm run dev`.

✅ **Tapos na ang setup.** Subukan (hindi kailangang mag-sign in): pumunta sa **Lab & Image Analysis**, mag-upload ng
litrato mula sa `dataset\test\jpg\`, at tingnan kung lalabas ang grade at ang naka-highlight na litrato.

---

## 8. Pang-araw-araw na paggamit (bukas)

Bawat beses na gagamitin:

```powershell
cd $HOME\Saltfine
```
```powershell
npm run dev
```

Tapos buksan ang http://localhost:5173. `Ctrl+C` para itigil.

- **Pag-upload ng litrato:** Lab & Image Analysis page (hindi kailangang mag-sign in).
- **Dev Dashboard:** http://localhost:5173/#/dev (kailangan ng `dev` account).
- **Camera / "Trigger cycle":** ilagay ang mga litrato sa `backend\camera_inbox\`; ang pinakaluma ang ina-analyze
  sa bawat cycle.
- **Kung may bagong code sa GitHub** (hal. may in-push ka mula sa laptop mo):

```powershell
git pull
```
```powershell
npm run setup
```

---

## 9. Pag-optimize (opsyonal)

### 9a. Gamitin ang NVIDIA GPU

Mas mabilis ang analysis at lalo na ang training kapag GPU. Una, i-check kung may NVIDIA GPU:

```powershell
nvidia-smi
```

Kung may lumabas na table na may pangalan ng GPU, i-install ang GPU version ng PyTorch **bago** ang
`requirements.txt` sa step 6:

```powershell
ml_service\.venv\Scripts\python.exe -m pip install torch==2.14.1+cu130 torchvision==0.29.1+cu130 --index-url https://download.pytorch.org/whl/cu130
```

(Kung na-install mo na ang `requirements.txt` bago nito, patakbuhin pa rin ang command na ito tapos idagdag ang
`--force-reinstall` sa dulo.)

I-check kung nakikita ang GPU (dapat `True`):

```powershell
ml_service\.venv\Scripts\python.exe -c "import torch; print(torch.cuda.is_available())"
```

Kusang ginagamit ng `pipeline.py` ang GPU kapag `True`. Kapag walang GPU, CPU ang gagamitin: ilang segundo bawat
litrato sa analysis at ~8 min ang fine-tune, ayos lang para sa demo.

> Paalala: kapag naka-ON ang **Smart App Control** ng Windows, bina-block nito ang GPU PyTorch (tingnan ang Bahagi 10).

### 9b. I-fine-tune ang model gamit ang bagong mga litrato

Kapag may bagong batch ng litrato (hal. nasa `D:\photos\batch3`), ito ang paraan para turuan ulit ang model.

> **Tungkol sa batch 2:** nakalista ito sa `dataset\batches.json`, at nasa GitHub ang mga **box ng impurity** nito
> (JSON files), pero **wala ang mga litrato** (masyadong malaki). **Wala pang litrato sa batch 2 na na-check ng
> tao** (tingnan ang [`dataset/README.md`](dataset/README.md)). Sa ibang laptop, batch 1 lang ang gagamitin sa
> training. Kaya `batch-3` ang pangalan ng susunod na batch.

```powershell
cd $HOME\Saltfine\ml_service
```
```powershell
.\.venv\Scripts\python.exe pipeline.py auto D:\photos\batch3 --batch batch-3 --holdout IMG_1203 --no-promote
```

(Palitan ang `D:\photos\batch3` ng folder ng mga litrato, at ang `IMG_1203` ng pangalan ng **isang** litrato na
itatabi para sa testing.) Magbubukas ng review page sa browser (`http://127.0.0.1:8765`):

1. Lagyan ng box ang bawat **malinaw** na impurity (bato, shell, dahon, plastic), **isang box kada piraso**, at burahin
   ang maling box. Hindi kailangan ang maliliit na tuldok.
2. Kapag tama na ang isang litrato, pindutin ang **C** (o i-click ang **Mark checked**). **Ang mga naka-check na
   litrato lang ang gagamitin sa training.** Hindi sapat na binuksan lang ang litrato.
3. I-check din ang itinabing test na litrato.
4. I-click ang **Finish & close**. Saka kusang tutuloy ang training at comparison.

Dahil sa `--no-promote`, **hindi papalitan ang model ng website**. Kung lumabas na mas magaling ang bagong model at
gusto mo itong gamitin (subukan muna sa sarili mong litrato), patakbuhin ang `promote` command na ipapakita nito,
gamit ang `.\.venv\Scripts\python.exe` sa halip na `python`. Naitatabi ang lumang version.

Iba pang command (mula sa `ml_service`):

```powershell
.\.venv\Scripts\python.exe pipeline.py versions
```
```powershell
.\.venv\Scripts\python.exe pipeline.py rollback --version v1
```

Kumpletong paliwanag: [`ml_service/FINETUNE.md`](ml_service/FINETUNE.md) (doon, palitan ang `python` ng
`.\.venv\Scripts\python.exe` kung hindi mo pinapatakbo ang `Activate.ps1`).

> **Dalhin pabalik sa laptop mo ang bagong model:** kopyahin ang `ml_service\models\` at `dataset\` gamit ang USB,
> o i-commit at i-push sa GitHub (kailangang mag-sign in sa GitHub account mo sa laptop na ito; mag-sign out
> pagkatapos sa Windows Credential Manager).

---

## 10. Kapag may error

| Lumabas na mensahe | Gawin |
|--------------------|-------|
| `git` / `node` / `npm` / `py` **is not recognized** | Isara at buksan ulit ang PowerShell. Kung ganoon pa rin, i-install ulit (sa Python, i-check ang "Add python.exe to PATH"). |
| `Packages are not installed yet in: ...` | `npm run setup` (step 3) |
| `backend\.env is missing` | Step 4 |
| `PostgreSQL not connected: wrong password ...` | Itama ang `PGPASSWORD` sa `backend\.env` (`notepad backend\.env`), tapos `npm run dev` ulit |
| `PostgreSQL not connected: database "saltfine_db" does not exist yet` | Step 5 |
| `PostgreSQL not connected: nothing is listening on port 5432` | Hindi tumatakbo ang PostgreSQL: Start menu → `services.msc` → hanapin ang **postgresql-x64-18** → **Start** |
| `Port 5000 (o 5173) is already in use` | May isa pang window na nagpapatakbo ng website. Isara iyon (`Ctrl+C`) at `npm run dev` ulit. Kung wala kang makitang window, i-restart ang laptop. |
| `The website is already running` | Buksan lang ang http://localhost:5173 |
| Hindi maka-sign in sa Dev Dashboard / laging na-sign out | Gamitin ang `http://localhost:5173` (hindi `127.0.0.1`). Siguraduhing may `AUTH_SECRET` sa `backend\.env`. Tamang password? Palitan gamit ang `npm run users -- passwd <pangalan>` (step 7). |
| Nag-e-error ang upload / "python ... failed" | Patakbuhin ang test ng model sa step 6 para makita ang totoong error |
| `No module named ...` | Hindi natapos ang install sa step 6. Patakbuhin ulit ang `pip install -r ml_service\requirements.txt` |
| `OSError: [Errno 2] No such file or directory: ...\torch\include\...` + "Long Path support" | Masyadong mahaba ang folder path. Ilipat ang `Saltfine` folder sa `C:\Users\<pangalan>\Saltfine` (step 2), burahin ang `ml_service\.venv`, at ulitin ang step 6. |
| **"An Application Control policy has blocked this file"** / `WinError 4551` | **Smart App Control** ng Windows ang nagba-block sa mga bagong install na DLL (PyTorch, NumPy, OpenCV). Windows Security → App & browser control → **Smart App Control settings** → **Off**, tapos i-test ulit ang step 6. ⚠️ Desisyon ito ng may-ari ng laptop: sa maraming Windows 11 version, hindi na ito basta maibabalik sa ON kapag in-OFF. |
| `running scripts is disabled on this system` (sa `Activate.ps1`) | Hindi kailangan ang `Activate.ps1`. Gamitin nang direkta ang `ml_service\.venv\Scripts\python.exe` gaya ng mga command sa guide na ito. |
| `py -3.15` → "No suitable Python runtime found" | Hindi naka-install ang Python 3.15. Bumalik sa step 1. |
