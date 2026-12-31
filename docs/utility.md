# Utility

<!-- generated from the code of hubsome by docs/utility.mjs - change utility.json next to it or the code, not this file -->

Every member of the utility that listeners and extensions are handed, with its signature, what it does and where it is available. A listener gets it as its fourth argument, `init` of an extension as its only one, an endpoint or an export of an extension as its third (`context`). The guides show how they work together: [themes.md](themes.md#the-utility-of-a-listener) for listeners, [extensions.md](extensions.md) for extensions.

This document is generated from the code of hubsome with every release, so the signatures always match the version it ships with. The types in them are those of the package `@hubsome/types` (see [types.md](types.md)); the hooks of `utility.hook` have a reference of their own, [hooks.md](hooks.md).

- **Types:** a listener gets `Context` (`ContextShared` and `ContextListener` together), `init` gets `ContextShared` without `session`, an endpoint or an export `ContextExtension` together with `ContextShared`.
- **Errors:** a member that refuses throws a text, e.g. `can not find session issuer` - except where it says otherwise. Catch it: hubsome swallows what a listener throws and logs nothing.
- **Async:** a member that returns a promise is awaited, otherwise a following refresh may render the state before it.

## Contents

1. [Where the utility is available](#where-the-utility-is-available)
2. [The client](#the-client)
3. [Values of a listener](#values-of-a-listener)
4. [The session](#the-session)
5. [Language](#language)
6. [Hooks and the API](#hooks-and-the-api)
7. [Validation and slugs](#validation-and-slugs)
8. [What an extension registers](#what-an-extension-registers)
9. [Member access](#member-access)
10. [Mail and rendering](#mail-and-rendering)
11. [The instance and the extensions](#the-instance-and-the-extensions)
12. [The extension context](#the-extension-context)

## Where the utility is available

| Where | What it is handed |
|---|---|
| init | `init(utility)` of an extension, on every boot: the shared utility without a session (`ContextShared` without `session`). Only here may an extension register endpoints, routes, event handlers, cards, apps and member access rules - they need to know the extension |
| listeners | `(target, options, context, utility)` of a theme or an extension, for an event of the page: the shared utility with the session of the visitor, and the client, the values and the modules of the extensions (`Context`) |
| endpoints and exports | `(options, session, context)` of an endpoint of `api.register` and of an export called by the `extension` helper: the shared utility - with the session where the caller has one - and the record, the socket and the store of the extension (`ContextExtension`) |

## The client

What a listener makes the browser of the visitor do: render a part of the page again, open another page, change an element, call a function of the theme. Each call is sent over the socket of the client the event came from; the page itself is not loaded again. How the client side works is in [themes.md](themes.md#client-side).

[`utility.client.refresh`](#client-refresh) · [`utility.client.reload`](#client-reload) · [`utility.client.redirect`](#client-redirect) · [`utility.client.download`](#client-download) · [`utility.client.execute`](#client-execute) · [`utility.client.setFocus`](#client-set-focus) · [`utility.client.setValue`](#client-set-value) · [`utility.client.addClass`](#client-add-class) · [`utility.client.removeClass`](#client-remove-class) · [`utility.client.addDataAttribute`](#client-add-data-attribute) · [`utility.client.setParam`](#client-set-param) · [`utility.client.deleteParam`](#client-delete-param) · [`utility.client.clearParams`](#client-clear-params) · [`utility.client.session_id`](#client-session-id) · [`utility.client.socket`](#client-socket)

<a id="client-refresh"></a>

**`utility.client.refresh`** - listeners

```ts
utility.client.refresh(
    querySelector?: string | null,
    options?: { view_transition?: boolean }
): Promise<void>
```

Renders the page of the visitor again on the server, with the session context as it is now - the temp values included - and replaces the elements `querySelector` matches with their new html. The listeners of the new html are bound, the async blocks in it registered again. Refresh only the part that changed: the rest of the page, the focus and the scroll position stay.

| Parameter | What it is |
|---|---|
| `querySelector` | The elements to replace, several separated by `, `. Without it, `setting.client.root_query_selector` of the `config.json` of the theme, else `body` |
| `options.view_transition` | `true` wraps the change in a view transition, so the theme can animate it with `::view-transition-*` rules |

- **Returns:** A promise, resolved once the html was rendered and sent - await it before anything that depends on it.
- **Note:** On the website, an address that no longer renders (e.g. the page was unpublished meanwhile) sends the html of the page `status` instead.
- **Note:** A refresh does not run the `<script>` tags it brings. A script of the theme that sets up elements listens to the event `render` of `window.hubsome`, see [themes.md](themes.md#events).

Example:

```ts
// only the list and the counter of the cart - focus and scroll stay, the view transition animates the change
utility.setTempValue("cart_open", true);
await utility.client.refresh("#cart-list, #cart-count", { view_transition: true });
```

<a id="client-reload"></a>

**`utility.client.reload`** - listeners

```ts
utility.client.reload(): void
```

Loads the page of the visitor anew in the browser, as a click on reload would. The temp values are gone afterwards - they last until the next page load.

- **Note:** For a change of a part of the page, `client.refresh` is quicker and keeps the focus and the scroll position.

<a id="client-redirect"></a>

**`utility.client.redirect`** - listeners

```ts
utility.client.redirect(slug: Slug, param?: string[] | null, query?: Record<string,string>): void
```

Opens the page with the slug `slug` in the browser of the visitor, in the language of the session: the address is the `url` of the page in that language, so both methods of the languages work (a prefix or the session).

| Parameter | What it is |
|---|---|
| `slug` | The slug of a page. Only pages: for a post, an item with an address or another website, use `client.execute` with a navigation function of the theme |
| `param` | Segments of the path after the address of the page, e.g. `["2024", "summer"]` for `/events/2024/summer` |
| `query` | Values merged into the query of the current address and sent along |

- **Types:** [Slug](types.md#slug)
- **Throws:** when no page has the slug

<a id="client-download"></a>

**`utility.client.download`** - listeners

```ts
utility.client.download(buffer: Buffer, fileName: string): void
```

Sends a file to the browser of the visitor, which saves it as a download - e.g. a PDF of `engine.renderToFile` or an export of `file/table/create`.

| Parameter | What it is |
|---|---|
| `buffer` | The content of the file |
| `fileName` | The name the browser saves it under, with its extension |

- **Note:** The file goes over the socket in one piece; for very large files, link to a file of the file browser instead.

<a id="client-execute"></a>

**`utility.client.execute`** - listeners

```ts
utility.client.execute(method: string, ...parameters: any[]): void
```

Calls a function of the theme in the browser of the visitor: `execute("toast.show", "Saved")` calls `window.toast.show("Saved")`. Use it for what the server can not render - loading overlays, toasts, a navigation to an address that is not a page.

| Parameter | What it is |
|---|---|
| `method` | The path of the function in `window`, nested ones separated by dots |
| `parameters` | Its arguments - values that survive JSON, as they go over the socket |

- **Note:** hubsome brings no such functions on the website. The theme defines them in a module script its layout loads, see [themes.md](themes.md#functions-a-listener-calls).

<a id="client-set-focus"></a>

**`utility.client.setFocus`** - listeners

```ts
utility.client.setFocus(querySelector: string, focusState: boolean): void
```

Moves the focus to the first element `querySelector` matches - e.g. to the first field of a form that did not validate - or takes it away.

| Parameter | What it is |
|---|---|
| `querySelector` | The element to focus |
| `focusState` | `true` focuses, `false` blurs the element |

<a id="client-set-value"></a>

**`utility.client.setValue`** - listeners

```ts
utility.client.setValue(querySelector: string, value: string | number | boolean | null): void
```

Sets the value of an input, a textarea or a select in the browser of the visitor, without a refresh - e.g. to empty a field after it was sent. A boolean checks or unchecks a checkbox or a radio button.

| Parameter | What it is |
|---|---|
| `querySelector` | The element whose value is set |
| `value` | The new value - numbers arrive as text, `null` empties the element, a boolean checks a checkbox or a radio button |

<a id="client-add-class"></a>

**`utility.client.addClass`** - listeners

```ts
utility.client.addClass(querySelector: string, className: string): void
```

Adds a css class to the elements `querySelector` matches, without a refresh - e.g. to open a menu or mark a row.

| Parameter | What it is |
|---|---|
| `querySelector` | The elements to change |
| `className` | One class, without a dot |

- **Note:** The class is gone when a refresh replaces the element. For a state that has to survive a refresh, keep it in a temp value and render the class in the template.

<a id="client-remove-class"></a>

**`utility.client.removeClass`** - listeners

```ts
utility.client.removeClass(querySelector: string, className: string): void
```

Removes a css class from the elements `querySelector` matches, without a refresh.

| Parameter | What it is |
|---|---|
| `querySelector` | The elements to change |
| `className` | One class, without a dot |

<a id="client-add-data-attribute"></a>

**`utility.client.addDataAttribute`** - listeners

```ts
utility.client.addDataAttribute(
    querySelector: string,
    attributeName: string,
    attributeValue: string | number | boolean | null
): void
```

Sets a data attribute on the elements `querySelector` matches, without a refresh - for a state the css or a script of the theme reads.

| Parameter | What it is |
|---|---|
| `querySelector` | The elements to change |
| `attributeName` | The name after `data-`: `state` sets `data-state` |
| `attributeValue` | Its value |

<a id="client-set-param"></a>

**`utility.client.setParam`** - listeners

```ts
utility.client.setParam(key: string, value: string | number | boolean | null): void
```

Sets a value of the query of the address in the browser, without loading the page, and in the session as well: the next refresh renders with it in `connection.request.query`. For filters and tabs that a link to the page should keep.

| Parameter | What it is |
|---|---|
| `key` | The name of the parameter |
| `value` | Its value |

<a id="client-delete-param"></a>

**`utility.client.deleteParam`** - listeners

```ts
utility.client.deleteParam(key: string): void
```

Takes one value out of the query of the address in the browser and in the session, without loading the page.

| Parameter | What it is |
|---|---|
| `key` | The name of the parameter |

<a id="client-clear-params"></a>

**`utility.client.clearParams`** - listeners

```ts
utility.client.clearParams(): void
```

Empties the query of the address in the browser and in the session, without loading the page.

<a id="client-session-id"></a>

**`utility.client.session_id`** - listeners

```ts
utility.client.session_id: SessionId
```

The id of the session the event came from - the same as `utility.session.id`.

- **Types:** [SessionId](types.md#sessionid)

<a id="client-socket"></a>

**`utility.client.socket`** - listeners

```ts
utility.client.socket: SocketClient | null
```

The socket of the client the event came from: `receive(route, callback, { output })` takes the files a file input with `type="transfer"` streams, `emit(route, data, callback?)` sends a message the page receives with `window.socket.on(route, callback)`, `on(route, callback)` and `off(route)` listen to messages of the page. `null` when the client has no socket.

- **Note:** `receive` keeps the first callback of a route per client and ignores the next ones with the same route - send the context (e.g. the uuid of the item) with every transfer instead of closing over it. `output` is `"buffer"` (the whole file once it is complete) or `"stream"` (the chunks as they arrive).
- **See:** [Files](themes.md#files) in themes.md

## Values of a listener

The values a listener reads from the elements of its event, and the ones it keeps for the next render - the temp values reach the template context of the next refresh under their key.

[`utility.getValueFromTarget`](#get-value-from-target) · [`utility.setTempValue`](#set-temp-value) · [`utility.getTempValue`](#get-temp-value) · [`utility.clearTempValue`](#clear-temp-value) · [`utility.getValue`](#get-value) · [`utility.setValue`](#set-value)

<a id="get-value-from-target"></a>

**`utility.getValueFromTarget`** - listeners

```ts
utility.getValueFromTarget<T extends ListenerTarget["value"]>(
    name: string,
    target: ListenerTarget | ListenerTarget[],
    type?: "string" | "number" | "boolean"
): T
utility.getValueFromTarget<T extends string>(
    name: string,
    target: ListenerTarget | ListenerTarget[],
    type?: "string"
): T
utility.getValueFromTarget<T extends number>(
    name: string,
    target: ListenerTarget | ListenerTarget[],
    type?: "number"
): T | number
utility.getValueFromTarget<T extends boolean>(
    name: string,
    target: ListenerTarget | ListenerTarget[],
    type?: "boolean"
): T | boolean
```

The value of the element of the event whose `name` attribute is `name` - an input, a textarea, a select, a checkbox. The elements are those `target` of `{{on}}` named, or the bound element itself.

| Parameter | What it is |
|---|---|
| `name` | The `name` attribute of the element |
| `target` | The first argument of the listener |
| `type` | `string`, `number` or `boolean`: a check, not a conversion - a value that is not `null` and of another type throws |

- **Returns:** The value as the browser sent it: text, a number of a number input, a boolean of a checkbox, `{ buffer, name, size, type }` of a file input, or `null`.
- **Throws:** when no element has the name - also for an element without a `name` attribute
- **Throws:** when `type` is given and the value is of another type

Example:

```ts
// <form {{on "submit" "contact/send" target="[name]"}}> with an input `email` and a checkbox `newsletter`
const email = utility.getValueFromTarget<string>("email", target, "string");
const newsletter = utility.getValueFromTarget<boolean>("newsletter", target, "boolean");
// → "ada@example.com", true
```

<a id="set-temp-value"></a>

**`utility.setTempValue`** - listeners

```ts
utility.setTempValue(namespace: string, value: any | null): void
```

Keeps a value for the next renders of the page: it reaches the template context of every refresh under its key, until the next page load. The way a listener tells the template what happened - a message, an error, the state of a form.

| Parameter | What it is |
|---|---|
| `namespace` | The key in the template context - pick names of your own, e.g. `contact_state`, as hubsome uses some (`signin_*`, `cart_error`) |
| `value` | Any value; `null` keeps the key with nothing in it |

- **Note:** It renders nothing by itself: call `client.refresh` after it.

Example:

```ts
// the template renders {{#if contact_state.sent}} … {{/if}} - until the next page load
try {
    // … send the message …
    utility.setTempValue("contact_state", { sent: true, error: null });
} catch {
    utility.setTempValue("contact_state", { sent: false, error: utility.locale.translate("Could not send the message.") });
}
await utility.client.refresh("#contact");
```

<a id="get-temp-value"></a>

**`utility.getTempValue`** - listeners

```ts
utility.getTempValue(namespace: string): any
```

A temp value set before, by this listener or an earlier one of the same page load.

| Parameter | What it is |
|---|---|
| `namespace` | The key it was set with |

- **Returns:** The value, or `undefined` when there is none - `null` when no temp value was set at all.

<a id="clear-temp-value"></a>

**`utility.clearTempValue`** - listeners

```ts
utility.clearTempValue(namespace: string): void
```

Takes a temp value away, so the next refresh renders without it - e.g. an error once the input was corrected.

| Parameter | What it is |
|---|---|
| `namespace` | The key it was set with |

<a id="get-value"></a>

**`utility.getValue`** - listeners

```ts
utility.getValue(namespace: string): any
```

A key of the session cache - the data the template context is built of, e.g. `connection` (the request: its address, query, language) or `session` (the member, the guest, the signin).

| Parameter | What it is |
|---|---|
| `namespace` | The key at the root of the session cache |

- **Returns:** What the cache holds under the key - the object itself, not a copy.

<a id="set-value"></a>

**`utility.setValue`** - listeners

```ts
utility.setValue(namespace: string, value: any): void
```

Overwrites a key of the session cache, which the next refresh renders with.

| Parameter | What it is |
|---|---|
| `namespace` | The key at the root of the session cache |
| `value` | The new value |

- **Note:** It writes the cache in memory only: it lasts until the cache of the session is built again, e.g. after `session.setValue`, `session.setLocale` or a signin. For a value of the session that stays, use `session.setValue`; for one per visitor, `session.setIssuerConfig`; for one until the next page load, `setTempValue`.
- **Note:** Overwriting `connection` or `session` changes what hubsome itself reads - prefer keys of your own.

## The session

The session of the visitor - or, in the backend, of the user: who it is, the data kept per visitor, its language. Listeners always have a session; endpoints and exports where the caller brought one, `init` never.

[`utility.session.id`](#session-id) · [`utility.session.getIssuer`](#session-get-issuer) · [`utility.session.getIssuerConfig`](#session-get-issuer-config) · [`utility.session.setIssuerConfig`](#session-set-issuer-config) · [`utility.session.resetIssuerConfig`](#session-reset-issuer-config) · [`utility.session.setLocale`](#session-set-locale) · [`utility.session.setValue`](#session-set-value)

<a id="session-id"></a>

**`utility.session.id`** - listeners, endpoints and exports

```ts
utility.session.id: SessionId
```

The id of the session.

- **Types:** [SessionId](types.md#sessionid)

<a id="session-get-issuer"></a>

**`utility.session.getIssuer`** - listeners, endpoints and exports

```ts
utility.session.getIssuer(): { resource: ResourceIdentifier, uuid: ResourceUUID }
```

Who acts in the session: on the website the signed-in member (or the item of a custom resource on the member template), else the guest; in the backend the user.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** `{ resource, uuid }` - e.g. `{ resource: "member", uuid: "…" }` or `{ resource: "guest", uuid: "…" }`.
- **Throws:** when the session has no issuer

<a id="session-get-issuer-config"></a>

**`utility.session.getIssuerConfig`** - listeners, endpoints and exports

```ts
utility.session.getIssuerConfig(): Promise<Record<string, any> | null>
```

The data kept per visitor: on the website the `data` of the member or the guest, in the backend the config of the user. For preferences, a last choice, a state that outlasts the session of a member.

- **Returns:** The stored object, or `null` while nothing was stored.
- **Throws:** when the session has no issuer, or the issuer can not be found
- **Note:** The data of a guest is lost with the guest. Of a member it stays, but the member API never reads it - so it is no place for what a member should see.

Example:

```ts
// the last view a visitor chose, kept with the member - or the guest - across sessions
const config = (await utility.session.getIssuerConfig()) ?? {};
await utility.session.setIssuerConfig({ ...config, project_view: "grid" });
// → the next getIssuerConfig() returns { …, project_view: "grid" }
```

<a id="session-set-issuer-config"></a>

**`utility.session.setIssuerConfig`** - listeners, endpoints and exports

```ts
utility.session.setIssuerConfig(config: Record<string, any>): Promise<void>
```

Stores the data kept per visitor, replacing what was there - read it with `getIssuerConfig`, change it, write it back.

| Parameter | What it is |
|---|---|
| `config` | The whole object to store |

- **Throws:** when the session has no issuer

<a id="session-reset-issuer-config"></a>

**`utility.session.resetIssuerConfig`** - listeners, endpoints and exports

```ts
utility.session.resetIssuerConfig(): Promise<void>
```

Deletes the data kept per visitor: on the website the `data` of the member or the guest becomes `null`, in the backend the config of the user is set back to its default.

- **Throws:** when the session has no issuer, or its cache can not be found

<a id="session-set-locale"></a>

**`utility.session.setLocale`** - listeners, endpoints and exports

```ts
utility.session.setLocale(locale: string): Promise<void>
```

Switches the language of the session, stores it and builds the cache of the session again - the next render is in that language. A language switch calls it, then opens the current address in the new language (`client.redirect`, or `client.execute` with the address).

| Parameter | What it is |
|---|---|
| `locale` | The code of an enabled language, e.g. `de` |

- **Returns:** A promise, resolved once the language is stored and the cache built again - await it before the refresh or the redirect.
- **Throws:** `locale <code> is not supported` when the language is not enabled

Example:

```ts
// a language switch: <button {{on "click" "language/switch" option-locale="de"}}>
const locale = "de";
if (utility.locale.isSupported(locale)) {
    await utility.session.setLocale(locale);
    // the current page again, now in German
    utility.client.redirect(utility.getValue("connection").request.resource_slug);
}
```

<a id="session-set-value"></a>

**`utility.session.setValue`** - listeners, endpoints and exports

```ts
utility.session.setValue(key: keyof SessionDataRaw, value: any | null): Promise<void>
```

Stores a value in the data of the session in the database and builds the cache of the session again, so it outlasts a page load and a restart - as long as the session lasts.

| Parameter | What it is |
|---|---|
| `key` | A key of the data of the session (type `SessionDataRaw`) |
| `value` | The new value |

- **Returns:** A promise, resolved once the value is stored and the cache built again - await it before the refresh.
- **Note:** The keys of hubsome (`signin`, `cookie_consent`, `locale` …) steer the session - change them with the hooks made for them, e.g. `cookie/consent`.

## Language

The language of the session and the texts a listener or an extension sends to people. How the languages of a website work is in [themes.md](themes.md#language).

[`utility.locale.getCurrent`](#locale-get-current) · [`utility.locale.translate`](#locale-translate) · [`utility.locale.isSupported`](#locale-is-supported) · [`utility.locale.localize`](#locale-localize)

<a id="locale-get-current"></a>

**`utility.locale.getCurrent`** - init, listeners, endpoints and exports

```ts
utility.locale.getCurrent(): string
```

The language of the session in its target: on the website the one the visitor reads, in the backend the one of the interface of the user. Read at every call, so it follows a switch. Without a session, the default language of the website.

- **Returns:** The code of the language, e.g. `en`.

<a id="locale-translate"></a>

**`utility.locale.translate`** - init, listeners, endpoints and exports

```ts
utility.locale.translate(
    term: string,
    value?: Record<string, unknown> | null,
    translation?: Record<string, string> | null
): string
```

A term in the language of the session with its `{name}` placeholders filled in - like the `localize` helper renders it, for the texts a listener or an endpoint sends: messages, errors, mails. On the website it uses the dictionary of the website, in the backend the dictionary files of the backend (the term is English).

| Parameter | What it is |
|---|---|
| `term` | The text, written in the default language of the website - on the website it is kept in its dictionary, to be translated in the backend |
| `value` | The values of the placeholders, `{ count: 3 }` for `{count}` |
| `translation` | Translations by language, preferred over the dictionary - e.g. `{ en: "Projects" }` for the term `Projekte` |

- **Returns:** The translated text.

Example:

```ts
const count = 3;
const message = utility.locale.translate("{count} projects saved", { count }, { de: "{count} Projekte gespeichert" });
// → "3 Projekte gespeichert" for a visitor who reads German
```

<a id="locale-is-supported"></a>

**`utility.locale.isSupported`** - init, listeners, endpoints and exports

```ts
utility.locale.isSupported(locale: string | null | undefined): boolean
```

Whether a language is enabled on the website (`setting.core.language.available`).

| Parameter | What it is |
|---|---|
| `locale` | The code of the language |

- **Returns:** `true` or `false`.

<a id="locale-localize"></a>

**`utility.locale.localize`** - init, listeners, endpoints and exports

```ts
utility.locale.localize(resourceData: Record<string, any>, resource: ResourceIdentifier | ResourceTemplate, targetLocale: string): Record<string, any>
```

An item of a resource in a language: its translated fields replace the values of the default language, its linked items are localized along. The hooks `cache/get-resource` and the template context do this already - use it for an item read otherwise.

| Parameter | What it is |
|---|---|
| `resourceData` | The item |
| `resource` | The code of its resource, or its template |
| `targetLocale` | The code of the language |

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceTemplate](types.md#resourcetemplate)
- **Returns:** The item in that language.

## Hooks and the API

The functions of hubsome itself - the same ones the backend uses - and the endpoints of the API, called on the server.

[`utility.hook`](#hook) · [`utility.api.execute`](#api-execute) · [`utility.status`](#status)

<a id="hook"></a>

**`utility.hook`** - init, listeners, endpoints and exports

```ts
utility.hook: HookPublic
```

The public hooks of hubsome, `utility.hook["<area>/<action>"](…)`: the same functions the backend uses to read and write every resource - pages, articles, orders, members, the items of custom resources, AI. Every hook that writes records its event in the name of whoever triggered it.

- **Note:** In `init`, `resource/initialize` takes the member access rules of the extension along (`member_access_extension`), see [member-access.md](member-access.md).
- **Note:** In a listener of an extension with `"member_access": { "enforce": true }`, the hooks of resources read and write as the member of the session.
- **See:** [hooks.md](hooks.md) - every hook with its signature, what it returns and throws

<a id="api-execute"></a>

**`utility.api.execute`** - init, listeners, endpoints and exports

```ts
utility.api.execute(route: string, query?: Record<string, any> | null, method?: HTTPMethod): any
```

Calls an endpoint of the API on the server, in the name of the session, without a request: an endpoint an extension registered (`/projects/:uuid`), with `internal` ones included, or a route of hubsome by its name (`resource/list`, `resource/get`, `backup/list` …).

| Parameter | What it is |
|---|---|
| `route` | The path below `/api` of an endpoint of an extension, with or without its leading `/`, or the name of a route of hubsome |
| `query` | The query of a `get`, the body of the other methods - the `:param` segments of the path are merged in |
| `method` | The http method, `get` unless given |

- **Types:** [HTTPMethod](types.md#httpmethod)
- **Returns:** A promise of the data of the answer - `null` when no endpoint matches.

Example:

```ts
// an endpoint of an extension, internal ones included, in the name of the session
const project = await utility.api.execute("/projects/5c1f0d2e-8b7a-4c3d-9e6f-1a2b3c4d5e6f", null, "get");
// → what the callback of api.register returned, or null when no endpoint matches
```

<a id="status"></a>

**`utility.status`** - init, listeners, endpoints and exports

```ts
utility.status(code: number, reason: string, message: string, data?: unknown): StatusError
```

An error to throw that the API answers with its status code: `reason` becomes the stable `code` of the answer a client reacts to, `message` its text for people. In an endpoint of `api.register`, a validator of `memberAccess.validator` or a listener.

| Parameter | What it is |
|---|---|
| `code` | The http status, e.g. `422` or `409` |
| `reason` | A stable name in snake_case, e.g. `project_locked` |
| `message` | For people - translate it, e.g. with `locale.translate` |
| `data` | Anything a client needs to react, answered along as `data` |

- **Returns:** The error - `throw` it.
- **Note:** A text an endpoint throws is answered with 422, anything else with 500 and no details.

## Validation and slugs

The checks hubsome validates its own input with - so an extension takes the same uuids, email addresses and slugs as the core. They answer with a boolean and never throw; what to answer the caller is up to the extension, e.g. with `status`. `slugify` makes a slug of a text.

[`utility.validate.uuid`](#validate-uuid) · [`utility.validate.email`](#validate-email) · [`utility.validate.slug`](#validate-slug) · [`utility.slugify`](#slugify)

<a id="validate-uuid"></a>

**`utility.validate.uuid`** - init, listeners, endpoints and exports

```ts
utility.validate.uuid(value: unknown): value is string
```

Whether a value is a uuid, as hubsome checks the uuids of its items. A type guard: a value of a request (`unknown`) is a `string` afterwards.

| Parameter | What it is |
|---|---|
| `value` | Anything, e.g. a value of the options of an endpoint |

- **Returns:** `true` for a uuid (versions 0 to 5), else `false` - a value that is no text included.

<a id="validate-email"></a>

**`utility.validate.email`** - init, listeners, endpoints and exports

```ts
utility.validate.email(value: unknown): boolean
```

Whether a value has the shape of an email address: a name, `@` and a domain with a dot, without spaces. Whether the address exists is not checked.

| Parameter | What it is |
|---|---|
| `value` | Anything, e.g. a value of the options of an endpoint |

- **Returns:** `true` for the shape of an email address, else `false` - a value that is no text included.

Example:

```ts
// an endpoint of the extension: (options, session, context) - the address is checked as hubsome checks its own
const options: Record<string, unknown> = { email: "ada@example" };
if (!utility.validate.email(options.email)) {
    throw utility.status(422, "email_invalid", utility.locale.translate("Please enter a valid email address."));
}
// → throws: the domain has no dot
```

<a id="validate-slug"></a>

**`utility.validate.slug`** - init, listeners, endpoints and exports

```ts
utility.validate.slug(value: unknown, whitelist?: string[]): boolean
```

Whether a value is a slug a page or a post may take - the same check as when an item is saved in the backend: not empty, no spaces, `,`, `_`, `/`, `.` or umlauts, at most 50 characters, not reserved by hubsome (e.g. `api`, `assets`, `signin` or the namespace of the backend) and not taken by another item.

| Parameter | What it is |
|---|---|
| `value` | Anything, e.g. a value of the options of an endpoint |
| `whitelist` | Slugs that count as free although they are taken - e.g. the current slug of the item that is changed |

- **Returns:** `true` for a slug that is free to take, else `false` - a value that is no text included.
- **Note:** Whether a slug is taken is read from the routes of the site as they are built - in `init` they may not be built yet.

Example:

```ts
// the item keeps its own slug - it counts as free
const slugCurrent = "summer-festival";
const free = utility.validate.slug("summer-festival", [slugCurrent]);
const reserved = utility.validate.slug("api");
// → true, false
```

<a id="slugify"></a>

**`utility.slugify`** - init, listeners, endpoints and exports

```ts
utility.slugify(value: string, options?: { length_max?: number }): string
```

Makes a slug of a text - for the address of an item, an id, an anchor or the key of a filter: lower case letters, digits and single hyphens. Umlauts are spelled out (`ü` becomes `ue`), accents are dropped, everything else becomes a hyphen.

| Parameter | What it is |
|---|---|
| `value` | The text, e.g. the name of an item - a value that may be missing (e.g. of an empty input) needs a fallback, `name ?? ""` |
| `options.length_max` | Shortens the slug to this length, without a hyphen at its end - the slug of an item has at most 50 characters. Without it, the slug is as long as the text |

- **Returns:** The slug - an empty text when nothing is left (e.g. a text of emojis only or in a script without latin letters), so give a fallback: `utility.slugify(name) || "item"`.
- **Note:** Whether the slug is free is not checked - see `validate.slug`.
- **Note:** The browser gets it through a listener: on the `input` of the name, `client.setValue` writes the slug into its field.

Example:

```ts
// <input name="name" {{on "input" "event/slug" target="[name]" timeout=300}}> - the slug follows the name while it is typed
const name = utility.getValueFromTarget<string | null>("name", target, "string") ?? "";
await utility.client.setValue('[name="slug"]', utility.slugify(name, { length_max: 50 }) || "event");
// → "Prüfung B1" becomes "pruefung-b1"
```

## What an extension registers

What an extension adds to hubsome in its `init`: endpoints of the API, raw routes, handlers of events, cards of the editor, apps and its part of the status of the instance. All of it holds for this boot only - it is cleared on every boot before the extensions are initialized again, so an extension taken away takes it along. Outside of `init` these members throw, as they need to know the extension.

[`utility.api.register`](#api-register) · [`utility.http.register`](#http-register) · [`utility.event.on`](#event-on) · [`utility.editor.card`](#editor-card) · [`utility.editor.pattern`](#editor-pattern) · [`utility.editor.standalone`](#editor-standalone) · [`utility.api.client`](#api-client) · [`utility.api.info`](#api-info) · [`utility.scheduleJob.register`](#schedule-job-register) · [`utility.backgroundJob.register`](#background-job-register)

<a id="api-register"></a>

**`utility.api.register`** - init

```ts
utility.api.register(
    endpoint: string,
    action: HTTPMethod,
    callback: Function,
    options: { restricted: boolean; internal: boolean; session?: boolean }
): void
```

Adds the endpoint `/api<endpoint>` of the extension: a callback `(options, session, context)` that returns the data of the answer or throws. The path may have static and `:param` segments; its first segment must be free - not one hubsome answers itself (`health`, `status`, `media`, the code of a resource of hubsome, a version such as `v1` …).

| Parameter | What it is |
|---|---|
| `endpoint` | The path below `/api`, e.g. `/projects/:uuid` |
| `action` | The http method: `get`, `post`, `put`, `patch` or `delete` |
| `callback` | `(options, session, context)` - the `:param` segments merged with the query or the body, the session cache of the caller (`null` without a session) and the extension context |
| `options.internal` | `true`: reachable from the `api` helper and `window.hubsome.fetchApi` of the website only - other callers get 403, unless the endpoint is also `restricted` and they bring an API key |
| `options.restricted` | `true`: requires an API key with a permission on the first segment of the path - `get` reads, `post` creates, `put` and `patch` update, `delete` deletes |
| `options.session` | `false`: answers without a session - none is created or read, no cookie set. For endpoints other servers call regularly; only for public ones (neither `restricted` nor `internal`), and a member token is not taken there |

- **Types:** [HTTPMethod](types.md#httpmethod)
- **Throws:** outside of `init`, and when the path or its first segment is taken
- **Note:** A member token reaches an endpoint like a signed-in member: `session.issuer.frontend` and `session.member` are set.
- **Note:** Endpoints without code: `setting.core.api.register` in the `config.json` of the extension, with `callback` naming an export.
- **See:** [API endpoints](extensions.md#api-endpoints) in extensions.md

Example:

```ts
// in init: GET /api/projects/:uuid, for the api helper and window.hubsome.fetchApi of the website only
boot.api.register("/projects/:uuid", "get", async function (options: { uuid: string }, session: unknown, context: ContextExtension & ContextShared) {
    const project = context.hook["cache/get-resource"]<{ uuid: string; locked: boolean }>("project")?.find(item => item.uuid === options.uuid);
    if (!project) {
        throw context.status(404, "project_not_found", context.locale.translate("The project does not exist."));
    }
    if (project.locked) {
        throw context.status(409, "project_locked", context.locale.translate("The project is being edited."), { uuid: project.uuid });
    }
    return project;
}, { internal: true, restricted: false });
// → 409 { status: "error", error: "The project is being edited.", code: "project_locked", data: { uuid } }
```

<a id="http-register"></a>

**`utility.http.register`** - init

```ts
utility.http.register(prefix: string, callback: HttpRouteCallback): void
```

Answers every request below a path prefix with a callback of the extension, whatever its method - for CalDAV, incoming webhooks of other services, feeds. It runs ahead of the session and of every other route, so the request gets neither a session nor a cookie: the callback authenticates on its own, if at all.

| Parameter | What it is |
|---|---|
| `prefix` | The path the route answers below, e.g. `/caldav` - not `/`. The longest registered prefix wins |
| `callback` | Gets `{ method, path, path_full, query, headers, body, origin }` and returns `{ status, headers?, body? }` |

- **Throws:** outside of `init`
- **See:** [Raw HTTP routes](extensions.md#raw-http-routes) in extensions.md

Example:

```ts
// in init: every request below /feeds, whatever its method - without a session, so it checks a token itself
boot.http.register("/feeds", async function (request) {
    if (request.query.token !== "a-token-of-the-extension") {
        return { status: 401 };
    }
    const body = `<?xml version="1.0"?><rss version="2.0"><channel><link>${request.origin}</link></channel></rss>`;
    return { status: 200, headers: { "content-type": "application/rss+xml" }, body };
});
```

<a id="event-on"></a>

**`utility.event.on`** - init

```ts
utility.event.on(pattern: string, handler: EventHandler): void
```

Calls `handler` after hubsome recorded an event that matches `pattern` - the same events and patterns as the outgoing webhooks. The handler runs in the background: the hook that recorded the event does not wait for it and is never failed by it.

| Parameter | What it is |
|---|---|
| `pattern` | The key of an event (`subscription.update`), a prefix with a wildcard (`order.*`) or `*` |
| `handler` | Gets the event: `resource`, `resource_uuid`, `event`, `data` … |

- **Throws:** outside of `init`
- **Note:** It is not retried, and an error of a handler is logged and ends only that handler: what must not get lost belongs into hubsome.
- **Note:** Own events: `utility.hook["event/create"]({ resource, resource_uuid, event, source, data })`.
- **See:** [Events for extensions](extensions.md#events-for-extensions) in extensions.md, the catalogue in [integrations.md](integrations.md)

Example:

```ts
// in init: every change of an order, in the background - the hook that recorded it does not wait
boot.event.on("order.*", async function (event) {
    if (event.event === "order.cancel") {
        // … tell the warehouse …
    }
});
```

<a id="editor-card"></a>

**`utility.editor.card`** - init

```ts
utility.editor.card(definition: Omit<EditorCardDefinition, "extension">): void
```

Adds a card to the editor of the backend. Its type is stored with the code of the extension in front (`<code>/<type>`); a card with fields is edited as a form, its data stored as the json of their values, and `render(data, context)` makes its html.

| Parameter | What it is |
|---|---|
| `definition` | `type`, `kind`, `title`, `subtitle`, `icon`, `output` (`html`, `template` or `code`), `trusted`, `translate`, `field`, `render` and `style` - each explained in extensions.md |

- **Throws:** outside of `init`, and for a definition that is not valid - a kind or an output that does not exist, no title, no `render`, no fields
- **Note:** Registering a card makes hubsome compile the content of pages and posts again once, so it renders on the first boot after the extension was added. When the extension is gone, its cards stay in the content and are left out when it is rendered.
- **See:** [Cards of the editor](extensions.md#cards-of-the-editor) in extensions.md

<a id="editor-pattern"></a>

**`utility.editor.pattern`** - init

```ts
utility.editor.pattern(definition: EditorPatternDefinition): void
```

Adds a pattern to the editor of the backend: a ready-made group of cards an author puts in as a copy and changes.

| Parameter | What it is |
|---|---|
| `definition` | `code`, `title` and `subtitle` (a text, or one per language), `icon` and `content`, a list of `{ type, data }` |

- **Types:** [EditorPatternDefinition](types.md#editorpatterndefinition)
- **Throws:** outside of `init`, for a code that is not valid, and without a title or cards
- **Note:** Its content stays when the extension is gone, as long as its cards exist.
- **Note:** It is offered only where the editor takes every one of its cards.
- **See:** [Patterns](extensions.md#patterns-of-the-editor) in extensions.md

<a id="editor-standalone"></a>

**`utility.editor.standalone`** - init

```ts
utility.editor.standalone<T>(data: T): T
```

A copy of an item (or of a list of them) for an application that shows its content itself: without the marks hubsome keeps in the html to find the cards of a page by.

| Parameter | What it is |
|---|---|
| `data` | What a hook returned, e.g. a page - it stays as it is |

- **Returns:** the data with html that has no marks. What the html needs is beside it: `css` and `js` of a page, a post or a template, `<x>_css` and `<x>_js` of a description
- **Note:** Every answer of the api is without them already, also one of an endpoint of an extension (`utility.api.register`). It is needed for what leaves in another way, e.g. a route of `utility.http.register`.
- **Note:** The css is without the basic styles of the cards while they are switched off.
- **See:** [Particulars of the API](api.md) in api.md

<a id="api-client"></a>

**`utility.api.client`** - init

```ts
utility.api.client(
    client: { id: string; name: string; redirect_uri: string[]; grant?: AppClientGrant[] }
): void
```

Registers an app members sign in to: through `/signin/authorize` with the exact addresses the instance may send the code back to, and/or with a code confirmed on `/device`, for a device without a browser.

| Parameter | What it is |
|---|---|
| `client.id` | The id the app sends |
| `client.name` | The name shown to the member |
| `client.redirect_uri` | The addresses the code may be sent back to, exactly - may be empty for `device_code` only |
| `client.grant` | `authorization_code` (the default) and/or `device_code` |

- **Throws:** outside of `init`; for an id, a redirect uri or a grant that is not valid, a client that signs in through a browser without a redirect uri, and an id another extension registered already
- **See:** [member-access.md](member-access.md) for the flow

<a id="api-info"></a>

**`utility.api.info`** - init

```ts
utility.api.info(callback: () => Record<string, unknown> | Promise<Record<string, unknown>>): void
```

Adds the part of the extension to the public `GET /api/status/instance`, under its code - e.g. its version and which of its features are switched on. The callback runs for every request of the status.

| Parameter | What it is |
|---|---|
| `callback` | Returns the object to show, or a promise of it |

- **Throws:** outside of `init`
- **Note:** The status is public: nothing secret belongs in it.

<a id="schedule-job-register"></a>

**`utility.scheduleJob.register`** - init

```ts
utility.scheduleJob.register(definition: ExtensionScheduleJob): void
```

Declares a schedule job, which runs at set times, e.g. every night. It runs on one instance at a time and never next to itself; what it writes is recorded with the code of the extension.

| Parameter | What it is |
|---|---|
| `definition` | `code`, `cron` (five fields: minute, hour, day of the month, month, weekday - or `@hourly`, `@daily` …), `timezone` (the one of the instance by default), `description` and `run` |

- **Throws:** outside of `init`, for a code, a cron expression or a `timezone` that is not valid, and without `run`
- **Note:** A time that passes while hubsome is down is not made up for.
- **Note:** An error of `run` is logged and shown under Settings → System information → Schedule jobs, where a schedule job can be started by hand as well.
- **See:** [Schedule jobs](extensions.md#schedule-jobs) in extensions.md

<a id="background-job-register"></a>

**`utility.backgroundJob.register`** - init

```ts
utility.backgroundJob.register<Input = any, Task = any>(
    definition: ExtensionBackgroundJob<Input, Task>
): void
```

Declares a background job, which the hook `background_job/start` starts. hubsome keeps its tasks in the database, shows its progress in the backend and has it go on after a restart.

| Parameter | What it is |
|---|---|
| `definition` | `code`, `label` and `run` (does one task) - and `tasks` (gives the tasks of an input), `detail`, `lane`, `attempts`, `resume`, `manual`, `component` and `finish` |

- **Throws:** outside of `init`, for a code that is not valid, and without `label` or `run`
- **Note:** A task that a restart interrupts runs again - with `resume: false` the background job is paused instead.
- **Note:** A task runs in the process that serves the website: a long calculation holds every visitor up, waiting does not.
- **See:** [Background jobs](extensions.md#background-jobs) in extensions.md

## Member access

What members may do with the items of resources: rules as data, validators as code, and a way past the rules. The whole logic is in [member-access.md](member-access.md).

[`utility.memberAccess.builder`](#member-access-builder) · [`utility.memberAccess.native`](#member-access-native) · [`utility.memberAccess.validator`](#member-access-validator) · [`utility.memberAccess.asSystem`](#member-access-as-system) · [`utility.member.onDelete`](#member-on-delete) · [`utility.member.onExport`](#member-on-export)

<a id="member-access-builder"></a>

**`utility.memberAccess.builder`** - init, listeners, endpoints and exports

```ts
utility.memberAccess.builder: MemberAccessBuilder
```

The builders of the conditions of member access rules: `a.field(...path).is(value)`, `a.me`, `a.and`, `a.or`, `a.not`, `a.same(action)`, `a.inPolicy(code)`, `a.meIs(resource)`, `a.referencedBy(resource, ...path)`, `a.always`, `a.never`. They only return the tree of the rule - data hubsome stores, shows in the backend and evaluates, not code that runs.

- **See:** [Rules as data](member-access.md#rules-as-data) in member-access.md - every condition and what it holds for

<a id="member-access-native"></a>

**`utility.memberAccess.native`** - init

```ts
utility.memberAccess.native(resource: string, rule: MemberAccess | false): void
```

Declares the rules of a resource of hubsome itself - e.g. `order` or `member` - which has no `resource/initialize` to take them. The rules of a custom resource go into `member_access_extension` of `resource/initialize` instead.

| Parameter | What it is |
|---|---|
| `resource` | The code of a resource of hubsome that rules may open |
| `rule` | The rule (`read`, `create`, `update`, `delete`, `field`, `field_default`), or `false` to close the resource on purpose |

- **Types:** [MemberAccess](types.md#memberaccess)
- **Throws:** outside of `init`, for a custom resource and for a resource rules may not open
- **Note:** A rule the admin saved in the backend wins over it. When two extensions declare rules for the same resource, the later one wins and the log warns.

<a id="member-access-validator"></a>

**`utility.memberAccess.validator`** - init

```ts
utility.memberAccess.validator(resource: string, validator: MemberAccessValidator): void
```

Adds code that checks the writes of members to a resource - after the rules allowed them, in the member API and in listeners under enforce. It refuses with `throw utility.status(422, "<reason>", "<message>")`, or returns the data completed (e.g. a slug from the name). It is only ever stricter: it never opens anything.

| Parameter | What it is |
|---|---|
| `resource` | The code of the resource |
| `validator.description` | What it checks - shown in the backend with the extension |
| `validator.create` | `(me, null, data)` - returns the data to store, or nothing to keep it |
| `validator.update` | `(me, item, data)` - `data` holds the fields of the change only |
| `validator.delete` | `(me, item)` - throws to refuse |

- **Throws:** outside of `init`, and without a `description`
- **Note:** Several validators of a resource run in order, each with the data the one before returned.

Example:

```ts
// in init: a member writes a project - the rules allowed it, the validator completes the slug or refuses
boot.memberAccess.validator("project", {
    description: "Makes the slug from the name and refuses names under 3 characters",
    create: function (me, item, data) {
        const name = String(data.name ?? "");
        if (name.length < 3) {
            throw boot.status(422, "project_name_short", "The name needs at least 3 characters.");
        }
        return { ...data, slug: boot.slugify(name, { length_max: 50 }) };
    }
});
```

<a id="member-access-as-system"></a>

**`utility.memberAccess.asSystem`** - init, listeners, endpoints and exports

```ts
utility.memberAccess.asSystem<T>(callback: () => T | Promise<T>): Promise<T>
```

Runs a callback as the system: in a listener of an extension with `"member_access": { "enforce": true }`, its hooks read and write past the member access rules, and the events they record say so (`data.as: "system"`). Anywhere else it just runs the callback.

| Parameter | What it is |
|---|---|
| `callback` | The code to run, sync or async |

- **Returns:** A promise of what the callback returns.
- **Note:** For a single hook, `{ as: "system" }` as its options does the same.

Example:

```ts
// a listener under enforce: the member may not read the counter of the collection, the extension keeps it anyway
const uuid = "5c1f0d2e-8b7a-4c3d-9e6f-1a2b3c4d5e6f";
await utility.memberAccess.asSystem(async function () {
    await utility.hook["shared/patch"](uuid, "collection", { views: 1 });
});
// → the event shared.update of collection carries data.as: "system"
```

<a id="member-on-delete"></a>

**`utility.member.onDelete`** - init

```ts
utility.member.onDelete(handler: MemberDeleteHandler): void
```

Adds what the extension does when a member account is deleted - by the hook `member/delete`, from the backend, a listener of the theme or `DELETE /api/member/<uuid>` of the member themselves. `check` may refuse the delete before anything is changed; `delete` removes what the extension keeps of the member, such as items shared with others. Subscriptions, relations with `on_delete`, member tokens and browser sessions are handled by hubsome.

| Parameter | What it is |
|---|---|
| `handler.description` | What the extension removes, in a few words |
| `handler.check` | `(target)` - throws to refuse, e.g. `utility.status(409, "last_admin", "…")`; never changes anything |
| `handler.delete` | `(target)` - removes what is the member's in the extension; runs after every check passed and the subscriptions were cancelled |
| `target` | `{ resource, uuid, issuer, by, locale }` - `by` is `self` when the member deletes their own account |

- **Throws:** outside of `init`, without a `description` or without `delete`
- **Note:** The handlers run in the order the extensions registered them. A `delete` that throws stops the delete, with what the handlers before it removed already gone.

<a id="member-on-export"></a>

**`utility.member.onExport`** - init

```ts
utility.member.onExport(handler: MemberExportHandler): void
```

Adds what the extension keeps of a member to the export of their data - by the hook `member/export`, from the backend, `@hubsome/member/export` or `GET /api/member/<uuid>/export`. What it returns is written as JSON under the code of the extension.

| Parameter | What it is |
|---|---|
| `handler.description` | What the extension adds, in a few words |
| `handler.export` | `(target)` - returns the data of the member, or null for nothing |
| `target` | `{ resource, uuid }` of the member |

- **Throws:** outside of `init`, without a `description` or without `export`
- **Note:** An export that throws stops the whole export - return null rather than failing for a member the extension does not know.

## Mail and rendering

Mails through the mailboxes of the instance, and the template engine of the theme - for html, PDFs and images.

[`utility.email.send`](#email-send) · [`utility.email.render`](#email-render) · [`utility.email.verify`](#email-verify) · [`utility.engine`](#engine) · [`utility.engine.renderString`](#engine-render-string) · [`utility.engine.renderToFile`](#engine-render-to-file) · [`utility.engine.registerPartial`](#engine-register-partial) · [`utility.engine.unregisterPartial`](#engine-unregister-partial)

<a id="email-send"></a>

**`utility.email.send`** - init, listeners, endpoints and exports

```ts
utility.email.send(
    emailData: EmailData,
    recipientData: RecipientData,
    mailboxData?: Mailbox
): Promise<void>
```

Sends a mail through a mailbox of the instance - the one given, else the default mailbox. Its sender is the name and the address of the mailbox.

| Parameter | What it is |
|---|---|
| `emailData` | `subject`, `html`, and optionally `text`, `replyTo`, `priority` (`high`, `normal`, `low`) and `attachments` (`[{ filename, content }]`, with `cid` and `contentDisposition: "inline"` an image the html shows as `src="cid:<id>"`) |
| `recipientData.email` | One address or a list |
| `mailboxData` | A mailbox of `cache/get-resource("mailbox")`, otherwise the default one |

- **Types:** [Mailbox](types.md#mailbox)
- **Returns:** A promise, resolved once the server of the mailbox took the mail.
- **Throws:** `no default mailbox found`, `the mailbox <address> is inactive`, `missing recipient email`, and what the server of the mailbox answers

<a id="email-render"></a>

**`utility.email.render`** - init, listeners, endpoints and exports

```ts
utility.email.render(code: Template["code"], context: Record<string, any>): Promise<string>
```

Renders the email template with this code - a template of the kind `email` and the type `view`, as the backend and an extension (`template/initialize`) create them - with the helpers and partials of the theme. Its css is applied to the html, inlined when the template says so. Send the result with `email.send`.

| Parameter | What it is |
|---|---|
| `code` | The code of the template |
| `context` | What the template renders with, e.g. `{ member, link }` |

- **Types:** [Template](types.md#template)
- **Returns:** A promise of the html of the mail.
- **Throws:** `can not find view template for email <code>`

Example:

```ts
// the email template `order-shipped` of the theme, sent through the default mailbox
const html = await utility.email.render("order-shipped", { first_name: "Ada", tracking_url: "https://example.com/t/123" });
await utility.email.send(
    { subject: utility.locale.translate("Your order is on its way"), html },
    { email: "ada@example.com" }
);
```

<a id="email-verify"></a>

**`utility.email.verify`** - init, listeners, endpoints and exports

```ts
utility.email.verify(mailboxData: MailboxConnectionInformation): Promise<void>
```

Checks that a mailbox can connect to its server and sign in - before it is saved, or to tell the admin why mails do not go out.

| Parameter | What it is |
|---|---|
| `mailboxData` | The connection: `server`, `port`, `secure`, `user`, `password` |

- **Returns:** A promise, resolved when the connection works, rejected with the error of the server otherwise.

<a id="engine"></a>

**`utility.engine`** - init, listeners, endpoints and exports

```ts
utility.engine: Engine
```

The template engine of the target - on the website the one of the theme, with its helpers and partials and those of hubsome, in the backend the one of the backend. It renders handlebars to html, to a PDF or to an image; its methods follow.

<a id="engine-render-string"></a>

**`utility.engine.renderString`** - init, listeners, endpoints and exports

```ts
utility.engine.renderString(string: string, context: Record<string, any>, options?: Record<string, any>): Promise<string>
```

Renders a handlebars template given as text with a context - with the helpers and partials of the theme, and without a layout unless `options.layout` names one.

| Parameter | What it is |
|---|---|
| `string` | The template |
| `context` | What it renders with |
| `options` | `layout` (the name of a layout of the theme), `data` (the `@data` of the template), `helpers` (more helpers for this render) |

- **Returns:** A promise of the html.

<a id="engine-render-to-file"></a>

**`utility.engine.renderToFile`** - init, listeners, endpoints and exports

```ts
utility.engine.renderToFile(
    output: "pdf" | "webp" | "png" | "jpg",
    options: Record<string, any>,
    fileOptions: {
        html: string;
        css?: string;
        header?: string;
        footer?: string;
        format?: PaperFormat;
        orientation: "portrait" | "landscape";
        width?: number;
        height?: number;
        compile_css?: boolean;
        read_files?: boolean;
    }
): Promise<Buffer | string>
```

Renders html with a context into a PDF - or an image of its first page - in a browser on the server: invoices, tickets, certificates. `html`, `css`, `header` and `footer` are templates or absolute paths of files - a path is one line that starts with `/`; header and footer are those of the pages of the PDF.

| Parameter | What it is |
|---|---|
| `output` | `pdf`, or `webp`, `png`, `jpg` for an image |
| `options` | The context the templates render with |
| `fileOptions.format` | The paper, e.g. `A4` - required unless `width` and `height` are given |
| `fileOptions.orientation` | `portrait` or `landscape` |
| `fileOptions.width, fileOptions.height` | The size of the page in millimetres; `width` is the width in pixels of an image |
| `fileOptions.compile_css` | `true` renders `css` as a template as well |
| `fileOptions.read_files` | `false` takes `html`, `css`, `header` and `footer` as templates only, never as paths - for templates that people edit who must not read the files of the server |

- **Returns:** A promise of a buffer for a PDF, of the image as base64 for the others.
- **Throws:** `if no width and height are provided, the format must be specified`, `width must be provided` for an image
- **Note:** The document has no origin of its own: embed fonts as data URIs, e.g. with the `asset` helper and `format="base64"` - a font by URL is refused. Images load by URL.
- **Note:** Each call starts a browser: render PDFs on demand, not in a loop of hundreds.

Example:

```ts
// an invoice as a PDF, downloaded by the visitor - fonts embedded as data uris, as the document has no origin
const pdf = await utility.engine.renderToFile("pdf", { number: "2026-0042", total: "89,00 €" }, {
    html: "<h1>Invoice {{number}}</h1><p>{{total}}</p>",
    css: "h1 { font-family: sans-serif; }",
    format: "A4",
    orientation: "portrait"
});
if (Buffer.isBuffer(pdf)) {
    utility.client.download(pdf, "invoice-2026-0042.pdf");
}
```

<a id="engine-register-partial"></a>

**`utility.engine.registerPartial`** - init, listeners, endpoints and exports

```ts
utility.engine.registerPartial(id: string, html?: string, css?: string | null, js?: string | null): void
```

Registers a partial of handlebars by its name, for every following render of the engine - e.g. a partial an extension brings, used as `{{> my-extension/badge}}` in the views of the theme.

| Parameter | What it is |
|---|---|
| `id` | The name of the partial |
| `html` | Its template - empty unless given |
| `css` | Its css - a page that shows the partial gets it once, in its head. It applies to the partial only |
| `js` | Its js - a page that shows the partial runs it once, as a module at its end |

- **Throws:** `partial needs an id`
- **Note:** A partial of the same name replaces the one before. Registered partials live in memory until the next boot - register them in `init`.

<a id="engine-unregister-partial"></a>

**`utility.engine.unregisterPartial`** - init, listeners, endpoints and exports

```ts
utility.engine.unregisterPartial(id: string): void
```

Takes a partial registered with `registerPartial` away again.

| Parameter | What it is |
|---|---|
| `id` | The name of the partial |

## The instance and the extensions

The settings of the instance, the sessions as they are built, and the modules of the extensions.

[`utility.core.app`](#core-app) · [`utility.cache.session`](#cache-session) · [`utility.extension`](#extension)

<a id="core-app"></a>

**`utility.core.app`** - init, listeners, endpoints and exports

```ts
utility.core.app: AppConfig
```

The settings of the instance: its `url`, `name`, `version`, `timezone`, `port`, `root` and the paths of its directories - for absolute links in mails and feeds, or a version in `api.info`.

- **Types:** [AppConfig](types.md#appconfig)
- **Note:** Only the settings of the app: the keys and the database are not in it, so a listener never hands them out.

<a id="cache-session"></a>

**`utility.cache.session`** - init, listeners, endpoints and exports

```ts
utility.cache.session: EventEmitter
```

An event emitter of the cache of the sessions: `on("rebuild", ({ target, session_id, options }) => …)` after the cache of sessions was built again - e.g. to drop what an extension keeps per session.

- **Note:** `target` is `frontend`, `backend` or `undefined` for both; `session_id` is `undefined` when all sessions were rebuilt.

<a id="extension"></a>

**`utility.extension`** - listeners

```ts
utility.extension: Record<string, any>
```

The modules of the extensions of the theme, by their code - the named exports of `extensions/index.js`. A listener of the theme calls an export of an extension with it: `await utility.extension.myExtension.recommendations(options, session, context)`.

## The extension context

What the third argument of an endpoint and of an export adds to the shared utility: the extension itself, the browser of the caller and a store of the extension. See [extensions.md](extensions.md#the-extension-context).

[`context.extension`](#context-extension) · [`context.socket.emit`](#context-socket-emit) · [`context.store.update`](#context-store-update) · [`context.store.get`](#context-store-get)

<a id="context-extension"></a>

**`context.extension`** - endpoints and exports

```ts
context.extension: Extension
```

The record of the extension the endpoint or the export belongs to: `uuid`, `code`, `name`, `version`, `config` (its `config.json`) …

<a id="context-socket-emit"></a>

**`context.socket.emit`** - endpoints and exports

```ts
context.socket.emit(route: string, data: any): void
```

Sends a message to the browser of the session the endpoint or the export was called for - received there with `window.socket.on(route, callback)`. `context.socket` is `null` when the caller has no session.

| Parameter | What it is |
|---|---|
| `route` | The name the page listens to |
| `data` | What the callback of the page gets - values that survive JSON |

- **Note:** The type takes a callback as its third argument, as `emit` of `client.socket` does - here it is not called.

<a id="context-store-update"></a>

**`context.store.update`** - endpoints and exports

```ts
context.store.update(data: any): Promise<void>
```

Stores data of the extension in its record, replacing what was there: JSON that outlasts every boot, e.g. the time of the last import. Read it with `store.get`.

| Parameter | What it is |
|---|---|
| `data` | The whole object to store |

- **Returns:** A promise, resolved once the data is stored.

<a id="context-store-get"></a>

**`context.store.get`** - endpoints and exports

```ts
context.store.get(): Promise<Record<string, any> | null>
```

The data of the extension that `store.update` stored, read from its record.

- **Returns:** A promise of the stored object - `null` while nothing was stored.
