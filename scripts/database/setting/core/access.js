import connection from "../../setup/connection.js";
import { decrypt, encrypt } from "../../../shared/password.js";

/** @type {import("@hubsome/types").SettingCoreAccess} */
class Init {
    constructor() {
        (this.frontend = {
            advisor: {
                active: true,
                filter: null
            },
            member: {
                active: true,
                filter: null
            }
        }),
            (this.backend = {
                user: {
                    active: true,
                    filter: null
                }
            }),
            (this.private = {
                active: false,
                password: null
            });
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreAccess>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "access"]
    );
    /** @type {import("@hubsome/types").SettingCoreAccess} */
    const data = JSON.parse(rows.at(0).data);
    if (data.private.password && Array.isArray(data.private.password)) {
        for (const item of data.private.password) {
            item.value = decrypt(item.value);
        }
    }
    return data;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreAccess} data
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function update(data, userUuid) {
    if (data.private.password && Array.isArray(data.private.password)) {
        for (const item of data.private.password) {
            item.value = encrypt(item.value);
        }
    }
    await connection.query(
        "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
        [JSON.stringify(data), userUuid, "core", "access"]
    );
}

export { Init, get, update };
