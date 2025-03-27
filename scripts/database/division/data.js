import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

async function create(code, name, userUuid) {
    const uuid = shared.uuid.create();
    await connection.query(
        "INSERT INTO division (uuid, code, name, created_by) VALUES (?, ?, ?, ?)",
        [uuid, code, name, userUuid]
    );
}

async function get(divisionUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM division WHERE uuid=?",
        [divisionUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

async function getAdvisor(divisionUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE division_uuid=?",
        [divisionUuid]
    );
    return rows.length > 0 ? rows : null;
}

async function getAdvisorCount(divisionUuid) {
    const [rows] = await connection.query(
        "SELECT COUNT(*) FROM advisor WHERE division_uuid=?",
        [divisionUuid]
    );
    return rows.at(0)["COUNT(*)"];
}

async function getByCode(divisionCode) {
    const [rows] = await connection.query(
        "SELECT * FROM division WHERE code=?",
        [divisionCode]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

async function update(divisionUuid, code, name, userUuid) {
    await connection.query(
        "UPDATE division SET code=?, name=?, updated_by=? WHERE uuid=?",
        [code, name, userUuid, divisionUuid]
    );
}

export { create, get, getAdvisor, getAdvisorCount, getByCode, update };
