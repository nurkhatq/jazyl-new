.PHONY: help build up down logs clean test migrate

help:
	@echo "Available commands:"
	@echo "  make build    - Build all Docker containers"
	@echo "  make up       - Start all services"
	@echo "  make down     - Stop all services"
	@echo "  make logs     - View logs"
	@echo "  make clean    - Clean up containers and volumes"
	@echo "  make test     - Run tests"
	@echo "  make migrate  - Run database migrations"

build:
	docker-compose build --parallel

up:
	docker-compose up -d
	@echo "Waiting for services to be healthy..."
	@sleep 10
	@echo "Services are running!"
	@echo "Platform: https://platform.${DOMAIN}"
	@echo "API: https://api.${DOMAIN}"

down:
	docker-compose down

logs:
	docker-compose logs -f

clean:
	docker-compose down -v
	docker system prune -f

test:
	@echo "Running tests..."
	./scripts/run-tests.sh

migrate:
	docker-compose exec postgres psql -U ${DB_USER} -d ${DB_NAME} -f /docker-entrypoint-initdb.d/01-schema.sql
