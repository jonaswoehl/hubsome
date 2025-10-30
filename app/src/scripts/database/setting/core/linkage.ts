import type {
    SettingCoreLinkage,
    LinkageClient,
    LinkageServer,
    ResourceUUID,
    SettingRaw,
    LinkageClientRaw,
    SettingCoreLinkageRaw
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreLinkage {
    server: SettingCoreLinkage["server"];
    client: SettingCoreLinkage["client"];
    constructor() {
        this.server = null;
        this.client = null;
    }
}

export class Client implements LinkageClientRaw {
    domain: LinkageClient["domain"];
    api_uuid: LinkageClient["api_uuid"];
    active: LinkageClient["active"];
    constructor(domain: string, apiUuid: ResourceUUID, active?: boolean) {
        this.domain = /^https\:\/\//gm.test(domain)
            ? domain
            : `https://${domain}`;
        this.api_uuid = apiUuid;
        this.active = active !== undefined ? active : true;
    }
}

export class Server implements LinkageServer {
    domain: LinkageServer["domain"];
    token: LinkageServer["token"];
    overwrite: LinkageServer["overwrite"];
    active: LinkageServer["active"];
    constructor(domain: string, token: string, active?: boolean) {
        this.domain = /^https\:\/\//gm.test(domain)
            ? domain
            : `https://${domain}`;
        this.token = token;
        this.overwrite = false;
        this.active = active !== undefined ? active : true;
    }
}

export async function get(): Promise<SettingCoreLinkageRaw> {
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "linkage"]
    );
    const settingRow = rows.at(0);
    if (!settingRow?.data || settingRow.type !== "linkage") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(
    data: SettingCoreLinkageRaw,
    userUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
        [JSON.stringify(data), userUuid, "core", "linkage"]
    );
}

export async function updateServer(
    data: LinkageServer[] | null,
    userUuid: ResourceUUID
): Promise<void> {
    const dataCurrent = await get();
    dataCurrent.server =
        data?.map(function (item) {
            return new Server(item.domain, item.token, item.active);
        }) ?? null;
    await update(dataCurrent, userUuid);
}

export async function updateClient(
    data: LinkageClientRaw[] | null,
    userUuid: ResourceUUID
): Promise<void> {
    const dataCurrent = await get();
    dataCurrent.client =
        data?.map(function (item) {
            return new Client(item.domain, item.api_uuid, item.active);
        }) ?? null;
    await update(dataCurrent, userUuid);
}
