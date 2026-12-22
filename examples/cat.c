/* gnl_cat: print each line of a file (or stdin) with its number, read with
 * get_next_line(). Usage: ./gnl_cat [file] */
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include "get_next_line.h"

int	main(int argc, char **argv)
{
	int		fd;
	int		ret;
	int		n;
	char	*line;

	fd = 0;
	if (argc > 1)
		fd = open(argv[1], O_RDONLY);
	if (fd < 0)
	{
		perror(argv[1]);
		return (1);
	}
	n = 0;
	ret = 1;
	while (ret == 1)
	{
		ret = get_next_line(fd, &line);
		if (ret == -1)
			break ;
		if (ret == 1 || *line)
			printf("%6d  %s\n", ++n, line);
		free(line);
	}
	if (fd)
		close(fd);
	return (ret == -1);
}
