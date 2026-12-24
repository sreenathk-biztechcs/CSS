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
    """Same rule as the page (canonWord): compared by sound, so case, spaces and
    spellings like Khushi/Kushi or Khushboo/Khushbu do not matter."""
    import re
    import unicodedata
    w = re.sub(r"[^a-z]", "", unicodedata.normalize("NFKC", word).lower()).replace("h", "").replace("ee", "i")
    w = re.sub(r"oo|o|u", "u", w)
    return re.sub(r"(.)\1+", r"\1", w)


def lock(codes: dict, answers: list, hint: str, wrong: str = "") -> dict:
    """Encrypt the codes once per answer (one shared salt); any answer unlocks."""
    salt = os.urandom(16)
    boxes = []
    for a in sorted({norm(x) for x in answers}):
        key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITERATIONS).derive(a.encode())
        iv = os.urandom(12)
        ct = AESGCM(key).encrypt(iv, json.dumps(codes).encode(), None)
        assert json.loads(AESGCM(key).decrypt(iv, ct, None)) == codes
        boxes.append({"iv": base64.b64encode(iv).decode(), "ct": base64.b64encode(ct).decode()})
    out = {"v": 2, "iter": ITERATIONS, "salt": base64.b64encode(salt).decode(), "boxes": boxes, "hint": hint}
    if wrong:
        out["wrong"] = wrong
    return out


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

    print("\nThe unlock words are the answers she types on the scratch card (any one unlocks).")
    answers = [a for a in ask("Unlock words, separated by commas (hidden)").split(",") if len(norm(a)) >= 3]
    if not answers:
        print("Give at least one word of 3+ letters.")
        return 1
    hint = ask("Hint / riddle shown above the box", hidden=False) or "Type your unlock word"
    OUT.write_text(json.dumps(lock(codes, answers, hint), indent=1) + "\n")
    print(f"\nDone: {OUT.name} written with {len(codes)} encrypted item(s) and {len(set(map(norm, answers)))} answer(s).")
    print("Tell Claude 'codes locked' and it will publish codes.json (it never sees the codes).")
    return 0


def relink() -> int:
    """Swap only the Amazon link; keep the riddle, the answers (Khushi, Khushboo) and the wrong-answer line."""
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    link = ask("Paste the NEW Amazon gift card link (hidden), then press Enter")
    if not link.startswith("https://www.amazon.in/"):
        print("The link must start with https://www.amazon.in/ , nothing changed.")
        return 1
    hint = old.get("hint") or "HR verification\nType your unlock word"
    OUT.write_text(json.dumps(lock({"amazonLink": link}, ["Khushi", "Khushboo"], hint, old.get("wrong", "")), indent=1) + "\n")
    print("Done: the new link is locked with the same riddle (Khushi / Khushboo). Tell Claude 'link updated'.")
    return 0


if __name__ == "__main__":
    sys.exit(relink() if "--relink" in sys.argv else main())
