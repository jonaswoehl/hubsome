import connection from "../../setup/connection.js";
import * as country from "../../country/index.js";
const database = {
    country: country
};

import { uuidLocaleDefault } from "../../country/setup.js";

class Init {
    constructor() {
        this.available = [uuidLocaleDefault];
        this.method = "parameter";
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreLanguage>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "language"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Country[] | null>}
 */
async function getAvailable() {
    try {
        const languageData = await get();
        const countryUuid = languageData.available;
        if (!countryUuid) {
            return null;
        }
        const tmpArray = [];
        if (countryUuid.length > 0) {
            for (const item of countryUuid) {
                tmpArray.push(await database.country.data.get(item));
            }
        }
        return tmpArray;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLanguage} languageData
 * @returns {Promise<void>}
 */
async function update(languageData) {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(languageData), "core", "language"]
    );
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLanguage["available"]} availableData
 * @returns {Promise<void>}
 */
async function updateAvailable(availableData) {
    const languageData = await get();
    languageData.available = availableData;
    await update(languageData);
}

export { Init, get, getAvailable, updateAvailable, update };
