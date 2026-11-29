# -*- coding: utf-8 -*-
"""
استوديو التسجيل — ABP.AI (برمجتي / Mo3ed)
-----------------------------------------
بيعرض أي اسكريبت جملة جملة، وكل واحد بيسجّل بصوته (أو يرفع ملف صوت) تحت اسمه،
والتسجيلات بتتحفظ MP3 بأسامي الملفات الصح.
مشروع "Mo3ed-استنساخ-الصوت" (50 جملة عربي + English) بيتعمل لوحده أول ما تشغّله.

التشغيل:
    python voice_studio.py            # على جهازك بس
    python voice_studio.py --share    # لينك أونلاين تبعته لحد يسجّل من عنده (بباسورد)
"""
import argparse, csv, html, io, json, os, re, secrets, shutil, tempfile, time, zipfile
from pathlib import Path

import numpy as np

# ---------- ffmpeg من غير تسطيب يدوي ----------
try:
    import imageio_ffmpeg
    _src = imageio_ffmpeg.get_ffmpeg_exe()
    _bin = Path(tempfile.gettempdir()) / "voice_studio_ffmpeg"
    _bin.mkdir(exist_ok=True)
    _dst = _bin / ("ffmpeg.exe" if os.name == "nt" else "ffmpeg")
    if not _dst.exists():
        shutil.copy2(_src, _dst)
        if os.name != "nt":
            _dst.chmod(0o755)
    os.environ["PATH"] = str(_bin) + os.pathsep + os.environ.get("PATH", "")
except Exception as e:
    print("تنبيه: مقدرتش أجهّز ffmpeg تلقائي:", e)

from pydub import AudioSegment
import gradio as gr

import mo3ed_sentences

GR6 = int(gr.__version__.split(".")[0]) >= 6
ROOT = Path(__file__).resolve().parent / "projects"
ROOT.mkdir(exist_ok=True)
OUT_SR, OUT_KBPS = 24000, "48k"
BAD = re.compile(r'[\\/:*?"<>|\x00-\x1f]')


# =========================================================
#   الاسكريبتات والمشاريع
# =========================================================
def safe_name(s: str) -> str:
    s = BAD.sub("", (s or "").strip()).strip(". ")
    return s[:60]


def normalize(items):
    clean, seen = [], set()
    for it in items:
        if not it.get("text"):
            continue
        f = str(it["file"]).replace("\\", "/").strip("/")
        f = "/".join(safe_name(part) for part in f.split("/") if part not in ("", ".", ".."))
        if not f.lower().endswith(".mp3"):
            f = re.sub(r"\.(wav|m4a|ogg|webm)$", "", f, flags=re.I) + ".mp3"
        if f in seen:
            raise ValueError(f"اسم الملف «{f}» متكرر في الاسكريبت.")
        seen.add(f)
        clean.append({"file": f, "text": it["text"], "note": it.get("note", "")})
    if not clean:
        raise ValueError("الاسكريبت فاضي أو مش مفهوم.")
    return clean


def parse_script(path: str):
    """يقبل: JSON (قايمة {file,text}) — TXT (سطر لكل جملة) — CSV (id,text أو text)."""
    p = Path(path)
    raw = p.read_bytes().decode("utf-8-sig")
    items = []
    if p.suffix.lower() == ".json":
        data = json.loads(raw)
        if isinstance(data, dict):
            data = data.get("items") or data.get("lines") or list(data.values())
        for i, it in enumerate(data, 1):
            if isinstance(it, str):
                items.append({"file": f"{i:04d}", "text": it})
                continue
            items.append({"file": str(it.get("file") or it.get("id") or f"{i:04d}"),
                          "text": str(it.get("text") or it.get("sentence") or "").strip(),
                          "note": str(it.get("note") or it.get("title") or "")})
    elif p.suffix.lower() == ".csv":
        rows = list(csv.reader(io.StringIO(raw)))
        if rows and [c.strip().lower() for c in rows[0]][:2] in (["id", "text"], ["file", "text"]):
            rows = rows[1:]
        for i, r in enumerate(rows, 1):
            if not r or not any(c.strip() for c in r):
                continue
            if len(r) >= 2:
                items.append({"file": r[0].strip() or f"{i:04d}", "text": r[1].strip()})
            else:
                items.append({"file": f"{i:04d}", "text": r[0].strip()})
    else:
        n = 0
        for line in raw.splitlines():
            if line.strip():
                n += 1
                items.append({"file": f"{n:04d}", "text": line.strip()})
    return normalize(items)


def seed_builtin():
    """مشروع جمل استنساخ صوت Mo3ed جاهز من غير ما ترفع حاجة."""
    d = ROOT / mo3ed_sentences.PROJECT
    f = d / "script.json"
    items = normalize(mo3ed_sentences.items())
    d.mkdir(parents=True, exist_ok=True)
    if not f.exists() or json.loads(f.read_text(encoding="utf-8")) != items:
        f.write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")


def list_projects():
    names = sorted(d.name for d in ROOT.iterdir() if (d / "script.json").exists())
    if mo3ed_sentences.PROJECT in names:
        names.remove(mo3ed_sentences.PROJECT)
        names.insert(0, mo3ed_sentences.PROJECT)
    return names


def load_project(name):
    return json.loads((ROOT / name / "script.json").read_text(encoding="utf-8"))


def speakers_of(project):
    v = ROOT / project / "voices"
    return sorted(d.name for d in v.iterdir() if d.is_dir()) if v.exists() else []


def clip_path(project, speaker, item):
    return ROOT / project / "voices" / speaker / item["file"]


def done_set(project, speaker, items):
    return {i for i, it in enumerate(items) if clip_path(project, speaker, it).exists()}


# =========================================================
#   معالجة الصوت: قص السكوت + تظبيط العلو + MP3
# =========================================================
def process_audio(src_path):
    seg = AudioSegment.from_file(src_path).set_channels(1)
    sr = seg.frame_rate
    x = np.array(seg.get_array_of_samples()).astype(np.float32) / float(1 << (8 * seg.sample_width - 1))
    win = max(1, int(sr * 0.02))
    n = len(x) // win
    if n < 10:
        raise ValueError("التسجيل قصير أوي.")
    rms = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(axis=1))
    s = np.sort(rms)
    th = max(s[int(n * 0.1)] * 3, s[-1] * 0.08, 0.004)
    on = np.where(rms > th)[0]
    if len(on) == 0 or (on[-1] - on[0]) * 0.02 < 0.4:
        raise ValueError("التسجيل طالع ساكت أو قصير أوي. قرّب من المايك وجرّب تاني.")
    pad = int(0.18 / 0.02)
    a, b = max(0, on[0] - pad), min(n - 1, on[-1] + pad)
    y = x[a * win: (b + 1) * win].copy()
    pk = float(np.abs(y).max()) or 1.0
    y *= min(0.89 / pk, 6.0)
    f = int(sr * 0.01)
    if len(y) > 2 * f:
        y[:f] *= np.linspace(0, 1, f)
        y[-f:] *= np.linspace(1, 0, f)
    pcm = (np.clip(y, -1, 1) * 32767).astype(np.int16)
    return AudioSegment(pcm.tobytes(), frame_rate=sr, sample_width=2, channels=1).set_frame_rate(OUT_SR)


# =========================================================
#   الواجهة
# =========================================================
CSS = """
.gradio-container { direction: rtl; text-align: right; }
.gradio-container code { direction: ltr; unicode-bidi: embed; }
#sentence { font-size: 30px; line-height: 1.9; font-weight: 600; padding: 22px 26px;
  border-radius: 14px; border: 1px solid rgba(127,127,127,.3); min-height: 150px; }
#sentence div { font-size: 30px; line-height: 1.9; }
.ctx { opacity: .75; font-size: 14px; }
footer { display: none !important; }
"""
STYLE = {"css": CSS, "theme": gr.themes.Soft()}


def view_text(project, speaker, idx):
    if not project:
        return "<div>اختار مشروع أو اعمل مشروع جديد.</div>", "", "", None
    items = load_project(project)
    idx = max(0, min(idx, len(items) - 1))
    it = items[idx]
    total = len(items)
    if speaker:
        d = done_set(project, speaker, items)
        has = idx in d
        prog = f"**{speaker}** سجّل {len(d)} من {total} جملة ({len(d) * 100 // total}%)"
    else:
        has, prog = False, "اكتب اسم صاحب الصوت الأول."
    ctx = f"<div class='ctx'>جملة {idx + 1} من {total} · <code>{html.escape(it['file'])}</code>" \
          + (f" · {html.escape(it['note'])}" if it.get("note") else "") \
          + (" · ✅ متسجّلة" if has else "") + "</div>"
    nxt = items[idx + 1]["text"] if idx + 1 < total else "— آخر جملة —"
    prev_take = str(clip_path(project, speaker, it)) if (speaker and has) else None
    return (f"<div dir='auto'>{html.escape(it['text'])}</div>",
            ctx + f"<div class='ctx' dir='auto'>اللي جاية: {html.escape(nxt)}</div>", prog, prev_take)


def build_ui(default_speaker=""):
    with gr.Blocks(title="استوديو التسجيل", **({} if GR6 else STYLE)) as app:
        st_idx = gr.State(0)
        gr.Markdown("# 🎙️ استوديو التسجيل\nاختار المشروع، واكتب اسمك، واقرا الجملة وسجّلها. أو ارفع ملف صوت جاهز.\n\n"
                    "**نصايح:** أوضة هادية، المايك على بُعد شبر، واقرا كأنك بتشرح لطالب قدامك.")

        with gr.Row():
            projects = list_projects()
            dd_project = gr.Dropdown(choices=projects, label="المشروع (الاسكريبت)", scale=2,
                                     value=(projects or [None])[0])
            tb_speaker = gr.Textbox(label="اسم صاحب الصوت", value=default_speaker, placeholder="مثلاً: هشام", scale=2)
            dd_known = gr.Dropdown(choices=[], label="أو اختار صوت موجود", scale=1)

        with gr.Accordion("➕ مشروع جديد من اسكريبت", open=False) as acc_new:
            gr.Markdown("ارفع اسكريبت: **TXT** (كل سطر جملة) أو **CSV** (عمود id وعمود text) "
                        "أو **JSON** (`file` و `text`).")
            with gr.Row():
                tb_new = gr.Textbox(label="اسم المشروع", placeholder="مثلاً: برمجتي-الترم-الأول")
                fl_script = gr.File(label="ملف الاسكريبت", file_types=[".txt", ".csv", ".json"], type="filepath")
            btn_create = gr.Button("اعمل المشروع", variant="secondary")
            md_create = gr.Markdown()

        md_prog = gr.Markdown()
        md_sentence = gr.HTML(elem_id="sentence")
        md_ctx = gr.HTML()

        with gr.Row():
            au_in = gr.Audio(sources=["microphone", "upload"], type="filepath", label="سجّل أو ارفع ملف صوت", scale=3)
            au_take = gr.Audio(label="التسجيل المحفوظ للجملة دي", interactive=False, scale=2)
        with gr.Row():
            btn_prev = gr.Button("→ السابقة")
            btn_save = gr.Button("💾 احفظ وروح للي بعدها", variant="primary", scale=2)
            btn_next = gr.Button("التالية ←")
            btn_missing = gr.Button("⏭ أول جملة لسه متسجّلتش")
        with gr.Row():
            nb_jump = gr.Number(label="روح لجملة رقم", value=1, precision=0, minimum=1, scale=1)
            btn_jump = gr.Button("روح", scale=0)
        md_msg = gr.Markdown()

        with gr.Accordion("📦 نزّل تسجيلات صوت معيّن", open=False):
            cb_prefix = gr.Checkbox(value=True, label="حط التسجيلات جوّه فولدر audio/")
            btn_zip = gr.Button("اعمل ZIP")
            fl_zip = gr.File(label="الملف", interactive=False)

        def refresh(project, speaker, idx):
            t, c, p, take = view_text(project, safe_name(speaker), idx)
            return t, c, p, take, idx

        outs = [md_sentence, md_ctx, md_prog, au_take, st_idx]

        def first_missing(project, speaker):
            if not project:
                return 0
            items = load_project(project)
            d = done_set(project, safe_name(speaker), items) if safe_name(speaker) else set()
            return next((i for i in range(len(items)) if i not in d), 0)

        def on_project(project, speaker):
            known = speakers_of(project) if project else []
            return (*refresh(project, speaker, first_missing(project, speaker)), gr.update(choices=known, value=None))

        dd_project.change(on_project, [dd_project, tb_speaker], outs + [dd_known])
        tb_speaker.submit(lambda p, s: refresh(p, s, first_missing(p, s)), [dd_project, tb_speaker], outs)
        tb_speaker.blur(lambda p, s, i: refresh(p, s, i), [dd_project, tb_speaker, st_idx], outs)
        dd_known.change(lambda p, k, s: (k or s, *refresh(p, k or s, first_missing(p, k or s))),
                        [dd_project, dd_known, tb_speaker], [tb_speaker] + outs)

        def create(name, path):
            name = safe_name(name)
            if not name:
                return gr.update(), "❌ اكتب اسم للمشروع.", gr.update()
            if not path:
                return gr.update(), "❌ ارفع ملف الاسكريبت.", gr.update()
            if (ROOT / name / "script.json").exists():
                return gr.update(), f"❌ فيه مشروع اسمه «{name}» قبل كده.", gr.update()
            try:
                items = parse_script(path)
            except Exception as e:
                return gr.update(), f"❌ {e}", gr.update()
            (ROOT / name).mkdir(parents=True, exist_ok=True)
            (ROOT / name / "script.json").write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
            return gr.update(choices=list_projects(), value=name), f"✅ اتعمل المشروع: {len(items)} جملة.", gr.update(open=False)

        btn_create.click(create, [tb_new, fl_script], [dd_project, md_create, acc_new])

        def move(project, speaker, idx, step):
            if not project:
                return refresh(project, speaker, 0)
            n = len(load_project(project))
            return refresh(project, speaker, max(0, min(n - 1, idx + step)))

        btn_prev.click(lambda p, s, i: move(p, s, i, -1), [dd_project, tb_speaker, st_idx], outs)
        btn_next.click(lambda p, s, i: move(p, s, i, +1), [dd_project, tb_speaker, st_idx], outs)
        btn_missing.click(lambda p, s: refresh(p, s, first_missing(p, s)), [dd_project, tb_speaker], outs)
        btn_jump.click(lambda p, s, j: refresh(p, s, int(j or 1) - 1), [dd_project, tb_speaker, nb_jump], outs)

        def save(project, speaker, idx, audio_path):
            spk = safe_name(speaker)
            if not project:
                return (*refresh(project, speaker, idx), gr.update(), "❌ اختار مشروع الأول.")
            if not spk:
                return (*refresh(project, speaker, idx), gr.update(), "❌ اكتب اسم صاحب الصوت الأول.")
            if not audio_path:
                return (*refresh(project, speaker, idx), gr.update(), "❌ سجّل الجملة أو ارفع ملف صوت الأول.")
            items = load_project(project)
            it = items[idx]
            try:
                seg = process_audio(audio_path)
            except Exception as e:
                return (*refresh(project, speaker, idx), gr.update(), f"❌ {e}")
            out = clip_path(project, spk, it)
            out.parent.mkdir(parents=True, exist_ok=True)
            seg.export(out, format="mp3", bitrate=OUT_KBPS)
            msg = f"✅ اتحفظت ({out.stat().st_size // 1024} KB · {len(seg) / 1000:.1f} ثانية)"
            return (*refresh(project, spk, min(idx + 1, len(items) - 1)), None, msg)

        btn_save.click(save, [dd_project, tb_speaker, st_idx, au_in], outs + [au_in, md_msg])

        def make_zip(project, speaker, prefix):
            spk = safe_name(speaker)
            if not (project and spk):
                return None
            base = ROOT / project / "voices" / spk
            if not base.exists():
                return None
            out = Path(tempfile.gettempdir()) / f"{project}_{spk}_{time.strftime('%Y%m%d-%H%M')}.zip"
            with zipfile.ZipFile(out, "w", zipfile.ZIP_STORED) as z:
                for f in sorted(base.rglob("*.mp3")):
                    rel = f.relative_to(base).as_posix()
                    z.write(f, ("audio/" + rel) if prefix else rel)
                # النص بتاع كل تسجيل جنبه: موديلات الاستنساخ محتاجاه
                lines = [f"{it['file']}|{it['text']}" for it in load_project(project) if clip_path(project, spk, it).exists()]
                z.writestr("metadata.csv", "\n".join(lines))
            return str(out)

        btn_zip.click(make_zip, [dd_project, tb_speaker, cb_prefix], fl_zip)
        app.load(on_project, [dd_project, tb_speaker], outs + [dd_known])
    return app


def main():
    ap = argparse.ArgumentParser(description="استوديو التسجيل")
    ap.add_argument("--share", action="store_true", help="لينك أونلاين (لحد 72 ساعة) لحد يسجّل من عنده")
    ap.add_argument("--password", default="", help="باسورد اللينك (لو مكتبتهوش هيتعمل واحد عشوائي)")
    ap.add_argument("--speaker", default="", help="اسم صاحب الصوت الافتراضي")
    ap.add_argument("--port", type=int, default=7860)
    a = ap.parse_args()
    seed_builtin()
    auth = None
    if a.share:
        pw = a.password or secrets.token_urlsafe(6)
        auth = ("studio", pw)
        print("\n" + "=" * 60)
        print("  اللينك الأونلاين هيظهر تحت. ابعته مع البيانات دي:")
        print(f"  Username: studio      Password: {pw}")
        print("=" * 60 + "\n")
    app = build_ui(a.speaker).queue(default_concurrency_limit=4)
    app.launch(server_port=a.port, share=a.share, auth=auth, inbrowser=not a.share,
               max_file_size="50mb", **(STYLE if GR6 else {}))


if __name__ == "__main__":
    main()
