# The image: nginx and the API side by side, as on the server (deploy/). It holds the
# binaries and the page make has just built (make docker), nothing is compiled here, so that
# it holds the same files as the archives (make package).
# No RUN: it would be emulated for the other processor.
FROM gcr.io/distroless/static-debian13 AS system

FROM nginxinc/nginx-unprivileged:1.30-alpine-slim
ARG TARGETARCH

# What Go needs of the system, missing from Alpine: the authorities (HTTPS), the time zones.
COPY --from=system /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=system /usr/share/zoneinfo /usr/share/zoneinfo

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/start.sh /usr/local/bin/start
COPY build/linux-$TARGETARCH/ /usr/local/bin/
COPY ui/dist/ /usr/share/nginx/html/

# The API: for this container's nginx only. The list of towns, if any, is in /data.
# The photos' thumbnails are made again at each start: in /tmp, not kept.
ENV QUARANTE_ADDR=127.0.0.1:8081 \
    QUARANTE_DATA=/data \
    QUARANTE_CACHE=/tmp/quarante-cache

# Not root. /data: all there is to keep; the volume takes this folder's owner.
USER 65532:65532
WORKDIR /data
EXPOSE 8080
# nginx's image stops with SIGQUIT, which start.sh does not expect.
STOPSIGNAL SIGTERM
ENTRYPOINT ["sh", "/usr/local/bin/start"]
