// A random id that identifies this browser/device to the server (one account per device, max 2 devices per account).
// Not a fingerprint: it is only a deterrent, and every rule is enforced on the server.
const KEY = "mo3ed.device";
let memo = null;

export function deviceId() {
  if (memo) return memo;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && /^[A-Za-z0-9-]{16,64}$/.test(saved)) return (memo = saved);
  } catch { /* storage blocked */ }
  memo = `${crypto.randomUUID()}`;
  try { localStorage.setItem(KEY, memo); } catch { /* storage blocked */ }
  return memo;
}

export const DEVICE_CODES = ["other_device_active", "device_taken", "device_limit", "ip_limit"];
