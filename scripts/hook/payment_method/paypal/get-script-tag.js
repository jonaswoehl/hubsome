import { getPaymentMethodData } from "./get-access-token.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} [paymentMethodUuid] 
 * @returns {string} the HTML \<script\> tag to embed in the frontend
 */
export default function (paymentMethodUuid) {
    const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
    return `<script src="https://www.${paymentMethodData.config.sandbox ? "sandbox." : ""}paypal.com/sdk/js?client-id=${paymentMethodData.config.client_id}&currency=EUR"></script>`
}