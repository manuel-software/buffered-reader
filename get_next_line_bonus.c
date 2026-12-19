/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   get_next_line_bonus.c                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: manuel <mlrcbsousa@gmail.com>              +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2021/03/19 22:50:16 by manuel            #+#    #+#             */
/*   Updated: 2021/03/25 23:43:26 by manuel           ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

#include "get_next_line_bonus.h"

int	gnl_file(int fd, char **str, char *buf)
{
	ssize_t	size;
	char	*tmp;

	size = read(fd, buf, BUFFER_SIZE);
	if (size < 1)
		return (size);
	buf[size] = '\0';
	if (!str[fd])
		str[fd] = ft_strdup(buf);
	else
	{
		tmp = ft_strjoin(str[fd], buf);
		free(str[fd]);
		str[fd] = tmp;
	}
	if (!str[fd])
		return (-1);
	return (1);
}

/* Splits off one line. On allocation failure, frees the fd's buffer,
** sets *line to NULL and returns -1, so callers never get 1 with NULL */
int	gnl_set_line(int fd, char **str, char **line, char *end)
{
	char	*rest;

	rest = NULL;
	if (end)
	{
		*end = '\0';
		rest = ft_strdup(end + 1);
	}
	if (str[fd])
		*line = ft_strdup(str[fd]);
	else
		*line = ft_strdup("");
	free(str[fd]);
	str[fd] = rest;
	if (!*line || (end && !rest))
	{
		free(*line);
		*line = NULL;
		free(str[fd]);
		str[fd] = NULL;
		return (-1);
	}
	return (end != NULL);
}

/* Any failure frees what was buffered, so no stale data is left behind */
int	get_next_line(int fd, char **line)
{
	static char	*str[OPEN_MAX];
	int			status;
	char		*buf;

	if (!line || BUFFER_SIZE < 1 || fd < 0 || fd >= OPEN_MAX)
		return (-1);
	buf = (char *)malloc(sizeof(*buf) * (BUFFER_SIZE + 1));
	status = -1;
	if (buf)
		status = 1;
	while (buf && !ft_strchr(str[fd], '\n') && status == 1)
		status = gnl_file(fd, str, buf);
	free(buf);
	if (status != -1)
		return (gnl_set_line(fd, str, line, ft_strchr(str[fd], '\n')));
	free(str[fd]);
	str[fd] = NULL;
	return (-1);
}
