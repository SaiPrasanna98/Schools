"""Local stand-in for Keycloak when Docker is not running.

POST /realms/boardcheck/protocol/openid-connect/token
GET  /realms/boardcheck/protocol/openid-connect/userinfo

family / family -> role family
admin / admin -> role admin
reviewer / reviewer -> role reviewer
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs


USERS = {
    "family": {"password": "family", "sub": "family-user", "roles": ["family"]},
    "admin": {"password": "admin", "sub": "admin-user", "roles": ["admin"]},
    "reviewer": {"password": "reviewer", "sub": "reviewer-user", "roles": ["reviewer"]},
}
TOKENS = {name: f"dev-token-{name}" for name in USERS}


class Handler(BaseHTTPRequestHandler):
    def _json(self, code: int, body: str) -> None:
        payload = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self) -> None:
        if not self.path.endswith("/token"):
            self._json(404, "{}")
            return
        length = int(self.headers.get("Content-Length", "0"))
        form = parse_qs(self.rfile.read(length).decode())
        username = (form.get("username") or [""])[0]
        password = (form.get("password") or [""])[0]
        user = USERS.get(username)
        if user is None or user["password"] != password:
            self._json(401, '{"error":"invalid_grant"}')
            return
        self._json(200, '{"access_token":"%s","token_type":"Bearer","expires_in":300}' % TOKENS[username])

    def do_GET(self) -> None:
        if not self.path.endswith("/userinfo"):
            self._json(404, "{}")
            return
        header = self.headers.get("Authorization", "")
        token = header.removeprefix("Bearer ").strip()
        for username, issued in TOKENS.items():
            if issued == token:
                user = USERS[username]
                roles = ",".join('"%s"' % role for role in user["roles"])
                self._json(
                    200,
                    '{"sub":"%s","preferred_username":"%s","realm_access":{"roles":[%s]}}'
                    % (user["sub"], username, roles),
                )
                return
        self._json(401, '{"error":"invalid_token"}')

    def log_message(self, fmt: str, *args) -> None:
        return


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 9999), Handler).serve_forever()
