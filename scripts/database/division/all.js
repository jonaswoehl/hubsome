import connection from "../setup/connection.js";

async function get() {
    const [rows] = await connection.query("SELECT * FROM division");
    return rows.length > 0 ? rows : null;
}

export { get };
