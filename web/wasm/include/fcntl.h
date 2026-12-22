/* Stand-in header for the browser build; the playground never opens real files. */
#ifndef FCNTL_H
# define FCNTL_H
# define O_RDONLY 0
int	open(const char *path, int flags, ...);
#endif
