import type { PaymentMethod, PaymentMethodPaypalRaw, PaypalPaymentMethodConfig } from "@src/types/index.js";

/** the button style of a payment method, with defaults for a method saved without one */
export type PaypalButtonStyle = Omit<PaypalPaymentMethodConfig["button"], "label"> & { label: string };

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

/** a value inside an html attribute in double quotes */
export function escapeAttribute(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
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
        <script>
            (function () {
                let resolveOrder = null;
                socket.on("paypal/order-id", function (orderId) {
                    if (resolveOrder) {
                        resolveOrder(orderId);
                        resolveOrder = null;
                    }
                });
                socket.on("paypal/order-status", function (data) {
                    console.log(data);
                });
                paypal.Buttons({
                    fundingSource: paypal.FUNDING.PAYPAL,
                    style: ${JSON.stringify(style)},
                    createOrder: function () {
                        return new Promise(function (resolve) {
                            resolveOrder = resolve;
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
