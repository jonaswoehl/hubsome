import connection from "../setup/connection.js";

class Init {
    constructor() {
        this.email = {
            update: {
                all: true,
                share: true
            }
        };
        this.custom = {};
    }
}

/**
 *
 * @param {Object} config
 * @returns {boolean} a boolean indicating wether the current config is valid or is not
 */
function validateConfig(config) {
    try {
        const configBlueprint = new Init();
        for (let key in configBlueprint) {
            if (key !== "custom") {
                if (key in config === false) {
                    throw "main key not found";
                }
                checkLevel(config[key], configBlueprint[key]);
                function checkLevel(
                    originalLevelToCheck,
                    bluePrintLevelToCheck
                ) {
                    if (typeof originalLevelToCheck === "object") {
                        for (let keyBlueprint in bluePrintLevelToCheck) {
                            if (keyBlueprint in originalLevelToCheck == false) {
                                throw "missing key";
                            }
                            checkLevel(
                                originalLevelToCheck[keyBlueprint],
                                bluePrintLevelToCheck[keyBlueprint]
                            );
                        }
                    } else {
                        return;
                    }
                }
            }
        }
        return true;
    } catch (error) {
        return false;
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @returns {Promise<void>}
 */
async function repair(memberUuid) {
    const configInit = new Init();
    await update(memberUuid, configInit);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @returns {Promise<Init>}
 */
async function get(memberUuid) {
    const [rows] = await connection.query("SELECT * FROM member WHERE uuid=?", [
        memberUuid
    ]);
    if (rows.length === 0) {
        throw `member with uuid ${memberUuid} not found`;
    }
    const config = JSON.parse(rows.at(0).config);
    if (validateConfig(config)) {
        return config;
    }
    await repair(memberUuid);
    return new Init();
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @returns {Promise<Init["custom"]>}
 */
async function getCustom(memberUuid) {
    const [rows] = await connection.query("SELECT * FROM member WHERE uuid=?", [
        memberUuid
    ]);
    if (rows.length === 0) {
        throw `member with uuid ${memberUuid} not found`;
    }
    if (!rows.at(0).config) {
        return null;
    }
    const config = JSON.parse(rows.at(0).config);
    return config.custom ?? null;
}

/**
 *
 * @param {Init["custom"]} configCustom
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @returns {Promise<void>}
 */
async function updateCustom(configCustom, memberUuid) {
    const config = (await get(memberUuid)) ?? new Init();
    config.custom = configCustom;
    await connection.query("UPDATE member SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        memberUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @param {Init} configUpdated
 * @returns {Promise<void>}
 */
async function update(memberUuid, configUpdated) {
    await connection.query("UPDATE member SET config=? WHERE uuid=?", [
        JSON.stringify(configUpdated),
        memberUuid
    ]);
}

export { Init, get, getCustom, update, updateCustom };
