import { Init } from "../../../database/setting/core/access.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const accessData = new Init();
        class PrivatePasswordDataset {
            constructor() {
                this.value = null;
                this.description = null;
            }
        }
        let tmpPasswordDataset = new PrivatePasswordDataset();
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
                case "private_password_value":
                    if (!item.value) {
                        break;
                    }
                    tmpPasswordDataset.value = item.value;
                    break;
                case "private_password_description":
                    tmpPasswordDataset.description = item.value;
                    accessData.private.password.push(tmpPasswordDataset);
                    tmpPasswordDataset = new PrivatePasswordDataset();
                    break;
            }
        }
        await hook["setting/core/update-access"](accessData, updated_by);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            "Einstellungen erfolgreich aktualisiert."
        );
    } catch (error) {
        throw error;
    }
}
