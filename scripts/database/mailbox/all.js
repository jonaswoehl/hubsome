import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM mailbox"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.length) {
                    case 0:
                        resolve(null);
                        break;
                    default:
                        for (const item of results) {
                            item.password = shared.password.decrypt(item.password);
                        }
                        resolve(results);
                        break;
                }
            }
        })
    })
}

export { get };