import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").Section} sectionData
 * @returns {Promise<void>}
 */
async function create(sectionData) {
    const { uuid, title = null, subdivided, position, created_by } = sectionData;
    await connection.query(
        "INSERT INTO section (uuid, title, subdivided, position, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, title, subdivided, position, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} sectionUuid
 * @returns {Promise<import("@hubsome/types").Section | null>}
 */
async function get(sectionUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM section WHERE uuid=?",
        [sectionUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Section} sectionData
 * @returns {Promise<void>}
 */
async function update(sectionData) {
    const { uuid, title, subdivided, position, updated_by } = sectionData;
    await connection.query(
        "UPDATE section SET title=?, subdivided=?, position=?, updated_by=? WHERE uuid=?",
        [title, subdivided, position, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} sectionUuid
 * @returns {Promise<void>}
 */
async function remove(sectionUuid) {
    await connection.query("DELETE FROM section WHERE uuid=?", [sectionUuid]);
}

export { get, update, create, remove };
