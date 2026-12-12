/** The same build serves two sites: the student app (mo3ed.abp-ai.org) and the admin dashboard
 *  (mo3ed-dashboard.abp-ai.org). The dashboard site opens straight on the admin panel and installs
 *  as its own app ("Mo3ed Dashboard"). `?dashboard` forces it for local testing. */
export const DASHBOARD = /^mo3ed-dashboard\./.test(location.hostname) || new URLSearchParams(location.search).has("dashboard");
export const STUDENT_SITE = "https://mo3ed.abp-ai.org/";

export function setupAppShell() {
  const link = document.createElement("link");
  link.rel = "manifest";
  link.href = DASHBOARD ? "/dashboard.webmanifest" : "/manifest.webmanifest";
  document.head.appendChild(link);
  const name = DASHBOARD ? "Mo3ed Dashboard" : "مُعيد";
  const meta = document.createElement("meta");
  meta.name = "apple-mobile-web-app-title"; meta.content = name;
  document.head.appendChild(meta);
  if (DASHBOARD) {
    document.title = name;
    // Keep the admin dashboard out of search results (the server also sends X-Robots-Tag).
    const robots = document.querySelector('meta[name="robots"]') || document.head.appendChild(document.createElement("meta"));
    robots.name = "robots"; robots.content = "noindex, nofollow";
  }
}
