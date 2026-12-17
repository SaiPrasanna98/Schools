from prometheus_client import Counter, CONTENT_TYPE_LATEST, generate_latest

HEALTH_CHECKS = Counter("boardcheck_health_checks_total", "Health checks completed by the scheduled job")
HTTP_REQUESTS = Counter("boardcheck_http_requests_total", "HTTP requests")


def render_metrics() -> tuple[bytes, str]:
    return generate_latest(), CONTENT_TYPE_LATEST
