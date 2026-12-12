# mk/docker.mk -- the Docker image: nginx and the API side by side, with the same binaries and
# page as the archives (make package).
# Copied from the INSTALL repository by make mk-update: change it there, not here.
# Included after deploy.mk.
#
# The project has a Dockerfile, which copies build/linux-$TARGETARCH/, ui/dist/ and docker/
# (nginx.conf, start.sh), listens on 8080 and keeps its data in /data. Without one, CI skips
# all of this: the Dockerfile alone says whether the project has an image.
#
# Optional, before the include:
#   DOCKER_ENV   := X_ADMIN_PASSWORD=…      the settings it is started with here
#   DOCKER_PORT  := 8090                    its port here (none: a free one, that Docker picks)
#   DOCKER_ARCHS := amd64 arm64             the processors of the published image
#   CHECK_URLS   := /=200 /api/health=200   what make test-docker wants (server.mk's)

DOCKER_ENV   := $(call default,DOCKER_ENV,)
DOCKER_PORT  := $(call default,DOCKER_PORT,)
DOCKER_ARCHS := $(call default,DOCKER_ARCHS,amd64 arm64)

# ghcr.io/<owner>/<repository>: GitHub's registry, named after the repository.
DOCKER_IMAGE := $(call default,DOCKER_IMAGE,ghcr.io/$(shell git remote get-url origin 2>/dev/null | sed -E 's|\.git$$||; s|.*[:/]([^/]+/[^/]+)$$|\1|' | tr 'A-Z' 'a-z'))

# The one built here. Never the published one's name: it would take its place on this
# machine, and nobody could tell which of the two runs.
DOCKER_LOCAL := $(APP)-local

# The source links the image to its repository on GitHub.
DOCKER_LABELS = --label org.opencontainers.image.source=https://github.com/$(DOCKER_IMAGE:ghcr.io/%=%) \
	--label org.opencontainers.image.revision=$(GIT_SHA)$(GIT_DIRTY) \
	--label org.opencontainers.image.version=$(VERSION)

##@ Docker

.PHONY: docker
docker: ui ## the image, for this machine's processor: <app>-local, never mistaken for the published one
	@arch=$$(docker version --format '{{.Server.Arch}}') || $(call fail,Docker does not answer: is it started?); \
	$(MAKE) --no-print-directory build-linux-go ARCH=$$arch && \
	$(SAY_STEP) "Image $(DOCKER_LOCAL) ($$arch)" && \
	docker build --quiet $(DOCKER_LABELS) -t $(DOCKER_LOCAL) . > /dev/null
	$(call ok,$(DOCKER_LOCAL))

# The one built here, or a published one with VERSION. Each has its container and its
# data, both named after it.
DOCKER_RUN  = $(if $(filter dev,$(VERSION)),$(DOCKER_LOCAL),$(DOCKER_IMAGE):$(VERSION))
DOCKER_NAME = $(if $(filter dev,$(VERSION)),$(DOCKER_LOCAL),$(APP)-$(VERSION))

# In the background, then its logs: the port is known once it has started. Ctrl+C stops it,
# not a failure. Without --rm: one that stops at once still has its logs to show; what an
# interrupted run left behind is removed first, never a container that runs.
# The logs in the background too: the shell hears Ctrl+C at once, whatever docker does of it.
.PHONY: docker-run
docker-run: $(if $(filter dev,$(VERSION)),docker,docker-pull) ## the image built and started, or a published one [VERSION=latest, v1.0.0], on a free port [DOCKER_PORT=8090] (Ctrl+C stops it, its data stays)
	@docker rm $(DOCKER_NAME) > /dev/null 2>&1 || true
	@! docker container inspect $(DOCKER_NAME) > /dev/null 2>&1 || $(call fail,$(DOCKER_NAME) already runs: docker stop $(DOCKER_NAME))
	@trap 'exit 0' INT TERM HUP; \
	trap 'trap "" INT TERM HUP; docker stop $(DOCKER_NAME) > /dev/null 2>&1; docker rm $(DOCKER_NAME) > /dev/null 2>&1' EXIT; \
	docker run --detach --name $(DOCKER_NAME) --publish 127.0.0.1:$(DOCKER_PORT):8080 --volume $(DOCKER_NAME):/data $(DOCKER_ENV:%=--env %) $(DOCKER_RUN) > /dev/null || exit 1; \
	if address=$$(docker port $(DOCKER_NAME) 8080 2> /dev/null); then \
		echo; $(SAY_OK) "$(DOCKER_RUN): http://localhost:$${address##*:}"; echo "  Ctrl+C stops it"; echo; fi; \
	docker logs --follow $(DOCKER_NAME) & wait $$!; \
	$(call fail,The container has stopped on its own)

.PHONY: docker-pull
docker-pull:
	$(call step,Published image $(DOCKER_IMAGE):$(VERSION))
	@docker pull --quiet $(DOCKER_IMAGE):$(VERSION) || $(call fail,Not found -- or private: docker login ghcr.io first)

# The security headers are written twice, for the server and for the image: never different.
.PHONY: docker-headers
docker-headers:
	@test ! -f docker/nginx.conf || test ! -f deploy/$(APP).nginx || \
		[ "$$(sed -n 's/^ *add_header/add_header/p' docker/nginx.conf | sort)" = "$$(sed -n 's/^ *add_header/add_header/p' deploy/$(APP).nginx | sort)" ] || \
		$(call fail,The add_header lines of docker/nginx.conf and deploy/$(APP).nginx differ)

# Always on a free port, beside a docker-run or another project's. The container and its data
# go at the end.
.PHONY: test-docker
test-docker: docker-headers docker ## the image started, then its addresses checked (CHECK_URLS)
	@id=$$(docker run --detach --read-only --tmpfs /tmp --volume /data --publish 127.0.0.1::8080 $(DOCKER_ENV:%=--env %) $(DOCKER_LOCAL)) || exit 1; \
	trap 'docker rm --force --volumes $$id > /dev/null' EXIT; trap 'exit 1' INT TERM HUP; \
	address=$$(docker port $$id 8080 2> /dev/null) || { docker logs $$id; $(call fail,The container has stopped on its own); }; \
	for check in $(CHECK_URLS); do \
		url=$${check%=*}; want=$${check##*=}; \
		got=$$(curl -s -o /dev/null -w '%{http_code}' --retry 10 --retry-delay 1 --retry-all-errors "http://$$address$$url"); \
		[ "$$got" = "$$want" ] || { docker logs $$id; $(SAY_FAIL) "$$url: $$got instead of $$want"; exit 1; }; \
		echo "    $$url → $$got"; done
	$(call ok,The image answers)

# CI's (.github/workflows/docker.yml), logged in to the registry. One image for all the
# processors: nothing runs in the Dockerfile, so nothing is emulated.
.PHONY: docker-push
docker-push: ui ## the image of every processor (DOCKER_ARCHS), published [VERSION=v1.0.0]
	@for arch in $(DOCKER_ARCHS); do $(MAKE) --no-print-directory build-linux-go ARCH=$$arch || exit 1; done
	$(call step,$(DOCKER_IMAGE):$(VERSION))
	@docker buildx inspect $(APP) > /dev/null 2>&1 || docker buildx create --name $(APP) > /dev/null
	@docker buildx build --builder $(APP) --platform $(shell echo $(DOCKER_ARCHS:%=linux/%) | tr ' ' ',') \
		$(DOCKER_LABELS) -t $(DOCKER_IMAGE):$(VERSION) --push .
