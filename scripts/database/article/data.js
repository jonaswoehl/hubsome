// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");
const file = require("../../file");

function create(data) {
  return new Promise(function(resolve, reject) {
    let uuid;
    if (data.uuid) {
      uuid = data.uuid
    } else {
      uuid = shared.uuid.create()
    }
    database.setup.connection.query({
      sql: "INSERT INTO article (uuid, reference_number, name, type, config, active, description_external, description_internal, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, data.reference_number, data.name, data.type, data.config, data.active, data.description_external, data.description_internal, data.user_uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function get(uuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM article WHERE uuid=?",
      values: [uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function update(data) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE article SET reference_number=?, name=?, version=?, description_external=?, description_internal=?, active=?, updated_by=? WHERE uuid=?",
      values: [data.reference_number, data.name, data.version, data.description_external, data.description_internal, data.active, data.user_uuid, data.uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function migrate(fileBuffer, fileType) {
  return new Promise(async function(resolve, reject) {
    let workbook = await file.table.read(fileBuffer, fileType);
    let worksheet = workbook.worksheets[0];
    let insertData = [];
    let columnData = [];
    // get all columns
    for (var i = 0; i < worksheet.columnCount; i++) {
      let column = worksheet.getColumn(i + 1);
      columnData.push(column.values[1])
    };
    worksheet.eachRow(function(row, rowNumber) {
      if (rowNumber !== 1) {
        let rowData = {};
        row.eachCell( {includeEmpty: true}, function(cell, cellNumber) {
          let columnIndex = cellNumber - 1;
          rowData[columnData[columnIndex]] = cell.value;
        })
        insertData.push(rowData);
      }
    })
    await Promise.all(insertData.map(async function(item) {
      await create({
        reference_number: item.reference_number,
        name: item.name,
        type: item.type,
        config: null,
        active: true,
        description_external: null,
        description_internal: null,
        user_uuid: "import"
      })
    }))
    resolve();
  })
}

module.exports = {
  create: create,
  get: get,
  update: update,
  migrate: migrate
}
