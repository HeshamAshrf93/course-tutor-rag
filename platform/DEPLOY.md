# النشر والتغييرات في مُعيد

## الفكرة
- **الواجهة** (mo3ed.abp-ai.org و mo3ed-dashboard.abp-ai.org) بتتنشر لوحدها على Cloudflare Pages
  مع كل push على `main` يلمس `platform/web` (ملف `.github/workflows/mo3ed-web.yml`).
- **السيرفر (Edge Functions)** بيتنشر لوحده مع كل push على `main` يلمس `platform/supabase/functions`
  (ملف `.github/workflows/mo3ed-functions.yml`). إعداد الـ JWT لكل function في `platform/supabase/config.toml`.
- **قاعدة البيانات** بتتحدث لوحدها مع كل دمج على `main` فيه migration جديدة (ملف `.github/workflows/mo3ed-migrations.yml`). الموافقة على الـ PR هي الموافقة على الـ migration. الـ workflow بيعمل dry-run الأول، وبيوقف لو الملف فيه DROP أو TRUNCATE أو DELETE FROM إلا لو فيه سطر `-- allow-destructive`.
- رابط workers.dev القديم اتقفل، ومش محتاج `npx wrangler deploy` تاني.

## مرة واحدة: المفاتيح في GitHub
من GitHub: الريبو > Settings > Secrets and variables > Actions > New repository secret:

| الاسم | منين |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare > My Profile > API Tokens > Create Token > Custom token: الصلاحية Account > Cloudflare Pages > Edit، والحساب Protective Loaf بس |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID بتاع حساب Protective Loaf (في Cloudflare > Account home > على اليمين) |
| `SUPABASE_ACCESS_TOKEN` | supabase.com > Account > Access Tokens > Generate new token |

من غير المفاتيح دي الـ workflows بتبني وتفحص بس، ومش بتنشر.

## مرة واحدة: Supabase CLI على جهازك (VS Code)
افتح ترمينال VS Code (Ctrl + `) جوه فولدر الريبو، وبعدين:

```
cd platform
npx supabase login
npx supabase link --project-ref ijtxpyvxzcyxpslflrie
npx supabase migration repair --status applied 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0011 0012 0013 0014 0015 0016 0017 0018 0019 0020 0021 0022 0023 0024 --remote
npx supabase migration list --remote
```
- `link` هيطلب كلمة سر قاعدة البيانات: اكتبها إنت في الترمينال.
- `repair` بيعرّف الـ CLI إن الـ 24 migration اتطبقوا قبل كده من المحرر، عشان ما يحاولش يطبقهم تاني.
- النسخ الجديدة من الـ CLI بتشتغل على قاعدة محلية افتراضيًا، فلازم `--remote` علشان تشتغل على المشروع الحقيقي.
- `migration list` لازم يطلّع كل الأرقام في العمودين Local و Remote.

## كل مرة فيها migration جديدة
1. الملف يتحط في `platform/supabase/migrations/` برقم بعد آخر رقم (مثلًا `0027_xxx.sql`).
2. بعد دمج الـ PR، الـ workflow `mo3ed-migrations` بيطبّقه لوحده. تقدر تتابعه من تبويب Actions على GitHub.
3. لو احتجت تطبّق يدوي (مثلًا الـ token خلص)، من ترمينال VS Code جوه `platform`:
   `npx supabase db push --dry-run --remote` وبعده `npx supabase db push --remote`.

## مزوّد AI احتياطي
الكود بيجرب Groq الأول. لو كل موديلات Groq وقعت، بيبعت نفس الطلب للاحتياطي اللي له مفتاح:
بالترتيب:
- **Cloudflare Workers AI:** `CF_ACCOUNT_ID` و`CF_AI_TOKEN` (توكن فيه صلاحية Workers AI). الموديلات: `CF_AI_MODEL`، وللصور `CF_VISION_MODEL`.
- **Gemini:** `GEMINI_API_KEY` من aistudio.google.com. الموديلات: `GEMINI_MODEL`.
- **Requesty:** `REQUESTY_API_KEY` من app.requesty.ai. الموديلات: `REQUESTY_MODELS` (المجاني بس، غيره بيتحاسب).
- **OpenRouter:** `OPENROUTER_API_KEY` من openrouter.ai/keys. الموديلات: `OPENROUTER_MODELS`.
- **NVIDIA (للـ evals بس):** `NVIDIA_API_KEY` من build.nvidia.com. بيشتغل حَكَم في الاختبارات. شروطه للتجربة والتقييم مش للإنتاج، فمش بيرد على الطلبة. الموديل: `NVIDIA_MODELS`.
- **Mistral:** `MISTRAL_API_KEY` من console.mistral.ai. الموديلات: `MISTRAL_MODELS`.

المفاتيح بتتحط من Supabase: Edge Functions ثم Secrets. أي قايمة موديلات بتتكتب مفصولة بفاصلة.
الباقات المجانية بتاعة Google وRequesty وOpenRouter وMistral ممكن تستخدم الطلبات في التدريب، وده مكتوب في صفحة الخصوصية.

لو مفيش مفتاح احتياطي، كل حاجة بتشتغل زي ما هي على Groq بس. كل مرة الاحتياطي يشتغل بيتكتب في اللوج `llm_fallback`.

## صوت مُعيد
ملفات الصوت (`public/voice/*.mp3`) مش في الريبو العام عن قصد. الـ workflow بيجيبها من الموقع اللايف قبل كل نشر
(`scripts/fetch-voice.mjs` وقايمة الأسماء في `scripts/voice-files.txt`)، ولو ملف ناقص النشر بيقف.
لو سجّلت جملة جديدة: ضيف اسمها في `voice-files.txt`، وانشر الواجهة مرة يدوي من جهازك وفيها الملف الجديد.

## Automatic student emails (Resend)
1. Verify the domain `abp-ai.org` at https://resend.com/domains and make an API key with "Sending access" only.
2. Supabase > Edge Functions > Secrets: `RESEND_API_KEY` (optional: `EMAIL_FROM`, `EMAIL_REPLY_TO`).
3. Dashboard > الطلبة والرسايل: send yourself a sample, then turn emails on. They are off by default.
The database job `mo3ed-student-emails` runs daily at 15:00 UTC. To stop everything: turn them off in the same card.
