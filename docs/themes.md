# Themes

A theme is the website of a hubsome instance: its views, layouts, styles and assets. It can also bring helpers,
listeners and extensions. Extensions add server logic: custom resources, API endpoints, raw HTTP routes, member
access rules and default data.

The theme `content/themes/default-theme` (a submodule with its own repository) is the reference: a landing page and
the pages every website needs, without a build step. Copy it to start a new theme. Its `CLAUDE.md` is a shorter guide
to the same topics.

The contract is the types in `app/src/types/index.ts`: `ThemeConfig`, `ExtensionConfig`, `ExtensionImport`,
`Context`, `ContextShared`, `ContextListener`, `SessionCache`, `HelperOptions`. When this document and the core
disagree, the core wins.

```mermaid
flowchart LR
    subgraph theme[content/themes/&lt;theme&gt;]
        views[views, layouts, partials]
        assets[assets]
        helpers[helpers/index.js]
        listeners[listeners/index.js]
        subgraph ext[extensions/&lt;code&gt;]
            init[init]
            extListeners[listeners]
            exports[other exports]
        end
    end
    request([request]) --> render[render the page<br/>view + layout + context]
    views --> render
    helpers --> render
    render --> browser([browser])
    browser -- "{{on}} event over the socket" --> run[run the listener]
    listeners --> run
    extListeners --> run
    run -- "client.refresh, execute, …" --> browser
    init -- "on every boot" --> hubsome[(hubsome<br/>resources, api, hooks)]
    run --> hubsome
```

## Contents

1. [Structure](#structure)
2. [Loading and activation](#loading-and-activation)
3. [Views and layouts](#views-and-layouts)
4. [The template context](#the-template-context)
5. [Helpers](#helpers)
6. [Listeners](#listeners)
7. [The utility of a listener](#the-utility-of-a-listener)
8. [Extensions](#extensions)
9. [Cards of the editor](#cards-of-the-editor)
10. [Custom resources and addresses](#custom-resources-and-addresses)
11. [Language](#language)
12. [Client side](#client-side)
13. [Events and webhooks](#events-and-webhooks)
14. [Building a theme in TypeScript](#building-a-theme-in-typescript)
15. [Pitfalls](#pitfalls)

## Structure

```
config.json            manifest (required)
views/*.hbs            views - one file per name, see "Which view renders"
views/layouts/*.hbs    layouts - default.hbs is required
views/partials/**      partials, used as {{> name}} or {{> folder/name}}
helpers/index.js       named exports = Handlebars helpers
listeners/index.js     default export = { "<name>": listener } (a missing default export stops the boot)
extensions/index.js    named exports = the extensions of the theme
assets/**              served at /assets/**, used through {{asset}} and {{svg}}
```

A theme must contain `config.json`, `views/` and `views/layouts/`. Everything else is optional, but
`helpers/index.js`, `listeners/index.js` and `extensions/index.js` are imported on every boot. Keep them as empty
modules rather than leaving them out.

**`config.json`** (`ThemeConfig`):

```json
{
    "information": { "name": "My theme", "version": "1.0.0", "description": "", "author": "", "license": "MIT" },
    "setting": { "client": { "root_query_selector": "main" } }
}
```

- **`setting.client.root_query_selector`:** the element `client.refresh()` re-renders when it is given no selector.
  Without it, the whole `body` is replaced. Set it to the part of the layout that changes, usually `main`. Headers,
  open popovers and scroll positions then survive a refresh.
- **`setting.asset.minify`:** `true` serves the stylesheets and scripts of `assets/` minified while `MINIFY` is on
  (in production by default). Off unless set, so a theme decides for itself.
  - **Same URL:** a file keeps its address, so relative imports (`import "./x.js"`), `@import` and hard coded paths
    keep working, and no module is loaded twice. The version in the URL of `{{asset}}` changes with it.
  - **Safe for shared names:** scripts are minified without renaming the names of the top scope or properties, and
    functions and classes keep their names - `window.x = …`, `onclick="x()"` and `client.execute("x")` keep working.
    Stylesheets keep their syntax (nesting, relative colors); whitespace and comments go.
  - **Left out:** files with `.min.` in their name, and the paths of **`setting.asset.exclude`**, relative to
    `assets/` - `*` within a directory, `**` across them, e.g. `["script/vendor/**", "style/legacy.css"]`.
  - **On failure** a file is served as it is, with a warning in the log.
  - **When:** read with `config.json`, so on activation or a refresh of the theme. The files are minified in the
    background then, and kept in memory until they change.
- **No views or extensions listed:** `config.json` has no view mapping and no list of extensions. Views are found by
  name, extensions through `extensions/index.js`.

## Loading and activation

- **Directory:** themes live in `content/themes/<directory>/`. The directory name is `information.name` of
  `config.json`, lowercased, with spaces replaced by `-` (`scripts/theme/initialize.ts`).
- **Registration:** at boot, every directory of `content/themes` that is not registered yet is registered. Themes can
  also be uploaded as a zip in the backend.
- **Activation:** during the setup, the env var `APP_THEME` (a directory name) activates the first theme. Afterwards it
  is switched in the backend.
- **On every boot:**
  1. `config.json` is read again.
  2. The extensions are registered and their `config.json` is read.
  3. Views, layouts, partials, helpers and listeners are cached.
  4. The `init` of every extension runs.
- **Changes:** a change to a view or a listener arrives with the next boot. There is no hot reload.

## Views and layouts

### Which view renders a page

The first match wins (`getRenderingSiteView` in `scripts/theme/active.ts`):

1. A view named exactly like the slug of the page, for example `views/about.hbs` for the page `about`.
2. The view mapped to one of the tags of the page (`setting.theme.view.mapping`, type `view`).
3. A view named like the resource: `page.hbs` or `post.hbs`.
4. `default.hbs`.

**Layout:** the layout mapped to one of the tags of the page (type `layout`), otherwise `layouts/default.hbs`.

- **Where mappings are set:** in the backend, or by an extension with `hook["setting/theme/update-view-mapping"]`.
- **Watch out:** that hook **replaces all mappings at once**, so pass the complete list.

### Special views

| View | When |
|---|---|
| `status` | Errors render the page with the slug `status`, with `status { code, message, type }` in the context. The functional routes try `status_<code>`, then `status`, then `default`. |
| `private` and `layouts/private` | While private mode is on. **The `private` view is required** as soon as private mode is switched on. |
| `maintenance` | While hubsome boots or is in maintenance mode. It gets no page context, so it uses no helpers that need one. |
| `signin`, `signup`, `password-reset`, `share` | The pages with these slugs, which the setup creates. The functional routes hand over to them. `signin` must exist for restricted pages: an anonymous visitor is sent to `<prefix>/signin?redirect=…`. `share` gets `share` and `share_resource` in its context. |

### What every layout must output

```hbs
<head> … {{{inject.header}}} {{{insert.head}}} </head>
<body> … {{{view}}} … {{{inject.footer}}} </body>
```

- **`{{{view}}}`:** the rendered view.
- **`{{{inject.header}}}`:** the meta tags, the hreflang alternates, the Open Graph data and the CSS of the page.
- **`{{{inject.footer}}}`:** loads the client runtime (`/@hubsome/socket.js`, `/@hubsome/main.js`), the scripts
  the visitor consented to and the JS of the page. **Without it, no listener works.**
- **`{{{insert.head}}}`** (or any other key): collects what views push with `{{#insert "head"}}…{{/insert}}`. The
  layout decides where it goes.
- **`{{{content}}}`** (in a view): the HTML of the page as edited in the backend.

### Page content from files

Some themes keep the markup of a page in files rather than in a view: Open Cuisine, and the website of Open Cuisine.
An extension stores it as the content of the page with `page/initialize`, and hubsome injects its CSS and JS. **A
refresh renders the content stored in a page, not a view named after it.** For such pages, the view only outputs
`{{{content}}}`. A view named after the slug would render on a page load but come back empty after a refresh.

## The template context

Every view, layout and partial gets the context of the session (`SessionCache`). Inside nested blocks, reach the root
with `@root.<key>`.

### Page and request

| Key | Content |
|---|---|
| `connection.request.locale` | Language of the request |
| `connection.request.query` | The query, decoded |
| `connection.request.param` | **Array** of the path segments after the slug, only for pages with `param_allow` |
| `connection.request.site` | The page or post being rendered. Its title is `connection.request.site.title` (or `meta_title`) |
| `connection.request.resource_alias` | The item of a custom resource, when the page renders it through its own address |
| `connection.request.initial` | `false` during a refresh by a listener |
| `@context` | The rendered item: the item of the address, or the page. The `media` helper falls back to it |
| `site.url.root` | Root URL of the website |
| `setting` | All settings, e.g. `setting.core.status.setup.complete` |

### Session

| Key | Content |
|---|---|
| `session.locale` | Language stored in the session |
| `session.signin.frontend` | Whether a member is signed in |
| `session.member` | The signed-in member, with their `page`, `post`, `article`, `cart` and `subscription`. Without `password` and `data` |
| `session.guest` | The guest, with `cart` |
| `session.issuer.frontend` | `{ resource, uuid }` of whoever acts |
| `session.cookie_consent` | The state of the cookie consent |

### Resources

Resources sit at the root under their code, e.g. `{{#foreach page}}` or `{{#foreach recipe}}`. They are localized to
the language of the request and carry `url` where they have an address. **Member access decides which resources and
which items are there** (see [member-access.md](member-access.md), "Frontend context"):

| Resource | In `@root` |
|---|---|
| Open for reading: `page`, `post`, `article`, `promotion`, `file`, `global`, `field`, `unit`, `country`, `currency`, `tax_rate`, `gender` | What is visible to the reader: published pages, posts, articles, promotions and files whose policy lets them in, the globals that are not encrypted, … |
| `member` and custom resources on the member template | By the rules: by default only the member themselves. An extension may add more, e.g. the members someone shares something with |
| Custom resources, and resources of hubsome that rules may open (`order`, `business`, `cart`, …) | Only with rules (of the extension or the admin), and only the items the reader may read - of a resource with `published` the published ones (and the own ones). **Without rules, `null`.** |
| `navigation` (items with `url`), `cookie`, `locale` | Always |

A guest gets what is open to everybody.

- **A theme that needs a resource:** e.g. a list of orders. It gets the resource through rules, declared by its
  extension with `utility.memberAccess.native` or `member_access_extension`, or set by the admin.
- **Secrets never reach a page:** encrypted globals, and resources that hold data of the system (`user`, `token`,
  `api`, …). An extension reads them on the server and hands out only what follows from them.

### Temp values

Values a listener sets with `setTempValue("key", value)` appear as `{{key}}` on the next refresh. They are gone on the
next page load.

## Helpers

Hubsome registers the helpers below for every theme. They are the helpers marked `shared` (`export const scope` in
`app/src/scripts/helper/`), which are also available in the content of pages and in email templates. A helper of the
theme with the same name overrides the one of hubsome.

- **Helpers of the backend:** `activeNavGroup`, `activeNavItem`, `can`, `countItems`, `extendedFilter`,
  `memberAccess`, `parentOverwrite`, `terminology` and `urlPublic` serve the views of the backend only. For a transition
  they still work in a theme, but log a warning the first time they are used. They will be removed from themes.
- **A new helper of hubsome** is one of the backend until it is marked `shared`.

**Text and translation**
- **`localize`:** `{{localize "Term"}}`, `{{localize "Term" locale-en="…" locale-fr="…"}}`,
  `{{localize "{count} items" value-count=n}}`.
  - The term is the text in the default language.
  - Unknown terms are added to the dictionary of the website, where they can be translated in the backend. Inline
    `locale-*` translations are written there too.
- **`format`:** `{{format "date" "dd.mm.yyyy" value}}`, `{{format "currency" "eur" value}}`, as well as `number`,
  `file_size`, `time`, `uri`, `percent`, `color`, and `{{format "json" value}}` for a value as indented json.
- **`string`:** `{{string "<method>" value …}}` with the methods `substring` (`start`, `end`), `replace` (`selector` -
  a regular expression - and `replacement`), `split` (`substring`), `slice` (`from`, `to`), `limit` (`length`,
  `type="word"` with `suffix`), `uppercase`, `lowercase`, `encode` (`format="base64"`) and `raw` (escaped, line breaks
  kept). `safe_string=true` returns it unescaped.
- **`concat`:** joins its arguments and skips falsy ones.
- **`timeAgo`:** how long ago a date was - `{{timeAgo updated_at}}` gives "just now", "5 min ago", "yesterday", …, and
  the date itself from a week on. The texts come from the dictionary of hubsome.

**Media and assets**
- **`media`:** `{{media type="cover" size="m"}}` returns a URL.
  - **`type`:** `avatar`, `banner`, `cover`, `favicon`, `thumbnail`, `custom`, or the code of a media field.
  - **Options:** `as` (`url`, `object`, `exists`, `picture_element`, …), `format` (`webp` …), `output`, and
    `resource` with `resource_uuid`.
  - **Block form:** `{{#media type="avatar"}}<img src="{{url}}">{{else}}…{{/media}}`.
  - **A `multi_media` field** always returns a list:
    `{{#foreach (media type="gallery" size="m")}}<img src="{{this}}">{{/foreach}}`. With `as="object"`, each item has
    `uuid`, `name`, `url`, `size.s/m/l` and `created_at`.
- **`asset`:** `{{asset "style/main.css"}}` returns the URL of a file in `assets/`, with its version (see
  `setting.asset.minify`).
- **`svg`:** `{{{svg "icon/x.svg"}}}` inlines an SVG of `assets/`.
- **`avatar`:** `{{{avatar size="m" first_initial=… last_initial=…}}}` - the picture of an item, or its initials.
- **`link`:** `{{#link "about"}}About us{{/link}}` renders a link to the page with that slug
  (`<a data-slug="about" data-core-type="link">`), which the client runtime fills in.

**Lists and lookups**
- **`foreach`:** `{{#foreach page filter="published:true,tag.slug:news" sort="created_at:descending" limit=5}}…{{/foreach}}`.
  - **Filter operators:** `:` `::` `!:` `>` `<` `>:` `<:` `:REGEX:`.
  - **Casts:** `TYPE_DATE(…)`, `TYPE_INT(…)`.
  - **Membership in an array:** `Some(tag.slug:news)`.
  - **Block data:** `@index`, `@first`, `@last`, `@key`.
- **`get`:** `{{#get page "slug:about"}}…{{else}}…{{/get}}`, or `{{get "page" "slug:about" key="title"}}`. A string
  as the first argument reads that key of `@root`.
- **`filter`:** `{{filter page "published:true"}}` - the items matching a query of `foreach`. `output="first"` or
  `"last"` returns one item; as a block, `{{#filter …}}…{{else}}…{{/filter}}`.
- **`search`:** `{{search page "about"}}` - the items containing a term, case insensitive, in every string or number of
  their first level, or only in `fields="title,url,issuer.first_name"` (dots for nested values). Always a list.
- **`sort`:** groups dated items: `{{sort item "by_day"}}`, `"full_month_by_day"`, `"past_days_by_day"`, by
  `created_at` or the property of `by`.
- **`paginate`:** `{{#paginate list limit=10 page=n sort="title:ascending"}}…{{/paginate}}` - the block gets the
  items of the page (`current`), the figures (`meta`) and the pages to link (`page`). The page is 1-based.
- **`lookupArray`:** `{{lookupArray list "code" "x"}}` - the first item whose key has the value.
- **`array`:** `{{array "<method>" list …}}` with `at` (`index`), `new` (a length, `fill`), `length`, `some` (`key`
  with `match` or `regex`), `filter`, `findIndex`, `includes` (`match`), `join`, `sum`, and `from` / `concat`, which
  build a list of their arguments.
- **`object`:** `{{object "keys" item}}` - the keys of an object, `output="length"` their number.
- **`property`:** the identifying value of an item - its name, title or the like, a list of names for a member.

**Logic and values**
- **`has`:** `{{#has a "===" b}}…{{else}}…{{/has}}`, with the operators `== === != !== < <= > >= && || regex`. As a
  subexpression it returns a boolean.
- **`ternary`:** `{{ternary a b}}` returns `a` when it is truthy, else `b`; `{{ternary condition a b}}` returns `a` or
  `b` by the condition.
- **`typeOf`, `instanceOf`:** the type of a value; the resource of an item - `{{instanceOf this type="prefer_alias"}}`
  prefers the alias of a custom resource.
- **`access`:** `{{#if (access item)}}` - whether the visitor passes the policies of an item.
- **`issuer`:** `{{issuer created_by created_by_resource}}` - the name of whoever created or changed a record.
- **`set`:** `{{set "name" value}}` writes a value into the context, `{{#set "name"}}…{{/set}}` the rendered block.
  Dots write nested values; `this=…` writes into another object, e.g. `@root`.
- **`math`:** `{{math "round" value decimal=2}}`.
- **`calculate`:** `{{calculate price "*" quantity decimal=2}}`, `{{calculate @index "+1"}}` - the result of its
  arguments, joined into one expression. Only numbers, `+ - * / %`, parentheses and signs are allowed; anything else
  gives nothing, so a value a visitor entered can not do harm. `decimal` rounds to that many decimals, `round="down"`
  rounds down.
- **`date`:** `{{date "relative" value}}`, `{{date "group" list by="day"}}`, `{{date "sort" list from=… to=…}}` and
  `{{date "new" "now"}}` (also `last_month`, `next_month`).
- **`insert`:** `{{#insert "script"}}<script>…</script>{{/insert}}` collects markup for a place of the layout:
  `{{{insert.script}}}`, `{{{insert.style}}}`, `{{{insert.head}}}`, `{{{insert.overlay}}}`. Repeated blocks are
  appended, `overwrite=true` replaces them.
- **`render`:** `{{{render html}}}` renders a string as a template, with `@root` as its context, or `context=…`
  (`merge_context=true` merges it into `@root`).
- **`exception`:** `{{exception 404}}` renders the status page.
- **`debug`:** `{{debug value}}` logs a value on the server and outputs it as json - for development only.
- **`consent`:** `{{#consent "script_code"}}…{{/consent}}` renders only with the consent of the visitor.
- **`paypal`, `stripe`:** buttons for subscriptions and payments (see the README of hubsome).

**Async blocks.** These render a placeholder first and stream the result over the socket:

```hbs
{{#api "/my-endpoint" query-id=uuid loading=true}}
    {{#if @loading}}… skeleton …{{else}}… the result as this …{{/if}}
{{else}}
    … error or not found (@error) …
{{/api}}
```

- **`{{#fetch "https://…"}}`:** fetches external JSON.
- **`{{#extension "<code>" "<export>" option-x=1}}`:** calls an exported function of an extension and merges its
  result into `this`.
- **`{{#async}}…{{/async}}`:** defers any block.
- **Errors:** what the callback of an endpoint throws renders the `{{else}}` branch, so "not found" needs no extra
  logic.

**Listener binding:** `on`, see the next section.

## Listeners

Interaction is driven by the server. Markup binds an event to a named listener, and the client runtime sends the event
over the socket. The listener on the server answers by refreshing parts of the page or calling functions of the
client.

```mermaid
sequenceDiagram
    participant Browser
    participant hubsome
    participant Listener
    Browser->>hubsome: event (click, submit, …) with the values of its targets
    hubsome->>Listener: (target, options, context, utility)
    Listener->>hubsome: hooks: read, write
    Listener->>hubsome: setTempValue, client.refresh("#part")
    hubsome->>hubsome: render the page again with the session context
    hubsome-->>Browser: the HTML of #part
    Browser->>Browser: replace #part, bind its listeners
```

### Binding with `{{on}}`

```hbs
<form {{on "submit" "contact/send" target=":is(input, textarea)[name]" option-topic="sales"}}>
    <input name="email"> <textarea name="message"></textarea> <button>Send</button>
</form>
<input type="search" name="query" {{on "input" "search/run" timeout=300}}>
<div {{on "init" "collection/initialize"}}></div>
```

- **Events:**
  - `click`, `submit`, `input`, `focus`
  - `hover`, `mouseover`, `mousein`, `mouseout`
  - `intersect`, `dragenter`, `drop`, `load`, `mutation`
  - `init` (when it is bound), `siteload` (the first page load only)
- **`target`:** a CSS selector for the elements whose `{ attributes, tag, type, value }` are sent.
  - **Where it searches:** inside the element, or in the whole page with `target_scope="document"`. Without
    `target`, the element itself is sent.
  - **Value types:** checkbox values arrive as booleans, number inputs as numbers, file inputs as
    `{ buffer, name, size, type }`.
- **`option-<key>=value`:** arrives as `options.<key>`.
- **Timing:** `timeout=<ms>` debounces, `interval=<ms>` repeats, `once=true` fires once.
- **`alias`, `for`, `of`:** link elements. `for="<alias>"` fires the listener with that alias with the targets of this
  element. `of="<alias>"` fires together with it.
- **`type="transfer"`:** on a file input, this streams the files to the server (see "Client side").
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

- **Signature:** `(target, options, context, utility)`, the same for the listeners of a theme and of an extension.
  - **`target`:** the elements `target` named.
  - **`options`:** the `option-*` values.
  - **`context`:** the session cache of the visitor, the same data the template sees.
  - **`utility`:** described below.
- **Which listener wins** for a name (`getListener` in `scripts/theme/active.ts`):
  1. the listeners of the theme
  2. the listeners of hubsome, prefixed `@hubsome/`
  3. the listeners of the extensions, which override all others with the same name
- **Listeners of hubsome:**
  - `@hubsome/set`: sets a temp value from `option-key` and `option-value`, and refreshes.
  - `@hubsome/cart/add-article` and `@hubsome/cart/remove-article`.
  - `@hubsome/signin/request`: with `option-method="email"` it sends the signin mail. With `option-method="password"` it
    signs in with the `email` and `password` of its targets, then opens the start page. For an account with a second
    factor it sets the temp value `signin_two_factor` (`challenge`) instead.
  - `@hubsome/signin/two-factor`: the second step, with the inputs `challenge` and `code` (or a recovery code). A wrong
    code sets `signin_two_factor.error`. A challenge that ran out clears it and sets `signin_error`.
  - `@hubsome/signin/request-private-access`: the password of private mode, from the input `password`. The right one
    reloads the page. A wrong one sets the temp value `private_access_error` (a translated message) and refreshes.
- **Errors:** hubsome swallows what a listener throws. Catch it and show something to the visitor.
- **Events:** every hook a listener calls records its events in the name of the visitor.

## The utility of a listener

`utility` is `ContextShared` and `ContextListener` together (type `Context`).

**Client** (`utility.client`)

| Member | What it does |
|---|---|
| `refresh(selector?, { view_transition? })` | Renders the page again on the server and replaces `selector`, several separated by `, `. The default is `root_query_selector`. Refresh only the part that changed, so focus and scroll stay. **A refresh does not run the `<script>` tags it brings.** |
| `redirect(slug, param?, query?)` | Opens the page with that slug in the language of the visitor. It knows pages only. For other addresses, use `execute` with a navigation function of the theme. |
| `reload()` | Loads the page anew |
| `download(buffer, name)` | Starts a download |
| `execute("fn", …args)` | Calls `window.fn(…args)` in the browser, dotted paths too (`"ns.fn"`). The theme defines these functions in its own script |
| `setValue`, `setFocus`, `addClass`, `removeClass`, `addDataAttribute` | Small changes to the DOM |
| `setParam`, `deleteParam`, `clearParams` | Change the query of the address without loading |
| `socket.receive(route, cb)` | Receives file transfers |

**Values**

| Member | What it does |
|---|---|
| `getValueFromTarget(name, target, type?)` | The value of the target with `name`, as `string`, `number` or `boolean`. Throws when it is missing |
| `setTempValue` / `getTempValue` / `clearTempValue` | Values for the next refresh |
| `getValue(namespace)` / `setValue(namespace, data)` | Read or overwrite a key of the session cache, e.g. `connection` or `session` |

**Session** (`utility.session`)

| Member | What it does |
|---|---|
| `id` | The id of the session |
| `getIssuer()` | `{ resource, uuid }` of the visitor |
| `getIssuerConfig()` / `setIssuerConfig()` / `resetIssuerConfig()` | JSON data per visitor |
| `setLocale(code)` | Switches the language |
| `setValue(key, value)` | Stores a value in the session |

**Language** (`utility.locale`)

| Member | What it does |
|---|---|
| `getCurrent()` | The language of the visitor (in the backend, that of the user) |
| `translate(term, values?, translations?)` | Like `{{localize}}`, for the texts a listener sends |
| `isSupported(code)` | Whether a language is enabled |
| `localize(data, resource, locale)` | Localizes a dataset |

**Hooks** (`utility.hook["<area>/<action>"](…)`): the public hooks of hubsome, the same functions the backend uses
(`HookPublic` in `app/src/scripts/hook/index.ts`).

| Area | Hooks |
|---|---|
| Reading | `cache/get-resource` (optionally in a language), `cache/get-resource-by-key` |
| Items of custom resources | `shared/create`, `shared/update`, `shared/patch`, `shared/delete`, `shared/initialize` |
| Content | `page/*` (with `page/initialize`), `post/*`, `collection/*`, `tag/*`, `navigation/*`, `global/*`, `template/*` (with `template/initialize`) |
| Media | `field/multi-media/get|create|delete`, `file/media/*` (with `file/media/get-original`) |
| Sharing and tokens | `share/*`, `token/generic/*`, `passkey/*` |
| Signin | `session/signin/request` (the mail), `session/signin/code` (its 6-digit code), `session/signin/validate` (email and password), `session/signin/two-factor` (the code of the second factor), `session/signin/execute` (signs the session in), `password/reset/*`, `shared/update-password`, `shared/verify-password` |
| Two-factor authentication | `two_factor/setup-start`, `two_factor/setup-confirm`, `two_factor/status`, `two_factor/verify`, `two_factor/recovery-regenerate`, `two_factor/remove` (see the README) |
| AI | `ai/chat`, `ai/stream`, `ai/complete`, `ai/structured`, `ai/embed`, `ai/instance/list`, `ai/instance/get`, and `ai/tool/register` for tools of the assistant - see [ai.md](ai.md) |
| Rendering | `render/barcode(type, value, options)`: barcodes of JsBarcode, and with the type `QR` a QR code (`level`, `margin`) |
| Members, settings, events | `member/*`, `setting/*`, `event/create`, `locale/initialize`, … |

- **A signin with a password is two hooks.** `session/signin/validate(email, password, sessionId)` checks the pair
  and answers the member, or throws. `session/signin/execute(sessionId, uuid, resource)` then signs the session in.
  After it, open any page: hubsome goes on from there to a waiting app signin or to the restricted page that sent the
  visitor to the signin.
  - **Limits:** each attempt counts against the address and the session (`signin.password.attempt_limit` in
    `app/src/config.ts`). Once one is used up, `validate` throws a `Status` 429.
  - **One answer:** a wrong address, a wrong password and an inactive account all throw the same message, and take
    as long.
  - **Second factor:** for an account with one, `validate` throws a `StatusError` 401 with the reason
    `two_factor_required` and `data.challenge` once the password fit. Ask for the code and hand both to
    `session/signin/two-factor(challenge, code, sessionId)`, which answers the account for `execute`. A wrong code throws
    the reason `two_factor_invalid`, a challenge that ran out `two_factor_expired`: ask for the password again then.
  - **Setting a password:** `shared/update-password(resource, uuid, password)`, with `null` to remove it. It refuses
    a password shorter than `signin.password.length_min` with a `Status` 400. Check the current password with
    `shared/verify-password(resource, uuid, password, sessionId)` first if the member already has one: `has_password`
    of the member says so, `has_two_factor` whether a second factor is on.
- **`shared/update` writes every field it is given** and clears the fields left out. **`shared/patch` changes only the
  fields given**, so use it for a partial change.
- **Internal hooks** (`render/site`, `session/private/validate`, `guest/*`, `member_access/update`, …) are not
  available.
- **Writing without an event:** `{ event: false }` as the options of `shared/*`, `share/*` and `file/media/*`.

**Also available**

| Member | What it does |
|---|---|
| `api.execute(route, query?, method?)` | Calls an API endpoint internally |
| `email.send(…)`, `email.render(code, context)`, `email.verify(…)` | Sends mail. Renders an email template (kind `email`, type `view`) with its CSS, inlined if the template says so |
| `engine` | Renders templates, also to PDF (`engine.renderToFile("pdf", context, { html, css, … })`). The PDF is rendered without an origin of its own, with the web security of a browser: embed fonts as data URIs, e.g. `src: url("{{asset "font/x.ttf" format="base64" data_string="font/ttf"}}")` with `compile_css: true` - a font by URL is refused. Images load by URL as well |
| `status(code, reason, message, data?)` | An error to throw: the API answers with the code and `code: <reason>`, a stable name for clients. Translate the message, it is for people |
| `memberAccess.asSystem(callback)` | Reads and writes past the member access rules, see [Listeners under enforce](member-access.md#listeners-under-enforce) |
| `extension` | The modules of the extensions |
| `cache.session` | An event emitter of the session cache |

These are only for `init` of an extension, because they need to know the extension: `api.register`, `api.info`,
`api.client`, `http.register`, `event.on`, `memberAccess.native`, `memberAccess.validator`. See below.

## Extensions

An extension adds server logic to a theme. Extensions live in `extensions/<directory>/`:

```js
// extensions/index.js - the name of the export is the code of the extension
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

    utility.http.register("/feed", async request => ({ status: 200, headers: { "content-type": "text/plain" }, body: "ok" }));
}

export { init, listeners };
```

### `init(utility)`

- **What it receives:** the shared context without a session: `hook`, `api`, `http`, `event`, `editor`,
  `memberAccess`, `status`, `locale`, `email`, `engine`, `database`, `core`.
- **It runs on every boot**, also after every update. Guard everything:
  - `resource/initialize`, `page/initialize`, `template/initialize` and `locale/initialize` are safe to repeat.
  - `tag/create` throws when the tag exists, `collection/create` creates a duplicate. Check the cache first.
  - Put each step in its own `try`, so one failure does not stop the others.
  - Use fixed uuids for data the code refers to.
- **`created_by` and the source of events** should be the code of the extension.
- **What `init` registers holds for this boot only:** endpoints, routes, event handlers, app clients, rules and
  validators are cleared on every boot and declared again.

### Listeners of an extension

`listeners` are merged into the listeners of the theme and override those with the same name. They have the same
signature: `(target, options, context, utility)`.

### API endpoints: `api.register(path, method, callback, { internal, restricted, session })`

Adds `/api<path>`.

- **Parameters:** `:param` segments arrive in `options`, merged with the query (GET) or the body.
- **Callback:** gets `(options, sessionCache | null, extensionContext)`. It returns data or throws an error, ideally
  `utility.status(…)`, whose code, reason (`code`) and message the answer keeps for every caller. Anything else is
  answered with 500.
- **`internal: true`:** reachable from `{{#api}}` and from `window.hubsome.fetchApi` on the website. Other callers
  get 403 unless they bring a token.
- **`restricted: true`:** requires an API key (`Authorization: Bearer …`) with a permission on the first segment of
  the path. The method sets the permission: get=read, post=create, put/patch=update, delete=delete.
- **`session: false`:** answers without a session: none is created or read, and no session cookie is set. For
  endpoints other servers call regularly, which would otherwise leave a session behind on every call. Only for
  public endpoints (neither `restricted` nor `internal`, else it is refused), and a member token is not taken there.
- **Member tokens:** an endpoint answers a member token like a signed-in member. The session context holds
  `session.issuer.frontend` and `session.member`.
- **Taken segments:** a path whose first segment hubsome answers itself (`health`, `status`, `media`, `linkage`,
  `article`, `order`, `backup`, `changes`, `batch`) is refused.
- **Custom resources:** if the first segment is the code of a custom resource, the resource API of hubsome answers
  `/`, `/:uuid` and POST instead. Pick other first segments.
- **Without code:** endpoints can also be declared in `config.json` (`setting.core.api.register`, with `callback`
  naming an export). Additions to the API answers of a resource go in `setting.core.api.extend`.

### Raw HTTP routes: `http.register(prefix, callback)`

Handles any method below the prefix, for example for CalDAV or webhooks.

- **Order:** runs before sessions and cookies, so the callback authenticates on its own.
- **Callback:** gets `{ method, path, path_full, query, headers, body, origin }` and returns
  `{ status, headers?, body? }`.
- **Prefixes:** the longest one wins, and `/` is not allowed.

### Reacting to events: `event.on(pattern, handler)`

Calls `handler` after hubsome recorded an event that matches `pattern`. The pattern uses the same keys as the
outgoing webhooks:

- an event key, e.g. `"subscription.update"`
- a prefix with a wildcard, e.g. `"order.*"`
- `"*"`

The handler runs in the background and is not retried.

### Member access

What members may do with the items of a resource, through the member API and on the pages. The whole logic is in
[member-access.md](member-access.md).

- **Rules:** written with `utility.memberAccess.builder`.
  - For a custom resource: `member_access_extension` in `resource/initialize`, and `on_delete` on its relation fields.
  - For a resource of hubsome: `utility.memberAccess.native(resource, rule)`, only those that allow it.
- **Validators:** `utility.memberAccess.validator(resource, { description, create?, update?, delete? })` refuse or
  complete a write of a member.
- **Enforce:** with `"member_access": { "enforce": true }` in the `config.json` of the extension, its listeners write
  and read as the member. `{ as: "system" }` or `utility.memberAccess.asSystem` passes the rules.

### Apps and the status of the instance

- **`api.client({ id, name, redirect_uri, grant })`:** registers an app that members sign in to through
  `/signin/authorize` (`grant` `authorization_code`, the default) and/or with a code confirmed on `/device`
  (`device_code`, for a TV - `redirect_uri` may be empty then).
  See "Member tokens" in the README of hubsome.
- **`api.info(callback)`:** adds the part of the extension to the public `GET /api/status/instance`, e.g. its version
  and which features are on. Nothing secret belongs in it.

### Other exports

Any other named export can be called from templates with `{{#extension "<code>" "<export>"}}`.

### Data an extension brings

| What | How |
|---|---|
| Custom resources and their fields | `resource/initialize`, `field/create` for fields of resources of hubsome |
| Pages with their content from files | `page/initialize` (see [Page content from files](#page-content-from-files)) |
| Email templates | `template/initialize` (kind `email`), rendered with `utility.email.render` |
| Translations | `locale/initialize` |
| Globals | `global/create`, `global/update`. Encrypted values (`encrypt: true`) stay on the server |
| Views and layouts per tag | `setting/theme/update-view-mapping` (replaces every mapping) |

## Cards of the editor

The content of pages, posts and templates, the descriptions and the fields of type `editor` are lists of cards
(`[{ type, data }]`). Each card makes html, styles or scripts of its data when the content is compiled.

| Card | Data | Output |
|---|---|---|
| `markdown-wysiwyg`, `markdown`, `html` | Text | html |
| `json`, `mermaid` | Text, shown as code or drawn as a diagram | html |
| `separator` | None | html |
| `image` | `{ src, alt, caption, size, link }` - `src` an image of the media (`/media/…`) or a url | html |
| `callout` | `{ variant, title, body }` - `body` cards of text | html |
| `faq` | `{ item: [{ question, answer }], structured_data }` - `answer` cards of text, with schema.org `FAQPage` json-ld unless `structured_data` is `false` | html |
| `button` | `{ label, url, variant, new_tab }` | html |
| `section` | `{ content, background, width, spacing }` - `content` cards | html |
| `columns` | `{ column: [{ content }], layout, align }` - up to four columns of cards, stacked on small screens | html |
| `tabs` | `{ item: [{ title, content }] }` - cards on tabs, each panel with its title while the script has not run | html |
| `css`, `js` | Code | code |
| `embed` | `{ resource, uuid }` - a page, post, article or promotion | template |
| `list` | `{ resource, tag, sort, limit, layout }` - the latest items, optionally of a tag (its slug) | template |

- **Output:** `html` cards may be used everywhere, also in descriptions. `template` and `code` cards only in the content
  of pages, posts and templates, and only an administrator writes them - a member or an api key without admin rights
  is refused.
- **The values of a card are never a template:** text of a card with fields is escaped, a `{{` in it is shown as it is.
  The same holds for the html and markdown cards of a member or an api key without admin rights - their `{{` is
  escaped when the content is saved, so only an administrator writes handlebars into a page.
- **Cards within cards:** a field of type `editor` holds cards itself, stored as a list of blocks in the data of the
  card - the answer of a question and the text of a callout (text cards only), a section, a column, a tab (every card
  the content around it takes). The backend edits it as an editor within the card. They are cleaned, checked and
  translated like the content, and given to the card as their html. A text where such a field had markdown before
  becomes a text card.
- **Depth:** the settings of the theme limit how many levels may be nested ("Content of the editor",
  `setting.theme.editor.max_depth`, 3 by default: e.g. a section with columns with a faq). Content nested deeper is
  refused when it is saved, and still shown. The code allows up to 10 levels (`editorDepthLimit` in
  `app/src/scripts/editor/editor-card.ts`) - raise it there if that is not enough.
- **Images:** the image field of a card chooses an image of the media or uploads a new one. An upload is stored as a
  custom media of the item that is edited (png, jpg, webp, gif or avif), with its sizes for the `srcset`. The partial
  `input/editor` takes the item with `media_resource` and `media_uuid` - without them, the item of its context.
- **Markup:** the cards add classes with a prefix, `hs-` by default (`hs-image`, `hs-callout hs-callout-warning`,
  `hs-faq`, `hs-button hs-button-primary`, `hs-list hs-list-grid`, `hs-embed` …).
- **Basic styles:** one stylesheet makes every card readable without styles of the theme. It is linked in the head
  of every page of the website (`/@hubsome/editor-cards.css?v=<version>`, cached by the browser), so the cards of a
  description or a field of type `editor` are styled as well. Its rules are in `:where(…)` and have no specificity -
  any rule of the theme overrides them. Colors follow `--hs-color-primary`, `--hs-color-info`, `--hs-color-tip`,
  `--hs-color-success`, `--hs-color-warning`, `--hs-color-danger`, `--hs-button-text`, `--hs-section-light`,
  `--hs-section-dark` and `--hs-section-dark-text` where the theme sets them.
- **A theme that styles the cards itself** sets `"setting": { "editor": { "default_styles": false } }` in its
  `config.json` - the stylesheet is left out then. The settings of the theme decide in the end ("Content of the
  editor" → "Basic styles of the cards", `setting.theme.editor.default_styles`): `theme` as the theme says (the
  default), `on` always (e.g. for a card the theme does not know yet), `off` never.
- **Prefix:** the settings of the theme set it under "Content of the editor" (`setting.theme.editor.class_prefix`:
  lowercase letters, digits, `-` and `_`, empty for none). It names the classes and the custom properties alike - with
  `my-`, `my-callout` and `--my-color-info`. Once it changes, the content of all pages and posts is compiled again. A
  theme that styles the cards uses the same prefix.
- **Embedded items and lists:** an item is rendered with the partial `editor-embed-<resource>` (an embedded item) or
  `editor-list-<resource>` (an item of a list) of the theme, with the item as its context. Without one, its cover, its
  name and a link.
- **Translation:** the texts of a card are translated with the content - the text cards as a whole, the fields marked
  `translate` of a card with fields (e.g. the alternative text and the caption of an image).

### Cards of an extension: `editor.card(definition)`

An extension adds cards in `init`. A card of an extension is edited as a form of its fields in the backend, so it
needs no code there. Its data is stored as the json of their values.

```js
utility.editor.card({
    type: "rating",                 // stored as "<extension code>/rating"
    kind: "element",                // the group in the selection: text, layout, element, data, visual, code
    title: "Rating",                // terms of the backend, translated with its dictionary
    subtitle: "Stars and a short verdict",
    // a google material icon of the backend for the selection of cards (app/src/static/assets/icons)
    icon: "star",
    output: "html",                 // html: everywhere | template: handlebars, pages and posts only | code
    field: [
        { code: "stars", label: "Stars", type: "number", default: 5 },
        { code: "verdict", label: "Verdict", type: "text", translate: true },
        { code: "source", label: "Source", type: "url" }
    ],
    render: (data, context) => {
        const stars = Math.min(Math.max(Number(data.stars) || 0, 0), 5);
        const source = context.url(data.source);
        return `<p class="${context.className("rating")}">${"★".repeat(stars)} ${context.escape(data.verdict)}${source ? ` <a href="${context.escape(source)}">↗</a>` : ""}</p>`;
    },
    // in the stylesheet of the cards - delivered and cached as the basic styles of hubsome are
    style: ({ className }) => `:where(.${className("rating")}) { color: gold; }`
});
```

- **Field types:** `text`, `textarea`, `markdown` (edited with the markdown wysiwyg editor), `url`, `number`,
  `boolean`, `select` (`option: [{ value, label }]`), `media` (an image of the media, chosen or uploaded), `resource`
  (an item of `resource`: `page`, `post`, `article`, `promotion`, or `"$<code>"` for the value of another field) and
  `list` (repeated groups of `field`, not nested) and `editor` (cards within the card - `accept: ["markdown-wysiwyg", …]`
  limits them to these types, without it the field takes every card the content around it takes. `render` gets its
  cards as their html, already cleaned - output it as it is).
- **`render(data, context)`** returns html, or `{ html, css, js }`, or nothing to leave out the card. It escapes every
  value with `context.escape`, checks urls with `context.url` (http(s), mailto, tel, paths), makes markdown html with
  `context.markdown`, names classes with `context.className("rating")` (the prefix of the settings and the name -
  `context.prefix` alone) and adds scripts (or styles that depend on the data) once per content with `context.once(key)`.
- **`style`** is css, or a function of `{ prefix, className }` that gives it: the basic styles of the card, in the
  stylesheet of the cards. Written in `:where(…)`, they leave the last word to the theme. What it throws
  leaves out the card, not the page.
- **An example:** [docs/examples/editor-card-extension/testimonial](examples/editor-card-extension/testimonial/index.js)
  - a testimonial with markdown, a picture, a rating, a link and a layout.
- **Who may write it:** a card with the output `html` is written by everyone who writes the content, unless it is
  `trusted: true`. A card with the output `template` or `code` only by an administrator.
- **When the extension is gone:** its cards stay in the content, are left out when it is rendered and are kept as they
  are in the backend.
- **Registered on every boot:** content compiled before the extensions were initialized is compiled again once they
  registered cards.

## Custom resources and addresses

- **Templates:**
  - `template: "shared"` makes a free content type. Each field is a column, and field codes are snake_case.
  - `template: "member"` makes a resource whose items can sign in to the website, e.g. subscribers of a newsletter.
- **Field types:**
  - text and numbers: `text`, `html`, `variable`, `integer`, `decimal`, `boolean`, `date`, `color`
  - `editor`: blocks of the editor that make html (see [Cards of the editor](#cards-of-the-editor)). The item carries the blocks as
    `<code>` and their html as `<code>_html` - `{{{<code>_html}}}` shows them, and with `localize` the html is
    translated. Written as a list of blocks or as html, which becomes one html block.
  - `json`: any json value, edited with the json card in the backend and written as json or as its text. Not translated.
  - choices: `select` (a link to `source_resource`, resolved to the item), `select_custom` (one of `source_option`),
    `multi_select` (a list of linked items)
  - files: `media` (one image), `multi_media` (many images), `file`
- **Flags:** `localize`, `unique`, `required`, `api_exclude`.
- **Order:** `position` (a whole number) puts a field first in the backend, the lowest on top - fields without one
  follow in the order they were created. An extension sets it when it creates the field - after that, it is the
  admin's to change in the backend.
- **Changing the type** of a field keeps its column, so `editor` and `json` can not become a type stored otherwise, or
  the other way round - a new field takes their place.
- **Own address:** an item with a `slug` and a `page_uuid` gets its own address.
  - The page `page_uuid` renders it, with the item in `connection.request.resource_alias` and `@context`.
  - The address is `<language prefix><collections of that page>/<slug of the item>`, and the item carries it as `url`.
  - With `param_allow` on the page, the segments after the slug arrive in `connection.request.param`, e.g.
    `/<slug>/edit`.
- **Slugs** are unique across pages, posts and all items with an address. They must not contain whitespace, `,`, `_`,
  `/`, `.` or umlauts.
  - **Reserved:** `download`, `passkey`, `password-reset`, `signin`, `signout`, `signup`, `share`, `index`, `assets`,
    `media`, `api`, `mcp`, `@hubsome` and the namespace of the backend.
- **Collections** form directories in addresses (`/<collection>/<slug>`). Hubsome redirects an address that lacks its
  collection.
- **Tags** select views and layouts through the view mapping. Internal tags (`internal: true`) are invisible to
  editors.

## Language

- **Settings:** `setting.core.language` has two fields.
  - **`available`:** the enabled languages. The first one is the default.
  - **`method`:**
    - `parameter`: every address starts with the language, e.g. `/de/page`. Addresses without it are redirected.
    - `session`: addresses carry no language. It comes from the visitor and can be switched with `?locale=<code>`.
- **Which language a visitor gets:** the cookie `locale`, then the session, then the browser, then the default.
- **Never build addresses by hand.** Use the `url` of a resource, the data of the context, or `client.redirect`. Then
  both methods work.
- **A language switch** is a listener that calls `utility.session.setLocale(code)` and then navigates to the current
  address in that language.
- **Texts in templates:** write them in the default language with the other languages inline, e.g.
  `{{localize "Rezepte" locale-en="Recipes"}}`.

## Client side

The runtime sets up `window.socket` and `window.hubsome`.

- **`window.hubsome.on("refresh" | "render-async" | "render" | "connection", cb)`** returns a function that
  unsubscribes. **Initialize page scripts again on `refresh` and `render-async`**, because both replace parts of the
  DOM.
- **`window.hubsome.fetchApi(route, method, options)`** calls `/api/<route>`, trusted for `internal` endpoints. It is
  for reading; writes belong in listeners.
- **Functions that listeners call through `client.execute`** (loading overlays, toasts, navigation) belong to the
  theme. Define them on `window` in a module script the layout loads. On the website, hubsome does not provide them.
- **Files:**
  - **Upload:** either `<input type="file" {{on "input" type="transfer" alias="upload"}}>`, or
    `window.socket.transfer(route, buffer, options)` from a script.
  - **Receive:** the server receives them in a listener bound with `{{on "init" …}}`, through
    `utility.client.socket.receive(route, cb)`.
  - **One callback per route:** hubsome keeps only the first callback per route and client, so send the context
    (e.g. the uuid of the item) with each transfer.

## Events and webhooks

- **Recording:** writes through hooks record events (`create`, `update`, `delete`, `media/create`, `share/create`, …)
  with who did it.
- **Webhooks** receive them as `<resource>.<event>`, e.g. `event_location.update`. An extension reacts to them with
  `utility.event.on`.
- **Own events:** an extension records them with
  `utility.hook["event/create"]({ resource, resource_uuid, event, source: "<extension>", data })`. The parts of
  `event` are split by `/` (e.g. `lock/release`, sent as `<resource>.lock.release`), a `.` is refused.
- **Under enforce:** in a listener under `member_access.enforce`, a `shared/*` hook called with `{ as: "system" }`
  records `data.as: "system"`.

## Building a theme in TypeScript

Hubsome imports `helpers/index.js`, `listeners/index.js` and `extensions/index.js` as plain ES modules. A theme written
in TypeScript is built first, and the output is the theme. Open Cuisine (`../open-cuisine-theme`) works like this:

- **Sources and output:** the sources live in `src/`, and `npm run build` writes `dist/`, which hubsome loads as the
  theme.
- **Types:** they come from hubsome (`@hubsome/types` → `app/src/types/index.ts`, or the built `.d.ts`). After a
  change to the types of hubsome, build it (`npx tsc -b`) before checking the theme.
- **Scripts for the browser** (`pages/*/index.ts`, shared scripts) get a build of their own as ES modules.
- **Edit the sources**, never the copy deployed to `content/themes`.

## Pitfalls

- **Listener errors are reported nowhere.** Catch them and show a message.
- **Templates do not throw on missing data.** If something renders empty, check:
  - the key in the context: `param`, not `params`
  - the name of the listener in `{{on}}`
  - whether member access lets the resource into the context at all
- **A refresh does not run scripts.** Markup with a `<script>` (e.g. an editor) loses it on a refresh. Load the page
  anew (`client.reload()`) or initialize the script again on `refresh`.
- **`client.redirect` knows page slugs only.** Items with their own address need navigation in the browser.
- **Keep `init` idempotent.** It runs on every boot.
- **Partials indent their output.** Inside `<textarea>` or `<pre>`, render values unindented, e.g. with a small helper
  or inline.
- **`shared/update` clears what it is not given.** Use `shared/patch` for a partial change.
