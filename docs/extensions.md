# Extensions

An extension adds server logic to a theme: custom resources, API endpoints, raw HTTP routes, event handlers, member
access rules, cards of the editor, apps that sign members in, AI tools and default data such as pages and email
templates. This document is for extension developers. It assumes the basics of [themes.md](themes.md): the listener
signature, the utility and the template context. Every member of the utility is in [utility.md](utility.md), every
hook with its signature in [hooks.md](hooks.md), the types it takes and returns in [types.md](types.md), the events
of every resource in [resources.md](resources.md).

## Contents

1. [Where extensions live](#where-extensions-live)
2. [init and idempotency](#init-and-idempotency)
3. [Listeners of an extension](#listeners-of-an-extension)
4. [API endpoints](#api-endpoints)
5. [The extension context](#the-extension-context)
6. [Exports for templates](#exports-for-templates)
7. [Raw HTTP routes](#raw-http-routes)
8. [Events for extensions](#events-for-extensions)
9. [Member access](#member-access)
10. [Apps and the status of the instance](#apps-and-the-status-of-the-instance)
11. [Cards of the editor](#cards-of-the-editor)
12. [Patterns of the editor](#patterns-of-the-editor)
13. [Custom resources and addresses](#custom-resources-and-addresses)
14. [AI tools](#ai-tools)
15. [Entries of the search](#entries-of-the-search)
16. [Schedule jobs](#schedule-jobs)
17. [Background jobs](#background-jobs)
18. [Data an extension brings](#data-an-extension-brings)

## Where extensions live

Extensions are part of a theme, in `extensions/<directory>/`. The theme lists them as named exports of
`extensions/index.js`; the name of the export is the code of the extension.

```js
// extensions/index.js
import * as myExtension from "./my-extension/index.js";
export { myExtension };
```

```
extensions/my-extension/
    config.json     { "information": { name, version, description, author, license }, … }   (required)
    index.js        exports init, listeners and other functions
```

```js
// extensions/my-extension/index.js
import listeners from "./listeners/index.js";

/** runs on every boot of hubsome - must be idempotent */
async function init(utility) {
    try {
        await utility.hook["resource/initialize"]({
            code: "event_location", name: "Location", template: "shared", identifier: "name",
            created_by: "my_extension",
            field: [
                { code: "name", name: "Name", type: "text", localize: true, unique: true },
                { code: "photo", name: "Photos", type: "multi_media" }
            ]
        });
    } catch (error) { console.log(error); }

    utility.api.register("/locations/:uuid", "get", async (options, session, context) => {
        return utility.hook["cache/get-resource-by-key"]("event_location", "uuid", options.uuid);
    }, { internal: true, restricted: false });
}

export { init, listeners };
```

The type of the module is `ExtensionImport`, the type of `config.json` is `ExtensionConfig`. Besides
`information`, `config.json` may declare endpoints without code (`setting.core.api.register`, see below),
additions to the API answers of a resource (`setting.core.api.extend`) and `member_access.enforce`.

Its JSON Schema is published at `https://hubsome.dev/schema/extension-config.json`
([docs/schema/extension-config.json](schema/extension-config.json)): name it with `"$schema"`, and the editor
completes the keys, shows what each does and marks the ones hubsome does not know. hubsome checks the file against the
same schema on every boot and writes what does not match into the log as a warning - the extension is still loaded.

```json
{
    "$schema": "https://hubsome.dev/schema/extension-config.json",
    "information": { "name": "My extension", "version": "1.0.0", "description": "", "author": "", "license": "MIT" },
    "setting": {
        "core": {
            "api": {
                "register": [{ "method": "get", "path": "/report/:uuid", "callback": "report", "restricted": false }],
                "extend": { "article": [{ "id": "rating", "callback": "rating", "async": true, "property": { "exclude": [] } }] }
            }
        }
    },
    "member_access": { "enforce": true }
}
```

| Key | What it does |
|---|---|
| `$schema` | The JSON Schema of the file, for the editor. hubsome does not read it |
| `information` | Name, version, description, author and license |
| `setting.core.api.register` | Endpoints without code, see [API endpoints](#api-endpoints) |
| `setting.core.api.extend` | By the code of a resource: `{ id, callback, async?, property?: { exclude? } }`. The export `callback` is called with `(options, session, context)` for every item of the resource the API answers, its result is added under `id`, without the keys of `property.exclude`. A failing export adds `null` |
| `member_access.enforce` | `true`: the listeners of the extension read and write as the member of the session, see [Member access](#member-access) |

## init and idempotency

`init(utility)` runs on every boot, after the caches of hubsome are built and before the website opens. The utility
is the shared context without a session: `hook`, `api`, `http`, `event`, `editor`, `memberAccess`, `status`,
`locale`, `email` and `engine`.

- **It runs on every boot**, also after every update of hubsome. Guard everything:
  - `resource/initialize`, `page/initialize`, `navigation/initialize`, `template/initialize`, `locale/initialize`
    and `shared/initialize` are safe to repeat. Pages and navigations may keep what was changed in the backend, see
    [Content the backend may change](#content-the-backend-may-change).
  - `tag/create` throws when the tag exists, `collection/create` creates a duplicate. Check the cache first with
    `cache/get-resource-by-key`.
  - Put each step in its own `try`, so one failure does not stop the others. What `init` throws is logged and the
    boot goes on without the rest of it.
  - Use fixed uuids for data the code refers to.
- **`created_by` and the `source` of events** should be the code of the extension.
- **What `init` registers holds for this boot only.** Endpoints, routes, event handlers, cards, app clients, rules,
  validators, tools of the AI and sources of the search are cleared on every boot, before the extensions are initialized again. An extension taken away
  takes them along.
- **Cards registered in `init`** make hubsome compile the content of pages and posts again once, so cards of an
  extension render on the first boot after it was added.

## Listeners of an extension

`listeners` is a map of names to functions with the signature of a theme listener,
`(target, options, context, utility)` (type `ListenerFrontend`). They are merged into the listeners of the theme and
overwrite those with the same name. The listeners of hubsome are prefixed with `@hubsome/`, so they never collide.
What a listener gets, what of it to trust and how it runs is in [themes.md](themes.md#a-listener).

Their `utility` is the one of a listener, the same as for a theme: with `client`, the values of the event and the
modules of the extensions under `extension`. It is not the utility of the other functions of the extension - `init`
gets the shared one without a session, an endpoint or an export the shared one with the record, `socket.emit` and
`store` of the extension, see [utility.md](utility.md#where-the-utility-is-available). `utility.extension` holds the
modules of the extensions as they export them: a function called from there is a plain call and gets only the
arguments the listener passes - no record, no `store`.

With `"member_access": { "enforce": true }` in `config.json`, the listeners of the extension read and write as the
member of the session: the hooks apply the member access rules, see [Member access](#member-access).

## API endpoints

`utility.api.register(path, method, callback, { internal, restricted, session })` adds `/api<path>`.

- **Path:** any number of static and `:param` segments, e.g. `/report`, `/report/:uuid`, `/order/:uuid/refund`.
  The first segment must be free: hubsome refuses a path whose first segment it answers itself - `health`, `status`,
  `media`, `linkage`, `backup`, `changes`, `batch`, the code of any resource of hubsome (`page`, `article`, `order`,
  `member`, …) and a version such as `v1`. If the first segment is the code of a custom resource, the resource API
  of hubsome answers `/`, `/:uuid` and `POST` there, so pick other first segments for endpoints of your own.
- **Parameters:** `:param` segments arrive in `options`, merged with the query (`get`) or the body (other methods).
- **Callback:** `(options, session, context)` - the options, the session cache of the caller (`null` without a
  session) and the [extension context](#the-extension-context). It returns the data of the answer or throws.
  `utility.status(code, reason, message, data?)` keeps its code and `code: <reason>` for every caller; a text it
  throws is answered with 422, anything else with 500.
- **`internal: true`:** reachable from the `api` helper and from `window.hubsome.fetchApi` on the website. Other
  callers get 403 unless the endpoint is also `restricted` and they bring an API key.
- **`restricted: true`:** requires an API key (`Authorization: Bearer …`) with a permission on the first segment of
  the path. The method sets the permission: `get` = read, `post` = create, `put` and `patch` = update, `delete` =
  delete. A key sees only the properties its settings allow.
- **`session: false`:** answers without a session: none is created or read, and no session cookie is set. For
  endpoints other servers call regularly, which would otherwise leave a session behind on every call. Only for public
  endpoints (neither `restricted` nor `internal`, else the registration is refused), and a member token is not taken
  there.
- **Member tokens:** an endpoint answers a member token like a signed-in member. The session context holds
  `session.issuer.frontend` and `session.member`. See [member-access.md](member-access.md).
- **Without code:** endpoints can be declared in `config.json` under `setting.core.api.register` as
  `{ method, path, callback, restricted, internal, session?, id? }`, with `callback` naming an export of the
  extension. `restricted` is `true` and `internal` `false` unless set.

```mermaid
flowchart TD
    A[request to /api/...] --> B{endpoint of an extension?}
    B -- no --> C[the API of hubsome]
    B -- yes --> D{internal and called from the website?}
    D -- yes --> G[callback]
    D -- no --> E{restricted?}
    E -- no --> F{Bearer token given?}
    E -- yes --> H{API key with permission?}
    H -- no --> X[401 or 403]
    H -- yes --> G
    F -- member token --> I[session of the member] --> G
    F -- no --> G
```

## The extension context

The third argument of an endpoint callback and of an export called from a template (type `ContextExtension`) adds
to the shared utility:

| Member | What it does |
|---|---|
| `extension` | The record of the extension: `uuid`, `code`, `name`, `version`, `config`, … |
| `socket.emit(route, data)` | Sends a message to the browser of the session, received with `window.socket.on(route, callback)`. `null` when there is no session |
| `store.update(data)` | Stores JSON data of the extension in its record, replacing what was there |
| `store.get()` | The data `store.update` stored, `null` while nothing was stored |

## Exports for templates

Any other named export of the extension can be called from a template with the `extension` helper:

```hbs
{{#extension "myExtension" "recommendations" option-limit=3 async=true}}
    {{#unless @loading}}{{#foreach items}}<li>{{title}}</li>{{/foreach}}{{/unless}}
{{/extension}}
```

The export is called with `(options, session, context)`: the `option-*` values, the session cache of the visitor
and the extension context. What it returns is merged into the context of the block. With `async=true` the result
is awaited, otherwise a promise is not resolved. See [Async blocks](themes.md#async-blocks).

## Raw HTTP routes

`utility.http.register(prefix, callback)` answers every request below a path prefix, whatever its method - for
CalDAV, incoming webhooks of other services, feeds.

- **Order:** it runs ahead of the session and of every other route, so the request gets neither a session nor a
  cookie. The callback authenticates on its own.
- **Callback:** gets `{ method, path, path_full, query, headers, body, origin }` and returns
  `{ status, headers?, body? }`.
- **Prefixes:** the longest registered prefix wins. `/` is not allowed.

## Events for extensions

An extension reacts to what hubsome records - the same events and patterns as the outgoing webhooks - in its
`init`:

```js
utility.event.on("subscription.update", async function (event) {
    // event.resource, event.resource_uuid, event.event, event.data …
});
utility.event.on("order.*", handler);
```

- A pattern is an event key (`subscription.update`), a prefix with a wildcard (`order.*`) or `*`.
- A handler runs after the event was recorded, in the background. The hook does not wait for it and is never
  failed by it. An error of a handler is logged and ends only that handler.
- It is not retried: what must not get lost belongs into hubsome, a handler derives what its extension needs from
  it.
- Registrations are cleared on every boot, before the extensions are initialized again.
- **Own events:** `utility.hook["event/create"]({ resource, resource_uuid, event, source: "<extension>", data })`.
  The parts of `event` are split by `/` (e.g. `lock/release`, sent as `<resource>.lock.release`), a `.` is refused.
- The catalogue of events and the webhooks are in [integrations.md](integrations.md).

## Member access

What members may do with the items of a resource, through the member API and on the pages. It is data, not code.
The whole logic with its order of precedence is in [member-access.md](member-access.md). An extension declares:

- **Rules**, written with `utility.memberAccess.builder`: for a custom resource as `member_access_extension` in
  `resource/initialize` (with `on_delete` on its relation fields), for a resource of hubsome with
  `utility.memberAccess.native(resource, rule)` - only the resources that allow it.
- **Validators**, `utility.memberAccess.validator(resource, { description, create?, update?, delete? })`, which
  refuse or complete a write of a member. They never open anything.
- **Account deletion**, `utility.member.onDelete({ description, check?, delete })`: when a member account is
  deleted, `check` may refuse it before anything is changed and `delete` removes what the extension keeps of the
  member - things hubsome can not know about, such as items shared with others. Subscriptions, relations with
  `on_delete`, member tokens and sessions are hubsome's (see [members.md](members.md#deleting-an-account)).
- **Data export**, `utility.member.onExport`: adds what the extension keeps of a member to the
  [export of their data](members.md#exporting-the-data-of-a-member), see [utility.md](utility.md).
- **Enforce:** with `"member_access": { "enforce": true }` in `config.json`, the listeners of the extension read
  and write as the member. `{ as: "system" }` as the options of a `shared/*` hook, or
  `utility.memberAccess.asSystem(callback)`, passes the rules; the event records `data.as: "system"`.

The rules are declared on every boot and kept in memory only, so an extension taken away takes its rules along.
The backend shows which extension they come from.

## Apps and the status of the instance

- **`utility.api.client({ id, name, redirect_uri, grant? })`** registers an app that members sign in to: through
  `/signin/authorize` (`grant` `authorization_code`, the default) with the exact addresses the instance may send the
  code back to, and/or with a code confirmed on `/device` (`device_code`, for a TV - `redirect_uri` may be empty
  then). The flow is in [member-access.md](member-access.md).
- **`utility.api.info(callback)`** adds the part of the extension to the public `GET /api/status/instance`, under
  its code - e.g. its version and which of its features are on. Nothing secret belongs in it.

## Cards of the editor

The content of pages, posts, templates, descriptions and fields of type `editor` is a list of cards. Each card makes
html, styles or scripts of its data when the content is compiled. How editors work with cards, the cards hubsome
brings, nesting, translation, the class prefix and the basic styles are described in [content.md](content.md). This
section is the contract for themes and extensions.

### What a theme provides

- **Classes:** the cards add classes with a prefix, `hs-` by default (`hs-image`, `hs-callout hs-callout-warning`,
  `hs-faq`, `hs-button hs-button-primary`, `hs-list hs-list-grid`, `hs-embed`, `hs-hero`, `hs-toc`, `hs-quote`,
  `hs-gallery`, `hs-video`, `hs-download`, `hs-buy`, `hs-pricing`, `hs-signin`, `hs-restricted-fallback`, …). The prefix is set in the backend
  (Settings → Theme → Content of the editor) and names the custom properties alike (`--hs-color-primary`,
  `--hs-color-info`, `--hs-color-tip`, `--hs-color-success`, `--hs-color-warning`, `--hs-color-danger`,
  `--hs-button-text`, `--hs-section-light`, `--hs-section-dark`, `--hs-section-dark-text`).
- **Basic styles:** hubsome brings styles that make every card readable without styles of the theme. A page gets those
  of the cards it shows. Their rules are in `:where(…)` and have no specificity, so any rule of the theme overrides
  them. A theme that styles the cards itself sets `setting.editor.default_styles` to `false` in its `config.json`.
- **Scripts of the cards:** the gallery (its lightbox), the video (the player, loaded on a click), the tabs and the
  diagrams bring a small script on the pages that show them. The one of the gallery and the video works on
  `a[data-lightbox]` and `a[data-video]`, also after a refresh. Without it, the links open the image or the video at the
  provider.
- **Template cards and the theme:** Members only and the pricing table link guests to the page `signin` (with
  `?redirect=`). The buy button and the pricing table show `cart_error` of `@hubsome/cart/add-article`. The pricing
  table subscribes with `{{stripe "button_subscription"}}`. The sign-in form uses `@hubsome/signin/request` and
  `@hubsome/signin/two-factor` and their temp values `signin_*`.
- **Partials for embedded items and lists:** the cards `embed` and `list` render an item with the partial
  `editor-embed-<resource>` (an embedded item) or `editor-list-<resource>` (an item of a list) of the theme, with the
  item as its context - e.g. `views/partials/editor-list-post.hbs`. Without one, hubsome renders its cover, its name
  and a link.

### Cards of an extension

`utility.editor.card(definition)` in `init` adds a card (type `EditorCardDefinition`). A card with fields is edited
as a form in the backend, so it needs no code there; its data is stored as the json of their values.

```js
utility.editor.card({
    type: "rating",                 // stored as "<extension code>/rating" - lowercase letters, digits and -
    kind: "element",                // the group in the selection: text, layout, element, data, visual, code
    group: "Shop",                  // optional: a group of its own instead, e.g. the name of a theme
    title: "Rating",                // terms of the backend, translated with its dictionary
    subtitle: "Stars and a short verdict",
    icon: "star",                   // a material icon of the backend; without it, the icon of extensions
    output: "html",                 // html: everywhere | template: handlebars, pages and posts only | code
    field: [
        { code: "stars", label: "Stars", type: "number", default: 5, required: true },
        { code: "verdict", label: "Verdict", type: "text", translate: true, description: "One sentence" },
        { code: "source", label: "Source", type: "url" },
        { code: "product", label: "Product", type: "resource", resource: "article" }
    ],
    render: (data, context) => {
        const stars = Math.min(Math.max(Number(data.stars) || 0, 0), 5);
        const source = context.url(data.source);
        return `<p class="${context.className("rating")}">${"★".repeat(stars)} ${context.escape(data.verdict)}${source ? ` <a href="${context.escape(source)}">↗</a>` : ""}</p>`;
    },
    style: ({ className }) => `:where(.${className("rating")}) { color: gold; }`
});
```

| Key | What it does |
|---|---|
| `type` | The name of the card, prefixed with the code of the extension when stored |
| `kind` | The group in the selection of cards: `code`, `text`, `layout`, `element`, `visual`, `data` |
| `group` | Optional: a group of its own in the selection instead of the one of its kind, e.g. the name of a theme - a term of the backend, translated. Cards that share it are offered together, after the groups of the kinds |
| `title`, `subtitle` | Terms of the backend, translated for the user |
| `icon` | A material icon of the backend, shown in the selection |
| `output` | `html`: markup only, usable everywhere, also in descriptions and emails. `template`: markup with handlebars, rendered with the page or post, for their content only. `code`: styles or scripts of a page, post or template |
| `trusted` | `true`: only an administrator writes the card; a member or an API key without admin rights is refused. Cards with the output `template` or `code` are always trusted |
| `translate` | The data of the card is text for people as a whole (e.g. markdown), translated along with the content |
| `field` | Edited as a form of these fields. Without it, the card has an editor of its own in the backend (text and code cards) |
| `render(data, context)` | Returns html, or `{ html, css, js }` - with `script: false` for a card that works without the `script` of its type -, or nothing to leave the card out. `data` is the parsed json of a card with fields, else its text |
| `style` | CSS, or a function of `{ prefix, className }` that gives it: the basic styles of the card. In the head of the pages that show a card of the type, once for all of them. For styles that depend on the data, use `css` of the output of `render` |
| `script` | JS, or a function of `{ prefix, className }` that gives it: the script of the card. On the pages that show a card of the type, run once as a module at the end of the page. For a script that depends on the data, use `js` of the output of `render` |
| `include` | The types of other cards whose `style` and `script` it needs as well, because its markup uses their classes - e.g. `["button"]` |

**A field** (type `EditorCardField`):

| Key | What it does |
|---|---|
| `code` | The key of its value in the data of the card |
| `label`, `description` | A term of the backend and a hint below it, both translated |
| `type` | `text`, `textarea`, `lines` (free texts, one per entry - e.g. the points of a list; given to `render` as a list of strings, text of a former `textarea` as one entry per line), `markdown` (made html when rendered), `url`, `number`, `boolean`, `select` (`option: [{ value, label }]`), `media` (an image of the media, chosen or uploaded), `resource` (the uuid of an item of `resource`), `link` (the uuid of anything with an address on the website - a page, a post, or an item with a slug and a page, also of a custom resource; chosen from a list grouped by resource, its address is `{{itemUrl "<uuid>"}}` in a card with the output `template`), `list` (repeated groups of `field`, not nested), `editor` (cards within the card, given to `render` as their html, already cleaned - `accept` limits the types it takes) |
| `required` | The field must have a value |
| `default` | The value of a new card |
| `translate` | Text for people, translated along with the content (`text`, `textarea`, `lines` - each entry on its own, `markdown`) |
| `inline` | `false`: the text of the field is not edited in the preview of the content (it is by default for `text`, `textarea`, `lines` and `markdown` marked `translate` - `markdown` as `context.markdown` renders it, unless two fields of the card hold the same text). For a text the card reads rather than shows as it is - one it compares with a word, splits or counts with: the preview marks each text with invisible characters to find it, which would change the result |
| `resource` | The resource of a field of type `resource`: `page`, `post`, `article`, `promotion`, `file` (a file of the file browser - no folders, no media) or `policy`, or `"$<code>"` for the value of another field. The user picks from the items their role may open in the backend |

**The render context** (type `EditorCardRenderContext`): `prefix`, `className(name)` (the prefix and the name),
`markdown(text)` (cleaned html of markdown), `escape(value)` (safe for html and for handlebars - a value of a card is
never a template), `url(value)` (http(s), mailto, tel or a path, else `null`) and `once(key)` (`true` the first time
a key is asked for while one content is compiled, for a script all cards of a type share).

- **Only what a page needs:** the cards of hubsome and those of extensions deliver `style` and `script` the same way. A
  card counts wherever it is shown - in the content, within another card, in a description, a field or a partial - and
  not in a block that is not rendered. A refresh and an async block (`api`, `async`, …) bring those of a card that was
  not on the page before. The elements are `<style data-core-type="card" data-card="<type>">` and
  `<script type="module" data-core-type="card" data-card="<type>">`.
- **Beside the html:** the api, the hooks and the context of a theme hold the same: `css` and `js` of a page, post or
  template, `<x>_css` and `<x>_js` of a description or an editor field - `style` and `script` of the types of its cards,
  then `css` and `js` of the content or of `render`. Each script of a type is put into a block of its own there.
- **On the website** none of them is put in by hand: a theme writes `{{{description_html}}}`, hubsome puts the css of a
  description that is shown into the head and its js at the end of the page, as a module - each once, as
  `data-core-type="content"`, after those of the types of cards.
- **The mark of a card:** hubsome finds the cards of a page by a mark in their html,
  `{{!-- hubsome:editor-card-asset <type> --}}` in the `html` of a page, post or partial,
  `<!-- hubsome:editor-card-asset <type> -->` in the html of a description, which is no template. The html of a
  description holds the `css` and `js` of `render` in a mark of its own, `<!-- hubsome:editor-content-asset … -->`. None
  of them gets into a page or an answer of the api; the html of the hooks and of the context has them - the only
  difference to the api. What an extension sends in another way than an endpoint of the api goes through
  `utility.editor.standalone(data)`, which takes them out.
- **Cards that come later:** `script` runs once. For the cards a refresh or an async block brings, listen on the document
  or use `window.hubsome?.on("render", …)`.
- **What `render`, `style` or `script` throws** leaves out the card or that part of it, not the page.
- **When the extension is gone,** its cards stay in the content, are left out when it is rendered and are kept as
  they are in the backend.
- **An example:** [docs/examples/editor-card-extension/testimonial](examples/editor-card-extension/testimonial/index.js)
  - a testimonial with markdown, a picture, a rating, a link and a layout.

## Patterns of the editor

A pattern is a ready-made group of cards an author puts in and changes. It is a copy of cards that exist and has no rendering
of its own, so the content stays when the pattern is gone.

```js
utility.editor.pattern({
    code: "opening-hours",
    title: { en: "Opening hours", de: "Öffnungszeiten" },
    icon: "view-column",
    content: [
        { type: "section", data: { background: "light", content: [
            { type: "markdown-wysiwyg", data: "## Opening hours\n\nMonday to Friday, 9 to 17" },
            { type: "button", data: { label: "Contact", url: "/contact" } }
        ] } }
    ]
});
```

- `data` of a card with fields is an object of their values, of any other card its text. Cards within a field of type
  `editor` are lists of the same form.
- A theme brings patterns without code, with the same keys in `setting.editor.pattern` of its `config.json`.
- A pattern is offered only where the editor takes all of its cards, and left out when one of them does not exist.

## Custom resources and addresses

- **Templates:** `template: "shared"` makes a free content type - each field is a column, field codes are
  snake_case. `template: "member"` makes a resource whose items can sign in to the website, e.g. subscribers of a
  newsletter.
- **Field types:**
  - text and numbers: `text`, `html`, `variable`, `integer`, `decimal`, `boolean`, `date`, `color`
  - `editor`: cards of the editor. The item carries the cards as `<code>` and their html as `<code>_html`, with the css
    and js it needs as `<code>_css` and `<code>_js`; with `localize` the html is translated. Written as a list of cards
    or as html, which becomes one html card.
  - `json`: any json value, edited with the json card in the backend. Not translated.
  - choices: `select` (a link to `source_resource`, resolved to the item), `select_custom` (one of
    `source_option`), `multi_select` (a list of linked items)
  - files: `media` (one image), `multi_media` (many images), `file` - their code can not be `favicon`, `banner` or
    `custom`, which are types of media of hubsome
- **Flags:** `localize`, `unique`, `required`, `api_exclude`.
- **Order:** `position` (a whole number) puts a field first in the backend, the lowest on top; fields without one
  follow in the order they were created. After the extension set it, it is the admin's to change.
- **Changing the type** of a field keeps its column, so `editor` and `json` can not become a type stored otherwise,
  or the other way round, and a `date` changes only from or to a field whose column holds text - a new field takes
  their place.
- **Changing the id** (`code`) of a field with `field/update` renames its column with the values and takes along what is
  kept under it: relations, files, translations, versions, the `identifier` of the resource and the member access rules
  of the admin. It is refused while member access rules an extension declares name the field. Views and extensions that
  use the old code have to be changed themselves.
- **Versions:** with `revision: true` (template `shared` only) every change of an item is kept as a version, which the
  backend compares and brings back (tab Versions; hooks `revision/list`, `revision/compare`, `revision/restore`). The
  latest 50 per item are kept, `REVISION_LIMIT` changes that. See [content.md](content.md#versions).
- **Dates:** a `date` is a `Date` on the item. It is written as a `Date` or as text (ISO 8601); a text without a zone is
  in the time zone of the browser within a listener, otherwise in `APP_TIMEZONE`. An empty text empties it.
- **Own address:** an item with a `slug` and a `page_uuid` gets its own address.
  - The page `page_uuid` renders it, with the item in `connection.request.resource_alias` and `@context`.
  - The address is `<language prefix><collections of that page>/<slug of the item>`, and the item carries it as
    `url`.
  - With `param_allow` on the page, the segments after the slug arrive in `connection.request.param`, e.g.
    `/<slug>/edit`.
- **Slugs** are unique across pages, posts and all items with an address. They must not contain whitespace, `,`,
  `_`, `/`, `.` or umlauts. Reserved: `download`, `passkey`, `password-reset`, `signin`, `signout`, `signup`,
  `share`, `index`, `assets`, `media`, `api`, `mcp`, `@hubsome`, `payment-webhook` and the namespace of the backend.
- **Collections** form directories in addresses (`/<collection>/<slug>`). Hubsome redirects an address that lacks
  its collection.
- **Tags** select views and layouts through the view mapping. Internal tags (`internal: true`) are invisible to
  editors.
- **Member access** of a custom resource: `member_access_extension` in `resource/initialize`, see above.

## AI tools

An extension registers tools of the assistant with `utility.hook["ai/tool/register"]` in `init`, and calls the AI
with `ai/chat`, `ai/stream`, `ai/complete`, `ai/structured` and `ai/embed`. The contract of a tool - name, description,
parameters, resource and action, `run` with its actor - is in [ai.md](ai.md).

## Entries of the search

The searches find the items of the resources. What is no item of a resource - the sections of a theme, the pages of
an external service, a page of the backend an extension adds - an extension hands them as entries (type
`SearchEntry`: `group`, `title`, `url`, optionally `description`, `keyword`, `icon` and `component`):

- **For every search**, with `utility.hook["search/register"]({ code, target, entry })` in `init`. `target` is
  `backend` (the main search of the backend) or `frontend` (the hook `search/frontend` a theme calls). `entry` is a
  list hubsome matches against the query, or a function `(query, context)` that returns the matching entries itself,
  e.g. by asking an external service - `context` has the session, its issuer and language and `translate`.
- **For one search**, with the option `entry` of `search/frontend` or `search/backend`: a listener of a theme hands
  the entries of its search box along with the query.

The result lists the entries under their group (`{ section: [ … ] }`), next to the items of the resources and marked
with `_entry: true`; with the code of a resource as group they are appended to its list. The main search of the
backend shows each group as a tab of its own, named by `group_label`, and lists its own pages (the navigation and the
settings) under `menu` - an entry leading to a page of the backend is shown only to a user who may open it. See the
hooks in [hooks.md](hooks.md#search-register).

## Schedule jobs

```js
utility.scheduleJob.register({
    code: "import-events",
    cron: "15 4 * * *",
    description: "reads the events of the calendar",
    run: async () => {
        // utility.hook["shared/create"](…)
    }
});
```

- `cron` has five fields (minute, hour, day of the month, month, weekday) or is a short form like `@hourly`. It is read in the
  time zone of the instance (`APP_TIMEZONE`), or in `timezone`.
- A schedule job never runs next to itself: when it takes longer than its interval, the next time is skipped. Of
  [several instances](operations.md#several-instances) one runs it.
- What it writes is recorded with the code of the extension. An error is logged and does not stop the next run.
- A time that passes while hubsome is down is not made up for - a schedule job should ask what is due, not count
  on every run.
- Settings → System information → Schedule jobs lists them below those of hubsome, with their next and last run and
  "Run now" (hook `schedule_job/run`).

## Background jobs

What takes longer than a click - calling another service for a thousand items, say - is declared as a background job in
`init`, and started with the hook `background_job/start`. hubsome does the rest: the queue, the progress in the header
of the backend, cancelling, and going on after a restart.

```js
utility.backgroundJob.register({
    code: "sync-stock",
    label: "Sync the stock",
    attempts: 3,
    tasks: async ({ warehouse }) => await getItemList(warehouse),
    run: async (item, { input, created_by, signal }) => {
        const response = await fetch(`https://…/${item.id}`, { signal });
        // utility.hook["article/…"](…)
    },
    finish: async ({ total, failed }) => { /* e.g. a mail */ }
});

// in a listener, an endpoint or an event handler of the extension
const backgroundJob = await hook["background_job/start"]("my-extension", "sync-stock", { warehouse: "north" });
```

- **`tasks`** gives a list, `run` does one entry of it at a time. Each task is recorded once it is done, so many small
  tasks are better than a few large ones: they show the progress, and a restart repeats only the one it interrupted.
  Without `tasks` the background job is a single one. The input, the tasks and what `run` gives are stored as JSON in
  the database, unencrypted - no passwords in there.
- **A task can run twice** when a restart interrupts it. Where that does harm (a mail, a payment), set `resume: false`:
  the background job is paused then, and somebody decides on its page.
- **An error** fails its task only, after `attempts` tries; the others go on and the failed ones can be run again. An error
  of the AI hooks for a used up budget pauses the background job.
- **`lane`:** the background jobs of an extension run one after the other. Those of different lanes run next to each
  other; `ai` is the lane hubsome uses for its own background jobs with the AI.
- **`signal`** is aborted when the background job is cancelled - hand it on to `fetch`.
- **The same background job** with the same input is refused while it did not end (`background_job_running`), one
  without a task as well (`background_job_empty`).
- **`manual: true`** adds a button to start it, without an input, to the page of the background jobs - for users with
  the `component`, or who manage the system.
- **On a page of the backend**, `<button hidden data-background-job-refresh="sync-stock">` with a listener is clicked
  once such a background job is over, so the page can show what it did.
- **A task runs in the process that serves the website.** Waiting (for a service, the database, the AI) holds nobody up,
  but a long calculation does: every visitor waits until it ends. Split it into short tasks, or hand it to a `Worker` of
  `node:worker_threads` in `run`.

## Data an extension brings

| What | How |
|---|---|
| Custom resources and their fields | `resource/initialize`; `field/create` for fields of resources of hubsome |
| Items with fixed uuids | `shared/initialize` |
| Pages with their content from files | `page/initialize` with `file: { html, css, js, watch? }`; `watch: true` syncs changes of the files while hubsome runs. The content is rendered on page loads and refreshes alike, see [A page load and a refresh](themes.md#a-page-load-and-a-refresh) |
| Navigations | `navigation/initialize` with the sections and their pages and posts in their order |
| Email templates | `template/initialize` (kind `email`), rendered with `utility.email.render(code, context)` |
| Translations | `locale/initialize` with `{ term, translation: { en: "…" } }` or a list of them |
| Globals | `global/create`, `global/update`. Encrypted values (`encrypt: true`) stay on the server |
| Views and layouts per tag | `setting/theme/update-view-mapping` (replaces every mapping) |
| Cards of the editor | `utility.editor.card` |
| Entries of the search | `search/register` |
| Endpoints, routes, event handlers, apps, rules | `utility.api.register`, `utility.http.register`, `utility.event.on`, `utility.api.client`, `utility.memberAccess.native`, `utility.member.onDelete`, `utility.member.onExport`, `utility.scheduleJob.register`, `utility.backgroundJob.register`, `utility.editor.card`, `utility.editor.pattern` - cleared and declared again on every boot |

### Content the backend may change

`page/initialize` and `navigation/initialize` write what the extension delivers on every boot (mode `sync`, the
default) - a change made in the backend is undone on the next start. With the mode `merge` the extension delivers the
content, and the backend may change it property by property:

```js
await utility.hook["page/initialize"]({ uuid, slug: "showcase", title: "Showcase", created_by: EXTENSION }, { mode: "merge" });
await utility.hook["navigation/initialize"]({ code: "main", type: "frontend", name: "Main", created_by: EXTENSION, section }, { mode: "merge" });
```

- **A property no one changed in the backend** follows the extension: a new version of it is written on the next start.
- **A property changed in the backend** is kept. The item shows it in the backend ("Changed here"); there the version of
  the extension can be taken over again, after which the property follows the extension again.
- **"Compare"** shows the property next to the version of the extension before it is taken over - side by side on
  wide screens, in one column on narrow ones. Taking over writes the whole property, not single lines.
- **A new version of a changed property** - the extension delivers something else than when it was changed - is offered
  in the backend ("New version of the extension"), where it is taken over or dismissed until the next new version.
- **Properties the extension leaves out** belong to the backend alone. A list (the tags of a page, the sections of a
  navigation) counts as one property.
- **An item kept with `sync` before** follows the extension if only the extension saved it. If it was saved in the
  backend, every property that differs from the extension counts as changed there.
- **`created_by` is required** - it tells which extension keeps the item. What the extension delivered is kept in the
  table `resource_initialize`. Calling the hook with `sync` again overwrites the item and forgets it.
