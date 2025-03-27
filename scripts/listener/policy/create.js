/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const policyData = {
            code: undefined,
            name: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in policyData === false) {
                continue;
            }
            policyData[item.attributes.name] = item.value;
        }
        await hook["policy/create"](policyData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Policy ${policyData.name} erfolgreich erstellt.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Policys: ${error}.`
        );
    }
}
