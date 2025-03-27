import { create } from "../../../shared/uuid.js";
import { getPaymentMethodData } from "./get-access-token.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} articleUuid
 * @param {string} buttonQuerySelector
 * @returns {string} the HTML \<script\> tag to embed in the frontend
 */
export default function (articleUuid, buttonQuerySelector) {
    if (!buttonQuerySelector) {
        const uuid = create();
        buttonQuerySelector = `paypal-button-${uuid}`;
    }
    const paymentMethodData = getPaymentMethodData();
    return `
        <div id="${buttonQuerySelector}"></div>
        <script>
            paypal.Buttons({
                fundingSource: paypal.FUNDING.PAYPAL,
                style: {
                    layout: "${paymentMethodData.config.button.layout}",
                    color: "${paymentMethodData.config.button.color}",
                    shape: "${paymentMethodData.config.button.shape}",
                    label: "${paymentMethodData.config.button.label}",
                    tagline: ${paymentMethodData.config.button.tagline}
                },
                createOrder: async function() {
                    return new Promise(function(resolve, reject) {
                        try {
                            socket.emit("paypal/create-order", {
                                type: "article",
                                uuid: "${articleUuid}",
                                payment_method_uuid: "${paymentMethodData.uuid}"
                            });
                            socket.on("paypal/order-id", function(orderId) {
                                resolve(orderId)
                            })
                        } catch(error) {
                            reject(error)
                        }
                    })
                },
                onApprove: function(data) {
                    socket.emit("paypal/order-status", {
                        status: "approved",
                        payment_method_uuid: "${paymentMethodData.uuid}",
                        paypal_order_id: data.oderID,
                        paypal_payer_id: data.payerID,
                        paypal_payment_id: data.paymentID
                    });
                    socket.on("paypal/order-status", function(data) {
                        console.log(data)
                    });
                }
            }).render("#${buttonQuerySelector}")
        </script>
    `;
}
