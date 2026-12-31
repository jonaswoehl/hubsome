# Integrations

For administrators and developers who connect a hubsome instance to the outside: webhooks that tell other services
what happened, scripts and cookies on the website, and the linkage between two instances. The API for apps is in
[api.md](api.md), the MCP server in [mcp.md](mcp.md), the AI instances in [ai.md](ai.md), and the webhook a payment
provider calls in [commerce.md](commerce.md). The events of every resource a webhook can subscribe to are listed in
[resources.md](resources.md).

## Contents

- [Webhooks](#webhooks)
- [Scripts and cookies](#scripts-and-cookies)
- [Linkage between instances](#linkage-between-instances)
- [Related](#related)

## Webhooks

A webhook sends the events hubsome records ([operations.md](operations.md#events-and-history)) to an address.
Settings → Webhooks.

| Field | What it is |
|---|---|
| Name, Description | For the backend |
| URL | `https://` or `http://`. A redirect is reported as a failure, not followed |
| HTTP method | `POST` (default), `PUT`, `PATCH`, `DELETE`: the payload as JSON in the body. `GET`: the fields of the payload as URL parameters, `data` as JSON |
| Events | What it subscribes to, see below |
| Secret | Signs every delivery. Created with the webhook, stored encrypted, shown on request, regenerated with "Regenerate secret" - the new one applies at once |
| Active | An inactive webhook is not sent |

### Events

An event is named `<resource>.<action>`: `page.update`, `member.signin`, `project.media.create`. A subscription is
a key, a prefix with a wildcard (`page.*`) or `*`. The Events tab offers the catalog, "All" for a resource, "Send
every event" for everything, and a field for further keys by hand, e.g. the events of an extension (`project.lock`).

| Group | Resources | Events |
|---|---|---|
| Content | `page`, `post` | `create`, `update`, `delete`, `media.create`, `media.delete`, `share.create`, `share.update`, `share.delete`, `publication.schedule` |
| | `article` | `create`, `update`, `delete`, `media.create`, `media.delete`, `stock`, `sold_out`, `publication.schedule` |
| | `collection`, `navigation`, `tag`, `field`, `template`, `section`, `global`, `script`, `cookie`, `resource` | `create`, `update`, `delete` |
| Accounts | `member` | `create`, `update`, `delete`, `signin`, `signup`, `media.create`, `media.delete` |
| | `user` | `create`, `update`, `delete`, `signin` |
| | `role`, `policy`, `business` | `create`, `update`, `delete` |
| Sales | `order` | `create`, `update`, `cancel`, `oversold`, `invoice.create`, `invoice.cancel` |
| | `payment` | `create` |
| | `voucher` | `create`, `update`, `delete`, `redeem` |
| | `payment_method`, `promotion`, `subscription`, `tax_rate`, `country`, `unit` | `create`, `update`, `delete` |
| System | `api` | `create`, `update`, `delete`, `token.create`, `token.delete` |
| | `ai_instance` | `create`, `update`, `delete`, `request` |
| | `mailbox`, `webhook` | `create`, `update`, `delete` |
| | `backup` | `create`, `delete` |
| | `setting`, `theme` | `update` |
| Custom resources | every custom resource | `create`, `update`, `delete`, `media.*`, `share.*` - and `publication.schedule` on the templates `shared` ("Blank") and `page` |

Events an extension records under a key of its own are not in the catalog, but are sent to a webhook that
subscribed to their key or a matching wildcard.

### Delivery

The payload:

```json
{
  "id": "uuid of the delivery",
  "event": "page.update",
  "event_uuid": "uuid of the event in the history, null for a test",
  "action": "update",
  "source": "core",
  "resource": "page",
  "resource_uuid": "uuid of the page",
  "created_by": "uuid of who did it, or null",
  "created_at": "2026-12-06T10:00:00.000Z",
  "data": { "change": { "title": { "from": "Old", "to": "New" } } }
}
```

`data` is what the history holds of the event, with secrets redacted. For `ai_instance.request` the prompt and the
answer are left out: they may hold content and member data and never leave the instance.

Headers of every request (`User-Agent: hubsome-webhook`):

| Header | Value |
|---|---|
| `X-Hubsome-Event` | The key of the event |
| `X-Hubsome-Delivery` | The uuid of the delivery, the same for every attempt |
| `X-Hubsome-Timestamp` | Unix time in seconds the attempt was signed at |
| `X-Hubsome-Signature` | `sha256=` and the hex HMAC-SHA256 of `<timestamp>.<content>` with the secret - the content is the raw body, for `GET` the query string without the leading `?` |

Verifying in node:

```js
import { createHmac, timingSafeEqual } from "node:crypto";

function verify(rawBody, headers, secret) {
    const timestamp = headers["x-hubsome-timestamp"];
    const expected = "sha256=" + createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
    const given = headers["x-hubsome-signature"] ?? "";
    return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
```

Sign the bytes as they arrived, before any JSON parsing, and refuse a timestamp that is minutes old to keep a
captured request from being replayed.

- **Success** is a response with a 2xx status; the body does not matter.
- **Retries:** a timeout (10 seconds), a network error, 429 or a 5xx is tried again after 5 seconds and again after
  30 seconds, three attempts in all. A 4xx other than 429 is final. The retries wait in memory: a restart drops
  the ones pending.
- **Deliveries:** every delivery is logged with its time, event, result, attempts and duration (tab Deliveries),
  kept as long as the events (`EVENT_RETENTION_DAYS`).
- **Test:** "Send test" sends `webhook.test` once, without retries, even to an inactive webhook and whatever it
  subscribed to, and shows the result.
- A delivery never fails or delays the write that recorded the event.

```mermaid
sequenceDiagram
    participant U as User or API
    participant H as hubsome
    participant R as Receiver
    U->>H: save a page
    H->>H: write, record page.update
    H-->>U: saved
    H->>R: POST payload, X-Hubsome-Signature
    alt 2xx
        R-->>H: 200
    else timeout, 429, 5xx
        R-->>H: 503
        H->>R: again after 5 s, then 30 s
    end
    H->>H: log the delivery
```

An extension reacts to the same events in the process, without a webhook: `utility.event.on(pattern, handler)`,
see [extensions.md](extensions.md).

## Scripts and cookies

Scripts are the tags a website loads beyond the theme: analytics, a chat widget, the snippet of a provider. Cookies
describe what the visitor consents to; a script runs only once its cookies are consented to.

### Scripts

Settings → Scripts.

| Field | What it is |
|---|---|
| Name, Description | For the backend |
| Kind | `source`: an external script by URL, with `async` and `defer`. `js`: inline code, written into the page without the tag around it. `html`: one or several script tags as entered, with any attributes. Only the fields of the chosen kind are stored |
| Position | `body` (the default): at the end of the body. `head`: in the head, before the content is parsed - for a script that has to run before the page is shown. Applies to every kind |
| Identifier (`code`) | What a theme checks consent by. A changed identifier breaks the checks in the theme |
| Required cookies | The script runs only once the visitor consented to all of them. Without cookies it always runs |
| Restrict to pages | The script runs on these pages only. Without pages, on every page |
| Active | An inactive script is not added to the pages |

A script is written when it is active, the visitor consented to every cookie of it and the page is one of its pages
(or it has none), in the order of the scripts. With the position `body` it is written at the end of the body by
`{{{inject.footer}}}` of the layout ([themes.md](themes.md)), after the client runtime; with the position `head` by
`{{{inject.header}}}`, after the meta tags and the stylesheets of the page - before the client runtime, so
`window.socket` and `window.hubsome` are not there yet when it runs.

### Cookies

Settings → Cookies.

| Field | What it is |
|---|---|
| Name, Identifier (`code`) | The cookie as the visitor sees it, and a stable code |
| Type | `essential`, `functional`, `performance` or `marketing` |
| Publisher | The business that sets it |
| Description | What it does, as text of the editor |
| Active | Only active cookies are offered for consent |
| Required | Technically necessary, the visitor cannot decline it. A cookie of the type `essential` is always required |

### Consent

- The context of every page holds `cookie`, the active cookies, and `session.cookie_consent` with `submit` (whether
  the visitor made a choice) and `consent`, the uuids consented to: what the visitor chose of the cookies still
  offered, plus every required one. Before a choice, the required ones only.
- `{{#consent "code"}}…{{/consent}}` renders its block only if the script with that identifier is active and the
  visitor consented to its cookies; without a block it answers true or false. It does not look at the pages of the
  script.
- A choice is saved with the hook `cookie/consent(sessionId, [uuid, …])`: the uuids of cookies not offered are
  dropped, the required ones are added. Saving it changes `session.cookie_consent` at once; the scripts appear on
  the next render.

### The cookie banner of hubsome

hubsome generates a cookie banner, so the consent works without a banner of the theme. It is written at the end of
`{{{inject.footer}}}` ([themes.md](themes.md#what-every-layout-must-output)) on every page of the website.

Whether it is generated: Settings → Theme → Cookie banner.

| Setting | What it does |
|---|---|
| Generate the cookie banner | `theme` (the default): only if the theme asks for it with `setting.consent.banner: true` in its `config.json` ([themes.md](themes.md#configjson)) - a theme with a banner of its own keeps it. `on`: always, `off`: never. Without an active cookie no banner is shown |
| Heading, Text | Replace the heading and the text of hubsome. Empty for those. Translated in the dictionary like the other texts, see below |
| Privacy policy | The address linked in the banner: a page of the website starting with `/`, or an address with `http` or `https`. Empty for no link |

The banner (`#hubsome-consent`):

- lists the active cookies by type (`essential`, `functional`, `performance`, `marketing`) with their name and
  their description, a toggle each (a checkbox with `role="switch"`). A required cookie is switched on and cannot be
  switched off.
- has three buttons: *Necessary only*, *Save selection* and *Accept all*. They call the listener
  `@hubsome/cookie/consent` ([themes.md](themes.md#listeners-of-hubsome)), which saves the choice with
  `cookie/consent` and loads the page again - the scripts consented to are then written and run.
- is shown until the visitor made a choice (`session.cookie_consent.submit`), then hidden. A link to
  `#hubsome-consent` or any element with `data-hubsome-consent="open"` opens it again, e.g. in the footer:
  `<a href="#hubsome-consent">Cookie settings</a>`. A script opens it with `window.hubsome.consent.open()`
  ([themes.md](themes.md#the-cookie-banner)).
- brings basic styles that any rule of the theme overrides (`:where`, no specificity), with custom properties:
  `--hubsome-consent-background`, `-color`, `-muted`, `-accent`, `-accent-color`, `-border`, `-radius`, and for
  the toggles `-toggle-on`, `-toggle-off`, `-toggle-knob`. Only the toggles (`.hubsome-consent
  input.hubsome-consent__toggle`) carry some specificity, so a theme that resets or hides its checkboxes does not hide
  them - a rule of the theme for that selector still wins. The classes start with `hubsome-consent` (`__box`,
  `__title`, `__description`, `__group`, `__cookie`, `__toggle`, `__button--all` …).
  `setting.consent.default_styles: false` leaves the styles out.

`setting.consent` of the `config.json` also sets the `position` (`bottom` or `center`), see
[themes.md](themes.md#configjson).

The texts of the banner are terms of the dictionary of the website (Settings → Translations), like those of
`{{localize}}` in a theme: the term is the text in the default language of the website, translated into the
language of the visitor. hubsome brings them in German and English (`app/src/locales/frontend/consent.json`) - a
website in another default language starts from the English ones. They are added to the dictionary with the first
banner that is shown and only fill its gaps: a text changed or translated there is kept. A heading or text of the
settings is a term of its own, translated there as well.

### A banner of the theme

A theme can still bring its own banner and leave `setting.consent.banner` unset: a view with the cookies by type,
with a checkbox each, from `cookie` and `session.cookie_consent`. The listener of hubsome saves it:

```hbs
{{#each cookie}}
    <label><input type="checkbox" name="hubsome-consent-cookie" value="{{uuid}}"
        {{#if (array "includes" @root.session.cookie_consent.consent match=uuid)}}checked{{/if}}> {{name}}</label>
{{/each}}
<button {{on "click" "@hubsome/cookie/consent" option-mode="necessary"}}>Necessary only</button>
<button {{on "click" "@hubsome/cookie/consent" target="input[name=hubsome-consent-cookie]" target_scope="document"}}>Save</button>
<button {{on "click" "@hubsome/cookie/consent" option-mode="all"}}>Accept all</button>
```

A listener of the theme may as well call `cookie/consent` with the id of the session and the chosen uuids itself. How
a listener is bound and written is in [themes.md](themes.md#listeners).

## Linkage between instances

Linkage lets one instance (the client) show the resources of another (the server) as if they were its own: the
items are read through the API of the server into the cache of the client, with `_source` (`type: "linkage"`, the
domain, when it was read). They are never stored on the client and never written back.

**On the server** (the instance that provides): Settings → Core → Access & connections, card Client. Add the
domain of the client and the API key of this instance it uses. Saving creates a token for that key and shows it
once. What the client gets is what the key may read: its resources, permissions and filters
([api.md](api.md)).

**On the client** (the instance that reads): the same tab, card Server. Add the domain of the server and the token
as its API key. The token is stored encrypted.

**Refresh:**

- the client reads every active server when it boots: it asks `GET /api/status/access` for the resources on for
  the key, then lists and reads each of them;
- the server pushes `POST /api/linkage/initialize` with `{ "resource": "…" }` to every active client when an
  article or a business is updated - only these two - and the client reads that resource anew;
- Not yet: "Reload" on the card Server rebuilds the cache of the client from its own database, it does not read
  the servers again. A restart of the client does.

The linkage settings are left out of `GET /api/setting`.

## Related

- [api.md](api.md): API keys, the endpoints of every resource, rate limits, what keeps a key within its rights.
- [mcp.md](mcp.md): the MCP server under `/mcp` for AI agents, with an API token.
- [ai.md](ai.md): AI instances, their budgets and what is recorded of a call.
- [commerce.md](commerce.md): the webhook under `/payment-webhook/<uuid>` that PayPal and Stripe call.
- [extensions.md](extensions.md): events, endpoints and routes of an extension.
