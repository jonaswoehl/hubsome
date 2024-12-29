import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.robots = {
            rules: [new RobotsRule()],
        };
    }
}

class RobotsRule {
    constructor() {
        this.user_agent = "*";
        this.allow = ["/"];
        this.disallow = null;
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreSEO>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM setting WHERE kind=? AND type=?",
                values: ["core", "seo"],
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
 * @param {import("@hubsome/types").SettingCoreSEO} data
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns
 */
function update(data, userUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
                values: [JSON.stringify(data), userUuid, "core", "seo"],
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

export { Init, RobotsRule, get, update };
