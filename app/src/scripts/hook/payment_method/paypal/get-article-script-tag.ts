import type { ResourceUUID } from "@src/types/index.js";

import shared from "@src/scripts/shared/index.js";
import { getPaymentMethodData } from "@src/scripts/hook/payment_method/paypal/get-access-token.js";
import { getOrderButtonTag } from "./shared.js";

/**
 * @returns the HTML \<script\> tag to embed in the frontend
 */
export default function (
    articleUuid: ResourceUUID,
    buttonQuerySelector: string
): string {
    if (!buttonQuerySelector) {
        buttonQuerySelector = `paypal-button-${shared.uuid.create()}`;
    }
    return getOrderButtonTag(getPaymentMethodData(), "article", articleUuid, buttonQuerySelector);
}
