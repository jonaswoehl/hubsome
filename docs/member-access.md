# Member access

What a member may read and write of the items of a resource. A member reaches items in three places:

- **The member API.** An app (e.g. on a phone) calls `/api/<resource>` with a member token.
- **The pages.** The frontend context of a theme (`@root.<resource>`) holds what the member, or a guest, may see.
- **The listeners of an extension.** This applies only when the extension opts in with `member_access.enforce`.

The same rules decide in all three places, so the pages and the app never show a member different things.

This document describes the whole logic. The code lives in `app/src/scripts/member-access/`,
`app/src/scripts/shared/visibility.ts` and `app/src/routes/api/member-access.ts`.

```mermaid
flowchart LR
    subgraph sources[Where rules come from]
        admin[Admin in the backend<br/>table member_access]
        ext[Extension<br/>resource/initialize, memberAccess.native<br/>memory, per boot]
        hub[hubsome<br/>member template, isVisible]
    end
    rules{{getMemberAccess<br/>rules.ts}}
    admin --> rules
    ext --> rules
    hub --> rules
    rules --> evaluate[evaluateAction<br/>evaluate.ts]
    evaluate --> api[Member API<br/>/api/&lt;resource&gt;, /api/changes, /api/batch]
    evaluate --> context[Frontend context<br/>@root.&lt;resource&gt;]
    evaluate --> listener[Listeners under enforce<br/>shared/*, cache/get-resource]
```

## Contents

1. [Terms](#terms)
2. [Policies and member access](#policies-and-member-access)
3. [Rules as data](#rules-as-data)
4. [Where rules come from](#where-rules-come-from)
5. [Which resources rules may open](#which-resources-rules-may-open)
6. [Visibility of the resources of hubsome](#visibility-of-the-resources-of-hubsome)
7. [Evaluation](#evaluation)
8. [Fields](#fields)
9. [Member tokens](#member-tokens)
10. [Member API](#member-api)
11. [Frontend context](#frontend-context)
12. [Listeners under enforce](#listeners-under-enforce)
13. [Validators](#validators)
14. [Delete behaviour](#delete-behaviour)
15. [Backend](#backend)
16. [Lifecycle and caches](#lifecycle-and-caches)
17. [What is not bound to member access](#what-is-not-bound-to-member-access)
18. [Errors](#errors)
19. [Files](#files)

## Terms

| Term | Meaning |
|---|---|
| Member | A record of `member`, or of a custom resource on the member template (e.g. `newsletter_subscriber`). `me` in a rule. |
| Guest | Nobody signed in. Only conditions that hold for everybody (`true`) let a guest in. |
| Rule | A `MemberAccess` object: one condition per action, and the rules of the fields. |
| Action | `read`, `create`, `update`, `delete`. These are the same as the actions of an API key (`keyof APIConfigPermission`, `scripts/shared/permission.ts`). |
| Source | Where the rule that holds comes from: `admin`, `extension`, `hubsome` or `none`. |
| Openable | A resource that rules may open at all. See [Which resources rules may open](#which-resources-rules-may-open). |
| Visible | What a resource of hubsome shows a reader by its own logic (`isVisible`). No rule opens more than that. |

## Policies and member access

Both decide who gets what. They answer different questions, though, and they work together.

| | Policy | Member access |
|---|---|---|
| In the backend | „Zugriffsregel“ (resource `policy`) | „Mitgliederzugriff“ (`/@hubsome/member-access`) |
| What it is | A group: the members, businesses and memberships it lists, active or not | A rule per resource: a condition per action (`read`, `create`, `update`, `delete`), and the fields |
| The question | Does the reader belong to those who may see *this item*? | What may a member do with the items of *this resource*? |
| Where it is set | On the item: a page, post, article or file links its policies. A collection links them for its pages and posts. | Once per resource, by the admin or an extension |
| What it decides | Reading only | Reading, writing, deleting, fields |
| Where it applies | The frontend: pages and posts (403, or the signin for a `restricted` page), file downloads, the context | The member API, the frontend context, the listeners under enforce |
| Guests | Never pass a policy. Only an item without policies is open to them. | Pass a condition that is `true` |
| Code | `hook/policy/verify.ts` | `scripts/member-access/` |

A policy says **who** belongs to a group. Member access says **what** a member may do. A policy alone opens nothing
to the member API: a resource without member access rules stays closed, whatever policies exist.

### How they work together

```mermaid
flowchart LR
    policy[(Policy<br/>members, businesses, memberships)]
    subgraph item[Policies of the item]
        page[page, post, article, file<br/>their own policies, those of the collection]
    end
    subgraph rule[Member access rule]
        cond["{ policy: '&lt;code&gt;' }<br/>a.inPolicy(code)"]
    end
    policy --> page
    policy --> cond
    page -- isVisible --> read([what a member reads])
    cond -- evaluateAction --> read
```

1. **Policies of the item.** `page`, `post`, `article` and `file` check the policies linked to the item in their
   `isVisible`, with the member as the reader. This bounds every rule: no member access rule shows a member a page
   that its policies keep from them.
2. **A policy as a condition.** `{ "policy": "<code>" }` holds when the member passes the active policy with this
   code. Any rule can use it, for any resource, e.g. „every order for the members of `order_team`“. This is a fixed
   group per rule, not per item.

### What a policy does not do

A custom resource has no `isVisible`. A policy linked to one of its items, through a relation field, does nothing on
its own. A rule can not say „the member passes one of the policies of *this* item“ yet. The condition `policy` names
one fixed policy. Items limited by a group of their own need a field that lists the members (`contains`), or a
resource of grants (`referenced_by`).

## Rules as data

A rule is data, not code. hubsome stores it, shows it in the backend and evaluates it. An extension writes it with
the builders of `utility.memberAccess.builder` (`scripts/member-access/builder.ts`). They only return the tree of
the rule.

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
| `{ policy: "<code>" }` | `a.inPolicy("<code>")` | the member passes the active policy with this code (`policy/verify`) |
| `{ me_resource: "member" }` | `a.meIs("member")` | the member is of this resource |
| `{ path, equals: v }` | `a.field(...path).is(v)` | a value at the end of the path equals `v` |
| `{ path, not_equals: v }` | `a.field(...path).isNot(v)` | no value at the end of the path equals `v` |
| `{ path, contains: v }` | `a.field(...path).has(v)` | a list field (a relation to many) holds `v` |
| `{ path, in: [...] }` | `a.field(...path).oneOf([...])` | the value is one of the list |
| `{ referenced_by: { resource, path } }` | `a.referencedBy(resource, ...path)` | an item of `resource` that the member may read points at this item through `path` |

How the conditions are evaluated:

- **Values:** a string, number, boolean, `null`, or `a.me` (`{ me: true }`, the member of the request).
  - A relation matches `a.me` when it points at the resource of the member and at their uuid.
  - A plain column that holds a uuid (e.g. `created_by`) matches by the uuid alone.
  - For a guest, `a.me` never matches.
- **Paths** follow relation fields (`select`, `multi_select`): `["collection", "owner"]` is the owner of the
  collection of the item. Every part but the last must be a relation.
  - **The last part** may be a field, a relation, or a column of the table of the resource, e.g. `uuid`,
    `created_by`, `published` of `page` or `status` of `order`. The columns come from the schema:
    `database/<code>/setup.ts` for a resource of hubsome, the template for a custom one.
  - **Never a column:** `id`, which members never get and which differs between instances, and `password`
    and `data` of a member, which a condition could otherwise feel out.
  - **Several values:** a path that branches over a relation to many has several values at its end. `equals` holds
    when one of them matches.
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

The rule is checked when it is declared or saved (`assertMemberAccessShape` in `validate.ts`). The paths are checked
once every resource exists (`checkMemberAccess`). An action whose rule has a broken path stays closed until the path
is fixed. The log and the backend show the problem.

## Where rules come from

The first source that has a rule for a resource wins (`getMemberAccess` in `rules.ts`):

```mermaid
flowchart TD
    start([getMemberAccess resource]) --> openable{openable?}
    openable -- no --> none([none - closed])
    openable -- yes --> adm{rule of the admin?<br/>table member_access}
    adm -- yes --> sAdmin([admin])
    adm -- no --> ex{rule of an extension?<br/>memory}
    ex -- yes --> sExt([extension])
    ex -- no --> vis{resource of hubsome<br/>with isVisible?}
    vis -- yes --> sVis(["hubsome: { read: true }<br/>bounded by isVisible"])
    vis -- no --> tpl{member or<br/>member template?}
    tpl -- yes --> sMem([hubsome: themselves only,<br/>the profile only])
    tpl -- no --> none
```

### 1. Admin

- **Storage:** the table `member_access`, one row per resource (`resource`, `rule`, issuer columns). It holds the
  resources of hubsome and the custom ones alike.
- **Writing:** only through the hook `member_access/update(resource, rule | null, { created_by })`. The hook is
  internal, so extensions can not call it. It:
  - checks the rule
  - stores or deletes the row
  - reloads the rules (`loadMemberAccessAdmin`)
  - forgets what the frontend context evaluated
  - rebuilds every session
  - records the event `member_access/update` with `before` and `after`
- `null` takes the rule of the admin back, and the next source holds again. `false` closes the resource.
- **Lifetime:** the rules are loaded on boot and outlast every boot.

### 2. Extension

An extension declares its rules on every boot, in its `init`, and hubsome keeps them in memory only. When an
extension is taken away, its rules go with it.

- **Custom resource:** `member_access_extension` in `resource/initialize`. The hooks an extension is handed
  (`utility.hook`) take the rule off before the hook runs and register it with the code of the extension
  (`getHookForExtension` in `scripts/core/context/shared.ts`). Called without an extension, `resource/initialize`
  refuses `member_access_extension`.
- **Resource of hubsome:** `utility.memberAccess.native(resource, rule)`. It refuses a custom resource
  (use `resource/initialize`) and a resource that is not openable.
- **Two extensions, one resource:** when two extensions declare rules for the same resource, the later one wins and
  the log warns.
- **Clearing:** on boot, `clearMemberAccessExtension` runs before the extensions are initialized.

### 3. hubsome

- **`member` and every custom resource on the member template:** themselves only, the fields of the profile only.
  ```ts
  {
      read: { path: ["uuid"], equals: { me: true } },
      update: { ref: "read" },
      field_default: { read: true, create: false, update: false },
      field: {
          password: { read: false, create: false, update: false }, data: { read: false, create: false, update: false },
          first_name: { read: true, update: true }, last_name: { read: true, update: true }, gender_uuid: { read: true, update: true }
      }
  }
  ```
  An extension may replace it. Open Cuisine, for example, adds the people a member shares a collection with.
- **Every resource of hubsome with `isVisible`:** `{ read: true }`. Which items are read is decided by `isVisible`,
  see [Visibility](#visibility-of-the-resources-of-hubsome).

### 4. none

Closed. The member API refuses the resource, and the frontend context does not hold it.

## Which resources rules may open

Not every resource may be opened to members, and that includes the admin (`isMemberAccessOpenable`):

| Resource | Openable |
|---|---|
| custom resources | always |
| `member` and the custom resources on the member template | always |
| resources of hubsome with `isVisible` in `database/<code>/shared.ts` | always |
| resources of hubsome with `export const memberAccessAllowed = true` in `database/<code>/shared.ts` | always |
| every other resource of hubsome (`user`, `token`, `api`, `setting`, `webhook`, …) | never |

Today `memberAccessAllowed` is set for these resources: `business`, `cart`, `collection`, `membership`, `order`,
`payment`, `share`, `subscription`, `subscription_plan`, `tag`, `voucher`.

The lock is there because fields without a rule of their own are readable (see [Fields](#fields)). A `read: true`
on `user` would put the password hashes into every page. A resource that holds data of the system therefore never
says it is openable.

This concerns only what members see. Extensions keep using every hook on the server (`user/create`, `token/create`,
`api/create`, `cache/get-resource("user")`, …), see
[What is not bound to member access](#what-is-not-bound-to-member-access).

A new resource of hubsome is closed until its `shared.ts` says otherwise:

- it gets `isVisible` when it is read by everybody, as far as it is visible
- it gets `memberAccessAllowed = true` when rules may open it

## Visibility of the resources of hubsome

### Published

Before its own check, every resource is checked for `published` (`isVisibleTo` in `scripts/shared/visibility.ts`):
an item of a resource whose table has the column `published` is delivered outside the backend only once it is
published. This holds for `page`, `post`, `article`, `tag`, `collection`, `promotion`, `file` and every custom
resource on a template with the column (blank, article, page, post) - found by the schema, no list in the code names
them.

| Where | An item that is not published |
|---|---|
| Backend | shown |
| Frontend context (`@root.<resource>`), member API, listeners under enforce | left out, but for its author (`created_by`) |
| Its own page (an alias), the sitemap | left out (`isItemPublished`) |
| API keys, the MCP | reached only by a key with `config.access.unpublished: true` (off for a new key), see [api.md](api.md#published-and-unpublished-items) |
| Extension code on the server | reached |

`active` means something else: whether a function or an account is switched on - an api key, a webhook, a mailbox,
a script, a cookie, a payment method, a voucher, a policy, a member, a user, a business. A business that is not active
lets none of its members sign in and grants nothing through a policy (it still excludes).

A member writes `published` only where a rule names the field (`field.published`), `field_default` does not open
it. An item a member creates through the member API is published.

### isVisible

A resource of hubsome that is open for reading exports `isVisible(item, reader)` from `database/<code>/shared.ts`
(type `ResourceVisibility`). `scripts/shared/visibility.ts` finds it by this convention, and no list in the code
names these resources.

```ts
type ResourceReader = { item: Record<string, unknown> & { uuid: string }; resource: string } | null; // null: a guest
type ResourceVisibility = (item: Record<string, unknown>, reader: ResourceReader) => boolean;
```

| Resource | `isVisible` |
|---|---|
| `page`, `post` | a policy (its own or one of its collections) lets the reader in |
| `article` | not bound to a membership, and a policy lets the reader in |
| `promotion` | always |
| `file` | a file, not a folder, and a policy lets the reader in |
| `global` | not encrypted. An encrypted value never leaves the server. |
| `field` | always (definitions, no content) |
| `unit`, `country`, `currency`, `tax_rate`, `gender` | always |

`published` and `isVisible` are a ceiling. `evaluateAction` checks them before any rule, so no rule of an admin or an
extension shows more of such a resource. A rule can only narrow it. Two exceptions, where the rule alone decides:

- **An item to create** - nobody is shown it yet.
- **An item the member created** (`created_by` is the member), e.g. an article a member created and that is not
  published yet: its author reads, changes and deletes it as a draft, as far as the rule lets them. Everybody else still
  sees it only once it is visible.

The frontend shows a member exactly this: `getMember` builds `session.member.page`, `session.member.post` and
`session.member.article` (with the custom media of each article) with the same functions.

## Evaluation

`evaluateAction(resource, action, item, context)` in `evaluate.ts` decides one action on one item:

```mermaid
flowchart TD
    A([evaluateAction]) --> B{rule?}
    B -- none --> X([false])
    B -- yes --> C{paths of the rule<br/>broken?}
    C -- yes --> X
    C -- no --> D{isVisible of a resource<br/>of hubsome lets it through?}
    D -- no --> X
    D -- yes --> E{rule leads back to itself<br/>for this item?}
    E -- yes --> X
    E -- no --> F[evaluate the condition of the action]
    F --> R([true / false])
```

`MemberAccessContext` holds what one evaluation shares, one per request:

- `me`: the member, `null` for a guest
- `referenced`: the uuids per `referenced_by` that were read once
- `stack`: the rules being evaluated, so a loop ends
- `broken`: the rules with broken paths, checked once
- `reader`: the stored item of the member, which `isVisible` checks policies with

`filterReadable(resource, items, context)` is the read of a list.

## Fields

`isFieldAllowed(resource, rule, field, "read" | "create" | "update")`:

1. No rule: no field.
2. `password` and `data` of a member (or a resource on the member template): never, whatever the rule
   says.
3. Reading: `rule.field[field].read`, else `rule.field_default.read`, else **`true`**.
4. Writing, as an item is created (`create`) or changed (`update`): `rule.field[field][kind]`, else
   `rule.field_default[kind]`, else **`true`**. For a resource of hubsome the last fallback
   is **`false`**: its columns hold what the shop or the site relies on (prices, stock, `published`), so a rule names the
   fields a member may write.

A field may be written as an item is created and not changed afterwards - set once:

```json
{
    "create": true,
    "update": { "path": ["created_by"], "equals": { "me": true } },
    "field": { "recipe": { "create": true, "update": false } }
}
```

A member picks the recipe a rating is about as they create it, and changes the stars and the comment later, but
never moves the rating to another recipe.

A change is checked in the fields it changes: an app may send a field it can not change as it is.

The member API leaves the unreadable fields out of every item (`toMemberItem` in `item.ts`). The frontend context
removes them from `@root.<resource>`, and from `session.member` the secrets and what the rule of the member hides.

A write is refused when it sends a field the member may not write (`field_not_writable`). Which fields a member may
send at all:

- the fields of the resource
- `uuid` on create
- for `member` and the member template, `first_name`, `last_name`, `gender_uuid` and `email`
- for a resource of hubsome, its columns (`database/<code>/setup.ts`) but the bookkeeping (`id`, `uuid`, who created
  and changed it, when)

## Member tokens

A member token is an `access` token whose resource is `member` or a custom resource on the member template.

```mermaid
sequenceDiagram
    participant App
    participant Browser
    participant hubsome
    App->>Browser: GET /signin/authorize?client_id&redirect_uri&state&code_challenge&device
    Browser->>hubsome: signin (passkey or 6-digit code of the mail)
    hubsome-->>Browser: redirect <redirect_uri>?code&state
    Browser-->>App: code
    App->>hubsome: POST /signin/token { code, code_verifier, client_id, redirect_uri }
    hubsome-->>App: member token
    App->>hubsome: Authorization: Bearer <token> → /api/...
    hubsome->>hubsome: session context of the member (getMemberToken)
```

- An extension registers the app first with `utility.api.client({ id, name, redirect_uri, grant })`.
  `DELETE /signin/token` revokes the token.

### Devices without a browser

A TV signs in with a code the member confirms elsewhere, like RFC 8628. The client needs `grant: ["device_code"]`;
without `authorization_code` in `grant` it needs no `redirect_uri` and `/signin/authorize` refuses it.

```mermaid
sequenceDiagram
    participant TV
    participant Member as Browser or phone app
    participant hubsome
    TV->>hubsome: POST /signin/device/code { client_id, device }
    hubsome-->>TV: device_code, user_code, verification_uri(_complete), expires_in, interval
    Member->>hubsome: GET /signin/device/verify?user_code (session or member token)
    Member->>hubsome: POST /signin/device/confirm { user_code, approve, name }
    loop every interval
        TV->>hubsome: POST /signin/device/token { client_id, device_code }
        hubsome-->>TV: authorization_pending | slow_down | access_denied | expired_token
    end
    hubsome-->>TV: member token (as from POST /signin/token)
```

- **Storage:** a token of the type `device_authorization`, the `device_code` as its hash, the `user_code` (8 of 20
  consonants, shown as `BCDF-GHJK`), the status and the polling state in its config. It belongs to the resource
  `device` with a uuid of its own until a member approves it, then to the member. It lives ten minutes and is used up
  once the device took its token.
- **`verification_uri`** is `/device` of the instance - a restricted page of the theme. A visitor who is not signed in
  comes back to it after the signin (`signin_return` in the session, `routes/frontend/index.ts`).
- **Confirming:** with the session of a signed in browser (json only), or with a member token, e.g. the app on a phone
  that scanned the QR code of `verification_uri_complete`. Lookups and confirmations count 20 per member and
  15 minutes.
- **Polling:** asking sooner than `interval` answers `slow_down` and adds 5 seconds; `limitPoll` (400 per 15 minutes
  and address) on top.
- The member token is named after the name given on confirming, else the device, and is listed among the devices.
- **Settings:** the times, the code and the limits named here are the defaults of `signin` in `app/src/config.ts`
  (`SigninConfig`), together with those of the app signin, the return to a restricted page and the rate limits of the
  signin routes. Changing the alphabet or the length of the code needs the apps changed as well, which check a code
  before they send it.
- **Session context:** every request is answered from a session context of the member, as if they were signed in
  in the browser (`getMemberToken` in `scripts/route/context.ts`).
  - It is cached under `member_token:<token uuid>` in the frontend session cache, and it has no row in `session`.
  - It is dropped after an hour without a request (`set(..., { idleMs })`, `sweepIdle` every ten minutes) and when
    the token is revoked.
  - It is rebuilt when the language of the request changes.
- **Rate limit:** each token counts on its own, `API_MEMBER_REQUEST_PER_WINDOW` (default 300 per minute).
- **Refused:** the routes for API keys only (`routeApiOnly` in `routes/api/shared.ts`: `status`, `media`,
  `linkage`, `order`, `backup` and the administration) and the MCP answer a member token with 403
  `member_token_not_allowed`.
- **Endpoints of extensions** (`utility.api.register`) see the member as `session.issuer.frontend`.

## Member API

`routes/api/member-access.ts` answers member tokens - and API keys that act for a member, which are signed in as
that member like a member token, within the rights of the key (see [api.md](api.md#a-key-acting-for-a-member)).
Other API keys keep their own routes.

A resource is answered when it has rules and its path is not in `routeApiOnly` (`isMemberApiResource`). That
includes the batch, so `routeApiOnly` can not be bypassed through it.

### Routes

| Route | What |
|---|---|
| `GET /api/<code>` | The readable items. Without `include=data` only their uuids. With `include=data`: `items`, `total`, `more`, paged by `offset` and `limit` (default 500, at most 1000). `updated_since=` keeps the items changed since then. |
| `GET /api/<code>/<uuid>` | One item, 404 when it can not be read |
| `POST /api/<code>` | Creates an item, the uuid may come from the client (409 `uuid_taken`) |
| `PATCH /api/<code>/<uuid>` | Changes the given fields (hook `shared/patch`). `If-Unmodified-Since` gives a 409 `modified` with the current item, when it was changed meanwhile. |
| `DELETE /api/<code>/<uuid>` | Deletes, `If-Unmodified-Since` as above |
| `GET /api/changes?since=&resources=` | The change feed, see below |
| `POST /api/batch` | Up to 500 operations in order, see below |
| `POST /api/<code>/<uuid>/media/<type>` | An image as the body (`image/jpeg`, `image/png`, `image/webp`): the title image (`avatar`) or one of a `multi_media` field. Needs `update` on the item and on the field. |
| `DELETE /api/<code>/<uuid>/media/<type>{/<name>}` | Removes an image |
| `GET /api/member/<uuid>/device`, `DELETE /api/member/<uuid>/device/<token>` | The signed-in devices of the member: their own member tokens |

An item has one shape when it is read and when it is written:

- it is flat
- a relation is a uuid, a relation to many `[{ uuid, data }]`
- `media` holds the images by type, with the URLs of their sizes
- only readable fields are included

### What the hooks can write for a member

Independent of the rules (`isMemberAccessWritable`):

| Resource | create | update | delete |
|---|---|---|---|
| custom resource | yes | yes | yes |
| `member`, member template | no | yes | no |
| resource of hubsome | as the api offers it | as the api offers it | as the api offers it |

Members sign up and delete their account elsewhere. A resource of hubsome is written as far as `apiNativeResource`
offers the action (e.g. `article`, `tag`, `page`, but not `order` or `file`, and never one of the administration) and
with its own hooks (`article/create`, `article/delete`, changes through `shared/patch`) - in the fields the rule names
only (see [Fields](#fields)):

```ts
article: {
    read: true,
    create: true,
    field: { name: { create: true, update: true }, description: { create: true, update: true } }
}
```

### A write

```mermaid
sequenceDiagram
    participant App
    participant API as Member API
    participant Rules
    participant Hook as shared/* hook
    App->>API: POST/PATCH/DELETE
    API->>API: writable for members? (isMemberAccessWritable)
    API->>API: only writable fields? (field_not_writable)
    API->>Rules: create / update (old and new item) / delete
    API->>Rules: every relation points at something readable (reference_not_visible)
    API->>API: validators of the extensions (may refuse or complete)
    API->>Hook: write as the system
    Hook-->>App: the item as the member reads it
```

An update has to pass the rule twice, once on the stored item and once on the item as it would be. So nobody can
move an item where they lose it, or into a collection that is not theirs. A cascade of `on_delete` runs as the
system and needs no rights of the member.

### Change feed

`GET /api/changes?since=<cursor>&resources=a,b`:

- **Default resources:** without `resources`, every resource the member API answers.
- **`changes`:** the readable items changed since `since`, as members read them. Paged by `offset`/`limit`
  (default 1000, at most 2000), with `more` and `next_offset`.
- **`present`:** per resource, the count of the readable uuids and a sha256 over them. A client compares them with
  what it holds and finds deletions and items it may no longer read.
- **`cursor`:** the time of the answer, the `since` of the next request.

### Batch

`POST /api/batch { operations: [{ id, method, path, body?, if_unmodified_since? }] }`:

- **Order:** the operations run in order, and the sessions are rebuilt once at the end
  (`runWithDeferredRebuild`).
- **Results:** each result carries the `id` of its operation, a `status`, and `data` or `error` and `code`.
- **Endpoints of extensions** (e.g. `/recipe/<uuid>/duplicate`) are answered as the member.
- **DELETE:** a DELETE of something already gone answers 200, as an outbox may send it twice.

## Frontend context

`getShared` (`scripts/route/context.ts`) puts every resource with rules into the context, custom or of hubsome. A
resource without rules (source `none`) is `null` there. Afterwards `applyMemberAccessToContext`
(`scripts/member-access/context.ts`) filters each one for the member, or for the guest.

```mermaid
flowchart TD
    A[request or session rebuild] --> B[getFrontendPublic<br/>navigation, cookies]
    B --> C[getShared<br/>every resource with rules, as it is<br/>a resource without rules: null]
    C --> D{signed in?}
    D -- yes --> E[getMember<br/>session.member, its pages, posts, cart]
    D -- no --> F
    E --> F[applyMemberAccessToContext<br/>items the reader may read, fields they may read]
    F --> G[(session cache)]
```

- **Guests:** what holds for nobody signed in. Mostly the resources with `isVisible`, plus whatever rules open
  with `true`.
- **Caching:** which uuids a member reads is evaluated once per member and resource, and kept until something it
  depends on changes:
  - the items of the resource
  - the resources its rules lead through (paths, `referenced_by`)
  - for a rule with `policy`, the member
  - for a resource with `isVisible`, also `policy`, `collection`, `business`, `membership` and the member
  - `resource`, `field`, a new rule of the admin and every boot forget everything
- **Not filtered:** relations the cache resolved to objects (e.g. the members of a collection inside a collection).
- **Example, a theme for orders:** an extension opens `order`:
  ```ts
  utility.memberAccess.native("order", {
      read: a.or(a.field("member").is(a.me), a.inPolicy("order_team"))
  });
  ```
  The members of the policy `order_team` then find every order in `@root.order`, everybody else only their own.
  Alternatively the admin sets the rule in the backend.
- **Server-only data:** a theme never gets the encrypted globals or the resources that are not openable. An
  extension reads them on the server and hands out only what follows from them (a listener, an endpoint, a value
  that is not secret).

## Listeners under enforce

An extension opts in with `"member_access": { "enforce": true }` in its `config.json` (`scripts/member-access/enforce.ts`).
While one of its listeners runs:

- **Writes:** `shared/create`, `shared/update`, `shared/patch` and `shared/delete` are checked as the member of the
  session, with the rules and validators of the member API, and only on the fields the write changes. A guest
  writes nothing (`not_signed_in`). A resource without rules can not be written (`no_rule`).
- **Reads:** `cache/get-resource` and `cache/get-resource-by-key` return what the member may read. A resource
  without rules is returned as it is. Unlike the frontend context, which leaves it out, a listener may need e.g.
  the users of the backend.
- **Passing the rules:** `{ as: "system" }` on one of these hooks, or `utility.memberAccess.asSystem(callback)`,
  passes the rules. The event records `data.as: "system"`.
- **What the hook does along the way** (a cascade, the update of a patch) runs as the system. Only the call of the
  listener is checked.
- **Not checked:** endpoints of extensions and the other hooks (`member/update`, media, tokens).

Without `enforce`, the listeners of an extension work as before.

## Validators

`utility.memberAccess.validator(resource, { description, create?, update?, delete? })`:

- **When:** a validator runs after the rules allowed a write, in the member API and under enforce.
- **What it may do:** it throws `utility.status(422, "<reason>", "<message>")` to refuse, or returns completed data
  (e.g. a slug from the name). It never opens anything.
- **Order:** several validators of a resource run in order, and each one gets the data the one before returned.
- **Arguments:** `create(me, null, data)`, `update(me, item, changedFields)`, `delete(me, item)`.
- **Backend:** lists them per resource, with the extension and the description.

## Delete behaviour

A relation field may say what happens to its items when the item it points at is deleted. The extension sets it as
`on_delete` with the fields of `resource/initialize` (`scripts/shared/on-delete.ts`):

| `on_delete` | When the target is deleted |
|---|---|
| `restrict` | the delete is refused (409 `in_use`) while something points at it |
| `cascade` | the items pointing at it are deleted first, with their own `on_delete` |
| `nullify` | the reference is taken out: a `select` becomes `null`, a `multi_select` loses the link |
| none | nothing, as before |

These run as the system. A member who may delete a collection deletes its recipes with it, even those they could
not delete one by one.

## Backend

- **One page for every resource:** „Mitgliederzugriff“ (`/@hubsome/member-access`, route
  `routes/backend/member-access.ts`). It lists the custom resources and the openable resources of hubsome, each with
  the source of its rules. `?resource=<code>` opens one, e.g. `/@hubsome/member-access?resource=page`.
- **Links there:**
  - the settings, below the policies
  - an icon (`icons/member-access.svg`) on the overview and the edit page of each such resource
  - a tile on the page of a custom resource (with the source of its rules)
  - the overview of the resources
- **What each view shows** (partial `views/partials/member-access.hbs`, data from the helper `memberAccess`, which
  answers in the backend only):
  - the rule that holds, and where it comes from (the admin, the extension by name, hubsome), or that the resource is
    closed, on purpose or for lack of rules. The rule is shown in a JSON editor that is read only, with the
    highlighting of the syntax (partial `input/editor` with `readonly=true`).
  - the problems of its paths
  - whether the frontend context holds the resource, and which extensions enforce
  - the relation fields with their `on_delete`
  - the validators
  - the own rule, in a JSON editor with one card (partial `input/editor` with `fixed=true`): it highlights the
    syntax and shows invalid JSON below the card.
- **Saving and taking back:** the listener `resource/member-access-update` calls the hook `member_access/update`.
  - **Saving:** the listener reads the JSON card from the field of the editor. An empty field means the editor did
    not start, and the listener refuses it, so the rule can not be taken back by mistake.
  - **Taking back:** an empty card, or „Regeln der Extension verwenden“, takes the rule back.
  - **Afterwards:** the page loads anew. A refresh would leave the editors without their script, as it does not run
    the scripts it brings.

## Lifecycle and caches

```mermaid
sequenceDiagram
    participant Boot
    participant Rules as rules.ts
    participant Ext as Extensions
    participant Ctx as context.ts
    Boot->>Boot: core cache
    Boot->>Rules: loadMemberAccessAdmin (table)
    Boot->>Rules: clearMemberAccessExtension, validators cleared
    Boot->>Ext: init of each extension
    Ext->>Rules: resource/initialize (member_access_extension), memberAccess.native
    Ext->>Rules: memberAccess.validator
    Boot->>Ctx: clearMemberAccessContext
    Boot->>Boot: session caches cleared
```

| Changes | What happens |
|---|---|
| rule of the admin | table, `loadMemberAccessAdmin`, `clearMemberAccessContext`, every session rebuilt |
| rules of an extension | only with a boot |
| items of a resource | the readable uuids of that resource and of those depending on it are forgotten (`core.cache.core` emits `change`) |
| `resource`, `field` | everything evaluated is forgotten |
| a member token revoked | its session context is dropped |

## What is not bound to member access

- **Extension code on the server** (listeners without enforce, endpoints, `init`): every hook, every resource
  (`cache/get-resource`), the decrypted globals. Under enforce, `asSystem` does the same.
- **API keys:** their own permissions (`config.resource[<code>].permission`). Their context holds the same
  resources as the frontend, without member filtering, bounded by `isVisible` for a guest. Files are kept whatever
  their policy, as they always were.
- **Backend users:** the backend, with their roles.

## Errors

Every refusal is a `StatusError` (`scripts/shared/status.ts`): HTTP code, a stable `reason`, a message for people,
optional `data`. The API answers `{ status: "error", error, code: reason, data? }`. Extensions throw the same with
`utility.status(code, reason, message, data?)`. For a member token:

- a text an extension throws becomes a 422 with the text
- anything else becomes a 500 without details

| Code | reason | When |
|---|---|---|
| 401 | `no_member_token` | no member token |
| 403 | `member_token_not_allowed` | a route for API keys only |
| 403 | `not_readable`, `not_creatable`, `not_writable`, `not_deletable` | the resource can not be read or written this way |
| 403 | `not_allowed` | the rule does not allow it for this item |
| 404 | `not_found` | not there, or not readable |
| 405 | `method_not_allowed` | the method is not answered for the path |
| 409 | `uuid_taken`, `modified`, `in_use` | uuid exists, changed meanwhile, still referenced (`restrict`) |
| 415 | `invalid_image` | not jpeg, png or webp |
| 422 | `field_not_writable`, `reference_not_visible`, `invalid_uuid`, `invalid_batch`, `missing_name` | the write itself |
| 403 | `not_signed_in`, `no_rule`, `field_not_writable`, `reference_not_visible` | the same under enforce |
| 400 / 422 | `not_openable`, `rule_invalid` | saving a rule of the admin |

## Files

| File | What |
|---|---|
| `scripts/member-access/rules.ts` | sources, precedence, openable resources, field rules |
| `scripts/member-access/evaluate.ts` | conditions, `evaluateAction`, `filterReadable` |
| `scripts/member-access/validate.ts` | shape and paths of a rule |
| `scripts/member-access/builder.ts` | `utility.memberAccess.builder` |
| `scripts/member-access/validator.ts` | validators of extensions |
| `scripts/member-access/context.ts` | the frontend context, its cache |
| `scripts/member-access/enforce.ts` | listeners under enforce |
| `scripts/member-access/item.ts` | the shape of an item for members |
| `scripts/shared/visibility.ts` | `isVisible`, `memberAccessAllowed` by convention |
| `scripts/shared/permission.ts` | the four actions |
| `scripts/shared/on-delete.ts` | `restrict`, `cascade`, `nullify` |
| `scripts/database/member_access/` | the table of the admin rules |
| `scripts/hook/member_access/update.ts` | saving a rule of the admin |
| `scripts/route/context.ts` | `getShared`, `getMember`, `getMemberToken` |
| `scripts/core/context/shared.ts` | `utility.memberAccess`, the hooks of an extension |
| `routes/api/member-access.ts` | the member API |
| `routes/api/shared.ts` | `routeApiOnly`, authentication of member tokens |
| `scripts/helper/member_access.ts` (what the backend shows), `views/partials/member-access.hbs`, `views/site/member-access/index.hbs`, `routes/backend/member-access.ts` | backend |
| `scripts/listener/resource/member-access-update.ts` | saving and taking back a rule in the backend |
| `views/partials/input/editor.hbs`, `static/assets/scripts/editor.ts` | the JSON editor (`fixed`, `readonly`) |
