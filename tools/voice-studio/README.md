# 🎙️ Voice Studio — استوديو التسجيل

أداة Python + Gradio بتعرض أي اسكريبت جملة جملة، وتسجّل عليها بصوتك أو بصوت أي حد، أو ترفع ملف صوت جاهز.
بتقصّ السكوت، وتظبط العلو، وتحفظ MP3 بالاسم الصح، وكل صوت في فولدر لوحده.

فيها مشروع جاهز **Mo3ed-استنساخ-الصوت**: 50 جملة (25 مصري + 25 English) متختارة عشان تغطي أصوات العامية المصرية،
والنبرات (شرح، سؤال، تشجيع، تصحيح)، والكلام الإنجليزي جوّه العربي، والأرقام. الجمل في `mo3ed_sentences.py`.

## Run
```bash
pip install -r requirements.txt
python voice_studio.py           # local
python voice_studio.py --share   # temporary public link, password-protected
```
على Windows: دبل كليك `run_studio.bat` أو `share_studio.bat`.

## Output
`projects/<project>/voices/<speaker>/...mp3` — والـ ZIP فيه `metadata.csv` (`file|text`) جاهز لموديلات استنساخ الصوت.

Recordings are personal voice data: `projects/` is git-ignored and must never be committed.
