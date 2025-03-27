import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Theme} themeData
 * @returns {Promise<void>}
 */
async function create(themeData) {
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
    await connection.query(
        "INSERT INTO theme (uuid, file_uuid, name, version, description, author, license, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            file_uuid,
            name,
            version,
            description,
            author,
            license,
            JSON.stringify(config),
            active,
            created_by
        ]
    );
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Theme | null>}
 */
async function getActive() {
    const [rows] = await connection.query(
        "SELECT * FROM theme WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Theme | null>}
 */
async function getDefault() {
    const [rows] = await connection.query("SELECT * FROM theme WHERE ??=?", [
        "default",
        true
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} themeUuid
 * @returns {Promise<object>}
 */
async function getConfig(themeUuid) {
    const [rows] = await connection.query("SELECT * FROM theme WHERE uuid=?", [
        themeUuid
    ]);
    return rows.length > 0 ? rows.at(0).config : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} themeUuid
 * @returns {Promise<object | null>}
 */
async function getConfigCustom(themeUuid) {
    // get all theme config data
    const configData = await getConfig(themeUuid);
    if (!configData.custom) {
        return null;
    }
    // initialize the object that will hold a flat reference to all custom theme settings
    const settingData = {};
    // iterate over the categories
    for (const categoryItem in configData.custom) {
        // iterate over the setting items inside the category item
        for (const settingItem of categoryItem.content) {
            settingData[settingItem.id] = settingItem.value ?? null;
        }
    }
    return settingData;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} themeUuid
 * @param {object} config
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function updateConfig(themeUuid, config, userUuid) {
    await connection.query(
        "UPDATE theme SET config=?, updated_by=? WHERE uuid=?",
        [JSON.stringify(config), userUuid, themeUuid]
    );
}

/**
 *
 * @param {object} data
 * @returns {Promise<void>}
 */
async function updateConfigCustom(data) {
    // get the current config
    const configData = await getConfig(data.theme_uuid);
    // find the index of the category inside config.setting.custom = []
    const indexCategory = configData.custom.findIndex(function (item) {
        return item.id == data.category_id;
    });
    for (const settingItem of data.setting) {
        // find the index of setting item inside config.setting.custom[index].content = []
        const indexSetting = configData.custom[indexCategory].content.findIndex(
            function (item) {
                return item.id == settingItem.id;
            }
        );
        // if the index was not found (e.g. manipulated inside the dom), reject
        if (!indexSetting) {
            throw "setting index not found";
        }
        // update the settings value
        configData.custom[indexCategory].content[indexSetting].value =
            settingItem.value;
    }
    // if all items where processed, write the updated config to the database
    await updateConfig(data.theme_uuid, configData, data.user_uuid);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} themeUuid
 * @param {boolean} active
 * @returns {Promise<void>}
 */
async function setActive(themeUuid, active) {
    await connection.query("UPDATE theme SET active=? WHERE uuid=?", [
        active,
        themeUuid
    ]);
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
};
