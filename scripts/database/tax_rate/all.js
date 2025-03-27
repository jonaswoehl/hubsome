import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").TaxRate[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM tax_rate");
    return rows.length > 0 ? rows : null;
}

export { get };
