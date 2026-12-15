# Ocean Metabolome Portal

Interactive world map for marine dissolved organic matter (DOM) metabolomics data from GNPS
Feature-Based Molecular Networking (FBMN) and Everything Bagel (EB) tasks.

**Domain:** ocean-metabolome-portal.org

The project has two parts:

| Folder | What it is |
|---|---|
| `backend/` | The web API (FastAPI). It stores the datasets and does all the work: sample and metabolite search, and the statistics. |
| `frontend/` | The website (React + Vite). It shows the map and the statistics, and only displays what the API returns. |

## Running it locally

**Backend** (http://localhost:8002, API docs at http://localhost:8002/docs):

```
cd backend
python -m venv ../.venv && ../.venv/bin/pip install -r requirements.txt   # first time only
../.venv/bin/uvicorn app:app --reload --port 8002
```

**Frontend** (http://localhost:5173):

```
cd frontend
npm install        # first time only
npm run dev
```

The frontend sends every `/api` request to the backend at `http://127.0.0.1:8002`. To use a
backend on another address, start it with `API_URL=http://127.0.0.1:<port> npm run dev`.

When the backend starts, it reads every dataset's feature table into memory in the
background. Metabolite searches are slow for the first minute or two after a start, then fast.

## The backend API

All data comes from the API. Reading is open to everyone; no sign-in is needed.

| Route | What it returns |
|---|---|
| `GET /api/datasets` | Every dataset: name, workflow, GNPS task ID, tables, import status |
| `GET /api/datasets/{name}` | One dataset, with the size of each table |
| `GET /api/datasets/{name}/tables/{table}` | A page of a table (`features`, `metadata` or `annotations`) |
| `GET /api/samples`, `POST /api/samples/search` | Samples (metadata rows), filtered by metadata |
| `GET /api/samples/metadata` | One sample's metadata |
| `GET /api/samples/metabolites` | The features detected in one sample, most intense first; takes `search`, `offset` and `limit` |
| `GET /api/metabolites`, `POST /api/metabolites/search` | Features, filtered by row ID, m/z, retention time or annotation |
| `GET /api/stats/options` | What the statistics forms offer for a dataset |
| `POST /api/stats/{boxplot,pcoa,vankrevelen,nosc}` | Run one analysis and return its results |

The full list, with every parameter, is at `/docs` and at the top of `backend/app.py`.

## Statistics

The statistics page offers four analyses: metabolite box plots, PCoA with PERMANOVA, Van
Krevelen diagrams and carbon oxidation state (NOSC). Every number is calculated by the
backend in `backend/stats.py`. No AI is involved. `backend/STATS.md` describes each
calculation.

## Datasets

Each dataset is a folder in `backend/data/<name>/`:

| File | Contents |
|---|---|
| `info.json` | Name, workflow (FBMN or EB), GNPS task ID, source (GNPS2, GNPS1 or upload), latitude and longitude columns, visibility |
| `features.parquet` | Feature table: one row per feature, one column of peak areas per sample |
| `metadata.parquet` | One row per sample; `filename` links it to its feature-table column |
| `annotations.parquet` | Library annotations (optional) |

Admins add datasets on the Admin page, either from a GNPS task ID or by uploading the tables
(csv, tsv, txt, xlsx or parquet). The metadata must have latitude and longitude columns. A
dataset can also be imported from the command line:

```
cd backend
../.venv/bin/python importer.py <task_id> <dataset_name>
```

## Admin access

Adding, editing and deleting datasets needs a GNPS2 sign-in on the Admin page (`/admin`).
Nothing else asks for one. The backend checks the username and password with GNPS2
(ai.gnps2.org) and never stores the password. It then gives the browser its own token, which
lasts 7 days.

- **Owners** are set with `OCEAN_OWNERS` (default `rithi1203,daniel`). They can add and remove
  admins on the Admin page.
- **Admins** are kept in `backend/data/.admins.json`. They can add, edit, hide and delete
  datasets.

Backend settings (environment variables, all optional):

| Setting | Meaning |
|---|---|
| `OCEAN_OWNERS` | Comma-separated GNPS2 usernames of the owners |
| `OCEAN_ADMINS` | First admins, read only while `data/.admins.json` does not exist yet |
| `ADMIN_TOKEN` | Lets scripts send `X-Admin-Token` instead of signing in |
| `AUTH_SECRET` | Key that signs tokens (default: a random key kept in `data/.auth-secret`) |
| `TOKEN_DAYS` | How long a sign-in lasts (default 7) |

## Running with Docker

The backend alone (port 8002), from `backend/`:

```
make server-compose          # start in the background
make server-compose-down     # stop
```

The `docker-compose.yml` and `Makefile` in this folder are for running the whole site
(frontend and backend together) behind nginx-proxy for ocean-metabolome-portal.org. They are
out of date and don't work with the current backend yet: `frontend/nginx.conf` sends `/api`
to port 8000 (the backend listens on 8002), and the datasets volume points to
`backend/datasets` instead of `backend/data`.

## Molecular formulas (Van Krevelen and NOSC)

Each feature's molecular formula comes from the first annotation row that has one, in this
order:

1. **InChI**: the formula part of the InChI string. This comes first because it is the
   structure's own formula; library formula columns have some mistakes.
2. **The `molecular_formula` column** of the annotation table (for example from SIRIUS or a
   GNPS library match).
3. **SMILES**, converted with RDKit. Only used if RDKit is installed (`pip install rdkit`).
4. **MSBuddy**: formulas predicted from m/z alone (rows whose `SpectrumID` starts with `MSB_`
   or whose `Compound_Name` starts with `MSBuddy:`). These are the least reliable, so they are
   left out unless "Include MSBuddy-predicted formulas" is ticked.

The carbon oxidation state is NOSC = 4 − (4C + H − 3N − 2O + 5P − 2S) / C
(LaRowe & Van Cappellen, 2011).

### Better formulas with ZODIAC (an optional step before uploading)

ZODIAC re-ranks SIRIUS molecular-formula candidates using dataset-wide network relationships,
which typically improves correct formula identification by 10–20%. It runs inside SIRIUS on
the raw MS/MS spectra, so it cannot run in this portal, which stores processed tables only.

1. In the **SIRIUS GUI**, compute all compounds together; ZODIAC runs as part of the
   *Formula Identification* step.
2. Or with the **SIRIUS CLI**:
   `sirius --input spectra.mgf --output results formula zodiac fingerprint structure canopus`
3. Export the annotation table (with a `molecular_formula` column) and upload it with the
   dataset on the Admin page (Add Dataset).
