# System Setup

## Packages required for PDF generation

`apt install libasound2t64 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libdrm2 libexpat1 libgbm1 libglib2.0-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libudev1 libuuid1 libx11-6 libx11-xcb1 libxcb-dri3-0 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxkbcommon0 libxrandr2 libxrender1 libxshmfence1 libxss1 libxtst6`

## Docker

`compose.yml` runs hubsome with the default theme and its own postgres database:

```sh
git submodule update --init   # the default theme
docker compose up -d --build
```

Then open https://localhost:3000 (self-signed certificate) and complete the setup under `/@hubsome`.

- Configuration via the shell or a `.env` file next to `compose.yml`: `APP_URL`, `APP_NAME`, `APP_TIMEZONE`, `APP_PORT_HTTPS`, `APP_PORT_HTTP`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD` (set your own before the first start), `LOG_LEVEL`, `EVENT_RETENTION_DAYS`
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

Register the webhook route yourself in an extension with `http.register`. It has to be reachable without
signin.

## Database updates

On start, hubsome creates the core tables and columns that an update added, such as `voucher_redemption`
or `voucher.usage_limit`. Existing data stays unchanged. A new column that is required and has no default
is left out. `npm run database:check` lists it and any other changes, and `npm run database:sanitize`
applies them.

## Policies

A policy grants access to the members, businesses or memberships it lists. It guards the pages, posts and
files it is linked to, and the pages and posts of the collections it is linked to (`policy/verify`).

- Only active policies count. Access is granted if any of them applies.
- A page guarded by a policy is left out of the public context. A signed-in member gets the pages and
  posts the policies open for them (`page`, `post` and `session.member.page`).
- A visitor who is not signed in is sent to the signin for a `restricted` page with a policy; everyone
  else who does not pass gets 403.

