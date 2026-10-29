import type { ResourceUUID } from "@src/types/index.js";

import shared from "@src/scripts/shared/index.js";
import { getPaymentMethodData } from "@src/scripts/hook/payment_method/paypal/get-access-token.js";
import { escapeAttribute, getButtonStyle, getSdkUrl, type PaypalButtonStyle } from "./shared.js";

export interface PaypalSubscriptionButtonOptions {
    /** the billing plan to subscribe to, see `payment_method/paypal/create-plan` */
    plan_id: string;
    /** handed to paypal with the subscription and back with every notification, e.g. the uuid of a member */
    custom_id?: string | null;
    /** the attribute of the listener that takes the approved subscription, built by the `on` helper - the
     * listener reads its id from the input `subscription_id`. see the `paypal` helper */
    listener_attribute: string;
    /** the id of the button container, a random one if not given */
    query_selector?: string | null;
    /** shown in the container if paypal can not be loaded or reports an error */
    error_text?: string | null;
    /** overrides the button style of the payment method, the label defaults to `subscribe` */
    style?: Partial<PaypalButtonStyle> | null;
    payment_method_uuid?: ResourceUUID | null;
}

/**
 * @returns the HTML of a paypal subscription button. it holds no script: the runtime of hubsome loads the
 * sdk (for subscriptions, in a namespace of its own) and renders the button - on load, and whenever it
 * arrives through an async block or a refresh. once approved, the id of the subscription is written to
 * the input `subscription_id` and the listener is triggered, which checks it with paypal
 * (`payment_method/paypal/get-subscription`) before it counts
 */
export default function (options: PaypalSubscriptionButtonOptions): string {
    if (!options?.plan_id) {
        throw "a paypal subscription button needs a plan id";
    }
    if (!options.listener_attribute) {
        throw "a paypal subscription button needs a listener";
    }
    const paymentMethodData = getPaymentMethodData(options.payment_method_uuid ?? undefined);
    const id = options.query_selector || `paypal-subscription-${shared.uuid.create()}`;
    const style = getButtonStyle(paymentMethodData, { label: "subscribe", ...(options.style ?? {}) });
    return `
        <div id="${escapeAttribute(id)}" class="paypal-subscription" data-paypal-subscription
            data-sdk="${escapeAttribute(getSdkUrl(paymentMethodData, "subscription"))}"
            data-plan="${escapeAttribute(options.plan_id)}"
            data-custom-id="${escapeAttribute(options.custom_id ?? "")}"
            data-style="${escapeAttribute(JSON.stringify(style))}"
            data-error-text="${escapeAttribute(options.error_text ?? "")}">
            <div class="paypal-subscription-button"></div>
            <p class="paypal-subscription-error" role="alert" hidden></p>
            <input type="hidden" name="subscription_id">
            <button type="button" hidden ${options.listener_attribute}></button>
        </div>
    `;
}
