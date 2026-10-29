import type { HelperOptions } from "handlebars";
import Handlebars from "handlebars";
import hook from "@src/scripts/hook/index.js";
import on from "@src/scripts/helper/on.js";
import shared from "@src/scripts/shared/index.js";

/**
 * paypal in a theme:
 * - `{{paypal "script"}}`: the sdk for the order buttons below, `intent="subscription"` loads it for subscriptions
 * - `{{paypal "button_article" uuid=…}}`, `{{paypal "button_cart" uuid=…}}`: a one-time order
 * - `{{paypal "button_subscription" plan_id=… custom_id=… listener=…}}`: a subscription of a billing plan (see
 *   `payment_method/paypal/create-plan`). needs no script tag and works in async blocks and refreshes. once
 *   approved, the listener is triggered with the id of the subscription in the input `subscription_id`.
 *   optional: `error_text`, `query_selector`, `payment_method_uuid`, `layout`, `color`, `shape`, `label`
 */
export default function (
    identifier: "script" | "button_article" | "button_cart" | "button_subscription",
    options: HelperOptions
) {
    try {
        switch (identifier) {
            case "script":
                return new Handlebars.SafeString(hook["payment_method/paypal/get-script-tag"](
                    options.hash.payment_method_uuid,
                    { intent: options.hash.intent === "subscription" ? "subscription" : "capture" }
                ));
            case "button_article":
                return hook["payment_method/paypal/get-article-script-tag"](
                    options.hash.uuid,
                    options.hash.query_selector
                );
            case "button_cart":
                return hook["payment_method/paypal/get-cart-script-tag"](
                    options.hash.uuid,
                    options.hash.query_selector
                );
            case "button_subscription": {
                if (!options.hash.listener) {
                    throw "a paypal subscription button needs a listener";
                }
                const id = options.hash.query_selector || `paypal-subscription-${shared.uuid.create()}`;
                // the listener is registered like any {{on}} - only listeners of the theme, bound to this session
                const listenerAttribute = String(on("click", options.hash.listener, {
                    ...options,
                    hash: {
                        target: `#${id} input[name=subscription_id]`,
                        target_scope: "document"
                    }
                } as HelperOptions));
                if (!listenerAttribute) {
                    throw `listener ${options.hash.listener} not found`;
                }
                const style = Object.fromEntries(
                    ["layout", "color", "shape", "label"]
                        .filter(key => options.hash[key])
                        .map(key => [key, options.hash[key]])
                );
                return new Handlebars.SafeString(hook["payment_method/paypal/get-subscription-button-tag"]({
                    plan_id: options.hash.plan_id,
                    custom_id: options.hash.custom_id ?? null,
                    listener_attribute: listenerAttribute,
                    query_selector: id,
                    error_text: options.hash.error_text ?? null,
                    style,
                    payment_method_uuid: options.hash.payment_method_uuid ?? null
                }));
            }
        }
    } catch (error) {
        console.log(error);
        return "";
    }
}
