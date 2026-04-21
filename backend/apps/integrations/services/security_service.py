from __future__ import annotations

import base64
import hashlib
import hmac
import secrets

from django.conf import settings


class TokenSecurityError(ValueError):
    pass


class TokenCipher:
    VERSION = "v1"

    @staticmethod
    def _secret_key_bytes() -> bytes:
        return hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()

    @classmethod
    def _keystream(cls, *, nonce: bytes, length: int) -> bytes:
        output = bytearray()
        counter = 0
        key = cls._secret_key_bytes()
        while len(output) < length:
            block = hmac.new(
                key,
                nonce + counter.to_bytes(4, "big"),
                hashlib.sha256,
            ).digest()
            output.extend(block)
            counter += 1
        return bytes(output[:length])

    @classmethod
    def encrypt(cls, value: str | None) -> str:
        if not value:
            return ""
        plaintext = value.encode("utf-8")
        nonce = secrets.token_bytes(16)
        keystream = cls._keystream(nonce=nonce, length=len(plaintext))
        ciphertext = bytes(a ^ b for a, b in zip(plaintext, keystream))
        payload = base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")
        return f"{cls.VERSION}.{payload}"

    @classmethod
    def decrypt(cls, encrypted_value: str | None) -> str:
        if not encrypted_value:
            return ""
        try:
            version, payload = encrypted_value.split(".", 1)
            if version != cls.VERSION:
                raise TokenSecurityError("Unsupported token payload version.")
            raw = base64.urlsafe_b64decode(payload.encode("ascii"))
        except Exception as error:  # noqa: BLE001
            raise TokenSecurityError("Token payload could not be decoded.") from error

        if len(raw) < 17:
            raise TokenSecurityError("Token payload is invalid.")
        nonce = raw[:16]
        ciphertext = raw[16:]
        keystream = cls._keystream(nonce=nonce, length=len(ciphertext))
        plaintext = bytes(a ^ b for a, b in zip(ciphertext, keystream))
        return plaintext.decode("utf-8")


TokenCipherInstance = TokenCipher()
