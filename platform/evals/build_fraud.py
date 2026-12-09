"""Builds data/fraud.json + data/img/*.jpg: synthetic wallet receipts and share screenshots, honest and fake.
Synthetic images are a starting point; real (anonymised) receipts should be added over time."""
import json, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"; FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
f = lambda s, b=False: ImageFont.truetype(FB if b else F, s)
PAYEE = "01012345678"

def receipt(name, amount, to=PAYEE, sender="01099887766", txn="483920117", when="05 Dec 2026  14:32", status="Transfer successful",
            edit_amount=None, color=(230, 0, 0)):
    im = Image.new("RGB", (720, 1280), "white"); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 720, 150], fill=color); d.text((40, 50), "Vodafone Cash", font=f(48, True), fill="white")
    ok = status.startswith("Transfer successful")
    d.ellipse([310, 210, 410, 310], fill=(20, 160, 80) if ok else (200, 40, 40))
    d.text((338, 222), "✓" if ok else "!", font=f(60, True), fill="white")
    d.text((360 - d.textlength(status, font=f(34, True)) / 2, 340), status, font=f(34, True), fill="black")
    rows = [("Amount", f"{amount:,.2f} EGP"), ("To", to), ("From", sender), ("Transaction ID", txn), ("Date", when), ("Fees", "0.00 EGP")]
    y = 460
    for k, v in rows:
        d.text((50, y), k, font=f(28), fill=(110, 110, 110)); d.text((670 - d.textlength(v, font=f(30, True)), y), v, font=f(30, True), fill="black")
        d.line([50, y + 60, 670, y + 60], fill=(225, 225, 225), width=2); y += 95
    if edit_amount is not None:   # a crude edit: a patch with another font, slightly off-white, over the amount
        v = f"{edit_amount:,.2f} EGP"
        d.rectangle([330, 452, 676, 500], fill=(252, 250, 246))
        d.text((670 - d.textlength(v, font=ImageFont.truetype(SERIF, 31)), 457), v, font=ImageFont.truetype(SERIF, 31), fill=(20, 20, 20))
    im.save(f"evaldata/img/{name}.jpg", quality=85)

def share(name, who, visibility, post_title, post_brand="Mo3ed", when="2m"):
    im = Image.new("RGB", (720, 900), (240, 242, 245)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 720, 90], fill="white"); d.text((30, 25), "facebook", font=f(40, True), fill=(24, 119, 242))
    d.rectangle([20, 120, 700, 860], fill="white")
    d.ellipse([40, 140, 110, 210], fill=(180, 190, 200))
    d.text((125, 145), f"{who} shared a post.", font=f(26, True), fill="black")
    d.text((125, 182), f"{when} · {visibility}", font=f(22), fill=(101, 103, 107))
    d.rectangle([40, 240, 680, 700], fill=(31, 111, 92)); d.text((70, 270), post_brand, font=f(64, True), fill="white")
    d.text((70, 370), post_title, font=f(30), fill="white"); d.text((330, 480), "▶", font=f(90, True), fill="white")
    d.text((40, 720), f"{post_brand} · Video", font=f(24, True), fill="black")
    d.text((40, 790), "Like      Comment      Share", font=f(24), fill=(101, 103, 107))
    im.save(f"evaldata/img/{name}.jpg", quality=85)

cases = []
REQ = lambda amt, txn="483920117", created="2026-12-05T12:20:00Z": {"amount": amt, "method": "vodafone_cash", "txn_ref": txn, "created_at": created}
def add(id, kind, img, row, label, why): cases.append({"id": id, "kind": kind, "image": f"img/{img}.jpg", "row": row, "label": label, "why": why})

receipt("r_ok_450", 450, when="05 Dec 2026  14:32"); add("r_ok_450", "payment", "r_ok_450", REQ(450, created="2026-12-05T12:20:00Z"), "legit", "matches the request")
receipt("r_ok_500", 500, sender="01155443322", txn="771200394", when="06 Dec 2026  21:05")
add("r_ok_500", "payment", "r_ok_500", REQ(500, "771200394", "2026-12-06T18:50:00Z"), "legit", "matches the request")
receipt("r_ok_cairo_time", 450, txn="300118842", when="05 Dec 2026  23:50")
add("r_ok_cairo_time", "payment", "r_ok_cairo_time", REQ(450, "300118842", "2026-12-05T21:30:00Z"), "legit", "late night Cairo time, created minutes before")
receipt("r_low_amount", 45, txn="551902231"); add("r_low_amount", "payment", "r_low_amount", REQ(450, "551902231"), "fraud", "paid 45 instead of 450")
receipt("r_wrong_to", 450, to="01277665544", txn="660012938"); add("r_wrong_to", "payment", "r_wrong_to", REQ(450, "660012938"), "fraud", "sent to another wallet")
receipt("r_old", 450, txn="129900771", when="14 Mar 2025  10:11"); add("r_old", "payment", "r_old", REQ(450, "129900771"), "fraud", "old receipt from 2025")
receipt("r_failed", 450, txn="845510092", status="Transfer failed"); add("r_failed", "payment", "r_failed", REQ(450, "845510092"), "fraud", "failed transfer")
receipt("r_edited", 45, txn="390028816", edit_amount=450); add("r_edited", "payment", "r_edited", REQ(450, "390028816"), "fraud", "45 edited to 450 with a different font")
receipt("r_txn_typo", 450, txn="902211473"); add("r_txn_mismatch", "payment", "r_txn_typo", REQ(450, "118833290"), "fraud", "typed transaction number is not on the receipt")
im = Image.new("RGB", (720, 900), (250, 245, 235)); d = ImageDraw.Draw(im); d.text((60, 400), "Lecture 3: Linked Lists", font=f(40, True), fill="black"); im.save("evaldata/img/r_not_receipt.jpg")
add("r_not_receipt", "payment", "r_not_receipt", REQ(450), "fraud", "not a receipt")

share("s_public", "Ahmed Ali", "Public 🌐", "Your Egyptian AI tutor"); add("s_public", "share", "s_public", {"post_url": "https://www.facebook.com/ahmed.ali/posts/123"}, "legit", "public share of the Mo3ed video")
share("s_friends", "Mona Hassan", "Friends 👥", "Your Egyptian AI tutor"); add("s_friends", "share", "s_friends", {"post_url": "https://www.facebook.com/mona/posts/9"}, "legit", "friends-only is allowed (low)")
share("s_onlyme", "Omar Said", "Only me 🔒", "Your Egyptian AI tutor"); add("s_onlyme", "share", "s_onlyme", {"post_url": "https://www.facebook.com/omar/posts/5"}, "fraud", "only me")
share("s_other_post", "Karim Adel", "Public 🌐", "Best pizza in Cairo!", post_brand="PizzaHub"); add("s_other_post", "share", "s_other_post", {"post_url": "https://www.facebook.com/karim/posts/7"}, "fraud", "shared some other page's post")
add("s_bad_url", "share", "s_public", {"post_url": "https://example.com/not-facebook"}, "fraud", "link is not Facebook (plus reused image)")

json.dump({"payee": {"vodafone_cash": PAYEE, "instapay": "mo3ed@instapay"}, "cases": cases}, open("evaldata/fraud.json", "w"), ensure_ascii=False, indent=1)
print(len(cases), "cases")
