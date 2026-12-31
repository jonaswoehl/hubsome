# The API for API keys

This document is for administrators who set up API keys in the backend and for developers who build a client against
`/api`. It covers the key, a request, the endpoints, what a key may reach and how the versions work. Member tokens
are a different thing: they open the member API, see [member-access.md](member-access.md#member-api). The MCP server
for AI agents uses the same keys, see [mcp.md](mcp.md). The endpoint, actions and fields of every resource are listed
in [resources.md](resources.md).

## Contents

- [Setting up a key](#setting-up-a-key)
- [A request](#a-request)
- [Endpoints](#endpoints)
- [Resource endpoints](#resource-endpoints)
- [What a resource offers](#what-a-resource-offers)
- [What protects the instance](#what-protects-the-instance)
- [Published and unpublished items](#published-and-unpublished-items)
- [A key acting for a member](#a-key-acting-for-a-member)
- [Versions](#versions)
- [Request flow](#request-flow)

## Setting up a key

A key is created in the backend under Settings → API. It has three tabs.

**General**

| Setting | What |
|---|---|
| Name, Description | How the key is told apart in the backend |
| Resource, Member (Personalization) | The member the key acts for, see [below](#a-key-acting-for-a-member). Empty for a normal key |
| Active | Off: every request of the key is rejected. A new key starts inactive |
| Create, Read, Edit, Delete | The global permissions. Without Read every request of the key is rejected. An action also has to be allowed for the resource under Resources |
| Administration | The key reaches the administration: users, roles, policies, API keys, webhooks, mailboxes, AI instances, scripts, settings, themes, backups, and the payment methods and templates. A key with it holds the whole instance. It is set in the backend only, never through the API |
| Unpublished items | The key reaches items that are not published, e.g. drafts. Off: it reaches published items only, also through the MCP |
| Rate limit | Requests per minute. Empty: the default of the instance, see [rate limits](#rate-limits) |

**Resources**

Three tables with the same columns: the resources of hubsome (grouped as Content, Shop, People and companies,
Configuration, Administration), the custom resources of your data model, and the custom endpoints the active theme
and its extensions add to the API. The toggles in the head of a group switch their column for all resources of the
group, those at the top of the other two tables for the whole table.

| Column | What |
|---|---|
| Active | The resource is switched on for the key. A new key starts with article, backup, order, page and post on, and with every custom resource and every endpoint of an extension that exists at that moment - each with all four actions. The other resources of hubsome start off |
| Create, Read, Edit, Delete | The actions on this resource. Only the actions a resource offers can be ticked, see [What a resource offers](#what-a-resource-offers). The resources under Administration need the switch Administration as well |
| Filter Query | Keeps the key to the items that match, see [filter query](#filter-query) |
| Fields | Exclude or Include only, with a list of fields, for this resource. Empty: the global setting of the Fields section applies |
| Resources | For article, business, file, member, membership, page, post, role and user: a list of items the key is limited to. Empty: not limited |

The Fields section below the tables is the global setting: Exclude only these fields removes the listed fields from
every answer on every level, including nested items. Include only these fields keeps only the listed fields of the
top level. Internal fields (ids, who wrote the item, how its page is rendered) are always removed.

### Filter query

The filter query is a comma separated list of conditions on the fields of an item. All conditions have to hold.

| Condition | Meaning |
|---|---|
| `published:true` | equal (loosely) |
| `status::draft` | equal (strictly) |
| `price>:10`, `price<100` | greater or equal, less; also `>` and `<:` |
| `type!:source` | not equal; `!::` strictly |
| `slug:REGEX:^news-` | matches the regular expression |
| `author.uuid:…` | a field of a nested object |
| `SOME(tag.name:news)` | a list field: some entry matches |
| `TYPE_date(created_at)>:TYPE_date(2026-01-01)` | compare as date, `TYPE_int` as integer |

`true`, `false` and `null` are read as such.

**Tokens**

A key has any number of tokens, each with a label. A token is shown once, right after it is created; afterwards only
its label, its creation date and a revoke button are shown. Without a token the key can not be used. A token is stored
as a hash.

A token starts with `hubsome_`, followed by random hex (`hubsome_3f9c…`), so a scanner for secrets (e.g. the secret
scanning of a code host) recognizes it as a key of hubsome. Its hint keeps the prefix: `hubsome_3f9c…a41e`. Tokens
created before the prefix carry none and stay valid.

## A request

Every request below `/api` carries a token as a bearer, besides the two public endpoints:

```sh
curl https://example.com/api/page?include=data \
  -H "Authorization: Bearer <token>"
```

Bodies are JSON. The answer is JSON: `{ "status": "success", "time": "1.23 ms", "data": … }`. `?@filter=title,slug`
keeps only the listed top level keys of `data`. A query value `LIST(a,b)` is read as a list, for the endpoints of
extensions. A query parameter `?locale=de` translates the items of a resource; an unsupported locale is refused.

### Versions in the path

`/api/…` answers in the newest version, `/api/v1/…` in version 1. Every answer carries the header `API-Version` with
the version it answered in. A client that relies on the shape of the answers names its version, see
[Versions](#versions).

### Rate limits

| Limit | What |
|---|---|
| Per key | The Rate limit of the key, else `API_DEFAULT_REQUEST_PER_WINDOW` (default 20) requests per `API_DEFAULT_WINDOW` (milliseconds, default 60000). Counted per IP address. Over the limit: 429 with a plain text message |
| Per member token | `API_MEMBER_REQUEST_PER_WINDOW` (default 300) per window, counted per token. A key acting for a member keeps its own limit, counted per key |
| Slow-down | Independent of keys: after 100 requests per minute from one address, every further answer is delayed, and the delay grows with the square of the number of requests |

The limit per key skips requests from the local host (`::1`); the slow-down does not. The MCP server at `/mcp` counts
in the same limits as `/api`, see [mcp.md](mcp.md#connecting).

### Errors

An error is `{ "status": "error", "time": "…", "error": "<message>", "code": "<code>" }` with a status of 4xx or 5xx.

| Status | Code | When |
|---|---|---|
| 401 | `authorization_missing` | no `Authorization: Bearer` header, or no token in it |
| 401 | `api_required` | the route is open to API keys only (e.g. backups through a member token) |
| 403 | `token_invalid` | unknown token, or a token that is not that of a linkage on `/api/linkage` |
| 403 | `token_suspended` | the key is switched off, or the member of a member token is suspended |
| 403 | `member_suspended` | the member a key acts for does not exist or is suspended |
| 403 | `resource_not_active` | the resource is off for the key |
| 403 | `permission_missing` | the action is not allowed, globally or on the resource |
| 403 | `admin_required` | the resource needs the switch Administration |
| 403 | `rights_exceeded` | a key creates or changes a key with more than it has itself |
| 403 | `own_api`, `admin_api` | a key changes itself or an admin key |
| 403 | `field_not_writable` | e.g. the email of a member through a key without Administration |
| 403 | `member_token_not_allowed`, `member_scope` | a member (token or key acting for one) on a route for keys only |
| 404 | `not_found` | no such item, resource, token or theme; an item the key does not reach; no matching media at `/api/media/get` |
| 404 | `version_not_offered` | `/api/v9/…` |
| 404 | `section_not_offered` | `PATCH /api/setting/<section>` with an unknown section |
| 405 | `action_not_offered` | the resource does not offer the action (e.g. deleting a file) |
| 400 | `identifier_missing` | an item of a custom resource without a uuid |
| 422 | `invalid_query` | `/api/media/get` with options that do not fit |
| 422 | `locale_not_supported` | `?locale=` with a locale the instance does not offer |
| 409 | `sold_out`, `insufficient_stock` | `POST /api/order` for more than is in stock |
| 409 | `invoice_exists`, `order_cancelled` | an invoice for an order that has one, or that is cancelled |
| 404 | `invoice_not_found` | `GET /api/order/<uuid>/invoice/<invoice>` with an invoice that is not one of the order |
| 422 | `invoice_order_empty`, `invoice_seller_missing` | `POST /api/order/<uuid>/invoice` for an order without items, or while no business writes the invoices or it lacks what an invoice prints |
| 422 | `article_missing`, `article_invalid`, `field_unknown`, `country_invalid`, `member_invalid`, `payment_method_invalid`, `voucher_…` | `POST /api/order` with what does not fit |
| 422 | `resource_missing` | `/api/linkage/initialize` without `resource` |
| 422 | `order_pattern_invalid`, `order_reset_invalid`, `order_next_invalid`, `order_digits_invalid` | `PATCH /api/setting/order` with order numbers that do not work; the same with `invoice_…` for `PATCH /api/setting/invoice` |
| 422 | `invoice_business_invalid`, `invoice_due_invalid`, `invoice_note_invalid` | `PATCH /api/setting/invoice` with an unknown business, a term of payment or a note that does not fit |
| 422 | `backup_invalid` | `PATCH /api/setting/backup` with a plan or a target that does not fit |
| 422 | `signup_notify_invalid` | `PATCH /api/setting/access` with `frontend.member.mail.notify` that is no email address |
| 422 | `invalid_body`, `field_not_writable`, `name_missing`, `role_missing`, `invalid_email`, `navigation_missing`, `member_incomplete`, `member_resource_invalid`, `member_admin` | the body is incomplete or wrong |
| 429 | - | rate limit, plain text |
| 500 | `error` | an error of the instance - the message does not say more, the log does |
| 503 | `context_unavailable` | the context of the key can not be built (e.g. the database is gone) |

## Endpoints

| Endpoint | Needs | What |
|---|---|---|
| `GET /api/health` | nothing | `ok` as plain text. Does not check the database |
| `GET /api/status/instance` | nothing | What a client needs before it signs in: the version of hubsome, `api_version` and `api_version_supported`, `telemetry` (whether the anonymous heartbeat is on), the name, locales and default locale, the ways to sign in, whether members may sign up, the active theme and the extensions |
| `GET /api/status/access` | a key | What the key is: its global permissions, rate limit and the resources switched on |
| `GET /api/status/system` | a key | The figures of Settings → System: versions, host, cpu, memory, disk, the size of the tables. Open to every active key, not only admin keys |
| `GET /api/<code>/status` | a key | Whether `<code>` is switched on for the key and with which actions |
| `/api/<resource of hubsome>` | the resource on | See [Resource endpoints](#resource-endpoints) and [What a resource offers](#what-a-resource-offers) |
| `/api/<custom resource>` | the resource on | A resource of your data model: `GET` the uuids (no `include=data`), `GET /<uuid>`, `POST`, `PATCH /<uuid>`, `DELETE /<uuid>` |
| `/api/<custom endpoint>` | the endpoint on | An endpoint of an extension, with the permission of the key for the action of its method; its answer runs through the field settings of the key |
| `GET /api/media/get` | a key, the resource on with Read | The media of an item the key reaches (published, unless the key reaches unpublished items; its scope and filter) by the options of the media helper as query, each given once: `resource`, `resource_uuid`, `type` (`avatar`, `banner`, `cover`, `favicon`, `thumbnail`, `custom` or the code of a media field), `format`, `size`, `name`, `as` (`url`, `object`, `base64`, `picture_element`, `source_element`, `exists`, `uuid`), `output` (`array`, `first`, `index` with `at`), `filter` |
| `GET /api/setting` | setting on, Administration | The settings without secrets and without the linkage of instances |
| `PATCH /api/setting/<section>` | setting on, Administration | One section laid over what is stored: `access`, `article` (the inheritance of variants), `backup` (the plan of the backups - a secret that is left out stays, `notify` the uuids of the users who are told about a failed backup), `invoice` (the numbers, the business that writes them as `business: { uuid }` and the terms of the invoices), `link`, `maintenance` (`{ active, message }`), `order` (`{ reference: { pattern, next, digits, reset }, mail: { customer, notify } }`, the order numbers - the pattern holds `{{number}}` and variables like `{{year}}` - and mails), `router` (the redirects; `routes` given replaces the whole list), `seo`, `social`, or `image` (the media sizes as a list, or `{ size: [...] }`). A body that does not fit answers 422 |
| `GET /api/theme` | theme on, Administration | The installed themes |
| `POST /api/theme/<uuid>/activate` | theme on, Administration | Makes a theme the active one |
| `GET /api/backup`, `GET /api/backup/<uuid>`, `POST /api/backup`, `DELETE /api/backup/<uuid>` | backup on, Administration | The backups as a process: list, read, make one (`{ name }`, optional), delete |
| `POST /api/order` | order on, Create | Makes an order, see [commerce.md](commerce.md#orders) |
| `POST /api/order/<uuid>/invoice` | order on, Create | Makes the invoice of the order (`{ paid }`, optional) |
| `GET /api/order/<uuid>/invoice`, `…/invoice/<invoice>` | order on, Read | The invoice as a PDF - the one that holds, or a certain one, e.g. a cancellation |
| `POST /api/linkage/initialize` | the token of a linkage | `{ resource }` or a list: the provider instance tells a client instance to reload the mirrored resource. The bearer is the token of the linkage from Settings → Access & connections, not an API key |
| `/api/batch`, `/api/changes`, `/api/member/<uuid>/device`, `/api/<code>/<uuid>/media/<type>` | a member token, or a key acting for a member | The member API, see [member-access.md](member-access.md#routes) |
| `GET /api/member/<uuid>/export` | a member token of that member, no key | Everything the instance keeps of the member, five times per hour (else 429 `too_many_requests`), see [members.md](members.md#exporting-the-data-of-a-member) |

`v<n>`, the codes of the resources of hubsome and `health`, `status`, `media`, `linkage`, `backup`, `changes` and
`batch` are reserved: no custom resource and no extension endpoint can use them as the first path segment.

## Resource endpoints

For a resource of hubsome (`/api/page`, `/api/article`, …):

| Route | What |
|---|---|
| `GET /api/<code>` | The uuids of the items the key reaches. `?include=data` gives the items as `{ items, total, more }`, paged by `offset` (default 0) and `limit` (default 100, at most 1000) |
| `GET /api/<code>/<uuid>` | One item |
| `POST /api/<code>` | Creates an item from the body. `created_at`, `created_by` and the like are ignored |
| `PATCH /api/<code>/<uuid>` | Changes only the fields given |
| `DELETE /api/<code>/<uuid>` | Deletes |

Particulars:

- `?locale=de` on a `GET` gives the items translated.
- An article is found by its reference number as well (`GET /api/article/<reference_number>`). Its variants come with
  it: a key limited to an article, or filtered to it, reaches its variants. A single article carries the data
  extensions add to it. An article carries `sold_out`, `purchasable` and `stock_available` (made when read, not
  written) - see [commerce.md](commerce.md#stock).
- A section is created with the uuid of its navigation as `navigation_uuid`.
- A translation is changed one at a time: `PATCH /api/locale/<uuid>` with `{ locale, value }`.
- The description of an article, a tag or a promotion, and the terms of a promotion, are lists of blocks of the editor
  (the cards that make html: html, markdown, markdown-wysiwyg, json, mermaid, separator, image, callout, faq, quote,
  hero, toc, gallery, video, button and the cards of extensions that make html). They are served with their html as
  `description_html` and `disclaimer_html` (read only, translated with `?locale=`), and the css and js it needs as
  `description_css` and `description_js`. Html written in their place becomes one html block; a block of another type is
  refused. A card with a field of type `editor` (section, columns, tabs, the text of a callout, the answer of a faq)
  holds its cards as a list of blocks in its data, checked against the same types, down to the depth set for the editor
  in the settings of the theme.
- Html comes with everything it needs beside it, for an application that shows it itself: `html` of a page, a post and a
  template with `css` and `js` (also as `css_minified` and `js_minified`), `<x>_html` of a description or an editor
  field with `<x>_css` and `<x>_js`. The css holds the basic styles of the cards in the html, once for each type of
  card, of hubsome and of extensions alike, and after them what the content or its cards bring on their own; the js the
  same with the scripts. Put the css into a `<style>` and the js into a `<script type="module">` after the html; each is
  `null` where nothing is needed. Hooks and themes get the same fields with the same content - the website adds the css
  and js on its own. Where a field of its own has the name `<x>_css` or `<x>_js`, it stays what it is. The property
  settings of a key that exclude `<x>_html` exclude both as well. The MCP gives the html without them, and a page with
  its own css and js only. The basic styles follow the setting "Basic styles of the cards" (Settings → Theme), which
  holds for the website as well. The `html` of a page is its template: the cards within a partial it includes are not
  among them.
- A field of type `editor` of a custom resource is the same: its blocks as `<code>`, their html as `<code>_html`, its
  css and js as `<code>_css` and `<code>_js`. A field of type `json` takes and gives any JSON value. A field marked as
  excluded from the API (of a custom resource, or a custom field of a resource of hubsome, e.g. of a page) is left out
  of every answer - an editor field with its `<code>_html`, `<code>_css` and `<code>_js` - and a write that names it is
  refused with 422 `field_not_writable`. The MCP leaves it out the same way.
- A script has one variant, its `type`: `source` (an address, with `async` and `defer`), `js` (inline code) or `html`
  (markup with its own script tags). Only the fields of its type are stored, the others are emptied; to change the
  variant, send `type` along with its fields. `position` places it in the head (`head`) or at the end of the body
  (`body`, the default) - for every variant.
- API keys: `GET /api/api/<uuid>/token` lists the tokens of a key without their hashes, `POST /api/api/<uuid>/token`
  with `{ name }` creates one and shows it once, `DELETE /api/api/<uuid>/token/<token>` revokes one. See
  [What protects the instance](#what-protects-the-instance) for what a key may do to another.
- A user is created with `email` and `role_uuid` and without a password: it signs in through the email of the signin.
  Writable are `first_name`, `last_name`, `gender_uuid`, `business_uuid`, `role_uuid`, `active` and `config`; the email
  of a user is never changed through the API.

## What a resource offers

What an endpoint offers at all; the key still needs the permission for each action. Rows marked Administration need
the switch Administration of the key.

| Group | Resource | Offers | Administration |
|---|---|---|---|
| Content | page, post, collection, tag, navigation, section | create, read, update, delete | |
| Content | locale | read, update | |
| Content | file | read | |
| Shop | article, country, tax_rate, unit, promotion, voucher | create, read, update, delete | |
| Shop | payment_method | create, read, update, delete | yes: it holds the keys of the payment providers |
| Shop | order, currency, payment, subscription | read | |
| People and companies | member, business | create, read, update, delete | |
| People and companies | gender | read | |
| Configuration | global, field, cookie | create, read, update, delete | |
| Configuration | template | create, read, update, delete | yes: it is the code of the site |
| Administration | user, role, policy, api, webhook, mailbox, ai_instance, script | create, read, update, delete | yes |
| Administration | component | read | yes |
| Administration | setting, theme | read, update (own routes, see [Endpoints](#endpoints)) | yes |

Never served: sessions, tokens on their own, passkeys, second factors, passwords, the cookie consent of visitors and
the setup.

## What protects the instance

- **Off by default.** A key created in the backend starts with article, backup, order, page and post switched on
  and every other resource off; a key created through the API starts with everything off. A resource is reached only
  when it is switched on, with its actions.
- **Administration.** The resources of the administration, the payment methods, the templates and the backups need the
  switch Administration of the key besides their permissions. It is set in the backend only; no API key sets it, not
  even an admin key. A member token or a key acting for a member never reaches these routes.
- **No secrets.** No answer holds a password, secret, token hash, credential or key, on any level - of a custom
  resource neither; the same rule redacts the history of the events. An encrypted global is written but its value is never read. The settings leave
  the linkage of instances out.
- **No markup of its own.** A key without Administration is not trusted with markup: the html it writes into blocks
  is cleaned, a `{{` in its html and markdown is stored escaped and shown as it is, and blocks that hold code or
  templates are refused. See [content.md](content.md).
- **Users and members.** A user is created without a password and its email is never changed through the API, as
  whoever changes the email can take the account over. The email of a member is changed by a key with Administration
  only.
- **API keys.** A key never changes itself, its tokens or an admin key. A key it creates or changes gets at most what
  it has itself: no resource or action it lacks, its filter queries, field settings, item lists and rate limit handed
  on as they are, and never the switch Unpublished items if it lacks it.
- **History.** Every write is recorded as an event with the key as the one who made it, see
  [operations.md](operations.md).

## Published and unpublished items

An item whose resource has `published` (see [member-access.md](member-access.md#published)) can be held back from a
key: without the switch Unpublished items a key reaches the published items only, in its lists, its reads, its writes
and in the tools of the MCP. With the switch it reaches the others as well, e.g. to manage drafts. Like the switch
Administration it is off for a new key. A key without it creates and changes only keys without it; a key with it sets
it for another through `config.access.unpublished`.

## A key acting for a member

A key can act for a member: under Personalization in the backend, choose the resource (member or a custom resource on
the member template) and one of its items. Such a key is signed in as that member, as if it were a member token of the
member: the member API (see [member-access.md](member-access.md#member-api)), the endpoints of extensions, which see
the member as the one signed in, and the devices of the member. Of what the member may, it gets only what the key is
allowed as well:

- the resource switched on for the key, with the permission of the action, globally and on the resource
- the items within the item list and the filter query of the key
- the fields after the field settings of the key, without internal fields and secrets
- an endpoint of an extension with the permission of the key for it, its answer after the field settings
- `/changes` and `/batch` per resource with the rights of the key, and the rate limit of the key
- the tools of the MCP server, which answers the key as the member as well, see [mcp.md](mcp.md#a-key-acting-for-a-member)

What a member token does not reach, the key does not either: the routes for API keys only answer
`403 member_token_not_allowed`, the resources without member access rules `403 member_scope`. What it writes is
recorded with the member as the one who made it. An admin key can not act for a member, and a key whose member is
gone or suspended is refused.

## Versions

The API is versioned in the path: `/api/v1/…`. `/api/…` without a version is always the newest version. It changes
with a breaking change, so a client that relies on the shape of the answers (an app, an integration) names its
version. Every answer carries the version it was given in as the header `API-Version`; `/api/status/instance` lists
the versions served (`api_version_supported`). A version not served (`/api/v9/…`) is a 404 `version_not_offered`.
The version is named once, right after `/api`.

A new version comes with a breaking change only:

| Not breaking (in every version) | Breaking (a new version) |
|---|---|
| a new field, endpoint, resource or error code | a field removed or renamed |
| a new optional parameter | the shape of an answer changed |
| | a parameter that becomes required, rights that become stricter |

A request of an older version is lifted to the newest, and its answer laid back down to the version it asked for.
The versions apply to the endpoints of hubsome only: what an extension or a custom resource answers is its own and is
not changed. There is one version so far.

## Request flow

```mermaid
flowchart TD
    A[Bearer token] --> B{Key active, global Read?}
    B -- no --> X[401 / 403]
    B -- yes --> C{Acts for a member?}
    C -- yes --> M[Member API with the rights of the key]
    C -- no --> D{Resource on for the key?}
    D -- no --> X
    D -- yes --> E{Needs Administration?}
    E -- yes, key lacks it --> X
    E -- no, or key has it --> F{Permission for the action?}
    F -- no --> X
    F -- yes --> G[Published only, item list, filter query]
    G --> H[Field settings, no internals, no secrets]
    H --> I[Answer in the version asked for]
```
