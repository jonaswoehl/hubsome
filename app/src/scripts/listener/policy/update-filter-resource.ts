import type { Context, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    prefix: string;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, setTempValue, getValue, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { prefix } = options;
        const resource = getValueFromTarget<string>(`filter_${prefix}`, target, "string");
        const policyResourceData = getValue(resource);
        setTempValue(`policy_resource_${prefix}`, policyResourceData);
        const selector = `.policy-item[data-uuid="${prefix}"] .multi-select`;
        await client.refresh(selector);
        client.execute("initializeMultiSelect", selector);
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the policies: {error}.", { error })
        );
    }
}
