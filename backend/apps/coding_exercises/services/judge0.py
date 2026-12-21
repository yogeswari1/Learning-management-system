
"""Secure code execution integration using the Judge0 API."""

import base64
import json
import urllib.error
import urllib.request

from django.conf import settings


# Standard Judge0 language IDs.
LANGUAGE_IDS = {
    "python": 71,
    "javascript": 63,
    "java": 62,
    "typescript": 74,
    "cpp": 54,
    "c": 50,
    "go": 60,
}

STATUS_MAP = {
    3: "passed",
    4: "failed",
    5: "time_limit_exceeded",
    6: "compile_error",
    7: "runtime_error",
    8: "runtime_error",
    9: "runtime_error",
    10: "runtime_error",
    11: "runtime_error",
    12: "runtime_error",
    13: "execution_error",
    14: "execution_error",
}


class Judge0Error(Exception):
    """Raised when Judge0 cannot execute a submission."""


class Judge0NotConfigured(Judge0Error):
    """Raised when Judge0 API URL is missing."""


def _encode(value):
    return base64.b64encode(
        (value or "").encode("utf-8")
    ).decode("ascii")


def _decode(value):
    if not value:
        return ""

    try:
        return base64.b64decode(value).decode(
            "utf-8", errors="replace"
        )
    except Exception:
        return str(value)


def _normalise_output(value):
    """Normalize line endings and trailing whitespace."""
    normalized = (value or "").replace("\r\n", "\n").replace("\r", "\n")
    return "\n".join(
        line.rstrip() for line in normalized.strip().split("\n")
    )


def _get_language_id(language):
    language = str(language).lower()

    if language not in LANGUAGE_IDS:
        raise Judge0Error(
            f"Unsupported coding language: {language}"
        )

    return LANGUAGE_IDS[language]


def _to_milliseconds(value):
    if value is None:
        return None

    try:
        return round(float(value) * 1000, 2)
    except (TypeError, ValueError):
        return None


def _judge0_request(
    source_code,
    language,
    stdin="",
    time_limit_seconds=5,
    memory_limit_kb=128000,
):
    """Send source code to Judge0 and return its decoded response."""

    api_url = getattr(
        settings, "JUDGE0_API_URL", ""
    ).strip().rstrip("/")

    if not api_url:
        raise Judge0NotConfigured(
            "Judge0 is not configured. Set JUDGE0_API_URL."
        )

    language_id = _get_language_id(language)

    payload = {
        "source_code": _encode(source_code),
        "language_id": language_id,
        "stdin": _encode(stdin),
        "cpu_time_limit": max(
            1, min(float(time_limit_seconds), 15)
        ),
        "memory_limit": max(32000, int(memory_limit_kb)),
    }

    body = json.dumps(payload).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    api_key = getattr(
        settings, "JUDGE0_API_KEY", ""
    ).strip()

    api_host = getattr(
        settings, "JUDGE0_API_HOST", ""
    ).strip()

    if api_key:
        headers["X-RapidAPI-Key"] = api_key

    if api_host:
        headers["X-RapidAPI-Host"] = api_host

    request = urllib.request.Request(
        f"{api_url}/submissions?base64_encoded=true&wait=true",
        data=body,
        headers=headers,
        method="POST",
    )

    timeout = float(
        getattr(settings, "JUDGE0_TIMEOUT_SECONDS", 20)
    )

    try:
        with urllib.request.urlopen(
            request, timeout=timeout
        ) as response:
            raw_data = response.read().decode("utf-8")
            result = json.loads(raw_data)

    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(
            "utf-8", errors="replace"
        )
        raise Judge0Error(
            f"Judge0 API returned HTTP {exc.code}: {detail[:300]}"
        ) from exc

    except (
        urllib.error.URLError,
        TimeoutError,
        OSError,
    ) as exc:
        raise Judge0Error(
            "Unable to connect to the code execution service."
        ) from exc

    except (
        json.JSONDecodeError,
        UnicodeDecodeError,
    ) as exc:
        raise Judge0Error(
            "Judge0 returned an invalid response."
        ) from exc

    status_data = result.get("status") or {}
    status_id = status_data.get("id")

    return {
        "status_id": status_id,
        "status": STATUS_MAP.get(
            status_id, "execution_error"
        ),
        "status_description": status_data.get(
            "description", "Unknown execution status"
        ),
        "stdout": _decode(result.get("stdout")),
        "stderr": _decode(result.get("stderr")),
        "compile_output": _decode(
            result.get("compile_output")
        ),
        "execution_time_ms": _to_milliseconds(
            result.get("time")
        ),
        "memory_used_kb": result.get("memory"),
    }


def execute_code(
    source_code,
    language,
    stdin="",
    time_limit_seconds=5,
    memory_limit_kb=128000,
):
    """Run code with custom input and return its output."""

    result = _judge0_request(
        source_code=source_code,
        language=language,
        stdin=stdin,
        time_limit_seconds=time_limit_seconds,
        memory_limit_kb=memory_limit_kb,
    )

    return {
        "status": result["status"],
        "status_description": result["status_description"],
        "stdout": result["stdout"],
        "stderr": result["stderr"],
        "compile_output": result["compile_output"],
        "execution_time_ms": result["execution_time_ms"],
        "memory_used_kb": result["memory_used_kb"],
    }


def execute_test_cases(
    source_code,
    language,
    test_cases,
    time_limit_seconds=5,
    memory_limit_kb=128000,
):
    """Execute source code against sample or hidden test cases."""

    test_results = []
    total_weight = 0
    earned_weight = 0
    passed_tests = 0
    overall_status = "passed"
    first_stdout = ""
    first_stderr = ""

    cases = list(test_cases)

    if not cases:
        return {
            "status": "failed",
            "score": 0,
            "passed_tests": 0,
            "total_tests": 0,
            "stdout": "",
            "stderr": "No test cases are configured.",
            "test_results": [],
        }

    # Hidden tests get their own numbering.
    hidden_index = 0

    for index, test_case in enumerate(cases, start=1):
        weight = max(0, int(test_case.weight))
        total_weight += weight

        result = _judge0_request(
            source_code=source_code,
            language=language,
            stdin=test_case.stdin,
            time_limit_seconds=time_limit_seconds,
            memory_limit_kb=memory_limit_kb,
        )

        actual_output = result["stdout"]
        expected_output = test_case.expected_output or ""

        passed = (
            result["status"] == "passed"
            and _normalise_output(actual_output)
            == _normalise_output(expected_output)
        )

        if passed:
            passed_tests += 1
            earned_weight += weight

        elif result["status"] != "passed":
            if result["status"] in (
                "compile_error",
                "runtime_error",
                "time_limit_exceeded",
                "execution_error",
            ):
                overall_status = result["status"]
            elif overall_status == "passed":
                overall_status = "failed"

        elif overall_status == "passed":
            overall_status = "failed"

        if index == 1:
            first_stdout = actual_output
            first_stderr = (
                result["stderr"] or result["compile_output"]
            )

        hidden = bool(test_case.is_hidden)

        if hidden:
            hidden_index += 1

        test_results.append({
            "test_case": test_case,
            "name": (
                f"Hidden Test #{hidden_index}"
                if hidden
                else test_case.name
            ),
            "is_hidden": hidden,
            "passed": passed,
            "status": (
                "Passed"
                if passed
                else result["status_description"]
            ),
            "actual_output": (
                "" if hidden else actual_output
            ),
            "expected_output": (
                "" if hidden else expected_output
            ),
            "stderr": (
                ""
                if hidden
                else result["stderr"] or result["compile_output"]
            ),
            "execution_time_ms": result["execution_time_ms"],
            "memory_used_kb": result["memory_used_kb"],
        })

    score = (
        round(earned_weight / total_weight * 100, 2)
        if total_weight > 0
        else 0
    )

    if passed_tests == len(cases):
        overall_status = "passed"

    elif passed_tests > 0 and overall_status == "failed":
        overall_status = "partial"

    return {
        "status": overall_status,
        "score": score,
        "passed_tests": passed_tests,
        "total_tests": len(cases),
        "stdout": first_stdout,
        "stderr": first_stderr,
        "test_results": test_results,
    }
