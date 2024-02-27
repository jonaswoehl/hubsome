import connection from "./connection.js";
import * as tables from "../index.js";

export default async function (simulationOnly) {
    for (const table in tables) {
        switch (table) {
            case "setup":
            case "shared":
                continue;
        }
        const columns = structuredClone(tables[table].setup.column);
        const { 
            insert: inserts,
            defaultInsertCheck, 
            deleteColumnCheck 
        } = tables[table].setup;
        const exists = await tableExists(table);
        if (!exists) {
            if (simulationOnly) {
                console.log(`would create table ${table}`)
                continue
            }
            await createTable(table, columns);
            if (inserts) {
                for (const insert of inserts) {
                    await createDefaultInsert(table, insert);
                }
            }
            continue
        }
        for (const name in columns) {
            columns[name].name = name;
            const exists = await columnExists(table, columns[name]);
            if (exists) {
                continue
            }
            if (simulationOnly) {
                console.log(`would create column ${name} in table ${table}`)
                continue
            }
            await createColumn(table, columns[name])
        }
        const columnsExisting = await getColumns(table);
        for (const item of columnsExisting) {
            const {
                Field: name
            } = item;
            if (name in columns) {
                continue
            }
            if (deleteColumnCheck) {
                const passes = deleteColumnCheck[Symbol.toStringTag] === "AsyncFunction" ? await deleteColumnCheck(name) : deleteColumnCheck(name);
                if (!passes) {
                    continue
                }
            }
            if (simulationOnly) {
                console.log(`would delete column ${name} from table ${table}`)
                continue
            }
            await deleteColumn(table, item["Field"])
        }
        if (inserts && defaultInsertCheck && typeof defaultInsertCheck === "function") {
            const [ records, fields ] = await getAllRecords(table);
            const [ insertArray, deleteArray ] = defaultInsertCheck(records, fields);
            if (insertArray) {
                for (const item of insertArray) {
                    await createDefaultInsert(table, item)
                }
            }
            if (deleteArray) {
                for (const item of deleteArray) {
                    await deleteDefaultInsert(table, "id", item.id)
                }
            }
        }
    }
}

function tableExists(tableName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW TABLES LIKE ?",
            values: [tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.length) {
                    case 0:
                        resolve(false);
                        break;
                    case 1:
                        resolve(true);
                        break;
                    default:
                        throw `invalid result`;
                }
            }
        })
    })
}

function createTable(tableName, columns) {
    return new Promise(function (resolve, reject) {
        const primaryKey = [];
        const uniqueKey = [];
        const lines = [];
        for (const item of Object.keys(columns)) {
            let string = `${item} ${columns[item].type}`;
            if (columns[item].unsigned) {
                string += " UNSIGNED"
            }
            if (columns[item].auto_increment) {
                string += " AUTO_INCREMENT"
                primaryKey.push(item)
            }
            if (columns[item].unique && !columns[item].auto_increment) {
                uniqueKey.push(item)
            }
            if (columns[item].default) {
                string += ` DEFAULT ${columns[item].default}`
            }
            if (columns[item].on_update) {
                string += ` ON UPDATE ${columns[item].on_update}`
            }
            lines.push(string)
        }
        if (primaryKey.length > 0) {
            lines.push(`PRIMARY KEY (${primaryKey.join(", ")})`)
        }
        if (uniqueKey.length > 0) {
            lines.push(`UNIQUE KEY (${uniqueKey.join(", ")})`)
        }
        const queryCompiled = "CREATE TABLE ?? (" + lines.join(`,\n`) + "\n)";
        const querySanitized = sanitizeQuery(queryCompiled);
        connection.query({
            sql: querySanitized,
            values: [tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function sanitizeQuery(query) {
    const querySanitized = query.replaceAll(/(?<=^|\s)(default|code)(?=\s)/gm, function(match) {
        return `\`${match}\``
    });
    return querySanitized

}

function createDefaultInsert(table, insertObject) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "INSERT INTO ?? SET ?",
            values: [table, insertObject]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function createColumn(tableName, columnData) {
    return new Promise(function (resolve, reject) {
        let queryString = `ALTER TABLE ?? ADD COLUMN ${columnData.name} ${columnData.type}`;
        if (columnData.unsigned) {
            queryString += " UNSIGNED"
        }
        if (columnData.auto_increment) {
            queryString += " AUTO INCREMENT"
        }
        if (columnData.default) {
            queryString += ` DEFAULT ${columnData.default}`
        }
        if (columnData.on_update) {
            queryString += ` ON UPDATE ${columnData.on_update}`
        }
        const querySanitized = sanitizeQuery(queryString);
        connection.query({
            sql: querySanitized,
            values: [tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getColumns(tableName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW COLUMNS FROM ??",
            values: [tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.length) {
                    case 0:
                        reject("no columns found");
                        break;
                    default:
                        resolve(results);
                        break;
                }
            }
        })
    })
}

function deleteColumn(tableName, columnName) {
    return new Promise(async function (resolve, reject) {
        try {
            await dropIndex(tableName, columnName)
        } catch(error) {}
        connection.query({
            sql: "ALTER TABLE ?? DROP COLUMN ??",
            values: [tableName, columnName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function deleteDefaultInsert(tableName, columnIdentifier, valueIdentifier) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM ?? WHERE ??=?",
            values: [tableName, columnIdentifier, valueIdentifier]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function dropIndex(tableName, columnName) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "ALTER TABLE ?? DROP INDEX ??",
            values: [tableName, columnName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function columnExists(tableName, columnData) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW COLUMNS FROM ?? LIKE ?",
            values: [tableName, columnData.name]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.length) {
                    case 0:
                        resolve(false);
                        break;
                    case 1:
                        resolve(true);
                        break;
                    default:
                        reject(`invalid result`);
                }
            }
        })
    })
}

function getAllRecords(tableName) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ??",
            values: [tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.length) {
                    case 0:
                        resolve(null);
                        break;
                    default:
                        resolve([results, fields]);
                        break;
                }
            }
        })
    })
}

function renameTable(nameOld, nameNew) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "RENAME TABLE ?? TO ??",
            values: [nameOld, nameNew]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function deleteTable(tableName) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DROP TABLE ??",
            values: [tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    createTable,
    renameTable,
    deleteTable
}