bash scripts/set-env.sh
docker compose -f docker-compose.yaml -f docker-compose.local.yaml up --no-deps api frontend --build -d
