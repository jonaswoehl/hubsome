# Commerce

Articles, carts, orders, payments, subscriptions, vouchers and promotions in hubsome. This document is for
administrators who work with them in the backend and for developers of themes and extensions who build a shop on
them: the markup and the listeners of a theme, the hooks and the events of an extension. Every field, hook and event
of the commerce resources is listed in [resources.md](resources.md#commerce).

What commerce in hubsome is today, and what it is not yet: the catalog (articles with prices, tax rates, units and
variants), carts, payments through PayPal and Stripe and subscriptions work. Orders are created by payments and by
extensions, and read in the backend - there is no order editing, no invoice, no shipping and no discount in the checkout
yet. The stock of an article can be kept: a sale reduces it, without stock it can not be bought, see [Stock](#stock). Vouchers are validated and redeemed by hubsome, applying the discount to a price is the
job of a theme or an extension. Promotions are for display. Commerce sends no emails.

## Contents

- [Articles](#articles)
- [Carts](#carts)
- [Orders](#orders)
- [Payment methods](#payment-methods)
- [Paying with PayPal](#paying-with-paypal)
- [Paying with Stripe](#paying-with-stripe)
- [Subscriptions](#subscriptions)
- [The payment webhook](#the-payment-webhook)
- [Vouchers](#vouchers)
- [Promotions](#promotions)
- [Events for extensions](#events-for-extensions)
- [Settings](#settings)

## Articles

An `article` is what is sold: a product, a service, a membership. The backend edits them under Articles, a theme
reads them as `@root.article` (the published ones whose policy lets the reader in, see
[themes.md](themes.md#resources)), the API serves them as `/api/article` (see [api.md](api.md)).

| Field | What it is |
|---|---|
| `reference_number` | The item number. `GET /api/article/<reference_number>` finds an article by it as well |
| `name` | Translated |
| `slug`, `page_uuid`, `sitemap_exclude` | The address of the article: its own slug, or a page it belongs to |
| `published` | Only published articles reach a theme and the member API |
| `description` | Blocks of the editor, translated |
| `price_sales` | The sales price, **net**. Every gross amount in hubsome is this price plus the tax rate of the article |
| `price_cost` | The cost price, net. Used for the margin of carts and orders only |
| `stock` | The stock. Reduced by every sale if `stock_managed` is on, otherwise only shown. See [Stock](#stock) |
| `stock_managed` | The stock is kept: a sale reduces it, without stock the article can not be bought. On for a new article, off for the articles from before |
| `sold_out_manual` | Sold out by hand - the article can not be bought, whatever its stock |
| `sold_out`, `purchasable`, `stock_available` | Made when read, not written - see [Stock](#stock) |
| `currency_uuid` | The currency of the article, informative. The checkout does not use it, see [Currencies and countries](#currencies-and-countries) |
| `unit_uuid` | The unit (kg, piece, …) |
| `tax_rate_uuid` | The tax rate, "VAT" in the backend |
| `vendor_uuid` | The manufacturer, a `business` |
| `child` | The variants of the article |
| tags, custom fields | As every resource: internal and external tags, and the fields of the resource `article` |

### Prices and tax

Prices are net. The gross price of an article is `price_sales * (1 + tax_rate.rate / 100)`, rounded to cents (half a cent up). One
tax rate per article, no tax by country of the buyer. A new instance comes with three tax rates, 0, 7 and 19 percent
(named in English), and units for weight (kg), quantity (pc.) and volume (l); both are edited in the backend under
Tax rates and Units. The name of a tax rate is unique.

### Variants and inheritance

"Item has variants" links other articles as variants (`child`). A variant belongs to one parent; the parent of a
variant is shown in its edit view. With the setting `setting.core.article.relationship.parent` switched on (`inherit`
and `overwrite`, both on by default), a variant takes over every field it leaves empty from its parent: the
description and the editor and JSON fields as a whole, everything else value by value. The item number, the variants
and the version flag are never inherited. The API serves the variants of an article along with it.

Not yet: there is no screen and no API section for this setting; it keeps its default unless an extension changes it.

Duplicate (in the list of articles) copies an article without its variants, with stock 0 and unpublished. Whether
the stock is kept is taken over, a mark as sold out is not.

### Stock

An article with `stock_managed` keeps its stock: every order reduces it by the amount of its line, and an article
without enough stock can not be bought. An article with `sold_out_manual` can never be bought, whatever its stock.
Every other article can be bought without a limit, its stock is only shown (donations, digital goods, services). A
variant keeps a stock of its own - the one of the row that is sold, it is not shared with its parent.

What a theme, the API and the MCP read with every article (made when it is read):

| Field | Value |
|---|---|
| `sold_out` | `sold_out_manual`, or `stock_managed` and less than one left |
| `purchasable` | `published` and not `sold_out` - whether it can be bought right now |
| `stock_available` | How many can be bought (whole units, never below 0), `null` without a limit |

```hbs
{{#if purchasable}}
    <button {{on "click" "@hubsome/cart/add-article" option-uuid=uuid option-identifier="shop"}}>{{localize "Add"}}</button>
    {{#if stock_available}}{{#has stock_available "<" 5}}<p>{{localize "Only {count} left" value-count=stock_available}}</p>{{/has}}{{/if}}
{{else}}
    <p>{{localize "Sold out"}}</p>
{{/if}}
```

Where the stock is checked and where it is reduced:

| Where | What happens |
|---|---|
| `cart/add-article`, `cart/set-article` | Checked with the amount the cart holds afterwards - a sold out article, one short of stock or an unknown one is not added |
| `paypal/create-order`, `stripe/create-checkout`, `subscription/start` | The whole cart (the article of a subscription) is checked before the buyer is sent to pay |
| PayPal, on approval | The stock is reduced **before** the capture. An article sold out in the meantime stops the capture - the buyer does not pay. A capture that fails gives the stock back |
| `order/create-from-cart`, `order/create` | Reduced in one transaction, the rows locked - two buyers can not both get the last one. An article that can not be bought stops the order |
| Stripe webhook, renewal of a subscription | Paid before hubsome could check: the stock is reduced anyway and may become negative. The order is marked `stock_oversold` and records `order.oversold` |
| `order/cancel` | Gives back exactly what the order took (`stock_change`), once |

An article that can not be bought fails with a `StatusError` 409, `reason` `sold_out`, `insufficient_stock` or
`not_found` (an unknown article),
`data` `{ article_uuid, stock_available }`. The listener `@hubsome/cart/add-article` sets the temporary value
`cart_error` instead (`{ code, article_uuid, stock_available }`, cleared by the next article added), the checkouts
of PayPal and Stripe fire the client event `checkout-error` (see [themes.md](themes.md#events)).

Not yet: a reservation while a checkout of Stripe is open - between the start of the checkout and the payment an
other buyer may take the last unit, the order is then oversold. No history of the stock movements.

### Images

The images of an article are its media files: the Files card of its edit view. A theme reads them as
`file.media.custom` of the article, see the `{{media}}` helper in [helpers.md](helpers.md).

### Currencies and countries

- Currencies: `eur` (Euro, €) and `usd` (Dollar, $) exist on a new instance. Settings → Currencies lists, creates,
  edits and deletes them: a name (unique, at most 50 characters), the ISO code (three letters, unique, stored in lower
  case) and a symbol (at most 5 characters). A currency an article or a country still uses can not be deleted. The
  hooks are `currency/create`, `currency/update` and `currency/delete`; the API reads them (`GET /api/currency`).
- Countries: every country with its ISO codes, seeded with English names, edited in the backend under Countries. A
  country may carry a currency (`currency_uuid`), chosen in its edit view ("No currency" removes it), through the API
  (`PATCH /api/country/<uuid>`) or by an extension (`country/update`).
- The currency of a cart comes from the business of the brand (Settings → Core → Business, setting
  `setting.core.brand.business.uuid`): the country of that business, then the currency of that country. A business
  without a country gives a cart without a currency. A country without a currency makes every cart of the instance
  fail to load - give it one.
- PayPal always charges in EUR. Stripe charges in the `currency` of its payment method.

## Carts

A `cart` belongs to an owner - a `guest`, a `member` or a custom resource built on the member template - and has an
`identifier` (required, e.g. `shop`, `paypal`, `stripe`). An owner may have several carts, one per identifier. Its
items are articles with a snapshot (`amount`, `comment`, `price_sales`); lines of the same article, comment and price
are grouped.

A cart in a template:

```hbs
{{#foreach session.member.cart}}
    {{identifier}}: {{total.amount}} items, {{total.net.price_sales}} net, {{total.gross.price_sales}} gross {{currency.symbol}}
    {{#foreach article}}
        {{name}} x {{amount}} = {{total.net.price_sales}} (tax {{tax_rate.rate}} %)
    {{/foreach}}
{{/foreach}}
```

- `session.member.cart` and `session.guest.cart` hold the carts of the visitor, a list. `@root.cart` holds carts
  only through member access rules (see [member-access.md](member-access.md)).
- `total`: `amount` (units), `net.price_sales`, `net.price_cost`, `net.marge` (sales minus cost, an amount),
  `gross.price_sales`, all rounded to cents. The gross total adds the tax of each line by its rate and rounds once.
  `total` of a line covers all its units; its gross is rounded to cents.
- `currency`: see [Currencies and countries](#currencies-and-countries).

### The listener of a theme

```hbs
<button {{on "click" "@hubsome/cart/add-article" option-uuid=uuid option-identifier="shop"}}>{{localize "Add"}}</button>
```

`@hubsome/cart/add-article` adds one unit of the article `option-uuid` to the cart `option-identifier` of the
visitor and refreshes the page. There is no quantity: one click, one unit. `@hubsome/cart/remove-article` exists but
does nothing yet. A theme that needs more (quantities, removing, a comment) brings a listener of its own that calls
the hooks below through an extension.

Known limitation: the cart is looked up, not created. An owner without a cart of that identifier gets an error
instead of a new cart. Until then an extension creates it with `cart/create`, always with an `identifier`. The same
applies to the article buttons of PayPal (`paypal`) and Stripe (`stripe`).

### Hooks for extensions

| Hook | What it does |
|---|---|
| `cart/create({ resource, resource_uuid, identifier })` | A cart. `identifier` is required |
| `cart/initialize(resource, resourceUuid, identifier?)` | The cart of an owner. Meant to create one when there is none - today it fails then, see above |
| `cart/get(uuid)`, `cart/get-by-owner(resource, resourceUuid, identifier?)` | A cart with its lines and totals. Both throw when there is none |
| `cart/add-article(cartUuid, articleUuid)` | One unit more of an article - fails (409) if it can not be bought once more, see [Stock](#stock) |
| `cart/delete-article(cartUuid, articleUuid)` | Removes the article from the cart, with every unit of it - `cart/set-article` sets a lower quantity |
| `cart/set-article(cartUuid, items \| null, { stock_check? })` | Replaces the lines: article uuids, or objects `{ uuid, amount?, comment?, price_sales? }` to set the amount, a comment or another price. Fails (409) if an article can not be bought in the amount, unless `stock_check` is false |
| `cart/clear(cartUuid)` | Empties the cart, keeps it |
| `cart/delete(cartUuid)`, `cart/delete-by-owner(resource, resourceUuid)` | Removes a cart, or all carts of an owner |
| `cart/checkout(cartUuid, order)` | The same as `order/create-from-cart` |

Carts record no events. The backend lists them under Carts (guests and members, with or without articles, by period)
and shows the lines of one; it does not edit them.

## Orders

An `order` is a sale: who ordered (`resource`, `resource_uuid`), the lines as they were at that moment, the
addresses, a status. Orders are created by:

- a one-time payment with PayPal (on capture) or Stripe (at the webhook), from the cart that was paid,
- every paid period of a subscription,
- an extension with `order/create` or `order/create-from-cart`.

Not yet: `POST /api/order` answers 501, the API reads orders only.

| Field | What it is |
|---|---|
| `reference_number` | The order number. A uuid unless the caller gives one - there is no sequence |
| `status` | `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `closed`, `cancelled` |
| `source` | `core`, `api` or `extension` |
| `shipment_*`, `invoice_*` | Street, street number, city, postal code, country of the two addresses |
| `drop_shipping` | A flag, stored only |
| `stock_change` | What the order took off the stock, `[{ uuid, amount }]` - `null` if it took nothing (from before the stock was kept, or no article with a kept stock) |
| `stock_oversold` | More was sold than was in stock - paid before hubsome could check (Stripe, a renewal) |
| `stock_released` | The stock was given back (cancelled) |
| `article` | The lines, each with its `snapshot` |
| `total` | `net.price_sales`, `gross.price_sales`, `tax` (a list of `{ rate, total }`), `amount` |
| `payment` | The payments of the order |

A line keeps a snapshot of the article as it was ordered: `amount`, `price_sales`, `price_cost`, the net totals,
`tax_rate` (the rate), `currency` (the ISO code), `name`, `reference_number`, `comment`. A later change of the
article does not change the order.

Orders hubsome creates itself are `confirmed`. Only a cancellation changes a status: there is no order editing in the
backend, there are no invoices, no PDFs and no shipping. The backend cancels an order with "Cancel order" in its
edit view - the stock comes back, the payment is not refunded (that is done at the provider). The backend lists orders under
Orders (filters: status, source, shipping country, period) and shows one with its lines, totals, tax per rate and
payments.

| Hook | What it does |
|---|---|
| `order/create(order, [articleUuid, …], options?)` | An order of these articles at their current prices, one unit each. `options` as for `order/create-from-cart`. Records `order.create` |
| `order/create-from-cart(cartUuid, order, options?)` | An order of the lines of a cart, then deletes the cart. `options.stock`: `reserve` (default, an article that can not be bought stops the order), `oversell` (paid already: reduced, never stopped, marked as oversold), `reserved` (the caller reduced it, `options.stock_change`). Known limitation: it records no `order.create` event - react to `payment.create` instead |
| `order/update(order, articles)` | Updates the order and its lines: article uuids (current prices) or article objects with a snapshot. Records `order.update` |
| `order/cancel(orderUuid, { updated_by? })` | Status `cancelled`, the stock the order took given back once. Records `order.cancel` |
| `article/stock/check([{ uuid, amount }])` | Throws the 409 above if an article can not be bought in the amount (a promise - await it). Reserves nothing |
| `article/stock/reserve([{ uuid, amount }], { allow_negative?, order_uuid? })` | Reduces the stock in one transaction, all or nothing. Returns `{ change, oversold }` |
| `article/stock/release(change, { order_uuid? })` | Gives back what `reserve` took |
| `payment/create(orderUuid, { payment_method_uuid, amount, config, created_by })` | A payment of an order. `config` holds `order_id`, `payer_id` and `payment_id` of the provider. Records `payment.create` |
| `payment/update`, `payment/delete` | Do nothing yet |

The backend lists payments under Payments (by method, by period, with the id at the provider). Not yet: the edit view
of a payment saves nothing.

## Payment methods

A `payment_method` is edited in the backend under Payment methods, or through the API with an administration key
(see [api.md](api.md)). Fields: `type`, `code` (unique, e.g. `paypal_default`, see [IDs](content.md#ids)), `name`, `description`, the
`business` it belongs to, `active` and the `config` of its type. An inactive method is not offered for new
subscriptions and is not the default Stripe method. A method that payments or subscriptions refer to can not be
deleted - deactivate it instead; deleting removes its subscription plans as well.

| Type | Config | What hubsome does with it |
|---|---|---|
| `invoice` | `payment_period` (14), `sconto` (0), `limit` (0) | Stored only. Not yet: no checkout, no invoice |
| `pre_payment` | - | Stored only |
| `cash` | - | Stored only |
| `paypal` | `client_id`, `client_secret` (encrypted), `sandbox` (on by default), `webhook_id`, `button` | One-time payments on the page, subscriptions, the webhook |
| `stripe` | `publishable_key`, `secret_key` (encrypted), `webhook_secret` (encrypted), `currency` (`eur`) | Stripe Checkout for carts and subscriptions, the webhook |

- PayPal: client id and secret of the app in the PayPal developer dashboard. `sandbox` picks the sandbox API and
  SDK. `webhook_id` is the id of the webhook registered there - without it every notification is rejected. The
  `button` style applies to every PayPal button of the theme: `layout` (`vertical`, `horizontal`), `color`
  (`gold`, `blue`, `silver`, `white`, `black`), `shape` (`rect`, `pill`), `label` (`paypal`, `checkout`, `buynow`,
  `pay`, `installment`), `tagline`.
- Stripe: `pk_test_…`/`pk_live_…` and `sk_…`/`rk_…` keys, test and live can not be mixed; the mode follows the keys.
  `webhook_secret` is the `whsec_…` signing secret of the endpoint in the Stripe dashboard. `currency` is a three
  letter ISO code. Stripe is talked to directly, there is nothing to install.
- Webhook: the edit view of a PayPal or Stripe method shows the address to register at the provider,
  `<root url>/payment-webhook/<uuid of the payment method>` (the root url is `setting.core.link.root.url`). Subscribe
  to these events there:
  - PayPal: `BILLING.SUBSCRIPTION.*` and `PAYMENT.SALE.COMPLETED`.
  - Stripe: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
    `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.

  See [The payment webhook](#the-payment-webhook) for what hubsome does with them.

## Paying with PayPal

A one-time payment of an article or a cart with the PayPal button on the page. The SDK is loaded once per page,
the buttons need it:

```hbs
{{paypal "script"}}
{{paypal "button_article" uuid=article.uuid}}
{{paypal "button_cart" uuid=cart.uuid}}
```

- `{{paypal "script"}}`: the SDK for orders. Optional `payment_method_uuid`; `intent="subscription"` loads the SDK
  for subscriptions instead, for buttons of your own.
- `button_article`, `button_cart`: optional `query_selector`, the id of the container. The buttons use the default
  PayPal method: the first payment method of type `paypal`, active or not.

```mermaid
sequenceDiagram
    participant B as Browser
    participant H as hubsome
    participant P as PayPal
    B->>H: click: create order (article or cart)
    H->>H: cart of the visitor (article: cart "paypal")
    H->>P: order in EUR, gross with tax
    P-->>H: order id
    H-->>B: order id
    B->>P: buyer approves
    P-->>B: approved
    B->>H: approved (order id, payer id)
    H->>P: capture
    P-->>H: shipping address
    H->>H: order confirmed from the cart, payment, cart deleted
```

What the theme gets: nothing on the page - the order and the payment are recorded, the page is neither refreshed nor
told. The theme reacts in PayPal's own `onApprove` only by writing its own button, an extension reacts to the event
`payment.create`.

Limitations:

- EUR only, the article prices are sent as EUR amounts.
- `button_article` adds one unit to the cart `paypal` of the visitor on every click; the cart has to exist, see
  [Carts](#carts). `button_cart` pays only a cart of the visitor.
- A capture PayPal refuses records nothing - the stock it took is given back. An article that can not be bought
  (stock) stops the button before the buyer pays and on approval before the capture; the button ends with an error,
  the theme gets the client event `checkout-error`.
- The address is taken from the shipping address of PayPal roughly: the street line lands in street and street
  number, the region in city.
- The order id is kept in the memory of the running instance between approval and capture; a restart in between
  loses the order.
- The webhook ignores one-time orders of PayPal; they are complete on capture.

## Paying with Stripe

The buyer pays on the Checkout page of Stripe and comes back. The order is created when Stripe reports the payment
at the webhook, not on the way back - a buyer may never take it. Without the webhook there is no order.

```hbs
{{stripe "button_article" uuid=article.uuid text=(localize "Buy now")}}
{{stripe "button_cart" uuid=cart.uuid}}
```

- Optional: `text` ("Pay with Stripe"), `class` (`stripe-checkout`), `payment_method_uuid` (the first active Stripe
  method by default), `error_text` (shown when the checkout could not be created).
- The runtime of hubsome handles the click, so the buttons work in `{{#api}}` blocks and after a refresh.

```mermaid
sequenceDiagram
    participant B as Browser
    participant H as hubsome
    participant S as Stripe
    B->>H: click: checkout (article or cart, path of the page)
    H->>H: cart of the visitor (article: cart "stripe" with this article)
    H->>S: Checkout session, gross line items, billing address required
    S-->>H: checkout url
    H-->>B: checkout url
    B->>S: buyer pays
    S-->>B: back to the page with ?checkout=success&checkout_id=… or ?checkout=cancel
    S->>H: webhook checkout.session.completed
    H->>H: order confirmed from the cart, payment, cart deleted
```

- The return address is the path of the page the button was on, at the root url of the instance, with
  `?checkout=success&checkout_id=<id>` or `?checkout=cancel`. The query of the page is not kept. The theme reads
  `checkout` from the request (see [themes.md](themes.md#page-and-request)) to show a message.
- The billing address Stripe collected becomes the shipment and the invoice address of the order.
- The payment records the checkout as `order_id` and the payment intent as `payment_id`; a notification sent twice
  records one payment.

Limitations:

- `button_article` sets the cart `stripe` of the visitor to this one article; the cart has to exist, see
  [Carts](#carts). `button_cart` pays only a cart of the visitor.
- The order is made of the cart as it is when the webhook arrives. A cart changed or deleted in between changes the
  order, or fails it (then Stripe retries).
- The page learns of the payment only through its own refresh; `?checkout=success` means the buyer came back, not
  that the order exists yet.

Hooks of the Stripe method, for extensions:

| Hook | What it does |
|---|---|
| `payment_method/stripe/create-checkout(cartUuid, { success_url, cancel_url, payment_method_uuid? })` | A checkout of a cart, returns `{ id, url }` |
| `payment_method/stripe/create-price(articleUuid, { interval_unit?, interval_count?, name? })` | A product and a recurring price from an article, its gross price each period |
| `payment_method/stripe/create-subscription-checkout({ price_id, reference, success_url, cancel_url, customer_email? })` | A checkout of a subscription |
| `payment_method/stripe/get-subscription(id)`, `payment_method/stripe/cancel-subscription(id, { immediately? })`, `payment_method/stripe/get-checkout(id)` | Read a subscription or a checkout, cancel at the end of the period or right away |
| `payment_method/stripe/verify-webhook({ headers, body })` | Checks the signature of a notification (needs the exact bytes of the body, within 5 minutes) and returns its event |

And of the PayPal method:

| Hook | What it does |
|---|---|
| `payment_method/paypal/create-order(cartUuid, paymentMethodUuid?)` | An order at PayPal for a cart, returns its id |
| `payment_method/paypal/get-order-confirmation(orderId)` | Captures an approved order |
| `payment_method/paypal/get-script-tag(paymentMethodUuid?, { intent? })` | The script tag of the SDK, what `{{paypal "script"}}` renders |
| `payment_method/paypal/create-plan(articleUuid, { interval_unit?, interval_count?, name? })` | A product and a billing plan from an article: its gross price each period, tax included. A plan keeps its price for good, so a new price needs a new plan |
| `payment_method/paypal/get-subscription-button-tag(options)` | The HTML of a subscription button, what `{{paypal "button_subscription"}}` renders |
| `payment_method/paypal/get-subscription(id)`, `payment_method/paypal/cancel-subscription(id, reason)` | Read or cancel a subscription |
| `payment_method/paypal/verify-webhook({ headers, body })` | Checks a notification with PayPal and returns its event. Needs the `webhook_id` of the payment method |

## Subscriptions

A `subscription` is a recurring payment of an article by a subscriber (a member, or a custom resource on the member
template), the same for every provider: PayPal and Stripe today. hubsome follows it through the webhook of its
payment method and records every paid period as an order with a payment. What a subscription unlocks is up to the
theme: it reads the subscriptions of the member.

- `status`: `pending` (started, not approved), `active`, `cancelled` (no further payments, usable until
  `paid_until`), `suspended` (a payment failed) or `expired`.
- `paid_until`: the end of the paid period. It is never shortened by the provider - PayPal reports no next billing
  for a cancelled subscription, hubsome keeps what was paid.
- `external_id`: the id at the provider. `config` keeps `plan_id`, `customer_id` and, with Stripe, `checkout_id`.
- A subscription is usable when it is `active`, or `cancelled` with `paid_until` in the future.

### Plans

The plan (PayPal) or price (Stripe) of an article at a payment method is created at the provider on first use and
kept as a `subscription_plan`: the gross price of the article each period, tax included, by default every month
(`interval_unit` `day`, `week`, `month` or `year`, `interval_count`). A provider keeps a price for good, so a new
gross price of the article, another interval or another account of the payment method (sandbox to live, test to
live) creates a new plan. Running subscriptions stay on their plan.

### Lifecycle

```mermaid
flowchart LR
    start([subscription/start]) --> pending
    pending -->|approved at the provider,<br/>webhook or subscription/confirm| active
    active -->|a payment failed| suspended
    suspended -->|paid again| active
    active -->|subscription/cancel| cancelled
    cancelled -->|paid_until passed,<br/>provider ends it| expired
    active -->|cancel immediately,<br/>provider ends it| expired
```

Every paid period (the first one included) becomes an order of the article, `confirmed`, with a payment that names
the subscription (`order_id`), the payer and the payment of the provider (`payment_id`). A payment is recorded once,
even when the provider reports it twice. `order.create` and `payment.create` are recorded for each.

### Hooks

| Hook | What it does |
|---|---|
| `subscription/start({ article_uuid, payment_method_uuid, resource, resource_uuid, interval_unit?, interval_count?, name?, success_url?, cancel_url?, customer_email?, created_by? })` | Records a `pending` subscription and returns `{ subscription, checkout }`. `checkout` is how it is approved: `{ provider: "paypal", plan_id, custom_id }` for the PayPal button, or `{ provider: "stripe", id, url }` to send the subscriber to - Stripe needs `success_url` and `cancel_url`. A pending one of the same subscriber, article and method is used again. The method has to be active |
| `subscription/confirm(uuid, id?)` | Takes over an approved subscription without waiting for the webhook: `id` is the subscription id of the PayPal button, or the checkout of Stripe (left out, the one `subscription/start` created). The subscription at the provider has to carry the uuid of this one |
| `subscription/sync(uuid)` | Reads the current state from the provider: status, `paid_until`, the id |
| `subscription/cancel(uuid, { immediately?, reason? })` | Cancels at the provider: `cancelled` until `paid_until`, or `expired` right away (`immediately`, Stripe). One that never reached the provider just expires |
| `subscription/get(uuid)`, `subscription/get-by-resource(resource, resourceUuid, articleUuid?)` | Read from the cache, newest first |
| `subscription/ensure-plan(articleUuid, paymentMethodUuid, { interval_unit?, interval_count?, name? })` | The plan or price of an article at a provider, created when needed |
| `subscription/handle-webhook(paymentMethodUuid, { headers, body })` | What the payment webhook calls, see below |
| `subscription/create`, `subscription/update`, `subscription/delete` | The plain records. They record `subscription.create` … Deleting removes the record in hubsome only - the provider keeps the subscription, cancel it first; its orders and payments stay |

### In a theme

A signed in member finds their own subscriptions as `session.member.subscription` (a list, never those of other
members):

```hbs
{{#foreach session.member.subscription}}
    {{#has status "===" "active"}}{{article.name}} until {{paid_until}}{{/has}}
{{/foreach}}
```

With Stripe, the button does everything: it starts the subscription for the signed in member and sends them to
Stripe. A guest gets an error. Optional `text`, `class`, `payment_method_uuid` (the first active Stripe method by
default), `error_text`. The email of the member is prefilled at Stripe. Back on the page the subscription is still
`pending` until the webhook arrives - a `subscription.update` event follows.

```hbs
{{stripe "button_subscription" article_uuid=article.uuid text=(localize "Subscribe")}}
```

With PayPal, the theme needs the `checkout` of `subscription/start` (an extension calls it and hands `plan_id` and
`custom_id` to the page) and a listener that confirms the approval:

```hbs
{{paypal "button_subscription" plan_id=checkout.plan_id custom_id=checkout.custom_id listener="membership/activate"
    error_text=(localize "PayPal could not be loaded.")}}
```

- The button needs no `{{paypal "script"}}`: the runtime of hubsome loads the SDK for subscriptions in a namespace of
  its own, so an SDK for orders can be on the same page. It also works in `{{#api}}` blocks and after a refresh.
- `listener` is required: once the subscription is approved, the listener of the theme is triggered with the id of
  the subscription at PayPal in the input `subscription_id` (`getValueFromTarget("subscription_id", target)`). The
  listener calls `subscription/confirm(uuid, subscription_id)` with the uuid of the subscription in hubsome -
  `custom_id` is that uuid, `payment_method/paypal/get-subscription(subscription_id)` returns it as `custom_id`,
  and `subscription/get-by-resource` finds the pending one of the member. `option-*` values of the helper call do not
  reach the listener.
- Optional: `payment_method_uuid`, `query_selector` (the id of the container), `layout`, `color`, `shape`, `label`
  (`subscribe` by default). Otherwise the button style of the payment method applies.

### In the backend

Subscriptions lists them (by status, article, payment method, period) and shows one with the subscriber, the
article, the ids at the provider and its payments. Actions: read the state from the provider, cancel at the
provider, change status and `paid_until` by hand (hubsome only - the next notification of the provider takes its
state over again), delete the record. "Link" takes over a subscription that already exists at the provider by its
id for a member, then reads its state.

## The payment webhook

`POST /payment-webhook/<uuid of the payment method>` is the address a provider sends its notifications to, one per
payment method. The route is public and runs ahead of the session. A notification proves itself first (the
signature of Stripe, a check with PayPal using the `webhook_id`), then the subscriptions it names are read from the
provider anew rather than trusting the notification - so notifications that arrive twice or out of order do no harm.

| Answer | When |
|---|---|
| 200 `{ result: [...] }` | Applied. The list says what each part led to, e.g. `subscription <uuid> active`, `payment <id> recorded`, `ignored: <reason>` |
| 400 | The notification is not genuine, the method has no webhook id or secret, or is of a type without a webhook. Sending it again would not help |
| 404 | The uuid is malformed |
| 503 | hubsome is starting - the provider sends it again |
| 500 | Applying it failed - the provider sends it again |

What is handled:

| Provider | Event | Effect |
|---|---|---|
| PayPal | `BILLING.SUBSCRIPTION.*` | The subscription is read anew |
| PayPal | `PAYMENT.SALE.COMPLETED` of a subscription | An order and a payment of the period, then the subscription is read anew |
| PayPal | anything else | Ignored (one-time orders are complete on capture) |
| Stripe | `checkout.session.completed`, `checkout.session.async_payment_succeeded` | A paid checkout of a cart becomes its order and payment; a subscription checkout links the subscription and reads it |
| Stripe | `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed` | The subscription is read anew |
| Stripe | `invoice.paid`, `invoice.payment_succeeded` | An order and a payment of the period, then the subscription is read anew |
| Stripe | `invoice.payment_failed` | The subscription is read anew (it turns `suspended`) |
| Stripe | anything else | Ignored |

A subscription that hubsome does not know (created at the provider by hand, or by another system on the same
account) is ignored. Link it in the backend to have it followed.

## Vouchers

A `voucher` is a code with a discount, edited in the backend under Vouchers. hubsome validates and redeems codes
and keeps the redemptions; it does not apply the discount anywhere by itself. Not yet: vouchers are not connected to
carts, orders, PayPal or Stripe. A theme or an extension checks the code (`voucher/validate`), computes the price
(`voucher/calculate`) and records the use (`voucher/redeem`) - with the amount it charges on its own.

| Field | What it is |
|---|---|
| `code` | Unique regardless of case, stored as typed without blanks around it |
| `type`, `value` | `percentage`: `value` percent off. `fixed`: `value` off. `free`: the whole amount off, `value` ignored |
| `active` | Inactive vouchers are rejected |
| `start_at`, `end_at` | Before the start a code is `voucher_not_started`, after the end `voucher_expired`. Empty: no limit |
| `usage_limit` | Redemptions by everyone together, empty for unlimited. Every owner can redeem a code once |
| `duration` | `once` (the first payment only) or `forever` (every payment, also of a subscription). Not yet: stored and shown, nothing enforces it |
| `article` | The articles it applies to. Without one, every article |
| `description` | An internal note |

Vouchers are in the cache and in the API (`/api/voucher`, see [api.md](api.md)). They reach a template only through
member access rules (see [member-access.md](member-access.md)), so a code never shows up in a page by accident.

| Hook | What it does |
|---|---|
| `voucher/create`, `voucher/update`, `voucher/delete` | Manage vouchers. These record events (`voucher.create` …) |
| `voucher/get(uuid)`, `voucher/list()` | One voucher, or all of them with their `usage_count` |
| `voucher/validate(code, { article_uuid?, resource?, resource_uuid? })` | Checks a code now. Returns `{ voucher, usage_count, usage_left }` or throws a code: `voucher_not_found`, `voucher_inactive`, `voucher_not_started`, `voucher_expired`, `voucher_exhausted`, `voucher_article_mismatch`, `voucher_already_redeemed` |
| `voucher/redeem(code, { resource, resource_uuid, article_uuid?, order_uuid? })` | Validates and records the redemption. The usage limit holds even when redemptions run at the same time. Records the event `voucher.redeem` |
| `voucher/get-redemptions(voucherUuid \| { resource, resource_uuid })` | The redemptions of a voucher, or of one owner |
| `voucher/calculate(voucher, amount)` | The amount left once the voucher is applied, never below 0, rounded to cents (half a cent up) |

The hooks take the articles as uuids (`article: [uuid, …]`; empty or `null` for every article, left out to keep
them) and return the articles.

## Promotions

A `promotion` is content: a title, a description and terms (blocks of the editor, served with their HTML), a cover
image, a period (`start_at`, `end_at`), linked articles, tags and vouchers. Published promotions reach a theme as
`@root.promotion` and the API as `/api/promotion`. Display only: hubsome changes no price and does not limit a
promotion by its period - only `published` does. The theme shows the period and the linked articles and vouchers as
it sees fit.

## Events for extensions

An extension reacts to what hubsome records, the same events and patterns as the outgoing webhooks, in its `init`
(see [themes.md](extensions.md#events-for-extensions)):

```ts
utility.event.on("order.*", async function (event) {
    // event.resource_uuid, event.data …
});
utility.event.on("payment.create", handler);
```

| Resource | Events | Recorded by |
|---|---|---|
| `article` | `article.create`, `article.update`, `article.delete`, `article.media.create`, `article.media.delete`, `article.stock`, `article.sold_out` | The hooks, the backend, the API; media when a file of the article is added or removed. `stock` on every change of the stock by a sale or a cancellation (`amount`, `stock`, `order_uuid` - set for a cancellation, `null` for a sale: its stock is reserved before the order exists), `sold_out` when the last unit was sold |
| `order` | `order.create`, `order.update`, `order.cancel`, `order.oversold` | `order/create` and `order/update` - not `order/create-from-cart`, so not the one-time orders of PayPal and Stripe. `cancel` by `order/cancel`, `oversold` when a paid order took more than was in stock (`article_uuid`: the articles) |
| `payment` | `payment.create` | Every payment: one-time, subscription period |
| `payment_method` | `payment_method.create`, `payment_method.update`, `payment_method.delete` | |
| `subscription` | `subscription.create`, `subscription.update`, `subscription.delete` | `update` on every change of status, `paid_until` or ids - from the webhook, `sync`, `confirm`, `cancel` and the backend |
| `voucher` | `voucher.create`, `voucher.update`, `voucher.delete`, `voucher.redeem` | `redeem` carries `resource`, `resource_uuid` and `order_uuid` in its data |
| `promotion`, `tax_rate`, `unit`, `country` | `<resource>.create`, `.update`, `.delete` | |

Carts record no events. A handler runs after the event was recorded, in the background; it is not retried.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `setting.core.article.relationship.parent.inherit` | `true` | Variants inherit from their parent, together with `overwrite` |
| `setting.core.article.relationship.parent.overwrite` | `true` | Fields a variant leaves empty are filled from the parent. Both on: inheritance; otherwise none. No backend screen, no API section yet |
| `setting.core.brand.business.uuid` | - | Settings → Core → Business. Its country gives the currency of every cart |
| `setting.core.link.root.url` | - | Settings → Core → Root URL. The host of the payment webhook address and of the return addresses of Stripe |
| `setting.core.api.extend.article` | - | The data extensions add to an article in the API, see [api.md](api.md) |
