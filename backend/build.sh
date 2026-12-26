#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate organizations 0009_merge_20261226_1157 --fake || true
python manage.py migrate --noinput

if [ -n "${DEMO_SUPER_ADMIN_EMAIL:-}" ] && [ -n "${DEMO_SUPER_ADMIN_PASSWORD:-}" ] && [ -n "${DEMO_LEARNER_EMAIL:-}" ] && [ -n "${DEMO_LEARNER_PASSWORD:-}" ]; then
  python manage.py seed_demo_accounts
  python manage.py seed_demo_employee
fi

if [ -n "${DEMO_LEARNER_EMAIL:-}" ]; then
  python manage.py seed_production_instructor_demo \
    --instructor-email "${DEMO_LEARNER_EMAIL}" \
    --confirm-production-demo-seed
fi
