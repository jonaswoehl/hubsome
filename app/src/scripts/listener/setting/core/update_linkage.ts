import type { Context, ListenerTarget, SettingCoreLinkage, SettingCoreLinkageRaw } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook } = utility;
    try {
        const linkageData = new database.setting.core.linkage.Init() as SettingCoreLinkageRaw;
        linkageData.server = [];
        linkageData.client = [];
        const { uuid: updatedby } = session.getIssuer();

        let linkageServer = new database.setting.core.linkage.Server("", "");
        let linkageClient = new database.setting.core.linkage.Client("", "");

        for (const item of target) {
            switch (item.attributes.name) {
                case "server_domain":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    linkageServer.domain = item.value;
                    break;
                case "server_token":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    linkageServer.token = item.value;
                    break;
                case "server_active":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    linkageServer.active = item.value;
                    linkageData.server.push(linkageServer);
                    linkageServer = new database.setting.core.linkage.Server("", "");
                    break;
                case "client_domain":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    linkageClient.domain = item.value;
                    break;
                case "client_api":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    linkageClient.api_uuid = item.value;
                    break;
                case "client_active":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    linkageClient.active = item.value;
                    linkageData.client.push(linkageClient);
                    linkageClient = new database.setting.core.linkage.Client("", "");
                    break;
            }
        }
        for (const target of ["client", "server"] as const) {
            if (!linkageData[target]?.length) {
                linkageData[target] = null;
            }
        }
        const { token_created } = await hook["setting/core/update-linkage"](linkageData, updatedby);
        await client.refresh();
        // after the refresh, which renders the rows the tokens are shown in - this is the only time
        // they are available in plain text
        for (const item of token_created) {
            client.execute("revealToken", `[data-linkage-token="${item.token_uuid}"]`, item.token);
        }
    } catch (error) {
        throw error;
    }
}
