import type {
    SettingCoreLinkage,
    LinkageClient,
    LinkageServer,
    ResourceUUID,
    SettingRaw,
    LinkageClientRaw,
    LinkageClientTokenCreated,
    SettingCoreLinkageRaw
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import * as tokenData from "@src/scripts/database/token/data.js";
import { resolve } from "@src/scripts/shared/issuer.js";
import { getEncryptedKeyId } from "@src/scripts/shared/password.js";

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
    token_uuid: LinkageClient["token_uuid"];
    token: LinkageClient["token"];
    active: LinkageClient["active"];
    constructor(domain: string, apiUuid: ResourceUUID, active?: boolean, tokenUuid?: ResourceUUID | null, token?: string | null) {
        this.domain = /^https\:\/\//gm.test(domain)
            ? domain
            : `https://${domain}`;
        this.api_uuid = apiUuid;
        this.token_uuid = tokenUuid ?? null;
        this.token = token ?? null;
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
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "linkage"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "linkage") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(
    data: SettingCoreLinkageRaw,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "linkage"]
    );
}

export async function updateServer(
    data: LinkageServer[] | null,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    const dataCurrent = await get();
    // the token of the other instance is sent with every request to it, so it is kept encrypted rather than hashed
    dataCurrent.server =
        data?.map(function (item) {
            const token = item.token && !getEncryptedKeyId(item.token) ? shared.password.encrypt(item.token) : item.token;
            return new Server(item.domain, token, item.active);
        }) ?? null;
    await update(dataCurrent, userUuid);
}

/**
 * stores the clients - each one keeps the token it already has as long as it still points to the
 * same api. a new one, or one moved to another api, gets a token of its own, and the token of a
 * client that is gone, or was moved, is revoked
 *
 * @returns the tokens created - in plain text, as the other instance has to be given them once
 */
export async function updateClient(
    data: LinkageClientRaw[] | null,
    userUuid: ResourceUUID
): Promise<LinkageClientTokenCreated[]> {
    const dataCurrent = await get();
    const previous = dataCurrent.client ?? [];
    const kept = new Set<ResourceUUID>();
    const created: LinkageClientTokenCreated[] = [];
    const client: Client[] = [];
    for (const item of data ?? []) {
        const entry = new Client(item.domain, item.api_uuid, item.active);
        const match = previous.find(function (previousItem) {
            return new Client(previousItem.domain, previousItem.api_uuid).domain === entry.domain
                && previousItem.api_uuid === entry.api_uuid
                && previousItem.token_uuid
                && previousItem.token
                && !kept.has(previousItem.token_uuid);
        });
        if (match?.token_uuid && match.token) {
            entry.token_uuid = match.token_uuid;
            entry.token = match.token;
        } else {
            const token = shared.token.create(20);
            entry.token_uuid = await tokenData.create({
                resource: "api",
                resource_uuid: entry.api_uuid,
                type: "access",
                token,
                name: `Linkage ${entry.domain}`
            });
            entry.token = shared.password.encrypt(token);
            created.push({ domain: entry.domain, token_uuid: entry.token_uuid, token });
        }
        kept.add(entry.token_uuid);
        client.push(entry);
    }
    for (const item of previous) {
        if (item.token_uuid && !kept.has(item.token_uuid)) {
            await tokenData.remove(item.token_uuid);
        }
    }
    dataCurrent.client = client.length > 0 ? client : null;
    await update(dataCurrent, userUuid);
    return created;
}

