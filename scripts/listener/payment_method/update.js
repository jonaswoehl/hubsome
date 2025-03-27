import { PayPalConfigInit } from "../../database/payment_method/shared.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing payment_method uuid";
        }
        const paymentMethodData = {
            uuid,
            code: undefined,
            name: undefined,
            type: undefined,
            config: null,
            active: undefined,
            updated_by
        };
        for (const item of target) {
            if (item.attributes.name in paymentMethodData) {
                paymentMethodData[item.attributes.name] = item.value;
            }
            switch (paymentMethodData.type) {
                case "paypal":
                    if (!paymentMethodData.config) {
                        paymentMethodData.config = new PayPalConfigInit();
                    }
                    switch (item.attributes.name) {
                        case "client_id":
                        case "client_secret":
                        case "sandbox":
                            paymentMethodData.config[item.attributes.name] =
                                item.value;
                            break;
                        case "layout":
                        case "color":
                        case "shape":
                        case "label":
                        case "tagline":
                            paymentMethodData.config.button[
                                item.attributes.name
                            ] = item.value;
                            break;
                    }
                    break;
            }
        }
        await hook["payment_method/update"](paymentMethodData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Zahlungsmethode ${paymentMethodData.name} erfolgreich aktualisiert.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Zahlungsmethode: ${error}`
        );
        throw error;
    }
}
