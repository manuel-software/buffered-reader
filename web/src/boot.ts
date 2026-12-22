// The playground: type a file, pick BUFFER_SIZE, and call get_next_line() (the
// C, in WebAssembly) one line at a time. The file view colours each byte by
// where it is: already returned, waiting in the static buffer, or not read yet.
import { Gnl, reference, type Step } from "./gnl";
import { BONUS, MANDATORY } from "./wasm.gen";

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const module = (b64: string) => new WebAssembly.Module(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
const MODS = { mandatory: module(MANDATORY), bonus: module(BONUS) };
const FDS = [3, 4];
const SAMPLES = ["The first line\nThe second, a bit longer line\n\nAfter an empty line\nno newline at the end", "bonus file\nread in turns\nwith the other"];

const bufIn = $<HTMLInputElement>("#buf"), bufRange = $<HTMLInputElement>("#buf-range");
const bonusIn = $<HTMLInputElement>("#bonus");
const texts = [$<HTMLTextAreaElement>("#file-a"), $<HTMLTextAreaElement>("#file-b")];
const views = [$("#view-a"), $("#view-b")];
const out = $("#out"), stats = $("#stats");

let gnl: Gnl;
let steps: Step[] = [];
const done = new Map<number, number>(); // bytes per fd already handed back as lines
const eof = new Set<number>();

function reset() {
  const size = Math.max(1, Math.min(1_000_000, Math.floor(Number(bufIn.value)) || 1));
  const files: Record<number, string> = { [FDS[0]]: texts[0].value };
  if (bonusIn.checked) files[FDS[1]] = texts[1].value;
  gnl = new Gnl(bonusIn.checked ? MODS.bonus : MODS.mandatory, size, files);
  steps = [];
  done.clear();
  eof.clear();
  document.body.classList.toggle("bonus", bonusIn.checked);
  render();
  share(false);
}

function call(i: number) {
  const fd = FDS[i];
  const s = gnl.next(fd);
  steps.push(s);
  const f = gnl.files.get(fd)!;
  if (s.ret === 1 && s.line !== null) done.set(fd, (done.get(fd) ?? 0) + new TextEncoder().encode(s.line).length + 1);
  else if (s.ret === 0) { done.set(fd, f.pos); eof.add(fd); }
  render();
}

function toEnd() {
  for (let guard = 0; guard < 100_000; guard++) {
    const open = FDS.slice(0, bonusIn.checked ? 2 : 1).map((_, i) => i).filter((i) => !eof.has(FDS[i]));
    if (!open.length) break;
    for (const i of open) call(i);
  }
}

function renderFile(i: number) {
  const fd = FDS[i], f = gnl.files.get(fd);
  const view = views[i];
  if (!f) { view.replaceChildren(); return; }
  const returned = done.get(fd) ?? 0;
  const starts = new Set(gnl.reads.filter((r) => r.fd === fd && r.got > 0).map((r) => r.from));
  const frag = document.createDocumentFragment();
  const bytes = f.bytes;
  for (let b = 0; b < bytes.length; ) {
    let n = 1;
    if (bytes[b] >= 0xc0) n = bytes[b] >= 0xf0 ? 4 : bytes[b] >= 0xe0 ? 3 : 2;
    const span = document.createElement("span");
    const ch = new TextDecoder().decode(bytes.subarray(b, b + n));
    span.textContent = ch === "\n" ? "↵" : ch;
    span.className = b < returned ? "returned" : b < f.pos ? "buffered" : "unread";
    if (ch === "\n") span.classList.add("nl");
    if (starts.has(b)) span.classList.add("chunk");
    frag.append(span);
    if (ch === "\n") frag.append(document.createElement("br"));
    b += n;
  }
  if (!bytes.length) { const e = document.createElement("span"); e.className = "empty"; e.textContent = "(empty file)"; frag.append(e); }
  view.replaceChildren(frag);
}

function render() {
  renderFile(0);
  renderFile(1);
  const reads = gnl.reads.length, bytes = gnl.reads.reduce((a, r) => a + Math.max(0, r.got), 0);
  const live = gnl.live();
  const allDone = FDS.slice(0, bonusIn.checked ? 2 : 1).every((fd) => eof.has(fd));
  stats.replaceChildren(
    stat("read() calls", String(reads)),
    stat("bytes read", String(bytes)),
    stat("lines", String(steps.length)),
    stat("heap blocks", String(live), allDone ? (live === 0 ? "ok" : "bad") : ""),
  );
  stats.dataset.live = String(live);
  out.replaceChildren(...steps.map((s, n) => {
    const row = document.createElement("li");
    row.className = "line";
    const ret = document.createElement("span"); ret.className = `ret r${s.ret}`; ret.textContent = String(s.ret);
    const fd = document.createElement("span"); fd.className = "fd"; fd.textContent = `fd ${s.fd}`;
    const text = document.createElement("code"); text.textContent = s.line === null ? "(null)" : JSON.stringify(s.line);
    const r = document.createElement("span"); r.className = "reads";
    r.textContent = s.reads.length ? `${s.reads.length} read${s.reads.length > 1 ? "s" : ""}: ${s.reads.map((x) => x.got).join(" + ")} bytes` : "no read: it was in the buffer";
    row.append(ret, fd, text, r);
    row.dataset.n = String(n + 1);
    return row;
  }));
  out.lastElementChild?.scrollIntoView({ block: "nearest" });
}

function stat(k: string, v: string, cls = "") {
  const d = document.createElement("div"); d.className = `stat ${cls}`;
  const b = document.createElement("b"); b.textContent = v;
  const s = document.createElement("span"); s.textContent = k;
  d.append(b, s);
  return d;
}

function share(copy: boolean) {
  const p = new URLSearchParams({ a: texts[0].value, b: bufIn.value });
  if (bonusIn.checked) { p.set("bonus", "1"); p.set("c", texts[1].value); }
  history.replaceState(null, "", `#${p}`);
  if (copy) navigator.clipboard?.writeText(location.href).then(() => flash("Link copied"), () => flash("Copy the address bar"));
}
function flash(t: string) { const b = $<HTMLButtonElement>("[data-share]"); const o = b.textContent; b.textContent = t; setTimeout(() => (b.textContent = o), 1500); }

function load() {
  const p = new URLSearchParams(location.hash.slice(1));
  texts[0].value = p.get("a") ?? SAMPLES[0];
  texts[1].value = p.get("c") ?? SAMPLES[1];
  bufIn.value = bufRange.value = p.get("b") ?? "8";
  bonusIn.checked = p.get("bonus") === "1";
}

bufIn.addEventListener("input", () => { bufRange.value = bufIn.value; reset(); });
bufRange.addEventListener("input", () => { bufIn.value = bufRange.value; reset(); });
document.querySelectorAll<HTMLButtonElement>("[data-size]").forEach((b) => b.addEventListener("click", () => { bufIn.value = b.dataset.size!; bufRange.value = String(Math.min(64, Number(b.dataset.size))); reset(); }));
bonusIn.addEventListener("change", reset);
texts.forEach((t) => t.addEventListener("input", reset));
$("[data-next-a]").addEventListener("click", () => call(0));
$("[data-next-b]").addEventListener("click", () => call(1));
$("[data-end]").addEventListener("click", toEnd);
$("[data-reset]").addEventListener("click", reset);
$("[data-share]").addEventListener("click", () => share(true));

load();
reset();
Object.assign(globalThis, { gnl: { Gnl, reference, MODS, call, toEnd, reset } });
document.body.dataset.ready = "true";
