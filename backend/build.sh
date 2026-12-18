#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput

if [ -n "${DEMO_SUPER_ADMIN_EMAIL:-}" ] && [ -n "${DEMO_SUPER_ADMIN_PASSWORD:-}" ] && [ -n "${DEMO_LEARNER_EMAIL:-}" ] && [ -n "${DEMO_LEARNER_PASSWORD:-}" ]; then
  python manage.py seed_demo_accounts
fi
