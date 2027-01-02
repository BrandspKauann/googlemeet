"""Test the shipped browser bridge with an in-memory WebRTC media switch.

Run from the repository with Python, Playwright and locally installed Chrome.
No microphone, camera, live credentials or public endpoint are used.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json


def run():
    root = Path(__file__).resolve().parents[1]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            channel="chrome",
            headless=True,
            args=["--mute-audio", "--autoplay-policy=no-user-gesture-required",
                  "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows"],
        )
        try:
            page = browser.new_page()
            page.route("**/*", lambda route: route.abort())
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)[:130]))
            page.add_script_tag(path=str(root / "dist" / "distribution.js"))
            page.add_script_tag(path=str(root / "scripts" / "check-distribution.js"))
            report = page.evaluate("() => window.checkDistribution()")
            print(json.dumps(report, indent=2))
            if errors or not report.get("ok"):
                raise RuntimeError(f"Local media checks failed. Page errors: {errors}")
        finally:
            browser.close()


if __name__ == "__main__":
    run()
