import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").TaxRate[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM tax_rate",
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
