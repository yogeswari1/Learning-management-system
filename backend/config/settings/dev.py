"""Development environment settings."""

import os

from .base import *  # noqa: F401, F403

DEBUG = os.environ.get("DJANGO_DEBUG", "True").strip().lower() in {"1", "true", "yes"}

if not SECRET_KEY:
    SECRET_KEY = "django-insecure-local-dev-only-change-in-env"

if not JWT_SIGNING_KEY:
    JWT_SIGNING_KEY = SECRET_KEY

SIMPLE_JWT = {
    **SIMPLE_JWT,
    "SIGNING_KEY": JWT_SIGNING_KEY,
}

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
        "rest_framework.renderers.BrowsableAPIRenderer",
    ],
}
