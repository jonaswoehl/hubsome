import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} genderUuid
 * @returns {Promise<import("@hubsome/types").Gender>}
 */
async function get(genderUuid) {
    const [rows] = await connection.query("SELECT * FROM gender WHERE uuid=?", [
        genderUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

export { get };
