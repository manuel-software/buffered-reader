// get_next_line, the real C compiled to WebAssembly. Each open() is a fresh
// instance (a new process: the static buffers start empty). The page's files
// live in JavaScript; the C reads them through an imported read(), and every
// call is logged so the page can show how BUFFER_SIZE shapes the reads.

export type ReadCall = { fd: number; asked: number; got: number; from: number };
export type Step = { fd: number; ret: number; line: string | null; reads: ReadCall[] };
type File = { bytes: Uint8Array; pos: number };
type Exports = { memory: WebAssembly.Memory; malloc(n: number): number; free(p: number): void; get_next_line(fd: number, line: number): number; set_buffer_size(n: number): void; live_allocations(): number };

const enc = new TextEncoder();
const dec = new TextDecoder();

export class Gnl {
  readonly files = new Map<number, File>();
  readonly reads: ReadCall[] = [];
  private lib: Exports;
  private slot: number;

  constructor(mod: WebAssembly.Module, bufferSize: number, files: Record<number, string>) {
    for (const [fd, text] of Object.entries(files)) this.files.set(Number(fd), { bytes: enc.encode(text), pos: 0 });
    const inst = new WebAssembly.Instance(mod, {
      env: {
        js_read: (fd: number, p: number, n: number) => {
          const f = this.files.get(fd);
          if (!f) { this.reads.push({ fd, asked: n, got: -1, from: 0 }); return -1; }
          const chunk = f.bytes.subarray(f.pos, f.pos + n);
          new Uint8Array(this.lib.memory.buffer, p, chunk.length).set(chunk);
          this.reads.push({ fd, asked: n, got: chunk.length, from: f.pos });
          f.pos += chunk.length;
          return chunk.length;
        },
      },
    });
    this.lib = inst.exports as unknown as Exports;
    this.lib.set_buffer_size(bufferSize);
    this.slot = this.lib.malloc(4);
  }

  /** One call: int get_next_line(int fd, char **line). Frees the line, like a caller should. */
  next(fd: number): Step {
    const before = this.reads.length;
    const dv = () => new DataView(this.lib.memory.buffer);
    dv().setUint32(this.slot, 0, true);
    const ret = this.lib.get_next_line(fd, this.slot);
    const p = dv().getUint32(this.slot, true);
    let line: string | null = null;
    if (p) {
      const m = new Uint8Array(this.lib.memory.buffer);
      let end = p;
      while (m[end]) end++;
      line = dec.decode(m.slice(p, end));
      this.lib.free(p);
    }
    return { fd, ret, line, reads: this.reads.slice(before) };
  }

  /** Heap blocks still allocated, not counting the line pointer slot. */
  live(): number { return this.lib.live_allocations() - 1; }
}

/** What get_next_line should return for a file: 1 per '\n', then 0 with the rest. */
export function reference(text: string): { ret: number; line: string }[] {
  const parts = text.split("\n");
  return parts.map((line, i) => ({ ret: i < parts.length - 1 ? 1 : 0, line }));
}
