#!/usr/bin/env python3
"""Store the gift-card codes online, ENCRYPTED, for the Secret Santa page.

Run this in your own terminal (not through Claude, so the codes never reach the chat):

    python3 lock_codes.py

It asks for the codes (typing is hidden) and an unlock word, and writes codes.json.
codes.json holds only encrypted data: without the unlock word nobody can read the codes,
even though the file is public on GitHub. On the page she types the unlock word on the
scratch card and the codes appear with Copy buttons.

Encryption: AES-256-GCM, key derived from the unlock word with PBKDF2-SHA256
(the page decrypts with the browser's Web Crypto using the same settings).
"""
import base64
import getpass
import json
import os
import pathlib
import sys

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ITERATIONS = 310_000
OUT = pathlib.Path(__file__).with_name("codes.json")


def norm(word: str) -> str:
    """Same rule as the page: case and extra spaces do not matter."""
    import unicodedata
    return " ".join(unicodedata.normalize("NFKC", word).strip().lower().split())


def ask(label: str, hidden: bool = True) -> str:
    value = (getpass.getpass if hidden else input)(f"{label}: ")
    return value.strip()


def main() -> int:
    print("Secret Santa: lock the gift card\n(typing is hidden, pasting works; press Enter to skip one)\n")
    codes = {
        "amazonLink": ask("Amazon Pay gift card LINK (https://www.amazon.in/g/...)"),
        "amazon": ask("Amazon Pay claim code (Enter to skip)"),
        "bmsCard": ask("BookMyShow card number (Enter to skip: it was emailed to her)"),
        "bmsPin": ask("BookMyShow PIN (Enter to skip)"),
    }
    codes = {k: v for k, v in codes.items() if v}
    if codes.get("amazonLink") and not codes["amazonLink"].startswith("https://www.amazon.in/"):
        print("The Amazon link must start with https://www.amazon.in/ , nothing written.")
        return 1
    if not codes:
        print("No codes entered, nothing written.")
        return 1

    print("\nThe unlock word is what she types on the scratch card, e.g. her first name.")
    word = ask("Unlock word (hidden)")
    if len(norm(word)) < 3:
        print("Use at least 3 letters.")
        return 1
    if norm(ask("Type the unlock word again (hidden)")) != norm(word):
        print("The two unlock words differ, nothing written.")
        return 1
    hint = ask("Hint shown above the box [Enter = 'HR verification: type your first name to unlock your gift card']", hidden=False) \
        or "HR verification: type your first name to unlock your gift card"

    salt, iv = os.urandom(16), os.urandom(12)
    key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITERATIONS).derive(norm(word).encode())
    ct = AESGCM(key).encrypt(iv, json.dumps(codes).encode(), None)
    b64 = lambda b: base64.b64encode(b).decode()
    OUT.write_text(json.dumps({"v": 1, "iter": ITERATIONS, "salt": b64(salt), "iv": b64(iv), "ct": b64(ct), "hint": hint}, indent=1) + "\n")

    # self-check: decrypt again with the word, without printing the codes
    again = json.loads(AESGCM(key).decrypt(iv, ct, None))
    assert again == codes
    print(f"\nDone: {OUT.name} written with {len(codes)} encrypted code(s): {', '.join(codes)}.")
    print("Tell Claude 'codes locked' and it will publish codes.json (it never sees the codes).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
