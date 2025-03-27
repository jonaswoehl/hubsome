import { compareRecursive } from "../../shared/object.js";
import connection from "../setup/connection.js";

/** @type {import("@hubsome/types").UserConfig} */
class Init {
    constructor() {
        this.theme = {
            color: "light",
            background: "blank"
        };
        this.layout = {
            aside: {
                open: true
            },
            navigation: {
                open: true
            },
            file: {
                browser: {
                    layout: "list"
                }
            }
        };
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<import("@hubsome/types").UserConfig>}
 */
async function get(userUuid) {
    const [rows] = await connection.query(
        "SELECT config FROM user WHERE uuid=?",
        [userUuid]
    );
    let config = rows.at(0).config;
    if (!config) {
        config = await reset(userUuid);
    } else {
        config = JSON.parse(rows.at(0).config);
    }
    return config;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @param {import("@hubsome/types").UserConfig} config
 * @returns {Promise<void>}
 */
async function update(userUuid, config) {
    await connection.query("UPDATE user SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        userUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<import("@hubsome/types").UserConfig>}
 */
async function reset(userUuid) {
    const init = new Init();
    await connection.query("UPDATE user SET config=? WHERE uuid=?", [
        JSON.stringify(init),
        userUuid
    ]);
    return init;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @param {object} config
 * @returns {Promise<import("@hubsome/types").UserConfig | undefined>}
 */
async function resetIfInvalid(userUuid, config) {
    const isValid = compareRecursive(new Init(), config);
    if (isValid) {
        return;
    }
    const configReset = await reset(userUuid);
    return configReset;
}

export { Init, get, update, reset, resetIfInvalid };
