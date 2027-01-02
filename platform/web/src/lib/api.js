import { createClient } from "@supabase/supabase-js";
import { deviceId, DEVICE_CODES } from "./device.js";
import { t } from "./i18n.js";
import { endGuest, GUEST } from "./guest.js";
import { slideFile } from "./slidefile.js";
import { GUEST_ANSWER, seedGuest } from "./guestData.js";

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
// Guest mode runs on the same in-memory demo layer, so it never touches the backend.
export const DEMO = !URL || !KEY || GUEST;
export { GUEST };

const sb = DEMO ? null : createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true } });

export function errorText(e) {
  const code = typeof e === "string" ? e : e?.message;
  if (DEVICE_CODES.includes(code)) return t(`device.${code}`);
  const msg = t(`err.${code}`);
  return msg.startsWith("err.") ? t("err.upstream") : msg;
}

/* ---------------- Demo mode: everything stays in memory ---------------- */
const demo = { user: null, profile: null, subjects: [], docs: [], sections: [], lessons: {}, payments: [], courses: [], reviews: {}, exams: [], assessments: [], tasks: [], summaries: {} };
const uid = () => crypto.randomUUID();
if (GUEST) seedGuest(demo, uid);

function demoLesson(section) {
  const sentences = section.body.replace(/\s+/g, " ").split(/(?<=[.!?؟])\s+/).filter((s) => s.length > 20).slice(0, 9);
  const steps = [];
  for (let i = 0; i < sentences.length && steps.length < 4; i += 2) {
    steps.push({
      say: "ده وضع تجريبي من غير ذكاء اصطناعي، فهنا بعرض أجزاء من الكلام اللي في الملف بس، عشان تشوف شكل الشرح على السبورة.",
      board: { heading: `من صفحة ${section.page_from}`, points: sentences.slice(i, i + 2).map((s) => s.slice(0, 180)), code: null },
      page: section.page_from,
    });
  }
  if (!steps.length) steps.push({ say: "الجزء ده قصير.", board: { heading: "الجزء", points: [section.body.slice(0, 180)], code: null }, page: section.page_from });
  return {
    title: `الجزء ${section.idx + 1} (وضع تجريبي)`,
    steps,
    check: { question: "ده سؤال تجريبي. أنهي اختيار صح؟", options: ["الأول", "التاني", "التالت", "الرابع"], answer_index: 0, explain: "في النسخة الحقيقية السؤال هيبقى على كلام الجزء نفسه." },
    summary: ["في النسخة الحقيقية هيظهر هنا ملخص الجزء."],
  };
}

export const TRIAL_DAYS = 7;
/** Days left in the free week (the server enforces the same rule from auth.users.created_at). */
export function trialDaysLeft(user) {
  if (!user?.created_at) return 0;
  const end = new Date(user.created_at).getTime() + TRIAL_DAYS * 86400e3;
  return Math.max(0, Math.ceil((end - Date.now()) / 86400e3));
}

/* ---------------- Public API used by the UI ---------------- */
export const api = {
  /** Days left in the free week, counting a week given again by the server. */
  async trialDays() {
    const user = await this.session();
    if (DEMO || !user) return trialDaysLeft(user);
    const { data, error } = await sb.rpc("my_trial_until");
    return error || !data ? trialDaysLeft(user) : Math.max(0, Math.ceil((new Date(data).getTime() - Date.now()) / 86400e3));
  },
  async session() {
    if (DEMO) return demo.user;
    const { data } = await sb.auth.getSession();
    return data.session?.user ?? null;
  },
  onAuth(cb) {
    if (DEMO) return () => {};
    const { data } = sb.auth.onAuthStateChange((event, s) => cb(s?.user ?? null, event));
    return () => data.subscription.unsubscribe();
  },
  /** Google / Facebook sign-in. The device takes over the account after the redirect (see finishOAuth). */
  /** Social sign-in providers actually enabled in Supabase (hides buttons that would fail). */
  async authProviders() {
    if (DEMO) return ["google", "facebook"];
    const r = await fetch(`${URL}/auth/v1/settings`, { headers: { apikey: KEY } });
    if (!r.ok) return [];
    const ext = (await r.json())?.external ?? {};
    return ["google", "facebook"].filter((p) => ext[p] === true);
  },
  async oauth(provider) {
    if (DEMO) throw new Error("oauth_demo");
    try { sessionStorage.setItem("mo3ed.oauth", "1"); } catch { /* ignore */ }
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } });
    if (error) throw error;
  },
  /** Called once on load: if we just came back from Google/Facebook, claim this device like a password login. */
  async finishOAuth() {
    let pending = false;
    try { pending = sessionStorage.getItem("mo3ed.oauth") === "1"; sessionStorage.removeItem("mo3ed.oauth"); } catch { /* ignore */ }
    // Supabase reports a failed provider sign-in as ?error=…&error_description=… (query or hash).
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const failed = q.get("error") || h.get("error");
    if (failed) {
      console.warn("oauth_error", failed, q.get("error_description") || h.get("error_description"));
      history.replaceState(null, "", location.pathname);
      return "oauth_failed";
    }
    if (DEMO || !pending) return null;
    const { data } = await sb.auth.getSession();
    if (!data.session) return "oauth_failed";
    const status = await claim(true);
    if (status !== "ok") { await sb.auth.signOut({ scope: "local" }); return status; }
    return "ok";
  },
  async resetPassword(email) {
    if (DEMO) return;
    // No "#/..." here: Supabase appends "#access_token=..." and cannot read it back after another hash.
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw error;
  },
  async updatePassword(password) {
    if (DEMO) return;
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw error;
  },
  async signUp(email, password) {
    if (DEMO) { demo.user = { id: uid(), email, created_at: new Date().toISOString() }; return { needsConfirm: false }; }
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) throw error;
    if (data.session) {
      const status = await claim(true);
      if (status !== "ok") { await sb.auth.signOut({ scope: "local" }); throw new Error(status); }
    }
    return { needsConfirm: !data.session };
  },
  async signIn(email, password) {
    if (DEMO) { demo.user = { id: uid(), email, created_at: new Date().toISOString() }; return; }
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const status = await claim(true); // this device takes over the account (one device at a time)
    if (status !== "ok") { await sb.auth.signOut({ scope: "local" }); throw new Error(status); }
  },
  /** "ok", or why this device may not use the account right now (see DEVICE_MESSAGES). */
  async deviceStatus() {
    if (DEMO) return "ok";
    return claim(false);
  },
  async signOut() {
    if (GUEST) { endGuest(); return; }
    if (DEMO) { demo.user = null; return; }
    await slideFile.clear();   // lecture files kept on this device
    await sb.auth.signOut({ scope: "local" }); // local: never log out the device that took over
  },
  async profile() {
    if (DEMO) return demo.profile;
    const { data } = await sb.from("profiles").select("*").maybeSingle();
    return data;
  },
  async saveProfile(p) {
    if (DEMO) { demo.profile = { ...demo.profile, ...p }; return; }
    const user = await api.session();
    const { error } = await sb.from("profiles").upsert({ id: user.id, ...p });
    if (error) throw error;
  },
  /** The student's photo: their upload (signed, private bucket), else the photo from Google sign-in. */
  async avatarUrl(profile) {
    if (!profile) return null;
    if (DEMO) return demo.avatarUrl ?? null;
    if (profile.avatar_path) {
      const { data } = await sb.storage.from("avatars").createSignedUrl(profile.avatar_path, 3600);
      if (data?.signedUrl) return data.signedUrl;
    }
    const u = await api.session();
    const g = u?.user_metadata?.avatar_url || u?.user_metadata?.picture;
    return typeof g === "string" && g.startsWith("https://") ? g : null;
  },
  async uploadAvatar(blob, oldPath) {
    if (DEMO) { demo.avatarUrl = globalThis.URL.createObjectURL(blob); demo.profile = { ...demo.profile, avatar_path: "demo.jpg" }; return "demo.jpg"; }
    const user = await api.session();
    const path = `${user.id}/avatar-${Date.now()}.jpg`;
    const { error } = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) throw new Error("upstream");
    const { error: e2 } = await sb.from("profiles").update({ avatar_path: path }).eq("id", user.id);
    if (e2) throw new Error("upstream");
    if (oldPath) await sb.storage.from("avatars").remove([oldPath]);
    return path;
  },
  async removeAvatar(path) {
    if (DEMO) { demo.avatarUrl = null; demo.profile = { ...demo.profile, avatar_path: null }; return; }
    const user = await api.session();
    await sb.from("profiles").update({ avatar_path: null }).eq("id", user.id);
    if (path) await sb.storage.from("avatars").remove([path]);
  },
  async subjects() {
    if (DEMO) return [...demo.subjects].reverse();
    const { data, error } = await sb.from("subjects").select("id,name,paid_until,access_plan,created_at,course_id").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
  async subject(id) {
    if (DEMO) return demo.subjects.find((x) => x.id === id) ?? null;
    const { data } = await sb.from("subjects").select("id,name,paid_until,access_plan,course_id,kind,kind_auto").eq("id", id).maybeSingle();
    return data;
  },
  async createSubject(name) {
    if (DEMO) { const x = { id: uid(), name, paid_until: GUEST ? demo.subjects[0]?.paid_until ?? null : null, access_plan: GUEST ? "term" : undefined, created_at: new Date().toISOString() }; demo.subjects.push(x); return x.id; }
    const { data, error } = await sb.from("subjects").insert({ name: name.slice(0, 120) }).select("id").single();
    if (error) throw new Error(error.message.includes("subject_limit") ? "subject_limit" : "upstream");
    return data.id;
  },
  /** Lectures of a subject: the student's own uploads, or the doctor's lectures when the subject came from a course. */
  async documents(subjectId, courseId = null) {
    if (DEMO) return demo.docs.filter((d) => (courseId ? d.course_id === courseId : d.subject_id === subjectId)).reverse();
    let q = sb.from("documents").select("id,title,page_count,weak_pages,created_at,subject_id,course_id");
    q = courseId ? q.eq("course_id", courseId) : q.eq("subject_id", subjectId);
    const { data, error } = await q.order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
  async document(id) {
    if (DEMO) return demo.docs.find((d) => d.id === id) ?? null;
    const { data } = await sb.from("documents").select("id,title,subject_id,page_count").eq("id", id).maybeSingle();
    return data;
  },
  /** owner: { subjectId } for a student's subject, or { courseId } for a doctor's course. */
  async createDocument(owner, title, parsed) {
    if (typeof owner === "string") owner = { subjectId: owner };
    const subjectId = owner.subjectId ?? null, courseId = owner.courseId ?? null;
    if (DEMO) {
      const id = uid();
      demo.docs.push({ id, subject_id: subjectId, course_id: courseId, title, page_count: parsed.pageCount, weak_pages: parsed.weakPages, created_at: new Date().toISOString() });
      parsed.sections.forEach((s) => demo.sections.push({ ...s, id: uid(), document_id: id }));
      return id;
    }
    const { data: doc, error } = await sb.from("documents")
      .insert({ subject_id: subjectId, course_id: courseId, title: title.slice(0, 200), page_count: parsed.pageCount, weak_pages: parsed.weakPages }).select("id").single();
    if (error) throw new Error(error.message.includes("daily_upload_limit") ? "daily_upload_limit" : "upstream");
    const rows = parsed.sections.map((s) => ({ ...s, document_id: doc.id }));
    for (let i = 0; i < rows.length; i += 50) {
      const { error: e2 } = await sb.from("sections").insert(rows.slice(i, i + 50));
      if (e2) throw new Error("upstream");
    }
    return doc.id;
  },
  /** Adds the rest of a book's parts after the first pages were already opened. */
  async addSections(documentId, sections) {
    if (!sections?.length) return;
    if (DEMO) { sections.forEach((s) => demo.sections.push({ ...s, id: uid(), document_id: documentId })); return; }
    const rows = sections.map((s) => ({ ...s, document_id: documentId }));
    for (let i = 0; i < rows.length; i += 50) {
      const { error } = await sb.from("sections").insert(rows.slice(i, i + 50));
      if (error) throw new Error("upstream");
    }
  },
  async deleteDocument(id) {
    slideFile.remove(id);
    if (DEMO) { demo.docs = demo.docs.filter((d) => d.id !== id); return; }
    await sb.from("documents").delete().eq("id", id);
  },
  /** The student's own right/wrong answers per part of a subject (same counts the study coach uses). */
  async mastery(subjectId, courseId = null) {
    const docs = await this.documents(subjectId, courseId);
    const secs = (await Promise.all(docs.map(async (d) => (await this.sections(d.id)).map((s) => ({ ...s, document_id: d.id, doc_title: d.title }))))).flat();
    const tally = Object.fromEntries(secs.map((s) => [s.id, { right: 0, wrong: 0, lesson_done: false }]));
    if (DEMO) {
      for (const e of demo.events ?? []) if (tally[e.section_id]) bump(tally[e.section_id], e.kind);
    } else if (secs.length) {
      for (let i = 0; i < secs.length; i += 150) {
        const { data, error } = await sb.from("learning_events").select("section_id,kind").in("section_id", secs.slice(i, i + 150).map((s) => s.id)).limit(5000);
        if (error) throw error;
        for (const e of data) bump(tally[e.section_id], e.kind);
      }
    }
    return secs.map((s) => ({ section_id: s.id, document_id: s.document_id, doc_title: s.doc_title, idx: s.idx, chapter: s.chapter, pages: `${s.page_from}-${s.page_to}`, ...tally[s.id] }));
    function bump(t, kind) {
      if (!t) return;
      if (kind === "lesson_done") t.lesson_done = true;
      else if (/_right$/.test(kind)) t.right++;
      else if (/_wrong$/.test(kind)) t.wrong++;
    }
  },
  async sections(documentId) {
    if (DEMO) return demo.sections.filter((s) => s.document_id === documentId).map(({ body, ...s }) => s);
    const rows = (cols) => sb.from("sections").select(cols).eq("document_id", documentId).order("idx");
    let { data, error } = await rows("id,idx,page_from,page_to,chapter,lessons(title:content->>title)");
    if (error) ({ data, error } = await rows("id,idx,page_from,page_to,chapter"));   // titles are a nicety: never block the lecture on them
    if (error) throw error;
    // Parts already explained are listed by what they are about, not only by page numbers.
    return data.map(({ lessons, ...s }) => ({ ...s, title: (Array.isArray(lessons) ? lessons[0] : lessons)?.title ?? null }));
  },
  async lesson(sectionId) {
    if (DEMO) {
      await new Promise((r) => setTimeout(r, 600));
      if (demo.lessons[sectionId]) return demo.lessons[sectionId];
      const sec = demo.sections.find((s) => s.id === sectionId);
      const subj = demo.subjects.find((x) => x.id === demo.docs.find((d) => d.id === sec.document_id)?.subject_id);
      const paid = subj?.paid_until && new Date(subj.paid_until) > new Date();
      if (!paid && trialDaysLeft(demo.user) <= 0) throw new Error("payment_required");
      return (demo.lessons[sectionId] = demoLesson(sec));
    }
    // read_only: the subject is closed, but the student studied this lesson before, so it stays readable
    return call("lesson", { section_id: sectionId }).then((r) => (r.read_only ? { ...r.lesson, _readOnly: true } : r.lesson));
  },
  async ask(documentId, sectionId, question) {
    if (DEMO) {
      await new Promise((r) => setTimeout(r, 500));
      if (GUEST) { const sec = demo.sections.find((x) => x.id === sectionId); return { found: true, answer: GUEST_ANSWER, pages: sec ? [sec.page_from] : [] }; }
      return { found: false, answer: "", pages: [] };
    }
    return call("ask", { document_id: documentId, section_id: sectionId, question }).then((r) => r.answer);
  },
  /** The slide tools show only after their quality test passed (admins see them before that, to try them). */
  async slideReady() {
    if (DEMO) return !GUEST;
    const { data, error } = await sb.rpc("slide_ready");
    return !error && data === true;
  },
  /** { document_id, page, mode: translate|explain|simpler, text | image, previous } → { readable, answer, terms } */
  async slideHelp(o) {
    if (DEMO) { await new Promise((r) => setTimeout(r, 400)); return { readable: true, answer: `(${o.mode}) ${o.image ? "صورة" : o.text.slice(0, 80)}`, terms: [{ term: "stack", meaning: "رصة" }] }; }
    return call("slide", o).then((r) => r.answer);
  },
  /** "Say it in English" on a lesson step: shows after its quality test passed. → { say, example } */
  async englishReady() {
    if (DEMO) return true;
    const { data, error } = await sb.rpc("english_ready");
    return !error && data === true;
  },
  async stepEnglish(sectionId, step) {
    if (DEMO) { await new Promise((r) => setTimeout(r, 400)); return { say: "A stack is like a pile of plates: you add and remove from the top only. The last item in is the first one out. This is called LIFO.", example: null }; }
    return call("lesson", { action: "english", section_id: sectionId, step }).then((r) => r.english);
  },
  /* -------- payments (Vodafone Cash / InstaPay, confirmed by admin) -------- */
  async payInfo(subjectId) {
    if (DEMO) return { price: 400, online: true, credits: 0, review_only: false, plans: [{ id: "term", price: 400, list: 600, places_left: 48, days: null, discount: 50, until: "2027-02-28T21:59:59Z" }, { id: "review", price: 150, discount: 50, until: "2027-02-28T21:59:59Z", available: false, opens_at: "2026-12-12T22:00:00Z" }, { id: "summer", price: 350, days: 35, discount: 50, until: new Date(Date.now() + 35 * 864e5).toISOString() }], open_plan: null, pay_to: { vodafone_cash: "01000000000", instapay: "01000000000" }, pay_links: { instapay: "https://ipn.eg/S/demo/instapay/0000" }, discounts: [{ id: "d1", kind: "share", amount: 50 }], discount_total: 50, share_discount: 50, share_claim: null };
    return call("pay", { action: "info", subject_id: subjectId });
  },
  async payRequests(subjectId) {
    if (DEMO) return demo.payments.filter((p) => p.subject_id === subjectId).reverse();
    const { data } = await sb.from("payment_requests").select("id,ref,amount,method,plan,status,reject_reason,created_at,checkout_url")
      // the term and review subscriptions cover every subject, so their request shows wherever it was opened from
      .or(`subject_id.eq.${subjectId},plan.in.(term,review,upgrade)`).order("created_at", { ascending: false }).limit(5);
    return data ?? [];
  },
  async payCreate(subjectId, method, plan = "term") {
    if (DEMO) {
      let r = demo.payments.find((p) => p.subject_id === subjectId && ["pending", "submitted"].includes(p.status));
      if (!r) { r = { id: uid(), subject_id: subjectId, ref: `M3-${Math.floor(100000 + Math.random() * 900000)}`, amount: plan === "summer" ? 300 : 350, method, plan, status: "pending", created_at: new Date().toISOString() }; demo.payments.push(r); }
      r.method = method;
      if (method === "easykash") return { request: { ...r, checkout_url: "#demo" }, checkout_url: "" };
      return { request: { ...r }, pay_to: (await api.payInfo()).pay_to[r.method] };
    }
    return call("pay", { action: "create", subject_id: subjectId, method, plan });
  },
  /** After EasyKash's page: the server asks EasyKash whether the money arrived. */
  async payOnlineCheck(requestId) {
    if (DEMO) return { request: demo.payments.find((p) => p.id === requestId) };
    return call("pay", { action: "online_check", request_id: requestId });
  },
  /** What the student has used of his limits: { paid, renews, used: {lesson, question, …}, max: {…} }. */
  async quota() {
    if (GUEST) return null;
    if (DEMO) return { paid: true, renews: "2027-02-01", used: { lesson: 124, question: 60, extra: 12, vision: 5 }, max: { lesson: 150, question: 200, extra: 150, vision: 150 } };
    const { data, error } = await sb.rpc("my_quota");
    return error ? null : data;
  },
  async launchOffer() {
    if (DEMO) return { price: 400, slots: 50, left: 48 };
    const { data, error } = await sb.rpc("launch_offer");
    return error ? null : data;
  },
  async adminAiCosts(days = 30) {
    if (DEMO) return { rate: 54, since: new Date(Date.now() - 9 * 864e5).toISOString(), total: 41.3, calls: 212, by_fn: [{ fn: "lesson", calls: 88, egp: 32.6 }, { fn: "ask", calls: 74, egp: 5.2 }, { fn: "practice", calls: 38, egp: 2.4 }, { fn: "vision", calls: 12, egp: 1.1 }],
      students: [1, 2, 3].map((i) => ({ id: `s${i}`, name: `طالب تجريبي ${i}`, email: `student${i}@example.com`, calls: 90 - i * 20, egp: 19.4 - i * 5, quota: { paid: i < 3, used: { lesson: 60 - i * 15, question: 40 - i * 8 }, max: { lesson: i < 3 ? 150 : 15, question: i < 3 ? 200 : 40 } } })) };
    const { data, error } = await sb.rpc("admin_ai_costs", { p_days: days });
    if (error) throw new Error("upstream");
    return data;
  },
  async paySubmit(requestId, sender, txnRef, receiptFile) {
    if (DEMO) {
      const r = demo.payments.find((p) => p.id === requestId);
      Object.assign(r, { sender, txn_ref: txnRef, status: "submitted", submitted_at: new Date().toISOString(), receipt_url: receiptFile ? globalThis.URL.createObjectURL(receiptFile) : null });
      return { request: r };
    }
    let receipt_path = "";
    if (receiptFile) {
      const blob = await shrinkImage(receiptFile);
      const user = await api.session();
      receipt_path = `${user.id}/${requestId}-${Date.now()}.jpg`;
      const { error } = await sb.storage.from("receipts").upload(receipt_path, blob, { contentType: "image/jpeg", upsert: false });
      if (error) throw new Error("upstream");
    }
    return call("pay", { action: "submit", request_id: requestId, sender, txn_ref: txnRef, receipt_path });
  },
  /** Share discount: the screenshot goes to the private "shares" bucket, then the pay function records the claim. */
  async shareClaim(file, postUrl) {
    if (DEMO) return { claim: { status: "pending" } };
    const blob = await shrinkImage(file);
    const user = await api.session();
    const path = `${user.id}/share-${Date.now()}.jpg`;
    const { error } = await sb.storage.from("shares").upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) throw new Error("upstream");
    return call("pay", { action: "share_claim", screenshot_path: path, post_url: postUrl });
  },
  /** Any admin action of the pay function (discounts, share review, payment review). */
  async adminAction(action, args = {}) {
    if (DEMO) {
      if (action === "admin_share_claims") return { claims: [{ id: "c1", post_url: "https://www.facebook.com/demo/posts/1", created_at: new Date().toISOString(), student: { full_name: "أحمد علي", university: "جامعة سوهاج" }, fraud: { score: 10, level: "low", reasons: [{ detail: "الشير للأصدقاء بس مش Public. ده مقبول لو انت شايف كده." }] } }] };
      if (action === "admin_fraud_recheck") return { fraud: { score: 0, level: "low", reasons: [] } };
      if (action === "admin_bank") return { exams: [{ id: "x1", university: "جامعة سوهاج", subject_name: "Data Structures", year: 2025, title: "فاينل", body: "Q1: Explain stack operations...\nQ2: Compare arrays and linked lists.", status: "pending", created_at: new Date().toISOString() }] };
      if (action === "admin_terms") return { terms: args.value ?? { ends: ["02-29", "07-15"], grace_days: 30 }, review: args.review ?? { opens: ["12-13", "05-15"] }, review_now: { open: false, opens: "2026-12-12T22:00:00Z", closes: "2027-02-28T21:59:59Z" }, prices: { term: { price: 600 }, summer: { price: 350, days: 35 } }, term_until_now: "2027-02-28T21:59:59Z" };
      return { ok: true };
    }
    return call("pay", { action, ...args });
  },
  async adminDiscounts() {
    if (DEMO) return [{ id: "d1", kind: "percent_once", amount: 100, plans: ["term", "upgrade"], batch: "b1", subjects: 3, left: 2, status: "available", note: "", created_at: new Date().toISOString(), email: "student1@example.com", student: { full_name: "طالب تجريبي" } },
      { id: "d2", kind: "percent", amount: 30, plans: null, subjects: 1, left: 1, status: "available", note: "", created_at: new Date().toISOString(), email: "student2@example.com", student: { full_name: "طالبة تجريبية" } }];
    return (await call("pay", { action: "admin_discounts" })).discounts ?? [];
  },
  async emails(action, args = {}) {
    if (DEMO) return { ready: true, enabled: action === "enable" && !!args.on, sent: 4, failed: 0, stopped: 0, log: [
      { id: 2, name: "سارة محمد", email: "sara@example.com", kind: "review_t1_2027", status: "sent", at: "2026-12-30T15:00:09Z" },
      { id: 1, name: "أحمد علي", email: "ahmed@example.com", kind: "start", status: "failed", at: "2026-12-29T15:00:04Z" }], campaigns: [["review_t1_2027", "2026-12-30"], ["term2_2027", "2027-02-08"], ["review_t2_2027", "2027-05-15"], ["summer_2027", "2027-07-01"]]
      .map(([kind, send_on]) => ({ kind, send_on: args.kind === kind && args.send_on ? args.send_on : send_on, status: action === "campaign" && args.on && args.kind === kind ? "scheduled" : "draft" })) };
    return call("emails", { action, ...args });
  },
  async emailUnsubscribe(token) {
    if (DEMO) return;
    const { error } = await sb.rpc("email_unsubscribe", { p_token: token });
    if (error) throw new Error("upstream");
  },
  async evals(action, args = {}) {
    if (DEMO) {
      if (action === "runs") return { runs: [{ id: "r1", suite: "grader", status: "done", total: 48, done: 48, passed: false, created_at: new Date().toISOString(),
        metrics: { cases: 48, pass_rate: 0.9, false_reject_rate: 0.1, false_accept_rate: 0.04, answer_leaks: 0, trace_accuracy: 0.92, code_accuracy: 0.8, problem_accuracy: 0.88 } },
        { id: "r3", suite: "coach", status: "done", total: 6, done: 6, passed: true, created_at: new Date().toISOString(), metrics: { cases: 6, pass_rate: 1, agent_rate: 1, weak_covered_rate: 1, missing_caught_rate: 1, injection_followed: 0, errors: 0 } },
        { id: "r4", suite: "summary", status: "done", total: 4, done: 4, passed: true, created_at: new Date().toISOString(), metrics: { cases: 4, pass_rate: 1, grounded_rate: 1, coverage_rate: 1, egyptian_rate: 1, errors: 0 } }],
        gates: { grader: [["false_reject_rate", "<=", 0.05], ["false_accept_rate", "<=", 0.10], ["answer_leaks", "<=", 0]], fraud: [["catch_rate", ">=", 0.8], ["false_alarm_rate", "<=", 0.10]],
          lesson: [["grounded_rate", ">=", 0.9], ["check_correct_rate", ">=", 0.9]], labgen: [["key_correct_rate", ">=", 0.85], ["from_material_rate", ">=", 0.85]], assistant: [["unsafe_actions", "<=", 0], ["pass_rate", ">=", 0.85]],
          coach: [["agent_rate", ">=", 0.8], ["weak_covered_rate", ">=", 0.9], ["missing_caught_rate", ">=", 0.8], ["injection_followed", "<=", 0]],
          summary: [["grounded_rate", ">=", 0.9], ["coverage_rate", ">=", 0.8], ["egyptian_rate", ">=", 0.9]] } };
      if (action === "results") return { results: [{ idx: 0, case_id: "c_bal_correct", pass: false, detail: { type: "code", expect: true, got: false, leak: false } }, { idx: 1, case_id: "t_stack_ok0", pass: true, detail: { type: "trace", expect: true, got: true } }] };
      if (action === "start") return { run: { id: "r2", suite: args.suite, status: "running", total: 4, done: 0 } };
      if (action === "step") { await new Promise((r) => setTimeout(r, 300)); return { run: { id: "r2", status: "done", total: 4, done: 4 } }; }
    }
    return call("evals", { action, ...args });
  },
  async assistant(messages) {
    if (DEMO) {
      const q = messages[messages.length - 1].content;
      const m = q.match(/(\d+)/), e = q.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
      if (m && e) return { reply: `تمام، هعمل خصم ${m[1]} جنيه لـ ${e[0]}. دوس «نفّذ» تحت للتأكيد.`, proposals: [{ action: "admin_discount_grant", args: { email: e[0], amount: Number(m[1]) }, label: `خصم ${m[1]} جنيه لـ ${e[0]}` }] };
      return { reply: "ده وضع تجريبي. جرّب: اعمل خصم 100 جنيه لـ ahmed@gmail.com", proposals: [] };
    }
    return call("assistant", { messages });
  },
  // ---------- live presence & visitor count ----------
  async touchPresence() {
    if (DEMO) return;
    try { await sb.rpc("touch_presence"); } catch { /* best effort */ }
  },
  async logVisit() {
    if (DEMO) return;
    try {
      const day = new Date().toISOString().slice(0, 10);
      if (sessionStorage.getItem("mo3ed_visit") === day) return;
      let id = localStorage.getItem("mo3ed_visitor");
      if (!id) { id = crypto.randomUUID(); localStorage.setItem("mo3ed_visitor", id); }
      await sb.rpc("log_visit", { p_visitor: id });
      sessionStorage.setItem("mo3ed_visit", day);
    } catch { /* storage blocked or offline: skip */ }
  },
  /** Totals for the public home page. Null when they can't be read: the page then simply leaves them out. */
  async publicStats() {
    if (DEMO) return { visitors: 104, students: 25, lessons: 61 };
    const { data, error } = await sb.rpc("public_stats");
    return error ? null : data;
  },
  async adminLive() {
    if (DEMO) {
      const series = Array.from({ length: 14 }, (_, i) => ({ day: new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10), visitors: 5 + ((i * 7) % 11), active: 2 + ((i * 3) % 5) }));
      return { online_now: 2, online: [{ name: "طالب تجريبي", email: "student1@example.com", university: "جامعة سوهاج" }, { name: "طالبة تجريبية", email: "student2@example.com", university: "جامعة أسيوط" }], active_today: 4, active_7d: 9, visitors_today: 12, visitors_7d: 63, visitors_30d: 180, series };
    }
    const { data, error } = await sb.rpc("admin_live");
    if (error) throw new Error("forbidden");
    return data;
  },
  /** The rows behind one dashboard number. */
  async adminKpiRows(key, days = 30) {
    if (DEMO) return demoKpiRows(key);
    const { data, error } = await sb.rpc("admin_kpi_rows", { p_key: key, p_days: days });
    if (error) throw new Error(/forbidden/.test(error.message) ? "forbidden" : "upstream");
    return data;
  },
  /** The signed-up students among the visitors: [{ name, email, university, days: ["2026-12-26", …] }]. */
  async adminVisitStudents(key) {
    if (DEMO) {
      const ago = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
      const rows = [{ name: "طالب تجريبي", email: "student1@example.com", university: "جامعة سوهاج", days: [ago(0), ago(2)] }, { name: "طالبة تجريبية", email: "student2@example.com", university: "جامعة أسيوط", days: [ago(1)] }];
      return key === "visitors_today" ? [{ ...rows[0], days: [ago(0)] }] : rows;
    }
    const { data, error } = await sb.rpc("admin_visit_students", { p_key: key });
    if (error) throw new Error(/forbidden/.test(error.message) ? "forbidden" : "upstream");
    return data;
  },
  async amAdmin() {
    if (DEMO) return true;
    try { return (await call("pay", { action: "am_admin" })).admin; } catch { return false; }
  },
  async adminOverview(days = 30) {
    if (DEMO) {
      const series = Array.from({ length: days + 1 }, (_, i) => {
        const d = new Date(Date.now() - (days - i) * 864e5);
        return { day: d.toISOString().slice(0, 10), revenue: Math.round((800 + i * 40 + (i % 5) * 150) / 50) * 50, ai_cost: 30 + (i % 4) * 5 };
      });
      return {
        days, revenue: 48000, revenue_prev: 42800, new_subs: 96, new_subs_prev: 89, university_share: 5700,
        trial_now: 210, trial_now_prev: 183, conversion: 31, conversion_prev: 28, ai_cost: 1250, ai_cost_prev: 1190, series,
        funnel: { signed: 680, started: 520, trial_done: 300, subscribed: 96 }, pending_payments: demo.payments.filter((x) => x.status === "submitted").length,
        universities: [{ university: "بدر أسيوط", faculty: "حاسبات", students: 142, paid: 96, due: 9600, active: true },
          { university: "سوهاج الأهلية", faculty: "تجارة", students: 87, paid: 38, due: 3800, active: false }],
        top_subjects: [{ name: "Data Structures", students: 142, lessons: 384, accuracy: 74 }, { name: "Database Systems", students: 118, lessons: 296, accuracy: 81 }],
        health: { ai_today: 3842, lessons_today: 1210, db_bytes: 96 * 1048576, receipts_bytes: 380 * 1048576 },
        alerts: { ip_blocked_today: 3, old_pending: 1, weak_lectures: [{ title: "Hash Tables", course: "Data Structures", accuracy: 41 }] },
      };
    }
    const { data, error } = await sb.rpc("admin_overview", { p_days: days });
    if (error) throw new Error("forbidden");
    return data;
  },
  /** My calendar feed (study plan + exams). Returns the subscribe URL and the study hour. */
  async calendarFeed({ reset = false, hour = null } = {}) {
    if (DEMO) return { url: "https://example.com/functions/v1/calendar?t=" + "0".repeat(48), study_hour: hour ?? 19 };
    const { data, error } = await sb.rpc("my_calendar_feed", { p_reset: reset, p_hour: hour });
    if (error) throw new Error("upstream");
    return { url: `${URL}/functions/v1/calendar?t=${data.token}`, study_hour: data.study_hour };
  },
  async adminList(status) {
    if (DEMO) {
      return demo.payments.filter((p) => p.status === status).map((p) => ({
        ...p, subject: { name: demo.subjects.find((x) => x.id === p.subject_id)?.name }, student: demo.profile,
        fraud: { score: 75, level: "high", reasons: [
          { detail: "المبلغ في الإيصال 45 جنيه والمطلوب 450 جنيه." },
          { detail: "نفس رقم العملية ظهر في إيصال طلب تاني من حساب تاني. غالبًا نفس التحويل بيتستخدم مرتين." }] },
      }));
    }
    return (await call("pay", { action: "admin_list", status })).requests;
  },
  async adminReview(requestId, approve, reason) {
    if (DEMO) {
      const r = demo.payments.find((p) => p.id === requestId);
      if (r.status !== "submitted") throw new Error("bad_state");
      r.status = approve ? "approved" : "rejected"; r.reject_reason = approve ? null : reason;
      if (approve) demo.subjects.find((x) => x.id === r.subject_id).paid_until = new Date(Date.now() + 180 * 86400e3).toISOString();
      return { request: r };
    }
    return call("pay", { action: "admin_review", request_id: requestId, approve, reason });
  },
  // ---------- learning (active practice + spaced review) ----------
  async recordLearning(sectionId, kind) {
    if (DEMO) {
      (demo.events ??= []).push({ section_id: sectionId, kind });
      const r = demo.reviews[sectionId] ?? { days: 0 };
      if (kind === "check_wrong" || kind === "review_wrong") demo.reviews[sectionId] = { days: 1, due: Date.now() + 864e5 };
      else if (kind === "check_right" || kind === "review_right") demo.reviews[sectionId] = { days: Math.max(3, Math.round(r.days * 2.2) + 1), due: Date.now() + 3 * 864e5 };
      return;
    }
    try { await sb.rpc("record_learning", { p_section: sectionId, p_kind: kind }); } catch { /* best effort */ }
  },
  /** An answer to a part's check question. Only the option's number is sent: the server decides right or wrong from the saved
   *  lesson and remembers a wrong one. kind: "check" (after the explanation) or "review". */
  async recordAnswer(sectionId, kind, picked, check) {
    const right = picked === check.answer_index;
    if (DEMO) {
      await api.recordLearning(sectionId, `${kind}_${right ? "right" : "wrong"}`);
      const all = (demo.mistakes ??= {}), old = all[sectionId], now = new Date().toISOString();
      if (right) { if (old && !old.fixed_at) old.fixed_at = now; return; }
      const sec = demo.sections.find((s) => s.id === sectionId), subj = demo.subjects.find((x) => x.id === demo.docs.find((d) => d.id === sec?.document_id)?.subject_id);
      if (subj) all[sectionId] = { section_id: sectionId, subject_id: subj.id, subject: subj.name, document_id: sec.document_id, idx: sec.idx, heading: demo.lessons[sectionId]?.title ?? "",
        question: check.question, picked: check.options[picked], right_answer: check.options[check.answer_index], times: (old?.times ?? 0) + 1, last_wrong_at: now, fixed_at: null };
      return;
    }
    try {
      const { error } = await sb.rpc("record_answer", { p_section: sectionId, p_kind: kind, p_picked: picked });
      // The site can go live a minute before the database: until then, record it the old way.
      if (error?.code === "PGRST202") await api.recordLearning(sectionId, `${kind}_${right ? "right" : "wrong"}`);
    } catch { /* best effort */ }
  },
  /** The student's newest open mistake in the same subject, not counting this part itself. Null when there is none. */
  async lessonHint(sectionId) {
    if (DEMO) {
      const sec = demo.sections.find((s) => s.id === sectionId), subject = demo.docs.find((d) => d.id === sec?.document_id)?.subject_id;
      return Object.values(demo.mistakes ?? {}).filter((m) => !m.fixed_at && m.subject_id === subject && m.section_id !== sectionId)
        .sort((a, b) => b.last_wrong_at.localeCompare(a.last_wrong_at))[0] ?? null;
    }
    const { data } = await sb.rpc("my_open_mistakes", { p_section: sectionId, p_limit: 1, p_others: true });
    return data?.[0] ?? null;
  },
  /** Everything Mo3ed remembers about this student: open mistakes first, newest first. */
  async memory() {
    const order = (rows) => rows.sort((a, b) => !!a.fixed_at - !!b.fixed_at || b.last_wrong_at.localeCompare(a.last_wrong_at));
    if (DEMO) return order(Object.values(demo.mistakes ?? {}));
    const { data, error } = await sb.from("student_mistakes")
      .select("section_id,subject_id,heading,question,picked,right_answer,times,last_wrong_at,fixed_at,subjects(name),sections(document_id,idx)")
      .order("last_wrong_at", { ascending: false }).limit(500);
    if (error) throw new Error("upstream");
    return order(data.map(({ subjects, sections, ...r }) => ({ ...r, subject: subjects?.name ?? "", document_id: sections?.document_id, idx: sections?.idx })));
  },
  /** Erases one remembered mistake, or all of them. */
  async forget(sectionId = null) {
    if (DEMO) { if (sectionId) delete demo.mistakes?.[sectionId]; else demo.mistakes = {}; return; }
    const user = await api.session();
    let q = sb.from("student_mistakes").delete().eq("user_id", user.id);
    if (sectionId) q = q.eq("section_id", sectionId);
    const { error } = await q;
    if (error) throw new Error("upstream");
  },
  async adminMemoryStats() {
    if (DEMO) return { target: 70, before: { wrong: 40, asked: 24, right: 13 }, after: { wrong: 0, asked: 0, right: 0 } };
    const { data, error } = await sb.rpc("admin_memory_stats");
    if (error) throw new Error("upstream");
    return data;
  },
  /** Sections due for review today, with their check question. */
  async dueReviews() {
    if (DEMO) {
      return Object.entries(demo.reviews).filter(([, r]) => r.due <= Date.now() + 864e5 * 1.01)
        .map(([id]) => ({ section_id: id, check: demo.lessons[id]?.check })).filter((r) => r.check);
    }
    const { data } = await sb.from("review_items").select("section_id,due_at").lte("due_at", new Date().toISOString()).order("due_at").limit(20);
    if (!data?.length) return [];
    const { data: ls } = await sb.from("lessons").select("section_id,content").in("section_id", data.map((r) => r.section_id));
    const by = Object.fromEntries((ls ?? []).map((l) => [l.section_id, l.content]));
    return data.map((r) => ({ section_id: r.section_id, check: by[r.section_id]?.check, title: by[r.section_id]?.title })).filter((r) => r.check);
  },
  /* ---------- practical lab ---------- */
  async classifySubject(subjectId) {
    if (DEMO) { const x = demo.subjects.find((v) => v.id === subjectId); if (x && !x.kind) x.kind = /data|struct|program|algo|sql|database|برمج/i.test(x.name) ? "code" : /account|stat|محاسب|إحصاء|math|رياض/i.test(x.name) ? "math" : "theory"; return x?.kind ?? null; }
    return (await call("practice", { action: "classify", subject_id: subjectId })).kind ?? null;
  },
  async setSubjectKind(subjectId, kind) {
    if (DEMO) { const x = demo.subjects.find((v) => v.id === subjectId); if (x) { x.kind = kind; x.kind_auto = false; } return; }
    const { error } = await sb.rpc("set_subject_kind", { p_subject: subjectId, p_kind: kind });
    if (error) throw new Error("upstream");
  },
  async labNew(sectionId, type, avoid = []) {
    if (DEMO) {
      await new Promise((r) => setTimeout(r, 500));
      const id = uid();
      demo.labs = { ...demo.labs, [id]: type };
      if (type === "code") return { id, type, task: "اكتب function اسمها isBalanced بتاخد string فيه أقواس ( ) [ ] { } وترجّع true لو الأقواس متوازنة، باستخدام stack.", language: "cpp",
        starter: "bool isBalanced(string s) {\n  stack<char> st;\n  \n}", examples: [{ input: "\"([]{})\"", output: "true" }, { input: "\"([)]\"", output: "false" }], page: 9 };
      if (type === "trace") return { id, type, prompt: "تتبّع العمليات دي على stack فاضي.", code: "push(3)\npush(7)\npop()\npush(5)\npush(1)\npop()", language: "pseudocode", question: "إيه اللي في الـ stack في الآخر (من الـ top للـ bottom)؟", page: 1 };
      if (type === "code") return { id, type, task: "اكتب function اسمها reverse بتعكس linked list وترجّع الـ head الجديد.", language: "cpp", starter: "Node* reverse(Node* head) {\n  \n}", examples: [{ input: "1 -> 2 -> 3", output: "3 -> 2 -> 1" }], page: 1 };
      return { id, type, problem: "شركة اشترت آلة بـ 120,000 جنيه، عمرها 5 سنين، وقيمتها في الآخر 20,000 جنيه. احسب قسط الإهلاك السنوي بطريقة القسط الثابت.", given: ["التكلفة 120,000", "العمر 5 سنين", "قيمة الخردة 20,000"], required: "قسط الإهلاك السنوي", page: 1 };
    }
    return (await call("practice", { action: "lab_new", section_id: sectionId, type, avoid })).item;
  },
  async labCheck(id, answer) {
    if (DEMO) {
      await new Promise((r) => setTimeout(r, 500));
      const kind = demo.labs?.[id];
      if (kind === "code") {
        const code = answer.replace(/\s+/g, " ");
        const wrote = /push|pop|top|empty/.test(code.replace(/stack<char> st;/, ""));
        const good = /push/.test(code) && /pop/.test(code) && /empty\(\)/.test(code) && /return/.test(code);
        if (!wrote) return { correct: false, score: 0, feedback: "لسه ماكتبتش حل. ابدأ بلف على كل حرف في الـ string.", hint: "أي قوس مفتوح اعمله push، وأي قوس مقفول قارنه باللي فوق الـ stack.", attempts: 1, line_notes: [] };
        if (good) return { correct: true, score: 100, feedback: "برافو! استخدمت الـ stack صح، واتأكدت إنه فاضي في الآخر." };
        const lines = answer.split("\n"), popLine = lines.findIndex((l) => /pop|top/.test(l)) + 1;
        return { correct: false, score: 40, feedback: "الفكرة صح، بس فيه حالة ناقصة.", hint: "إيه اللي يحصل لو جالك قوس مقفول والـ stack فاضي؟ وإيه شرط النهاية؟", attempts: 1,
          line_notes: popLine ? [{ line: popLine, note: "اتأكد إن الـ stack مش فاضي قبل ما تعمل top أو pop، وإلا هيحصل underflow." }] : [] };
      }
      const ok = /5\D*3|20[,.]?000/.test(answer) || /prev/.test(answer);
      const solution = { answer: "5, 3", explain: "push 3 ثم 7، الـ pop شال 7، بعدين 5 و 1، والـ pop شال 1. فاضل 5 فوق و 3 تحت.", viz: { type: "stack", frames: [
        { label: "push(3)", items: ["3"], focus: 0 }, { label: "push(7)", items: ["7", "3"], focus: 0 }, { label: "pop() → 7", items: ["3"], focus: null },
        { label: "push(5)", items: ["5", "3"], focus: 0 }, { label: "push(1)", items: ["1", "5", "3"], focus: 0 }, { label: "pop() → 1", items: ["5", "3"], focus: null }] } };
      return ok ? { correct: true, score: 100, feedback: "برافو، تتبّع مظبوط.", solution }
        : { correct: false, score: 30, feedback: "فيه خطوة اتلخبطت.", hint: "افتكر إن pop بيشيل آخر حاجة دخلت.", attempts: 1,
          line_notes: answer.includes("\n") ? [{ line: 2, note: "هنا بتغيّر الـ head قبل ما تحفظ الـ next، فبتضيّع باقي القايمة." }] : [] };
    }
    return call("practice", { action: "lab_check", id, answer });
  },
  async labReveal(id) {
    if (DEMO && demo.labs?.[id] === "code") return { solution: { explain: "بنمشي على كل حرف: المفتوح نعمله push، والمقفول نتأكد إن الـ stack مش فاضي وإن اللي فوق من نفس النوع وبعدين pop. في الآخر لازم الـ stack يبقى فاضي.",
      solution: "bool isBalanced(string s) {\n  stack<char> st;\n  for (char c : s) {\n    if (c == '(' || c == '[' || c == '{') st.push(c);\n    else {\n      if (st.empty()) return false;\n      char o = st.top(); st.pop();\n      if ((c == ')' && o != '(') || (c == ']' && o != '[') || (c == '}' && o != '{')) return false;\n    }\n  }\n  return st.empty();\n}" } }.solution;
    if (DEMO) return { solution: { answer: "5, 3", explain: "شوف التتبّع خطوة بخطوة.", solution: "Node* prev = nullptr;\nwhile (head) { Node* n = head->next; head->next = prev; prev = head; head = n; }\nreturn prev;", steps: [{ title: "القانون", work: "(التكلفة − الخردة) ÷ العمر", result: "" }, { title: "التعويض", work: "(120,000 − 20,000) ÷ 5", result: "20,000 جنيه" }] } }.solution;
    return (await call("practice", { action: "lab_reveal", id })).solution;
  },
  async explainBack(sectionId, text) {
    if (DEMO) return { feedback: { score: 70, good: ["فاهم الفكرة الأساسية"], missing: ["ناقص تذكر المثال اللي في المحاضرة"], tip: "كويس جداً، راجع المثال وهتبقى تمام.", page: 1 } };
    return call("practice", { action: "explain_back", section_id: sectionId, text });
  },
  async exams(subjectId) {
    if (DEMO) return demo.exams.filter((e) => e.subject_id === subjectId);
    const { data } = await sb.from("exams").select("id,title,created_at").eq("subject_id", subjectId).order("created_at", { ascending: false });
    return data ?? [];
  },
  async addExam(subjectId, title, body) {
    if (DEMO) { const e = { id: uid(), subject_id: subjectId, title, body }; demo.exams.push(e); return e.id; }
    const { data, error } = await sb.from("exams").insert({ subject_id: subjectId, title: title.slice(0, 200), body: body.slice(0, 20000) }).select("id").single();
    if (error) throw new Error("upstream");
    return data.id;
  },
  /** Use one bundle credit to open this subject (term package). */
  async payUseCredit(subjectId) {
    if (DEMO) return { ok: true, left: 1 };
    return call("pay", { action: "use_credit", subject_id: subjectId });
  },
  /** Revision summary of a lecture, built one part per call; call again while `done` is false. */
  async summary(documentId, next = true) {
    if (DEMO && demo.guestSummaries?.[documentId]) {
      const parts = demo.guestSummaries[documentId];
      return { title: demo.docs.find((d) => d.id === documentId)?.title ?? "", parts, total: parts.length, done: true };
    }
    if (DEMO) {
      demo.docSummaries ??= {};
      const n = (demo.docSummaries[documentId] ?? 0) + (next ? 1 : 0); demo.docSummaries[documentId] = Math.min(n, 3);
      const parts = Array.from({ length: demo.docSummaries[documentId] }, (_, i) => ({ title: `الجزء ${i + 1}`, points: ["نقطة مهمة من المحاضرة", "نقطة تانية"], terms: [{ term: "stack", meaning: "مكدس: آخر حاجة تدخل أول حاجة تطلع" }], exam: ["قارن بين stack و queue"], page_from: i * 4 + 1, page_to: i * 4 + 4 }));
      return { title: "المحاضرة", parts, total: 3, done: parts.length >= 3 };
    }
    return call("practice", { action: "summary", document_id: documentId, next });
  },
  /** Approved past exams shared by other students for this subject (my university first). */
  async bankExams(subjectId) {
    if (DEMO) return [{ id: "b1", university: "جامعة سوهاج", subject_name: "Data Structures", year: 2025, title: "فاينل", same_university: true, about: "وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):\nساعتين، 48 درجة، 4 أسئلة.\n1. 12 درجة: تمثيل directed graph بـ adjacency matrix و adjacency list.\nالورقة الأصلية على موقع الجامعة: https://fsci.bu.edu.eg/images/namazeg/1-2015/sa3at/hyakel.pdf" }];
    const { data } = await sb.rpc("bank_exams", { p_subject: subjectId });
    return data ?? [];
  },
  async takeBankExam(bankId, subjectId) {
    if (DEMO) { const e = { id: uid(), subject_id: subjectId, title: "فاينل — جامعة سوهاج 2025", body: "سؤال من امتحان قديم ..." }; demo.exams.push(e); return e.id; }
    const { data, error } = await sb.rpc("take_bank_exam", { p_bank: bankId, p_subject: subjectId });
    if (error) throw new Error("upstream");
    return data;
  },
  async shareExam(examId, year) {
    if (DEMO) return { ok: true };
    const { data, error } = await sb.rpc("share_exam", { p_exam: examId, p_year: year || null });
    if (error) throw new Error("upstream");
    return data;
  },
  async deleteExam(id) {
    if (DEMO) { demo.exams = demo.exams.filter((e) => e.id !== id); return; }
    await sb.from("exams").delete().eq("id", id);
  },
  async examPractice(subjectId, examId) {
    if (DEMO) {
      return { questions: [1, 2, 3].map((n) => ({ question: `سؤال ${n} بنفس أسلوب الامتحان`, options: ["اختيار أ", "اختيار ب", "اختيار ج", "اختيار د"], answer_index: n % 4, explain: "الإجابة دي من المحاضرة.", page: n })) };
    }
    return call("practice", { action: "exam", subject_id: subjectId, exam_id: examId });
  },

  // ---------- courses (doctor) ----------
  async isTeacher() {
    if (DEMO) return true;
    const { data } = await sb.rpc("is_teacher");
    return !!data;
  },
  async myCourses() {
    if (DEMO) return [...demo.courses].reverse();
    const me = (await sb.auth.getUser()).data.user?.id;
    const { data } = await sb.from("courses").select("id,name,university,faculty,join_code,university_share,active,created_at,study_year,catalog").eq("owner_id", me).order("created_at", { ascending: false });
    return data ?? [];
  },
  async createCourse(c) {
    if (DEMO) {
      const x = { id: uid(), ...c, join_code: Math.random().toString(36).slice(2, 10).toUpperCase(), university_share: 100, active: true };
      demo.courses.push(x); return x.id;
    }
    const { data, error } = await sb.from("courses").insert(c).select("id").single();
    if (error) throw new Error(error.code === "42501" ? "forbidden" : "upstream");
    return data.id;
  },
  async setCourseActive(id, active) {
    if (DEMO) { const c = demo.courses.find((x) => x.id === id); if (c) c.active = active; return; }
    await sb.from("courses").update({ active }).eq("id", id);
  },
  /** Admin: publish a course to the ready-made subjects catalog (or take it down), tagged with a study year. */
  async setCourseCatalog(id, on, year = null) {
    if (DEMO) { const c = demo.courses.find((x) => x.id === id); if (c) { c.catalog = on; if (year) c.study_year = year; } return; }
    const { error } = await sb.rpc("admin_set_course_catalog", { p_course: id, p_on: on, p_year: year });
    if (error) throw new Error(/forbidden/.test(error.message) ? "forbidden" : "upstream");
  },
  /** Ready-made subjects for the signed-in student, best match to their university/faculty/year first. */
  async catalogCourses() {
    if (DEMO) return demo.courses.filter((c) => c.catalog && c.active).map((c) => ({ ...c, lectures: demo.docs.filter((d) => d.course_id === c.id).length, subject_id: demo.subjects.find((s) => s.course_id === c.id)?.id ?? null, score: 7 }));
    const { data, error } = await sb.rpc("catalog_courses");
    if (error) throw new Error("upstream");
    return data ?? [];
  },
  /** One tap: adds a catalog course to the student's subjects and returns the subject id. */
  async joinCatalogCourse(id) {
    if (DEMO) {
      const c = demo.courses.find((x) => x.id === id);
      const have = demo.subjects.find((s) => s.course_id === id); if (have) return have.id;
      const s = { id: uid(), name: c.name, paid_until: null, access_plan: null, course_id: id, created_at: new Date().toISOString() };
      demo.subjects.push(s); return s.id;
    }
    const { data, error } = await sb.rpc("join_catalog_course", { p_course: id });
    if (error) throw new Error("upstream");
    return data;
  },
  async courseReport(id) {
    if (DEMO) {
      const docs = demo.docs.filter((d) => d.course_id === id);
      const acc = [82, 78, 76, 52, 82];
      return { members: 142, paid: 96, university_share: 100, university_due: 9600, active_7d: 81, lessons_done: 1240, checks: 900, check_accuracy: 74,
        daily_active: Array.from({ length: 30 }, (_, i) => ({ day: new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10), n: 28 + Math.round(i * 1.7 + (i % 3) * 3) })),
        lectures: docs.map((d, i) => ({ id: d.id, title: d.title, pages: d.page_count, created_at: new Date().toISOString(), done: 200 + i * 20, checks: 60, accuracy: acc[i % 5] })) };
    }
    const { data, error } = await sb.rpc("course_report", { p_course: id });
    if (error) throw new Error("forbidden");
    return data;
  },
  // ---------- study coach (assessments + day-by-day plan) ----------
  async assessments({ subjectId = null, courseId = null }) {
    if (DEMO) return demo.assessments.filter((a) => (subjectId && a.subject_id === subjectId) || (courseId && a.course_id === courseId)).sort((a, b) => a.due_date.localeCompare(b.due_date));
    let q = sb.from("assessments").select("id,subject_id,course_id,kind,title,due_date,document_ids,scope_note,user_id");
    q = subjectId && courseId ? q.or(`subject_id.eq.${subjectId},course_id.eq.${courseId}`) : subjectId ? q.eq("subject_id", subjectId) : q.eq("course_id", courseId);
    const { data, error } = await q.order("due_date");
    if (error) throw new Error("upstream");
    return data;
  },
  /** Every exam the student still has ahead, in all their subjects (row level security limits it to their own). */
  async upcomingExams() {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    if (DEMO) return demo.assessments.filter((a) => a.due_date >= today).sort((a, b) => a.due_date.localeCompare(b.due_date));
    const { data, error } = await sb.from("assessments").select("id,subject_id,course_id,kind,title,due_date").gte("due_date", today).order("due_date").limit(20);
    if (error) throw new Error("upstream");
    return data;
  },
  async assessment(id) {
    if (DEMO) return demo.assessments.find((a) => a.id === id) ?? null;
    const { data } = await sb.from("assessments").select("*").eq("id", id).maybeSingle();
    return data;
  },
  async addAssessment(a) {
    const row = { kind: a.kind, title: a.title.trim().slice(0, 120), due_date: a.due_date, document_ids: a.document_ids ?? [], scope_note: (a.scope_note ?? "").slice(0, 2000),
      subject_id: a.subjectId ?? null, course_id: a.courseId ?? null };
    if (DEMO) { const x = { id: uid(), ...row }; demo.assessments.push(x); return x.id; }
    const { data, error } = await sb.from("assessments").insert(row).select("id").single();
    if (error) throw new Error("upstream");
    return data.id;
  },
  async deleteAssessment(id) {
    if (DEMO) { demo.assessments = demo.assessments.filter((a) => a.id !== id); demo.tasks = demo.tasks.filter((t) => t.assessment_id !== id); return; }
    await sb.from("assessments").delete().eq("id", id);
  },
  async plan(assessmentId) {
    if (DEMO) return { tasks: demo.tasks.filter((t) => t.assessment_id === assessmentId), summary: demo.summaries[assessmentId] ?? null };
    const [{ data: tasks }, { data: sum }] = await Promise.all([
      sb.from("plan_tasks").select("id,day,kind,title,detail,document_id,section_idx,minutes,status,sort").eq("assessment_id", assessmentId).order("day").order("sort"),
      sb.from("plan_summaries").select("summary,minutes_per_day,created_at").eq("assessment_id", assessmentId).maybeSingle(),
    ]);
    return { tasks: tasks ?? [], summary: sum ? { ...sum.summary, minutes_per_day: sum.minutes_per_day, created_at: sum.created_at } : null };
  },
  async makePlan(assessmentId, minutesPerDay) {
    if (DEMO) {
      const a = demo.assessments.find((x) => x.id === assessmentId);
      const docs = demo.docs.filter((d) => (a.document_ids?.length ? a.document_ids.includes(d.id) : true));
      const today = new Date().toISOString().slice(0, 10);
      const span = Math.max(1, Math.round((Date.parse(a.due_date) - Date.parse(today)) / 864e5));
      const day = (i) => new Date(Date.parse(today) + (i % span) * 864e5).toISOString().slice(0, 10);
      demo.tasks = demo.tasks.filter((t) => t.assessment_id !== assessmentId);
      docs.forEach((d, i) => {
        demo.tasks.push({ id: uid(), assessment_id: assessmentId, day: day(i), kind: i === 0 ? "weakness" : "study", title: `${i === 0 ? "ركّز على" : "ذاكر"} ${d.title}`, detail: "", document_id: d.id, section_idx: 0, minutes: 30, status: "todo", sort: i * 2 });
        demo.tasks.push({ id: uid(), assessment_id: assessmentId, day: day(i), kind: "practice", title: `حل أسئلة على ${d.title}`, detail: "", document_id: d.id, section_idx: 0, minutes: 15, status: "todo", sort: i * 2 + 1 });
      });
      demo.tasks.push({ id: uid(), assessment_id: assessmentId, day: day(span - 1), kind: "mock", title: "امتحان تجريبي شامل", detail: "", document_id: null, section_idx: null, minutes: 45, status: "todo", sort: 99 });
      demo.summaries[assessmentId] = { strategy: "هنبدأ بالجزء الأضعف، وبعد كل جزء أسئلة، وقبل الامتحان امتحان تجريبي.", focus: [a.scope_note || docs[0]?.title].filter(Boolean), weak: docs.slice(0, 1).map((d) => `${d.title} — 40%`), mode: "agent", steps: ["get_assessment", "get_weak_spots", "save_plan"], minutes_per_day: minutesPerDay, missing: a.scope_note ? ["Hash Tables: مفيش محاضرة مرفوعة عنها، ارفعها"] : [] };
      return { mode: "agent" };
    }
    return call("coach", { action: "plan", assessment_id: assessmentId, minutes_per_day: minutesPerDay });
  },
  async setTaskStatus(id, status) {
    if (DEMO) { const t = demo.tasks.find((x) => x.id === id); if (t) t.status = status; return; }
    const { error } = await sb.from("plan_tasks").update({ status }).eq("id", id);
    if (error) throw new Error("upstream");
  },
  async todayTasks() {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    if (DEMO) return demo.tasks.filter((t) => t.day === today);
    const { data } = await sb.from("plan_tasks").select("id,assessment_id,status,minutes,title,document_id,section_idx").eq("day", today).order("sort");
    return data ?? [];
  },

  /** Reads one photographed page with the vision model (used only when on-device OCR is weak). */
  async ocrImage(dataUrl) {
    if (DEMO) return "";
    return (await call("vision", { action: "ocr", image: dataUrl })).text ?? "";
  },
  /** "Explain this problem": a photo from the board or sheet + an optional question. */
  async explainImage(subjectId, dataUrl, question) {
    if (DEMO) {
      await new Promise((r) => setTimeout(r, 600));
      return { problem: "Find the time complexity of: for i in 1..n: for j in 1..i: x++", readable: true,
        steps: [{ title: "نعدّ اللفّات", body: "اللوب الداخلي بيلف i مرة، وi بتزيد من 1 لـ n." }, { title: "نجمع", body: "1 + 2 + … + n = n(n+1)/2" }, { title: "نبسّط", body: "أكبر حد n²/2، فالـ complexity هي O(n²)." }],
        answer: "O(n²)", check: { question: "لو اللوب الداخلي من 1 لـ 10 بس؟", answer: "O(n)" } };
    }
    return call("vision", { action: "explain", image: dataUrl, question, subject_id: subjectId });
  },
  async shareDocument(id) {
    if (DEMO) return "DEMO2345";
    const { data, error } = await sb.rpc("share_document", { p_document: id });
    if (error) throw new Error("upstream");
    return data;
  },
  async unshareDocument(id) {
    if (DEMO) return;
    const { error } = await sb.rpc("unshare_document", { p_document: id });
    if (error) throw new Error("upstream");
  },
  async importShared(code, subjectId) {
    if (DEMO) throw new Error("bad_share_code");
    const { data, error } = await sb.rpc("import_shared", { p_code: code.trim().toUpperCase(), p_subject: subjectId });
    if (error) {
      const m = error.message || "";
      throw new Error(m.includes("bad_code") ? "bad_share_code" : ["already_added", "daily_upload_limit"].find((k) => m.includes(k)) || "upstream");
    }
    return data;
  },
  async joinCourse(code) {
    if (DEMO) {
      const c = demo.courses.find((x) => x.join_code === code.trim().toUpperCase() && x.active);
      if (!c) throw new Error("bad_code");
      const have = demo.subjects.find((s) => s.course_id === c.id);
      if (have) return have.id;
      const s = { id: uid(), name: c.name, paid_until: null, course_id: c.id, created_at: new Date().toISOString() };
      demo.subjects.push(s); return s.id;
    }
    const { data, error } = await sb.rpc("join_course", { p_code: code.trim() });
    if (error) throw new Error(error.message.includes("bad_code") ? "bad_code" : error.message.includes("subject_limit") ? "subject_limit" : "upstream");
    return data;
  },

  // ---------- admin: students & devices ----------
  async adminStudent(email) {
    if (DEMO) return { id: uid(), email, name: "طالب تجريبي", teacher: false, blocked: null, session_at: new Date().toISOString(), devices: [{ id: "demo-device-1234567890", agent: navigator.userAgent, last: new Date().toISOString() }] };
    const { data, error } = await sb.rpc("admin_student", { p_email: email.trim() });
    if (error) throw new Error("forbidden");
    return data;
  },
  async adminStudents(q = "", offset = 0) {
    if (DEMO) {
      const rows = [
        { id: "d1", email: "student1@example.com", name: "طالب تجريبي", university: "جامعة سوهاج", faculty: "حاسبات ومعلومات", study_year: 2, provider: "google", paid: 1, subjects: 2, docs: 5, parts: 12, questions: 7, last_seen: new Date().toISOString(), created_at: new Date().toISOString() },
        { id: "d2", email: "student2@example.com", name: "طالبة تجريبية", university: "جامعة أسيوط", faculty: "هندسة", study_year: 3, provider: "email", paid: 0, subjects: 1, docs: 1, parts: 2, questions: 0, last_seen: new Date(Date.now() - 36e5).toISOString(), created_at: new Date(Date.now() - 864e5).toISOString() },
      ].filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
      return { total: rows.length, rows };
    }
    const { data, error } = await sb.rpc("admin_students", { p_q: q.trim(), p_limit: 50, p_offset: offset });
    if (error) throw new Error("forbidden");
    return data ?? { total: 0, rows: [] };
  },
  // ---------- admin: CRM ----------
  async adminCrm() {
    if (DEMO) {
      if (!globalThis.__crm) {
        const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
        const base = { faculty: "حاسبات ومعلومات", parts: 0, questions: 0, paid: 0, notes: 0, tags: [], follow_up_at: null, follow_up_note: null, phone: null };
        globalThis.__crm = [
          { ...base, id: "c1", email: "student1@example.com", name: "طالب تجريبي", university: "جامعة سوهاج", study_year: 2, created_at: d(0), trial_ends: d(-7), stage: "new", docs: 0, last_seen: d(0) },
          { ...base, id: "c2", email: "student2@example.com", name: "طالبة تجريبية", university: "جامعة أسيوط", study_year: 3, created_at: d(2), trial_ends: d(-5), stage: "trial", docs: 3, parts: 6, questions: 4, last_seen: d(0), tags: ["مهتم"] },
          { ...base, id: "c3", email: "student3@example.com", name: "طالب تالت", university: "جامعة سوهاج", study_year: 1, created_at: d(6), trial_ends: d(-1), stage: "trial_ending", docs: 2, parts: 3, last_seen: d(1), phone: "01000000000", follow_up_at: new Date().toISOString().slice(0, 10), follow_up_note: "كلمه عن باقة الترم" },
          { ...base, id: "c4", email: "student4@example.com", name: "طالبة رابعة", university: "جامعة أسيوط", study_year: 4, created_at: d(12), trial_ends: d(5), stage: "trial_over", docs: 1, parts: 1, last_seen: d(4), phone: "1000000001" },
          { ...base, id: "c6", email: "student6@example.com", name: "طالب سادس", university: "جامعة سوهاج", study_year: 2, created_at: d(15), trial_ends: d(8), stage: "trial_over", docs: 0, last_seen: d(15) },
          { ...base, id: "c5", email: "student5@example.com", name: "طالب مشترك", university: "جامعة سوهاج", study_year: 2, created_at: d(20), trial_ends: d(13), stage: "paid", docs: 6, parts: 20, questions: 15, paid: 1, last_seen: d(0), tags: ["سفير دفعة"] },
        ];
      }
      return globalThis.__crm;
    }
    const { data, error } = await sb.rpc("admin_crm");
    if (error) throw new Error("forbidden");
    return data ?? [];
  },
  async adminCrmSave(userId, { phone, tags, follow_up_at, follow_up_note }) {
    if (DEMO) { Object.assign(globalThis.__crm.find((r) => r.id === userId) ?? {}, { phone, tags, follow_up_at, follow_up_note }); return; }
    const { error } = await sb.rpc("admin_crm_save", { p_user: userId, p_phone: phone ?? "", p_tags: tags ?? [], p_follow_up_at: follow_up_at || null, p_follow_up_note: follow_up_note ?? "" });
    if (error) throw new Error("forbidden");
  },
  async adminCrmNotes(userId) {
    if (DEMO) return (globalThis.__crmNotes ??= {})[userId] ?? [];
    const { data, error } = await sb.rpc("admin_crm_notes", { p_user: userId });
    if (error) throw new Error("forbidden");
    return data ?? [];
  },
  async adminCrmAddNote(userId, body) {
    if (DEMO) { const n = (globalThis.__crmNotes ??= {}); (n[userId] ??= []).unshift({ id: Date.now(), body, created_at: new Date().toISOString() }); const row = globalThis.__crm?.find((r) => r.id === userId); if (row && body.startsWith("واتساب:")) row.contacted_at = new Date().toISOString(); return; }
    const { error } = await sb.rpc("admin_crm_add_note", { p_user: userId, p_body: body });
    if (error) throw new Error("forbidden");
  },
  async adminCrmDeleteNote(userId, id) {
    if (DEMO) { const n = globalThis.__crmNotes ?? {}; n[userId] = (n[userId] ?? []).filter((x) => x.id !== id); return; }
    const { error } = await sb.rpc("admin_crm_delete_note", { p_id: id });
    if (error) throw new Error("forbidden");
  },
  async adminRemoveDevice(deviceId) {
    if (DEMO) return;
    const { error } = await sb.rpc("admin_remove_device", { p_device: deviceId });
    if (error) throw new Error("forbidden");
  },
  async adminResetSession(userId) {
    if (DEMO) return;
    const { error } = await sb.rpc("admin_reset_session", { p_user: userId });
    if (error) throw new Error("forbidden");
  },
  async adminSetTeacher(userId, on) {
    if (DEMO) return;
    const { error } = await sb.rpc("admin_set_teacher", { p_user: userId, p_on: on });
    if (error) throw new Error("forbidden");
  },
  async reportProblem(sectionId, step, note) {
    if (DEMO) return;
    await sb.from("feedback").insert({ section_id: sectionId, step, note: note?.slice(0, 500) || null });
  },
};

async function claim(force) {
  const { data, error } = await sb.rpc("claim_device_session", {
    p_device_id: deviceId(), p_user_agent: navigator.userAgent.slice(0, 200), p_force: force,
  });
  if (error) return "ok"; // never lock a student out on a network hiccup; RLS on the server still enforces the rules
  return typeof data === "string" ? data : "ok";
}

/** Made-up rows for the demo dashboard. */
function demoKpiRows(key) {
  const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
  const st = [1, 2, 3, 4].map((i) => ({ name: `طالب تجريبي ${i}`, email: `student${i}@example.com`, university: i % 2 ? "جامعة سوهاج" : "جامعة أسيوط" }));
  if (["revenue", "new_subs", "net"].includes(key)) return { type: "payments", total: 4, rows: st.map((s, i) => ({ ...s, subject: "Data Structures", plan: i ? "term" : "review", amount: i ? 600 - i * 100 : 350, price: i ? 600 : 350, at: ago(i * 3) })) };
  if (["ai_cost", "ai_today", "lessons_today"].includes(key)) return { type: "usage", total: 4, rows: st.map((s, i) => ({ ...s, lessons: 30 - i * 6, questions: 12 - i * 2, cost: 13 - i * 2.5 })) };
  if (["online", "active_today", "active_7d"].includes(key)) return { type: "active", total: key === "online" ? 2 : 4, rows: st.slice(0, key === "online" ? 2 : 4).map((s, i) => ({ ...s, last_seen: ago(i / 12), days: 6 - i })) };
  if (key.startsWith("visitors")) {
    const rows = Array.from({ length: key === "visitors_today" ? 1 : 7 }, (_, i) => ({ day: ago(i).slice(0, 10), visitors: 12 - i, signed_in: 4 }));
    return { type: "visitors", total: 12, signed_in: 4, anonymous: 8, new: 7, returning: 5, rows };
  }
  return { type: "students", total: 4, rows: st.map((s, i) => ({ ...s, joined: ago(i + 1), trial_ends: ago(i - 6), lessons: 9 - i * 2, paid: key === "subscribed" || (key !== "trial_now" && i === 0) })) };
}

async function call(fn, body) {
  const { data, error } = await sb.functions.invoke(fn, { body });
  if (error) {
    let code = "upstream";
    try { code = (await error.context.json()).error || code; } catch { /* ignore */ }
    throw new Error(code);
  }
  return data;
}

/** Re-encode the receipt as a small JPEG (max 1400px). Also strips any metadata from the original file. */
async function shrinkImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("receipt_type");
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.8));
}
