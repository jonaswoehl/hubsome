import connection from "../setup/connection.js";
import * as token from "../token/index.js";
const database = {
    token: token,
};

/**
 *
 * @returns {Promise<import("@hubsome/types").Share[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM share",
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve(results.length > 0 ? results : null);
                }
            }
        );
    });
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @returns {Promise<import("@hubsome/types").Share[] | null>}
 */
function getByFile(fileUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM share WHERE resource=? AND resource_uuid=?",
                values: ["file", fileUuid],
            },
            async function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    if (results.length > 0) {
                        const resultExtended = [];
                        for (const item of results) {
                            item.token_data = await database.token.data.get(
                                item.token_uuid
                            );
                            resultExtended.push(item);
                        }
                        resolve(results);
                    } else {
                        resolve(null);
                    }
                }
            }
        );
    });
}

export { get, getByFile };
