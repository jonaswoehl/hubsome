import connection from "../setup/connection.js";
import * as advisorShared from "./shared.js";
import * as division from "../division/index.js";
const database = {
    advisor: {
        shared: advisorShared
    },
    division: division
};

async function get() {
    const [rows] = await connection.query("SELECT * FROM advisor");
    return rows.length > 0 ? rows : null;
}

async function getActive() {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE active=?",
        [true]
    );
    if (rows.length > 0) {
        for (const item of rows) {
            await database.advisor.shared.extend(item);
        }
    }
    return rows;
}

async function getByDivision(divisionUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE division_uuid=?",
        [divisionUuid]
    );
    return rows;
}

async function getByDivisionCode(divisionCode) {
    const divisionData = await database.division.data.getByCode(divisionCode);
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE division_uuid=?",
        [divisionData.uuid]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getActive, getByDivision, getByDivisionCode };
