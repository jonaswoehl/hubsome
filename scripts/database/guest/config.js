import connection from "../setup/connection.js";
import * as theme from "../../theme/index.js";

/** @type {import("@hubsome/types").GuestConfig} */
class Init {
    constructor() {
        this.custom = {};
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<import("@hubsome/types").GuestConfig | null>}
 */
async function get(guestUuid) {
    const [rows] = await connection.query("SELECT * FROM guest WHERE uuid=?", [
        guestUuid
    ]);
    return rows.length > 0 && rows.at(0).config
        ? JSON.parse(rows.at(0).config)
        : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<import("@hubsome/types").GuestConfig["custom"] | null>}
 */
async function getCustom(guestUuid) {
    const [rows] = await connection.query("SELECT * FROM guest WHERE uuid=?", [
        guestUuid
    ]);
    if (rows.length === 0) {
        throw `guest with uuid ${guestUuid} not found`;
    }
    let result = null;
    if (rows.at(0).config) {
        const config = JSON.parse(rows.at(0).config);
        if (config?.custom) {
            result = config.custom;
        }
    } else {
        const themeActive = await theme.active.get();
        const themeConfigInit =
            themeActive.config.setting?.guest?.config?.init ?? null;
        if (themeConfigInit) {
            await resetCustom(guestUuid);
        }
        result = themeConfigInit;
    }
    return result;
}

/**
 *
 * @param {import("@hubsome/types").GuestConfig["custom"]} configCustom
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<void>}
 */
async function updateCustom(configCustom, guestUuid) {
    let config = await get(guestUuid);
    if (!config) {
        config = new Init();
    }
    config.custom = configCustom;
    await connection.query("UPDATE guest SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        guestUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<void>}
 */
async function resetCustom(guestUuid) {
    const themeActive = await theme.active.get();
    const themeConfigInit =
        themeActive.config.setting?.guest?.config?.init ?? null;
    await updateCustom(themeConfigInit, guestUuid);
}

export { Init, get, getCustom, updateCustom, resetCustom };
