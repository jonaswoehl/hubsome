import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Voucher[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM voucher");
    return rows.length > 0 ? rows : null;
}

export { get };
