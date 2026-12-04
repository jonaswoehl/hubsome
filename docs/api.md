# The API for api keys

An api key reaches hubsome through `/api` with its token as `Bearer`. It is set up in the backend (API): which
resources it reaches, with which actions, filters and fields. Member tokens are a different thing, see
[member-access.md](member-access.md).

## Endpoints

| Path | What |
|---|---|
| `/api/backup`, `POST /api/order` | endpoints of their own: backups as a process, the checkout (not offered yet: 501). Errors as below |
| `/api/<custom resource>` | the custom resources (`routes/api/resource.ts`) |
| `/api/<resource of hubsome>` | every other resource of hubsome (`routes/api/native.ts`), see below |
| `/api/setting`, `/api/theme` | settings and themes (`routes/api/setting.ts`, `theme.ts`) |

For a resource of hubsome:

- `GET /api/<code>`: the uuids of the items. `?include=data` gives the items, with `offset` and `limit` (at most 1000)
  as `{ items, total, more }`.
- `GET /api/<code>/<uuid>`, `POST /api/<code>`, `PATCH /api/<code>/<uuid>` (changes only the fields given),
  `DELETE /api/<code>/<uuid>`
- `?locale=de` gives the items translated.
- An article is found by its reference number as well (`GET /api/article/<reference_number>`). Its variants come
  with it: a key limited to an article, or filtered to it, reaches its variants. A single article carries the data
  extensions add to it (`setting.core.api.extend.article`).
- The description of an article, a tag or a promotion, and the terms of a promotion, are lists of blocks
  (`description`, `disclaimer`: the cards that make html - html, markdown, markdown-wysiwyg, json, mermaid, separator,
  image, callout, faq, button and the cards of extensions that make html), served with their html as
  `description_html` and `disclaimer_html` (read only, translated with `?locale=`). Html written in their place becomes
  one html block; a block of another type is refused. A key without admin rights writes no handlebars: a `{{` in its
  html and markdown is stored escaped and shown as it is. A card with a field of type `editor` (section, columns, tabs, the
  answer of a faq …) holds its cards as a list of blocks in its data - checked against the same types, down to the
  depth of the settings of the theme.
- A field of type `editor` is the same: its blocks as `<code>`, their html as `<code>_html`. A field of type `json` takes
  and gives any json value.
- A script has one variant, its `type`: `source` (an address, with `async` and `defer`), `js` (inline code) or `html`
  (markup with its own script tags). Only the fields of its type are stored, the others are emptied - to change the
  variant, send `type` along with its fields.
- Errors come as `{ status: "error", error, code }` with a status of 4xx: `admin_required`, `resource_not_active`,
  `permission_missing`, `action_not_offered`, `not_found`, `field_not_writable`, `rights_exceeded`, …

Which resource offers what is in `apiNativeResource` (`scripts/api/native.ts`):

| | Resources |
|---|---|
| everything | article, page, post, collection, tag, navigation, section (`navigation_uuid` when created), country, tax_rate, unit, promotion, voucher, payment_method, member, business, global, template, field, cookie |
| read | file, order, currency, payment, subscription, gender |
| read and change | locale (`PATCH` with `{ locale, value }`, one translation at a time) |
| **administration** | user, role, component (read), policy, api, webhook, mailbox, ai_instance, script, setting, theme |

Never served: sessions, tokens on their own, passkeys, second factors, passwords and the setup.

## Versions

The api is versioned in the path: `/api/v1/…`. `/api/…` without a version is always the newest version - it changes
with a breaking change, so a client that relies on the shape of the answers (an app, an integration) names its version. Every answer carries the version it was given in as `API-Version`, `/api/status/instance` lists the
versions served (`api_version_supported`). A version not served (`/api/v9/…`) is a 404 `version_not_offered`.

A new version comes with a breaking change only:

| Not breaking (in every version) | Breaking (a new version) |
|---|---|
| a new field, endpoint, resource or error code | a field removed or renamed |
| a new optional parameter | the shape of an answer changed |
| | a parameter that becomes required, rights that become stricter |

The routes speak the newest version only. Each breaking change is an `ApiVersionChange` in
`scripts/api/version.ts`: the version it came with, the resources of hubsome it touches, and two functions - one
lifts a request of the version before to its own, the other lays its answer back down. A request of an older version
runs through the changes since, and only there: routes, hooks and rights stay as they are. Ending a version is
deleting its changes. Every json answer of the api goes out through `sendJson` (`routes/api/shared.ts`), where the
answers are laid back. What an extension or a custom resource answers is its own and is not changed - the versions
apply to the resources of hubsome.

`v<n>` and the codes of the resources of hubsome are reserved: no extension endpoint and no custom resource can use
them.

## What protects the instance

- **Off by default.** Every resource beyond article, backup, order, page and post is off for every key until it is
  switched on in the backend, with its actions.
- **Administration.** Users, roles, policies, api keys, webhooks, mailboxes, AI instances, scripts, settings and themes need, besides
  their permissions, the switch Administration of the key (`config.access.admin`). It is set in the backend only, no
  api key sets it. Member tokens never reach these paths (`routeApiOnly`).
- **No secrets.** No answer holds a password, secret, token hash, credential or key (`stripSecret`, matched like the
  history of the events redacts). An encrypted global is written but never read. The settings leave the linkage of
  instances out.
- **Users.** A user is created without a password: it signs in through the email of the signin. Its email and password
  are not written through the api, as whoever changes the email can take the account over.
- **API keys.** A key never changes itself, its tokens or an admin key. A key it creates or changes gets at most what it
  has itself (`assertApiWithin`): no resource or action it lacks, its filter queries, field settings, entity scopes and
  rate limit handed on as they are. `POST /api/api/<uuid>/token` shows the new token once, `GET` lists the tokens
  without their hashes, `DELETE /api/api/<uuid>/token/<token>` revokes one.
- **History.** Every write is recorded as an event with the key as the one who made it.

## Published and unpublished items

An item whose resource has `published` (see [member-access.md](member-access.md#published)) can be held back from a key:
a key reaches the published items only - in its lists, its reads, its writes and the tools of the MCP, which use the
same reach. Only with the switch „Unpublished items“ (`config.access.unpublished: true`) does it reach the others as well,
e.g. to manage drafts. Like the switch Administration it is off for a new key and has to be switched on on purpose. A key
without it creates and changes only keys without it, and a key sets it for another through `config.access.unpublished`.

## A key acting for a member

A key can act for a member, set in the backend under Categorization (`resource`, `resource_uuid` of the key: a
resource on the member template and the uuid of one of its items). Such a key is signed in as that member, as if it
were a member token of the member: the member API (see [member-access.md](member-access.md#member-api)), the endpoints
of extensions, which see the member as `session.issuer.frontend`, and the devices of the member. Of what the member
may, it gets only what the key is allowed as well:

- the resource switched on for the key, with the permission of the action, globally and on the resource
- the items within the entity scope and the filter query of the key
- the fields after the property settings of the key, without internal properties and secrets
- an endpoint of an extension with the permission of the key for it, its answer after the property settings
- `/changes` and `/batch` per resource with the rights of the key, and the rate limit of the key

What a member token does not reach, the key does not either: the routes for api keys only answer
`403 member_token_not_allowed`, the resources without member rules `403 member_scope`. What it writes is recorded with
the member as the one who made it. An admin key can not act for a member, and a key whose member is gone or suspended
is refused.

## Settings and themes

- `GET /api/setting`: the settings, without secrets and the linkage.
- `PATCH /api/setting/<section>`: one section, laid over what is stored - `access`, `link`, `seo`, `social`, or `image`
  (the media sizes as a list).
- `GET /api/theme`, `POST /api/theme/<uuid>/activate`.
