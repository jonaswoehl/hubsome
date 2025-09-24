/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const policyData = {
            uuid,
            code: undefined,
            name: undefined,
            active: undefined,
            item: [],
            field: [],
            updated_by
        };
        const items = {};
        for (const item of target) {
            if (/filter_|resource_|inverse_/gm.test(item.attributes.name)) {
                const [property, uuid] = item.attributes.name.split("_");
                if (uuid in items === false) {
                    items[uuid] = {
                        resource: null,
                        resource_uuid: [],
                        inverse: false
                    };
                }
                switch (property) {
                    case "resource":
                        items[uuid].resource_uuid = item.value.split(",");
                        break;
                    case "filter":
                        items[uuid].resource = item.value;
                        break;
                    case "inverse":
                        items[uuid].inverse = item.value;
                        break;
                }
                continue;
            }
            switch (item.attributes.name) {
                default:
                    if (item.attributes.name in policyData) {
                        policyData[item.attributes.name] = item.value;
                        continue;
                    }
                    policyData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        if (Object.keys(items).length > 0) {
            for (const key in items) {
                policyData.item.push(items[key]);
            }
        } else {
            policyData.item = null;
        }
        await hook["policy/update"](policyData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Policy ${policyData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Bearbeiten der Policys: ${error}`
        );
        throw error;
    }
}
