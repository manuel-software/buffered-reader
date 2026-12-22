// Per-repo settings. Everything else in website/ is the shared docs template
// (templates/docs-fumadocs in the pipeline repo); keep repo-specific values here.
export const site = {
  name: "buffered-reader",
  repo: "mlrcbsousa/buffered-reader",
  branch: "master",
  // label shown as ~/<path> in the header, lowercase like the design system
  path: "buffered-reader",
  description: "buffered-reader, get_next_line() in C: one line per call from any file descriptor, a static buffer for what was read past the newline, tested for every buffer size and failed malloc, and playable in the browser through WebAssembly.",
  // GitHub Pages project path; overridden by DOCS_BASE_PATH (empty for a custom domain)
  basePath: process.env.DOCS_BASE_PATH ?? "/buffered-reader",
  // the browser demo lives at <basePath>/demo/ (web/dist copied in by scripts/sync.mjs)
  demo: true,
  portfolio: "https://manuel.software/projects/buffered-reader",
  // public URL of the site (for absolute link-preview URLs); no trailing slash
  url: process.env.SITE_URL ?? "https://mlrcbsousa.github.io/buffered-reader",
  // 1200×630 link-preview card, rendered by web/scripts/og.mjs into docs/assets/
  ogImage: "assets/og.jpg",
  ogAlt: "buffered-reader: a file read one line at a time, with each read() call shown",
};
