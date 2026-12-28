# Invest AI

Invest AI is a web app for tracking investment portfolios, reviewing allocations, and generating AI-assisted financial reports.

**Website:** [app.meuroboinvestidor.com.br](https://app.meuroboinvestidor.com.br)

## What it includes

- A Next.js frontend for dashboards, investments, allocations, reports, and account settings.
- A FastAPI backend with user authentication and portfolio APIs.
- PostgreSQL for application data and Redis for chat memory.
- Optional AI and search integrations for chat and financial reports.

## Run locally with Docker

### Requirements

- Docker Desktop or Docker Engine with the Compose plugin
- Git
- API credentials for the AI features you want to use

### Setup

1. Clone the repository and enter the project directory:

   ```bash
   git clone https://github.com/flavioloss/invest-ai.git
   cd invest-ai
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env` instead. Replace every placeholder with local values. Generate independent secrets for `SECRET_KEY`, `POSTGRES_PASSWORD`, `POSTGRES_NON_ROOT_PASSWORD`, and `REDIS_PASSWORD`. `ENCRYPTION_KEY` must be a Fernet key; you can generate one with:

   ```bash
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

   Set `LITELLM_MODEL` and `LITELLM_API_KEY` for AI chat and reports. `SERPAPI_SECRET_KEY` enables the report search integration. Keep `.env` private and do not commit it.

3. Start the services:

   ```bash
   docker compose -f docker-compose.yaml -f docker-compose.local.yaml up --build
   ```

4. Open the app at [http://localhost:3000](http://localhost:3000). The API is available at [http://localhost:8000](http://localhost:8000), with interactive API docs at [http://localhost:8000/docs](http://localhost:8000/docs).

The database schema and initial records are mounted into the PostgreSQL container from `sql/` and `scripts/init-db-data.sh` on first startup. To stop the services, press `Ctrl+C`; use `docker compose -f docker-compose.yaml -f docker-compose.local.yaml down` to remove the containers.

## Run the frontend without Docker

The frontend requires Node.js and npm. Start the API and its PostgreSQL and Redis dependencies separately, then run:

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The frontend uses the local API URL when opened on localhost.

## Configuration

See [`.env.example`](.env.example) for the environment variables used by Docker Compose and the backend. Do not put real credentials in source files, issue reports, or screenshots. Optional integrations can be left unset if you do not use them.

## Project layout

- `app/` — FastAPI routes, authentication, chat, and report generation
- `frontend/` — Next.js web application
- `sql/` — database schema and seed data
- `scripts/` — database initialization and deployment helpers
- `docker-compose*.yaml` — production and local service configuration

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
