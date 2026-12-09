# مُعيد: أول نسخة (v0)

## التشغيل على جهازك (وضع تجريبي من غير أي حسابات)

```
cd web
npm install
npm run dev
```

وافتح اللينك اللي هيظهر (غالبًا http://localhost:5173). الوضع التجريبي بيقرا الـ PDF بجد، بس الشرح فيه مش بالذكاء الاصطناعي، ومفيش حاجة بتتحفظ.

## تشغيل النسخة الحقيقية (مجاني)

1. **Supabase:** اعمل حساب على supabase.com، واعمل مشروع جديد، واختار أقرب منطقة (Frankfurt مثلًا).
2. **قاعدة البيانات:** من SQL Editor، الصق محتوى `supabase/migrations/0001_init.sql` ودوس Run، وبعده `0002_payments.sql` و`0003_trial_week.sql`.
3. **Groq:** اعمل حساب على console.groq.com، وطلّع API Key.
4. **الـ Edge Functions:** من جهازك:
   ```
   npx supabase login
   npx supabase link --project-ref <ID المشروع>
   npx supabase secrets set GROQ_API_KEY=<المفتاح> ALLOWED_ORIGINS=http://localhost:5173
   npx supabase secrets set PAY_VODAFONE_CASH=01093190687 PAY_INSTAPAY=01093190687
   npx supabase secrets set PAY_INSTAPAY_LINK=<لينك الدفع من تطبيق إنستا باي>
   npx supabase functions deploy lesson
   npx supabase functions deploy ask
   npx supabase functions deploy pay
   ```
   - **تأكيد الدفع من تليجرام بدوسة واحدة:** شوف قسم "بوت تليجرام" تحت.
   - بعد ما تعمل حسابك على المنصة، خلّي نفسك أدمن من SQL Editor:
     `insert into admins(user_id) select id from auth.users where email = '<إيميلك>';`
5. **الواجهة:** انسخ `web/.env.example` لـ `web/.env`، وحط فيه الـ URL والـ anon key من Supabase > Project Settings > API.
6. شغّل `npm run dev` تاني، وهتلاقي الوضع التجريبي اختفى.

## النشر

النشر بقى أوتوماتيك من GitHub: شوف [DEPLOY.md](DEPLOY.md).

## النشر على Cloudflare Pages (الطريقة القديمة)

- Build command: `npm run build`، والـ Output: `dist`، والـ Root: `web`.
- حط نفس متغيرات `.env` في إعدادات Pages.
- زوّد دومين Pages في `ALLOWED_ORIGINS`، وفي Supabase > Authentication > URL Configuration.

## الأمان

- مفتاح Groq ومفتاح service role موجودين في Supabase secrets بس، ومش بيوصلوا للمتصفح.
- كل طالب يشوف ملفاته بس (Row Level Security). اتجرب على Postgres محلي: طالب تاني ما شافش ولا ملف، وما قدرش يضيف أجزاء لملف مش بتاعه.
- ملف الـ PDF نفسه مش بيترفع، بيتقري على جهاز الطالب، وبيتحفظ الكلام اللي فيه بس.
- كلام الملف بيتبعت للموديل كبيانات جوه `<material>`، والموديل متقاله يتجاهل أي أوامر جواه.
- حدود يومية: 15 ملف، و25 جزء شرح، و60 سؤال لكل طالب (بتتغير من `DAILY_LESSON_LIMIT` و`DAILY_QUESTION_LIMIT`).
- ملف `web/public/_headers` فيه CSP وheaders أمان لـ Cloudflare Pages.

## الدفع (فودافون كاش / إنستا باي)

- أول 7 أيام من تسجيل الطالب مجانية بالكامل (`0003_trial_week.sql`)، مع نفس الحدود اليومية.
- لما يدوس "افتح المادة"، السيرفر بيطلّع طلب برقم مرجعي والسعر (500 جنيه من `SUBJECT_PRICE_EGP`).
- الطالب يحوّل، ويكتب رقمه ورقم العملية، ويرفع صورة الإيصال لو حب.
- انت تفتح "مراجعة الدفع"، وتطابق مع رسايلك، وتدوس تأكيد. المادة بتتفتح 180 يوم (`SUBJECT_ACCESS_DAYS`).
- لو فيه لينك دفع (`PAY_INSTAPAY_LINK` أو `PAY_VODAFONE_CASH_LINK`)، الصفحة بتعرض QR على الكمبيوتر وزرار "ادفع" على الموبايل، والرقم بيفضل موجود كبديل.
- الأمان: السعر والتفعيل على السيرفر بس، ورقم العملية ما يتكررش، والطلب بينتهي بعد 48 ساعة، والإيصالات في bucket خاص، والأدمن بس اللي يشوفها بلينك مؤقت.

## بوت تليجرام لتأكيد الدفع

أول ما الطالب يبعت بيانات الدفع، يجيلك على تليجرام الاسم والمبلغ ورقم العملية وصورة الإيصال، وتحتهم زراير "تأكيد" و"رفض". لما تدوس، المادة بتتفتح للطالب على طول، والزراير بتختفي عشان الطلب ما يتأكدش مرتين.

1. في تليجرام، كلّم @BotFather وابعتله `/newbot`، واختار اسم (مثلًا Mo3ed Payments). هيديك **token**.
2. اعمل كلمة سر عشوائية للـ webhook: `openssl rand -hex 24` (أو أي 40 حرف عشوائي).
3. حطهم في Supabase وانشر الفانكشن:
   ```
   npx supabase secrets set TELEGRAM_BOT_TOKEN=<التوكن> TELEGRAM_WEBHOOK_SECRET=<كلمة السر>
   npx supabase functions deploy telegram --no-verify-jwt
   ```
4. اربط البوت بالفانكشن:
   ```
   curl "https://api.telegram.org/bot<التوكن>/setWebhook" -d "url=https://<ID المشروع>.supabase.co/functions/v1/telegram" -d "secret_token=<كلمة السر>" -d 'allowed_updates=["message","callback_query"]'
   ```
5. افتح البوت وابعتله `/start`، هيرد عليك برقم الشات بتاعك. حطه:
   `npx supabase secrets set TELEGRAM_CHAT_ID=<الرقم>` وابعت `/start` تاني، المفروض يرد "البوت شغال".

الأمان: البوت بيرفض أي طلب مش جاي من تليجرام بكلمة السر، وأي دوسة مش من حسابك انت. ومفيش أي حد غيرك يقدر يأكد دفع.

## الصوت

ملفات `web/public/voice/*.mp3` هي الجمل الثابتة بصوت هشام المتولد. ماتحطهاش في repo عام.
