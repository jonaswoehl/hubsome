import type { Context, ListenerTarget, PaymentMethodInsert } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const paymentMethodData: PaymentMethodInsert = {
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            created_by
        };
        await hook["payment_method/create"](paymentMethodData);
        await completeCreate(client, "payment_method");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Payment method {name} created successfully.", { name: paymentMethodData.name })
        );
        client.execute(
            "toggleOverlay",
            "#overlay-payment_method-create",
            false
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the payment method: {error}", { error })
        );
        throw error;
    }
}
