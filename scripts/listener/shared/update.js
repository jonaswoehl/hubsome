import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid, resource_alias } = options;
        const sharedData = {
            uuid,
            slug: undefined,
            page_uuid: undefined,
            field: [],
            updated_by
        }
        for (const item of target) {
            switch (item.attributes.name) {
                default:
                    if (item.attributes.name in sharedData) {
                        sharedData[item.attributes.name] = item.value;
                        continue
                    }
                    sharedData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    })
                    break;
            }
        }
        const updated = await hook["shared/update"](sharedData, resource_alias);
        console.log(updated)
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Element erfolgreich aktualisiert.`);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Fehler bei der Aktualisierung des Elements: ${error}`);
        throw error
    } 
}