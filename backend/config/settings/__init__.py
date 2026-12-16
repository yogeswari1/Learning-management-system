"""Select settings module based on DJANGO_ENV (defaults to development)."""

import os

_env = os.environ.get("DJANGO_ENV", "development").strip().lower()

if _env in {"prod", "production"}:
    from .prod import *  # noqa: F401, F403
else:
    from .dev import *  # noqa: F401, F403
