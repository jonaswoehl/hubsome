import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const memberData = {
            uuid,
            first_name: undefined,
            last_name: undefined,
            email: undefined,
            business_uuid: undefined,
            gender_uuid: undefined,
            active: undefined,
            updated_by
        }
        for (const item of target) {
            switch (item.attributes.name) {
                case "business":
                    memberData.business_uuid = item.value;
                    break;
                case "gender":
                    memberData.gender_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in memberData === false) {
                        continue
                    }
                    memberData[item.attributes.name] = item.value;
                    break;
            }
        }
        console.log(memberData);
        await hook["member/update"](memberData);
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Mitglied ${memberData.first_name} ${memberData.last_name} erfolgreich aktualisiert.`);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Fehler bei der Aktualisierung des Mitglieds: ${error}`);
        throw error
    } 
}