# Member access

What a member may read and write of the items of a resource, and how an app acts as a member through the API. For
administrators who open resources to members in the backend, for extension developers who declare rules, validators
and apps, and for app developers who use the member API. Members themselves - accounts, signup, signin, policies as
groups - are in [members.md](members.md). Which resources member access rules can open at all is noted with every
resource in [resources.md](resources.md).

A member reaches items in three places, and the same rules decide in all of them, so the pages and an app never
show a member different things:

- **The member API.** An app calls `/api/<resource>` with a member token.
- **The pages.** The template context of a theme (`@root.<resource>`) holds what the member, or a guest, may see.
- **The listeners of an extension**, when the extension opts in with `member_access.enforce`.

```mermaid
flowchart LR
    subgraph sources[Where rules come from]
        admin[Admin, in the backend]
        ext[Extension, on every boot]
        hub[hubsome, the defaults]
    end
    rules{{the rule of a resource}}
    admin --> rules
    ext --> rules
    hub --> rules
    rules --> api[Member API]
    rules --> context[Template context]
    rules --> listener[Listeners under enforce]
```

## Contents

- [Terms](#terms)
- [Policies and member access](#policies-and-member-access)
- [Rules as data](#rules-as-data)
- [Where rules come from](#where-rules-come-from)
- [Which resources rules may open](#which-resources-rules-may-open)
- [Visibility](#visibility)
- [Evaluation](#evaluation)
- [Fields](#fields)
- [Member tokens](#member-tokens)
- [Member API](#member-api)
- [Template context](#template-context)
- [Listeners under enforce](#listeners-under-enforce)
- [Validators](#validators)
- [Delete behaviour](#delete-behaviour)
- [Backend](#backend)
- [Errors](#errors)

## Terms

| Term | Meaning |
|---|---|
| Member | An account of the website: a record of `member`, or of a custom resource on the member template. `me` in a rule. |
| Guest | Nobody signed in. Only a condition that holds for everybody (`true`) lets a guest in. |
| Rule | One condition per action, and the rules of the fields, for one resource. |
| Action | `read`, `create`, `update`, `delete` - the same four as for an API key. |
| Source | Where the rule that holds comes from: the admin, an extension, hubsome, or none. |
| Openable | A resource that rules may open at all. |
| Visible | What a resource of hubsome shows a reader by its own logic. No rule opens more than that. |

## Policies and member access

Both decide who gets what. They answer different questions, and they work together.

| | Policy | Member access |
|---|---|---|
| In the backend | Settings → Policies | Settings → Member access |
| What it is | A group: the members, businesses and memberships it lists | A rule per resource: a condition per action, and the fields |
| The question | Does the reader belong to those who may see *this item*? | What may a member do with the items of *this resource*? |
| Where it is set | On the item: a page, post, article or file links its policies, a collection for its pages and posts | Once per resource, by the admin or an extension |
| What it decides | Reading only | Reading, writing, deleting, fields |
| Where it applies | The frontend: pages and posts (403, or the signin for a restricted page), file downloads, the context | The member API, the template context, the listeners under enforce |
| Guests | Never pass a policy. Only an item without policies is open to them. | Pass a condition that is `true` |

A policy says **who** belongs to a group. Member access says **what** a member may do. A policy alone opens nothing
to the member API: a resource without rules stays closed, whatever policies exist.

```mermaid
flowchart LR
    policy[(Policy: members,<br/>businesses, memberships)]
    item[Policies of the item:<br/>page, post, article, file,<br/>those of the collection]
    cond["Condition of a rule:<br/>{ policy: '&lt;code&gt;' }"]
    policy --> item
    policy --> cond
    item -- visibility --> read([what a member reads])
    cond -- rule --> read
```

1. **Policies of the item.** Pages, posts, articles and files check the policies linked to them with the member as
   the reader. This bounds every rule: no rule shows a member a page that its policies keep from them.
2. **A policy as a condition.** `{ "policy": "<code>" }` holds when the member passes the active policy with this
   code. Any rule can use it, for any resource: "every order for the members of `order_team`". This is a fixed group
   per rule, not per item.

A custom resource has no visibility of its own. A policy linked to one of its items through a relation field does
nothing by itself: a rule can not say "the member passes one of the policies of *this* item". Items with a group of
their own need a field that lists the members (`contains`), or a resource of grants (`referenced_by`).

## Rules as data

A rule is data, not code. hubsome stores it, shows it in the backend and evaluates it. An extension writes it with
the builders of `utility.memberAccess.builder`, which only return the tree of the rule.

```ts
interface MemberAccess {
    read?: MemberAccessCondition;
    create?: MemberAccessCondition;
    update?: MemberAccessCondition;
    delete?: MemberAccessCondition;
    field?: Record<string, { read?: boolean; create?: boolean; update?: boolean }>;
    field_default?: { read?: boolean; create?: boolean; update?: boolean };
}
```

An action without a condition is closed. `false` instead of an object closes the whole resource on purpose, and the
backend shows it as such.

### Conditions

| Condition | Builder | Holds when |
|---|---|---|
| `true` / `false` | `a.always` / `a.never` | always / never |
| `{ and: [...] }` | `a.and(...)` | every part holds |
| `{ or: [...] }` | `a.or(...)` | one part holds |
| `{ not: c }` | `a.not(c)` | `c` does not hold |
| `{ ref: "read" }` | `a.same("read")` | the rule of another action of the same resource holds for the item |
| `{ policy: "<code>" }` | `a.inPolicy("<code>")` | the member passes the active policy with this code |
| `{ me_resource: "member" }` | `a.meIs("member")` | the member is of this resource |
| `{ path, equals: v }` | `a.field(...path).is(v)` | a value at the end of the path equals `v` |
| `{ path, not_equals: v }` | `a.field(...path).isNot(v)` | no value at the end of the path equals `v` |
| `{ path, contains: v }` | `a.field(...path).has(v)` | a list field (a relation to many) holds `v` |
| `{ path, in: [...] }` | `a.field(...path).oneOf([...])` | the value is one of the list |
| `{ referenced_by: { resource, path } }` | `a.referencedBy(resource, ...path)` | an item of `resource` that the member may read points at this item through `path` |

- **Values:** a string, number, boolean, `null`, or `a.me` (`{ me: true }`, the member of the request). A relation
  matches `a.me` when it points at the resource of the member and their uuid; a plain column that holds a uuid (e.g.
  `created_by`) matches by the uuid alone. For a guest, `a.me` never matches.
- **Paths** follow relation fields (`select`, `multi_select`): `["collection", "owner"]` is the owner of the
  collection of the item. Every part but the last must be a relation. The last part may be a field, a relation, or a
  column of the resource (`uuid`, `created_by`, `published` of a page, `status` of an order) - never `id`, and never
  `password` or `data` of a member. A path that branches over a relation to many has several values at its end;
  `equals` holds when one of them matches.
- **`referenced_by`** reads the other resource with the rules of the member. A loop between two rules ends instead
  of running forever: the rule that leads back finds nothing.

### Example

```ts
const a = utility.memberAccess.builder;
const collectionMember = a.or(
    a.field("collection", "owner").is(a.me),
    a.field("collection", "member").has(a.me)
);
const rule = {
    read: a.or(a.field("public").is(true), collectionMember),
    create: collectionMember,
    update: a.same("create"),
    delete: a.field("collection", "owner").is(a.me),
    field: { internal_note: { read: false, create: false, update: false } }
};
```

The shape of a rule is checked when it is declared or saved, its paths once every resource exists. An action whose
rule has a broken path stays closed until the path is fixed; the log and the backend show the problem.

## Where rules come from

The first source that has a rule for a resource wins:

```mermaid
flowchart TD
    start([rule of a resource]) --> openable{openable?}
    openable -- no --> none([none: closed])
    openable -- yes --> adm{rule of the admin?}
    adm -- yes --> sAdmin([admin])
    adm -- no --> ex{rule of an extension?}
    ex -- yes --> sExt([extension])
    ex -- no --> vis{resource of hubsome<br/>with a visibility?}
    vis -- yes --> sVis(["hubsome: read everything visible"])
    vis -- no --> tpl{member or<br/>member template?}
    tpl -- yes --> sMem([hubsome: themselves only,<br/>the profile only])
    tpl -- no --> none
```

1. **Admin.** A rule saved in the backend, one per resource, for the resources of hubsome and the custom ones
   alike. It is kept in the database and outlasts every boot. Saving one records the event `member_access/update`
   in the history. Taking it back lets the next source hold again; `false` closes the resource.
2. **Extension.** An extension declares its rules on every boot, and hubsome keeps them in memory only: an
   extension taken away takes its rules along.
   - **Custom resource:** `member_access_extension` with the definition in `resource/initialize`.
   - **Resource of hubsome:** `utility.memberAccess.native(resource, rule)`. It refuses a custom resource and a
     resource that is not openable.
   - When two extensions declare rules for the same resource, the later one wins and the log warns.
3. **hubsome.** Every resource of hubsome with a visibility: `{ read: true }`, bounded by the visibility (see
   [Visibility](#visibility)). `member` and every custom resource on the member template: themselves only, the
   fields of the profile only - `first_name`, `last_name` and `gender_uuid` writable, `password` and `data` never
   readable. An extension may replace it, e.g. to add the members someone shares a collection with.
4. **None.** Closed: the member API refuses the resource, and the template context does not hold it.

## Which resources rules may open

Not every resource may be opened to members, and that includes the admin:

| Resource | Openable |
|---|---|
| custom resources | always |
| `member` and the custom resources on the member template | always |
| resources of hubsome with a visibility: `page`, `post`, `article`, `promotion`, `file`, `global`, `field`, `unit`, `country`, `currency`, `tax_rate`, `gender` | always |
| resources of hubsome that allow rules: `business`, `cart`, `collection`, `membership`, `order`, `payment`, `share`, `subscription`, `subscription_plan`, `tag`, `voucher` | always |
| every other resource of hubsome (`user`, `token`, `api`, `setting`, `webhook`, …) | never |

The lock is there because fields without a rule of their own are readable (see [Fields](#fields)): a `read: true`
on `user` would put password hashes into every page. This concerns only what members see. Extensions keep using
every hook on the server, API keys keep their own permissions, and backend users their roles.

## Visibility

### Published

An item of a resource whose table has the column `published` leaves the backend only once it is published. This
holds for `page`, `post`, `article`, `tag`, `collection`, `promotion`, `file` and every custom resource on a template
with the column (blank, article, page, post).

| Where | An item that is not published |
|---|---|
| Backend | shown |
| Template context, member API, listeners under enforce | left out, but for its author (`created_by`) |
| Its own page, the sitemap | left out |
| API keys, the MCP | reached only by a key that may read unpublished items, see [api.md](api.md#published-and-unpublished-items) |
| Extension code on the server | reached |

`active` means something else: whether a function or an account is switched on - an API key, a webhook, a mailbox,
a payment method, a voucher, a policy, a member, a user, a business.

A member writes `published` only where a rule names the field, of a custom resource as well; `field_default` does
not open it. An item a member creates through the member API is published; one a listener under enforce creates
only as the rule lets it write `published`, else a draft.

### What is visible

A resource of hubsome that is open for reading decides itself what a reader sees. An item is visible when:

| Resource | An item is visible when … |
|---|---|
| `page`, `post` | a policy (its own or one of its collections) lets the reader in |
| `article` | it is not bound to a membership, and a policy lets the reader in |
| `file` | it is a file, not a folder, and a policy lets the reader in |
| `global` | it is not encrypted - an encrypted value never leaves the server |
| `promotion`, `field`, `unit`, `country`, `currency`, `tax_rate`, `gender` | always |

Publication and visibility are a ceiling: they are checked before any rule, so no rule of an admin or an extension
shows more of such a resource. A rule can only narrow it. Two exceptions, where the rule alone decides:

- an item to create - nobody is shown it yet
- an item the member created (`created_by` is the member): its author reads, changes and deletes it as a draft, as
  far as the rule lets them, e.g. an article a member wrote that is not published yet

## Evaluation

One action on one item:

```mermaid
flowchart TD
    A([action on an item]) --> B{rule?}
    B -- none --> X([refused])
    B -- yes --> C{paths of the rule broken?}
    C -- yes --> X
    C -- no --> D{published and visible,<br/>or own draft?}
    D -- no --> X
    D -- yes --> E{rule leads back to itself<br/>for this item?}
    E -- yes --> X
    E -- no --> F[evaluate the condition of the action]
    F --> R([allowed / refused])
```

Within one request, what `referenced_by` read once is read once only, and the rules being evaluated are tracked so
a loop ends.

## Fields

Whether a member reads a field, or writes it as an item is created or changed:

1. No rule: no field.
2. `password` and `data` of a member (or of a resource on the member template): never, whatever the rule says.
3. Reading: the rule of the field, else `field_default.read`, else **`true`**. The html of an editor field
   (`<code>_html`) follows the rule of `<code>`, its css and js (`<code>_css`, `<code>_js`) that of `<code>_html`, then
   of `<code>`, unless they have one of their own.
4. Writing (`create` or `update`): the rule of the field, else `field_default`, else **`true`** for a custom
   resource and **`false`** for a resource of hubsome - its columns hold what the shop or the site relies on (prices,
   stock, `published`), so a rule names the fields a member may write.

A field may be written as an item is created and not changed afterwards - set once:

```json
{
    "create": true,
    "update": { "path": ["created_by"], "equals": { "me": true } },
    "field": { "project": { "create": true, "update": false } }
}
```

A member picks the project a rating is about as they create it, and changes the stars and the comment later, but
never moves the rating to another project.

A change is checked in the fields it changes: an app may send a field it can not change as it is. A write that sends
a field the member may not write is refused (`field_not_writable`). Which fields a member may send at all: the
fields of the resource, `uuid` on create, for a member `first_name`, `last_name`, `gender_uuid` and `email`, and for
a resource of hubsome its columns but the bookkeeping (`id`, `uuid`, who created and changed it, when).

The member API leaves the unreadable fields out of every item. The template context removes them from
`@root.<resource>` and from the items of `session.member.page`, `.post` and `.article`, and from `session.member` the
secrets and what the rule of the member hides. A listener that runs under the rules gets the items without them too.

There, unlike in the member API, `field_default` holds for the custom fields only: a column of the table (e.g. `price`
of an article) is removed where the rule closes it by name, `"price": { "read": false }`. Otherwise a page would lose
the likes of `name` and `link`. The `uuid` always stays.

## Member tokens

A member token is the key of an app or a device that acts as a member. It is an access token that belongs to the
member, named after the device, and listed among the devices of the member (see
[members.md](members.md#sessions-and-devices)). It does not expire: it ends when it is revoked, when the password of
the member is changed, reset or removed, and it is refused while the member or their business is inactive.

An extension registers the app first with `utility.api.client({ id, name, redirect_uri, grant })`: `id` is what the
app sends as `client_id`, `name` is shown to the member, `redirect_uri` lists the exact addresses the code may be
sent to (a scheme of the app or `https`, never `http`), `grant` is `["authorization_code"]` by default, or
`["device_code"]`, or both.

### An app with a browser

OAuth-like, with PKCE:

```mermaid
sequenceDiagram
    participant App
    participant Browser
    participant hubsome
    App->>Browser: GET /signin/authorize?client_id&redirect_uri&state&code_challenge&code_challenge_method=S256&device
    Browser->>hubsome: signin on the signin page of the theme
    hubsome-->>Browser: redirect <redirect_uri>?code&state
    Browser-->>App: code
    App->>hubsome: POST /signin/token { code, code_verifier, client_id, redirect_uri }
    hubsome-->>App: member token
    App->>hubsome: Authorization: Bearer <token> → /api/...
```

1. The app opens `/signin/authorize` in a browser session of its own. `state` has 8 to 200 characters,
   `code_challenge` is the S256 challenge of the verifier, `device` names the device (at most 100 characters; it
   names the token). An unknown client or redirect address, or a missing challenge, answers 400 on the status page.
   `prompt=create` (as in OpenID Connect) opens the signup page (`/signup?client=<client_id>`) instead of the signin
   page, for someone who has no account yet - while anyone may sign up; otherwise the signin page. The app signin
   waits all the same.
2. The member signs in on the signin page of the theme, by any method: the 6-digit code of the signin mail (the link
   would open another browser), a passkey, or the password. The signin page is opened as `/signin?client=<client_id>`,
   so the theme can fit it to the app - e.g. offer the code rather than the link, or show hints for that app only.
   The query is only a hint: it signs nothing in on its own. Once the session is signed in, whatever page the theme
   opens, the browser is sent on to `/signin/authorize/continue` and from there to the app. The pending signin waits
   15 minutes.
3. The browser lands on `<redirect_uri>?code=…&state=…`. The code lives two minutes and opens nothing on its own.
4. `POST /signin/token` answers `{ token, token_uuid, member: { resource, uuid, first_name, last_name, email } }`.
   A code is tried once; a wrong verifier, client or redirect address answers 400.

`DELETE /signin/token` with the token as `Bearer` revokes it.

### A device without a browser

A TV signs in with a code the member confirms elsewhere, like RFC 8628. The client needs `grant: ["device_code"]`;
without `authorization_code` it needs no `redirect_uri`, and `/signin/authorize` refuses it.

```mermaid
sequenceDiagram
    participant TV
    participant Member as Browser or phone app
    participant hubsome
    TV->>hubsome: POST /signin/device/code { client_id, device }
    hubsome-->>TV: device_code, user_code, verification_uri, expires_in, interval
    Member->>hubsome: GET /signin/device/verify?user_code
    Member->>hubsome: POST /signin/device/confirm { user_code, approve, name }
    loop every interval
        TV->>hubsome: POST /signin/device/token { client_id, device_code }
        hubsome-->>TV: authorization_pending | slow_down | access_denied | expired_token
    end
    hubsome-->>TV: member token
```

| Value | Content |
|---|---|
| `device_code` | The secret of the device, for the polling. |
| `user_code` | 8 consonants, shown as `BCDF-GHJK`; typed in any case, with or without the dash. |
| `verification_uri` | `/device` of the instance: a page of the theme where a signed-in member types the code. Create it as a restricted page, so a visitor who is not signed in is sent to the signin and comes back to it. |
| `verification_uri_complete` | The same with `?code=…`, for a QR code the phone app scans. |
| `expires_in` | 600: the signin lives ten minutes. |
| `interval` | 5 seconds between two polls. Polling sooner answers `slow_down` and adds 5 seconds. |

- **Confirming:** `GET /signin/device/verify` names the app, the device and the expiry, so the member sees what they
  confirm. `POST /signin/device/confirm` with `approve: true` signs the device in under `name`, else under the name
  the device sent; `approve: false` denies it. Both take the session of a signed-in browser (JSON only, so a form of
  another site can not confirm in the name of a browser) or a member token, e.g. the phone app. 20 lookups and
  confirmations per member in 15 minutes.
- **Polling:** `POST /signin/device/token` answers 400 with `error` `authorization_pending`, `slow_down` (with the
  new `interval`), `access_denied` or `expired_token`, and finally the same member token as `POST /signin/token`.
  The signin is used up with it. 400 polls per IP address in 15 minutes on top.

### Requests with a member token

- `Authorization: Bearer <token>` is answered from a session context of the member, as if the member were signed
  in in the browser. The endpoints of extensions see the member as `session.issuer.frontend` and `session.member`.
  The context is built for the language of the request (`?locale=`, else `Accept-Language`) and dropped after an
  hour without a request.
- Each token has its own rate limit: `API_MEMBER_REQUEST_PER_WINDOW` requests per minute, 300 by default.
- The routes for API keys only - the status, media, linkage, order and backup routes and the administration - and
  the MCP answer a member token with 403 `member_token_not_allowed`.

## Member API

The member API answers member tokens, and API keys that act for a member, which are signed in as that member within
the rights of the key (see [api.md](api.md#a-key-acting-for-a-member)). A resource is answered when it has rules
and is not reserved for API keys; that holds for the batch and the change feed as well.

### Routes

| Route | What |
|---|---|
| `GET /api/<code>` | The readable items. Without `include=data` only their uuids. With `include=data`: `items`, `total`, `more`, paged by `offset` and `limit` (default 500, at most 1000). `updated_since=` keeps the items changed since then. |
| `GET /api/<code>/<uuid>` | One item, 404 when it can not be read |
| `POST /api/<code>` | Creates an item; the uuid may come from the client (409 `uuid_taken`) |
| `PATCH /api/<code>/<uuid>` | Changes the given fields. `If-Unmodified-Since` answers 409 `modified` with the current item when it was changed meanwhile. |
| `DELETE /api/<code>/<uuid>` | Deletes, `If-Unmodified-Since` as above |
| `GET /api/changes?since=&resources=` | The change feed, see below |
| `POST /api/batch` | Up to 500 operations in order, see below |
| `POST /api/<code>/<uuid>/media/<type>` | An image as the body (`image/jpeg`, `image/png`, `image/webp`): the title image (`avatar`) or one of a `multi_media` field. Needs `update` on the item and on the field. |
| `DELETE /api/<code>/<uuid>/media/<type>{/<name>}` | Removes an image |
| `GET /api/member/<uuid>/device` | The devices of the member: their member tokens, with `name`, `hint`, `created_at`, `last_used_at`, `current` |
| `DELETE /api/member/<uuid>/device/<token>` | Signs a device out |
| `GET /api/member/<uuid>/export` | Everything the instance keeps of the own account as JSON, see [members.md](members.md#exporting-the-data-of-a-member). Member tokens only (403 `member_token_required` for a key acting for the member), another uuid answers 404 `not_found`, more than five exports per hour 429 `too_many_requests` |
| `DELETE /api/member/<uuid>` | Deletes the own account with everything that belongs to it, with `confirm: "delete"` in the body or the query; member tokens only, see [members.md](members.md#deleting-an-account) |

An item has one shape when it is read and when it is written: it is flat, a relation is a uuid and a relation to
many `[{ uuid, data }]`, `media` holds the images by type with the URLs of their sizes, and only readable fields are
included.

### Writes

Independent of the rules, what the member API can write at all:

| Resource | create | update | delete |
|---|---|---|---|
| custom resource | yes | yes | yes |
| `member`, member template | no | yes | no |
| resource of hubsome | as the API offers it | as the API offers it | as the API offers it |

Members sign up elsewhere (see [members.md](members.md#sign-up)) and delete their own account with
`DELETE /api/member/<uuid>` (see [members.md](members.md#deleting-an-account)). A resource of hubsome is
written as far as the API offers the action for keys (e.g. `article`, `tag`, `page`; not `order`, `file`, or
anything of the administration), and in the fields the rule names only:

```ts
article: {
    read: true,
    create: true,
    field: { name: { create: true, update: true }, description: { create: true, update: true } }
}
```

```mermaid
sequenceDiagram
    participant App
    participant API as Member API
    participant Rules
    participant Hook as hubsome
    App->>API: POST / PATCH / DELETE
    API->>API: writable for members? only writable fields?
    API->>Rules: create / update (stored item and item as it would be) / delete
    API->>Rules: every relation points at something readable
    API->>API: validators of the extensions
    API->>Hook: write as the system
    Hook-->>App: the item as the member reads it
```

An update has to pass the rule twice, once on the stored item and once on the item as it would be. So nobody can
move an item where they lose it, or into a collection that is not theirs. Every relation a member writes must point
at something they may read (`reference_not_visible`). A cascade of `on_delete` runs as the system and needs no
rights of the member.

### Change feed

`GET /api/changes?since=<cursor>&resources=a,b`:

- **Resources:** without `resources`, every resource the member API answers.
- **`changes`:** the readable items changed since `since`, as members read them. A new image counts as a change
  of its item. Paged by `offset` and `limit` (default 1000, at most 2000), with `more` and `next_offset`.
- **`present`:** per resource, the count of the readable uuids and a sha256 over them, sorted and joined by
  newlines. A client compares them with what it holds and finds deletions and items it may no longer read.
- **`cursor`:** the time of the answer, the `since` of the next request.

### Batch

`POST /api/batch { operations: [{ id, method, path, body?, if_unmodified_since? }] }`:

- The operations run in order, at most 500; the sessions are rebuilt once at the end.
- Each result carries the `id` of its operation, a `status`, and `data`, or `error` and `code`.
- Endpoints of extensions (e.g. `/project/<uuid>/duplicate`) are answered as the member.
- A DELETE of something already gone answers 200, as an outbox may send it twice.

## Template context

Every resource with rules is in the context of a theme, custom or of hubsome. A resource without rules is `null`
there. Each one is filtered for the member, or for the guest.

```mermaid
flowchart TD
    A[request or session rebuild] --> B[navigation, cookies]
    B --> C[every resource with rules, as it is]
    C --> D{signed in?}
    D -- yes --> E[session.member with its pages, posts, articles, cart]
    D -- no --> F
    E --> F[items the reader may read,<br/>fields they may read]
    F --> G[(session cache)]
```

- **Guests** get what holds for nobody signed in: mostly the resources with a visibility, plus whatever rules open
  with `true`.
- **`session.member.page`, `.post` and `.article`** hold the items the policies open for the member, as far as the
  rules of the resource let them read them. A resource closed with `false` leaves these lists empty.
- **Caching:** which uuids a member reads is evaluated once per member and resource, and kept until the items of
  the resource change, or those of a resource its rules lead through (paths, `referenced_by`, for `policy` and the
  visible resources also the policies, collections, businesses, memberships and the member). A new rule of the
  admin, a change of resources or fields, and every boot forget everything.
- **Not filtered:** relations resolved to objects inside an item (e.g. the members of a collection).
- **Example, a theme for orders:**
  ```ts
  utility.memberAccess.native("order", {
      read: a.or(a.field("member").is(a.me), a.inPolicy("order_team"))
  });
  ```
  The members of the policy `order_team` then find every order in `@root.order`, everybody else only their own.
  Alternatively the admin sets the rule in the backend.
- **Server-only data:** a theme never gets the encrypted globals or the resources that are not openable. An
  extension reads them on the server and hands out only what follows from them.

## Listeners under enforce

An extension opts in with `"member_access": { "enforce": true }` in its `config.json`. While one of its listeners
runs:

- **Writes:** `shared/create`, `shared/update`, `shared/patch` and `shared/delete` are checked as the member of
  the session, with the rules and validators of the member API, and only on what the write changes - a date sent
  back as it was read is unchanged. A guest writes nothing (`not_signed_in`). A resource without rules can not be
  written (`no_rule`).
- **Columns:** checked like the fields, as in the member API (`field_not_writable`): `published` only where a rule
  names it; `slug`, `page_uuid` and `sitemap_exclude` of a custom resource never - a validator may complete them.
  `created_by` names the member or is left out, so hubsome fills it in. `id`, `created_at` and `updated_at` are not
  written and not checked.
- **Reads:** `cache/get-resource` and `cache/get-resource-by-key` return what the member may read. A resource
  without rules is returned as it is - unlike the template context, a listener may need e.g. the users of the
  backend.
- **Passing the rules:** `{ as: "system" }` on one of these hooks, or `utility.memberAccess.asSystem(callback)`.
  The event records `data.as: "system"`.
- What the hook does along the way (a cascade, the update of a patch) runs as the system. Only the call of the
  listener is checked.
- **Not checked:** endpoints of extensions and the other hooks (`member/update`, media, tokens).

Without `enforce`, the listeners of an extension work as before.

## Validators

`utility.memberAccess.validator(resource, { description, create?, update?, delete? })`:

- A validator runs after the rules allowed a write, in the member API and under enforce.
- It throws `utility.status(422, "<reason>", "<message>")` to refuse, or returns completed data (e.g. a slug from
  the name). It never opens anything.
- Several validators of a resource run in order, and each one gets the data the one before returned.
- Arguments: `create(me, null, data)`, `update(me, item, changedFields)`, `delete(me, item)`.
- The backend lists them per resource, with the extension and the description.

## Delete behaviour

A relation field may say what happens to its items when the item it points at is deleted. An extension sets it as
`on_delete` on the field in `resource/initialize`:

| `on_delete` | When the target is deleted |
|---|---|
| `restrict` | the delete is refused (409 `in_use`) while something points at it |
| `cascade` | the items pointing at it are deleted first, with their own `on_delete` |
| `nullify` | the reference is taken out: a `select` becomes `null`, a `multi_select` loses the link |
| none | nothing |

It holds for the items of custom resources, for accounts, and for what is managed in the backend (articles, pages,
posts, tags, businesses, users …). A delete hubsome refuses on its own, e.g. of a default page, touches nothing that
points at the item. Not covered is what hubsome cleans up by itself: carts, guests, sessions, tokens, files and backups.

These run as the system. A member who may delete a collection deletes its projects with it, even those they could
not delete one by one.

## Backend

One page for every resource: Settings → Member access. It lists the custom resources and the openable resources of
hubsome, each with the source of its rules, and opens one with `?resource=<code>`. The same page is linked from the
overview and the edit page of each such resource, and from the tile of a custom resource.

For a resource it shows:

- the rule that holds and where it comes from (the admin, the extension by name, hubsome), or that the resource is
  closed, on purpose or for lack of rules - as read-only JSON
- the problems of its paths
- whether the template context holds the resource, and which extensions enforce
- the relation fields with their `on_delete`
- the validators
- the own rule of the admin, in a JSON editor

Saving stores the rule of the admin. An empty editor, or the button that uses the rules of the extension, takes it
back; the next source holds again. An editor that did not start is refused, so a rule is not taken back by mistake.

## Errors

Every refusal answers `{ status: "error", error: "<message>", code: "<reason>", data? }`. Extensions throw the same
with `utility.status(code, reason, message, data?)`, in validators and endpoints alike. For a member token, a text
an extension throws becomes a 422 with the text, anything else a 500 without details.

| Code | `code` | When |
|---|---|---|
| 401 | `no_member_token` | no member token |
| 403 | `member_token_not_allowed` | a route for API keys only |
| 403 | `member_token_required` | exporting or deleting an account with an API key - only its member token may |
| 403 | `not_readable`, `not_creatable`, `not_writable`, `not_deletable` | the resource can not be read or written this way |
| 403 | `not_allowed` | the rule does not allow it for this item |
| 404 | `not_found` | not there, or not readable |
| 405 | `method_not_allowed`, `action_not_offered` | the method is not answered for the path; the API does not offer the action for this resource of hubsome |
| 409 | `uuid_taken`, `modified`, `in_use` | uuid exists, changed meanwhile, still referenced (`restrict`) |
| 415 | `invalid_image` | not jpeg, png or webp |
| 422 | `confirmation_missing` | deleting an account without confirming it |
| 422 | `field_not_writable`, `reference_not_visible`, `invalid_uuid`, `invalid_batch`, `missing_name` | the write itself |
| 403 | `not_signed_in`, `no_rule`, `field_not_writable`, `reference_not_visible` | the same under enforce |
| 400 / 422 | `not_openable`, `rule_invalid` | saving a rule of the admin |
| 429 | `too_many_requests` | the data of an account was exported five times within an hour |
