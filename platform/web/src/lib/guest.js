/** Guest mode ("جرّب كضيف"): for recruiters and visitors. The whole app runs on in-memory sample data
 *  (the same demo layer used without a backend), so a guest never reaches the server, real students' data,
 *  payments, or the paid AI models. Lasts for the browser tab; `?guest` in the link starts it too. */
const KEY = "mo3ed.guest";

function read() {
  const inLink = new URLSearchParams(location.search).has("guest");
  try {
    if (inLink) sessionStorage.setItem(KEY, "1");
    return inLink || sessionStorage.getItem(KEY) === "1";
  } catch { return inLink; }
}

export const GUEST = read();

export function startGuest() {
  try { sessionStorage.setItem(KEY, "1"); } catch { /* storage blocked: the ?guest link still works */ }
  location.replace(location.pathname + "?guest#/");
}

export function endGuest() {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  location.replace(location.pathname + "#/");   // drops ?guest from the link
}
