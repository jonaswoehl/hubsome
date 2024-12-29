import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.facebook = {
            url: "https://facebook.com",
        };
        this.linkedin = {
            url: "https://linkedin.com",
        };
        this.youtube = {
            url: "https://youtube.com",
        };
        this.website = {
            url: "https://example.com",
        };
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreSocial>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM setting WHERE kind=? AND type=?",
                values: ["core", "social"],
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

/**
 *
 * @param {import("@hubsome/types").SettingCoreSocial} socialData
 * @returns {Promise<void>}
 */
function update(socialData) {
    return new Promise(async function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
                values: [JSON.stringify(socialData), "core", "social"],
            },
            function (error, results, fields) {
                if (error) {
                    throw error;
                } else {
                    resolve();
                }
            }
        );
    });
}

export { Init, get, update };
