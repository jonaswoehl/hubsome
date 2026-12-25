# syntax=docker/dockerfile:1

ARG NODE_VERSION=24.16.0

# ----------
# an additional theme for the image (optional): the source of a theme repository as build context "theme",
# e.g. given by the compose file of the theme. empty unless given
# ----------
FROM scratch AS theme

# ----------
# build: compiles the typescript source to app/dist
# ----------
FROM node:${NODE_VERSION}-trixie-slim AS build
WORKDIR /build/hubsome
# chromium comes from the system packages of the runtime image
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig*.json ./
COPY app ./app
RUN npm run build

# ----------
# the additional theme, built next to the hubsome source (which its types refer to as ../hubsome) with
# npm run build into its dist directory - the theme is named after its package
# ----------
FROM build AS theme-build
WORKDIR /build/theme
COPY --from=theme . .
RUN mkdir -p /themes \
    && if [ -f package.json ]; then \
        if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi \
        && npm run build \
        && cp -R dist "/themes/$(node -p 'require("./package.json").name')"; \
    fi

# ----------
# the dependencies of the runtime
# ----------
FROM build AS dependencies
RUN npm prune --omit=dev --no-audit --no-fund

# ----------
# runtime
# ----------
FROM node:${NODE_VERSION}-trixie-slim
# chromium (and fonts) for the pdf generation with puppeteer, tini as init process
RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-noto-color-emoji tini \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    APP_PORT_HTTPS=3000 \
    APP_PORT_HTTP=3001 \
    APP_THEME=default-theme \
    # marks the official image - the anonymous heartbeat tells it apart from other containers, see
    # app/src/scripts/core/telemetry.ts
    HUBSOME_IMAGE=true
WORKDIR /app
# the license travels with every copy of hubsome, the image included
COPY --chown=node:node package.json LICENSE.md ./
COPY --from=dependencies --chown=node:node /build/hubsome/node_modules ./node_modules
# owned by the app user: the boot writes the minified client scripts next to the compiled ones
COPY --from=build --chown=node:node /build/hubsome/app/dist ./app/dist
# the themes of the image are copied into the content volume by the entrypoint
COPY --chown=node:node content/themes/default-theme ./defaults/themes/default-theme
COPY --from=theme-build --chown=node:node /themes/ ./defaults/themes/
COPY --chmod=755 docker/entrypoint.sh /usr/local/bin/hubsome-entrypoint
# created in the image so a new volume takes over its owner
RUN mkdir -p content && chown node:node content
USER node
# themes, media, files, backups and the certificate
VOLUME /app/content
EXPOSE 3000 3001
ENTRYPOINT ["tini", "--", "hubsome-entrypoint"]
CMD ["node", "app/dist/index.js"]
