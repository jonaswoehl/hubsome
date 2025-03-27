import connection from "../setup/connection.js";
import * as token from "../token/index.js";
const database = {
    token: token
};

/**
 *
 * @returns {Promise<import("@hubsome/types").Share[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM share");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @returns {Promise<import("@hubsome/types").Share[] | null>}
 */
async function getByFile(fileUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM share WHERE resource=? AND resource_uuid=?",
        ["file", fileUuid]
    );
    if (rows.length === 0) {
        return null;
    }
    const resultExtended = [];
    for (const item of rows) {
        item.token_data = await database.token.data.get(item.token_uuid);
        resultExtended.push(item);
    }
    return resultExtended;
}

export { get, getByFile };
