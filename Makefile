.PHONY: help install dev build test deploy clean

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install dependencies
	npm install

dev: ## Start development server with local PostgreSQL
	docker-compose up -d postgres
	npm run dev

build: ## Build TypeScript and Docker image
	npm run build
	docker build -t mcp-memory:latest .

test: ## Run tests
	npm test

deploy: ## Deploy to AWS ECS
	./scripts/deploy.sh

terraform-init: ## Initialize Terraform
	cd terraform && terraform init

terraform-plan: ## Run Terraform plan
	cd terraform && terraform plan

terraform-apply: ## Apply Terraform changes
	cd terraform && terraform apply

docker-up: ## Start all Docker services
	docker-compose up -d

docker-down: ## Stop all Docker services
	docker-compose down

docker-logs: ## View Docker logs
	docker-compose logs -f

db-migrate: ## Run database migrations
	docker exec -i mcp-postgres psql -U postgres -d memory < sql/001_schema.sql
	docker exec -i mcp-postgres psql -U postgres -d memory < sql/002_seed_data.sql

db-psql: ## Connect to PostgreSQL CLI
	docker exec -it mcp-postgres psql -U postgres -d memory

clean: ## Clean build artifacts
	rm -rf dist/ node_modules/ .terraform/