/* Regression tests: fd bounds, plain reads, and every malloc failing in turn.
** Build: cc -fsanitize=address -D BUFFER_SIZE=3 [-DBONUS] -Wl,--wrap=malloc
**        -I. tests/regression.c get_next_line[_bonus].c get_next_line_utils[_bonus].c */
#include <fcntl.h>
#include <stdio.h>
#include <string.h>
#ifdef BONUS
# include "get_next_line_bonus.h"
#else
# include "get_next_line.h"
#endif

void	*__real_malloc(size_t size);
static int	g_fail_at = -1;

/* Fails the g_fail_at-th call from now (0 = next), or never when negative */
void	*__wrap_malloc(size_t size)
{
	if (g_fail_at == 0)
	{
		g_fail_at = -1;
		return (NULL);
	}
	if (g_fail_at > 0)
		g_fail_at--;
	return (__real_malloc(size));
}

static int	g_fails = 0;

static void	expect(int ok, const char *what)
{
	printf("  %s  %s\n", ok ? "ok  " : "FAIL", what);
	g_fails += !ok;
}

/* Reads path to the end; returns 1 if every line matched want, or if the run
** stopped with -1 and a NULL line (allowed when a malloc failed) */
static int	read_all(const char *path, const char **want, int fail_at)
{
	int		fd;
	int		status;
	char	*line;
	int		i;
	int		ok;

	fd = open(path, O_RDONLY);
	g_fail_at = fail_at;
	ok = 1;
	i = 0;
	status = 1;
	while (status == 1)
	{
		line = (char *)1;
		status = get_next_line(fd, &line);
		if (status >= 0 && (!line || strcmp(line, want[i++]) != 0))
			ok = 0;
		if (status == -1 && fail_at < 0)
			ok = 0;
		if (status >= 0)
			free(line);
	}
	g_fail_at = -1;
	close(fd);
	return (ok);
}

int	main(void)
{
	const char	*want[] = {"first", "", "third line", "last", NULL};
	const char	*path = "/tmp/gnl_regression.txt";
	FILE		*f;
	char		*line;
	int			n;

	f = fopen(path, "w");
	fputs("first\n\nthird line\nlast", f);
	fclose(f);
	line = NULL;
	expect(get_next_line(-1, &line) == -1, "fd -1 is refused");
	expect(get_next_line(100000, &line) == -1, "fd 100000 is refused");
#ifdef OPEN_MAX
	expect(get_next_line(OPEN_MAX, &line) == -1, "fd OPEN_MAX is refused");
#endif
	expect(read_all(path, want, -1), "reads every line");
	n = 0;
	while (n < 40 && read_all(path, want, n))
		n++;
	expect(n == 40, "a failed malloc never returns 1 or 0 with a NULL line");
	return (g_fails != 0);
}
