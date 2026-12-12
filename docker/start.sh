#!/bin/sh
# The image's two programs, the API and nginx. When one stops, so does the container: Docker
# starts both again (--restart), rather than leave half a site.
quarante &
api=$!
nginx -g 'daemon off;' &
web=$!

stop() {
	kill "$api" "$web" 2> /dev/null
	wait "$api" "$web"
	exit "$1"
}
trap 'stop 0' TERM INT

# The sleep in the background: a signal is then heard at once.
while kill -0 "$api" 2> /dev/null && kill -0 "$web" 2> /dev/null; do
	sleep 1 &
	wait $!
done
echo "start: the API or nginx has stopped, so does the container" >&2
stop 1
