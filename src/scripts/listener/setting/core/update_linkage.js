import {
    Init,
    Server,
    Client
} from "../../../database/setting/core/linkage.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        const linkageData = new Init();
        linkageData.server = [];
        linkageData.client = [];
        const { uuid: updatedby } = session.getIssuer();

        let linkageServer;
        let linkageClient;

        for (const item of target) {
            switch (item.attributes.name) {
                case "server_domain":
                    linkageServer = new Server(item.value);
                    break;
                case "server_token":
                    linkageServer.token = item.value;
                    break;
                case "server_active":
                    linkageServer.active = item.value;
                    linkageData.server.push(linkageServer);
                    linkageServer = null;
                    break;
                case "client_domain":
                    linkageClient = new Client(item.value);
                    break;
                case "client_api":
                    linkageClient.api_uuid = item.value;
                    break;
                case "client_active":
                    linkageClient.active = item.value;
                    linkageData.client.push(linkageClient);
                    linkageClient = null;
                    break;
            }
        }
        for (const target of ["client", "server"]) {
            if (linkageData[target].length === 0) {
                linkageData[target] = null;
            }
        }
        await hook["setting/core/update-linkage"](linkageData, updatedby);
        await client.refresh();
    } catch (error) {
        throw error;
    }
}
