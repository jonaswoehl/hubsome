/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as event from "../event/index.js";
import * as country from "../country/index.js";
const database = {
	event: event,
	country: country
}
import * as file from "../../file/index.js";
import * as shared from "../../shared/index.js";

/*
creates a new business in the database
usage:
  busines.data.get([businessUuid])
*/
function create(businessData) {
	return new Promise(function (resolve, reject) {
		const {
			uuid = shared.uuid.create(),
			name,
			alias = null,
			street = null,
			street_number = null,
			postal_code = null,
			city = null,
			country_uuid = null,
			reference_number = null,
			membership_uuid = null,
			active = false,
			email_update = false,
			created_by
		} = businessData;
		if (!name) {
			throw "missing name"
		}
		if (!created_by) {
			throw "missing created_by"
		}
		connection.query({
			sql: "INSERT INTO business (uuid, name, alias, street, street_number, postal_code, city, country_uuid, reference_number, membership_uuid, active, email_update, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
			values: [uuid, name, alias, street, street_number, postal_code, city, country_uuid, reference_number, membership_uuid, active, email_update, created_by]
		}, async function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve()
			}
		})
	})
}

/*
returns all data from a business entry in the database
usage:
  busines.data.get([businessUuid])
*/
function get(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM business WHERE uuid=?",
			values: [businessUuid]
		}, async function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				if (results.length > 0) {
					resolve(results[0])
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
            sql: "SELECT * FROM business WHERE reference_number=?",
            values: [referenceNumber]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0]);
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/*
returns an array of all members associated to the given business
usage:
  business.data.getMember([businessUuid])
*/
function getMember(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM member WHERE business_uuid=?",
			values: [businessUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve(results)
			}
		})
	})
}

/*
returns the count of members linked with a given business
usage:
  business.data.getMemberCount([businessUuid]);
*/
function getMemberCount(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT COUNT(*) FROM member WHERE business_uuid=?",
			values: [businessUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve(results[0]["COUNT(*)"])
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
		insertData.forEach(async function (item) {
			await create(item.name, item.street, item.street_number, item.postal_code, item.city, item.country_uuid, item.reference_number, item.membership_uuid, item.active, item.email_update, item.created_by)
		})
		resolve();
	})
}

function remove(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "DELETE FROM business WHERE uuid=?",
			values: [businessUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve()
			}
		})
	})
}

/*
update the record of a business
*/
function update(businessData) {
	return new Promise(function (resolve, reject) {
		const {
			uuid,
			name,
			alias = null,
			street = null,
			street_number = null,
			postal_code = null,
			city = null,
			country_uuid = null,
			reference_number = null,
			membership_uuid = null,
			website = null,
			active = false,
			email_update = false,
			updated_by
		} = businessData;
		if (!uuid) {
			throw "missing uuid"
		}
		if (!updated_by) {
			throw "missing updated_by"
		}
		connection.query({
			sql: "UPDATE business SET name=?, alias=?, street=?, street_number=?, postal_code=?, city=?, country_uuid=?, reference_number=?, website=?, membership_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
			values: [name, alias, street, street_number, postal_code, city, country_uuid, reference_number, website, membership_uuid, email_update, active, updated_by, uuid]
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
	create, 
	get, 
	getByReferenceNumber,
	getMemberCount, 
	getMember, 
	migrate, 
	remove, 
	update 
};