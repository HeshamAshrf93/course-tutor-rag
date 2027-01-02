// Telegram webhook: lets the admin approve/reject payments with one tap.
// Security: (1) Telegram must send our secret header, (2) the tap must come from the admin's own Telegram account.
import { serviceClient } from "../_shared/common.ts";
import { ADMIN_CHAT, REJECT_REASONS, reviewPayment, tg } from "../_shared/payments.ts";

const SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const UUID = /^[0-9a-f-]{36}$/;
const ok = () => new Response("ok");

function safeEqual(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  if (!SECRET || !safeEqual(req.headers.get("x-telegram-bot-api-secret-token") ?? "", SECRET)) {
    return new Response("forbidden", { status: 403 });
  }
  let update: any;
  try { update = await req.json(); } catch { return ok(); }

  // "/start" from anyone: reply with their chat id, so the admin can copy it into TELEGRAM_CHAT_ID once.
  const msg = update?.message;
  if (msg?.text?.startsWith("/start")) {
    const isAdmin = String(msg.chat?.id) === ADMIN_CHAT();
    await tg("sendMessage", {
      chat_id: msg.chat.id,
      text: isAdmin ? "أهلًا يا هشام، البوت شغال وهيبعتلك طلبات الدفع هنا." : `رقم الشات بتاعك: ${msg.chat.id}`,
    });
    return ok();
  }

  const cb = update?.callback_query;
  if (!cb) return ok();
  const fromAdmin = String(cb.from?.id) === ADMIN_CHAT() && String(cb.message?.chat?.id) === ADMIN_CHAT();
  if (!fromAdmin) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "مش مسموحلك." });
    return ok();
  }

  const [action, id] = String(cb.data ?? "").split(":");
  if (!UUID.test(id ?? "") || !["ap", "r1", "r2"].includes(action)) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    return ok();
  }

  const approve = action === "ap";
  const r = await reviewPayment(serviceClient(), id, approve, approve ? "" : REJECT_REASONS[action], null);
  const verdict = !r ? "⚠️ الطلب ده اتراجع قبل كده أو انتهى." : approve ? "✅ اتأكد، والاشتراك اتفتح للطالب." : `❌ اترفض: ${REJECT_REASONS[action]}`;

  await tg("answerCallbackQuery", { callback_query_id: cb.id, text: verdict.slice(0, 190) });
  // Replace the buttons with the result so the message can't be tapped again.
  const original = cb.message?.caption ?? cb.message?.text ?? "";
  const edited = `${original}\n\n${verdict}`.slice(0, 1000);
  await tg(cb.message?.photo ? "editMessageCaption" : "editMessageText", {
    chat_id: cb.message.chat.id,
    message_id: cb.message.message_id,
    ...(cb.message?.photo ? { caption: edited } : { text: edited }),
    reply_markup: { inline_keyboard: [] },
  });
  return ok();
});
