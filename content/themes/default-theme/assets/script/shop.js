/**
 * the client part of the shop example (views/cart.hbs): hubsome tells the page with the client event
 * `checkout-complete` that a PayPal payment is complete - the order exists, the cart is gone. the page then shows the
 * same confirmation as after Stripe: `?checkout=success`, with the order number. `checkout-error` (a PayPal or
 * Stripe checkout could not be started, e.g. an article sold out) shows the notice `#cart-checkout-error` with the
 * text of its code - the texts are rendered into its data attributes, so they are translated
 *
 * a refresh (every listener of the cart refreshes `main`) does not run the scripts it brings - the PayPal button of
 * `{{paypal "button_cart"}}` is one. after a refresh its script is run again, once the SDK is there
 *
 * a module script in the head runs before the runtime of hubsome (loaded at the end of the body) - so it waits
 */
function renderPaypalButtons() {
    if (!window.paypal) {
        return;
    }
    for (const script of document.querySelectorAll(".cart-provider script:not([src])")) {
        const container = script.previousElementSibling;
        if (!container || container.childElementCount > 0) {
            continue;
        }
        const copy = document.createElement("script");
        // the content security policy of the website (Settings → System) runs a script with the nonce of the page only
        copy.nonce = document.querySelector("script[nonce]")?.nonce ?? "";
        copy.textContent = script.textContent;
        script.replaceWith(copy);
    }
}

function bind() {
    window.hubsome.on("render", renderPaypalButtons);
    window.hubsome.on("checkout-complete", function (detail) {
        const url = new URL(window.location.href);
        url.search = "";
        url.searchParams.set("checkout", "success");
        if (detail?.reference_number) {
            url.searchParams.set("order", detail.reference_number);
        }
        window.location.assign(url.toString());
    });
    window.hubsome.on("checkout-error", function (detail) {
        const notice = document.getElementById("cart-checkout-error");
        if (!notice) {
            return;
        }
        const stock = detail?.code === "sold_out" || detail?.code === "insufficient_stock";
        notice.textContent = stock ? notice.dataset.textStock : notice.dataset.textDefault;
        notice.hidden = false;
    });
}

if (window.hubsome) {
    bind();
} else {
    window.addEventListener("load", bind, { once: true });
}
