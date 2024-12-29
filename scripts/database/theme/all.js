import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Theme[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM theme",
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
 * @returns {Promise<import("@hubsome/types").Theme | null>}
 */
function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM theme WHERE active=?",
                values: [true],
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
 * @param {boolean} active 
 * @returns {Promise<void>}
 */
function setActive(active) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE theme SET active=?",
                values: [active],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

export { get, getActive, setActive };
