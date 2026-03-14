.PHONY: backend frontend dev install-frontend

# Run the FastAPI backend via the project virtualenv
backend:
	uv run uvicorn src.api.main:app --reload --port 8000

# Run the Vite dev server
frontend:
	cd frontend && npm run dev

# Run both servers in parallel
dev:
	$(MAKE) -j2 backend frontend

# Install frontend npm dependencies
install-frontend:
	cd frontend && npm install
