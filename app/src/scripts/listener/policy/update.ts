import type { Context, ListenerTarget, PolicyResource, PolicyUpdate, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const policyData: PolicyUpdate = {
            uuid,
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            active: getValueFromTarget("active", target, "boolean"),
            item: [],
            updated_by
        };
        const items: Record<string, {
            resource: PolicyResource | null,
            resource_uuid: string[],
            inverse: boolean
        }> = {};
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (/filter_|resource_|inverse_/gm.test(item.attributes.name)) {
                const [property, uuid] = item.attributes.name.split("_");
                if (!property || !uuid) {
                    continue
                }
                if (!items[uuid]) {
                    items[uuid] = {
                        resource: null,
                        resource_uuid: [],
                        inverse: false
                    };
                }
                switch (property) {
                    case "resource":
                        if (typeof item.value !== "string") {
                            continue
                        }
                        items[uuid].resource_uuid = item.value.split(",");
                        break;
                    case "filter":
                        if (typeof item.value !== "string") {
                            continue
                        }
                        switch (item.value) {
                            case "business":
                            case "member":
                            case "membership":
                                items[uuid].resource = item.value;
                                break;
                            default:
                                throw `invalid resource ${item.value}, valid resources are business, member, membership`
                        }
                        
                    case "inverse":
                        if (typeof item.value !== "boolean") {
                            continue
                        }
                        items[uuid].inverse = item.value;
                        break;
                }
                continue;
            }
        }
        if (Object.keys(items).length > 0) {
            for (const key in items) {
                const item = items[key];
                if (!item?.resource) {
                    throw "invalid item"
                }
                policyData.item!.push({
                    resource: item.resource,
                    resource_uuid: item.resource_uuid
                });
            }
        } else {
            policyData.item = null;
        }
        await hook["policy/update"](policyData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Policy {name} updated successfully.", { name: policyData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while editing the policies: {error}", { error })
        );
        throw error;
    }
}
