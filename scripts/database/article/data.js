import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as file from "../../file/index.js";

class InitConfig {
    constructor() {
        this.property = null
    }
}

function create(articleData) {
    return new Promise(function (resolve, reject) {
        try {
            const {
                uuid = shared.uuid.create(),
                reference_number = null,
                name = null,
                slug = null,
                page_uuid = null,
                config = null,
                version = false,
                active = false,
                description = null,
                price_sales = null,
                price_cost = null,
                stock = null,
                vendor_uuid = null,
                currency_uuid = null,
                unit_uuid = null,
                tax_rate_uuid = null,
                created_by
            } = articleData;
            if (!created_by) {
                throw "missing created_by"
            }
            connection.query({
                sql: "INSERT INTO article (uuid, reference_number, name, price_sales, price_cost, stock, slug, page_uuid, config, version, active, description, vendor_uuid, currency_uuid, unit_uuid, tax_rate_uuid, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                values: [uuid, reference_number, name, price_sales, price_cost, stock, slug, page_uuid, config, version, active, description, vendor_uuid, currency_uuid, unit_uuid, tax_rate_uuid, created_by]
            }, function (error, results, fields) {
                if (error) {
                    throw error
                }
                resolve()
            })
        } catch (error) {
            reject(error)
        }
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

function remove(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM article WHERE uuid=?",
            values: [uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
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

function update(articleData) {
    return new Promise(async function (resolve, reject) {
        try {
            const {
                uuid,
                reference_number = null,
                name = null,
                slug = null,
                page_uuid = null,
                version = false,
                active = false,
                description = null,
                price_cost = null,
                price_sales = null,
                stock = null,
                currency_uuid = null,
                unit_uuid = null,
                tax_rate_uuid = null,
                vendor_uuid = null,
                updated_by
            } = articleData;
            if (!uuid) {
                throw "missing uuid"
            }
            if (!updated_by) {
                throw "missing updated_by"
            }
            connection.query({
                sql: "UPDATE article SET reference_number=?, name=?, slug=?, page_uuid=?, description=?, price_cost=?, price_sales=?, stock=?, currency_uuid=?, unit_uuid=?, tax_rate_uuid=?, version=?, active=?, vendor_uuid=?, updated_by=? WHERE uuid=?",
                values: [reference_number, name, slug, page_uuid, description, price_cost, price_sales, stock, currency_uuid, unit_uuid, tax_rate_uuid, version, active, vendor_uuid, updated_by, uuid]
            }, function (error, results, fields) {
                if (error) {
                    throw error
                }
                resolve()
            })
        } catch (error) {
            reject(error)
        }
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
        for (const item of insertData) {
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
        }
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
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE article SET ??=? WHERE uuid=?",
            values: [property, value, uuid]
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
    InitConfig,
    create,
    get,
    getActive,
    getByReferenceNumber,
    update,
    migrate,
    updateConfig,
    updateProperty,
    remove
}