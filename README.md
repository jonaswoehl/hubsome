# System Setup

## Documentation

- [docs/themes.md](docs/themes.md): building themes and extensions - structure, views, the template context,
  helpers, listeners, extensions, custom resources, languages and the client.
- [docs/member-access.md](docs/member-access.md): what members may read and write, through the member api and on the
  pages.
- [docs/api.md](docs/api.md): the api for api keys - the endpoints of every resource, the administration and what
  keeps a key within its rights.
- [docs/roles.md](docs/roles.md): what a user of the backend may open and do - the components of a role, and what
  the server enforces.
- [docs/secrets.md](docs/secrets.md): the keys secrets are encrypted and sessions are signed with, backups and their
  keys, rotating a key and migrating an instance from before the keyring.
- [docs/ai.md](docs/ai.md): AI instances - connecting language models, the hooks `ai/*` for the backend and extensions,
  budgets and what is recorded of a call.

## Packages required for PDF generation

`apt install libasound2t64 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libdrm2 libexpat1 libgbm1 libglib2.0-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libudev1 libuuid1 libx11-6 libx11-xcb1 libxcb-dri3-0 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxkbcommon0 libxrandr2 libxrender1 libxshmfence1 libxss1 libxtst6`

## Docker

`compose.yml` runs hubsome with the default theme and its own postgres database:

```sh
git submodule update --init   # the default theme
docker compose up -d --build
```

Then open https://localhost:3000 (self-signed certificate) and complete the setup under `/@hubsome`.

- Configuration via the shell or a `.env` file next to `compose.yml`: `APP_URL`, `APP_NAME`, `APP_TIMEZONE`, `APP_BODY_LIMIT` (largest request body, default `50mb`), `APP_TRUST_PROXY` (reverse proxies in front - set `1` behind one, default none), `APP_SECRET` (the key secrets are encrypted with - created in `content/secret` without it), `APP_SECRET_PREVIOUS`, `APP_PORT_HTTPS`, `APP_PORT_HTTP`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD` (set your own before the first start), `DATABASE_SSL` (`require` or `verify`), `DATABASE_POOL_SIZE` (default `5`), `PASSWORD_LENGTH_MIN` (default `8`), `LOG_LEVEL`, `EVENT_RETENTION_DAYS`, `ASSET_CACHE` (seconds the browser keeps an asset, versioned by its content - default a year, `0` off) - every variable is listed in [DOCKERHUB.md](DOCKERHUB.md)
- Themes, media, files, backups and the certificate are kept in the volume `content`, the database in the volume `postgres`
- The first start creates the certificate and the database tables. After an update of hubsome, changes to the tables are applied with `docker compose exec hubsome npm run database:sanitize` - `npm run database:check` lists what it would change beforehand, without changing anything
- Behind a reverse proxy, point it to the plain http port (3001) and set `APP_URL` to the public address
- The image runs natively on amd64 and arm64 (Apple Silicon), PDFs are generated with the chromium of the image
- A theme repository can build itself into the image: its source as the build context `theme` (`additional_contexts`), built with `npm run build` next to the hubsome source and named after its package. The recipe theme has a compose file doing so
- The themes of the image replace their copy in the volume on every start, themes uploaded via the backend are kept

## Vouchers

Vouchers have hooks for extensions and listeners. They are not part of the cache, so their codes never
reach the context of a template.

| Hook | What it does |
|---|---|
| `voucher/create`, `voucher/update`, `voucher/delete` | Manage vouchers. Codes are unique regardless of case. These record events (`voucher.create` …) |
| `voucher/get`, `voucher/list` | One voucher, or all of them with their `usage_count` |
| `voucher/validate(code, { article_uuid?, resource?, resource_uuid? })` | Checks a code now. It returns `{ voucher, usage_count, usage_left }` or throws a code: `voucher_not_found`, `voucher_inactive`, `voucher_not_started`, `voucher_expired`, `voucher_exhausted`, `voucher_article_mismatch`, `voucher_already_redeemed` |
| `voucher/redeem(code, { resource, resource_uuid, article_uuid?, order_uuid? })` | Validates and records the redemption in `voucher_redemption`. The usage limit holds even when redemptions run at the same time. It records the event `voucher.redeem` |
| `voucher/get-redemptions(voucherUuid \| { resource, resource_uuid })` | The redemptions of a voucher, or of one owner |
| `voucher/calculate(voucher, amount)` | The amount left once the voucher is applied |

- `type` is one of the following:
  - `percentage`: `value` percent off
  - `fixed`: `value` off
  - `free`: the whole amount off
- The limits are columns of their own:
  - `usage_limit`: total redemptions, `null` means unlimited
  - `duration`: `once` or `forever`
- `article`: the articles it applies to, linked through `resource_has_resource`. The hooks take their uuids
  (`article: [uuid, …]`; empty or `null` for every article, left out to keep them) and return the articles.

## PayPal subscriptions

The PayPal payment method also handles recurring payments through the PayPal Subscriptions API. It uses
the same credentials as the checkout.

| Hook | What it does |
|---|---|
| `payment_method/paypal/create-plan(articleUuid, { interval_unit?, interval_count?, name? })` | Creates a product and a billing plan from an article: its gross price each period, tax included. A plan keeps its price for good, so a new price needs a new plan |
| `payment_method/paypal/get-subscription-button-tag(options)` | The HTML of a subscription button, what the `button_subscription` helper below renders |
| `payment_method/paypal/get-subscription(id)`, `payment_method/paypal/cancel-subscription(id, reason)` | Read or cancel a subscription |
| `payment_method/paypal/verify-webhook({ headers, body })` | Checks a notification with PayPal and returns its event. It needs the **Webhook ID** of the payment method from the PayPal developer dashboard |

### Subscription button in a theme

```hbs
{{paypal "button_subscription" plan_id=plan.plan_id custom_id=member.uuid listener="membership/activate"
    error_text=(localize "PayPal could not be loaded.")}}
```

- The button needs no `{{paypal "script"}}`. The runtime of hubsome loads the SDK for subscriptions in a
  namespace of its own, so an SDK for orders can be on the same page.
- It also works in `{{#api}}` blocks and after a refresh: the runtime renders every button that arrives.
- Once the subscription is approved, the listener of the theme is triggered. The id is in the input
  `subscription_id` (`getValueFromTarget("subscription_id", target)`). Check it with
  `payment_method/paypal/get-subscription` before it counts.
- Optional: `payment_method_uuid`, `query_selector` (the id of the container), `layout`, `color`, `shape`,
  `label` (default `subscribe`). Otherwise the button style of the payment method applies.
- `{{paypal "script" intent="subscription"}}` loads the SDK for subscriptions yourself, for your own buttons.

The webhook needs no route of its own anymore: hubsome answers `/payment-webhook/{uuid of the payment method}`
itself, see Subscriptions below.

## Stripe

The payment method of type `stripe` takes payments through Stripe Checkout, the payment page of Stripe. It
talks to the REST API of Stripe directly, there is no SDK to install. Its configuration:

- `publishable_key` (`pk_test_…`/`pk_live_…`) and `secret_key` (`sk_…`/`rk_…`, stored encrypted). Test and live
  keys can not be mixed.
- `webhook_secret` (`whsec_…`, stored encrypted): the signing secret of the endpoint in the Stripe dashboard.
- `currency`: three letters, `eur` by default.

```hbs
{{stripe "button_article" uuid=article.uuid text=(localize "Buy now")}}
{{stripe "button_cart" uuid=cart.uuid}}
{{stripe "button_subscription" article_uuid=article.uuid text=(localize "Subscribe")}}
```

- A click sends the buyer to Stripe and back to the same page with `?checkout=success&checkout_id=…` or
  `?checkout=cancel`. The runtime handles the click, so the buttons work in `{{#api}}` blocks and after a
  refresh.
- The order is created when Stripe reports the payment at the webhook (`checkout.session.completed`), not
  on the way back. A subscription is started for the signed in member.
- Optional: `class`, `payment_method_uuid` (the first active Stripe method by default), `error_text`.

| Hook | What it does |
|---|---|
| `payment_method/stripe/create-checkout(cartUuid, { success_url, cancel_url, payment_method_uuid? })` | A checkout of a cart, returns `{ id, url }` |
| `payment_method/stripe/create-price(articleUuid, { interval_unit?, interval_count?, name? })` | A product and a recurring price from an article, its gross price each period |
| `payment_method/stripe/create-subscription-checkout({ price_id, reference, success_url, cancel_url })` | A checkout of a subscription |
| `payment_method/stripe/get-subscription(id)`, `payment_method/stripe/cancel-subscription(id, { immediately? })`, `payment_method/stripe/get-checkout(id)` | Read a subscription or a checkout, cancel at the end of the period or right away |
| `payment_method/stripe/verify-webhook({ headers, body })` | Checks the signature of a notification (needs the exact bytes of the body) and returns its event |

## Subscriptions

A `subscription` is a recurring payment of an article by a subscriber (e.g. a member), the same for every
provider: PayPal and Stripe today, another one implements the `PaymentProvider` of
`scripts/hook/subscription/provider.ts`. hubsome follows it through the webhook of its payment method and
records every paid period as an order with a payment. The backend lists them under Sales.

- `status`: `pending` (started, not approved), `active`, `cancelled` (no further payments, usable until
  `paid_until`), `suspended` (a payment failed) or `expired`.
- `paid_until`: the end of the period that is paid.
- The plan or price of an article at a provider is created on first use and kept in `subscription_plan`. A
  new price of the article or a switch between test and live creates a new one.

| Hook | What it does |
|---|---|
| `subscription/start({ article_uuid, payment_method_uuid, resource, resource_uuid, success_url?, cancel_url? })` | Records a `pending` subscription and returns how it is approved: `{ provider: "paypal", plan_id, custom_id }` for the PayPal button, or `{ provider: "stripe", url }` to send the subscriber to. A pending one of the same subscriber is used again |
| `subscription/confirm(uuid, id?)` | Takes over an approved subscription without waiting for the webhook: the id of the PayPal button, or the checkout of Stripe |
| `subscription/sync(uuid)` | Reads the current state from the provider |
| `subscription/cancel(uuid, { immediately?, reason? })` | Cancels at the provider: `cancelled` until `paid_until`, or `expired` right away (Stripe) |
| `subscription/get(uuid)`, `subscription/get-by-resource(resource, uuid, articleUuid?)` | Read from the cache |
| `subscription/ensure-plan(articleUuid, paymentMethodUuid, options?)` | The plan or price of an article at a provider |
| `subscription/create`, `subscription/update`, `subscription/delete` | The plain records. They record the events `subscription.create` … |

A signed in member finds their own subscriptions in the context of a template as
`session.member.subscription` (the ones of other members are never there), e.g. to let a member in whose
subscription is usable: `active`, or `cancelled` with `paid_until` in the future.

With PayPal, the button of `subscription/start` is the one above:
`{{paypal "button_subscription" plan_id=checkout.plan_id custom_id=checkout.custom_id listener=…}}`. The
listener calls `subscription/confirm(uuid, subscription_id)`.

### Webhook

Register `{APP_URL}/payment-webhook/{uuid of the payment method}` at the provider. The edit view of the
payment method shows the address.

- PayPal: the events of `BILLING.SUBSCRIPTION` and `PAYMENT.SALE`, and the **Webhook ID** in the payment method.
- Stripe: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
  `customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`, and the signing secret in the
  payment method.

The route is public and runs ahead of the session. A notification proves itself (signature, or a check with
PayPal), then the subscriptions it names are read from the provider anew. A payment is recorded once, even
when the provider sends it twice. The route answers 400 for a notification that is not genuine and 500 when
applying it failed, so the provider sends it again.

## Events for extensions

An extension reacts to what hubsome records - the same events and patterns as the outgoing webhooks - in
its `init`:

```ts
utility.event.on("subscription.update", async function (event) {
    // event.resource_uuid, event.data.change …
});
utility.event.on("order.*", handler);
```

- A pattern is an event key (`subscription.update`), a prefix with a wildcard (`order.*`) or `*`.
- A handler runs after the event was recorded, in the background. The hook does not wait for it and is never
  failed by it. It is not retried: what must not get lost belongs into hubsome, a handler derives what its
  extension needs from it.
- Registrations are cleared on every boot, before the extensions are initialized again.

## Member tokens and member access

An app (e.g. on a phone) acts as a member through the resource API. The whole logic, with diagrams, is in
[docs/member-access.md](docs/member-access.md). The pieces:

- **Signin:**
  1. An extension registers the app with `utility.api.client({ id, name, redirect_uri, grant })`.
  2. The app opens `GET /signin/authorize?client_id&redirect_uri&state&code_challenge&code_challenge_method=S256&device`
     in a browser session of its own.
  3. The member signs in on the signin page of the theme: by passkey, by email and password (hook
     `session/signin/validate`), or by the 6-digit code of the signin mail (`POST /signin/code`, hook
     `session/signin/code`; the mail template gets `signin.code`).
  4. The browser is sent to `<redirect_uri>?code&state`.
  5. `POST /signin/token { code, code_verifier, client_id, redirect_uri }` answers a member token, an `access` token
     with `resource: "member"`. `DELETE /signin/token` revokes it.
  - A device without a browser (a TV, `grant: ["device_code"]`) gets a code from `POST /signin/device/code`, the member
    confirms it on `/device` or in the phone app (`/signin/device/verify`, `/signin/device/confirm`), and the device
    polls `POST /signin/device/token` for the same member token.
- **Requests:**
  - `Authorization: Bearer <member token>` is answered from a session context of the member, as if the member were
    signed in in the browser. The endpoints of extensions see `session.issuer.frontend`.
  - The token has its own rate limit (`API_MEMBER_REQUEST_PER_WINDOW`, default 300 per minute).
  - The routes for api keys only and the MCP refuse it.
- **Member access:** What a member may do with the items of a resource. It is data, not code:
  - **Order:** the rules of the admin win over those of an extension, which win over those of hubsome. Without any, a
    resource is closed (`scripts/member-access/rules.ts`).
  - **Admin:** rules set in the backend are stored in the table `member_access`, one row per resource, for the
    resources of hubsome and the custom ones alike (hook `member_access/update`, an event in the history). They are
    set on one page for every resource, of hubsome and custom: „Mitgliederzugriff“ (`/@hubsome/member-access`, one
    resource with `?resource=<code>`). `false` closes a resource.
  - **Extension:** `member_access_extension` in `resource/initialize` for a custom resource,
    `utility.memberAccess.native(resource, rule)` for one of hubsome, written with `utility.memberAccess.builder`.
    They are declared on every boot and kept in memory only, so an extension taken away takes its rules along. The
    backend shows which extension the rules come from.
  - **hubsome:** `member` and the resources on the member template default to "themselves only, the profile only".
    The resources of hubsome open for reading are read by everybody, but only as far as they are visible (published
    pages, posts and articles whose policy lets the reader in, units, countries, the globals that are not
    encrypted, …). An item of a resource with `published` - also of a custom one - leaves the backend only once it is
    published; `active` says whether a function or an account is switched on. A resource of hubsome says this itself with `isVisible(item, reader)` in
    `database/<code>/shared.ts`, see `scripts/shared/visibility.ts`. No rule opens more of it than that.
  - **What rules may open:** custom resources, those on the member template, and the resources of hubsome that say so
    with `isVisible` or `memberAccessAllowed = true` in their `shared.ts` (e.g. `order`, `business`, `cart`,
    `subscription`). Resources that hold data of the system (`user`, `token`, `api`, …) never.
  - Validators of extensions (`utility.memberAccess.validator`) may only refuse or complete a write.
  - Errors are `StatusError` (`scripts/shared/status.ts`, extends `Status`): the HTTP code, a stable `reason` that
    goes out as `code` (e.g. `not_found`, `sub_recipe_cycle`) and a message for people. Extensions throw them as
    `utility.status(code, reason, message, data?)`, in validators and in their endpoints alike. For a member token a
    text an extension throws becomes a 422 with the text, anything else a 500 without details.
  - Every relation a member writes must point at something they may read.
- **Pages:** The frontend context of a signed-in member holds only the items they may read, with the fields they may
  read, in `@root.<resource>` and `session.member`. A guest gets only what is open to everybody.
  - This holds for every resource, custom or of hubsome, including `member` with the rules of hubsome:
    `@root.member` holds the member themselves. A resource without rules is not in the context at all, so the pages
    and the api of a member token never differ (`getShared` in `scripts/route/context.ts`,
    `scripts/member-access/context.ts`).
  - E.g. a theme for orders: an extension gives `order` rules like „their own, or all for the members of a policy“,
    and the pages show each member what they may see. Or the admin opens it in the backend.
  - **Breaking:** `@root.order`, `@root.business`, `@root.share` and the custom resources without rules used to hold
    every item. Now they are empty until rules open them. An encrypted global is never in `@root.global`; an extension
    reads it on the server (`cache/get-resource`).
  - Which items a member reads is evaluated once per member and resource. It is kept until the items of the
    resource change, or those of a resource its rules lead through.
  - Relations the cache resolved to objects (e.g. the members of a collection) are not filtered.
  - Hooks in listeners and endpoints (`cache/get-resource`) keep reading everything, as do the contexts of api keys
    and backend users.
- **Listeners:** An extension opts in with `"member_access": { "enforce": true }` in its `config.json`. Its listeners
  then run as the member of the session (`scripts/member-access/enforce.ts`):
  - `shared/create`, `shared/update`, `shared/patch` and `shared/delete` are checked with the rules and validators of
    the member api, only on the fields a write changes. A guest writes nothing.
  - `cache/get-resource` and `cache/get-resource-by-key` return what the member reads.
  - `{ as: "system" }` on one of these hooks, or `utility.memberAccess.asSystem(callback)` for reads and writes,
    passes the rules. The event records `data.as: "system"`.
  - What a hook does along the way (a cascade of `on_delete`, the update of a patch) runs as the system.
  - Off by default, so the listeners of other extensions work as before. Endpoints of extensions
    (`utility.api.register`) and other hooks (`member/update`, media, tokens) are not checked.
- **Routes for member tokens:**
  - items: `GET`/`POST /api/<code>`, `GET`/`PATCH`/`DELETE /api/<code>/<uuid>`
  - media: `POST`/`DELETE /api/<code>/<uuid>/media/<type>`
  - `GET /api/changes` (changes since a cursor, with count and hash of the uuids per resource)
  - `POST /api/batch`
  - devices: `GET`/`DELETE /api/member/<uuid>/device…`
- **For api keys:** `PATCH /api/<code>/<uuid>` (permission `update`) changes the given fields only (hook
  `shared/patch`).
- **On delete:** A relation field may say what happens when the item it points at is deleted: `on_delete: "cascade"`
  deletes the item along, `"nullify"` takes the reference out, `"restrict"` refuses the delete. Without it nothing
  happens, as before.
- **Public:** `GET /api/status/instance` names the versions of hubsome and the api, the name, languages, ways to sign
  in and the parts of the extensions (`utility.api.info`).

The full description is in the repository of the iOS app of Open Cuisine (`docs/app-api.md`).

## Database updates

On start, hubsome creates the core tables and columns that an update added, such as `voucher_redemption`
or `voucher.usage_limit`. Existing data stays unchanged. A new column that is required and has no default
is left out. It also drops the columns an update gave up, listed in `columnDropped` of the table definition
(`app/src/scripts/database/<table>/setup.ts`, e.g. `config` of `member`), from the table and every resource built on
it. Whether a column may go is decided as by `database:sanitize`: a column a field still uses stays. Only these are
dropped on start, so an older version never drops the columns of a newer one. A column an update renamed is listed in
`columnRenamed` (`{ old: new }`, e.g. `active` to `published` of `article`) and renamed with its data in the table and
every resource built on it - by `database:prepare` and `database:sanitize` alike, before the columns are synced.
`npm run database:check` lists every other change, and `npm run database:sanitize` applies them.

A column taken out of a table definition must be listed in `columnDropped` of that definition. Otherwise it stays
with its data on every instance that only starts with `database:prepare` - and, as the rows are read as a whole, it
is delivered as well, e.g. by the API. On start, `database:prepare` warns about every column that no definition names
(and that `database:sanitize` would drop), without dropping it.

## Two-factor authentication

A signin with a password can ask for the code of an authenticator app (TOTP, RFC 6238: SHA-1, 6 digits, 30
seconds). It covers every account that signs in with a password: users, members and the members of resources on
the member template. The signin link, its code and passkeys stay as they are.

- **Storage:** the table `two_factor`, one row per account. The secret is encrypted (`scripts/shared/password.ts`),
  the 10 recovery codes are stored as SHA-256 hashes. A code is taken once only: its time step is kept, and a recovery
  code is gone after use.
- **Setup:** `two_factor/setup-start(resource, uuid, email)` answers the key, the `otpauth://` address and a QR code
  (`render/barcode` with the type `QR`, as an svg data url). `two_factor/setup-confirm(resource, uuid, code)` switches
  it on with the first code and answers the recovery codes, the only time they are shown.
- **Signin:** once the password of such an account fit, `session/signin/validate` throws a `StatusError` 401 with the
  reason `two_factor_required` and `data.challenge`. `session/signin/two-factor(challenge, code, sessionId)` takes the
  code (or a recovery code) and answers the account for `session/signin/execute`. The challenge is a hashed token of
  the type `two_factor` that belongs to the session, lasts 5 minutes and allows 5 wrong codes.
- **Limits:** `signin.two_factor` in `app/src/config.ts`. Codes count against the account as well.
- **Other hooks:** `two_factor/status`, `two_factor/verify`, `two_factor/recovery-regenerate`, `two_factor/remove`.
  `shared/verify-password(resource, uuid, password, sessionId)` checks the current password of somebody signed in
  without answering an account. Removing a password removes the second factor as well.
- **Backend:**
  - A user sets the password and the second factor on their own account (`me`, tab Security).
  - The signin of the backend takes an optional password and then the code.
  - The edit views of users, members and resources on the member template show whether it is on, and reset it
    (listener `two-factor/reset`).
  - The history of the account notes `two_factor/enable` and `two_factor/disable`.

## Policies

A policy grants access to the members, businesses or memberships it lists. It guards the pages, posts and
files it is linked to, and the pages and posts of the collections it is linked to (`policy/verify`).

- Only active policies count. Access is granted if any of them applies.
- A page guarded by a policy is left out of the public context. A signed-in member gets the pages and
  posts the policies open for them (`page`, `post` and `session.member.page`).
- A visitor who is not signed in is sent to the signin for a `restricted` page with a policy; everyone
  else who does not pass gets 403.

