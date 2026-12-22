import escapeHtml from "escape-html";
import { getNonceAttribute } from "@src/scripts/shared/csp.js";
import type { PaymentMethod, PaymentMethodPaypalRaw, PaypalPaymentMethodConfig } from "@src/types/index.js";

/** what the js sdk of paypal is loaded for - one-time payments (orders) or subscriptions */
export type PaypalSdkIntent = "capture" | "subscription";

/** the button style of a payment method, with defaults for a method saved without one */
export type PaypalButtonStyle = Omit<PaypalPaymentMethodConfig["button"], "label"> & { label: string };

/**
 * the address of the js sdk of paypal. the host follows the sandbox mode of the method, the client id is
 * public by design. subscriptions need `vault=true&intent=subscription` - an sdk loaded for orders can
 * not create them, and the sdk can only be loaded once per page and namespace
 */
export function getSdkUrl(paymentMethod: PaymentMethod<PaymentMethodPaypalRaw>, intent: PaypalSdkIntent = "capture"): string {
    if (!paymentMethod.config?.client_id) {
        throw "the paypal payment method has no client id";
    }
    const query = new URLSearchParams({
        "client-id": paymentMethod.config.client_id,
        currency: "EUR"
    });
    if (intent === "subscription") {
        query.set("vault", "true");
        query.set("intent", "subscription");
    }
    return `https://www.${paymentMethod.config.sandbox ? "sandbox." : ""}paypal.com/sdk/js?${query.toString()}`;
}

export function getButtonStyle(paymentMethod: PaymentMethod<PaymentMethodPaypalRaw>, override?: Partial<PaypalButtonStyle>): PaypalButtonStyle {
    const button: Partial<PaypalPaymentMethodConfig["button"]> = paymentMethod.config?.button ?? {};
    return {
        layout: button.layout ?? "vertical",
        color: button.color ?? "gold",
        shape: button.shape ?? "rect",
        label: button.label ?? "paypal",
        tagline: button.tagline ?? false,
        ...(override ?? {})
    };
}

/**
 * a value inside an html attribute in double quotes
 */
export function escapeAttribute(value: unknown): string {
    return escapeHtml(String(value ?? ""));
}

/**
 * the script of a paypal button for a one-time order of an article or a cart (`{{paypal "button_article"}}`,
 * `{{paypal "button_cart"}}`), needs the sdk of `{{paypal "script"}}`. the socket handlers are registered
 * once per button rather than on every click, and only the button that asked takes the order id
 */
export function getOrderButtonTag(
    paymentMethod: PaymentMethod<PaymentMethodPaypalRaw>,
    type: "article" | "cart",
    uuid: string,
    buttonQuerySelector: string
): string {
    const style = getButtonStyle(paymentMethod);
    return `
        <div id="${escapeAttribute(buttonQuerySelector)}"></div>
        <script${getNonceAttribute()}>
            (function () {
                let resolveOrder = null;
                let rejectOrder = null;
                socket.on("paypal/order-id", function (orderId) {
                    if (resolveOrder) {
                        resolveOrder(orderId);
                        resolveOrder = null;
                        rejectOrder = null;
                    }
                });
                // e.g. an article sold out - the button stops instead of waiting (the theme gets "checkout-error")
                socket.on("paypal/order-error", function (data) {
                    if (rejectOrder) {
                        rejectOrder(new Error(data && data.error));
                        resolveOrder = null;
                        rejectOrder = null;
                    }
                });
                socket.on("paypal/order-status", function (data) {
                    console.log(data);
                });
                paypal.Buttons({
                    fundingSource: paypal.FUNDING.PAYPAL,
                    style: ${JSON.stringify(style)},
                    createOrder: function () {
                        return new Promise(function (resolve, reject) {
                            resolveOrder = resolve;
                            rejectOrder = reject;
                            socket.emit("paypal/create-order", {
                                type: ${JSON.stringify(type)},
                                uuid: ${JSON.stringify(uuid)},
                                payment_method_uuid: ${JSON.stringify(paymentMethod.uuid)}
                            });
                        });
                    },
                    onApprove: function (data) {
                        socket.emit("paypal/order-status", {
                            status: "approved",
                            payment_method_uuid: ${JSON.stringify(paymentMethod.uuid)},
                            paypal_order_id: data.orderID,
                            paypal_payer_id: data.payerID,
                            paypal_payment_id: data.paymentID
                        });
                    }
                }).render(${JSON.stringify("#" + buttonQuerySelector)});
            })();
        </script>
    `;
}
