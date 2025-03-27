import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Business[] | null>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM business ORDER BY name ASC"
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Business[] | null>}
 */
async function getActive() {
    const [rows] = await connection.query(
        "SELECT * FROM business WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} membershipUuid
 * @returns {Promise<import("@hubsome/types").Business[] | null>}
 */
async function getByMembership(membershipUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM business WHERE membership_uuid=?",
        [membershipUuid]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getActive, getByMembership };
