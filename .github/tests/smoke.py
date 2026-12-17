"""Testes locais de dist, sem usar contas ou serviços externos."""

import os
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class SmokeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        handler = partial(SimpleHTTPRequestHandler, directory="dist")
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        cls.addClassCleanup(server.server_close)
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.origin = f"http://127.0.0.1:{server.server_port}"

        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.chromium.launch(executable_path=os.environ["CHROME_BIN"])
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.page = self.browser.new_page(service_workers="block")
        self.addCleanup(self.page.close)
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.route("**/*", lambda route: (
            route.continue_() if route.request.url.startswith(self.origin + "/")
            else route.abort()
        ))
        self.page.goto(self.origin)

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def test_login_and_password_visibility(self):
        page = self.page
        expect(page.get_by_label("E-mail")).to_be_visible()
        expect(page.get_by_role("button", name="Entrar no sistema")).to_be_visible()
        password = page.locator("#auth-password")
        expect(password).to_have_attribute("type", "password")
        page.get_by_role("button", name="Mostrar").click()
        expect(password).to_have_attribute("type", "text")
        page.get_by_role("button", name="Ocultar").click()
        expect(password).to_have_attribute("type", "password")

    def test_mobile_recovery_and_return(self):
        page = self.page
        page.set_viewport_size({"width": 390, "height": 844})
        page.get_by_text("Esqueceu sua senha?", exact=True).click()
        expect(page.get_by_role("button", name="Enviar link de recuperação")).to_be_visible()
        expect(page.locator("#auth-password")).to_have_count(0)
        page.get_by_text("Voltar ao login", exact=True).click()
        expect(page.locator("#auth-password")).to_be_visible()


if __name__ == "__main__":
    unittest.main()
