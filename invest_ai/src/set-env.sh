#!/bin/bash
# Set ENVIRONMENT variable in .env based on current git branch
BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$BRANCH" = "master" ]; then
  printf "\nENVIRONMENT=prod" >> .env
else
  printf "\nENVIRONMENT=dev" >> .env
fi
echo ".env file appended for branch: $BRANCH (ENVIRONMENT=$(tail -n 1 .env | cut -d'=' -f2))"