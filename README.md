<p align="center">
    <img src="docs/assets/hubsome.svg" alt="hubsome" width="96" height="96">
</p>

# hubsome

hubsome is a platform for building web hubs: a backend with pages, posts, articles, members, businesses and custom
resources with fields of their own, an editor with cards, translations, a cart with orders, vouchers and
subscriptions through PayPal and Stripe, and PDF generation. A theme renders the website with Handlebars views and
reacts to the visitor with listeners; its extensions add hooks, resources, endpoints and cards.

Everything in it is reachable from the outside: an API for apps and integrations with keys whose rights are set per
resource, member tokens for apps that act as a member, an MCP server for AI agents, webhooks for what happens, AI
instances that connect language models to the backend, and a linkage that lets one instance read the resources of
another. It runs on your own server from a Docker image next to a PostgreSQL database.

<picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dashboard-dark.webp">
    <img src="docs/assets/dashboard-light.webp" alt="The dashboard of the hubsome backend">
</picture>

## Quick start

The compose file to copy, every environment variable and the notes on reverse proxies, keys and tags are in
[DOCKERHUB.md](DOCKERHUB.md). With it in a directory of its own, and a `.env` next to it that sets
`DATABASE_PASSWORD`:

```sh
docker compose up -d
```

The first start creates the certificate and the tables. Open `https://localhost:3000/@hubsome` (accept the
self-signed certificate) and run the setup: the address of the site, the administrator, the default mailbox and
the default language. The administrator then signs in with a login link sent by that mailbox.

## Documentation

- [docs/operations.md](docs/operations.md): running an instance - installing, the setup, the backend, the settings,
  users, mailboxes, backups, import and export, events, updating, the boot, health and where the data is.
- [docs/content.md](docs/content.md): the content model - pages, posts, collections, tags, navigations,
  variables, files and media, the editor, templates, custom resources, languages, search, the files for search
  engines and AI agents, private mode and the history.
- [docs/members.md](docs/members.md): members, businesses and memberships, signup and signin, password reset,
  two-factor authentication, sessions and devices, policies, share links and the mails to members.
- [docs/member-access.md](docs/member-access.md): what members may read and write, through the member API and on
  the pages, and the tokens of apps.
- [docs/commerce.md](docs/commerce.md): articles, carts, orders, payment methods (PayPal, Stripe), vouchers,
  promotions, subscriptions and the payment webhook.
- [docs/roles.md](docs/roles.md): what a user of the backend may open and do - the components of a role.
- [docs/themes.md](docs/themes.md): building a theme - structure, views, the template context, listeners, the
  client and languages.
- [docs/helpers.md](docs/helpers.md): the Handlebars helpers of the views.
- [docs/extensions.md](docs/extensions.md): extensions of a theme - hooks, custom resources, endpoints, events,
  cards and member access rules.
- [docs/api.md](docs/api.md): the API for API keys - the endpoints of every resource, the administration and what
  keeps a key within its rights.
- [docs/mcp.md](docs/mcp.md): the MCP server for AI agents.
- [docs/ai.md](docs/ai.md): AI instances - connecting language models, the hooks for the backend and extensions,
  budgets and what is recorded of a call.
- [docs/integrations.md](docs/integrations.md): webhooks, scripts and cookies, linkage between instances.
- [docs/hooks.md](docs/hooks.md): every hook listeners and extensions can call - its signature, what it does,
  returns and throws, the event it records and, for the most used ones, an example. Generated from the code.
- [docs/utility.md](docs/utility.md): every member of the utility listeners and extensions are handed - the client,
  the session, the values, mail, rendering and what an extension registers, with its signature, where it is
  available and what it returns and throws. Generated from the code.
- [docs/types.md](docs/types.md): the types of `@hubsome/types` the hooks take and return, with their declarations.
  Generated from the code.
- [docs/resources.md](docs/resources.md): every resource in one place - its fields, its place in the backend, the
  API, hooks and events, and whether themes and members reach it. Generated from the code.
- [docs/secrets.md](docs/secrets.md): the keys secrets are encrypted and sessions are signed with, backups and
  their keys, rotating a key and migrating an instance from before the keyring.
- [DOCKERHUB.md](DOCKERHUB.md): the Docker image - compose file, every environment variable, reverse proxy, keys,
  updates and tags.
- [CHANGELOG.md](CHANGELOG.md): what changed in every version.
- [DESIGN.md](DESIGN.md): the design tokens of the backend.
- [LICENSE.md](LICENSE.md): the MIT License hubsome is released under.

## Building from source

```sh
git clone https://github.com/jonaswoehl/hubsome.git
cd hubsome
docker compose up -d --build
```

The compose file of the repository builds the image from the source, with the default theme
(`content/themes/default-theme`), next to its own PostgreSQL. To contribute, open an issue or a pull request on
[GitHub](https://github.com/jonaswoehl/hubsome).

The dependencies are kept up to date by [Renovate](https://docs.renovatebot.com) ([renovate.json](renovate.json)):
minor and patch updates of the packages, the images and the version of node come together in one merge request a
week and are merged once the build and the tests pass, security fixes right away; a major update comes on its own and
is merged by hand. A new major of PostgreSQL is never proposed, as it needs a dump and a restore.

## Running without Docker

Node 22.13 or newer, PostgreSQL, and a chromium for the PDF generation (set `PUPPETEER_EXECUTABLE_PATH`, or install
the libraries chromium needs: `libasound2t64 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 libc6 libcairo2 libcups2
libdbus-1-3 libdrm2 libexpat1 libgbm1 libglib2.0-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6
libudev1 libuuid1 libx11-6 libx11-xcb1 libxcb-dri3-0 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6
libxfixes3 libxi6 libxkbcommon0 libxrandr2 libxrender1 libxshmfence1 libxss1 libxtst6`). The variables of
DOCKERHUB.md go into a `.env` file or the shell; `npm run build`, `npm run database:prepare`, `npm start`.

**Tests**, after a build: `npm test` needs nothing else. `npm run test:e2e` runs the shop, the webhooks of Stripe and the
backend in a browser - on a database of its own on the configured server, `hubsome_test` (`TEST_DATABASE_NAME`), which is
**dropped and created anew each time**. Every file of tests runs on a fresh copy of it, `hubsome_test_run`, dropped and
created anew as well. The test email of a template goes to a small SMTP server of the tests on port 4325
(`TEST_PORT_SMTP`).

## Updating

```sh
docker compose pull && docker compose up -d
```

The start adds the tables, columns and settings of the new version. What it leaves to you is listed by
`docker compose exec hubsome npm run database:check` and applied by `npm run database:sanitize`. From 0.24 or
before, run `npm run migrate:secret` once. Details in [docs/operations.md](docs/operations.md#updating).

## License

hubsome is released under the [MIT License](LICENSE.md): you may use, copy, change, merge, publish, distribute,
sublicense and sell it, also commercially, as long as the copyright notice and the license text stay with every copy
or substantial part of it. It comes without any warranty.

The packages hubsome depends on (`package.json`) keep their own licenses; the Docker image carries them in
`node_modules`.
