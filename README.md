# buffered-reader

Read a file descriptor one line per call. The function, `get_next_line()`, reads `BUFFER_SIZE` bytes at a time, keeps whatever follows the newline in a static buffer for the next call, and works on files, pipes and stdin. The bonus version keeps one buffer per file descriptor, so several files can be read in turns.

> Personal learning project: static variables, buffered I/O and memory ownership, in C.

**[Watch it read in the browser](https://mlrcbsousa.github.io/buffered-reader/demo/)** (the real C, compiled to WebAssembly) · **[Documentation](https://mlrcbsousa.github.io/buffered-reader/)**

[![Tests](https://github.com/mlrcbsousa/buffered-reader/actions/workflows/test.yml/badge.svg)](https://github.com/mlrcbsousa/buffered-reader/actions/workflows/test.yml)
[![Docs](https://github.com/mlrcbsousa/buffered-reader/actions/workflows/pages.yml/badge.svg)](https://github.com/mlrcbsousa/buffered-reader/actions/workflows/pages.yml)

![The playground: a file coloured by returned, buffered and unread bytes, and each line with its read() calls](docs/assets/playground.png)

## Quick start

```bash
make                  # builds ./gnl_cat, a line-numbering cat built on the reader
./gnl_cat Makefile    # or: printf 'a\nb' | ./gnl_cat
make test             # every BUFFER_SIZE, mandatory and bonus, under ASan and UBSan
make help             # all targets
```

## The function

```c
int get_next_line(int fd, char **line);   // 1: a line, 0: end of file, -1: error
```

```bash
cc -D BUFFER_SIZE=32 main.c get_next_line.c get_next_line_utils.c              # mandatory
cc -D BUFFER_SIZE=32 main.c get_next_line_bonus.c get_next_line_utils_bonus.c  # several fds
```

Free every line, and read until it returns `0` so the static buffer is freed too. See [Usage](https://mlrcbsousa.github.io/buffered-reader/usage/).

## Layout

| Path | What |
| --- | --- |
| `get_next_line*.c`, `*.h` | the function, mandatory and bonus |
| `examples/cat.c` | `gnl_cat` |
| `tests/` | line tests for every buffer size, malloc-failure tests |
| `web/` | the playground: the C in WebAssembly, TypeScript UI, Playwright tests |
| `docs/`, `website/` | the documentation site |

## AI usage

An AI assistant helped with the documentation, the tests, the browser playground and explanations of the code.
