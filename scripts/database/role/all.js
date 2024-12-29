import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Role[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM role",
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

export { get };
