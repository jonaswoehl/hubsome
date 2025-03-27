import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.business = {
            uuid: null
        };
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreBrand>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "brand"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").ResourceUUID>}
 */
async function getBusiness() {
    const brandData = await get();
    if (!brandData.business.uuid) {
        return null;
    }
    return brandData.business.uuid;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} businessUuid
 * @returns {Promise<void>}
 */
async function updateBusiness(businessUuid) {
    const brandData = await get();
    brandData.business.uuid = businessUuid;
    await update(brandData);
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreBrand} data
 * @returns {Promise<void>}
 */
async function update(data) {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(data), "core", "brand"]
    );
}

export { Init, get, getBusiness, updateBusiness };
