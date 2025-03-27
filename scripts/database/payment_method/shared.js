import { decrypt } from "../../shared/password.js";

const typeValid = [
    {
        id: "invoice",
        name: "Rechnung"
    },
    {
        id: "pre_payment",
        name: "Vorkasse"
    },
    {
        id: "cash",
        name: "Barzahlung"
    },
    {
        id: "paypal",
        name: "PayPal"
    }
];

class PayPalConfigInit {
    constructor() {
        this.client_id = null;
        this.client_secret = null;
        this.sandbox = true;
        this.button = {
            layout: "vertical",
            color: "gold",
            shape: "rect",
            label: "paypal",
            tagline: false
        };
    }

    /**
     * @typedef {"layout" | "color" | "shape" | "label" | "tagline"} StyleOption
     */

    /**
     *
     * @param {StyleOption} styleOption
     * @returns {(string | boolean)[]}
     */
    getValidValues(styleOption) {
        switch (styleOption) {
            case "layout":
                return ["vertical", "horizontal"];
            case "color":
                return ["gold", "blue", "silver", "white", "black"];
            case "shape":
                return ["rect", "pill"];
            case "label":
                return ["paypal", "checkout", "buynow", "pay", "installment"];
            case "tagline":
                return [true, false];
        }
    }

    /**
     *
     * @param {StyleOption} styleOption
     * @param {string | boolean} value
     * @returns {boolean}
     */
    validateValue(styleOption, value) {
        return this.getValidValues(styleOption).includes(value);
    }
}

class InvoiceConfigInit {
    constructor() {
        this.payment_period = 14;
        this.sconto = 0;
        this.limit = 0;
    }
}

/**
 *
 * @param {import("@hubsome/types").PaymentMethod} paymentMethodItem
 * @returns {Promise<import("@hubsome/types").PaymentMethod>}
 */
async function extend(paymentMethodItem) {
    if (paymentMethodItem.config) {
        paymentMethodItem.config = JSON.parse(paymentMethodItem.config);
    }
    switch (paymentMethodItem.type) {
        case "paypal":
            if (!paymentMethodItem.config.client_secret) {
                break;
            }
            paymentMethodItem.config.client_secret = decrypt(
                paymentMethodItem.config.client_secret
            );
            break;
    }
    paymentMethodItem._resource = "payment_method";
    return paymentMethodItem;
}

export { typeValid, PayPalConfigInit, InvoiceConfigInit, extend };
