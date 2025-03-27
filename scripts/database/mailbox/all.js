import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Mailbox[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM mailbox");
    return rows.length > 0 ? rows : null;
}

export { get };
