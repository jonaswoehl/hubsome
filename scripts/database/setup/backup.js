import connection from "./connection.js";

/**
 *
 * @returns {Promise<string[]>}
 */
async function getTableAll() {
    const [rows] = await connection.query("SHOW TABLES");
    return rows.map(function (item) {
        return Object.values(item).at(0);
    });
}

export { getTableAll };
