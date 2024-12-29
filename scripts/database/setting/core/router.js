import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.routes = null;
        this.active = true;
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreRouter>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM setting WHERE kind=? AND type=?",
                values: ["core", "router"],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    try {
                        resolve(JSON.parse(results[0].data));
                    } catch (error) {
                        reject(error);
                    }
                }
            }
        );
    });
}

export { Init, get };
