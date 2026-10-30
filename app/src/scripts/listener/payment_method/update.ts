import type { Context, ListenerTarget, PaymentMethodUpdate, PaypalPaymentMethodConfig, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, session, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing payment_method uuid";
        }
        const type = getValueFromTarget<PaymentMethodUpdate["type"]>("type", target, "string");
        const code = getValueFromTarget("code", target, "string");
        const name = getValueFromTarget("name", target, "string");
        const description = getValueFromTarget("description", target, "string");
        const active = getValueFromTarget("active", target, "boolean");

        switch (type) {
            case "paypal":
                await hook["payment_method/update"]({
                    uuid,
                    code,
                    name,
                    description,
                    type,
                    active,
                    updated_by,
                    config: {
                        client_id: getValueFromTarget("client_id", target, "string"),
                        client_secret: getValueFromTarget("client_secret", target, "string"),
                        sandbox: getValueFromTarget("sandbox", target, "boolean"),
                        webhook_id: getValueFromTarget<string>("webhook_id", target, "string") || null,
                        button: {
                            layout: getValueFromTarget("layout", target, "string"),
                            color: getValueFromTarget("color", target, "string"),
                            shape: getValueFromTarget("shape", target, "string"),
                            label: getValueFromTarget("label", target, "string"),
                            tagline: getValueFromTarget("tagline", target, "boolean")
                        }
                    }
                });
                break;
            case "stripe":
                await hook["payment_method/update"]({
                    uuid,
                    code,
                    name,
                    description,
                    type,
                    active,
                    updated_by,
                    config: {
                        publishable_key: getValueFromTarget<string>("publishable_key", target, "string")?.trim() || null,
                        secret_key: getValueFromTarget<string>("secret_key", target, "string")?.trim() || null,
                        webhook_secret: getValueFromTarget<string>("webhook_secret", target, "string")?.trim() || null,
                        currency: (getValueFromTarget<string>("currency", target, "string")?.trim() || "eur").toLowerCase()
                    }
                });
                break;
            case "invoice":
                await hook["payment_method/update"]({
                    uuid,
                    code,
                    name,
                    description,
                    type,
                    active,
                    updated_by,
                    config: {
                        payment_period: getValueFromTarget("payment_period", target, "number"),
                        sconto: getValueFromTarget("sconto", target, "number"),
                        limit: getValueFromTarget("limit", target, "number")
                    }
                })
                break;
            default:
                throw `invalid payment type ${type}`;
        }
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Payment method {name} updated successfully.", { name })
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the payment method: {error}", { error })
        );
        throw error;
    }
}
