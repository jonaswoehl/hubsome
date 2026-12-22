import { getNonceAttribute } from "@src/scripts/shared/csp.js";
import type { ResourceUUID } from "@src/types/index.js";

import { getPaymentMethodData } from "@src/scripts/hook/payment_method/paypal/get-access-token.js";
import { escapeAttribute, getSdkUrl, type PaypalSdkIntent } from "./shared.js";

/**
 * @returns the HTML \<script\> tag to embed in the frontend - the sdk for orders (article and cart buttons) or,
 * with `intent: "subscription"`, for subscriptions. the subscription button loads its sdk on its own
 */
export default function (paymentMethodUuid?: ResourceUUID, options?: { intent?: PaypalSdkIntent }): string {
    const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
    return `<script${getNonceAttribute()} src="${escapeAttribute(getSdkUrl(paymentMethodData, options?.intent))}"></script>`;
}
