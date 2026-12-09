import os
import re
import unittest
from unittest.mock import patch

from werkzeug.security import generate_password_hash

from app import app


class LoginTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(
            os.environ,
            {
                "SECRET_KEY": "test-secret-key",
                "APP_USERNAME": "eka",
                "APP_PASSWORD_HASH": generate_password_hash("test-password"),
            },
        )
        self.environment.start()
        app.config.update(SECRET_KEY=os.environ["SECRET_KEY"], TESTING=True)
        self.client = app.test_client()

    def tearDown(self):
        self.environment.stop()

    def csrf_token(self, response):
        match = re.search(
            r'name="csrf_token" value="([^"]+)"',
            response.get_data(as_text=True),
        )
        self.assertIsNotNone(match)
        return match.group(1)

    def test_protects_pages_and_api_until_login(self):
        page = self.client.get("/")
        self.assertEqual(page.status_code, 302)
        self.assertEqual(page.location, "/login")
        api = self.client.post("/api/chat", json={})
        self.assertEqual(api.status_code, 401)
        self.assertEqual(self.client.get("/login").status_code, 200)

    def test_login_logout_and_csrf_protection(self):
        page = self.client.get("/login")
        token = self.csrf_token(page)
        invalid_csrf = self.client.post(
            "/login",
            data={"username": "eka", "password": "test-password"},
        )
        self.assertEqual(invalid_csrf.status_code, 400)

        login = self.client.post(
            "/login",
            data={
                "username": "eka",
                "password": "test-password",
                "csrf_token": token,
            },
        )
        self.assertEqual(login.status_code, 302)
        self.assertEqual(self.client.get("/").status_code, 200)
        self.assertEqual(self.client.post("/api/chat", json={}).status_code, 400)

        page = self.client.get("/")
        logout = self.client.post(
            "/logout", data={"csrf_token": self.csrf_token(page)}
        )
        self.assertEqual(logout.status_code, 302)
        self.assertEqual(self.client.get("/").status_code, 302)

    def test_wrong_password_is_rejected(self):
        token = self.csrf_token(self.client.get("/login"))
        response = self.client.post(
            "/login",
            data={
                "username": "eka",
                "password": "wrong-password",
                "csrf_token": token,
            },
        )
        self.assertEqual(response.status_code, 401)

    def test_missing_auth_configuration_fails_closed(self):
        with patch.dict(os.environ, {"APP_PASSWORD_HASH": ""}):
            self.assertEqual(self.client.get("/login").status_code, 503)

    def test_static_assets_remain_public(self):
        response = self.client.get("/static/style.css")
        self.assertEqual(response.status_code, 200)
        response.close()


if __name__ == "__main__":
    unittest.main()
