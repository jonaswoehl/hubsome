// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as file from "../../file/index.js";
import * as articleShared from "./shared.js";
import * as databaseField from "../field/index.js";
const database = {
    article: {
        shared: articleShared
    },
    field: databaseField
}

class InitConfig {
    constructor() {
        this.property = null
    }
}

function create(data) {
    return new Promise(function (resolve, reject) {
        const uuid = "uuid" in data ? data.uuid : shared.uuid.create();
        connection.query({
            sql: "INSERT INTO article (uuid, reference_number, name, type, config, active, description, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, data.reference_number, data.name, data.type, data.config, data.active, data.description, data.user_uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function get(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE uuid=?",
            values: [uuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    results[0].config = JSON.parse(results[0].config);
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getActive(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE uuid=? AND active=?",
            values: [uuid, true]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    results[0].config = JSON.parse(results[0].config);
                    resolve(results[0]);
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByReferenceNumber(referenceNumber) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE reference_number=?",
            values: [referenceNumber]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    results[0].config = JSON.parse(results[0].config);
                    resolve(results[0]);
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function update(uuid, referenceNumber, name, description, priceCost, priceSales, version, active, vendorUuid, field, userUuid) {
    return new Promise(async function (resolve, reject) {
        if (field !== null) {
            for (const fieldItem of field) {
                await database.field.shared.updateResourceField("article", uuid, fieldItem.uuid, fieldItem.value);
            }
        }
        connection.query({
            sql: "UPDATE article SET reference_number=?, name=?, description=?, price_cost=?, price_sales=?, version=?, active=?, vendor_uuid=?, updated_by=? WHERE uuid=?",
            values: [referenceNumber, name, description, priceCost, priceSales, version, active, vendorUuid, userUuid, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function migrate(fileBuffer, fileType) {
    return new Promise(async function (resolve, reject) {
        let workbook = await file.table.read(fileBuffer, fileType);
        let worksheet = workbook.worksheets[0];
        let insertData = [];
        let columnData = [];
        // get all columns
        for (var i = 0; i < worksheet.columnCount; i++) {
            let column = worksheet.getColumn(i + 1);
            columnData.push(column.values[1])
        };
        worksheet.eachRow(function (row, rowNumber) {
            if (rowNumber !== 1) {
                let rowData = {};
                row.eachCell({ includeEmpty: true }, function (cell, cellNumber) {
                    let columnIndex = cellNumber - 1;
                    rowData[columnData[columnIndex]] = cell.value;
                })
                insertData.push(rowData);
            }
        })
        await Promise.all(insertData.map(async function (item) {
            await create({
                reference_number: item.reference_number,
                name: item.name,
                type: item.type,
                config: null,
                active: true,
                description: null,
                description_internal: null,
                user_uuid: "import"
            })
        }))
        resolve();
    })
}

function updateConfig(uuid, config) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE article SET config=? WHERE uuid=?",
            values: [JSON.stringify(config), uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateProperty(uuid, property, value) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE article SET ??=? WHERE uuid=?",
            values: [property, value, uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export { InitConfig, create, get, getActive, getByReferenceNumber, update, migrate, updateConfig, updateProperty };