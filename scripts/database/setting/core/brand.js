import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.business = {
            uuid: null,
        };
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreBrand>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM setting WHERE kind=? AND type=?",
                values: ["core", "brand"],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve(JSON.parse(results[0].data));
                }
            }
        );
    });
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
function update(data) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
                values: [JSON.stringify(data), "core", "brand"],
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

export { Init, get, getBusiness, updateBusiness };
