"""Make the printable Secret Santa QR card for a given page URL.

Usage:
  python3 make_card.py https://<your-link> [--bms-card N --bms-pin P] [--amazon CODE]

The voucher codes go into the QR link after the '#'. That part of a link is
never sent to any server and is not in the public page, so only the printed
card carries the codes. Leave them out and the page says the gift card is in
the envelope instead.

Output: qr.png, card.html and card.pdf next to this script (A6 card, print at 100%).
The codes are never printed to the screen.
"""
import argparse
import base64
import json
import io
import pathlib
import subprocess
import sys

import qrcode
from qrcode.constants import ERROR_CORRECT_M

HERE = pathlib.Path(__file__).resolve().parent

CARD = """<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Secret Santa card</title>
<style>
  @page {{ size: 105mm 148mm; margin: 0; }}
  * {{ margin: 0; padding: 0; box-sizing: border-box; }}
  body {{ width: 105mm; height: 148mm; font-family: Georgia, serif; color: #fff8e7;
         background: radial-gradient(ellipse at top, #1d5c43, #0b2a1f 60%, #06170f);
         -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
  .card {{ position: absolute; inset: 6mm; border: 0.5mm solid #d4af37; border-radius: 4mm;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          text-align: center; padding: 6mm; }}
  .kicker {{ font-size: 8pt; letter-spacing: .3em; text-transform: uppercase; color: #f1d98a; }}
  h1 {{ font-size: 22pt; font-weight: normal; color: #f1d98a; margin: 2mm 0 1mm; }}
  p {{ font-size: 10pt; line-height: 1.45; }}
  .qr {{ background: #fff; padding: 3mm; border-radius: 3mm; margin: 5mm 0 3mm; }}
  .qr img {{ display: block; width: 46mm; height: 46mm; }}
  .scan {{ font-size: 9pt; letter-spacing: .15em; text-transform: uppercase; color: #f1d98a; }}
  .deco {{ font-size: 20pt; }}
</style></head>
<body><div class="card">
  <div class="deco">🎄</div>
  <div class="kicker">Merry Christmas</div>
  <h1>Ho Ho Ho!</h1>
  <p>Someone from your team has a<br>little surprise waiting for you.</p>
  <div class="qr"><img src="data:image/png;base64,{qr}" alt="QR code"></div>
  <div class="scan">Scan with your phone camera</div>
</div></body></html>
"""


def main():
    ap = argparse.ArgumentParser(description="Make the Secret Santa QR card.")
    ap.add_argument("url", help="public https link of the page")
    ap.add_argument("--bms-card", default="", help="BookMyShow gift card number")
    ap.add_argument("--bms-pin", default="", help="BookMyShow gift card PIN")
    ap.add_argument("--amazon", default="", help="Amazon Pay gift card claim code")
    args = ap.parse_args()
    if not args.url.startswith("https://"):
        sys.exit("the link must start with https://")

    codes = {k: v.strip() for k, v in
             (("bmsCard", args.bms_card), ("bmsPin", args.bms_pin), ("amazon", args.amazon)) if v.strip()}
    url = args.url.split("#")[0]
    if codes:
        blob = base64.urlsafe_b64encode(json.dumps(codes, separators=(",", ":")).encode()).decode()
        url = f"{url}#{blob}"

    qr = qrcode.QRCode(error_correction=ERROR_CORRECT_M, box_size=20, border=2)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#0b2a1f", back_color="white")
    img.save(HERE / "qr.png")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    card = HERE / "card.html"
    card.write_text(CARD.format(qr=base64.b64encode(buf.getvalue()).decode()), encoding="utf-8")

    subprocess.run(
        ["google-chrome", "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
         f"--print-to-pdf={HERE / 'card.pdf'}", card.as_uri()],
        check=True, capture_output=True, timeout=60,
    )
    print(f"QR for {args.url.split('#')[0]} (voucher codes inside: {', '.join(codes) or 'none'})")
    print(f"  {HERE / 'qr.png'}\n  {HERE / 'card.pdf'}")


if __name__ == "__main__":
    main()
