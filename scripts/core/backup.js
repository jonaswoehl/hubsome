import * as database from "../database/index.js";
import * as file from "../file/index.js";
import * as helper from "../helper/index.js";
import * as config from "../../config.js";

class BackupInit {
    constructor() {
        this.information = {
            app: config.app,
            database: config.database,
            ssh: config.ssh2
        };
        this.data = {};
    }
}

/**
 * creates a backup of the whole database
 * @param {string} [userUuid] the uuid of the user requesting the backup
 * @returns {Promise<Buffer>} a buffer representing the created .json backup file
 */
function create(userUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            // get all custom created tables from the database
            const tableAll = await database.setup.backup.getTableAll();
            // initialize the object that will hold all tables as keys and their inserts as values
            const backup = new BackupInit();
            // iterate over all tables and get all records
            for (const table of tableAll) {
                const tableName = Object.values(table)[0];
                const tableObjectName = tableName.replace(
                    /_./g,
                    function (item) {
                        return item.toUpperCase().replace("_", "");
                    }
                );
                if (tableObjectName in database && tableName !== "session") {
                    backup.data[tableName] =
                        await database[tableObjectName].all.get();
                }
            }
            const timestamp = helper.date(new Date(), "yy-mm-dd_hh-mm-ss");
            const buffer = Buffer.from(JSON.stringify(backup));
            await file.system.upload(buffer, {
                kind: "backup",
                type: "file",
                path: "/database",
                name: `${timestamp}_backup`,
                display_name: `Database Backup (${timestamp})`,
                extension: ".json",
                user_uuid: userUuid ?? "core"
            });
            resolve(buffer);
        } catch (error) {
            reject(error);
        }
    });
}

export { create };
