import type { HelperOptions } from "handlebars";
import Handlebars from "handlebars";

import { escapeAttribute } from "@src/scripts/hook/payment_method/paypal/shared.js";

/**
 * stripe in a theme - a button that sends the buyer to the checkout page of stripe and back to this page
 * (with `?checkout=success&checkout_id=…` or `?checkout=cancel`). the order or the subscription is taken
 * over when stripe reports it at the webhook of the payment method, not on the way back:
 * - `{{stripe "button_article" uuid=…}}`: buys one article
 * - `{{stripe "button_cart" uuid=…}}`: pays a cart of the visitor
 * - `{{stripe "button_subscription" article_uuid=…}}`: subscribes the signed in member to an article (see
 *   `subscription/start`) - a `subscription.update` event follows once stripe confirmed it
 * optional: `text` (the label, "Pay with Stripe" by default), `class`, `payment_method_uuid` (the first active
 * stripe method by default), `error_text`. the runtime of hubsome handles the click, so the button works in
 * async blocks and after refreshes
 */
export default function (
    identifier: "button_article" | "button_cart" | "button_subscription",
    options: HelperOptions
) {
    try {
        const hash = options.hash ?? {};
        const attribute: Record<string, string> = {};
        switch (identifier) {
            case "button_article":
            case "button_cart":
                if (!hash.uuid) {
                    throw `a stripe ${identifier} needs a uuid`;
                }
                attribute["data-stripe-checkout"] = identifier === "button_article" ? "article" : "cart";
                attribute["data-uuid"] = hash.uuid;
                break;
            case "button_subscription":
                if (!hash.article_uuid) {
                    throw "a stripe subscription button needs an article_uuid";
                }
                attribute["data-stripe-checkout"] = "subscription";
                attribute["data-article-uuid"] = hash.article_uuid;
                break;
            default:
                throw `invalid stripe identifier ${identifier}`;
        }
        if (hash.payment_method_uuid) {
            attribute["data-payment-method-uuid"] = hash.payment_method_uuid;
        }
        if (hash.error_text) {
            attribute["data-error-text"] = hash.error_text;
        }
        const attributeString = Object.entries(attribute)
            .map(([name, value]) => `${name}="${escapeAttribute(value)}"`)
            .join(" ");
        return new Handlebars.SafeString(
            `<button type="button" class="${escapeAttribute(hash.class ?? "stripe-checkout")}" ${attributeString}>${Handlebars.escapeExpression(hash.text ?? "Pay with Stripe")}</button>`
        );
    } catch (error) {
        console.log(error);
        return "";
    }
}
