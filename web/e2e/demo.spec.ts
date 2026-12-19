import { expect, test } from "@playwright/test";

// The playground runs get_next_line compiled to WebAssembly. For many files
// and buffer sizes every call must return what splitting the file on '\n'
// gives, and the heap must be empty once the file is read to the end.

type Step = { ret: number; line: string | null; reads: { got: number }[] };
type G = {
  Gnl: new (mod: WebAssembly.Module, size: number, files: Record<number, string>) => { next(fd: number): Step; live(): number };
  reference(text: string): { ret: number; line: string }[];
  MODS: { mandatory: WebAssembly.Module; bonus: WebAssembly.Module };
};

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  (page as unknown as { errors: string[] }).errors = errors;
  await page.goto("demo/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
});
test.afterEach(async ({ page }) => { expect((page as unknown as { errors: string[] }).errors).toEqual([]); });

test("every file and BUFFER_SIZE gives the reference lines and frees the heap", async ({ page }) => {
  const bad = await page.evaluate(() => {
    const g = (globalThis as unknown as { gnl: G }).gnl;
    const files = ["", "x", "\n", "\n\n\n", "hello", "hello\n", "a\n\nb\n\n", "first\nsecond\nthird", "ünïcödé ✓\nline 2", "z".repeat(5000) + "\n" + "y".repeat(3)];
    const out: string[] = [];
    for (const mode of ["mandatory", "bonus"] as const)
      for (const size of [1, 2, 3, 7, 32, 4096, 1000000])
        for (const text of files) {
          const gnl = new g.Gnl(g.MODS[mode], size, { 3: text });
          for (const want of [...g.reference(text), { ret: 0, line: "" }]) {
            const s = gnl.next(3);
            if (s.ret !== want.ret || s.line !== want.line) { out.push(`${mode} BUFFER_SIZE=${size} ${JSON.stringify(text.slice(0, 30))}: got ${s.ret} ${JSON.stringify(s.line)}, want ${want.ret} ${JSON.stringify(want.line)}`); break; }
          }
          if (gnl.live() !== 0) out.push(`${mode} BUFFER_SIZE=${size} ${JSON.stringify(text.slice(0, 30))}: ${gnl.live()} heap blocks left after EOF`);
        }
    return out;
  });
  expect(bad).toEqual([]);
});

test("BUFFER_SIZE sets how much each read() asks for", async ({ page }) => {
  const asked = await page.evaluate(() => {
    const g = (globalThis as unknown as { gnl: G }).gnl;
    const gnl = new g.Gnl(g.MODS.mandatory, 5, { 3: "abcdefghij\nk" });
    return gnl.next(3).reads.map((r) => r.got);
  });
  expect(asked).toEqual([5, 5, 2]);
});

test("the bonus keeps one buffer per file descriptor", async ({ page }) => {
  const got = await page.evaluate(() => {
    const g = (globalThis as unknown as { gnl: G }).gnl;
    const gnl = new g.Gnl(g.MODS.bonus, 3, { 3: "a1\na2\na3", 4: "b1\nb2\n" });
    const seq = [3, 4, 3, 4, 3, 4].map((fd) => { const s = gnl.next(fd); return `${fd}:${s.ret}:${s.line}`; });
    return { seq, live: gnl.live() };
  });
  expect(got.seq).toEqual(["3:1:a1", "4:1:b1", "3:1:a2", "4:1:b2", "3:0:a3", "4:0:"]);
  expect(got.live).toBe(0);
});

test("pressing Next line reads the file one line at a time @mobile", async ({ page }) => {
  await page.fill("#file-a", "one\ntwo");
  await page.fill("#buf", "2");
  await page.getByRole("button", { name: "Next line", exact: true }).click();
  await expect(page.locator("#out .line code")).toHaveText(['"one"']);
  await expect(page.locator("#out .line .reads").first()).toHaveText("2 reads: 2 + 2 bytes");
  await expect(page.locator("#view-a .buffered")).toHaveCount(0);
  await page.getByRole("button", { name: "Read to the end" }).click();
  await expect(page.locator("#out .line code")).toHaveText(['"one"', '"two"']);
  await expect(page.locator("#out .ret")).toHaveText(["1", "0"]);
  await expect(page.locator("#stats")).toHaveAttribute("data-live", "0");
  await expect(page).toHaveURL(/#a=one%0Atwo&b=2$/);
});

test("bonus mode shows a second file and reads both in turns @mobile", async ({ page }) => {
  await page.getByLabel(/bonus/).check();
  await expect(page.locator("#file-b")).toBeVisible();
  await page.getByRole("button", { name: "Next line from fd 4" }).click();
  await expect(page.locator("#out .line .fd")).toHaveText(["fd 4"]);
  await page.getByRole("button", { name: "Read to the end" }).click();
  await expect(page.locator("#stats")).toHaveAttribute("data-live", "0");
});

test("a share link restores the file and buffer size", async ({ page }) => {
  await page.goto("demo/#a=x%0Ay&b=4096");
  await page.reload();
  await expect(page.locator("#file-a")).toHaveValue("x\ny");
  await expect(page.locator("#buf")).toHaveValue("4096");
});

test("serves its version @mobile", async ({ page, request }) => {
  const v = await (await request.get("demo/version.json")).json();
  if (process.env.EXPECT_SHA) expect(v.sha).toBe(process.env.EXPECT_SHA);
  await expect(page.locator("[data-version]")).toHaveText(v.version);
});
