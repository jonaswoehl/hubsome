# Themes

A theme is the website of a hubsome instance: its views, layouts, styles and assets, plus the helpers and listeners
that make its pages interactive. A theme can also bring extensions, which add server logic - custom resources, API
endpoints, raw HTTP routes, member access rules, cards of the editor and default data. This document is for theme
developers: what a theme is, how it is loaded, which view renders a page, what a template sees, how listeners and
async blocks work and what the browser side provides. Extensions are described in [extensions.md](extensions.md),
the helpers in [helpers.md](helpers.md).

The reference theme is `default-theme`: a landing page and the pages every website needs, without a build step.
Copy it to start a new theme. The contract between a theme and hubsome is the set of types exported for themes
(`ThemeConfig`, `ContextListener`, `Context`, `SessionCache`, `HelperOptions` and `ExtensionImport` from
`@hubsome/types`).

## Contents

1. [Structure](#structure)
2. [Loading and activation](#loading-and-activation)
3. [Views and layouts](#views-and-layouts)
4. [The template context](#the-template-context)
5. [Helpers](#helpers)
6. [Listeners](#listeners)
7. [The utility of a listener](#the-utility-of-a-listener)
8. [Async blocks](#async-blocks)
9. [Client side](#client-side)
10. [Language](#language)
11. [Events and webhooks](#events-and-webhooks)
12. [Payment buttons](#payment-buttons)
13. [Building a theme in TypeScript](#building-a-theme-in-typescript)
14. [Pitfalls](#pitfalls)

## Structure

```
config.json            manifest (required)
views/*.hbs            views - one file per name, see "Which view renders a page" - a .css and a .js of the same name
                       beside one are its styles and its script
views/layouts/*.hbs    layouts - default.hbs is required
views/email/*.hbs      optional - the mails to users of the backend, see "Mails to users of the backend"
views/partials/**      partials, used as {{> name}} or {{> folder/name}} - a .css and a .js of the same name beside one
                       are its styles and its script
helpers/index.js       named exports = Handlebars helpers of the theme
listeners/index.js     default export = { "<name>": listener } (a missing default export stops the boot)
extensions/index.js    named exports = the extensions of the theme (the name of the export is the code)
assets/**              served at /assets/**, used through the asset and svg helpers
```

A theme must contain `config.json`, `views/` and `views/layouts/`. Everything else is optional, but
`helpers/index.js`, `listeners/index.js` and `extensions/index.js` are imported on every boot. Keep them as empty
modules rather than leaving them out.

### config.json

The type is `ThemeConfig`. Its JSON Schema is published at `https://hubsome.dev/schema/theme-config.json`
([docs/schema/theme-config.json](schema/theme-config.json)): name it with `"$schema"`, and the editor completes the
keys, shows what each does and marks the ones hubsome does not know. hubsome checks the file against the same schema
on every boot and when a theme is uploaded, and writes what does not match into the log as a warning - the theme is
still loaded.

```json
{
    "$schema": "https://hubsome.dev/schema/theme-config.json",
    "information": { "name": "My theme", "version": "1.0.0", "description": "", "author": "", "license": "MIT" },
    "setting": {
        "client": { "root_query_selector": "main" },
        "asset": { "minify": true, "exclude": ["script/vendor/**"] },
        "editor": { "default_styles": true },
        "consent": { "banner": true, "default_styles": true, "position": "bottom" },
        "ai": { "system_prompt": "You write for a bakery. Warm, short, no exclamation marks." },
        "telemetry": true,
        "custom": {
            "accent": { "type": "color", "label": "Accent color", "default": "#2563eb" }
        },
        "guest": { "config": { "init": {} } },
        "member": { "config": { "init": {} } }
    }
}
```

| Key | What it does |
|---|---|
| `$schema` | The JSON Schema of the file, for the editor. hubsome does not read it |
| `information` | Name, version, description, author and license. The name decides the directory, see below |
| `setting.client.root_query_selector` | The element `client.refresh()` replaces when it is given no selector. Without it the whole `body` is replaced. Set it to the part of the layout that changes, usually `main`, so headers, open popovers and scroll positions survive a refresh |
| `setting.asset.minify` | `true` serves the stylesheets and scripts of `assets/` minified while `MINIFY` is on (in production by default). Off unless set. A file keeps its address, so relative imports keep working; the version in the URL of the `asset` helper changes. Scripts are minified without renaming top-level names or properties, so `window.x = …`, `onclick="x()"` and `client.execute("x")` keep working (`onclick` only while the [content security policy](operations.md#content-security-policy) of the website is not enforced). ES modules with a top-level `await` are minified as well. Files with `.min.` in their name are left out. A file that fails is served as it is, with a warning in the log |
| `setting.asset.exclude` | Paths below `assets/` that are never minified: `*` within a directory, `**` across them |
| `setting.editor.pattern` | Ready-made groups of cards the editor offers: `[{ code, title, icon, content }]`, see [Patterns of the editor](extensions.md#patterns-of-the-editor) |
| `setting.editor.default_styles` | `false` when the theme styles the cards of the editor itself: the basic styles of hubsome are then left out, unless the settings of the editor in the backend say otherwise. See [content.md](content.md) |
| `setting.consent.banner` | `true` lets hubsome generate the cookie banner: the active cookies by type, a checkbox each, and the listener that saves the choice. Off unless set, so a theme with a banner of its own keeps it. The settings of the theme in the backend can switch it on or off for any theme. See [integrations.md](integrations.md#the-cookie-banner-of-hubsome) |
| `setting.consent.default_styles` | `false` when the theme styles the banner itself: the basic styles of the banner are then left out |
| `setting.consent.position` | `bottom` (the default): a bar at the bottom of the page. `center`: a dialog in the middle with the page dimmed |
| `setting.ai.system_prompt` | Put in front of every call of the AI of the backend, e.g. the tone of the brand. The prompt of the AI instance follows it. See [ai.md](ai.md) |
| `setting.telemetry` | `true` lets the [anonymous heartbeat](operations.md#anonymous-heartbeat) of an instance name this theme with its version - for a theme that is published for everyone. Off unless set: the name of a theme of one's own could name its owner, so the heartbeat only says that a theme is active |
| `setting.custom` | The options of the theme a user changes in the backend, read in a template as `{{theme.config.<key>}}`. See [Options of a theme](#options-of-a-theme) |
| `setting.guest.config.init`, `setting.member.config.init` | Initial config data for guests and members: a new guest starts with it, a new member gets it as its data, and `session.getIssuerConfig()` of a listener or an extension falls back to it key by key for what is not stored |

`config.json` lists neither views nor extensions. Views are found by name, extensions through `extensions/index.js`.

### Options of a theme

A theme declares in `setting.custom` what a user may change without touching its code. The backend shows a field for
every option (Settings → Theme → Custom theme settings), and every template reads the value as
`{{theme.config.<key>}}`.

```json
{
    "setting": {
        "custom": {
            "headline": { "type": "text", "label": { "en": "Headline", "de": "Überschrift" }, "default": "Welcome" },
            "accent": { "type": "color", "label": "Accent color", "default": "#2563eb" },
            "font": {
                "type": "select",
                "label": "Font",
                "default": "Inter",
                "options": [{ "value": "Inter" }, { "value": "Georgia", "label": "Georgia (serif)" }]
            },
            "show_search": { "type": "boolean", "label": "Show the search", "default": true }
        }
    }
}
```

```hbs
{{!-- views/layouts/default.hbs --}}
<style>:root { --accent: {{theme.config.accent}}; --font: "{{theme.config.font}}"; }</style>
<h1>{{localize theme.config.headline}}</h1>
{{#if theme.config.show_search}}{{> search}}{{/if}}
```

| `type` | Field | Value | Without `default` | Further keys |
|---|---|---|---|---|
| `text` | A line of text | Text | Empty | `placeholder`, `max_length` |
| `textarea` | A text of several lines | Text | Empty | `placeholder`, `max_length` |
| `number` | A number | Number | `null` | `min`, `max`, `step` |
| `boolean` | A switch | `true` or `false` | `false` | - |
| `color` | A color picker | `#rrggbb` | `#000000` | - |
| `select` | A choice of one | The `value` of the entry | The first entry | `options` (required): a list of `{ value, label }` |

- **Every option** has a `type` and a `label`, and may have a `description` and a `default`. A label or description is
  a text, or one per language of the backend (`{ "en": "…", "de": "…" }`).
- **The key** starts with a letter and holds letters, digits and `_` only. An option that does not match the schema is
  left out, with a warning in the log.
- **What is stored:** only values that differ from the default, by the directory of the theme. A new version of the
  theme keeps them, and a changed default reaches everyone who did not set the option. A stored value the option no
  longer takes (e.g. a removed entry of a `select`) falls back to the default.
- **Inside blocks** that change the context, read `@root.theme.config.<key>`. A listener finds the values in its
  context as `context.theme.config`.
- **Escaping:** output texts with `{{…}}`, not `{{{…}}}`, and not inside a `<style>` or `<script>` - a user may enter anything.
- **Not available** in the `maintenance` view and in email templates, which have no context of a page.
- **Preview:** next to the form, the backend shows the website with the values of the form while they are changed. They
  are kept for the session of that user only until they are saved - no visitor sees them, and `localize` adds none of
  their texts to the dictionary.
- **Example:** `default-theme` has an option of every type.
- **From code:** the hook `setting/theme/update-config` changes the values given.

## Loading and activation

- **Directory:** themes live in `content/themes/<directory>/`. The directory is `information.name` of `config.json`,
  lowercased, with spaces replaced by `-`. A theme uploaded as a zip in the backend is extracted into that directory.
- **Registration:** at boot, every directory of `content/themes` that is not registered yet is registered.
- **Activation:** while the setup is not complete, the env variable `APP_THEME` (a directory name) activates the
  theme the setup runs with. Afterwards the active theme is switched in the backend (Settings → Theme).
- **Changes:** outside of production (`NODE_ENV`) a changed view or asset shows with the next request. A change of a
  listener, a helper, an extension or `config.json` arrives with the next boot.
- **New version:** the boot also takes `information` of `config.json` (name, version, description, author, license) over
  into the database, for the active theme and its extensions. Another theme follows when it is activated.
- **Hot reload:** with `APP_HOT_RELOAD=true` the open pages of the website follow while you work on the theme: a stylesheet is
  swapped without a reload, a view or a script reloads the page. For code that needs a restart, the log says so. Leave it off in
  production.

What happens on every boot:

```mermaid
sequenceDiagram
    participant H as hubsome
    participant T as Theme
    participant E as Extensions
    H->>T: read config.json, register the extensions and read their config.json
    H->>T: cache views, layouts, partials, helpers and listeners
    H->>E: clear what the last boot registered (endpoints, routes, handlers, cards, rules)
    H->>E: init(utility) of every extension, one after the other
    E-->>H: resources, pages, endpoints, cards, rules
    H->>H: compile the content again if cards were added
    Note over H: the maintenance view is shown until here
```

## Views and layouts

### Which view renders a page

Views are the `.hbs` files directly in `views/`. The first match wins:

```mermaid
flowchart TD
    A[page or post requested] --> B{a view named like the slug?}
    B -- yes --> V1[that view, e.g. about.hbs]
    B -- no --> C{a tag of the page mapped to a view?}
    C -- yes --> V2[the mapped view]
    C -- no --> D{page.hbs or post.hbs?}
    D -- yes --> V3[the view of the resource]
    D -- no --> V4[default.hbs]
```

**Layout:** the layout mapped to one of the tags of the page (mapping type `layout`), otherwise `layouts/default.hbs`.

- **Where mappings are set:** in the backend (Settings → Theme), or by an extension with the hook
  `setting/theme/update-view-mapping`. The hook replaces all mappings at once, so pass the complete list.
- **An item with its own address** (a custom resource with `slug` and `page_uuid`) is rendered by the page named in
  `page_uuid`, so by the view of that page. See [Custom resources and addresses](extensions.md#custom-resources-and-addresses).

### A page load and a refresh

On a page load, hubsome renders the view (with the content of the page available as `content`) inside the layout.
When a listener calls `client.refresh()`, hubsome renders the same view, content and layout again with the temp values
of the listener, and replaces the root element - or the elements of the selector given - with their part of the
result. So interactive markup may live in a view, in the content of the page, in the layout or in a partial. What
differs: `connection.request.initial` is `false`, and `<script>` tags the refresh brings are not run.

A refresh always renders the page of the tab the listener was fired in: every page has an id of its own
(`connection.client_uuid`), which `inject.footer` hands to the socket. The request, the temp values and the listeners
belong to that page, the visitor (signin, cart, consent) to the session all tabs share. If the server does not know the
page anymore, the tab loads its address again instead.

```hbs
{{!-- views/default.hbs --}}
<article class="page">{{{content}}}</article>
```

### Special views

| View | When |
|---|---|
| `status` | Errors render the page `status` (the setup creates it) with `status { code, message, type }` in the context. The view is resolved like any page, so `status.hbs` is used when it exists. The functional routes (signin, signup, password reset, passkeys) render `status_<code>`, then `status`, then `default` with `status` in the context |
| `private` and `layouts/private` | While private mode is on and the visitor has not entered its password. The `private` view is required as soon as private mode is switched on; the layout is optional. `connection.request.site` is empty |
| `maintenance` | While hubsome boots or is in maintenance mode. It gets no page context, only `status`, so it uses no helpers that need a session |
| `signin` | The page `signin`, which the setup creates. Restricted pages send an anonymous visitor to `<prefix>/signin?redirect=…` and open the page again once the session is signed in. The page is rendered even when it is restricted itself |
| `signup`, `password-reset` | Functional routes with these addresses answer with the status views above. A theme that wants pages at other addresses for them links to the routes, see [members.md](members.md) |
| `share` | The page `share` (created by the setup) renders a shared item with `share` and `share_resource` in its context; a shared directory also gets a `file` helper for its tree |
| `device` | A device without a browser (a TV) shows its visitor the address `/device`. A theme that supports it creates a page with the slug `device` that asks for the code and confirms it through `GET /signin/device/verify` and `POST /signin/device/confirm`, see [member-access.md](member-access.md) |

### Mails to users of the backend

The login link and the password reset of the backend come in the look of hubsome. A theme replaces them with views of its
own; the mails to members are email templates instead ([content.md](content.md#templates)).

| File | Context |
|---|---|
| `views/email/signin.hbs` | `signin.url` |
| `views/email/password-reset.hbs` | `password_reset.url` |
| `views/layouts/email.hbs` | the frame of both, with the mail as `{{{view}}}`. It frames only the views of the theme |

- They are rendered like the backend: `localize` translates the terms of the backend into the language of the user
  (`connection.request.locale_backend`), and the partials and helpers of the theme are not available.
- An image comes with the mail through `{{asset "logo/mail.png" format="cid"}}`.
- If a view fails, hubsome logs a warning and sends its own, so nobody is locked out of the backend.

### What every layout must output

```hbs
<head> … {{{inject.header}}} {{{insert.head}}} </head>
<body> … {{{view}}} … {{{inject.footer}}} </body>
```

- **`view`:** the rendered view.
- **`inject.header`:** the meta tags, the hreflang alternates, the Open Graph data and the styles of the page,
  including those of the cards of the editor the page shows
  ([extensions.md](extensions.md#cards-of-the-editor)), and the scripts the visitor consented to that are placed in
  the head ([integrations.md](integrations.md#scripts)).
- **`inject.footer`:** loads the client runtime (the socket and the main script of hubsome), the scripts the visitor
  consented to that are placed at the end of the body, the scripts of the cards the page shows and those of the page -
  and the cookie banner of hubsome while it is switched on
  ([integrations.md](integrations.md#the-cookie-banner-of-hubsome)). Without it, no listener works.
- **The css of the partials** is put into the `<head>` once the page is rendered:
  `<style data-core-type="partial" data-partial="<name>">`, once for each partial the page shows, however often it is
  included, before the css of the page. It is the file of the same name beside a partial of the theme
  (`views/partials/card/teaser.css` of `{{> card/teaser}}`) or the CSS card of one made in the backend (Settings →
  Templates). The css of one made in the backend applies to the partial only ([content.md](content.md#templates)), the
  file of the theme to the whole page. A partial of the theme wins over one of the backend with the same name, also with
  its css and js. An extension passes the file to `template/initialize` (`file: { html, css }`). A refresh and an async block
  (`api`, `async`, …) bring the css of a partial that was not on the page before. For a partial that is on every page
  (e.g. a header), a stylesheet of the theme is the better place, as the browser caches it.
- **The css of the view** is the file of the same name beside it (`views/shop.css` of `views/shop.hbs`). It is put into the
  `<head>` of the pages with this view, as `<style data-core-type="view">`: after the css of the partials and before the
  css of the page, so a view may change its partials and a page its view. It is plain css, without Handlebars.
- **The js of the partials** comes at the end of the `<body>`, as a module and once for each page that shows the partial.
  It is the file of the same name beside a partial of the theme (`views/partials/card/teaser.js` of
  `{{> card/teaser}}`), the JS card of one made in the backend, or the file an extension passes to
  `template/initialize` (`file: { html, css, js }`). It is written into the page, so relative imports do not work in it.
  Let it look for all elements of the partial, and set up what a refresh or an async block brings in the event
  [`render`](#events) - the script itself runs only once. It needs `inject.footer` in the layout.
- **The js of the view** is the file of the same name beside it (`views/shop.js` of `views/shop.hbs`): a module at the end of
  the `<body>`, `<script type="module" data-core-type="view">`, after the js of the partials and before the js of the page.
  The same applies to it as to the js of a partial: no relative imports, no Handlebars (values come by `data-*` attributes),
  the event [`render`](#events) for what a refresh brings, and it needs `inject.footer` in the layout.
- **`insert.head`** (or any other key): what views and partials push with the block form of the `insert` helper. The
  layout decides where it goes.
- **`content`** (in a view): the HTML of the page as edited in the backend.

## The template context

Every view, layout and partial gets the context of the session (`SessionCache`). Inside nested blocks, reach the root
with `@root.<key>`.

### Page and request

| Key | Content |
|---|---|
| `connection.client_uuid` | The id of the page, the same one `window.socket` has - a new one with every page load |
| `connection.request.locale` | Language of the request |
| `connection.request.query` | The query, decoded |
| `connection.request.param` | A list of the path segments after the slug, only for pages with `param_allow` |
| `connection.request.site` | The page or post being rendered, with `title`, `meta_title`, `description`, `url`, … |
| `connection.request.resource_alias` | The item of a custom resource, when the page renders it through its own address |
| `connection.request.initial` | `true` on a page load, `false` during a refresh by a listener |
| `@context` | The rendered item: the item of the address, or the page. The `media` helper falls back to it |
| `site.name`, `site.url.root` | Name and root URL of the website |
| `theme.config` | The values of the [options of the theme](#options-of-a-theme), by their key. `theme.name` and `theme.version` next to it |
| `setting` | All settings, e.g. `setting.core.status.setup.complete` or `setting.core.language.available` |

### Session

| Key | Content |
|---|---|
| `session.locale` | Language stored in the session |
| `session.timezone` | Time zone the browser reported, used by the `format` helper for dates |
| `session.signin.frontend` | Whether a member is signed in |
| `session.member` | The signed-in member, with their `page`, `post`, `article`, `cart` and `subscription`. Without `password` and `data` |
| `session.guest` | The guest, with `cart` |
| `session.issuer.frontend` | `{ resource, uuid }` of whoever acts |
| `session.cookie_consent` | The state of the cookie consent (`submit`, `consent`) |
| `session.script` | The scripts the visitor consented to |

### Resources

Resources sit at the root under their code, e.g. `page` or `project`. They are localized to the language of the
request and carry `url` where they have an address. Member access decides which resources and which items are there,
see [member-access.md](member-access.md):

| Resource | In the root |
|---|---|
| Open for reading: `page`, `post`, `article`, `promotion`, `file`, `global`, `field`, `unit`, `country`, `currency`, `tax_rate`, `gender` | What is visible to the reader: published pages, posts, articles, promotions and files whose policy lets them in, the globals that are not encrypted, … |
| `member` and custom resources on the member template | By the rules: by default only the member themselves. An extension may add more |
| Custom resources, and resources of hubsome that rules may open (`order`, `business`, `cart`, …) | Only with rules of the extension or the admin, and only the items the reader may read. Without rules, `null` |
| `navigation` (items with `url`), `cookie`, `locale` | Always |
| `payment_method` | Always: the active payment methods with `uuid`, `code`, `name`, `type` and `description_html` (with `description_css` and `description_js`) - never their config. For the checkout, see [commerce.md](commerce.md#checkout-without-a-provider) |

A guest gets what is open to everybody. Secrets never reach a page: encrypted globals, and resources that hold data
of the system (`user`, `token`, `api`, …). An extension reads them on the server and hands out only what follows
from them.

### Temp values

Values a listener sets with `setTempValue("key", value)` appear as `key` in the context on the next refresh. They are
gone on the next page load, and other tabs of the visitor do not see them.

## Helpers

Hubsome registers its shared helpers for every theme - the same ones are available in the content of pages and in
email templates. The reference of every helper with its arguments and hash options is [helpers.md](helpers.md).

A theme adds its own helpers as named exports of `helpers/index.js`. A helper of the theme with the same name as one
of hubsome overrides it.

```js
// helpers/index.js
export function shout(value) {
    return String(value ?? "").toUpperCase();
}
```

## Listeners

Interaction is driven by the server. Markup binds an event to a named listener, and the client runtime sends the
event over the socket. The listener on the server answers by refreshing parts of the page or calling functions of
the client.

```mermaid
sequenceDiagram
    participant B as Browser
    participant H as hubsome
    participant L as Listener
    B->>H: event (click, submit, …) with the values of its targets
    H->>L: (target, options, context, utility)
    L->>H: hooks: read, write
    L->>H: setTempValue, client.refresh("#part")
    H->>H: render the content of the page again with the session context
    H-->>B: the HTML of #part
    B->>B: replace #part, bind its listeners
```

### Binding with on

```hbs
<form {{on "submit" "contact/send" target=":is(input, textarea)[name]" option-topic="sales"}}>
    <input name="email"> <textarea name="message"></textarea> <button>Send</button>
</form>
<input type="search" name="query" {{on "input" "search/run" timeout=300}}>
<div {{on "init" "collection/initialize"}}></div>
```

- **Events:** `click`, `submit`, `input`, `focus`, `hover`, `mouseover`, `mousein`, `mouseout`, `intersect`,
  `dragenter`, `drop`, `load`, `mutation`, `init` (when the element is bound), `siteload` (the first page load only).
- **`target`:** a CSS selector for the elements whose `{ attributes, tag, type, value }` are sent. It searches inside
  the element, or in the whole page with `target_scope="document"`. Without `target`, the element itself is sent.
  Checkbox values arrive as booleans, number inputs as numbers, file inputs as `{ buffer, name, size, type }`.
- **`option-<key>=value`:** arrives as `options.<key>`.
- **Timing:** `timeout=<ms>` debounces, `interval=<ms>` repeats, `once=true` fires once.
- **`alias`, `for`, `of`:** link elements. `for="<alias>"` fires the listener of the element with that alias with the
  targets of this element. `of="<alias>"` fires together with it.
- **`type="transfer"`:** on a file input, streams its files to the server under the route named by `alias`, see
  [Client side](#client-side).
- **Unknown listener:** if no listener has that name, `on` outputs nothing and the element stays inert. Check the
  name if a click does nothing.

### A listener

```js
// listeners/index.js
import contactSend from "./contact/send.js";
export default { "contact/send": contactSend };

// listeners/contact/send.js
export default async function (target, options, context, utility) {
    const { client, hook, locale, getValueFromTarget, setTempValue } = utility;
    try {
        const email = getValueFromTarget("email", target, "string");
        // … work with hooks …
        setTempValue("contact_state", { sent: true });
        await client.refresh("#contact");
    } catch (error) {
        setTempValue("contact_state", { error: locale.translate("Could not send the message.") });
        await client.refresh("#contact");
    }
}
```

- **Signature:** `(target, options, context, utility)`, the same for the listeners of a theme and of an extension
  (type `ListenerFrontend`).
  - **`target`:** an array of `{ attributes, tag, type, value }`, one per element `target` selected, or the bound
    element itself. Read a value with `utility.getValueFromTarget(name, target, type?)`.
  - **`options`:** the `option-*` values of `{{on}}`, without the prefix. **`null` when the element has none**, so
    read them as `options?.topic`. With `for`, the options of the element that fired are merged over those of the
    listener it fires (`{ ...options of the listener, ...options of the firing element }`).
  - **`context`:** the session cache of the visitor, the same data the template sees (see
    [The template context](#the-template-context)). Read it here; change it with `utility.setTempValue` or
    `utility.setValue`, which the next refresh renders.
  - **`utility`:** the utility of a listener (type `Context`), see the next section. It is the same for a listener
    of a theme and of an extension, and it differs from what an extension gets elsewhere: only a listener has
    `client`, the values of the event (`getValueFromTarget`, temp values, `getValue`/`setValue`) and the modules of
    the extensions under `extension`. `init` of an extension gets the shared utility without a session, an endpoint
    or export of an extension gets the shared one with the record, `socket.emit` and `store` of its extension
    instead, see [utility.md](utility.md#where-the-utility-is-available).
  - **`this`:** in a `function` (not an arrow function), the CSS selector of the bound element,
    `[data-listener-uuid="…"]`.
- **What to trust:** `options` are kept on the server when the page renders - the browser only names the listener,
  so they are what the template wrote for this visitor. The browser does name the element that fired (`for`) too, so
  a visitor can merge the options of another element of the same page over them - render no option a visitor must
  not see or combine. `target` (and `this`) come from the browser: a visitor can send any element
  with any value. And the hooks of a theme listener run with full rights - the member access rules hold only for the
  listeners of an extension under `enforce` (see [member-access.md](member-access.md#listeners-under-enforce)). So
  pass the identity of what a listener changes as an option, check every value of a target (type, length, format),
  and check that the visitor may change what it names - the issuer is `utility.session.getIssuer()`:

  ```js
  // a custom resource "note" with a field "member" - {{on "click" "note/delete" option-uuid=uuid}} in its list:
  // the uuid comes from the template, not from the browser
  export default async function (target, options, context, utility) {
      const { hook, session, status, setTempValue, client } = utility;
      try {
          const issuer = session.getIssuer();
          const note = hook["cache/get-resource-by-key"]("note", "uuid", options?.uuid);
          if (!note || note.member !== issuer.uuid) {
              throw status(403, "forbidden", "Not your note.");
          }
          await hook["shared/delete"](note.uuid, "note");
      } catch (error) {
          setTempValue("note_error", error?.message ?? "Could not delete the note.");
      }
      await client.refresh("#notes");
  }
  ```
- **Running:** what a listener returns is ignored, and the events of a page do not wait for each other: two quick
  clicks run at the same time. Guard a write that must happen once, e.g. with `once=true` or `timeout` on `{{on}}`,
  or a temp value that marks it running.
- **Which listener wins:** the sets are merged into one. The listeners of the theme come first, then those of hubsome
  under the prefix `@hubsome/`, which never collides with a name of the theme. The listeners of the extensions are
  added last and overwrite a listener of the theme with the same name.
- **Errors:** the visitor sees nothing of an error. What a listener throws or its promise rejects with is logged by
  hubsome with the name of the listener (`the frontend listener 'contact/send' failed`) - with `LOG_LEVEL=debug`
  only, see [operations.md](operations.md#logging). Catch every error in the listener and show something to the
  visitor, e.g. with a temp value and a refresh.
- **Events:** every hook a listener calls records its events in the name of the visitor.

### Listeners of hubsome

| Listener | Options and inputs | What it does |
|---|---|---|
| `@hubsome/set` | `option-key`, `option-value` (without it, the value of the bound element), `option-query=true`, `option-query_selector` | Sets the temp value `key` and refreshes. With `option-query=true` it also writes the value into the query of the address; `option-query_selector` chooses the element to refresh |
| `@hubsome/cart/add-article` | `option-uuid` (the article), `option-identifier` (the cart, `shop` without one) | Gets or creates the cart of the visitor, adds the article and refreshes. An article that can not be bought is not added: it sets `cart_error` (`{ code, article_uuid, stock_available }`, `code` `sold_out`, `insufficient_stock` or `not_found`), cleared by the next article added - see [commerce.md](commerce.md#stock) |
| `@hubsome/cart/remove-article` | `option-uuid` (the article), `option-identifier` (the cart), `option-all="true"` | Takes one unit of the article out of the cart of the visitor (`cart/remove-article`), with `option-all` every unit (`cart/delete-article`), clears `cart_error` and refreshes |
| `@hubsome/cart/set-amount` | `option-uuid` (the article), `option-identifier`; the input `amount` or `option-amount` | Sets how many units of the article the cart holds (`cart/set-amount`), `0` takes it out. Too many sets `cart_error` like `add-article`, no whole number `cart_error` with `code` `invalid_amount` |
| `@hubsome/cart/set-voucher` | `option-identifier`; the input `voucher_code`, or `option-remove="true"` | Enters the voucher for the cart (`cart/set-voucher`) or takes it out. A code that can not be redeemed sets `voucher_error` (`{ code }`, e.g. `voucher_expired`), a valid one clears it - see [commerce.md](commerce.md#vouchers-in-the-cart) |
| `@hubsome/cart/checkout` | `option-identifier`, `option-payment_method`; the inputs `email`, `invoice_*`, `shipment_different`, `shipment_*`, `payment_method`, `terms` | Orders the cart with a payment method without a provider (invoice, pre-payment, cash). Sets `checkout_order` on success, otherwise `checkout_error` (`{ code, field? }`) and `checkout_input` - see [commerce.md](commerce.md#checkout-without-a-provider) |
| `@hubsome/order/download-invoice` | `option-uuid` (the order), `option-invoice` (one of `order.invoice`, a cancellation as well - without it the invoice that was not cancelled) | Downloads the invoice of an own order. Otherwise it sets `invoice_error` (`{ code }`, `invoice_not_found` or `invoice_failed`) - see [commerce.md](commerce.md#invoices) |
| `@hubsome/search` | the input `query` or `option-query`; `option-resource` (`page,post,article`), `option-limit` (20), `option-refresh` (a selector) | Searches what the visitor may read and sets `search_result`: `{ query, total, item: [{ resource, title, title_html, url, excerpt_html }] }`, the best first, the words marked with `<mark>`. Bind it to `input` with a `timeout` and refresh the list only, so the input keeps its focus |
| `@hubsome/member/export` | - | Downloads what the instance keeps of the signed-in member as JSON. Otherwise it sets `member_export_error` (`{ code }`: `not_signed_in`, `too_many`, `export_failed`) - see [members.md](members.md#exporting-the-data-of-a-member) |
| `@hubsome/cookie/consent` | `option-mode`: `all`, `necessary` or `selection` (the default); for `selection` the target: checkboxes with `name="hubsome-consent-cookie"` and the uuid of the cookie as their value, or a `data-cookie-uuid` attribute | Saves the cookie consent of the visitor with `cookie/consent` - every cookie offered, the necessary ones only, or the checked ones - and reloads the page, so the scripts that need the consent run. The buttons of the cookie banner of hubsome call it; a banner of the theme can too |
| `@hubsome/signin/request` | `option-method="email"` with the input `email`; `option-method="password"` with `email` and `password` | `email` sends the signin mail and sets `signin_success`, `signin_issuer`. `password` signs the session in and opens the start page. For an account with a second factor it sets `signin_two_factor { challenge }` instead. While it works `signin_loading` is `true`. A failure sets `signin_error` and refreshes; the next request clears it |
| `@hubsome/signin/two-factor` | the inputs `challenge` and `code` (or a recovery code) | The second step. A wrong code sets `signin_two_factor.error`, a challenge that ran out clears `signin_two_factor` and sets `signin_error` |
| `@hubsome/signin/request-private-access` | the input `password` | The password of private mode. The right one reloads the page, a wrong one sets `private_access_error` (a translated message) and refreshes |

A signin with a password is two hooks, `session/signin/validate` and `session/signin/execute`; the walkthrough with
the second factor and passkeys is in [members.md](members.md).

## The utility of a listener

`utility` is `ContextShared` and `ContextListener` together (type `Context`). This section is an overview; every
member with its signature, its parameters, what it returns and throws is in [utility.md](utility.md).

### Client

| Method | What it does |
|---|---|
| `refresh(querySelector?, { view_transition? })` | Renders the content of the page again on the server and replaces `querySelector`, several separated by `, `. The default is `setting.client.root_query_selector`, else `body`. Refresh only the part that changed, so focus and scroll stay. `view_transition: true` wraps the change in a view transition. A refresh does not run the `<script>` tags it brings. Returns a promise |
| `reload()` | Loads the page anew |
| `redirect(slug, param?, query?)` | Opens the page with that slug in the language of the visitor, `param` as path segments after it, `query` merged into the current query. It knows pages only. For other addresses, use `execute` with a navigation function of the theme |
| `download(buffer, fileName)` | Starts a download |
| `execute(method, ...parameters)` | Calls `window.<method>(...parameters)` in the browser, dotted paths too (`"ns.fn"`). The theme defines these functions |
| `setFocus(querySelector, focusState)` | Focuses (`true`) or blurs an element |
| `setValue(querySelector, value)` | Sets the value of an input |
| `addClass(querySelector, className)`, `removeClass(querySelector, className)` | Changes classes |
| `addDataAttribute(querySelector, attributeName, attributeValue)` | Sets a data attribute |
| `setParam(key, value)`, `deleteParam(key)`, `clearParams()` | Change the query of the address without loading |
| `session_id` | The id of the session |
| `socket` | The socket of the client: `receive(route, callback, { output })`, `emit(route, data, callback?)`, `on(route, callback)`, `off(route)`, see [Client side](#client-side) |

### Values

| Method | What it does |
|---|---|
| `getValueFromTarget(name, target, type?)` | The value of the target whose `name` attribute is `name`. Throws when no target has it. `type` (`string`, `number` or `boolean`) is a check, not a conversion: a value that is not `null` and of another type throws |
| `setTempValue(key, value)`, `getTempValue(key)`, `clearTempValue(key)` | Values for the next refresh, gone on the next page load |
| `getValue(namespace)`, `setValue(namespace, value)` | Read or overwrite a key of the session cache, e.g. `session` - `connection` is the one of the page the listener runs on |

### Session

| Method | What it does |
|---|---|
| `session.id` | The id of the session |
| `session.getIssuer()` | `{ resource, uuid }` of the visitor |
| `session.getIssuerConfig()`, `setIssuerConfig(config)`, `resetIssuerConfig()` | JSON data per visitor |
| `session.setLocale(code)` | Switches the language of the session |
| `session.setValue(key, value)` | Stores a value in the session |

### Language

| Method | What it does |
|---|---|
| `locale.getCurrent()` | The language of the visitor |
| `locale.translate(term, value?, translation?)` | Like the `localize` helper, for the texts a listener sends: `translate("{count} items", { count }, { en: "{count} items" })` |
| `locale.isSupported(code)` | Whether a language is enabled |
| `locale.localize(data, resource, locale)` | Localizes a dataset |

### Hooks

`utility.hook["<area>/<action>"](…)` are the public hooks of hubsome, the same functions the backend uses. Every
hook that writes records its event. Each hook with its signature, what it returns and what it throws is in
[hooks.md](hooks.md). The main areas:

| Area | Hooks |
|---|---|
| Reading the cache | `cache/get-resource(resource, locale?)`, `cache/get-resource-by-key(resource, key, value)` |
| Items of custom resources | `shared/create(data, resource, options?)`, `shared/update(data, resource, options?)`, `shared/patch(uuid, resource, patch, options?)`, `shared/delete(uuid, resource, options?)`, `shared/initialize`, `shared/update-password`, `shared/verify-password` |
| Content | `page/create\|update\|delete\|initialize`, `post/create\|update\|delete`, `collection/*`, `tag/*`, `navigation/*`, `global/*`, `section/*`, `template/create\|update\|delete\|initialize\|validate`, `promotion/*`, `script/*`, `field/create\|update\|delete\|initialize` |
| Media and files | `field/multi-media/get\|create\|delete`, `file/media/get\|get-original\|get-for-resource\|create-file\|create-directory\|delete-for-resource`, `file/file/create-file\|create-directory`, `file/shared/update\|move\|replace\|delete\|get-recurring`, `file/table/create\|read`, `file/theme/create` |
| Members and signin | `member/*`, `membership/*`, `business/*`, `session/signin/request\|code\|validate\|two-factor\|execute`, `session/signup/request\|execute`, `password/reset/request\|verify\|execute`, `passkey/*`, `two_factor/setup-start\|setup-confirm\|status\|verify\|recovery-regenerate\|remove`, `policy/create\|update\|delete\|verify` - see [members.md](members.md) |
| Sharing and tokens | `share/create\|update\|delete\|delete-by-resource\|get-by-resource\|resolve`, `token/create\|delete`, `token/generic/create\|get-by-resource\|verify`, `token/access/create\|get-by-resource\|verify` |
| Commerce | `article/*`, `cart/initialize\|get\|get-by-owner\|create\|add-article\|set-article\|delete-article\|clear\|checkout\|delete\|delete-by-owner`, `order/create\|create-from-cart\|update\|cancel`, `subscription/*`, `voucher/*`, `payment/*`, `payment_method/*` incl. `payment_method/paypal/*` and `payment_method/stripe/*`, `tax_rate/*`, `unit/*`, `country/*` - see [commerce.md](commerce.md) |
| AI | `ai/chat`, `ai/stream`, `ai/complete`, `ai/structured`, `ai/embed`, `ai/instance/list`, `ai/instance/get`, `ai/tool/register`; `ai_instance/create\|update\|delete\|test\|models` are operations of an administrator - see [ai.md](ai.md) |
| Search and rendering | `search/frontend`, `search/backend`, `render/barcode(type, value, options)` (barcodes and, with `QR`, QR codes). `render/qr-code` is an empty stub, use `render/barcode` |
| Settings and theme | `setting/core/update-access\|brand\|image\|language\|link\|linkage\|seo\|social`, `setting/theme/update-view-mapping`, `setting/theme/update-editor`, `setting/theme/update-consent`, `setting/theme/update-config`, `theme/set-active`, `setup/complete`, `setup/confirm` |
| Events, locale, webhooks, admin | `event/create\|update\|delete\|delete-by-resource\|get-by-resource`, `locale/initialize\|update`, `webhook/*`, `mailbox/*`, `cookie/*`, `backup/*`, `export/resource/create`, `import/resource/create\|validate`, `api/*`, `role/*`, `user/*`, `resource/create\|update\|delete\|initialize`, `utility/filter-internal-property` |

- **`shared/update` writes every field it is given** and clears the fields left out. **`shared/patch` changes only
  the fields given**, so use it for a partial change.
- **Writing without an event:** `{ event: false }` as the options of `shared/*`, `share/*` and `file/media/*`.
- **Not available** are the internal hooks: the ones behind the API routes, `render/site`,
  `session/private/validate`, `guest/*`, `member_access/update`, `linkage/refresh`, `event/run`, `field/extract`,
  `field/validate-property`, the WebAuthn steps of the signin and `subscription/handle-webhook`.
- **Errors:** a hook that refuses throws a status error with `code`, `reason` (a stable name such as
  `two_factor_required`), `message` and sometimes `data`.

### Also available

| Member | What it does |
|---|---|
| `api.execute(route, query?, method?)` | Calls an API endpoint internally, of hubsome or of an extension |
| `email.send(email, recipient, mailbox?)`, `email.render(code, context)`, `email.verify(mailbox)` | Sends mail. `render` renders the email template with that code |
| `engine` | Renders templates, also to PDF (`engine.renderToFile("pdf", context, { html, css, … })`). A PDF is rendered without an origin of its own: embed fonts as data URIs, e.g. with `asset` and `format="base64"`, a font by URL is refused. Images load by URL |
| `status(code, reason, message, data?)` | An error to throw: the API answers with the code and `code: <reason>`, a stable name for clients. Translate the message, it is for people |
| `memberAccess.asSystem(callback)` | Reads and writes past the member access rules in a listener of an extension under enforce, see [member-access.md](member-access.md) |
| `extension` | The modules of the extensions, by code |
| `core.app` | The settings of the instance: `url`, `name`, `version`, `timezone`, the ports and the paths of its directories |
| `cache.session` | An event emitter of the sessions: `on("rebuild", ({ target, session_id, options }) => …)` after the cache of sessions was built again - `target` is `frontend`, `backend` or `undefined` for both, `session_id` is `undefined` when all sessions were rebuilt |

`api.register`, `api.info`, `api.client`, `http.register`, `event.on`, `editor.card`, `memberAccess.native` and
`memberAccess.validator` need to know the extension, so they are for `init` of an extension only, see
[extensions.md](extensions.md).

## Async blocks

Four helpers render a placeholder first and stream the result over the socket once it is there: `api` calls an
endpoint, `extension` an export of an extension, `fetch` an external URL and `async` defers any block.

```hbs
{{#api "/my-endpoint" query-id=uuid loading=true}}
    {{#if @loading}}… skeleton …{{else}}… the result as this …{{/if}}
{{else}}
    … error or not found, with @error …
{{/api}}

{{#extension "my-extension" "recommendations" option-limit=3 async=true}}…{{/extension}}
{{#fetch "https://example.org/data.json" query-q=term}}{{#unless @loading}}{{title}}{{/unless}}{{/fetch}}
{{#async}}… expensive markup …{{/async}}
```

```mermaid
sequenceDiagram
    participant B as Browser
    participant H as hubsome
    participant S as Endpoint, export or URL
    H-->>B: page with a placeholder and its loading block
    B->>H: registers the placeholder over the socket
    H->>S: call
    S-->>H: result
    H->>H: render the block with the result
    H-->>B: render-async: replace the placeholder, bind its listeners
```

- **The placeholder** is a `<template>` element, or a `<div>` with `loading=true` so the loading block is visible.
  `@loading` is `true` in that first render.
- **Errors:** what an endpoint throws renders the `else` branch of `api` with `@error`, so "not found" needs no
  extra logic. `fetch`, `extension` and `async` render their block with `@error` set.
- **`extension`** merges the result of the export into the context of the block. With `async=true` the export is
  awaited; without it, an export that returns a promise is not resolved.
- A placeholder that arrives inside a refresh is registered again, so async blocks work in refreshed parts as well.

## Client side

The runtime sets up `window.socket` and `window.hubsome` on every page whose layout outputs `inject.footer`.

### Events

`window.hubsome.on(event, callback)` returns a function that unsubscribes.

| Event | Payload | When |
|---|---|---|
| `connection` | `{ client_uuid }` | After every completed handshake, the first connection and each reconnect - the id stays the same for a page. If the socket is already connected when the callback is registered, it is called at once |
| `refresh` | `{ url, query_selector }` | After a refresh replaced a part of the page |
| `render-async` | `{ uuid, elements }` | After an async placeholder was replaced; `elements` are the inserted top-level elements |
| `render` | `null` | After `refresh` and after `render-async`, for scripts that do not care which |
| `checkout-error` | `{ provider, error, code?, article_uuid?, stock_available? }` | A checkout of PayPal or Stripe could not be started or completed. `code` is `sold_out`, `insufficient_stock` or `not_found` if the stock stopped it, see [commerce.md](commerce.md#stock) |
| `checkout-complete` | `{ provider, order_uuid, reference_number }` | A PayPal payment on the page made an order - the cart is gone, refresh what shows it. Stripe sends the buyer back with `?checkout=success` instead, see [commerce.md](commerce.md#paying-with-paypal) |

Initialize page scripts again on `render`, because refreshes and async blocks replace parts of the DOM, and a
refresh does not run the `<script>` tags it brings.

### Scripts and the content security policy

A website may enforce a [content security policy](operations.md#content-security-policy) (Settings → System; off by
default for the website). Write a theme so that it works with it:

- **`<script>` tags** in views, layouts and partials get the nonce of the request on their own - inline ones and those with
  `src` alike - and may load other scripts.
- **Blocked while it is enforced:** event attributes like `onclick="…"`, `javascript:` links, and a `<script>` that reaches
  the page as a value (`{{{value}}}`). Bind events in a module script (`addEventListener`, or `{{on …}}` for listeners).
- Styles are not restricted. Switch the website to "Report only" first: the card lists what would be blocked.

### Calling the API

`window.hubsome.fetchApi(route, method, options?)` calls `/api/<route>` and resolves to the JSON answer
`{ status, time, data }`. It waits for the socket connection and sends the client uuid, so the endpoints an extension
registered as `internal` trust the call. With `get`, `options` become the query; with `post`, `put` and `patch` they
are sent as a JSON body. It is for reading; writes belong in listeners.

### The cookie banner

`window.hubsome.consent.open()` shows the cookie banner hubsome generates again, with its settings open, and returns
`false` if the page has none (not generated, or the theme brings its own). A link to `#hubsome-consent` or an element
with `data-hubsome-consent="open"` does the same without a script, see
[integrations.md](integrations.md#the-cookie-banner-of-hubsome).

### Functions a listener calls

`client.execute("name", …)` calls functions the theme defines on `window` (loading overlays, toasts, navigation).
Define them in a module script the layout loads; hubsome provides none on the website.

### Files

- **Upload from markup:** a file input bound with `on` and `type="transfer"` streams its files one after the other
  (an input with `multiple` sends each) to the route named by `alias`. The `data-transfer-*` attributes of the input
  go along with every file, e.g. `data-transfer-field="image"` arrives as `field`, besides `name`, `size` and
  `type`.
- **Upload from a script:** `window.socket.transfer(route, buffer, options, callback?)`.
- **Receive:** a listener bound to the `init` event registers the receiver:

```hbs
<input type="file" data-transfer-field="image" {{on "input" type="transfer" alias="upload"}}>
<div {{on "init" "upload/receive"}}></div>
```

```js
// listeners/upload/receive.js
export default async function (target, options, context, utility) {
    utility.client.socket.receive("upload", async function (meta, buffer, data) {
        // meta: { progress, status: "in_progress" | "done" }, data: { field, name, size, type, … }
        if (meta.status !== "done") return;
        // … store the file …
    }, { output: "buffer" });
}
```

  `output` is `"buffer"` (the whole file once it is complete) or `"stream"` (the chunks as they arrive). Hubsome
  keeps the first callback of a route per client; a second one with the same code is ignored. So send the context
  (e.g. the uuid of the item) with each transfer instead of closing over it.

## Language

- **Settings:** `setting.core.language` has two fields. `available` lists the enabled languages, the first one is
  the default. `method` is `parameter` (every address starts with the language, e.g. `/de/page`; addresses without it
  are redirected) or `session` (addresses carry no language; it comes from the visitor and is switched with
  `?locale=<code>`).
- **Which language a visitor gets:** the cookie `locale`, then the session, then the browser, then the default.
- **Never build addresses by hand.** Use the `url` of a resource, the data of the context, or `client.redirect`.
  Then both methods work.
- **A language switch** is a listener that calls `utility.session.setLocale(code)` and then navigates to the current
  address in that language.
- **Texts in templates:** write them in the default language with the other languages inline, e.g.
  `localize "Projekte" locale-en="Projects"`. Unknown terms are added to the dictionary of the website, where they are
  translated in the backend.

## Events and webhooks

Writes through hooks record events (`create`, `update`, `delete`, `media/create`, `share/create`, …) with who did
it. Webhooks receive them as `<resource>.<event>`, e.g. `event_location.update`, and an extension reacts to them with
`utility.event.on` - see [Events for extensions](extensions.md#events-for-extensions) and
[integrations.md](integrations.md). An extension records events of its own with `event/create`.

## Payment buttons

The helpers `paypal` (`script`, `button_article`, `button_cart`, `button_subscription`) and `stripe`
(`button_article`, `button_cart`, `button_subscription`) render the buttons of the payment methods; the runtime of
hubsome handles their clicks, so they work in async blocks and after refreshes. Their options and the flow of an
order and a subscription are in [commerce.md](commerce.md).

## Building a theme in TypeScript

Hubsome imports `helpers/index.js`, `listeners/index.js` and `extensions/index.js` as plain ES modules. A theme
written in TypeScript is built first, and the output is the theme:

- **Types:** the types of hubsome are the package `@hubsome/types`. Type a listener as `ListenerFrontend`, its
  utility as `Context`, the config as `ThemeConfig`, an extension as `ExtensionImport`, a helper's last argument as
  `HelperOptions`.
- **Sources and output:** keep the sources in a directory of their own and build them as ES modules into
  `content/themes/<name>/`, with `config.json`, `views/` and `assets/` copied along. The three index modules must
  exist in the output, even if empty.
- **Scripts for the browser** get a build of their own as ES modules into `assets/`, loaded by the layout. The
  minifier of hubsome (`setting.asset.minify`) keeps their names, so `client.execute` keeps working.
- **The script of a view or a partial** may be TypeScript as well: build it to the `.js` beside the `.hbs`, with
  `import type` only - it is written into the page, where a relative import leads nowhere.
- **Edit the sources**, never the built copy in `content/themes`. Build, then boot hubsome again.

## Pitfalls

- **A refresh renders the content of the page, not the view.** Markup that lives in a view only is gone after the
  first `client.refresh()`. Put it into the content of the page or into the layout.
- **Listener errors reach no visitor,** only the log with `LOG_LEVEL=debug`. Catch them and show a message.
- **The values of a target come from the browser.** Take the identity of a record from an option, check every
  value of a target, and check the rights of the visitor - the hooks of a theme listener run with full rights.
- **`options` is `null` without `option-*`.** Read it as `options?.key`.
- **Templates do not throw on missing data.** If something renders empty, check the key in the context (`param`,
  not `params`), the name of the listener in `on`, and whether member access lets the resource into the context at
  all.
- **A refresh does not run scripts.** Markup with a `<script>` (e.g. an editor) loses it on a refresh. Load the page
  anew with `client.reload()` or initialize the script again on the `render` event.
- **`client.redirect` knows page slugs only.** Items with their own address need navigation in the browser.
- **Partials indent their output.** Inside `<textarea>` or `<pre>`, render values unindented.
- **`shared/update` clears what it is not given.** Use `shared/patch` for a partial change.
- **An extension listener wins** over a listener of the theme with the same name. Prefix the names of a theme.
