/* Freestanding stand-in for the browser build: read() and write() go to JavaScript (see runtime.c). */
#ifndef UNISTD_H
# define UNISTD_H
# include <stddef.h>
typedef long	ssize_t;
ssize_t	read(int fd, void *buf, size_t n);
ssize_t	write(int fd, const void *buf, size_t n);
#endif
