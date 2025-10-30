import type { Context, ListenerTarget, SettingCoreAccessPrivatePasswordDataset } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const accessData = new database.setting.core.access.Init();
        class PrivatePasswordDataset implements SettingCoreAccessPrivatePasswordDataset {
            value: string;
            description: string | null;
            constructor(value: string) {
                this.value = value;
                this.description = null;
            }
        }
        let tmpPasswordDataset = new PrivatePasswordDataset("");
        accessData.private.password = [];
        for (const item of target) {
            switch (item.attributes.name) {
                case "frontend_member":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.frontend.member.active = item.value;
                    break;
                case "backend_user":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.backend.user.active = item.value;
                    break;
                case "private_active":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.private.active = item.value;
                    break;
                case "private_password_value":
                    if (typeof item.value !== "string") {
                        break;
                    }
                    tmpPasswordDataset.value = item.value;
                    break;
                case "private_password_description":
                    if (item.value !== null && typeof item.value !== "string") {
                        throw ""
                    }
                    tmpPasswordDataset.description = item.value;
                    accessData.private.password.push({
                        value: tmpPasswordDataset.value,
                        description: tmpPasswordDataset.description
                    });
                    tmpPasswordDataset = new PrivatePasswordDataset("");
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
