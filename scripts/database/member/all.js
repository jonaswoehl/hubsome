import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<(import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate)[] | null>}
 */
async function get(resourceCode) {
    const [rows] = await connection.query("SELECT * FROM ??", [
        resourceCode ?? "member"
    ]);
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<(import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate)[] | null>}
 */
async function getActive() {
    const [rows] = await connection.query(
        "SELECT * FROM member WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} businessUuid
 * @returns {Promise<(import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate)[] | null>}
 */
async function getByBusiness(businessUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM member WHERE business_uuid=?",
        [businessUuid]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getActive, getByBusiness };
