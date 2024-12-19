import { Init } from "../../../database/setting/core/access.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const accessData = new Init();
        accessData.private.password = [];
        for (const item of target) {
            switch (item.attributes.name) {
                case "frontend_advisor":
                    accessData.frontend.advisor.active = item.value;
                    break;
                case "frontend_member":
                    accessData.frontend.member.active = item.value;
                    break;
                case "backend_user":
                    accessData.backend.user.active = item.value;
                    break;
                case "private_active":
                    accessData.private.active = item.value;
                    break;
                case "private_password":
                    if (!item.value) {
                        break;
                    }
                    accessData.private.password.push(item.value);
                    break;
                
            }
        }
        await hook["setting/core/update-access"](accessData, updated_by);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", "Einstellungen erfolgreich aktualisiert.");
    } catch(error) {
        throw error
    }
}