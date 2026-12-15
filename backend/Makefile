# HOST_UID/HOST_GID: the container runs as you, so files it writes in data/ stay yours
DEV = HOST_UID=$$(id -u) HOST_GID=$$(id -g) docker compose --compatibility -f docker-compose.yml -f docker-compose-dev.yml

# Local: http://localhost:8002 (foreground / background)
server-compose-interactive:
	$(DEV) up --build

server-compose:
	$(DEV) up --build -d

server-compose-down:
	$(DEV) down

# Import a GNPS2 task (FBMN or EB) as a dataset in data/; the running server sees it at once.
# Same as "Add a dataset" on the page. Runs in the API's image (no Python packages needed here).
#   make download                                  the Ocean FBMN dataset
#   make download ARGS="<task_id> <dataset_name>"  any FBMN or EB task (replaces that dataset if it exists)
download:
	$(DEV) build
	docker run --rm --user $$(id -u):$$(id -g) -v "$(CURDIR)/data:/app/data" ocean-portal-backend \
		python importer.py $(or $(ARGS),454547be77d94ae1ad00d798046ee7a0 ocean_fbmn)

# Rewrite datasets imported before chunked import in row groups (see convert.py);
# safe while the server runs.
#   make convert                       every dataset
#   make convert ARGS="<name> ..."     just these
convert:
	$(DEV) build
	docker run --rm --user $$(id -u):$$(id -g) -v "$(CURDIR)/data:/app/data" ocean-portal-backend python convert.py $(ARGS)

attach:
	docker exec -i -t ocean-portal-backend /bin/bash

logs:
	docker logs -f ocean-portal-backend

.PHONY: server-compose-interactive server-compose server-compose-down download convert attach logs
