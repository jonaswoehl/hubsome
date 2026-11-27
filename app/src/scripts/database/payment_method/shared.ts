import type {
    InvoicePaymentMethodConfig,
    PaymentMethod,
    PaypalPaymentMethodConfig,
    StripePaymentMethodConfig
} from "@types";

import { decryptOrNull } from "@src/scripts/shared/password.js";
import setup from "@src/scripts/database/payment_method/setup.js";
import { extendEditorColumns } from "@src/scripts/shared/editor.js";

export type TypeValid = {
    id: PaymentMethod["type"];
    name: string;
};

export const typeValid: TypeValid[] = [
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
    },
    {
        id: "stripe",
        name: "Stripe"
    }
];

export class PayPalConfigInit {
    client_id: PaypalPaymentMethodConfig["client_id"];
    client_secret: PaypalPaymentMethodConfig["client_secret"];
    sandbox: PaypalPaymentMethodConfig["sandbox"];
    webhook_id: PaypalPaymentMethodConfig["webhook_id"];
    button: PaypalPaymentMethodConfig["button"];
    constructor() {
        this.client_id = null;
        this.client_secret = null;
        this.sandbox = true;
        this.webhook_id = null;
        this.button = {
            layout: "vertical",
            color: "gold",
            shape: "rect",
            label: "paypal",
            tagline: false
        };
    }

    public getValidValues = (
        styleOption: keyof PaypalPaymentMethodConfig["button"]
    ): (string | boolean)[] => {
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

    public validateValue = (
        styleOption: keyof PaypalPaymentMethodConfig["button"],
        value: string | boolean
    ) => {
        return this.getValidValues(styleOption).includes(value);
    }
}

export class StripeConfigInit {
    publishable_key: StripePaymentMethodConfig["publishable_key"];
    secret_key: StripePaymentMethodConfig["secret_key"];
    webhook_secret: StripePaymentMethodConfig["webhook_secret"];
    currency: StripePaymentMethodConfig["currency"];
    constructor() {
        this.publishable_key = null;
        this.secret_key = null;
        this.webhook_secret = null;
        this.currency = "eur";
    }
}

export class InvoiceConfigInit {
    payment_period: InvoicePaymentMethodConfig["payment_period"];
    sconto: InvoicePaymentMethodConfig["sconto"];
    limit: InvoicePaymentMethodConfig["limit"];
    constructor() {
        this.payment_period = 14;
        this.sconto = 0;
        this.limit = 0;
    }
}

export async function extend(
    paymentMethodItem: PaymentMethod
): Promise<PaymentMethod> {
    await extendEditorColumns(paymentMethodItem, setup.column);
    switch (paymentMethodItem.type) {
        case "paypal":
            if (!paymentMethodItem.config.client_secret) {
                break;
            }
            paymentMethodItem.config.client_secret = decryptOrNull(
                paymentMethodItem.config.client_secret,
                `the client secret of the payment method ${paymentMethodItem.uuid}`
            );
            break;
        case "stripe":
            if (paymentMethodItem.config.secret_key) {
                paymentMethodItem.config.secret_key = decryptOrNull(paymentMethodItem.config.secret_key, `the secret key of the payment method ${paymentMethodItem.uuid}`);
            }
            if (paymentMethodItem.config.webhook_secret) {
                paymentMethodItem.config.webhook_secret = decryptOrNull(paymentMethodItem.config.webhook_secret, `the webhook secret of the payment method ${paymentMethodItem.uuid}`);
            }
            break;
    }
    paymentMethodItem._resource = "payment_method";
    return paymentMethodItem;
}
