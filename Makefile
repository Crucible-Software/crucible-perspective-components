.PHONY: web-install web-test web-build modl showcase-zip test e2e-up e2e-test e2e-down e2e

GRADLE ?= $(shell command -v gradle 2>/dev/null || echo ./gradlew)

web-install:
	cd web && npm install --legacy-peer-deps

web-test:
	cd web && npm run typecheck && npm test

web-build:
	cd web && npm run build

modl:
	$(GRADLE) test zipModule --console=plain

showcase-zip:
	mkdir -p build
	cd docker/projects/forge-ui-showcase && zip -rq ../../../build/forge-ui-showcase-project.zip .

test: web-test
	$(GRADLE) test --console=plain

e2e-up:
	docker compose -f docker/docker-compose.yml up -d --build
	@for i in $$(seq 1 90); do \
		ping=$$(curl -s http://localhost:18088/StatusPing || true); \
		if echo "$$ping" | grep -q '"state":"RUNNING"'; then \
			echo "Ignition 8.3 E2E gateway running on http://localhost:18088"; \
			exit 0; \
		fi; \
		sleep 2; \
	done; \
	echo "Timed out waiting for Ignition gateway" >&2; exit 1

e2e-test:
	cd e2e && npx playwright test --reporter=list

e2e-down:
	docker compose -f docker/docker-compose.yml down -v

e2e: modl e2e-up e2e-test e2e-down
