import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.server = null;
        this.client = null;
    }
}

class Client {
    constructor(domain, apiUuid, active) {
        this.domain = /^https\:\/\//gm.test(domain)
            ? domain
            : `https://${domain}`;
        this.api_uuid = apiUuid;
        this.active = active !== undefined ? active : true;
    }
}

class Server {
    constructor(domain, token, active) {
        this.domain = /^https\:\/\//gm.test(domain)
            ? domain
            : `https://${domain}`;
        this.token = token;
        this.overwrite = false;
        this.active = active !== undefined ? active : true;
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreLinkage>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "linkage"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLinkage} data
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function update(data, userUuid) {
    await connection.query(
        "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
        [JSON.stringify(data), userUuid, "core", "linkage"]
    );
}

/**
 *
 * @param {import("@hubsome/types").LinkageServer[] | null} data
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function updateServer(data, userUuid) {
    try {
        const dataCurrent = await get();
        let insertData = null;
        if (data) {
            insertData = [];
            for (const item of data) {
                insertData.push(
                    new Server(item.domain, item.token, item.active)
                );
            }
        }
        dataCurrent.server = insertData;
        await update(dataCurrent, userUuid);
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").LinkageClient[] | null} data
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function updateClient(data, userUuid) {
    try {
        const dataCurrent = await get();
        let insertData = null;
        if (data) {
            insertData = [];
            for (const item of data) {
                insertData.push(
                    new Client(item.domain, item.api_uuid, item.active)
                );
            }
        }
        dataCurrent.client = insertData;
        await update(dataCurrent, userUuid);
    } catch (error) {
        throw error;
    }
}

export { Init, Server, Client, get, update, updateServer, updateClient };
