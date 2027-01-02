# Operations

For the person who runs a hubsome instance and the administrator who works in its backend: installing, the setup,
the settings, users, mailboxes, backups, import and export, events, updating, the boot, health and where the data
is. Themes and extensions are in [themes.md](themes.md) and [extensions.md](extensions.md), the keys and encrypted
values in [secrets.md](secrets.md), webhooks, scripts, cookies and linkage in [integrations.md](integrations.md).
Every resource of the backend, with its fields, is listed in [resources.md](resources.md).

## Contents

- [Installing](#installing)
- [The setup](#the-setup)
- [The backend at a glance](#the-backend-at-a-glance)
- [Settings](#settings)
- [Users](#users)
- [Mailboxes and email](#mailboxes-and-email)
- [Backups](#backups)
- [Import and export](#import-and-export)
- [Background jobs](#background-jobs)
- [Events and history](#events-and-history)
- [Updating](#updating)
- [The boot](#the-boot)
- [Health and status](#health-and-status)
- [Content security policy](#content-security-policy)
- [Several instances](#several-instances)
- [Logging](#logging)
- [What is kept where](#what-is-kept-where)

## Installing

hubsome runs as a Docker image next to a PostgreSQL database. [DOCKERHUB.md](../DOCKERHUB.md) has the compose file
to copy, every environment variable with its default, and the notes on reverse proxies, keys and tags. In short:

```sh
docker compose up -d
```

Then open `https://localhost:3000/@hubsome` (self-signed certificate) and run the setup. Behind a reverse proxy,
forward to the plain http port (3001) and set `APP_URL` and `APP_TRUST_PROXY=1`.

From the source: `git clone https://github.com/jonaswoehl/hubsome.git`, then `docker compose up -d --build` builds
the image with the compose file of the repository.

Without Docker: Node 22.13 or newer, PostgreSQL, and a chromium for the PDF generation (the image installs the
`chromium` package and points `PUPPETEER_EXECUTABLE_PATH` at it). `npm run build` builds the app, `npm start` runs
it; the database is prepared with `npm run database:prepare` before the first start.

## The setup

An instance whose setup is not complete shows the setup under `/@hubsome` instead of the signin. Four steps, each
saved on its own; the first step not done yet is opened:

| Step | What is asked | What it does |
|---|---|---|
| 1 Address | Site name, protocol (https/http), domain | Prefilled from `APP_NAME` and `APP_URL`. It has to be confirmed, even unchanged. Stored as `setting.core.link.root` |
| 2 Administrator | First name, last name, email, gender | Creates the first user with the default role (Administrator, every area). Created once; afterwards the step only shows who was created |
| 3 Mailbox | Sender name, email address, server, port (465), user, password, TLS | The default mailbox. The connection is tested with the server before it is saved |
| 4 Default language | A locale | The first entry of `setting.core.language.available`. Prefilled, has to be confirmed |

Once every step is done the setup closes and offers the signin: the administrator asks for a login link, which the
mailbox of step 3 sends. A completed setup never opens again, as an open setup lets every visitor create a user.

The theme of `APP_THEME` is activated on the first boot, before the setup. Afterwards, themes are switched under
Settings → Theme.

## The backend at a glance

The backend lives under the namespace of the settings, `/@hubsome` by default.

- **Dashboard:** who is online (users, members, guests), pages and posts (live, drafts, last edited, share
  published), members (new in the period), active sessions; a chart of signins, signups, changes and publications
  of the last 7, 30 or 90 days (`?days=`) against the period before, as far as the events are kept; the pages and
  posts changed last; the latest events of every resource.
- **Sidebar:** Dashboard, Contents (pages, posts, custom resources of the group), Profiles (businesses, members,
  users), Catalog (articles, carts, orders, promotions, vouchers, subscriptions), Files, custom resources without a
  group, AI assistant, Settings. What a user sees depends on the components of their role, see
  [roles.md](roles.md). The footer links to the profile of the user.
- **Settings:** an index of every administrative resource (navigation, collections, countries, translations,
  cookies, scripts, API keys, webhooks, payment methods, units, tax rates, resources, fields, variables,
  templates, tags, memberships, roles, policies, member access, mailboxes, AI instances, backups) and the three
  pages Core, Theme and System described below.

## Settings

Settings → Core has five tabs. Every card is saved on its own. The setting keys name what is stored, e.g. for
`GET /api/setting` ([api.md](api.md)).

**General**

| Card | Holds | Key |
|---|---|---|
| Company details | The business the instance belongs to | `setting.core.brand.business` |
| Graphics | Favicon and site cover (media of the settings) | - |
| Domain | Site name, protocol and domain (the root URL), the namespace of the backend | `setting.core.link.root`, `setting.core.link.backend.namespace` |
| Channels | The addresses of Facebook, LinkedIn and the website | `setting.core.social` |

**Language**

| Card | Holds | Key |
|---|---|---|
| Available languages | The countries whose locales the content is written in; the first one is the default | `setting.core.language.available` |
| Language in the address | `parameter`: the language is part of the path (`/de/page`); `session`: it follows the browser and can be switched by the session | `setting.core.language.method` |

**SEO & AI**

| Card | Holds | Key |
|---|---|---|
| Crawler directives | The rules of `robots.txt`: robot type (any name, with suggestions for search engines, AI search and AI training), allow and disallow paths | `setting.core.seo.robots.rules` |
| Feed of the posts | Whether `/feed.xml` and `/rss.xml` are served | `setting.core.seo.feed` |
| llms.txt | Whether `/llms.txt` is served (an index of the public pages, posts and entries in the default language), with a summary | `setting.core.seo.ai.llms` |
| ai-catalog.json | Whether `/.well-known/ai-catalog.json` is served, and whether it lists the MCP server | `setting.core.seo.ai.catalog` |

**Access & connections**

| Card | Holds | Key |
|---|---|---|
| Login permissions | Whether members may sign in on the website and users in the backend | `setting.core.access.frontend.member.active`, `setting.core.access.backend.user.active` |
| Sign-up | `disabled`, `approval` (manual) or `direct`; a domain list treated as exclude or allow-only, with or without subdomains; blocking addresses with a `+` tag and role addresses (`info@`, …) | `setting.core.access.frontend.member.signup` |
| Mails about a sign-up | The welcome mail, the mail when an account is activated and who is told about new sign-ups | `setting.core.access.frontend.member.mail` |
| Protection against injected scripts | The [content security policy](#content-security-policy) of the website and the backend, and what it blocked | `setting.core.security.csp` |
| Private access | Private mode with one or more passwords (stored encrypted), each with a description. The theme needs a `private` view | `setting.core.access.private` |
| Server | The instances this one reads data from (linkage), with their API key; Reload | `setting.core.linkage.server` |
| Client | The instances that read from this one, with the API key of this instance they use; the token is shown once | `setting.core.linkage.client` |

Linkage is described in [integrations.md](integrations.md#linkage-between-instances).

**Media & cache**

| Card | Holds | Key |
|---|---|---|
| Image sizes | The sizes every uploaded image is rendered in: name, width, height (`s` 200, `m` 800, `l` 2000 by default) | `setting.core.image.size` |
| Cache | Buttons that rebuild the cache of the files, the pages or the translations, e.g. after changes outside of the backend | - |

**Theme** (Settings → Theme)

| Tab | Holds | Key |
|---|---|---|
| Current theme | Name, version, author, license, views and layouts of the active theme; the mapping of internal tags to a view or layout; the options of the editor: prefix of the card classes, depth of nesting (3), basic styles of the cards (as the theme says, always, never); the cookie banner of hubsome (as the theme says, always, never), its heading, text and privacy policy | `setting.theme.view`, `setting.theme.editor`, `setting.theme.consent` |
| Manage themes | The installed themes, upload of a theme archive, Activate | - |

**System** (Settings → System), read-only: CPU load, RAM, heap, frontend requests per minute (Load); platform,
Node version, cores, disk, online since, app name, URLs, hubsome version and last source code change (Environment);
database name, number of records and storage (Database). The same data answers `GET /api/status/system`.

Stored, without a page in the backend:

- `setting.core.security`: session window (8 hours), API window (60 seconds), signin token window (2 hours), token
  length (32). Not yet: no backend editor; `PATCH /api/setting/:section` covers `access`, `article`, `backup`, `image`,
  `invoice`, `link`, `maintenance`, `order`, `router`, `seo` and `social` only.

With a page in the backend since: `setting.core.article.relationship` (System → Shop, see
[Commerce](commerce.md#variants-and-inheritance)), `setting.core.router` (System → Redirects) and
`setting.core.status.maintenance` (System → General), see [Content](content.md#private-mode-and-maintenance).

## Users

A user works in the backend. Users are managed under Profiles → Users; what they may open is decided by their one
role, see [roles.md](roles.md). Members, the accounts of the website, are in [members.md](members.md).

- **Creating:** gender, first name, last name, email, business, role. A user is created without a password and
  without an invitation: they sign in with a login link sent to their email. There is nothing else to send them.
- **Signing in:** the signin page of the backend takes the email address and an optional password. Without a
  password, a login link is sent by the default mailbox. Passkeys are offered as well ("Sign in with passkey").
  Signing in with a password asks for the second factor if one is set up.
- **Status:** an inactive user cannot sign in or reset their password. A session that is already signed in is not
  ended.
- **Two-factor:** the edit page shows whether a password and a second factor are set up, and resets the second
  factor ("Reset two-factor authentication") for a user who lost the authenticator and the recovery codes.
- **Duplicate:** a user can be duplicated from the list.

### The profile page

Every user, whatever their role, has a profile under `/@hubsome/me` with four tabs:

| Tab | What it offers |
|---|---|
| Overview | Name (editable), email (changed by whoever manages the users), role and the areas it opens, sessions, security status, sign out |
| Security | Password: set, change (with the current one) or remove. Two-factor authentication: set up, new recovery codes, remove. Passkeys: add with a name, delete |
| Sessions | The browsers signed in to the backend with this account, when and last activity. End one session, or every other one |
| Preferences | Language of the backend (automatic, German, English), color scheme (system, light, dark) |

### Two-factor authentication

A signin with a password can ask for the code of an authenticator app (TOTP: SHA-1, 6 digits, 30 seconds). It
guards every account that signs in with a password: users, members and the members of custom resources on the
member template. The login link, its code and passkeys are not affected.

- **Setting it up** (profile → Security): scan the QR code or type the key into the app, confirm with the first
  code. Ten recovery codes are shown once; each one signs in once instead of a code. New codes replace the old ones.
- **Signing in:** once the password fits, the code is asked for. The challenge lasts 5 minutes and allows 5 wrong
  codes; after 10 wrong codes within 15 minutes, the account takes no further code for that time.
- **Removing:** on the profile with the current password; by an administrator on the edit page of the user. Removing
  the password removes the second factor as well.
- The history of the account records `two_factor/enable` and `two_factor/disable`.

## Mailboxes and email

A mailbox is an SMTP account hubsome sends from (Settings → Mailboxes). There is no other transport.

| Field | What it is |
|---|---|
| Name, Description | For the backend only |
| Server, Port, User, Password | The SMTP server of the provider. The password is stored encrypted. The certificate of the server is not checked |
| TLS (`secure`) | Encrypted from the start (usually port 465). Without it, the connection is upgraded with STARTTLS if the server supports it (usually 587) |
| Email, Sender | The address and the name recipients see |
| Active | Only active mailboxes send. While the default mailbox is inactive, no email that relies on it is sent |
| Default | Sends every email that names no mailbox of its own. Only one mailbox is the default |

The default mailbox sends every email of hubsome: login links and codes, signup links, password resets. An
extension may name another mailbox when it sends through `context.email.send` ([extensions.md](extensions.md)).

**Templates.** The emails to members are templates of the kind Email under Settings → Templates, with the content
and the CSS of the theme (inlined into the HTML when "inline CSS" is on). They render with the context of the
frontend session that asked for the mail, plus:

| Template | Sent when | Variables |
|---|---|---|
| `signin` | A member asks for a login link | `signin.url`, `signin.code` (the 6-digit code for apps), `signin.token`, `signin.issuer` (the member, with `issuer.resource`) |
| `signup` | A member registers | `signup.url`, `signup.token`, `signup.issuer` |
| `password_reset` | A member asks for a new password | `password_reset.url`, `password_reset.token`, `password_reset.issuer` |
| `order_created`, `order_updated`, `order_cancelled` | To the buyer of an order: when it is created, its status changes, it is cancelled - see [commerce.md](commerce.md#order-mails) |
| layout `index` | The layout the templates render in. If the theme has an `email` layout, the signin, signup and reset mails use it |

What is fixed: the subjects of the member mails (English: "Your login link", "Complete your signup", "Reset your
password") and the plain text alternative. The emails to users of the backend (login link, password reset) are
fixed views of hubsome in the language of the user. An empty `signup` or `password_reset` template falls back to a
plain English text; an empty `signin` template is an error.

## Backups

Settings → Backups. A backup is a JSON file of the database.

- **In it:** every table, with the custom resources - pages, posts, members, settings, fields, templates, API keys
  (hashed tokens), encrypted values as they are stored, the stock held for open checkouts, the conversations of the users with the AI
  assistant - except the sessions and the
  schedule jobs and the background jobs (`schedule_job`, `background_job`, `background_task`), which hold for
  the moment only. Its meta names when it was made, the configuration of the app and the ids of the keys its encrypted
  values need.
- **Not in it:** media, files, themes, the certificate, the keys. Back up the `content` volume along with it.
- **Creating:** a name (the time by default), written to `content/backup/<name>.json` and listed under Files as a
  file of the kind backup. Records the event `backup.create`.
- **Download:** the file as it is, or "Download with keys" with a passphrase of at least 12 characters: the keys the
  backup needs come along, encrypted with the passphrase (which is not stored). This is the way to restore on
  another instance, or after the keys of this one were lost - see [secrets.md](secrets.md).
- **Restore** ("Restore backup" on the list): upload a backup file, then choose:

| Option | What it does |
|---|---|
| Default behavior | `merge` keeps the records that exist and inserts the ones of the backup; `overwrite` empties every chosen resource first (and deletes its fields) |
| Overwrite timestamps | Sets `created_at` and `updated_at` to now |
| Ignore unknown properties | Leaves out properties of fields the instance does not have, instead of creating the fields |
| Passphrase | Needed when the backup was downloaded with keys this instance lacks |
| Resources to import | Which resources of the backup are restored, with the count of their items |

A custom resource of the backup that this instance does not have is created with its fields. Every encrypted value
is encrypted again with the key of this instance afterwards, and the automatic migrations run again (see
[Updating](#updating)) - the backup may come from a version before it. A column that was renamed since is taken over
under its new name. A backup from before the keyring needs
`npm run migrate:secret` after the restore. The tables
`session`, `migration`, `schedule_job`, `background_job` and `background_task` are no part of a backup.

A restored record keeps who created and last changed it (`created_by`, `updated_by`), so authors, the rules for own
entries and the conversations with the AI assistant stay with their user or member. Someone this instance does not have
is shown as no longer existing, until they are restored as well. Only a custom resource the restore had to create names
`backup_restore`. The restore itself is recorded as the event `backup.restore`: who ran it and when, the date of the
backup, the options and how many records of each resource were inserted.

```mermaid
sequenceDiagram
    participant A as Instance A
    participant Admin
    participant B as Instance B
    Admin->>A: Download with keys, passphrase
    A-->>Admin: backup.json with wrapped keys
    Admin->>B: Restore backup: file, options, passphrase
    B->>B: unwrap keys, import them
    B->>B: create missing resources and fields
    B->>B: insert records (merge or overwrite)
    B->>B: encrypt values again with its own key
    B-->>Admin: items restored
```

**API.** An API key with admin rights and the resource `backup` switched on uses `GET /api/backup` (the uuids),
`GET /api/backup/:uuid`, `POST /api/backup` with `{ "name": "…" }` (optional) and `DELETE /api/backup/:uuid`.

### The plan of the backups

Backups → Backup plan (`setting.core.backup`) lets hubsome make backups on its own and copy them to other places.

- **When:** every day, week or month at a time of the instance (`APP_TIMEZONE`). A backup that was due while the instance
  was down is made after the start. A run that failed is not repeated before the next time of the plan. "Make a backup
  now" runs the plan at once, also when it is switched off. One backup is made at a time, on all instances together:
  "Make a backup now" is refused while one is being made, and a backup of the plan that is due then waits for it.
- **On the instance** the newest ones are kept ("Kept on this instance", 7). Only backups of the plan (`auto_…`) are deleted.
- **Media, files and themes** go to the targets as an archive next to the backup, if chosen - the directories `media`,
  `files` and `themes` of the `content` volume, not the keyring (`secret`), the certificate or `backup`.
- **The passphrase:** the backups at the targets carry the keys of the encrypted values, locked with it (stored encrypted
  in the plan). Without a passphrase a backup from a target can only be restored where the keys of this instance are
  (`content/secret` or `APP_SECRET`) - another instance refuses it, see [secrets.md](secrets.md#backups-and-keys).
  Keep the passphrase somewhere else as well.
- **When one fails**, the page says why and the users chosen in "Mail when a backup fails" get a mail at their email
  address, sent by the default mailbox (see [Mailboxes and email](#mailboxes-and-email)). Only users can be chosen, so
  add a person as a user first; a user who is switched off or deleted gets none. One target that fails does not stop
  the others.

| Target | What it needs |
|---|---|
| S3 | A bucket at AWS or a compatible storage (MinIO, Cloudflare R2, Hetzner, Wasabi, …): endpoint, region, bucket, access key and secret key. "Bucket in the path" for storages without a host per bucket, and for a bucket name with dots at AWS. Each file is sent in one request, so it may have 5 GB at most - mind the archive of the media |
| Google Drive | Either a **Google account**: an OAuth client of the type web application in the Google Cloud Console with the Drive API switched on and the address the page shows as redirect URI; save it, then "Connect with Google". hubsome sees only its own files (scope `drive.file`), so leave the folder empty - it keeps them in a folder "hubsome backups" it makes itself. Publish the app at Google - in testing the access ends after 7 days. A new client ID or client secret needs "Connect with Google" again. Or a **service account**: its key as JSON and a folder of a shared drive it may write to (it has no storage of its own, so a key without a folder is refused); "Remove the key of the service account" goes back to the Google account |
| FTP / SFTP | Protocol, server, user, password and directory. **FTP** with TLS (FTPS, the default) or without, which sends everything readable on the way. **SFTP** (over SSH, port 22) is always encrypted; it logs in with the password or with a private key (OpenSSH, PEM or PuTTY), whose passphrase is then the password - also when the server asks for the password as keyboard-interactive. "Key of the server" pins the server: its fingerprint (`ssh-keygen -lf`, `SHA256:…`) or its public key, e.g. a line of `ssh-keyscan -t ed25519 <host>`. Without it, any server is taken under the address; with it, a server with another key is refused and the error names its fingerprint. An address with `sftp://` chooses SFTP |

"Test" writes a small file, finds it and deletes it. The files are named `<host>_<date>_<time>.json` and
`…_content.tar.gz`, so several instances can share a target. "Kept there" deletes older ones of this instance only;
left empty, every backup stays there. The secrets are stored encrypted. To restore, download the JSON file and use
"Restore backup" with the passphrase; the archive is unpacked into the `content` volume, e.g.
`tar -xzf <host>_<date>_<time>_content.tar.gz -C /app/content`.

A restore with `overwrite` on another instance takes the plan along - its targets, their secrets and the address of the
instance (`setting.core.link`), which names the files at the targets. Switch the plan off or change its targets right
after, or that instance copies its backups to the same targets under the same name, and "Kept there" deletes the
backups of the instance the backup came from.

## Import and export

Every list of the backend imports from a file and exports the selected items.

**Import** (an `.xlsx` file, the first worksheet): the first row names the columns, every further row is one
item. A column is a property of the resource or the code of a field; other columns are ignored. Every header
carries its format in brackets - a header without one is refused:

| Header | Meaning |
|---|---|
| `title[format:html]` | Taken as it is |
| `content[format:md]` | Markdown, converted to HTML |
| `media[format:url,type:avatar]` | An address the image is downloaded from and stored as the avatar of the item |

A row with a `uuid` updates that item; a row with a `reference_number` updates the article or business with that
number. Any other row creates an item, so every required column has to be present. The import is validated first
and shown for confirmation, then created as a [background job](#background-jobs).

**Export:** format `xlsx`, `csv` or `json`; the properties to export; the text format of the texts (HTML as stored,
Markdown, plain text) and "as raw data" for the stored values instead of the ones of the cache.

## Background jobs

What takes longer runs as a background job: translating every missing term, SEO suggestions, an import, a backup made by
hand, a rebuilt cache, what follows on an upload (the versions of an image, unpacking a theme) and the background jobs
of extensions ([extensions.md](extensions.md#background-jobs)).

- The header of every page of the backend shows the progress of your own background jobs, and a message tells when one
  is over. The page can be left or closed.
- **Settings → System information → Background jobs** lists the background jobs of everybody with their errors, to
  cancel, to continue and to run the failed tasks again. A user without the component `setting_system` gets a page with
  their own from the header.
- **After a restart** a background job goes on where it stopped. The task that was interrupted runs again, the ones
  before do not.
- A background job is **paused** when nothing further would work, e.g. with a used up budget of the AI - "Continue" goes on.
- Background jobs that need the same thing run one after the other, e.g. those that ask the AI.
- The background jobs and what they gave are deleted 7 days after they ended.
- The transfer of a file itself needs the page: a page left before the upload is complete ends it. What follows does not.

They run in the process that serves the website. Waiting for the AI, the database or an image holds no visitor up; the
cache of the sessions is rebuilt in slices of some milliseconds, with requests answered in between.

## Events and history

hubsome records what happens to its resources: `resource`, `resource_uuid`, `event` (`create`, `update`,
`media/create`, `signin`, …), `source` (`core` or the extension), `data` (for an update the fields that changed,
with their values; secrets are replaced by `[redacted]`, values over 10000 characters are cut) and `created_by`.

Events feed the dashboard, the webhooks and the handlers of extensions ([integrations.md](integrations.md)) and
the budgets of the AI instances ([ai.md](ai.md)).

`EVENT_RETENTION_DAYS` says how long events, the log of the webhook deliveries and the conversations with the AI
assistant (counted from when they last went on) are kept: 31 by default and at
least 31 (a lower value is raised, as the AI budgets count the calendar month), `0` keeps them forever. The old ones
are deleted at 03:00 every day, in the time zone of the instance (`APP_TIMEZONE`).

Other schedule jobs that run on their own: expired tokens and sessions are cleared every minute, idle contexts and
counted signin attempts every 10 minutes.

Settings → System information → Schedule jobs lists the schedule jobs of hubsome (publications, open checkouts,
the retention of the events and the backup) above those of the extensions, with their next and last run.
The publications, the open checkouts and the retention can be run by hand there. The backup shows the times and the
last run of its plan; the housekeeping of tokens, sessions and attempts is not listed.

## Updating

```sh
docker compose pull && docker compose up -d
```

On start, hubsome prepares the database without touching existing data: it creates the tables, columns and
settings an update added (a setting with its defaults), renames the columns an update renamed (with their data,
also in the custom resources built on the table), grants the backend components an update added to the roles
that hold their neighbours, drops the columns an update gave up, and allows null again in the columns an update
no longer requires (a database created before keeps their NOT NULL otherwise, and e.g. a payment method without
a description could not be created there).
Three things it leaves to you, and says so in the log:

- a new column that is required and has no default,
- any other change to an existing table,
- a column no definition names (it is kept with its data, and delivered, e.g. by the API).

`docker compose exec hubsome npm run database:check` lists what is left, without changing anything;
`docker compose exec hubsome npm run database:sanitize` applies it.

### Migrations

What an update changes once in the data (e.g. the german names of the continents in english) is a migration: one
file each in `app/src/migrations`, `<yyyy-mm-dd>-<name>.ts`, listed in order in its `index.ts`. The table `migration`
keeps which ran, when and under which version.

- `auto`: runs on the next start, once - after the tables and columns an update added, before the columns it gave up
  are dropped. One that fails changes nothing (each runs in a transaction with its entry) and stops the start.
- `manual`: runs only through `docker compose exec hubsome npm run migrate <id>`, e.g. the move to the keyring
  (`npm run migrate:secret` is the same). `npm run migrate` lists every migration and whether it ran.
- A new database counts as having run every migration. A restored backup runs the automatic ones again, so each
  migration is safe to run twice - except those with `again: false`, which changed nothing a backup holds (e.g. the
  name of a table that is left out of it).
- Migrations are deleted again: with a major version, the files up to one migration go, and `migrationFloor` of
  `index.ts` names it. A database that did not run it refuses the start - it is updated to the last version that
  brings that migration first, started once, then updated on.

From 0.24 or before: set `APP_TRUST_PROXY=1` behind a reverse proxy, then run
`docker compose exec hubsome npm run migrate:secret` once - the secrets are encrypted with the key of the instance
from then on, see [secrets.md](secrets.md). Everybody is signed out once.

The themes of the image replace their copy in the `content` volume on every start, so an update brings their new
version. Themes uploaded in the backend are kept. The [CHANGELOG.md](../CHANGELOG.md) lists what changed.

## The boot

```mermaid
flowchart TD
    A[Container starts] --> B[Content directories, themes of the image copied]
    B --> C{Certificate?}
    C -- no --> D[Self-signed certificate created]
    C -- yes --> E
    D --> E[Wait for PostgreSQL, prepare the database]
    E --> F[Maintenance on: theme activated, extensions read]
    F --> G[Cache built: settings, content, templates, translations]
    G --> H[Linkage read, extensions initialized]
    H --> I{Setup complete?}
    I -- yes --> J[Maintenance off]
    I -- no --> K[Setup under /@hubsome]
    K --> J
```

While hubsome boots (theme, cache, translations, extensions), every address redirects to `/`, which renders the
`maintenance` view of the theme without a page context. The payment webhooks answer 503 meanwhile, so the provider
sends the notification again. The log notes how long each step took.

`DATABASE_WAIT_TIMEOUT` (60 seconds) is how long the start waits for PostgreSQL.

## Health and status

| Route | Who | Answers |
|---|---|---|
| `GET /api/health` | Everybody | `ok` as plain text once the server listens. It does not check the database |
| `GET /api/status/instance` | Everybody | Version of hubsome and the API, whether the [heartbeat](#anonymous-heartbeat) is on, name, locales, the ways to sign in, whether signup is open, the theme and what the extensions add |
| `GET /api/status/access` | An API key | What the key may do and the resources on for it |
| `GET /api/status/system` | An API key | The data of Settings → System |

The image has no `HEALTHCHECK`. For one in compose, the image has node but no curl:

```yaml
healthcheck:
  test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3001/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
  interval: 30s
  timeout: 5s
  retries: 3
```

## Content security policy

The browser runs a script only if it carries the nonce of the request. A script that got into a page through a gap does not
run. Settings → System → Access & connections → "Protection against injected scripts":

| Mode | What it does |
|---|---|
| On (`enforce`) | Scripts without the nonce are blocked. The default of the backend |
| Report only (`report`) | Nothing is blocked, the card lists what would be |
| Off | No policy for scripts. The default of the website, as a theme may bring scripts the policy blocks |

- **Allowed on their own:** every `<script>` in the views, layouts and partials of a theme, in the content of pages and posts
  and in the templates, the js of the cards and of the partials, the scripts of Settings → Scripts, and what those
  scripts load themselves.
- **Blocked:** attributes like `onclick="…"`, `javascript:` links, and a `<script>` that reaches a page as a value
  (`{{{value}}}`), e.g. from an export of an extension. Such a script belongs into a view.
- Styles are not restricted. Switch the website to "Report only" first and visit its pages.
- If the backend itself does not work anymore, `PATCH` is of no help - set the mode in the database:
  `UPDATE setting SET data = jsonb_set(data, '{csp}', '{"backend":"off","frontend":"off"}') WHERE kind = 'core' AND type = 'security'`,
  then restart.

## Several instances

Several instances may run on one database, e.g. behind a load balancer. Each keeps its data in memory, so set
`APP_CLUSTER=true` on every one: an instance that changes something tells the others (`NOTIFY` of PostgreSQL), and they
read it anew within a second.

- **Sticky sessions are needed.** The requests and the socket of a visitor have to reach the same instance, as the listeners
  of a page live in the memory of the instance that rendered it.
- **They share the `content` volume** (media, files, themes, the keyring) and run the same version of hubsome.
- **Schedule jobs run once:** one of an extension runs on one instance per time, and a backup of the plan once per time of
  the plan. Scheduled publications, open checkouts and the retention of the events never run on two instances at once,
  but an instance whose clock is behind may run one again right after another finished it - they only do what is due,
  so that changes nothing. "Make a backup now" is refused while a backup is being made on any instance.
- **A background job** runs on one instance at a time. When that one is gone, another takes the background job over
  within two minutes and a few seconds; an instance that runs alone (`APP_CLUSTER=false`) goes on with it as soon as it
  booted.
- **Counted per instance:** the rate limits of the API and the signin and the reports of the content security
  policy.
- Restart every instance after a change of the code of a theme or an extension.

## Anonymous heartbeat

Once a day (24 hours, give or take one; the first a few minutes after the start) every instance sends a POST to
`https://hubsome.dev/api/telemetry/heartbeat`, so the maintainer knows how many instances there are and which
versions they run. It holds a random id (kept in the setting `core.status.telemetry`, created on the first
heartbeat and derived from nothing), the versions of hubsome and Node, the major version of PostgreSQL, how hubsome
runs (the official image, another container or from source), the processor architecture, whether the setup is complete, the name and
version of the theme only if its `config.json` allows it (`setting.telemetry`, see [themes.md](themes.md)), whether AI, payment
methods, memberships and webhooks are in use, the types of the AI providers (never their address, key or model), the
codes of the languages offered, and the counts of users, members, pages, posts, custom resources,
extensions and languages. No address, no name, no email, no content; hubsome.dev keeps no IP address with it.

| Variable | Default | What it does |
|---|---|---|
| `TELEMETRY` | `true` | `false` switches the heartbeat off: no id is created and nothing is sent. |
| `TELEMETRY_URL` | `https://hubsome.dev/api/telemetry/heartbeat` | Where it goes - e.g. a local copy of the website to try it out |

Whether it is on shows in `GET /api/status/instance` (`hubsome.telemetry`). A failed heartbeat is not retried; the
next one follows a day later.

## Logging

hubsome writes to the standard output: `docker compose logs -f hubsome`. The lines carry the module in brackets,
e.g. the timings of the boot, the tables and columns the database preparation created or warned about, failed
webhook deliveries, failed event handlers of extensions, the events deleted by the retention. `LOG_LEVEL=debug`
adds the lookups of the cache that found nothing and the errors of listeners, by the name of the listener. There is
no log of the requests.

## What is kept where

| Place | Holds |
|---|---|
| Volume `content` (`/app/content`) | `themes` (the themes of the image, replaced on every start, and the uploaded ones), `media` (images with their sizes), `files`, `backup`, `certificates` (`key.pem`, `cert.pem`), `secret` (the keyring, see [secrets.md](secrets.md)), `temporary`, `debug` |
| Volume `postgres` | The database: content, settings, users, members, events, sessions |
| The image | hubsome itself, the default theme, chromium |

Keep both volumes. A backup of the database ([Backups](#backups)) without the `content` volume loses the media,
files, themes and keys.
