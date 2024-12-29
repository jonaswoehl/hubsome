import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").Theme} themeData 
 * @returns {Promise<void>}
 */
function create(themeData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            file_uuid,
            name,
            version,
            description,
            author,
            license,
            config,
            active,
            created_by
        } = themeData;
        connection.query({
            sql: "INSERT INTO theme (uuid, file_uuid, name, version, description, author, license, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, file_uuid, name, version, description, author, license, JSON.stringify(config), active, created_by]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @returns {Promise<import("@hubsome/types").Theme | null>}
 */
function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM theme WHERE active=?",
            values: [true]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @returns {Promise<import("@hubsome/types").Theme | null>}
 */
function getDefault() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM theme WHERE ??=?",
            values: ["default", true]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} themeUuid 
 * @returns {Promise<object>}
 */
function getConfig(themeUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM theme WHERE uuid=?",
            values: [themeUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(JSON.parse(results[0].config))
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} themeUuid 
 * @returns {Promise<object | null>}
 */
function getConfigCustom(themeUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            // get all theme config data
            const configData = await getConfig(themeUuid);
            if ("custom" in configData) {
                // initialize the object that will hold a flat reference to all custom theme settings
                const settingData = {};
                // iterate over the categories
                configData.custom.forEach(function (categoryItem) {
                    // iterate over the setting items inside the category item
                    categoryItem.content.forEach(function (settingItem) {
                        let value = null;
                        if ("value" in settingItem) {
                            value = settingItem.value
                        }
                        settingData[settingItem.id] = value;
                    })
                })
                // resolve when all categories and setting items where processed
                resolve(settingData);
            } else {
                resolve(null)
            }
        } catch (error) {
            resolve(null)
        }
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} themeUuid 
 * @param {object} config 
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @returns {Promise<void>}
 */
function updateConfig(themeUuid, config, userUuid) {
    return new Promise(async function (resolve, reject) {
        connection.query({
            sql: "UPDATE theme SET config=?, updated_by=? WHERE uuid=?",
            values: [JSON.stringify(config), userUuid, themeUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {object} data 
 * @returns {Promise<void>}
 */
function updateConfigCustom(data) {
    return new Promise(async function (resolve, reject) {
        try {
            // get the current config
            let configData = await getConfig(data.theme_uuid);
            // find the index of the category inside config.setting.custom = []
            let indexCategory = configData.custom.findIndex(function (item) {
                return item.id == data.category_id
            });
            // iterate over all setting items in this category that are provided from the backend
            data.setting.forEach(function (settingItem) {
                // find the index of setting item inside config.setting.custom[index].content = []
                let indexSetting = configData.custom[indexCategory].content.findIndex(function (item) {
                    return item.id == settingItem.id
                });
                // if the index was not found (e.g. manipulated inside the dom), reject
                if (indexSetting == -1) {
                    throw "setting index not found"
                };
                // update the settings value
                configData.custom[indexCategory].content[indexSetting].value = settingItem.value;
            })
            // if all items where processed, write the updated config to the database
            await updateConfig(data.theme_uuid, configData, data.user_uuid)
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} themeUuid 
 * @param {boolean} active 
 * @returns {Promise<void>}
 */
function setActive(themeUuid, active) {
    return new Promise(async function (resolve, reject) {
        connection.query({
            sql: "UPDATE theme SET active=? WHERE uuid=?",
            values: [active, themeUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export { 
    create, 
    getActive, 
    getDefault, 
    getConfig, 
    getConfigCustom, 
    updateConfig, 
    updateConfigCustom, 
    setActive 
}