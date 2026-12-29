"""Opt-in private notifications. SMTP summaries never contain event evidence."""
import os
import smtplib
import ssl
import threading
import time
from email.message import EmailMessage


def mail_ready():
    return all(os.getenv("CS_SMTP_" + k) for k in ("HOST", "USER", "PASSWORD", "TO"))


class Alerts:
    def __init__(self, store):
        self.store = store
        self.tray = None
        self.last_mail = self.last_desktop = float("-inf")
        self.mail_state = "Idle"

    def notify(self, level, ident):
        if level not in ("High", "Critical"):
            return
        now = time.monotonic()
        if self.tray and self.store.get("desktop", True) and now - self.last_desktop >= 15:
            try:
                self.tray.notify(f"{level} priority · Review incident #{ident} locally.", "CyberSentinel")
                self.last_desktop = now
            except Exception:
                self.tray = None
        if (self.store.get("email", False) and mail_ready() and
                now - self.last_mail >= 300):
            self.last_mail = now
            threading.Thread(target=self._email, args=(level, ident), daemon=True).start()

    def _email(self, level, ident):
        self.mail_state = "Sending"
        try:
            env = os.environ
            message = EmailMessage()
            message["Subject"] = f"CyberSentinel | {level} priority alert"
            message["From"] = env["CS_SMTP_USER"]
            message["To"] = env["CS_SMTP_TO"]
            message.set_content(f"Review local incident #{ident}. No event evidence is attached.")
            with smtplib.SMTP_SSL(env["CS_SMTP_HOST"], 465, timeout=10,
                                  context=ssl.create_default_context()) as server:
                server.login(env["CS_SMTP_USER"], env["CS_SMTP_PASSWORD"])
                server.send_message(message)
            self.mail_state = "Accepted by SMTP server"
        except (OSError, ValueError, KeyError, smtplib.SMTPException):
            self.mail_state = "Delivery unavailable"
