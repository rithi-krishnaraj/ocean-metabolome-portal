# Production: the site is on port 8009 (https://mrbservicesexternaldemo8009.wanglab.science/)
# HOST_UID/HOST_GID: the backend runs as you, so files it writes in backend/data stay yours
COMPOSE = HOST_UID=$$(id -u) HOST_GID=$$(id -g) docker compose --compatibility

server-compose-build-nocache:
	$(COMPOSE) build --no-cache

server-compose-interactive:
	$(COMPOSE) build
	$(COMPOSE) -f docker-compose.yml -f docker-compose-dev.yml up

server-compose:
	$(COMPOSE) build
	$(COMPOSE) -f docker-compose.yml -f docker-compose-dev.yml up -d

server-compose-production:
	$(COMPOSE) build
	$(COMPOSE) -f docker-compose.yml up -d

server-compose-down:
	$(COMPOSE) down

# Import a GNPS2 task (FBMN or EB) into backend/data; the running site sees it at once.
#   make download                                  the Ocean FBMN dataset
#   make download ARGS="<task_id> <dataset_name>"  any FBMN or EB task
download:
	$(COMPOSE) build backend
	$(COMPOSE) run --rm --no-deps backend \
		python importer.py $(or $(ARGS),454547be77d94ae1ad00d798046ee7a0 ocean_fbmn)

attach-backend:
	docker exec -i -t ocean-backend /bin/bash

attach-frontend:
	docker exec -i -t ocean-frontend /bin/sh

logs:
	$(COMPOSE) logs -f

.PHONY: server-compose-build-nocache server-compose-interactive server-compose server-compose-production server-compose-down download attach-backend attach-frontend logs
