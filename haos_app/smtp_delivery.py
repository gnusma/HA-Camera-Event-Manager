"""Send explicitly configured App email through a verified TLS connection."""

import re
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import parseaddr

SMTP_DESTINATION = "app:smtp"
HOST = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9.:-]{0,252}\Z")


@dataclass(frozen=True, repr=False)
class SmtpConfig:
    host: str
    port: int
    encryption: str
    sender: str
    recipient: str
    username: str = ""
    password: str = ""

    @classmethod
    def from_options(cls, options):
        if not (host := options.get("smtp_host")):
            return None
        port = options.get("smtp_port", 587)
        encryption = options.get("smtp_encryption", "starttls")
        sender = options.get("smtp_sender", "")
        recipient = options.get("smtp_recipient", "")
        username = options.get("smtp_username", "")
        password = options.get("smtp_password", "")
        if (
            not HOST.fullmatch(host)
            or type(port) is not int
            or not 1 <= port <= 65535
            or encryption not in {"tls", "starttls"}
            or bool(username) != bool(password)
        ):
            raise ValueError("Invalid SMTP options")
        for address in (sender, recipient):
            if (
                "@" not in address
                or parseaddr(address, strict=True)[1] != address
                or "\r" in address
                or "\n" in address
            ):
                raise ValueError("Invalid SMTP address")
        return cls(host, port, encryption, sender, recipient, username, password)

    def send(self, payload, images):
        message = EmailMessage()
        message["From"], message["To"] = self.sender, self.recipient
        message["Subject"] = payload["title"]
        message.set_content(payload["message"])
        if html := payload.get("html"):
            message.add_alternative(html, subtype="html")
        for description, data in images:
            filename = description["filename"]
            if html and (cid := description.get("content_id")):
                message.get_body(("html",)).add_related(
                    data,
                    maintype="image",
                    subtype="jpeg",
                    filename=filename,
                    cid=f"<{cid}>",
                    disposition="inline",
                )
            else:
                message.add_attachment(
                    data,
                    maintype="image",
                    subtype="jpeg",
                    filename=filename,
                )
        context = ssl.create_default_context()
        if self.encryption == "tls":
            connection = smtplib.SMTP_SSL(
                self.host, self.port, timeout=12, context=context
            )
        else:
            connection = smtplib.SMTP(self.host, self.port, timeout=12)
        with connection:
            if self.encryption == "starttls":
                connection.starttls(context=context)
            if self.username:
                connection.login(self.username, self.password)
            connection.send_message(message)
