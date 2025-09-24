import type { ResourceUUID } from "@src/types/index.js";

import { getPaymentMethodData } from "@src/scripts/hook/payment_method/paypal/get-access-token.js";

/**
 * @returns the HTML \<script\> tag to embed in the frontend
 */
export default function (paymentMethodUuid?: ResourceUUID): string {
    const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
    return `<script src="https://www.${paymentMethodData.config.sandbox ? "sandbox." : ""}paypal.com/sdk/js?client-id=${paymentMethodData.config.client_id}&currency=EUR"></script>`;
}
