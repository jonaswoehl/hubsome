// the examples of the hooks of the commerce for docs/hooks.md - checked by the compiler (npm run docs:examples), never
// run. what lies between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is what it
// returns
import type { Article, Cart, ContextShared, ResourceUUID } from "@hubsome/types";

declare const utility: ContextShared;
declare const taxRateUuid: ResourceUUID;
declare const currencyUuid: ResourceUUID;
declare const articleUuid: ResourceUUID;
declare const cart: Cart;
declare const countryUuid: ResourceUUID;

export async function articleCreate(): Promise<void> {
    // #region article/create
    // an article with a stock of 25 - every sale reduces it, at 0 it is sold out. a donation or a service without
    // a limit is created with `stock_managed: false` instead
    const article = await utility.hook["article/create"]({
        name: "Hoodie",
        slug: "hoodie",
        description: "Organic cotton, printed in Berlin",
        price_sales: 49,
        price_cost: 18.5,
        stock: 25,
        stock_managed: true,
        published: true,
        tax_rate_uuid: taxRateUuid,
        currency_uuid: currencyUuid
    });
    // → { uuid: "b3e0…", name: "Hoodie", price_sales: 49, stock: 25, stock_managed: true, sold_out: false,
    //     purchasable: true, stock_available: 25, currency: { iso_code: "EUR", … }, tax_rate: { … }, … }
    // #endregion
    void (article satisfies Article);
}

export async function cartSetArticle(): Promise<void> {
    // #region cart/set-article
    // the cart of the member of the session - created on the first call
    const { resource, uuid } = utility.session.getIssuer();
    const cart = await utility.hook["cart/get-by-owner"](resource, uuid).catch(() =>
        utility.hook["cart/create"]({ resource, resource_uuid: uuid })
    );
    // two hoodies with a comment, and one unit of another article - an article that can not be bought in its amount
    // throws a 409 (sold_out, insufficient_stock, not_found) and leaves the cart as it was
    await utility.hook["cart/set-article"](cart.uuid, [
        { uuid: articleUuid, amount: 2, comment: "Size L" },
        "0f6d2a9e-5b8c-4c1d-a7e3-2b9f8c4d6e10"
    ]);
    // → nothing - cart/get reads the cart with its lines and totals again
    // #endregion
}

export async function orderCreateFromCart(): Promise<void> {
    // #region order/create-from-cart
    // the order of the cart of a member, e.g. at the checkout of an extension: the stock is reserved, then the cart
    // is deleted
    const order = await utility.hook["order/create-from-cart"](cart.uuid, {
        resource: "member",
        resource_uuid: cart.resource_uuid,
        status: "pending",
        source: "extension",
        invoice_street: "Hauptstraße",
        invoice_street_number: "12",
        invoice_postal_code: "10115",
        invoice_city: "Berlin",
        invoice_country_uuid: countryUuid
    });
    // → { uuid: "c90a…", reference_number: "c90a…", status: "pending", stock_change: [{ uuid: "b3e0…", amount: 2 }],
    //     article: [{ name: "Hoodie", amount: 2, snapshot: { … }, … }],
    //     total: { net: { price_sales: 98 }, gross: { price_sales: 116.62 }, tax: [ … ], amount: 2 }, … }
    // #endregion
    void order;
}
