FROM docker.io/denoland/deno:2.9.6

# The tests compare results with real git.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates git \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 1000 dev \
    && useradd --create-home --uid 1000 --gid dev --shell /bin/bash dev

USER dev
# In the home folder, which editors hand over to a user with another id.
ENV DENO_DIR=/home/dev/.cache/deno
RUN mkdir -p "$DENO_DIR"
WORKDIR /workspace
