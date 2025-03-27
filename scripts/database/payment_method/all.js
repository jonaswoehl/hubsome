import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").PaymentMethod[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM payment_method");
    return rows.length > 0 ? rows : null;
}

export { get };
