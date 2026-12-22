CC			= cc
CFLAGS		= -Wall -Wextra -Werror
BUFFER_SIZE	?= 32
SANITIZE	= -g -fsanitize=address,undefined -fno-sanitize-recover=undefined
SIZES		= 1 3 32 4096 1000000

SRCS		= get_next_line.c get_next_line_utils.c
BONUS_SRCS	= get_next_line_bonus.c get_next_line_utils_bonus.c

all:		gnl_cat  ## build ./gnl_cat, a line-numbering cat built on the reader

gnl_cat:	examples/cat.c ${SRCS} get_next_line.h
			${CC} ${CFLAGS} -D BUFFER_SIZE=${BUFFER_SIZE} -I. examples/cat.c ${SRCS} -o $@

test:		## line tests and malloc-failure tests for every BUFFER_SIZE in SIZES, mandatory and bonus, under ASan and UBSan
			@for b in ${SIZES}; do \
				${CC} ${CFLAGS} ${SANITIZE} -D BUFFER_SIZE=$$b -I. tests/test.c ${SRCS} -o tests/run && ./tests/run || exit 1; \
				${CC} ${CFLAGS} ${SANITIZE} -D BUFFER_SIZE=$$b -DBONUS -I. tests/test.c ${BONUS_SRCS} -o tests/run && ./tests/run || exit 1; \
				${CC} ${CFLAGS} ${SANITIZE} -D BUFFER_SIZE=$$b -Wl,--wrap=malloc -I. tests/regression.c ${SRCS} -o tests/regression && ./tests/regression || exit 1; \
				${CC} ${CFLAGS} ${SANITIZE} -D BUFFER_SIZE=$$b -DBONUS -Wl,--wrap=malloc -I. tests/regression.c ${BONUS_SRCS} -o tests/regression && ./tests/regression || exit 1; \
			done

style:		## strict C style check
			norminette get_next_line*.c get_next_line*.h

web:		## browser playground: the C compiled to WebAssembly (needs clang)
			cd web && npm ci && npm run build

docs:		web  ## docs site in site/ (playground at /demo/)
			cd website && npm ci && npm run build
			rm -rf site && cp -r website/out site

docs-serve:	web  ## live-reload docs at http://localhost:3000
			cd website && npm ci && npm run dev

e2e:		docs  ## Playwright on the built site (SITE_URL=... for the live one)
			cd web && npx playwright test

clean:
			rm -f tests/run tests/regression

fclean:		clean
			rm -f gnl_cat
			rm -rf site

re:			fclean all

help:		## list targets
			@grep -E '^[a-z0-9-]+:.*##' Makefile | sed 's/:.*##/\t/' | expand -t 14

.PHONY:		all test style web docs docs-serve e2e clean fclean re help
