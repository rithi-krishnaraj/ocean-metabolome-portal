# Ocean Metabolome Portal

A world map of marine dissolved organic matter (DOM) metabolomics data from GNPS (FBMN and
Everything Bagel tasks). Live at ocean-metabolome-portal.org.

- `backend/` is the FastAPI server. It holds the datasets and does the searching and stats.
- `frontend/` is the React website. It shows the map and the stats pages.

## Running it locally

You'll need Python 3.10+ and Node.js 20.19+.

Start the backend in one terminal:

```
cd backend
python3 -m venv ../.venv                       # first time only
../.venv/bin/pip install -r requirements.txt   # first time only
../.venv/bin/uvicorn app:app --reload --port 8002 --env-file ../.env
```

Start the website in another terminal:

```
cd frontend
npm install   # first time only
npm run dev
```

Then open http://localhost:5173.

The datasets aren't in git, so the map will be empty the first time. To pull in the Ocean
FBMN dataset:

```
cd backend
../.venv/bin/python importer.py 454547be77d94ae1ad00d798046ee7a0 ocean_fbmn
```

Searches are a bit slow for the first minute or two after the backend starts while it loads
the data.

## Datasets

Each dataset lives in `backend/data/<name>/` as an `info.json` plus parquet files for the
features, metadata and (optionally) annotations. The metadata needs latitude and longitude
columns.

You can add a dataset from the Admin page, either with a GNPS task ID or by uploading the
tables, or from the command line with `importer.py <task_id> <name>`.

## Admin

The Admin page (`/admin`) asks for a username and password. Everything else is public.
Only two people can sign in, rithi1203 and daniel. Their passwords go in a `.env` file
next to `docker-compose.yml` (it isn't in git, so ask one of them for it):

```
RITHI1203_PASSWORD=...
DANIEL_PASSWORD=...
```

Once signed in they can add, edit, hide and delete datasets.

Other optional settings: `AUTH_SECRET` and `TOKEN_DAYS`.

## Stats

The stats page has box plots, PCoA with PERMANOVA, Van Krevelen diagrams and NOSC. All the
math is in `backend/stats.py`, and `backend/STATS.md` explains it.

Molecular formulas come from the annotations, using the InChI first, then the
`molecular_formula` column, then SMILES (if RDKit is installed). MSBuddy predictions are only
used if you tick the box for them. If you want better formulas, run ZODIAC in SIRIUS before
uploading.

The API docs are at http://localhost:8002/docs.

## Docker

To run just the backend, from `backend/`:

```
make server-compose        # start
make server-compose-down   # stop
```

The `docker-compose.yml` in this folder runs the full site for production. It mounts
`backend/data` into the backend container, so datasets are kept between rebuilds.
