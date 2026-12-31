# hubsome default theme: how to build a theme and an extension

This is the reference theme of hubsome: a simple landing page plus the pages every hubsome website needs, and an example shop. It has no build step and no extension, and is meant to be copied as the start of a new theme. This file explains how a hubsome theme and its extensions work and which parts of hubsome they can rely on.

## This theme

| File | What it is |
|---|---|
| `views/index.hbs` | The start page (slug `index`): a hero with the page title and description, then the content edited in the backend, or a short introduction while there is none |
| `views/default.hbs` | Every other page and post |
| `views/signin.hbs` | Signin by email link, through the core listener `@hubsome/signin/request` |
| `views/signup.hbs` | Signup by email link: the forms `POST /signup` and, with the token of the mail, `POST /signup/execute`. hubsome answers both with the status view |
| `views/share.hbs`, `views/status.hbs` | The other pages hubsome creates during setup. `status` also shows the answers of the signup (`signup.requested`, `signup.pending`) |
| `views/private.hbs` | Password form for private mode, through the core listener `@hubsome/signin/request-private-access` |
| `views/maintenance.hbs` | Shown while hubsome starts. It gets no page context, so it uses no helpers that need one |
| `views/shop.hbs` | The example shop (a page with the slug `shop`): the published articles with gross price, stock and "Add to cart" through `@hubsome/cart/add-article` |
| `views/cart.hbs` | The cart (a page with the slug `cart`) of the cart `shop` of the visitor: -/+ and a quantity (`@hubsome/cart/remove-article`, `add-article`, `set-amount`), the voucher (`@hubsome/cart/set-voucher`), the totals, the checkout - `{{paypal "button_cart"}}`, `{{stripe "button_cart"}}` for the active methods and the form of `@hubsome/cart/checkout` for invoice, pre-payment and cash - and the confirmation (`checkout_order`, `?checkout=success`) |
| `views/search.hbs` | The example search (a page with the slug `search`): an input that searches while typing through `@hubsome/search` and refreshes the list of hits only |
| `views/layouts/default.hbs`, `views/layouts/private.hbs` | The two layouts. Both use the partial `head`; `default` adds `header` and `footer` |
| `views/partials/` | `head` (title, stylesheet, `inject.header`, `insert.head`), `header` (navigation of all non-default pages, language switch, the link to the cart with its number of units, signin/signout), `footer`, `language-switch`, the parts of the shop (`shop-price`, `shop-stock`, `shop-add-button`, `shop-cart-summary`, `shop-message` - the texts of the error codes of the commerce listeners), and `editor-embed-<resource>` / `editor-list-<resource>` (article, post, page, promotion) for the cards "embed" and "list" of the editor - all wrap `editor-item`, a tile with cover, title, description and the price of an article |
| `assets/style/main.css` | One stylesheet, light and dark. It follows the design system of the backend (`DESIGN.md` of hubsome): the base palette and semantic tokens of `shared.css` with `light-dark()`, white tiles on the tinted canvas, the buttons and inputs of the backend |
| `assets/fonts/` | Geist (headings), Inter (text) and JetBrains Mono (code), self-hosted - only the weights the stylesheet uses |
| `assets/script/shop.js` | The client part of the shop, loaded by `views/cart.hbs`: turns the client event `checkout-complete` of PayPal into `?checkout=success`, shows `checkout-error`, and renders the PayPal button again after a refresh |
| `listeners/`, `helpers/`, `extensions/` | Empty entry files that document their format |

Texts are English (the default language of a new instance) with German through `locale-de`. Keep new texts in that form.

The hubsome core lives at `../../../app/src`, relative to this directory (repo `hubsome`, this theme is the submodule `content/themes/default-theme`). Its types in `app/src/types/index.ts` are the contract: `ThemeConfig`, `ExtensionConfig`, `ExtensionImport`, `Context`, `SessionCache` and `HelperOptions`. When this file and the core disagree, the core wins.

## How a theme is loaded

- **Location:** themes live in `content/themes/<directory>/`. The directory name is `information.name` from `config.json`, lowercased, with spaces replaced by `-`.
- **Registration:** at boot every theme directory is registered. The env var `APP_THEME` picks the first active theme during setup; afterwards it is switched in the backend (or with `theme/set-active`).
- **Required:** a theme must contain `config.json`, `views/` and `views/layouts/`. Everything else is optional.

```
config.json            manifest (required)
views/*.hbs            views - one file per name, see "Which view renders"
views/layouts/*.hbs    layouts - default.hbs is required
views/partials/**      partials, used as {{> name}} or {{> folder/name}}
helpers/index.js       named exports = Handlebars helpers
listeners/index.js     default export = { "<name>": listener }   (a missing default export breaks the boot)
extensions/index.js    the extensions of the theme (see "Extensions")
assets/**              served at /assets/**, used through {{asset}} and {{svg}}
```

**`config.json`** (`ThemeConfig`)
```json
{
    "information": { "name": "My theme", "version": "1.0.0", "description": "", "author": "", "license": "MIT" },
    "setting": { "client": { "root_query_selector": "main" } }
}
```
- `setting.client.root_query_selector` is the element that `client.refresh()` re-renders by default; without it, `body`. Set it to the part of the layout that changes, usually `main`, so headers and open popovers survive a refresh.
- `setting.custom` declares the options a user sets in the backend (Settings → Theme, with a live preview), read as `{{theme.config.<key>}}`. Types: `text`, `textarea`, `number`, `boolean`, `color`, `select`. The options of this theme show one of each:
  - `accent`, `content_width`: custom properties set in `views/partials/head.hbs`
  - `color_scheme`, `font`: attributes of `<html>` the stylesheet selects by (`[data-font="serif"]`)
  - `hero_text`, `footer_text`: texts with a fallback while empty, output with `{{localize theme.config.<key>}}` so they can be translated
  - `show_signin`: shows or hides the sign in button of the header
- `config.json` has no view mapping and no extension list. Views are found by name, extensions through `extensions/index.js`.

**Compiled code only.** Hubsome imports `helpers/index.js`, `listeners/index.js` and `extensions/index.js` as plain ES modules. A theme written in TypeScript must be built first, and the build output is the theme. In that case, edit the sources, not the deployed copy.

## Views and layouts

**Which view renders a page.** The first match wins:
1. A view named exactly like the page slug, for example `views/about.hbs` for the page `about`.
2. The view mapped to one of the page's tags in `setting.theme.view.mapping` (type `view`).
3. A view named like the resource: `page.hbs` or `post.hbs`.
4. `default.hbs`.

**Which layout.** A layout mapped to one of the page's tags (type `layout`), otherwise `layouts/default.hbs`. Mappings are set in the backend, or by an extension with `hook["setting/theme/update-view-mapping"]`. That hook **replaces all mappings at once**, so pass the complete list.

**Special views:**
- **`status`:** errors render the page with the slug `status`. The context carries `status { code, message, type }`. The functional routes try `status_<code>`, then `status`, then `default`.
- **`private` and `layouts/private`:** used while private mode is on. **The `private` view is required** as soon as private mode is switched on.
- **`maintenance`:** rendered while hubsome boots or is in maintenance mode.
- **Pages with the slugs `signin`, `signup`, `password-reset` and `share`:** hubsome's functional routes hand over to them.
  - `signin` must exist for restricted pages to work: an anonymous visitor is redirected to `<prefix>/signin?redirect=…`.
  - `signup` is created by hubsome like `signin` and can not be restricted. While nobody may sign up it redirects to `<prefix>/signin`.
  - `share` renders with `share` and `share_resource` in its context.

**Every layout must output:**
```hbs
<head> … {{{inject.header}}} {{{insert.head}}} </head>
<body> … {{{view}}} … {{{inject.footer}}} </body>
```
- `{{{view}}}` is the rendered view.
- `{{{inject.header}}}` carries the meta tags, hreflang alternates, Open Graph data and page CSS.
- `{{{inject.footer}}}` loads the client runtime (`/@hubsome/socket.js`, `/@hubsome/main.js`), consented scripts and page JS. **Without it, no listener works.**
- `{{{insert.head}}}` (or any other key) collects what views push with `{{#insert "head"}}…{{/insert}}`. The layout decides where it goes.
- In a view, `{{{content}}}` is the HTML of the page edited in the backend.

## The template context

**Page and request**

| Key | Content |
|---|---|
| `connection.request.locale` | Language of the request |
| `connection.request.query` | Query object |
| `connection.request.param` | **array** of the path segments after the slug. Only for pages with `param_allow` |
| `connection.request.site` | The page or post being rendered |
| `theme.config` | The values of the options of the theme (`setting.custom` of `config.json`), which a user sets in the backend (Settings → Theme), for example `{{theme.config.accent}}` |
| `connection.request.resource_alias` | The custom resource item when the page renders one through its own address (see "Custom resources") |
| `connection.request.initial` | `false` during a listener refresh |
| `@context` | The rendered item: the alias item or the page. The `media` helper falls back to it |
| `site.url.root` | Root URL of the website |
| `setting` | All settings, for example `setting.core.status.setup.complete` |

**Session**

| Key | Content |
|---|---|
| `session.locale` | Language stored in the session |
| `session.signin.frontend` | Whether a member is signed in |
| `session.member` | The signed-in member |
| `session.guest` | The guest, including `cart` (a list - `{{#get session.guest.cart "identifier:shop"}}`; a member's is `session.member.cart`) |
| `session.issuer.frontend` | `{ resource, uuid }` of whoever acts |
| `session.cookie_consent` | Cookie consent state |

**Resources.** Every published or active resource the visitor may see sits at the root:
- `page`, `post`, `article`, `navigation` (items carry a `url`), `global`, `member`, `field`, `file`, `locale`, `country`, `currency`, `promotion`, `cookie`, `payment_method` (the active ones, without their config)
- **every custom resource under its code**, for example `{{#foreach project}}`

Resources are localized to the request language, filtered by policy, and include `url` where they have an address. Inside nested blocks, reach the root with `@root.page`.

**Temp values.** Values a listener sets with `setTempValue("key", v)` appear as `{{key}}` on the next refresh and are gone on the next page load.

## Built-in helpers

Hubsome registers these helpers for every theme. A theme helper with the same name overrides the core helper.

**Text and translation**
- **`localize`:** `{{localize "Term"}}`, `{{localize "Term" locale-de="…" locale-fr="…"}}`, `{{localize "{count} items" value-count=n}}`.
  - The term is the text in the default language.
  - Unknown terms are added to the website dictionary automatically, where they can be translated in the backend.
  - Inline `locale-*` translations are written there too.
- **`terminology`:** the localized name of a resource, e.g. `{{terminology type="resource" term="member"}}`.
- **`format`:**
  - `{{format "date" "dd.mm.yyyy" value}}`
  - `{{format "currency" "eur" value}}`
  - `number`, `file_size`, `time`, `uri`, `percent`, `color`
- **`string`:** substring, replace, split, limit, uppercase, lowercase, …
- **`concat`:** joins its arguments and skips falsy ones.

**Media and assets**
- **`media`**: `{{media type="cover" size="m"}}` returns a URL.
  - `type` is `avatar`, `banner`, `cover`, `favicon`, `thumbnail`, `custom` or the code of a media field.
  - Options: `as` (`url`, `object`, `exists`, `picture_element`, …), `format` (`webp` …), `output`, and `resource` with `resource_uuid`.
  - Block form: `{{#media type="avatar"}}<img src="{{url}}">{{else}}…{{/media}}`.
  - A **`multi_media`** field always returns a list: `{{#foreach (media type="gallery" size="m")}}<img src="{{this}}">{{/foreach}}`. With `as="object"` each item has `uuid`, `name`, `url`, `size.s/m/l` and `created_at`.
- **`asset`:** `{{asset "style/main.css"}}` returns the URL of a file in `assets/`.
- **`svg`:** `{{{svg "icon/x.svg" class="icon"}}}` inlines an SVG from `assets/`.
- **`avatar`:** `{{{avatar size="m" first_initial=… last_initial=…}}}`.

**Lists and lookups**
- **`foreach`:** `{{#foreach page filter="published:true,tag.slug:news" sort="created_at:descending" limit=5}}…{{/foreach}}`.
  - Filter operators: `:` `::` `!:` `>` `<` `>:` `<:` `:REGEX:`.
  - Casts: `TYPE_DATE(…)`, `TYPE_INT(…)`.
  - Array membership: `Some(tag.slug:news)`.
  - Block data: `@index`, `@first`, `@last`, `@key`.
- **`get`:** `{{#get page "slug:about"}}…{{else}}…{{/get}}` or `{{get "page" "slug:about" key="title"}}`.
- **`filter`, `sort`, `paginate`, `lookupArray`, `array`, `object`.**

**Logic**
- **`has`:** `{{#has a "===" b}}…{{else}}…{{/has}}`, with the operators `== === != !== < <= > >= && || regex`. It also works as a subexpression returning a boolean.
- **`ternary`, `typeOf`, `instanceOf`, `access`:** `access` checks the visitor's policy.
- **`set`, `math`, `calculate`, `date`.**
- **`exception`:** `{{exception 404}}` renders the status page.
- **`consent`:** `{{#consent "script_code"}}…{{/consent}}`.

**Async blocks.** These render a placeholder first and stream the result over the socket:
```hbs
{{#api "/my-endpoint" query-id=uuid loading=true}}
    {{#if @loading}}… skeleton …{{else}}… result as this …{{/if}}
{{else}}
    … error or not found (@error) …
{{/api}}
```
- `{{#fetch "https://…"}}` fetches external JSON.
- `{{#extension "<code>" "<export>" option-x=1}}` calls an exported function of an extension and merges its result into `this`.
- `{{#async}}…{{/async}}` defers any block.
- Errors thrown by the API callback render the `{{else}}` branch, so "not found" needs no extra logic.

**Listener binding.** `on` is described in the next section.

## Listeners: interaction without client code

Interactivity is server-driven. Markup binds an event to a named listener, the client runtime sends the event over the socket, and the listener on the server answers by refreshing parts of the page or calling client functions.

```hbs
<form {{on "submit" "contact/send" target=":is(input, textarea)[name]" option-topic="sales"}}>
    <input name="email"> <textarea name="message"></textarea> <button>Send</button>
</form>
<input type="search" name="query" {{on "input" "search/run" timeout=300}}>
<div {{on "init" "collection/initialize"}}></div>
```
- **Events:** `click`, `submit`, `input`, `focus`, `hover`, `mouseover`, `mousein`, `mouseout`, `intersect`, `dragenter`, `drop`, `load`, `init` (on bind), `siteload` (initial page load only), `mutation`.
- **`target`:** a CSS selector for the elements whose `{ attributes, tag, type, value }` are sent. It is searched inside the element, or in the whole page with `target_scope="document"`. Without it, the element itself is sent.
  - Checkbox values arrive as booleans, number inputs as numbers, file inputs as `{ buffer, name, size, type }`.
- **`option-<key>=value`:** arrives as `options.<key>`.
- **Timing:** `timeout=<ms>` debounces, `interval=<ms>` repeats, `once=true` fires once.
- **`alias`, `for`, `of`:** link elements.
  - `for="<alias>"` fires the aliased listener with this element's targets.
  - `of="<alias>"` fires together with the aliased listener.
- **`type="transfer"`:** on a file input, this streams the files to the server (see "Files").
- If the listener name does not exist, `on` outputs nothing and the element stays inert. Check the name if a click does nothing.

**A listener** (`listeners/<area>/<action>.js`, registered in `listeners/index.js`):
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
- **Signature:** the same for theme and extension listeners: `(target, options, context, utility)`.
  - `context` is the visitor's session cache, the same data the template sees.
  - `utility` is the API described below.
- **Hubsome swallows errors thrown by a listener.** Catch them yourself and show something to the user.
- **Core listeners** that can be used directly: `@hubsome/set` (sets a temp value from `option-key` / `option-value` and refreshes), `@hubsome/signin/request` and `@hubsome/signin/request-private-access`, and the shop: `@hubsome/cart/add-article`, `remove-article`, `set-amount`, `set-voucher` and `checkout` (see `views/cart.hbs` and `docs/commerce.md` of hubsome).

### The `utility` context of a listener

**Client** (`utility.client`)

| Member | What it does |
|---|---|
| `refresh(selector?, { view_transition? })` | Re-renders the page on the server and replaces `selector`. The default is `root_query_selector`. Refresh only the region that changed; a smaller selector keeps focus and scroll |
| `redirect(slug, param?, query?)` | Opens the page with that slug in the visitor's language. It only knows pages; for other addresses use `execute` with your own navigation function |
| `reload()` | Reloads the page |
| `download(buffer, name)` | Triggers a download |
| `execute("fn", …args)` | Calls `window.fn(…args)` on the client. Dotted paths work: `"ns.fn"`. The theme defines these functions in its own client script |
| `setValue`, `setFocus`, `addClass`, `removeClass` | Small DOM changes |
| `setParam`, `deleteParam`, `clearParams` | Change the address query without reloading |
| `socket.receive(route, cb)` | Receives file transfers |

**Values**

| Member | What it does |
|---|---|
| `getValueFromTarget(name, target, type?)` | The value of the target with `name`. Throws if it is missing |
| `setTempValue` / `getTempValue` / `clearTempValue` | Values for the next refresh |
| `getValue(namespace)` / `setValue(namespace, data)` | Read or overwrite a key of the session cache, for example `connection` or `session` |

**Session** (`utility.session`)

| Member | What it does |
|---|---|
| `id` | The session id |
| `getIssuer()` | `{ resource, uuid }` of the visitor |
| `getIssuerConfig()` / `setIssuerConfig()` / `resetIssuerConfig()` | Per-visitor JSON data |
| `setLocale(code)` | Switches the language |
| `setValue(key, value)` | Persists a value in the session |

**Language** (`utility.locale`)

| Member | What it does |
|---|---|
| `getCurrent()` | The visitor's language |
| `translate(term, values?, translations?)` | Like `{{localize}}`, for texts a listener sends |
| `isSupported(code)` | Whether a language is enabled |
| `localize(data, resource, locale)` | Localizes a dataset |

**Hooks** (`utility.hook["<area>/<action>"](…)`): the public hooks of hubsome, the same functions the backend uses.
- **Reading:** `cache/get-resource` (with an optional locale), `cache/get-resource-by-key`.
- **Custom resource items:** `shared/create`, `shared/update`, `shared/delete`, `shared/initialize`.
  - **`shared/update` writes every field it receives.** Pass the full item, not just the changed fields, or the missing ones are cleared.
- **Content:** `page/*` (including `page/initialize`), `post/*`, `collection/*`, `tag/*`, `navigation/*`, `global/*`, `template/*`.
- **Media:** `field/multi-media/get|create|delete`, `file/media/*`. `file/media/get-original(resource, uuid, type)` reads the originals of an item's media as buffers, for example to give a copy of the item the same images through `file/media/create-file` or `field/multi-media/create`.
- **Sharing and tokens:** `share/*`, `token/generic/*`, `passkey/*`.
- **Members, settings and events:** `member/*`, `setting/*`, `event/create`, and more. See `HookPublic` in `app/src/scripts/hook/index.ts`.
- Internal hooks (`render/site`, `session/private/validate`, `guest/*`, …) are not available.

**Also available:**
- `api.execute(route, query?, method?)`: calls an API endpoint internally.
- `api.info(callback)`: adds the part of the extension to the public `GET /api/status/instance` (e.g. its version, which features are on). Nothing secret belongs in it.
- `api.client({ id, name, redirect_uri, grant })`: registers an app members may sign in to through `/signin/authorize`, or with `grant: ["device_code"]` through a code confirmed on `/device` (see the README of hubsome, "Member tokens").
- `memberAccess.builder`, `memberAccess.native(resource, rule)`, `memberAccess.validator(resource, { description, create?, update?, delete? })`: the rules for what members may do with items, through the API and on the pages. A custom resource declares its rules with `member_access_extension` in `resource/initialize`, its relation fields `on_delete`; a resource of hubsome with `memberAccess.native` - only those that allow it (`isVisible` or `memberAccessAllowed` in `database/<code>/shared.ts`, e.g. `order`, `business`). The rules of an extension hold for the boot it declares them on; what an admin sets in the backend (table `member_access`) wins.
  - **Templates:** for a resource with rules, `@root.<resource>` of a signed-in member holds only what they may read, and a guest only what is open to everybody. That includes `@root.member`, which holds the member themselves. A resource without rules is not in the context at all, e.g. `@root.order` or `@root.business` until an extension or the admin opens them. The resources of hubsome open for reading (pages, posts, units, countries, the globals that are not encrypted, …) hold what is visible to the reader.
  - **Listeners:** with `"member_access": { "enforce": true }` in the `config.json` of the extension, `shared/create|update|patch|delete` in its listeners are checked as the member, and `cache/get-resource(-by-key)` returns what they may read.
  - To write past the rules (admin listeners, setup, joining a collection someone else owns), pass `{ as: "system" }` to the hook, or wrap reads and writes in `await utility.memberAccess.asSystem(() => …)`. The event records `data.as: "system"`.
- `status(code, reason, message, data?)`: an error to throw from an API endpoint or a validator - a `StatusError` of hubsome. The API answers with its code and `code: <reason>`, a stable name clients react to; the message is for people, so translate it. E.g. `throw utility.status(422, "ai_disabled", translate("…", locale))`.
- `email.send(…)`: sends mail.
- `email.render(code, context)`: renders the email template (kind `email`, type `view`) with that code, for example one the extension created through `template/initialize`. It adds the template's CSS, inlined if the template says so, and returns the HTML for `email.send`. Pass the listener's `context` plus the data of the mail.
- `engine`: renders templates, including to PDF.
- `extension`: the theme's extension modules.
- `cache.session`: an event emitter.

## Extensions

An extension adds server logic to a theme: custom resources, default data, listeners, API endpoints and raw HTTP routes. Extensions live in `extensions/<directory>/`.

```js
// extensions/index.js - the `as <code>` alias is required: hubsome reads it to name the extension
import * as myExtension from "./my-extension/index.js";
export { myExtension };
```
```
extensions/my-extension/
    config.json     { "information": { name, version, description, author, license } }   (required)
    index.js        exports init, listeners and callbacks
```

```js
// extensions/my-extension/index.js
import listeners from "./listeners/index.js";

/** runs on every start of hubsome - must be idempotent */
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

    // only during init: endpoints and routes need to know the extension
    utility.api.register("/locations/:uuid", "get", async (options, session, context) => {
        return utility.hook["cache/get-resource-by-key"]("event_location", "uuid", options.uuid);
    }, { internal: true, restricted: false });

    utility.http.register("/feed", async request => ({ status: 200, headers: { "content-type": "text/plain" }, body: "ok" }));
}

export { init, listeners };
```

**`init(utility)`**
- Receives the shared context without a session: `hook`, `api`, `http`, `locale`, `email`, `engine`, `database`.
- **It runs on every boot.** Guard everything:
  - `resource/initialize` and `page/initialize` are safe to repeat.
  - `tag/create` throws when the tag exists. `collection/create` duplicates.
  - Check the cache first, or put each call in its own `try`.
  - Use fixed uuids for data the code refers to.
- One step's failure must not stop the others.
- `created_by` / the event source should be the extension's identifier.

**`listeners`** are merged into the theme's listener map and override theme listeners with the same name. They have the same signature: `(target, options, context, utility)`.

**`api.register(path, method, callback, { internal, restricted })`** adds `/api<path>`.
- `:param` segments arrive in `options`, merged with the query (GET) or the body.
- The callback gets `(options, sessionCache | null, extensionContext)`. Return data, or throw to answer with an error.
- **`internal: true`:** reachable from `{{#api}}` and from `window.hubsome.fetchApi` on the website. External callers get 403 unless they bring a token.
- **`restricted: true`:** requires an API token (`Authorization: Bearer …`) with a permission on the first path segment. The method sets the permission: get=read, post=create, put/patch=update, delete=delete.
- If the first path segment equals the code of a custom resource, hubsome's own resource API answers `/`, `/:uuid` and POST instead. Pick other first segments.

**`http.register(prefix, callback)`** handles any method below the prefix, for example for CalDAV or webhooks.
- It runs before session and cookies, so the callback authenticates on its own.
- The callback gets `{ method, path, path_full, query, headers, body, origin }` and returns `{ status, headers?, body? }`.
- The longest prefix wins. `/` is not allowed.

**Other named exports** can be called from templates with `{{#extension "<code>" "<export>"}}`, or added to API responses of a resource through `setting.core.api.extend` in the extension's `config.json`.

## Custom resources and addresses

- **Resource:** a resource with `template: "shared"` is a free content type. Each field is a column; field codes are snake_case. With `template: "member"`, its items can sign in to the website.
- **Field types:**
  - text and numbers: `text`, `html`, `variable`, `integer`, `decimal`, `boolean`, `date`, `color`
  - choices: `select` (a link to `source_resource`, resolved to the item), `select_custom` (one of `source_option`), `multi_select` (a list of linked items)
  - files: `media` (one image), `multi_media` (many images), `file`
- **Flags:** `localize`, `unique`, `required`, `api_exclude`.
- **Own address.** An item with a `slug` and a `page_uuid` gets its own address: the page `page_uuid` renders it with the item in `connection.request.resource_alias` and `@context`.
  - The address is `<language prefix><collections of that page>/<item slug>`, and the item carries it as `url`.
  - With `param_allow` on the page, segments after the slug arrive in `connection.request.param`, for example `/<slug>/edit`.
- **Slugs** are unique across pages, posts and all items with an address. They must not contain whitespace, `,`, `_`, `/`, `.` or umlauts.
  - **Reserved:** `download`, `passkey`, `password-reset`, `signin`, `signout`, `signup`, `share`, `index`, `assets`, `media`, `api`, `mcp`, `@hubsome` and the backend namespace.
- **Collections** form directories in addresses (`/<collection>/<slug>`). Hubsome redirects an address that lacks its collection.
- **Tags** select views and layouts through the view mapping. Internal tags (`internal: true`) are invisible to editors.

## Language of the website

- The backend setting `setting.core.language` has two fields:
  - **`available`:** the enabled languages. The first is the default.
  - **`method`:**
    - `parameter`: every address starts with the language, for example `/de/page`. Addresses without it are redirected.
    - `session`: addresses carry no language. It comes from the visitor and can be switched with `?locale=<code>`.
- The preferred language is taken in this order: the cookie `locale`, then the session, then the browser, then the default.
- **Never build addresses by hand.** Use the `url` of a resource, `route` data from the context, or `client.redirect`. Then both methods work.
- A language switch is a listener that calls `utility.session.setLocale(code)` and then navigates to the current address in that language.

## Client side

The runtime sets up `window.socket` and `window.hubsome`.
- `window.hubsome.on("refresh" | "render-async" | "render" | "connection", cb)` returns an unsubscribe function.
  - **Re-initialize page scripts on `refresh` and `render-async`**, because both replace DOM.
- `window.hubsome.fetchApi(route, method, options)` calls `/api/<route>`, trusted for `internal` endpoints. It is for reading; writes belong in listeners.
- **Functions that listeners call through `client.execute`** (loading overlays, toasts, navigation) are the theme's own. Define them on `window` in a module script loaded by the layout. Hubsome does not provide them on the website.
- **Files:**
  - Option 1: `<input type="file" {{on "input" type="transfer" alias="upload"}}>`.
  - Option 2: `window.socket.transfer(route, buffer, options)` from script.
  - The server receives them in a listener bound with `{{on "init" …}}` through `utility.client.socket.receive(route, cb)`.
  - Hubsome keeps only the first callback per route and client, so send context (for example the item uuid) with each transfer.

## Events and webhooks

- Writes through hooks record events (`create`, `update`, `delete`, `media/create`, `share/create`, …) with who did it. Webhooks receive them as `<resource>.<event>`, for example `event_location.update`.
- An extension can record its own events with `utility.hook["event/create"]({ resource, resource_uuid, event, source: "<extension>", data })`.
- To write without an event, pass `{ event: false }` as the options of `shared/*`, `share/*` and `file/media/*` hooks.
- In a listener under `member_access.enforce`, a `shared/*` hook called with `{ as: "system" }` records `data.as: "system"` in its event.

## Pitfalls

- **Listener errors are not reported anywhere.** Catch them and show a message.
- **Templates do not throw on missing data.** If something renders empty, check the context key (`param`, not `params`) and the listener name in `{{on}}`.
- **`client.redirect` only knows page slugs.** Items with their own address need client-side navigation.
- **Keep `init` idempotent.** It runs on every restart, also after updates.
- **Partials indent their output.** Inside `<textarea>` or `<pre>`, render values unindented, for example with a small helper.
- **The page title** is `connection.request.site.title` (or `meta_title`). There is no `site.current`.
- **`@hubsome/signin/request-private-access` gives no feedback on a wrong password.** It reloads the page only when the password is right. Its hook `session/private/validate` is internal, so a theme cannot write a version with an error message.
