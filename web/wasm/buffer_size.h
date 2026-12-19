/* Included before every source with -include: in the browser BUFFER_SIZE is a
 * variable the page sets, so one build covers every size. Natively it is a
 * -D BUFFER_SIZE=n constant, as the project expects. */
extern int	g_buffer_size;
#define BUFFER_SIZE g_buffer_size
