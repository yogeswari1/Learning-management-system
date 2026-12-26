"""Idempotent management command to repair missing TeamSubscription schema on pre-merge DBs."""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.db import connections
from django.db.migrations.loader import MigrationLoader


class Command(BaseCommand):
    help = (
        "Safely create missing TeamSubscription/TeamSubscriptionPayment tables and "
        "0001_initial Organization/OrganizationMembership columns on pre-merge databases."
    )

    def _add_column_safely(self, connection, schema_editor, model, field) -> None:
        if connection.vendor == "sqlite":
            table = schema_editor.quote_name(model._meta.db_table)
            col = schema_editor.quote_name(field.column)
            if field.is_relation:
                col_type = "char(32) NULL"
            elif field.get_internal_type() == "TextField":
                col_type = "text NOT NULL DEFAULT ''"
            else:
                default_val = field.default if field.has_default() else ""
                max_len = getattr(field, "max_length", 255) or 255
                col_type = f"varchar({max_len}) NOT NULL DEFAULT '{default_val}'"
            schema_editor.execute(f"ALTER TABLE {table} ADD COLUMN {col} {col_type};")
        else:
            schema_editor.add_field(model, field)

    def handle(self, *args, **options) -> None:
        connection = connections["default"]
        loader = MigrationLoader(connection, ignore_no_migrations=True)
        state = loader.project_state(nodes=[("organizations", "0001_initial")])
        hist_apps = state.apps

        Organization = hist_apps.get_model("organizations", "Organization")
        OrganizationMembership = hist_apps.get_model("organizations", "OrganizationMembership")
        TeamSubscription = hist_apps.get_model("organizations", "TeamSubscription")
        TeamSubscriptionPayment = hist_apps.get_model("organizations", "TeamSubscriptionPayment")

        existing_tables = set(connection.introspection.table_names())
        org_cols: set[str] = set()
        mem_cols: set[str] = set()
        with connection.cursor() as cursor:
            if "organizations_organization" in existing_tables:
                org_cols = {
                    col.name
                    for col in connection.introspection.get_table_description(
                        cursor, "organizations_organization"
                    )
                }
            if "organizations_organizationmembership" in existing_tables:
                mem_cols = {
                    col.name
                    for col in connection.introspection.get_table_description(
                        cursor, "organizations_organizationmembership"
                    )
                }

        with connection.schema_editor() as schema_editor:
            if "organizations_organization" in existing_tables:
                for field_name in (
                    "work_email",
                    "contact_name",
                    "phone",
                    "requirements",
                    "owner",
                ):
                    field = Organization._meta.get_field(field_name)
                    if field.column not in org_cols:
                        self._add_column_safely(connection, schema_editor, Organization, field)
                        org_cols.add(field.column)
                        self.stdout.write(
                            self.style.SUCCESS(
                                f"[ADDED] organizations_organization.{field.column}"
                            )
                        )
                    else:
                        self.stdout.write(
                            f"[SKIPPED] organizations_organization.{field.column} already exists"
                        )

            if "organizations_organizationmembership" in existing_tables:
                for field_name in ("email", "status"):
                    field = OrganizationMembership._meta.get_field(field_name)
                    if field.column not in mem_cols:
                        self._add_column_safely(
                            connection, schema_editor, OrganizationMembership, field
                        )
                        mem_cols.add(field.column)
                        self.stdout.write(
                            self.style.SUCCESS(
                                f"[ADDED] organizations_organizationmembership.{field.column}"
                            )
                        )
                    else:
                        self.stdout.write(
                            f"[SKIPPED] organizations_organizationmembership.{field.column} already exists"
                        )

            for model in (TeamSubscription, TeamSubscriptionPayment):
                table_name = model._meta.db_table
                if table_name not in existing_tables:
                    schema_editor.create_model(model)
                    existing_tables.add(table_name)
                    self.stdout.write(self.style.SUCCESS(f"[CREATED] {table_name}"))
                else:
                    self.stdout.write(f"[SKIPPED] {table_name} already exists")

        self.stdout.write(self.style.SUCCESS("Schema repair check complete."))
