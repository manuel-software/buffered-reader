/* Tests for buffered-reader, built once per BUFFER_SIZE (see the Makefile).
 * Each case writes a file, reads it back line by line and compares every
 * return value and line with what splitting the file on '\n' gives.
 * Build with -DBONUS to test the multi-fd version. */
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#ifdef BONUS
# include "get_next_line_bonus.h"
#else
# include "get_next_line.h"
#endif

static int	g_pass;
static int	g_fail;

#define CHECK(cond, ...) do { if (cond) g_pass++; else { g_fail++; \
	printf("  FAIL  "); printf(__VA_ARGS__); printf("\n"); } } while (0)

static int	file_with(const char *content, size_t len)
{
	char	path[] = "/tmp/gnl_test_XXXXXX";
	int		fd;

	fd = mkstemp(path);
	if (fd < 0 || write(fd, content, len) != (ssize_t)len)
		exit(2);
	unlink(path);
	lseek(fd, 0, SEEK_SET);
	return (fd);
}

/* Expected: one call per '\n' returning 1, then a final call returning 0
 * with whatever follows the last '\n' (possibly ""). */
static void	expect_lines(const char *name, int fd, const char *content, size_t len)
{
	size_t	start = 0;
	int		calls = 0;
	char	*line;
	int		ret;

	for (size_t i = 0; i <= len; i++)
	{
		int	last = (i == len);
		if (!last && content[i] != '\n')
			continue ;
		line = NULL;
		ret = get_next_line(fd, &line);
		calls++;
		CHECK(ret == (last ? 0 : 1), "%s: call %d returned %d, want %d", name, calls, ret, last ? 0 : 1);
		CHECK(line && strlen(line) == i - start && !memcmp(line, content + start, i - start),
			"%s: call %d line \"%.40s\", want \"%.*s\"", name, calls, line ? line : "(null)", (int)(i - start > 40 ? 40 : i - start), content + start);
		free(line);
		start = i + 1;
	}
	line = NULL;
	ret = get_next_line(fd, &line);
	CHECK(ret == 0 && line && !*line, "%s: call after EOF returned %d \"%s\", want 0 \"\"", name, ret, line ? line : "(null)");
	free(line);
}

static void	file_case(const char *name, const char *content, size_t len)
{
	int	fd = file_with(content, len);

	expect_lines(name, fd, content, len);
	close(fd);
}

static void	pipe_case(const char *name, const char *content)
{
	int	p[2];

	if (pipe(p))
		exit(2);
	if (write(p[1], content, strlen(content)) < 0)
		exit(2);
	close(p[1]);
	expect_lines(name, p[0], content, strlen(content));
	close(p[0]);
}

static void	errors(void)
{
	char	*line = NULL;
	int		fd;

	CHECK(get_next_line(-1, &line) == -1, "fd -1 returns -1");
	CHECK(get_next_line(1000, &line) == -1, "unopened fd 1000 returns -1");
	fd = file_with("x\n", 2);
	CHECK(get_next_line(fd, NULL) == -1, "NULL line pointer returns -1");
	close(fd);
	fd = open("/tmp", O_RDONLY);
	CHECK(get_next_line(fd, &line) == -1, "reading a directory returns -1");
	close(fd);
}

#ifdef BONUS
static void	interleaved(void)
{
	int		a = file_with("a1\na2\na3", 8);
	int		b = file_with("b1\nb2\n", 6);
	int		c = file_with("c1", 2);
	char	*l;
	struct { int fd; int ret; const char *want; } steps[] = {
		{a, 1, "a1"}, {b, 1, "b1"}, {c, 0, "c1"}, {a, 1, "a2"},
		{b, 1, "b2"}, {a, 0, "a3"}, {b, 0, ""}, {c, 0, ""},
	};

	for (size_t i = 0; i < sizeof(steps) / sizeof(*steps); i++)
	{
		l = NULL;
		int ret = get_next_line(steps[i].fd, &l);
		CHECK(ret == steps[i].ret && l && !strcmp(l, steps[i].want),
			"interleaved step %zu: got %d \"%s\", want %d \"%s\"", i, ret, l ? l : "(null)", steps[i].ret, steps[i].want);
		free(l);
	}
	close(a);
	close(b);
	close(c);
	/* every fd the bonus accepts must index inside its table */
	l = NULL;
	CHECK(get_next_line(OPEN_MAX, &l) == -1, "fd OPEN_MAX (%d) returns -1 without touching the table", OPEN_MAX);
	CHECK(get_next_line(OPEN_MAX + 1, &l) == -1, "fd OPEN_MAX + 1 returns -1");
}
#endif

int	main(void)
{
	static char	big[100001];
	static char	many[20000];
	size_t		n = 0;

	file_case("empty file", "", 0);
	file_case("one line, no newline", "hello", 5);
	file_case("one line with newline", "hello\n", 6);
	file_case("only newlines", "\n\n\n", 3);
	file_case("empty lines between", "a\n\nb\n\n", 6);
	file_case("no final newline", "first\nsecond\nthird", 18);
	file_case("one character", "x", 1);
	file_case("one newline", "\n", 1);
	memset(big, 'z', sizeof(big) - 1);
	big[50000] = '\n';
	file_case("100000 bytes, one newline in the middle", big, sizeof(big) - 1);
	for (int i = 0; i < 2000; i++)
		n += (size_t)snprintf(many + n, sizeof(many) - n, "%d\n", i * 7919 % 100000);
	file_case("2000 short lines", many, n);
	pipe_case("pipe", "from\na pipe\n");
	errors();
#ifdef BONUS
	interleaved();
#endif
	printf("BUFFER_SIZE=%d%s: %d/%d checks passed\n", BUFFER_SIZE,
#ifdef BONUS
		" (bonus)",
#else
		"",
#endif
		g_pass, g_pass + g_fail);
	return (g_fail != 0);
}
