# hubsome

An extendable and linkable platform for building web hubs (https://hubsome.dev): a backend with pages, posts,
articles, members and custom resources with their own fields, themes and extensions, translations, an API for apps
and integrations, and PDF generation. This image runs it on your own server, with the default theme.

It needs a **PostgreSQL** database next to it, so the easiest way is Docker Compose.

## Quick start

Create a directory with this `compose.yml`:

```yaml
name: hubsome

services:
  hubsome:
    image: jonaswoehl/hubsome:latest
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
    environment:
      APP_URL: ${APP_URL:-https://localhost}
      APP_NAME: hubsome
      APP_TIMEZONE: Europe/Berlin
      DATABASE_HOST: postgres
      DATABASE_NAME: hubsome
      DATABASE_USER: hubsome
      DATABASE_PASSWORD: ${DATABASE_PASSWORD:?set DATABASE_PASSWORD in the .env file}
    ports:
      - "3000:3000"   # https, self-signed certificate
      - "3001:3001"   # plain http - only for a reverse proxy, the browser needs https
    volumes:
      - content:/app/content
    shm_size: 256mb   # chromium needs it for the pdf generation

  postgres:
    image: postgres:18.1-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: hubsome
      POSTGRES_USER: hubsome
      POSTGRES_PASSWORD: ${DATABASE_PASSWORD:?set DATABASE_PASSWORD in the .env file}
    volumes:
      - postgres:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U hubsome -d hubsome"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  content:
  postgres:
```

Put a `.env` file next to it:

```sh
DATABASE_PASSWORD=a-long-random-password
```

Then start it:

```sh
docker compose up -d
```

Open https://localhost:3000/@hubsome (accept the self-signed certificate) and run the setup. It creates the admin
account and activates the theme of `APP_THEME`.

**hubsome needs https.** The browser only offers some of what it uses (e.g. `crypto.randomUUID`, passkeys) on a
secure page: https, or `http://localhost`. Opened through plain http under an IP address or a domain, e.g.
`http://192.168.1.10:3001`, neither the setup nor the backend work. Use `https://<address>:3000` with the
self-signed certificate (passkeys do not work there, browsers refuse them on a page with a certificate error), or a
reverse proxy with a real certificate.

## Configuration

**App**

| Variable | Default | What it does |
|---|---|---|
| `APP_URL` | `https://localhost` | The address the browser opens - https, with its port unless it is 443 (e.g. `https://localhost:3050`). The instance loads its scripts, styles and fonts from it. It is stored on the first start, when the database is created - changing the variable later has no effect on it: change the address in the setup or, once the setup is complete, in the backend |
| `APP_NAME` | `hubsome` | The name of the instance |
| `APP_THEME` | `default-theme` (set by the image) | The theme the setup activates - a directory in `/app/content/themes`. The default theme is part of the image. After the setup, themes are switched in the backend |
| `APP_TIMEZONE` | the time zone of the container | The time zone dates are shown in until the browser reported its own |
| `APP_PORT_HTTPS` / `APP_PORT_HTTP` | `3000` / `3001` | The ports inside the container. The image exposes 3000 and 3001 - change the published ports in `ports` instead |
| `APP_BODY_LIMIT` | `50mb` | The largest body a request may send, e.g. an upload or an import through the API |
| `APP_TRUST_PROXY` | `false` | Whom the instance believes the address of a request from `X-Forwarded-For`: the number of reverse proxies in front of it, `true` for every one, `false` for none, or addresses such as `loopback`. Behind a reverse proxy, set `1` - otherwise every request seems to come from the proxy, and all visitors share the limits of the signin and the API. Never set it without a proxy: a client could claim any address and get around those limits |
| `APP_SECRET` | none | The key the secrets in the database are encrypted with (passwords of mailboxes, keys of payment providers and webhooks, the authenticator seeds) and the sessions are signed with - at least 32 characters, e.g. `openssl rand -base64 32`. Without it, the instance creates a key in `/app/content/secret` on its first start. Lose it, and those secrets are lost - see "Keys" below |
| `APP_SECRET_PREVIOUS` | none | Former values of `APP_SECRET`, comma separated - to read what they encrypted after a rotation |
| `PASSWORD_LENGTH_MIN` | `8` | The shortest password that may be set - in the backend, the profile and a reset |
| `LOG_LEVEL` | `quiet` | `debug` logs the lookups of the cache that found nothing. The requests are not logged |
| `EVENT_RETENTION_DAYS` | `31` | How long the history of changes and the log of webhook deliveries are kept. At least `31`, a lower value is raised to it - the budgets of the AI instances are counted from the events of the calendar month. `0` keeps them forever |
| `REVISION_LIMIT` | `50` | How many versions of a page, a post, a template and an item of a custom resource that keeps them are kept each. `0` keeps none |
| `APP_HOT_RELOAD` | `false` | `true` while a theme is developed: the open pages of the website follow a change of its files - a stylesheet is swapped, a view or a script reloads the page. Leave it off in production |
| `APP_CLUSTER` | `false` | `true` when several instances run on one database: a change of one reaches the others. They need sticky sessions and a shared `/app/content` |
| `ASSET_CACHE` | `31536000` (a year) | How many seconds the browser keeps the stylesheets, scripts, fonts and images of the backend and the theme without asking again. Their addresses carry a hash of their content, so a changed file is loaded right away anyway. `0` turns this off: every asset is asked for again on every page |

**Database**

| Variable | Default | What it does |
|---|---|---|
| `DATABASE_HOST` / `DATABASE_PORT` | `127.0.0.1` / `5432` | Where postgres runs |
| `DATABASE_NAME` / `DATABASE_USER` / `DATABASE_PASSWORD` | `hubsome` / `root` / empty | The database and its credentials. The database is created on the first start if it does not exist |
| `DATABASE_SSL` | none | `require` encrypts the connection without checking the certificate, `verify` checks it as well - for a managed postgres that asks for SSL |
| `DATABASE_POOL_SIZE` | `5` | How many connections the instance keeps to postgres at most |
| `DATABASE_WAIT_TIMEOUT` | `60` | How many seconds the start waits for postgres to accept connections, e.g. while its container starts |

**API**

| Variable | Default | What it does |
|---|---|---|
| `API_DEFAULT_WINDOW` | `60000` | The window of the rate limit, in milliseconds |
| `API_DEFAULT_REQUEST_PER_WINDOW` | `20` | Requests per window of an API key without a limit of its own, and of a request without a key |
| `API_MEMBER_REQUEST_PER_WINDOW` | `300` | Requests per window of each member token (the apps sync in bursts) |

**Build and runtime**

| Variable | Default | What it does |
|---|---|---|
| `NODE_ENV` | `production` (set by the image) | In production, templates are cached and the client scripts are minified |
| `TELEMETRY` | `true` | Once a day the instance tells hubsome.dev anonymously that it runs, see "Anonymous heartbeat" below. `false` switches it off |
| `MINIFY` | `true` in production, `false` otherwise | Minifies the client scripts, the stylesheets and scripts of the backend and those of a theme that asks for it (`setting.asset.minify` of its `config.json`). `true` or `false` decides, also in production |

## Good to know

- **Reverse proxy:** for a real domain, put Caddy, Traefik or nginx in front, let it handle https,
  forward to port 3001 and set `APP_URL` (the public https address) and `APP_TRUST_PROXY=1`. Then publish the ports
  on the host only (`127.0.0.1:3001:3001`) - or not at all, when the proxy reaches the container through a Docker
  network - so nobody reaches the instance past the proxy. The proxy has to pass websockets on, which Caddy and
  Traefik do by default. Alternatively, put your own `key.pem` and `cert.pem` into
  `/app/content/certificates` and leave `APP_TRUST_PROXY` unset, as no proxy is in front then.
- **Data:** `/app/content` holds themes, media, files, backups, the keys and the certificate. Keep it and the postgres data
  as volumes.
- **Themes:** the themes of the image replace their copy in the volume on every start, so an update brings their
  new version. Themes uploaded in the backend are kept.
- **Keys:** the instance encrypts secrets with a key of its own - `APP_SECRET`, or the key in `/app/content/secret`,
  which lives in the content volume. Keep it along with your backups: a backup names the keys it needs, but does
  not hold them. To restore a backup on another instance, download it in the backend with "Download with keys" and
  a passphrase - the keys come along, encrypted with it. The backup plan (Backups → Backup plan) does the same with
  its passphrase for every backup it copies to S3, Google Drive, FTP or SFTP, so the keys are not only on this server.
  Former keys stay in `/app/content/secret`, so a backup of this instance can always be restored on it.
- **Rotating the key:** `docker compose exec hubsome npm run secret:rotate` creates a new key and encrypts every
  secret with it, then restart the instance - nobody is signed out. With `APP_SECRET`, set the new value and the former one as
  `APP_SECRET_PREVIOUS` first, then run it. Changing `APP_SECRET` without keeping the former one makes the secrets
  unreadable - they have to be entered again.
- **Updating from 0.24 or before:** behind a reverse proxy, set `APP_TRUST_PROXY=1` - it is no longer the
  default. Then run `docker compose exec hubsome npm run migrate:secret` once after the update.
  It encrypts the secrets with the key of the instance (they were encrypted with a key that was the same for every
  instance before); until then, they can not be read. Everybody is signed out once.
- **Updates:** `docker compose pull && docker compose up -d`. Your data stays: new tables and columns are created
  on the start. Other changes to the tables are applied with `docker compose exec hubsome npm run database:sanitize`,
  and `npm run database:check` lists them beforehand, without changing anything.
- **Anonymous heartbeat:** about once a day the instance sends a POST to
  `https://hubsome.dev/api/telemetry/heartbeat`, so the maintainer knows how many instances there are and which
  versions they run. It holds:
  - a random id, created on the first heartbeat and kept in the setting `core.status.telemetry`. It is not derived
    from the address or anything else of the instance
  - the versions of hubsome and Node, the major version of PostgreSQL, how hubsome runs (this image, another
    container or from source), the processor architecture, and whether the setup is complete
  - the name and version of the theme only if the theme allows it in its `config.json` (`setting.telemetry`, meant
    for published themes) - otherwise just that a theme is active
  - whether AI, payment methods, memberships and webhooks are in use, and the types of the AI providers (e.g.
    `anthropic` - never their address, key or model)
  - the codes of the languages offered (e.g. `de`, `en`)
  - how many users, members, pages, posts, custom resources, extensions and languages there are (the counts,
    nothing of the items themselves)

  Nothing else: no address, no name, no email, no content. The website keeps no IP address with it. An instance
  that has not sent one for 30 days counts as inactive, after 180 days its entry is deleted.
  `TELEMETRY=false` switches it off: no id is created and nothing is sent. Whether it
  is on shows in `GET /api/status/instance` (`hubsome.telemetry`).
- **Tags:** `latest`, a minor version such as `0.24` (only patches) or an exact version such as `0.24.0`.
- **Platforms:** `linux/amd64` and `linux/arm64` (e.g. Apple Silicon). PDFs are generated with the chromium of the
  image.
- **License:** hubsome is released under the MIT License, see `/app/LICENSE.md` in the image or
  [LICENSE.md](https://github.com/jonaswoehl/hubsome/blob/main/LICENSE.md).
