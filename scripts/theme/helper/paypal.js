import hook from "../../hook/index.js";

/**
 *
 * @param {"script" | "button_article" | "button_cart"} identifier
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (identifier, options) {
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
