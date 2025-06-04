import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.root = {
            name: null,
            url: null
        };
        this.backend = {
            namespace: "@hubsome"
        };
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreLink>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "link"]
    );
    return rows.length > 0 ? rows.at(0).data : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreLink["root"]>}
 */
async function getRoot() {
    const linkData = await get();
    return linkData.root;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLink} linkData
 * @returns {Promise<void>}
 */
async function update(linkData) {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(linkData), "core", "link"]
    );
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLink["root"]} rootData
 * @returns {Promise<void>}
 */
async function updateRoot(rootData) {
    const linkData = await get();
    linkData.root = rootData;
    await update(linkData);
}

export {
    Init,
    get,
    getRoot,
    updateRoot,
    update
};
