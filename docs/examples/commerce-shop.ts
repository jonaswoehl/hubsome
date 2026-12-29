// the examples of the hooks of the shop for docs/hooks.md - articles and their stock, carts, orders, payments and the
// settings of the shop (payment methods, promotions, tax rates, units, countries). checked by the compiler (npm run
// docs:examples), never run. what lies between `// #region <hook>` and `// #endregion` is shown with the hook, the
// comment `// →` is what it returns
import type {
    Article,
    Cart,
    ContextShared,
    Country,
    Order,
    OrderInsert,
    PaymentMethod,
    Promotion,
    ResourceUUID,
    TaxRate,
    Unit
} from "@hubsome/types";

declare const utility: ContextShared;
declare const articleUuid: ResourceUUID;
declare const articleOtherUuid: ResourceUUID;
declare const cartUuid: ResourceUUID;
declare const memberUuid: ResourceUUID;
declare const orderUuid: ResourceUUID;
declare const countryUuid: ResourceUUID;
declare const currencyUuid: ResourceUUID;
declare const taxRateUuid: ResourceUUID;
declare const unitUuid: ResourceUUID;
declare const tagUuid: ResourceUUID;
declare const promotionUuid: ResourceUUID;
declare const paymentMethodUuid: ResourceUUID;
declare const providerOrderId: string;
declare const providerPayerId: string;
declare const providerPaymentId: string;

// ----------
// articles and their stock
// ----------

export async function articleUpdate(): Promise<void> {
    // #region article/update
    // a new price and 50 more in stock. the hook writes the whole article - read it and send it back with every
    // field, a field left out is emptied (published turns false) and a list left out unlinks its items
    const article = utility.hook["cache/get-resource-by-key"]<Article>("article", "uuid", articleUuid);
    const updated = await utility.hook["article/update"]({
        uuid: article.uuid,
        reference_number: article.reference_number,
        name: article.name,
        slug: article.slug,
        page_uuid: article.page_uuid,
        sitemap_exclude: article.sitemap_exclude,
        version: article.version,
        published: article.published,
        description: article.description,
        price_sales: 45,
        price_cost: article.price_cost,
        stock: article.stock + 50,
        stock_managed: article.stock_managed,
        sold_out_manual: article.sold_out_manual,
        vendor_uuid: article.vendor_uuid,
        currency_uuid: article.currency_uuid,
        unit_uuid: article.unit_uuid,
        tax_rate_uuid: article.tax_rate_uuid,
        tag: article.tag?.map(item => item.uuid) ?? null,
        child: article.child?.map(item => item.uuid) ?? null
    });
    // → { uuid: "b3e0…", name: "Hoodie", price_sales: 45, stock: 75, sold_out: false, purchasable: true,
    //     stock_available: 75, tag: [ … ], … }
    // #endregion
    void updated;
}

export async function articleDelete(): Promise<void> {
    // #region article/delete
    // the article is gone with its links to variants, tags and promotions and its media files - orders keep their
    // snapshot of it
    await utility.hook["article/delete"](articleUuid);
    // → nothing
    // #endregion
}

export async function articleStockCheck(): Promise<void> {
    // #region article/stock/check
    // before showing a checkout: can the visitor buy 2 hoodies and 1 cap? it reserves nothing - another buyer may be
    // faster, article/stock/reserve decides
    try {
        await utility.hook["article/stock/check"]([
            { uuid: articleUuid, amount: 2 },
            { uuid: articleOtherUuid, amount: 1 }
        ]);
        // → nothing - all of them can be bought
    } catch (error) {
        // a 409 with the reason sold_out, insufficient_stock or not_found, and
        // data: { article_uuid: "b3e0…", stock_available: 1 }
        console.log(error);
    }
    // #endregion
}

export async function articleStockReserve(): Promise<void> {
    // #region article/stock/reserve
    // an extension that takes the payment itself: the stock is taken first - all or nothing, a 409 when an article
    // can not be bought in its amount - and given back with article/stock/release if the payment fails
    const { change } = await utility.hook["article/stock/reserve"]([
        { uuid: articleUuid, amount: 2 },
        { uuid: articleOtherUuid, amount: 1 }
    ]);
    // → { change: [{ uuid: "b3e0…", amount: 2 }, { uuid: "0f6d…", amount: 1 }], oversold: [] } - an article whose
    //   stock is not kept is not in change
    // #endregion
    void change;
}

export async function articleStockRelease(paid: boolean): Promise<void> {
    // #region article/stock/release
    // what article/stock/reserve took comes back when the payment fails
    const { change } = await utility.hook["article/stock/reserve"]([{ uuid: articleUuid, amount: 2 }]);
    if (!paid) {
        await utility.hook["article/stock/release"](change);
    }
    // → nothing - an article deleted in between, or whose stock is no longer kept, is left out
    // #endregion
}

// ----------
// carts
// ----------

export async function cartCreate(): Promise<void> {
    // #region cart/create
    // the cart "shop" of the member of the session. it does not look for an existing one - read it with
    // cart/get-by-owner first, or the member gets a second cart of the same identifier
    const { resource, uuid } = utility.session.getIssuer();
    const cart = await utility.hook["cart/create"]({ resource, resource_uuid: uuid, identifier: "shop" });
    // → { uuid: "4a7c…", resource: "member", resource_uuid: "e2d1…", identifier: "shop", article: null,
    //     total: { amount: 0, net: { price_sales: 0, … }, gross: { price_sales: 0 } }, currency: { iso_code: "EUR", … }, … }
    // #endregion
    void (cart satisfies Cart);
}

export async function cartGet(): Promise<void> {
    // #region cart/get
    // a cart with its lines, its owner and its totals - e.g. to show it in a mini cart
    const cart = await utility.hook["cart/get"](cartUuid);
    const line = (cart.article ?? []).map(item => `${item.name}: ${item.price_sales} ${cart.currency.symbol}`);
    // → { uuid: "4a7c…", identifier: "shop", issuer: { uuid: "e2d1…", … }, article: [{ name: "Hoodie", … }],
    //     total: { amount: 3, net: { price_sales: 98, price_cost: 37, marge: 61 }, gross: { price_sales: 116.62 } },
    //     currency: { iso_code: "EUR", symbol: "€", … }, … }
    // #endregion
    void line;
}

export async function cartGetByOwner(): Promise<void> {
    // #region cart/get-by-owner
    // the cart "shop" of the member of the session - give the identifier, without it no cart is found
    const { resource, uuid } = utility.session.getIssuer();
    let cart: Cart;
    try {
        cart = await utility.hook["cart/get-by-owner"](resource, uuid, "shop");
    } catch {
        // the member has no cart "shop" yet
        cart = await utility.hook["cart/create"]({ resource, resource_uuid: uuid, identifier: "shop" });
    }
    // → the cart as cart/get returns it
    // #endregion
    void cart;
}

export async function cartInitialize(): Promise<void> {
    // #region cart/initialize
    // the cart "shop" of the visitor - created the first time it is needed
    const { resource, uuid } = utility.session.getIssuer();
    const cart = await utility.hook["cart/initialize"](resource, uuid, "shop");
    // → the cart as cart/get returns it - a new one without lines
    // #endregion
    void cart;
}

export async function cartAddArticle(): Promise<void> {
    // #region cart/add-article
    // the button "Add" of an extension: one unit more of the article - an article that can not be bought once more
    // throws a 409 (sold_out, insufficient_stock, not_found) and is not added
    await utility.hook["cart/add-article"](cartUuid, articleUuid);
    // → nothing - cart/get reads the cart with its lines and totals again
    // #endregion
}

export async function cartDeleteArticle(): Promise<void> {
    // #region cart/delete-article
    // the button "Remove" of a line: the article leaves the cart with every unit of it - cart/set-article sets a lower
    // amount instead
    await utility.hook["cart/delete-article"](cartUuid, articleUuid);
    // → nothing
    // #endregion
}

export async function cartRemoveArticle(): Promise<void> {
    // #region cart/remove-article
    // the button "−" of a line: one unit less - the last unit takes the article out of the cart
    await utility.hook["cart/remove-article"](cartUuid, articleUuid);
    // two units less at once
    await utility.hook["cart/remove-article"](cartUuid, articleUuid, 2);
    // → nothing
    // #endregion
}

export async function cartSetAmount(): Promise<void> {
    // #region cart/set-amount
    // the quantity a buyer typed into a line - more units are checked against the stock (409 sold_out,
    // insufficient_stock), 0 takes the article out
    await utility.hook["cart/set-amount"](cartUuid, articleUuid, 3);
    // → nothing - cart/get reads the cart with its lines and totals again
    // #endregion
}

export async function cartSetVoucher(): Promise<void> {
    // #region cart/set-voucher
    // the voucher field of a cart - a code that can not be redeemed throws its code, e.g. voucher_expired
    try {
        const cart = await utility.hook["cart/set-voucher"](cartUuid, "SUMMER10");
        // → { voucher: { code: "SUMMER10", type: "percentage", value: 10, … }, total: { gross: { price_sales: 107.1 },
        //     subtotal: { gross: { price_sales: 119 }, … }, discount: { net: 10, gross: 11.9 }, … }, … }
        void cart;
    } catch (code) {
        // → "voucher_expired"
        void code;
    }
    // null takes it out again
    await utility.hook["cart/set-voucher"](cartUuid, null);
    // #endregion
}

export async function cartClear(): Promise<void> {
    // #region cart/clear
    // empties the cart and keeps it, e.g. for the button "Empty cart"
    await utility.hook["cart/clear"](cartUuid);
    // → nothing - the cart has no lines and its totals are 0
    // #endregion
}

export async function cartCheckout(): Promise<void> {
    // #region cart/checkout
    // the order of the lines of the cart - the stock is reserved, then the cart is deleted. the same as
    // order/create-from-cart
    const cart = await utility.hook["cart/get"](cartUuid);
    const order = await utility.hook["cart/checkout"](cart.uuid, {
        resource: cart.resource,
        resource_uuid: cart.resource_uuid,
        status: "pending",
        source: "extension",
        invoice_street: "Hauptstraße",
        invoice_street_number: "12",
        invoice_postal_code: "10115",
        invoice_city: "Berlin",
        invoice_country_uuid: countryUuid
    });
    // → { uuid: "c90a…", reference_number: "00042", status: "pending", stock_change: [{ uuid: "b3e0…", amount: 2 }],
    //     article: [{ name: "Hoodie", amount: 2, snapshot: { … }, … }], total: { … }, … }
    // #endregion
    void order;
}

export async function cartDelete(): Promise<void> {
    // #region cart/delete
    // the carts of the payment providers that were left behind - cache_rebuild: false while deleting many, the
    // sessions are refreshed once at the end
    const cart = utility.hook["cache/get-resource"]<Cart>("cart") ?? [];
    for (const item of cart.filter(entry => entry.identifier === "paypal" && !entry.article?.length)) {
        await utility.hook["cart/delete"](item.uuid, { cache_rebuild: false });
    }
    // → nothing
    // #endregion
}

export async function cartDeleteByOwner(): Promise<void> {
    // #region cart/delete-by-owner
    // every cart of a member, e.g. when the member is deleted - an owner without carts is no error
    await utility.hook["cart/delete-by-owner"]("member", memberUuid);
    // → nothing
    // #endregion
}

// ----------
// orders and payments
// ----------

export async function orderCreate(): Promise<void> {
    // #region order/create
    // an order of articles without a cart: each uuid is one unit at the current price - the uuid twice is 2 units.
    // the type asks for an Order, the fields of an OrderInsert are enough
    const orderData: OrderInsert = {
        resource: "member",
        resource_uuid: memberUuid,
        status: "confirmed",
        source: "extension",
        invoice_street: "Hauptstraße",
        invoice_street_number: "12",
        invoice_postal_code: "10115",
        invoice_city: "Berlin",
        invoice_country_uuid: countryUuid
    };
    const order = await utility.hook["order/create"](orderData as Order, [articleUuid, articleUuid, articleOtherUuid]);
    // → { uuid: "c90a…", status: "confirmed", article: [{ name: "Hoodie", amount: 2, … }, { name: "Cap", amount: 1, … }],
    //     total: { net: { price_sales: 113 }, gross: { price_sales: 134.47 }, tax: [ … ], amount: 3 }, … }
    // #endregion
    void order;
}

export async function orderUpdate(): Promise<void> {
    // #region order/update
    // the shipment address of an order. it writes the whole order - a field left out is reset - and replaces its
    // lines: give the lines as article objects, they keep amount, comment, price_sales and discount in their snapshot
    const order = utility.hook["cache/get-resource-by-key"]<Order>("order", "uuid", orderUuid);
    const updated = await utility.hook["order/update"](
        {
            ...order,
            shipment_street: "Torstraße",
            shipment_street_number: "5",
            shipment_postal_code: "10119",
            shipment_city: "Berlin",
            shipment_country_uuid: countryUuid
        },
        order.article
    );
    // → the order with the new address - its lines keep amount, comment, price_sales and discount, the rest of their snapshot
    //   (name, tax rate, …) is taken from the articles as they are now
    // #endregion
    void updated;
}

export async function orderCancel(): Promise<void> {
    // #region order/cancel
    // the status becomes cancelled and the stock the order took comes back once - the payment is refunded at the
    // provider, not here
    const order = await utility.hook["order/cancel"](orderUuid, { updated_by: utility.session.getIssuer().uuid });
    // → { uuid: "c90a…", status: "cancelled", stock_released: true, … } - an order cancelled already comes back
    //   unchanged
    // #endregion
    void order;
}

export async function orderUpdateStatus(): Promise<void> {
    // #region order/update-status
    // the parcel left - the buyer gets the mail order_updated. cancelled would be order/cancel
    const order = await utility.hook["order/update-status"](orderUuid, "shipped", {
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "c90a…", reference_number: "SHOP-00042", status: "shipped", … }
    // #endregion
    void order;
}

export async function paymentCreate(): Promise<void> {
    // #region payment/create
    // the payment of an order, once the provider confirmed it - the ids of the provider go into config. the order is
    // not checked
    const order = utility.hook["cache/get-resource-by-key"]<Order>("order", "uuid", orderUuid);
    const payment = await utility.hook["payment/create"](order.uuid, {
        payment_method_uuid: paymentMethodUuid,
        amount: order.total.gross.price_sales,
        config: { order_id: providerOrderId, payer_id: providerPayerId, payment_id: providerPaymentId }
    });
    // → { uuid: "18bd…", amount: 116.62, config: { order_id: "5O190127…", payer_id: "QYR5…", payment_id: "8MC5…" },
    //     payment_method: { type: "paypal", code: "paypal_default", … }, … }
    // #endregion
    void payment;
}

export async function paymentUpdate(): Promise<void> {
    // #region payment/update
    // does nothing yet - a payment is not changed after it was made
    await utility.hook["payment/update"]();
    // → nothing
    // #endregion
}

export async function paymentDelete(): Promise<void> {
    // #region payment/delete
    // does nothing yet - a payment stays with its order
    await utility.hook["payment/delete"]();
    // → nothing
    // #endregion
}

// ----------
// payment methods
// ----------

export async function paymentMethodCreate(): Promise<void> {
    // #region payment_method/create
    // a Stripe method of the shop - it starts with the default config of its type (currency eur, no keys), the keys
    // follow with payment_method/update
    const method = await utility.hook["payment_method/create"]({
        type: "stripe",
        code: "stripe_shop",
        name: "Card",
        active: false
    });
    // → { uuid: "6e02…", type: "stripe", code: "stripe_shop", name: "Card", active: false,
    //     config: { publishable_key: null, secret_key: null, webhook_secret: null, currency: "eur" }, business: null, … }
    // #endregion
    void (method satisfies PaymentMethod);
}

export async function paymentMethodUpdate(): Promise<void> {
    // #region payment_method/update
    // the keys of the Stripe method, and it is switched on. it writes the whole method - the full config every time:
    // a secret left out is removed. the secrets are given in plain text and stored encrypted
    const method = await utility.hook["payment_method/update"]({
        uuid: paymentMethodUuid,
        type: "stripe",
        code: "stripe_shop",
        name: "Card",
        active: true,
        config: {
            publishable_key: process.env.STRIPE_PUBLISHABLE_KEY ?? null,
            secret_key: process.env.STRIPE_SECRET_KEY ?? null,
            webhook_secret: process.env.STRIPE_WEBHOOK_SECRET ?? null,
            currency: "eur"
        }
    });
    // → { uuid: "6e02…", type: "stripe", code: "stripe_shop", active: true, config: { publishable_key: "pk_live_…", … }, … }
    // #endregion
    void method;
}

export async function paymentMethodDelete(): Promise<void> {
    // #region payment_method/delete
    // a method that payments or subscriptions refer to can not be deleted - it is switched off instead
    try {
        await utility.hook["payment_method/delete"](paymentMethodUuid);
        // → nothing - the subscription plans of articles at the method are deleted with it
    } catch (error) {
        // the payment method is used by 3 payment(s) and 0 subscription(s) - deactivate it instead
        console.log(error);
    }
    // #endregion
}

// ----------
// promotions
// ----------

export async function promotionCreate(): Promise<void> {
    // #region promotion/create
    // a promotion of the summer - the articles, tags and vouchers are linked afterwards with promotion/update
    const promotion = await utility.hook["promotion/create"]({
        title: "Summer sale",
        start_at: new Date("2027-06-01T00:00:00.000Z"),
        end_at: new Date("2027-08-31T23:59:59.000Z"),
        published: true
    });
    // → { uuid: "a51f…", title: "Summer sale", start_at: …, end_at: …, published: true, article: null, voucher: null, … }
    // #endregion
    void (promotion satisfies Promotion);
}

export async function promotionUpdate(): Promise<void> {
    // #region promotion/update
    // the articles and the tag of the promotion. it writes the whole promotion - a field left out is emptied
    // (published turns false), and a list left out unlinks its items
    const promotion = utility.hook["cache/get-resource-by-key"]<Promotion>("promotion", "uuid", promotionUuid);
    const updated = await utility.hook["promotion/update"]({
        uuid: promotion.uuid,
        title: promotion.title,
        description: promotion.description,
        disclaimer: promotion.disclaimer,
        start_at: promotion.start_at,
        end_at: promotion.end_at,
        published_at: promotion.published_at,
        published: promotion.published,
        article: [articleUuid, articleOtherUuid],
        tag: [tagUuid]
    });
    // → { uuid: "a51f…", title: "Summer sale", article: [{ name: "Hoodie", … }, { name: "Cap", … }], … }
    // #endregion
    void updated;
}

export async function promotionDelete(): Promise<void> {
    // #region promotion/delete
    // the promotion is gone with its media files - the articles stay
    await utility.hook["promotion/delete"](promotionUuid);
    // → nothing
    // #endregion
}

// ----------
// tax rates, units and countries
// ----------

export async function taxRateCreate(): Promise<void> {
    // #region tax_rate/create
    // a rate in percent - hubsome brings Tax free (0), Reduced (7) and Standard (19)
    const taxRate = await utility.hook["tax_rate/create"]({ name: "Austria standard", rate: 20 });
    // → { uuid: "d7a3…", name: "Austria standard", rate: 20, … }
    // #endregion
    void (taxRate satisfies TaxRate);
}

export async function taxRateUpdate(): Promise<void> {
    // #region tax_rate/update
    // a changed rate - give name and rate, the articles with this rate take the new one over
    const taxRate = await utility.hook["tax_rate/update"]({ uuid: taxRateUuid, name: "Reduced", rate: 5 });
    // → { uuid: "3b9e…", name: "Reduced", rate: 5, … }
    // #endregion
    void taxRate;
}

export async function taxRateDelete(): Promise<void> {
    // #region tax_rate/delete
    // nothing checks the articles - move them to another rate first, an article without a tax rate breaks the carts
    // it is in
    const article = utility.hook["cache/get-resource"]<Article>("article") ?? [];
    if (article.some(item => item.tax_rate_uuid === taxRateUuid)) {
        throw "the tax rate is still used by articles";
    }
    await utility.hook["tax_rate/delete"](taxRateUuid);
    // → nothing
    // #endregion
}

export async function currencyCreate(): Promise<void> {
    // #region currency/create
    // the code after ISO 4217 - stored in lower case, as the formatting of prices takes it
    const currency = await utility.hook["currency/create"]({ name: "Swiss franc", iso_code: "CHF", symbol: "CHF" });
    // → { uuid: "…", name: "Swiss franc", iso_code: "chf", symbol: "CHF", … }
    // #endregion
    void currency;
}

export async function currencyUpdate(): Promise<void> {
    // #region currency/update
    const currency = await utility.hook["currency/update"]({
        uuid: currencyUuid,
        name: "US dollar",
        iso_code: "usd",
        symbol: "US$"
    });
    // → { uuid: "…", name: "US dollar", iso_code: "usd", symbol: "US$", … }
    // #endregion
    void currency;
}

export async function currencyDelete(): Promise<void> {
    // #region currency/delete
    // refused while an article or a country uses the currency - move them to another one first
    await utility.hook["currency/delete"](currencyUuid);
    // → nothing
    // #endregion
}

export async function unitCreate(): Promise<void> {
    // #region unit/create
    // a unit of an article - type is free text, e.g. Weight, Quantity or Volume. hubsome brings Kilogram, Piece and Liter
    const unit = await utility.hook["unit/create"]({ type: "Weight", name: "Gram", symbol: "g" });
    // → { uuid: "f20c…", type: "Weight", name: "Gram", symbol: "g", … }
    // #endregion
    void (unit satisfies Unit);
}

export async function unitUpdate(): Promise<void> {
    // #region unit/update
    // it writes the whole unit - give type, name and symbol
    const unit = await utility.hook["unit/update"]({ uuid: unitUuid, type: "Menge", name: "Stück", symbol: "Stk." });
    // → { uuid: "91ae…", type: "Menge", name: "Stück", symbol: "Stk.", … }
    // #endregion
    void unit;
}

export async function unitDelete(): Promise<void> {
    // #region unit/delete
    // nothing checks the articles: they are left without a unit
    await utility.hook["unit/delete"](unitUuid);
    // → nothing
    // #endregion
}

export async function countryCreate(): Promise<void> {
    // #region country/create
    // a country hubsome does not bring - continent is one of Europe, Asia, North America, South America,
    // Australia, Africa, Antarctica. the iso codes are in lower case, like the ones hubsome brings
    const country = await utility.hook["country/create"]({
        name: "Liechtenstein",
        language: "German",
        continent: "Europe",
        locale: "de",
        iso_code_a2: "li",
        iso_code_a3: "lie",
        currency_uuid: currencyUuid
    });
    // → { uuid: "2c64…", name: "Liechtenstein", iso_code_a2: "li", currency: { iso_code: "CHF", … }, … } - nothing
    //   with { cache_rebuild: false }
    // #endregion
    void (country satisfies Country | void);
}

export async function countryUpdate(): Promise<void> {
    // #region country/update
    // another currency for a country. it writes the whole country - give every field, a currency_uuid left out is
    // emptied
    const country = utility.hook["cache/get-resource-by-key"]<Country>("country", "uuid", countryUuid);
    const updated = await utility.hook["country/update"]({
        uuid: country.uuid,
        name: country.name,
        language: country.language,
        continent: country.continent,
        locale: country.locale,
        iso_code_a2: country.iso_code_a2,
        iso_code_a3: country.iso_code_a3,
        currency_uuid: currencyUuid
    });
    // → { uuid: "2c64…", name: "Liechtenstein", currency: { iso_code: "CHF", … }, … }
    // #endregion
    void updated;
}

export async function countryDelete(): Promise<void> {
    // #region country/delete
    // nothing checks businesses or orders - never delete the country of the business of the brand, every cart
    // fails to load then
    await utility.hook["country/delete"](countryUuid);
    // → nothing
    // #endregion
}
