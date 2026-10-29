# System Setup

## Packages required for PDF generation

`apt install libasound2t64 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libdrm2 libexpat1 libgbm1 libglib2.0-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libudev1 libuuid1 libx11-6 libx11-xcb1 libxcb-dri3-0 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxkbcommon0 libxrandr2 libxrender1 libxshmfence1 libxss1 libxtst6`

## Docker

`compose.yml` runs hubsome with the default theme and its own postgres database:

```sh
git submodule update --init   # the default theme
docker compose up -d --build
```

Then open https://localhost:3000 (self-signed certificate) and complete the setup under `/@hubsome`.

- Configuration via the shell or a `.env` file next to `compose.yml`: `APP_URL`, `APP_NAME`, `APP_TIMEZONE`, `APP_PORT_HTTPS`, `APP_PORT_HTTP`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD` (set your own before the first start), `LOG_LEVEL`, `EVENT_RETENTION_DAYS`
- Themes, media, files, backups and the certificate are kept in the volume `content`, the database in the volume `postgres`
- The first start creates the certificate and the database tables. After an update of hubsome, changes to the tables are applied with `docker compose exec hubsome npm run database:sanitize` - `npm run database:check` lists what it would change beforehand, without changing anything
- Behind a reverse proxy, point it to the plain http port (3001) and set `APP_URL` to the public address
- The image runs natively on amd64 and arm64 (Apple Silicon), PDFs are generated with the chromium of the image
- A theme repository can build itself into the image: its source as the build context `theme` (`additional_contexts`), built with `npm run build` next to the hubsome source and named after its package. The recipe theme has a compose file doing so
- The themes of the image replace their copy in the volume on every start, themes uploaded via the backend are kept

## Database updates

On start, hubsome creates the core tables and columns that an update added, such as `voucher_redemption`
or `voucher.usage_limit`. Existing data stays unchanged. A new column that is required and has no default
is left out. `npm run database:check` lists it and any other changes, and `npm run database:sanitize`
applies them.
