import connection from "../setup/connection.js";

class Init {
    constructor() {
        this.email = {
            update: {
                all: true,
                share: true,
            },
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
function get(memberUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM member WHERE uuid=?",
                values: [memberUuid],
            },
            async function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    const config = JSON.parse(results[0].config);
                    if (validateConfig(config)) {
                        resolve(config);
                    } else {
                        await repair(memberUuid);
                        resolve(new Init());
                    }
                }
            }
        );
    });
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} memberUuid 
 * @returns {Promise<Init["custom"]>}
 */
function getCustom(memberUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM member WHERE uuid=?",
                values: [memberUuid],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    let result = null;
                    if (results[0].config !== null) {
                        let config = JSON.parse(results[0].config);
                        if ("custom" in config) {
                            result = config.custom;
                        }
                    }
                    resolve(result);
                }
            }
        );
    });
}

/**
 * 
 * @param {Init["custom"]} configCustom 
 * @param {import("@hubsome/types").ResourceUUID} memberUuid 
 * @returns {Promise<void>}
 */
function updateCustom(configCustom, memberUuid) {
    return new Promise(async function (resolve, reject) {
        let config = await get(memberUuid);
        if (config == null) {
            config = new Init();
        }
        config.custom = configCustom;
        connection.query(
            {
                sql: "UPDATE member SET config=? WHERE uuid=?",
                values: [JSON.stringify(config), memberUuid],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} memberUuid 
 * @param {Init} configUpdated 
 * @returns {Promise<void>}
 */
function update(memberUuid, configUpdated) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE member SET config=? WHERE uuid=?",
                values: [JSON.stringify(configUpdated), memberUuid],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

export { Init, get, getCustom, update, updateCustom };
