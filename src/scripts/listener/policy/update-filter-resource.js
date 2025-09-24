/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook, setTempValue, getValue } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { prefix } = options;
        const { value: resource } = target.find(function (item) {
            return item.attributes.name === `filter_${prefix}`;
        });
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
            `Fehler beim Erstellen der Policys: ${error}.`
        );
    }
}
