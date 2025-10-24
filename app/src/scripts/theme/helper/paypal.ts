import type { HelperOptions } from "handlebars";
import hook from "@src/scripts/hook/index.js";

export default function (
    identifier: "script" | "button_article" | "button_cart",
    options: HelperOptions
) {
    try {
        switch (identifier) {
            case "script":
                return hook["payment_method/paypal/get-script-tag"]();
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
        }
    } catch (error) {
        console.log(error);
        return "";
    }
}
