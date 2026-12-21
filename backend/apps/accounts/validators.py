import re

from django.core.exceptions import ValidationError
from django.utils.translation import gettext as _


class PasswordComplexityValidator:
    """Require uppercase, lowercase, number and special character."""

    def validate(self, password, user=None):
        errors = []

        if not re.search(r"[A-Z]", password):
            errors.append("at least one uppercase letter (A-Z)")

        if not re.search(r"[a-z]", password):
            errors.append("at least one lowercase letter (a-z)")

        if not re.search(r"\d", password):
            errors.append("at least one number (0-9)")

        if not re.search(r"[^A-Za-z0-9]", password):
            errors.append("at least one special character (for example, !@#$%)")

        if errors:
            raise ValidationError(
                _("Password must contain %(requirements)s."),
                code="password_complexity",
                params={"requirements": ", ".join(errors)},
            )

    def get_help_text(self):
        return _(
            "Your password must contain at least one uppercase letter, "
            "one lowercase letter, one number, and one special character."
        )
