#!/bin/bash
# Set ENVIRONMENT variable in .env based on current git branch
BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$BRANCH" = "master" ]; then
  echo "ENVIRONMENT=prod" > .env
else
  echo "ENVIRONMENT=dev" > .env
fi
echo ".env file set for branch: $BRANCH (ENVIRONMENT=$(cat .env | cut -d'=' -f2))"