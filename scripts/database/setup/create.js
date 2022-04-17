const database = require("./connection.js");
const tables = require("./tables.js");

/*
creates the database itself
the default name is stored in config.js
*/
function schema(databaseName) {
  return new Promise(function(resolve, reject) {
    database.query({
      sql: "CREATE DATABASE IF NOT EXISTS ??",
      values: databaseName
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

/*
creates a table with a provided name
all the querys are defined in tables.js
*/
function table(tableName) {
  return new Promise(function(resolve, reject) {
    database.query({
      sql: tables[tableName].createQuery
    }, function(error, results, fields) {
        if (error) {
          console.log("error: " + error);
        reject(error)
      } else {
        console.log("table '" + tableName + "' successfully created");
        resolve();
      }
    });
  })
}

/*
dedicated function for inserting the default columns into the database
specific insert functions are defined in /scripts/database/post
*/
function defaultInsert(tableName) {
  return new Promise(function(resolve, reject) {
    database.query({
      sql: tables[tableName].defaultInsertQuery
    }, function(error, results, fields) {
        if (error) {
          console.log("error: " + error);
          reject(error);
        } else {
          console.log("default insert into table '" + tableName + "' successfully created");
          resolve();
        }
      })
  })
}


module.exports = {
  schema: schema,
  table: table,
  defaultInsert: defaultInsert
}
