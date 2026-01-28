import type { SettingCoreLink, SettingRaw } from "@types";

import * as config from "@src/config.js";
import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreLink {
    root: SettingCoreLink["root"];
    backend: SettingCoreLink["backend"];
    constructor() {
        this.root = {
            name: config.app.name,
            url: config.app.url !== "https://localhost" ? config.app.url : `${config.app.url}:${config.app.port.https}`
        };
        this.backend = {
            namespace: "@hubsome"
        };
    }
}

export async function get(): Promise<SettingCoreLink> {
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "link"]
    );
    const settingRow = rows.at(0);
    if (!settingRow?.data || settingRow.type !== "link") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function getRoot(): Promise<SettingCoreLink["root"]> {
    const linkData = await get();
    return linkData.root;
}

export async function update(linkData: SettingCoreLink): Promise<void> {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(linkData), "core", "link"]
    );
}

export async function updateRoot(
    rootData: SettingCoreLink["root"]
): Promise<void> {
    const linkData = await get();
    linkData.root = rootData;
    await update(linkData);
}
