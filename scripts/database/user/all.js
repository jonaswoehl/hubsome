import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").User[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM user");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} roleUuid
 * @returns {Promise<import("@hubsome/types").User[] | null>}
 */
async function getByRole(roleUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM user WHERE role_uuid=?",
        [roleUuid]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getByRole };
