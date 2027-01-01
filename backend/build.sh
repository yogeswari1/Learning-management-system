#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate organizations 0009_merge_20261226_1157 --fake || true
python manage.py migrate --noinput

python manage.py shell -c "
from apps.lms.models import CourseAssessment, CourseQuestion, CourseCertificate, CourseList, CourseListItem, AssessmentAttempt
from apps.organizations.models import EmployeeCourseAssignment, TeamCourseAssignment

models = [
    CourseAssessment,
    CourseQuestion,
    CourseCertificate,
    CourseList,
    CourseListItem,
    AssessmentAttempt,
    EmployeeCourseAssignment,
    TeamCourseAssignment,
]

for model in models:
    print('PRODUCTION_COUNT:', model.__name__, model.objects.count())
"

python -c "
import os, django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from django.db import connection
from apps.organizations.models import Organization, OrganizationMembership, EmployeeLearningSession
with connection.schema_editor() as se:
    existing_tables = connection.introspection.table_names()
    if EmployeeLearningSession._meta.db_table not in existing_tables:
        se.create_model(EmployeeLearningSession)
with connection.cursor() as c:
    for model in (Organization, OrganizationMembership):
        table = model._meta.db_table
        c.execute('SELECT column_name FROM information_schema.columns WHERE table_name = %s', [table])
        existing = {r[0] for r in c.fetchall()}
        for f in model._meta.fields:
            col = f.column
            if col not in existing:
                db_type = f.db_type(connection)
                if not db_type:
                    continue
                default = 'false' if 'bool' in db_type else ('0' if 'int' in db_type else chr(39)*2)
                if f.null:
                    c.execute(f'ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {db_type} NULL;')
                else:
                    c.execute(f'ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {db_type} NOT NULL DEFAULT {default};')
"

if [ -n "${DEMO_SUPER_ADMIN_EMAIL:-}" ] && [ -n "${DEMO_SUPER_ADMIN_PASSWORD:-}" ] && [ -n "${DEMO_LEARNER_EMAIL:-}" ] && [ -n "${DEMO_LEARNER_PASSWORD:-}" ]; then
  python manage.py seed_demo_accounts
  python manage.py seed_demo_employee
fi

if [ -n "${DEMO_LEARNER_EMAIL:-}" ]; then
  python manage.py seed_production_instructor_demo \
    --instructor-email "${DEMO_LEARNER_EMAIL}" \
    --confirm-production-demo-seed
fi
