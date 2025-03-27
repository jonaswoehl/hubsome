import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} currencyUuid
 * @returns {Promise<import("@hubsome/types").Currency>}
 */
async function get(currencyUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM currency WHERE uuid=?",
        [currencyUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

export { get };
