#!/bin/bash
BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$BRANCH" = "master" ]; then
  ENV_VALUE="prod"
else
  ENV_VALUE="dev"
fi
grep -v '^ENVIRONMENT=' .env > .env.tmp 2>/dev/null || true
echo "ENVIRONMENT=$ENV_VALUE" >> .env.tmp
mv .env.tmp .env
echo ".env file set for branch: $BRANCH (ENVIRONMENT=$ENV_VALUE)"