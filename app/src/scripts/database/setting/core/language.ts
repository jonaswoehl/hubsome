import type {
    Country,
    CountryRaw,
    SettingCoreLanguage,
    SettingCoreLanguageRaw,
    SettingRaw
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import database from "@src/scripts/database/index.js";

import { uuidLocaleDefault } from "../../country/setup.js";

export class Init implements SettingCoreLanguageRaw {
    available: SettingCoreLanguageRaw["available"];
    method: SettingCoreLanguage["method"];
    constructor() {
        this.available = [uuidLocaleDefault];
        this.method = "parameter";
    }
}

export async function get(): Promise<SettingCoreLanguageRaw> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "language"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "language") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function getAvailable(): Promise<CountryRaw[] | null> {
    const languageData = await get();
    if (!languageData?.available) {
        return null;
    }
    const tmpArray = [];
    for (const item of languageData.available) {
        const countryData = await database.country.data.get(item);
        if (!countryData) {
            throw `no country found for uuid ${item}`;
        }
        tmpArray.push(countryData);
    }
    return tmpArray;
}

export async function update(
    languageData: SettingCoreLanguageRaw
): Promise<void> {
    await connection.query(
        "UPDATE setting SET data = $1 WHERE kind = $2 AND type = $3",
        [languageData, "core", "language"]
    );
}

export async function updateAvailable(
    availableData: SettingCoreLanguageRaw["available"]
): Promise<void> {
    const languageData = await get();
    if (!languageData) {
        throw "no language data found";
    }
    languageData.available = availableData;
    await update(languageData);
}
