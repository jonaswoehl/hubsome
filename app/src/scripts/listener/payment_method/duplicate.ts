import type {
    Context,
    InvoicePaymentMethodConfig,
    PaymentMethod,
    PaymentMethodInsert,
    PaymentMethodUpdate,
    PaypalPaymentMethodConfig,
    ResourceUUID,
    StripePaymentMethodConfig
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * the first free code of a copy: `{code}_copy`, then `{code}_copy_2`, `{code}_copy_3`, … - the code is unique
 */
function getCodeCopy(code: string): string {
    const paymentMethods = core.cache.core.get<PaymentMethod>("payment_method") ?? [];
    const codes = new Set(paymentMethods.map((item) => item.code));
    for (let index = 1; index < 1000; index++) {
        const codeCopy = index === 1 ? `${code}_copy` : `${code}_copy_${index}`;
        if (!codes.has(codeCopy)) {
            return codeCopy;
        }
    }
    throw `no free code for a copy of ${code}`;
}

/**
 * duplicates a payment method: the credentials of the provider are never copied, they have to be entered anew. the
 * copy is inactive, so it is not offered at the checkout unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const paymentMethod = core.cache.core.getResourceByKey<PaymentMethod>("payment_method", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const title = paymentMethod.name ?? paymentMethod.code;
        const name = locale.translate("{title} (Copy)", { title });
        const code = getCodeCopy(paymentMethod.code);
        // cash and pre payment are no type of PaymentMethodInsert, yet valid for the hook (see typeValid)
        const paymentMethodCreated = await hook["payment_method/create"]({
            code,
            name,
            type: paymentMethod.type,
            description: paymentMethod.description,
            business_uuid: paymentMethod.business_uuid,
            active: false,
            created_by: issuer
        } as PaymentMethodInsert);
        if (!paymentMethodCreated) {
            throw "the copy was not created";
        }
        const shared = {
            uuid: paymentMethodCreated.uuid,
            code,
            name,
            description: paymentMethod.description,
            business_uuid: paymentMethod.business_uuid,
            active: false,
            updated_by: issuer
        };
        let paymentMethodData: PaymentMethodUpdate | null = null;
        switch (paymentMethod.type) {
            case "paypal": {
                const config = paymentMethod.config as PaypalPaymentMethodConfig;
                paymentMethodData = {
                    ...shared,
                    type: "paypal",
                    config: {
                        client_id: null,
                        client_secret: null,
                        sandbox: config.sandbox,
                        webhook_id: null,
                        button: { ...config.button }
                    }
                };
                break;
            }
            case "stripe": {
                const config = paymentMethod.config as StripePaymentMethodConfig;
                paymentMethodData = {
                    ...shared,
                    type: "stripe",
                    config: {
                        publishable_key: null,
                        secret_key: null,
                        webhook_secret: null,
                        currency: config.currency
                    }
                };
                break;
            }
            case "invoice": {
                const config = paymentMethod.config as InvoicePaymentMethodConfig;
                paymentMethodData = {
                    ...shared,
                    type: "invoice",
                    config: {
                        payment_period: config.payment_period,
                        sconto: config.sconto,
                        limit: config.limit
                    }
                };
                break;
            }
            // cash and pre payment have no settings, the copy is complete with its creation
        }
        if (paymentMethodData) {
            await hook["payment_method/update"](paymentMethodData);
        }
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Payment method {name} duplicated as {copy}.", { name: title, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the payment method: {error}", { error })
        );
        throw error;
    }
}
