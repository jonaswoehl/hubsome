import type {
    ResourceUUID,
    SettingRaw,
    SettingThemeView,
    SettingThemeViewMapping
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingThemeView {
    mapping: SettingThemeView["mapping"];
    constructor() {
        this.mapping = null;
    }
}

class MappingInit implements SettingThemeViewMapping {
    tag_uuid: SettingThemeViewMapping["tag_uuid"];
    view: SettingThemeViewMapping["view"];
    type: SettingThemeViewMapping["type"];
    constructor(
        tagUuid: ResourceUUID,
        view: string,
        type: SettingThemeViewMapping["type"]
    ) {
        this.tag_uuid = tagUuid;
        this.view = view;
        this.type = type;
    }
}

async function initialize(): Promise<SettingThemeView> {
    const init = new Init();
    await update(init);
    return init;
}

function validate(viewSetting: SettingThemeView): boolean {
    const blueprint = new Init();
    const bluePrintMapping = new MappingInit("", "", "view");
    for (const key in blueprint) {
        if (key in viewSetting === false) {
            throw `missing key ${key}`;
        }
        if (blueprint.mapping) {
            for (const mappingItem of blueprint.mapping) {
                for (const key in mappingItem) {
                    if (key in bluePrintMapping === false) {
                        throw `missing key ${key}`;
                    }
                }
            }
        }
    }
    return true;
}

export async function get(): Promise<SettingThemeView> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["theme", "view"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "view") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    try {
        validate(data);
        return data;
    } catch (error) {
        const init = await initialize();
        return init;
    }
}

export async function update(viewSetting: SettingThemeView): Promise<void> {
    validate(viewSetting);
    await connection.query(
        "UPDATE setting SET data = $1 WHERE kind = $2 AND type = $3",
        [viewSetting, "theme", "view"]
    );
}
