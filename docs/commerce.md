# Commerce

Articles, carts, orders, payments, subscriptions, vouchers and promotions in hubsome. This document is for
administrators who work with them in the backend and for developers of themes and extensions who build a shop on
them: the markup and the listeners of a theme, the hooks and the events of an extension. Every field, hook and event
of the commerce resources is listed in [resources.md](resources.md#commerce).

What commerce in hubsome is today, and what it is not yet: the catalog (articles with prices, tax rates, units and
variants), carts with quantities and a voucher, a checkout without a provider (invoice, pre-payment, cash), payments
through PayPal and Stripe and subscriptions work - a theme builds a whole shop with the listeners of hubsome, without
an extension (the default theme shows one, see [A shop in a theme](#a-shop-in-a-theme)). Orders get numbers of their
own, a status the backend changes, mails to the buyer and invoices as a PDF. The stock of an article can be kept: a sale
reduces it, without stock it can not be bought, see [Stock](#stock). Not yet: electronic invoices (XRechnung, ZUGFeRD),
shipping, editing the lines of an order. Promotions are for display.

## Contents

- [Articles](#articles)
- [Carts](#carts)
- [Vouchers in the cart](#vouchers-in-the-cart)
- [Checkout without a provider](#checkout-without-a-provider)
- [A shop in a theme](#a-shop-in-a-theme)
- [Orders](#orders)
- [Invoices](#invoices)
- [Order mails](#order-mails)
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

The switch is in Settings → System → Shop → "Variants" (both flags together), or `PATCH /api/setting/article` with
`{ relationship: { parent: { inherit, overwrite } } }`. A change rebuilds the articles in the cache at once.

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
`cart_error` instead (`{ code, article_uuid, stock_available }`, cleared by the next article added, as with
`@hubsome/cart/set-amount`), the checkouts
of PayPal and Stripe fire the client event `checkout-error` (see [themes.md](themes.md#events)).

**While a checkout of Stripe is open** its stock is reserved: it is taken off the articles when the checkout starts, so nobody
else buys the last unit meanwhile. The checkout stays open for 31 minutes. The stock

- goes into the order when the payment arrives,
- comes back when the checkout expires or its payment fails (`checkout.session.expired`,
  `checkout.session.async_payment_failed` - or on its own ten minutes after the end, without a notification),
- comes back when the buyer returns and changes the cart, enters a voucher, pays another way or starts a new checkout. The
  old checkout is ended at Stripe then, so it can not be paid anymore. A cart whose checkout was completed is not
  changed until its order is made (a moment later, at the webhook): the hooks throw 409 `checkout_paid`.

The checkouts of a cart start one at a time, on every instance - a second one waits for the first and then ends it.

A payment that takes days (a direct debit) makes its order as soon as the checkout is completed: `pending`, with the
stock, and the cart is free again. When the money arrives, the payment is recorded and the order turns `confirmed` (mail
`order_updated`, the invoice if it is made automatically); when the payment fails, the order is cancelled and its stock
comes back. A checkout that costs nothing (a voucher took off everything) becomes a `confirmed` order with a payment of
0. A payment that arrives after the stock went back still becomes an order, marked as oversold if the stock is gone.

Not yet: a history of the stock movements.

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
`identifier` (e.g. `shop`, `paypal`, `stripe`). An owner may have several carts, one per identifier. Its items are
articles with a snapshot (`amount`, `comment`, `price_sales`); lines of the same article, comment and price are
grouped. A cart is created the first time the owner needs it - the first article added, the first voucher entered,
the first click on a button of PayPal or Stripe; `shop` is the cart of a listener that names none.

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
  `gross.price_sales`, all rounded to cents - what is paid, after the voucher. The gross total adds the tax of each
  line by its rate and rounds once. `total.subtotal` (`net.price_sales`, `gross.price_sales`) is the same before
  the voucher, `total.discount` (`net`, `gross`) what the voucher takes off, `null` without one.
- `total` of a line covers all its units, before the voucher; its gross is rounded to cents. `discount` of a line
  (`net`, `gross`) is its share of the voucher, `null` if the voucher does not apply to it.
- `voucher` (`uuid`, `code`, `type`, `value`, `duration`) and `voucher_error`, see
  [Vouchers in the cart](#vouchers-in-the-cart).
- `currency`: see [Currencies and countries](#currencies-and-countries).

### The listeners of a theme

```hbs
<button {{on "click" "@hubsome/cart/add-article" option-uuid=uuid option-identifier="shop"}}>{{localize "Add"}}</button>

<form {{on "submit" "@hubsome/cart/set-amount" option-uuid=uuid option-identifier="shop" target="[name=amount]"}}>
    <input type="number" name="amount" min="0" value="{{amount}}">
</form>
```

Each works on the cart `option-identifier` of the visitor (`shop` without one), creates it if needed and refreshes
the page.

| Listener | What it does |
|---|---|
| `@hubsome/cart/add-article` | One unit more of the article `option-uuid`. One it can not take sets `cart_error`, see [Stock](#stock) |
| `@hubsome/cart/remove-article` | One unit of `option-uuid` less, `option-all="true"` the article with every unit |
| `@hubsome/cart/set-amount` | As many units of `option-uuid` as the input `amount` says (or `option-amount`), `0` takes it out. More than can be bought, or no whole number, sets `cart_error` (`code` `sold_out`, `insufficient_stock` or `invalid_amount`) |
| `@hubsome/cart/set-voucher` | Enters the code of the input `voucher_code`, `option-remove="true"` takes the voucher out. A code that can not be redeemed sets `voucher_error` (`{ code }`), see [Vouchers in the cart](#vouchers-in-the-cart) |
| `@hubsome/cart/checkout` | Orders the cart with a method without a provider, see [Checkout without a provider](#checkout-without-a-provider) |

A theme that needs more (a comment on a line, another price) brings a listener of its own that calls the hooks
below through an extension.

### Hooks for extensions

| Hook | What it does |
|---|---|
| `cart/create({ resource, resource_uuid, identifier })` | A cart. `identifier` is required |
| `cart/initialize(resource, resourceUuid, identifier?)` | The cart of an owner, created when there is none. `shop` without an identifier |
| `cart/get(uuid)`, `cart/get-by-owner(resource, resourceUuid, identifier?)` | A cart with its lines and totals. Both throw when there is none |
| `cart/add-article(cartUuid, articleUuid)` | One unit more of an article - fails (409) if it can not be bought once more, see [Stock](#stock) |
| `cart/delete-article(cartUuid, articleUuid)` | Removes the article from the cart, with every unit of it |
| `cart/set-amount(cartUuid, articleUuid, amount)` | How many units of the article the cart holds, `0` takes it out. More units fail (409) if they can not be bought |
| `cart/set-voucher(cartUuid, code \| null)` | Enters a voucher, `null` takes it out. Throws the code of `voucher/validate`, or `voucher_article_mismatch` |
| `cart/remove-article(cartUuid, articleUuid, amount = 1)` | Takes units of the article out, from its last line on - the other lines keep amount, comment and price. With no unit left the article is gone; an article the cart does not hold changes nothing |
| `cart/set-article(cartUuid, items \| null, { stock_check? })` | Replaces the lines: article uuids, or objects `{ uuid, amount?, comment?, price_sales? }` to set the amount, a comment or another price. Fails (409) if an article can not be bought in the amount, unless `stock_check` is false |
| `cart/clear(cartUuid)` | Empties the cart, keeps it |
| `cart/delete(cartUuid)`, `cart/delete-by-owner(resource, resourceUuid)` | Removes a cart, or all carts of an owner |
| `cart/checkout(cartUuid, order)` | The same as `order/create-from-cart` |

Carts record no events. The backend lists them under Carts (guests and members, with or without articles, by period)
and shows the lines of one; it does not edit them.

## Vouchers in the cart

A voucher entered for a cart (`@hubsome/cart/set-voucher`, `cart/set-voucher`) is part of its totals: it is checked
for the owner of the cart like `voucher/validate`, applied to the gross of the lines it is meant for (all, or the
articles of the voucher), spread over these lines by their share and taken back to net by the tax rate of each
line - so the tax of every rate shrinks with it. `fixed` is an amount off the gross price, `percentage` a share of
it, `free` everything.

```hbs
{{#if total.discount}}
    {{localize "Subtotal"}} {{format "currency" "eur" total.subtotal.gross.price_sales}}
    {{localize "Voucher {code}" value-code=voucher.code}} −{{format "currency" "eur" total.discount.gross}}
{{/if}}
{{localize "Total"}} {{format "currency" "eur" total.gross.price_sales}}
```

- The voucher is checked again every time the cart is read. One that can not be redeemed anymore (expired, used up,
  the articles it is meant for taken out) stays entered but takes nothing off: `voucher` is `null` and
  `voucher_error` says why (`voucher_expired`, …). Taking it out (`option-remove`) or a new code clears it.
- The checkouts take the discount along: PayPal as `discount` of the amount breakdown, Stripe as a coupon for this
  checkout (once, the gross amount off).
- The voucher is redeemed (`voucher/redeem`, with the `order_uuid`) when the cart becomes an order. An order that is
  not paid yet (the checkout without a provider) is stopped if the voucher was used up in the meantime; one that
  was paid already (PayPal, Stripe) keeps the discount it was charged with - the redemption is then recorded if it
  still can be.
- The order keeps the code (`voucher_code`), the discount of each line in its snapshot and the totals after it.

## Checkout without a provider

The payment methods `invoice`, `pre_payment` and `cash` need no provider: the buyer orders, the order is `pending`,
and the backend sets it to `confirmed` once the money arrived (Orders → the order → Change status). The listener
`@hubsome/cart/checkout` does it from a form:

```hbs
<form {{on "submit" "@hubsome/cart/checkout" option-identifier="shop" target=":is(input, select)[name]"}}>
    <input name="email" type="email" required>
    <input name="invoice_name" required>
    <input name="invoice_street" required> <input name="invoice_street_number">
    <input name="invoice_postal_code" required> <input name="invoice_city" required>
    <select name="invoice_country">{{#foreach @root.country}}<option value="{{uuid}}">{{name}}</option>{{/foreach}}</select>
    {{#foreach @root.payment_method filter="type!:paypal,type!:stripe"}}
        <label><input type="radio" name="payment_method" value="{{uuid}}" required> {{name}}</label>
    {{/foreach}}
    <label><input type="checkbox" name="terms" required> {{localize "I accept the terms"}}</label>
    <button>{{localize "Place order"}}</button>
</form>
```

- Inputs: `email` (a signed in member may leave it out - the address they signed in with is taken),
  `invoice_name`, `invoice_street`, `invoice_street_number` (optional), `invoice_postal_code`, `invoice_city`,
  `invoice_country` (the uuid of a country); the checkbox `shipment_different` with the same inputs as `shipment_*`
  (without it the shipping address is the invoice address); `payment_method` (or `option-payment_method`) - an
  active method of the three types. A checkbox `terms` has to be checked if the form has one.
- `@root.payment_method` holds the active payment methods of the instance - `uuid`, `code`, `name`, `type`,
  `description_html` (with `description_css` and `description_js`) - for every visitor, never their config.
- On success the temporary value `checkout_order` (`{ uuid, reference_number, total, payment_method }`, the method
  with `name`, `type` and `description_html` - e.g. the bank account for a pre-payment) and the cart is gone.
- Otherwise `checkout_error` (`{ code, field?, article_uuid?, stock_available? }`) and `checkout_input` (what was
  entered, by the name of the input, to fill the form again). Codes: `field_missing` (with `field`),
  `email_invalid`, `terms_missing`, `payment_method_invalid`, `cart_empty`, `sold_out`, `insufficient_stock`, the
  code of the voucher (`voucher_exhausted`, …) and `checkout_failed`.
- The order takes the stock at once (`reserve`), records the language of the visitor (for its mails), the payment
  method and the email address, and sends the mail `order_created` - with the description of the payment method
  while it is `pending`.

## A shop in a theme

The default theme of hubsome shows a whole shop with nothing but the listeners and helpers above - copy it as the
start of your own. It renders two pages an admin creates in the backend:

| Page (slug) | View | What it shows |
|---|---|---|
| `shop` | `views/shop.hbs` | The published articles with their gross price, the stock and "Add to cart" (`@hubsome/cart/add-article`) |
| `cart` | `views/cart.hbs` | The lines with -/+ and a quantity, the voucher, the totals, the checkout: the buttons of PayPal and Stripe for the methods that are active and the form of `@hubsome/cart/checkout`, then the confirmation |

The header links to the cart with the number of units in it, an article embedded with the editor gets "Add to cart"
as well. After a PayPal payment hubsome fires the client event `checkout-complete` (`{ provider, order_uuid,
reference_number }`); `assets/script/shop.js` of the theme turns it into `?checkout=success&order=<number>`, the same
confirmation the page shows when Stripe sends the buyer back.

## Orders

An `order` is a sale: who ordered (`resource`, `resource_uuid`), the lines as they were at that moment, the
addresses, a status. Orders are created by:

- a one-time payment with PayPal (on capture) or Stripe (at the webhook), from the cart that was paid,
- the checkout without a provider (`@hubsome/cart/checkout`), `pending` until the payment arrives,
- every paid period of a subscription,
- the API with `POST /api/order`, see below,
- an extension with `order/create` or `order/create-from-cart`.

**Through the API** (`POST /api/order`, the key needs Create on orders), e.g. for an app or a till:

```json
{
  "article": [{ "uuid": "…", "amount": 2, "comment": "blue" }],
  "email": "buyer@example.com",
  "invoice_name": "Kim Doe", "invoice_street": "Main Street", "invoice_street_number": "1",
  "invoice_postal_code": "10115", "invoice_city": "Berlin", "invoice_country": "DE",
  "payment_method_uuid": "…", "voucher_code": "SUMMER", "status": "pending"
}
```

- Only `article` is needed. An item costs what the article costs - a price in the request is refused.
- `status` is `pending`, or `confirmed` for an order that is paid already. `member_uuid` orders for a member the key may
  read, otherwise the order belongs to the key. A country is its uuid or ISO code. Without `shipment_street` it is shipped
  to the invoice address.
- It runs like an order of the website: stock, voucher, mails, invoice. What does not fit answers 422 with a code
  (`article_missing`, `article_invalid`, `country_invalid`, `voucher_expired`, …), an article that is sold out 409.

| Field | What it is |
|---|---|
| `reference_number` | The order number: the pattern of `setting.core.order.reference` with the next number, padded with zeros to its digits (`00042`, `SHOP-2026-00042`, `0042/26-DE`), unless the caller gives one. Taken and counted up in one statement, a number an order already has is skipped - see [Order numbers](#order-numbers) |
| `status` | `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `closed`, `cancelled` |
| `source` | `core`, `api` or `extension` |
| `shipment_*`, `invoice_*` | Name, street, street number, city, postal code, country of the two addresses |
| `email` | Where the mails of the order go - the address given at the checkout, the payer of PayPal and Stripe, or the one of the member |
| `locale` | The language of the buyer, for the mails of the order |
| `payment_method_uuid` | The payment method chosen at the checkout (PayPal, Stripe or one without a provider) |
| `voucher_code` | The code of the voucher of the cart, see [Vouchers in the cart](#vouchers-in-the-cart) |
| `drop_shipping` | A flag, stored only |
| `stock_change` | What the order took off the stock, `[{ uuid, amount }]` - `null` if it took nothing (from before the stock was kept, or no article with a kept stock) |
| `stock_oversold` | More was sold than was in stock - paid before hubsome could check (Stripe, a renewal) |
| `stock_released` | The stock was given back (cancelled) |
| `article` | The lines, each with its `snapshot` |
| `total` | `net.price_sales`, `gross.price_sales`, `tax` (a list of `{ rate, total }`), `amount` - after the voucher; `subtotal` and `discount` as for a cart |
| `payment_method` | The payment method of `payment_method_uuid`, `null` without one |
| `payment` | The payments of the order |
| `invoice` | Its invoices and their cancellations (`uuid`, `reference_number`, `type`, `invoice_uuid` - the invoice a cancellation takes back -, `created_at`), `invoice_open` the uuid of the one that holds - see [Invoices](#invoices) |

A line keeps a snapshot of the article as it was ordered: `amount`, `price_sales`, `price_cost`, the net totals,
`tax_rate` (the rate), `currency` (the ISO code), `name`, `reference_number`, `comment`, and `discount` (`{ net }`)
when the voucher took something off the line. A later change of the article does not change the order.
When the article is deleted the line stays, with `deleted: true`, its `uuid` and its `snapshot` - read name and price
from the snapshot, not from the article.

Orders paid at PayPal or Stripe are `confirmed` - a direct debit at Stripe `pending` until its money arrives -, those of
the checkout without a provider `pending`. The edit view
of an order in the backend changes its status ("Change status", `order/update-status`) - the buyer gets the mail
`order_updated` - and cancels it with "Cancel order": the stock comes back, the payment is not refunded (that is
done at the provider). There is no editing of the lines and no shipping. The backend lists
orders under Orders (filters: status, source, shipping country, period) and shows one with its lines, the voucher,
totals, tax per rate, the payment method, the buyer and the payments.

| Hook | What it does |
|---|---|
| `order/create(order, [articleUuid, …], options?)` | An order of these articles at their current prices, one unit each. `options` as for `order/create-from-cart`. Records `order.create` |
| `order/create-from-cart(cartUuid, order, options?)` | An order of the lines of a cart, then deletes the cart; redeems its voucher and sends the mail `order_created`. `options.stock`: `reserve` (default, an article that can not be bought stops the order), `oversell` (paid already: reduced, never stopped, marked as oversold), `reserved` (the caller reduced it, `options.stock_change`). Known limitation: it records no `order.create` event - react to `payment.create` instead |
| `order/update(order, articles)` | Updates the order and its lines: article uuids (current prices) or article objects with a snapshot. Records `order.update` |
| `order/cancel(orderUuid, { updated_by? })` | Status `cancelled`, the stock the order took given back once, the mail `order_cancelled`. Records `order.cancel` |
| `order/update-status(orderUuid, status, { updated_by? })` | Another status and the mail `order_updated`; `cancelled` is `order/cancel`, a cancelled order keeps its status. Records `order.update` with `data.change.status` |
| `article/stock/check([{ uuid, amount }])` | Throws the 409 above if an article can not be bought in the amount (a promise - await it). Reserves nothing |
| `article/stock/reserve([{ uuid, amount }], { allow_negative?, order_uuid? })` | Reduces the stock in one transaction, all or nothing. Returns `{ change, oversold }` |
| `article/stock/release(change, { order_uuid? })` | Gives back what `reserve` took |
| `payment/create(orderUuid, { payment_method_uuid, amount, config, created_by })` | A payment of an order. `config` holds `order_id`, `payer_id` and `payment_id` of the provider. Records `payment.create` |
| `payment/update`, `payment/delete` | Do nothing yet |

The backend lists payments under Payments (by method, by period, with the id at the provider). Not yet: the edit view
of a payment saves nothing.

### Order numbers

Settings → System → Shop → Orders sets how the numbers of new orders look (`setting.core.order.reference`):

| Field | What it is |
|---|---|
| `pattern` | A template: `{{number}}` is the number of the order, filled up with zeros to the digits - wherever it stands; without it, the number is put at the end (`SHOP-` gives `SHOP-00042`). The date of the order: `{{year}}` (`2026`), `{{year_short}}` (`26`), `{{month}}` (`01`-`12`), `{{day}}`, `{{quarter}}` (`1`-`4`), `{{week}}` (the calendar week after ISO 8601) and `{{week_year}}` (the year of that week, which differs from `year` around new year). E.g. `SHOP-{{year}}-{{number}}` or `{{number}}/{{year_short}}`. At most 80 characters without spaces once filled in |
| `next` | The number of the next order, counted up by every order |
| `digits` | The number is filled up with zeros to these digits (`5`: `00042`), `0` for none |
| `reset` | `never`, `year` or `month`: the number starts at 1 again in a new year or month - e.g. with `{{year}}` in the pattern. `period` (the year or month `next` counts in) is kept by hubsome |

- The pattern is rendered by the frontend engine like a template of the website, in the time zone of the instance
  (`APP_TIMEZONE`). A pattern that can not be rendered is refused when it is saved.
- The card shows a preview while the pattern is typed: the number of the next order and, with a reset, the first
  one of the next year or month.
- `next` saved by hand holds for the current year or month; the reset only starts with the next one. In a new year or
  month the card shows the counter of the new one (1 until the first order), so saving the card then does not carry the
  number of the old one on.
- A number an order has already (the counter set back, a pattern changed back) is skipped, so two orders never share
  one.

## Invoices

hubsome makes the invoice of an order as a PDF, with numbers of a sequence of its own (Settings → System → Shop → Invoices,
`setting.core.invoice`, `PATCH /api/setting/invoice`).

- **When:** with "Create invoices automatically" together with the order if it is paid or paid by invoice, otherwise as soon
  as its status is `confirmed` or later. Without it, an invoice is made with "Create invoice" on the page of the order, by
  the hook `order/invoice/create` or by `POST /api/order/<uuid>/invoice`.
- **Who writes it:** a [business](members.md#businesses-and-memberships) - the one of the brand (Settings → System →
  General → Branding) unless the invoice settings name another one ("Business that writes the invoices",
  `business.uuid`), e.g. when a subsidiary sells what the website of the parent company offers. Name, address, tax
  number, VAT ID, email, phone and bank account are those of the business and are edited on it (Profiles →
  Businesses); the card of the invoices shows what an invoice will print and what is missing.
- **What it needs:** the name, the street, the postal code, the city and the tax number or VAT ID of that business.
  Without them, or without a business, no invoice is made (`invoice_seller_missing`, `data.missing` names the fields or
  `business`). A business that is deleted is dropped from the settings: the business of the brand writes the invoices
  again.
- **Numbers:** a pattern like the one of the [order numbers](#order-numbers), `{{year}}-{{number}}` by default, starting at 1
  every year. Number and invoice are written in one transaction, so there are no gaps.
- **It never changes:** what an invoice says is kept as it was - a later change of the business does not touch it -,
  and the PDF is rendered once. A mistake is corrected by a
  cancellation ("Cancel invoice"): a second document with the next number takes it back, then a new invoice can be made.
  Cancelling an order cancels its invoice.
- **What it is filtered by:** `data` holds the whole invoice - seller, buyer, lines, totals. What invoices are filtered,
  sorted and summed up by is kept in columns of their own as well, taken from `data` when the invoice is made: `date`,
  `due_date`, `paid`, `currency`, `total_net`, `total_gross` (negative on a cancellation), `buyer_name` and
  `buyer_email`. They are empty on an invoice from before they were kept.
- **How the buyer gets it:** attached to the mail of the order it was made with (a cancellation by `order/cancel` to
  the mail `order_cancelled`). A theme offers it with `@hubsome/order/download-invoice` (`option-uuid`: the order,
  `option-invoice`: one of its invoices or cancellations), which gives a visitor the invoices of their own orders only.
  `GET /api/order/<uuid>/invoice` answers the PDF.
- **Hooks:** `order/invoice/create(orderUuid, { paid?, created_by? })`, `order/invoice/cancel(invoiceUuid,
  { created_by? })` and `order/invoice/get-pdf(invoiceUuid)` (`{ pdf, name }`).
- **The layout** is the template `invoice` of the kind `document` (Templates), in English and German: the markup in an
  HTML card, the styles in a CSS card - `@page` sets the paper margins. It gets `invoice`, see `InvoiceData` in
  [types.md](types.md). Without the template, or with an empty HTML card, the default of hubsome is used.

Have the invoices checked by your tax advisor before you rely on them. Electronic invoices (XRechnung, ZUGFeRD), which
businesses in Germany have to exchange among each other, are not made yet.

## Order mails

The buyer gets a mail when an order is created (`order_created`), when its status changes (`order_updated`) and
when it is cancelled (`order_cancelled`) - to `email` of the order, in its `locale` (the default language if that
is not offered anymore). The address of Settings → System → Shop → Orders "Copy of new orders to"
(`setting.core.order.mail.notify`) gets a copy of every new order, in the default language; "Send the buyer the
mails of an order" (`mail.customer`) switches the mails to the buyer off.

- The mails are the email templates (Templates, kind `email`) with these codes. A template left empty uses the one
  hubsome brings, in English and German. A template gets the order as `order` (with its lines, totals, payment
  method, addresses), `order_mail.kind` (the code) and `order_mail.currency`, besides `setting`, `site` and
  `country`.
- The subject is "Your order {number}" (`order_created`), "Your order {number} was updated" and "Your order
  {number} was cancelled" - the copy "New order {number}" -, translated like the texts of the website.
- They are sent through the default mailbox, in the background: an order is never stopped by a mail, a mail that
  fails is logged. Without a mailbox nothing is sent.
- An invoice made with the order or its new status (see [Invoices](#invoices)), or the cancellation of `order/cancel`,
  is attached as a PDF - to the copy as well. A mail goes out without it when the document can not be made.

## Payment methods

A `payment_method` is edited in the backend under Payment methods, or through the API with an administration key
(see [api.md](api.md)). Fields: `type`, `code` (unique, e.g. `paypal_default`, see [IDs](content.md#ids)), `name`, `description`, the
`business` it belongs to, `active` and the `config` of its type. An inactive method is not offered for new
subscriptions and is not the default Stripe method. A method that payments or subscriptions refer to can not be
deleted - deactivate it instead; deleting removes its subscription plans as well.

| Type | Config | What hubsome does with it |
|---|---|---|
| `invoice` | `payment_period` (14), `sconto` (0), `limit` (0) | The checkout without a provider. With automatic [invoices](#invoices) the buyer gets one with the order. The config is stored only, the days until it is due are those of the invoice settings |
| `pre_payment` | - | The checkout without a provider - its description (e.g. the bank account) goes into the mail `order_created` |
| `cash` | - | The checkout without a provider |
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
  - Stripe: `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`,
    `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`,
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

What the theme gets: the client event `checkout-complete` (`{ provider: "paypal", order_uuid, reference_number }`)
once the order is recorded - the cart is gone then, refresh what shows it (see [themes.md](themes.md#events)). An
extension reacts to the event `payment.create`. The order takes the name, the email address and the shipping
address of the PayPal account, and the language of the visitor.

Limitations:

- EUR only, the article prices are sent as EUR amounts.
- `button_article` adds one unit to the cart `paypal` of the visitor on every click (created if needed).
  `button_cart` pays only a cart of the visitor - with its voucher, as `discount` of the amount.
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
- The billing address Stripe collected becomes the shipment and the invoice address of the order, with the name and
  the email address of the customer and the language of the visitor (for the mails).
- The payment records the checkout as `order_id` and the payment intent as `payment_id`; a notification sent twice
  records one payment.

Limitations:

- `button_article` sets the cart `stripe` of the visitor to this one article (created if needed). `button_cart` pays
  only a cart of the visitor - with its voucher, as a coupon of this checkout.
- The order is made of the cart as it is when the webhook arrives. Changing the cart ends the open checkout at Stripe
  (see [Stock](#stock)) - only when Stripe can not be reached it stays open, and a payment then makes the order of the
  changed cart. A cart deleted in between fails the order (then Stripe retries).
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
| Stripe | `checkout.session.completed` that is not paid yet (a direct debit) | The order of the cart, `pending`, with the reserved stock. `checkout.session.async_payment_succeeded` records the payment and confirms it |
| Stripe | `checkout.session.completed` that costs nothing | A `confirmed` order with a payment of 0 |
| Stripe | `checkout.session.expired`, `checkout.session.async_payment_failed` | The reserved stock comes back - the `pending` order of a direct debit is cancelled |
| Stripe | `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed` | The subscription is read anew |
| Stripe | `invoice.paid`, `invoice.payment_succeeded` | An order and a payment of the period, then the subscription is read anew |
| Stripe | `invoice.payment_failed` | The subscription is read anew (it turns `suspended`) |
| Stripe | anything else | Ignored |

A subscription that hubsome does not know (created at the provider by hand, or by another system on the same
account) is ignored. Link it in the backend to have it followed.

## Vouchers

A `voucher` is a code with a discount, edited in the backend under Vouchers. hubsome validates and redeems codes
and keeps the redemptions. Entered for a cart, the discount is part of its totals, its checkouts and its order, see
[Vouchers in the cart](#vouchers-in-the-cart). Elsewhere (a subscription, a price of an extension) an extension
checks the code (`voucher/validate`), computes the price (`voucher/calculate`) and records the use
(`voucher/redeem`) on its own.

| Field | What it is |
|---|---|
| `code` | Unique regardless of case, stored as typed without blanks around it |
| `type`, `value` | `percentage`: `value` percent off. `fixed`: `value` off. `free`: the whole amount off, `value` ignored |
| `active` | Inactive vouchers are rejected |
| `start_at`, `end_at` | Before the start a code is `voucher_not_started`, after the end `voucher_expired`. Empty: no limit |
| `usage_limit` | Redemptions by everyone together, empty for unlimited. Every owner can redeem a code once |
| `duration` | `once` (the first payment only) or `forever` (every payment, also of a subscription). `voucher/calculate(voucher, amount, { recurring: true })` leaves the amount of a later payment as it is for a voucher of `once` |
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
| `voucher/calculate(voucher, amount, { recurring? })` | The amount left once the voucher is applied, never below 0, rounded to cents (half a cent up). `recurring` marks a later payment of a subscription, which a voucher of the duration `once` leaves unchanged |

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
| `order` | `order.create`, `order.update`, `order.cancel`, `order.oversold`, `order.invoice.create`, `order.invoice.cancel` | `order/create` and `order/update` - not `order/create-from-cart`, so not the one-time orders of PayPal and Stripe. `update` also by `order/update-status` (`change.status`: `from`, `to`), `cancel` by `order/cancel`, `oversold` when a paid order took more than was in stock (`article_uuid`: the articles), `invoice.create` and `invoice.cancel` by `order/invoice/create` and `order/invoice/cancel` (`invoice_uuid`, `reference_number`) |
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
| `setting.core.article.relationship.parent.overwrite` | `true` | Fields a variant leaves empty are filled from the parent. Both on: inheritance; otherwise none. Settings → System → Shop, `PATCH /api/setting/article` |
| `setting.core.brand.business.uuid` | - | Settings → Core → Business. Its country gives the currency of every cart |
| `setting.core.order.reference` | `{ pattern: "", next: 1, digits: 5, reset: "never" }` | The order numbers: the pattern (with `{{number}}` and variables like `{{year}}`), the next number, the digits it is padded to, when it starts again. Settings → System → Shop → Orders, `PATCH /api/setting/order`, see [Order numbers](#order-numbers) |
| `setting.core.order.mail` | `{ customer: true, notify: null }` | The mails of an order to the buyer, and an address that gets a copy of every new order. See [Order mails](#order-mails) |
| `setting.core.invoice` | `{ automatic: false, reference: { pattern: "{{year}}-{{number}}", next: 1, digits: 5, reset: "year" }, business: { uuid: null }, due_days: 14, … }` | The invoices: whether they are made on their own, their numbers, the business that writes them (null: the one of the brand), the days until they are due and a note. See [Invoices](#invoices) |
| `setting.core.link.root.url` | - | Settings → Core → Root URL. The host of the payment webhook address and of the return addresses of Stripe |
| `setting.core.api.extend.article` | - | The data extensions add to an article in the API, see [api.md](api.md) |
