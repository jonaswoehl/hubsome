import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} componentUuid
 * @returns {Promise<import("@hubsome/types").Component | null>}
 */
function get(componentUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM component WHERE uuid=?",
                values: [componentUuid],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve(results[0]);
                }
            }
        );
    });
}

export { get };
