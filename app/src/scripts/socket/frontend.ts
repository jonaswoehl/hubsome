import type {
    Article,
    Cart,
    Country,
    PaymentMethod,
    SocketClient
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import core from "@src/scripts/core/index.js";
import release from "@src/scripts/hook/article/stock/release.js";
import reserve from "@src/scripts/hook/article/stock/reserve.js";
import { fromArticle, StockError } from "@src/scripts/hook/article/stock/shared.js";

/**
 * an error for the frontend - with `code` (`sold_out`, `insufficient_stock`), the article and how many are left if
 * the stock stopped it (see hook/article/stock/)
 */
function toClientError(error: unknown): { error: string; code?: string; article_uuid?: string; stock_available?: number | null } {
    if (error instanceof StockError) {
        const data = error.data as { article_uuid: string; stock_available: number | null };
        return { error: error.message, code: error.reason, article_uuid: data.article_uuid, stock_available: data.stock_available };
    }
    return { error: String(error) };
}

export default async function (
    socket: SocketClient,
    sessionData: SocketClient["session"]
) {
    // add the socket to a room identified by the session id to allow communication outside of this scope
    socket.join(sessionData.session_id);
    async function getSessionMember() {
        if (!sessionData.data?.member?.uuid) {
            return null;
        }
        const member = await database.member.data.get(
            sessionData.data.member.uuid
        );
        return member;
    }

    // --------------------------------------------------
    // paypal
    // --------------------------------------------------
    const paypalOrderCartMap = new Map();
    socket.on(
        "paypal/create-order",
        async function (data: {
            type: "article" | "cart";
            uuid: Article["uuid"] | Cart["uuid"];
            /** if no specific payment method uuid is provided, the default paypal method is used */
            payment_method_uuid?: PaymentMethod["uuid"];
        }, callback) {
            // answers the button that asked - the events below reach the whole page, which may show several buttons
            const respond = typeof callback === "function" ? callback : null;
            try {
                const cartData: Cart = await (async function () {
                    switch (data.type) {
                        case "article":
                            const { resource, uuid } =
                                socket.session.data?.issuer?.frontend ?? {};
                            if (!resource || !uuid) {
                                throw "can not get issuer from session data";
                            }
                            const cartData = await hook["cart/initialize"](
                                resource,
                                uuid,
                                "paypal"
                            );
                            await hook["cart/add-article"](
                                cartData.uuid,
                                data.uuid
                            );
                            return cartData;
                        case "cart": {
                            // as the checkout of stripe - only the cart of the issuer of the session
                            const { resource, uuid } = socket.session.data?.issuer?.frontend ?? {};
                            const cartData = await hook["cart/get"](data.uuid);
                            if (cartData && (cartData.resource !== resource || cartData.resource_uuid !== uuid)) {
                                throw "the cart belongs to someone else";
                            }
                            return cartData;
                        }
                        default:
                            throw `invalid type ${data.type}; valid types are article and cart`;
                    }
                })();
                if (!cartData) {
                    throw "can not get cart data for session issuer";
                }
                const orderId = await hook[
                    "payment_method/paypal/create-order"
                ](cartData.uuid, data.payment_method_uuid);
                paypalOrderCartMap.set(orderId, cartData.uuid);
                respond?.({ order_id: orderId });
                socket.emit("paypal/order-id", orderId);
            } catch (error) {
                console.log(error);
                respond?.(toClientError(error));
                socket.emit("paypal/order-error", toClientError(error));
            }
        }
    );

    socket.on(
        "paypal/order-status",
        async function (data: {
            status: "approved";
            paypal_order_id: string;
            paypal_payer_id: string;
            paypal_payment_id: string;
            /** if no specific payment method uuid is provided, the default paypal method is used */
            payment_method_uuid: PaymentMethod["uuid"];
        }) {
            try {
                const { resource, uuid } =
                    socket.session.data?.issuer?.frontend ?? {};
                if (!resource || !uuid) {
                    throw "can not get issuer resource from session data";
                }
                switch (data.status) {
                    case "approved":
                        const cartData = await hook["cart/get"](
                            paypalOrderCartMap.get(data.paypal_order_id)
                        );
                        // the stock is taken before the money - an article sold out in the meantime stops the
                        // capture, the buyer does not pay (see hook/article/stock/)
                        const stock = await reserve(fromArticle(cartData.article));
                        let paypalOrderConfirmation: Record<string, any>;
                        try {
                            paypalOrderConfirmation = await hook[
                                "payment_method/paypal/get-order-confirmation"
                            ](data.paypal_order_id);
                            if (paypalOrderConfirmation?.status !== "COMPLETED") {
                                throw `the paypal order ${data.paypal_order_id} was not captured: ${paypalOrderConfirmation?.status ?? "unknown"}`;
                            }
                        } catch (error) {
                            await release(stock.change);
                            throw error;
                        }
                        const paypalShippingData =
                            paypalOrderConfirmation.purchase_units.at(
                                0
                            ).shipping;
                        const payerCountryCode = paypalShippingData.address.country_code;
                        const payerCountry = payerCountryCode
                            ? core.cache.core.findResourceByKey<Country>("country", "iso_code_a2", payerCountryCode.toLowerCase())
                            : null;
                        const orderCreatedData = await hook[
                            "order/create-from-cart"
                        ](cartData.uuid, {
                            resource,
                            resource_uuid: uuid,
                            shipment_street:
                                paypalShippingData.address.address_line_1,
                            shipment_street_number:
                                paypalShippingData.address.address_line_1,
                            shipment_city:
                                paypalShippingData.address.admin_area_1,
                            shipment_postal_code:
                                paypalShippingData.address.postal_code,
                            invoice_street:
                                paypalShippingData.address.address_line_1,
                            invoice_street_number: null,
                            invoice_city:
                                paypalShippingData.address.admin_area_1,
                            invoice_postal_code:
                                paypalShippingData.address.postal_code,
                            // a country the instance does not know stays empty - the order is paid already
                            ...(payerCountry ? { shipment_country_uuid: payerCountry.uuid, invoice_country_uuid: payerCountry.uuid } : {}),
                            invoice_name: paypalShippingData.name?.full_name ?? null,
                            shipment_name: paypalShippingData.name?.full_name ?? null,
                            email: paypalOrderConfirmation.payer?.email_address ?? null,
                            locale: socket.session.data?.locale ?? null,
                            payment_method_uuid: data.payment_method_uuid ?? null,
                            status: "confirmed",
                            source: "core"
                        }, {
                            stock: "reserved",
                            stock_change: stock.change
                        });
                        const paymentData = {
                            payment_method_uuid: data.payment_method_uuid,
                            order_uuid: orderCreatedData.uuid,
                            amount: orderCreatedData.total.gross.price_sales,
                            config: new database.payment.shared.PaypalPaymentConfigInit(
                                data.paypal_order_id,
                                data.paypal_payer_id,
                                data.paypal_payment_id
                            ),
                            created_by: "core"
                        };
                        await hook["payment/create"](
                            orderCreatedData.uuid,
                            paymentData
                        );
                        paypalOrderCartMap.delete(data.paypal_order_id);
                        // the page learns of the order - the theme shows it (client event `checkout-complete`)
                        socket.emit("paypal/order-complete", {
                            order_uuid: orderCreatedData.uuid,
                            reference_number: orderCreatedData.reference_number
                        });
                        break;
                }
            } catch (error) {
                console.log(error);
                socket.emit("paypal/order-error", toClientError(error));
            }
        }
    );

    // --------------------------------------------------
    // stripe - the buyer pays on the page of stripe, the order or the subscription is taken over when stripe
    // reports it at the webhook of the payment method (/payment-webhook/{uuid}), see subscription/handle-webhook
    // --------------------------------------------------

    /** an address on this instance to come back to - only a path is taken, never another host */
    function getReturnUrl(path: unknown, outcome: "success" | "cancel"): string {
        const setting = core.cache.core.get<any>("setting");
        const root = String(setting?.core?.link?.root?.url ?? "").replace(/\/$/, "");
        const target = typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : "/";
        const url = new URL(`${root}${target}`);
        url.searchParams.set("checkout", outcome);
        // stripe puts the id of the checkout in place of this
        return outcome === "success" ? `${url.toString()}&checkout_id={CHECKOUT_SESSION_ID}` : url.toString();
    }

    socket.on(
        "stripe/create-checkout",
        async function (data: {
            type: "article" | "cart";
            uuid: Article["uuid"] | Cart["uuid"];
            payment_method_uuid?: PaymentMethod["uuid"];
            /** the path of the page to come back to */
            return_path?: string;
        }) {
            try {
                const { resource, uuid } = socket.session.data?.issuer?.frontend ?? {};
                if (!resource || !uuid) {
                    throw "can not get issuer from session data";
                }
                let cartData: Cart | null = null;
                switch (data.type) {
                    case "article":
                        cartData = await hook["cart/initialize"](resource, uuid, "stripe");
                        await hook["cart/set-article"](cartData.uuid, [data.uuid]);
                        break;
                    case "cart":
                        cartData = await hook["cart/get"](data.uuid);
                        if (cartData && (cartData.resource !== resource || cartData.resource_uuid !== uuid)) {
                            throw "the cart belongs to someone else";
                        }
                        break;
                    default:
                        throw `invalid type ${data.type}; valid types are article and cart`;
                }
                if (!cartData) {
                    throw "can not get cart data for session issuer";
                }
                const checkout = await hook["payment_method/stripe/create-checkout"](cartData.uuid, {
                    payment_method_uuid: data.payment_method_uuid ?? null,
                    success_url: getReturnUrl(data.return_path, "success"),
                    cancel_url: getReturnUrl(data.return_path, "cancel"),
                    locale: socket.session.data?.locale ?? null
                });
                socket.emit("stripe/checkout-url", { url: checkout.url });
            } catch (error) {
                console.log(error);
                socket.emit("stripe/checkout-error", toClientError(error));
            }
        }
    );

    socket.on(
        "stripe/create-subscription-checkout",
        async function (data: {
            article_uuid: Article["uuid"];
            payment_method_uuid?: PaymentMethod["uuid"];
            return_path?: string;
        }) {
            try {
                // the subscriber is who is signed in on this socket - never someone the page names
                const { resource, uuid } = socket.session.data?.issuer?.frontend ?? {};
                if (!resource || !uuid || resource === "guest") {
                    throw "a subscription needs a signed in member";
                }
                const paymentMethod = data.payment_method_uuid
                    ? core.cache.core.get<PaymentMethod>("payment_method")?.find(item => item.uuid === data.payment_method_uuid)
                    : core.cache.core.get<PaymentMethod>("payment_method")?.find(item => item.type === "stripe" && item.active);
                if (!paymentMethod || paymentMethod.type !== "stripe") {
                    throw "no stripe payment method";
                }
                const member = await getSessionMember();
                const { checkout } = await hook["subscription/start"]({
                    article_uuid: data.article_uuid,
                    payment_method_uuid: paymentMethod.uuid,
                    resource,
                    resource_uuid: uuid,
                    success_url: getReturnUrl(data.return_path, "success"),
                    cancel_url: getReturnUrl(data.return_path, "cancel"),
                    customer_email: (member as { email?: string } | null)?.email ?? null,
                    created_by: uuid
                });
                if (checkout.provider !== "stripe") {
                    throw "unexpected checkout";
                }
                socket.emit("stripe/checkout-url", { url: checkout.url });
            } catch (error) {
                console.log(error);
                socket.emit("stripe/checkout-error", toClientError(error));
            }
        }
    );
}
