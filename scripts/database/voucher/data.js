import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} voucherUuid
 * @returns {Promise<import("@hubsome/types").Voucher | null>}
 */
async function get(voucherUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM voucher WHERE uuid=?",
        [voucherUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

export { get };
