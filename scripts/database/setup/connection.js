/*
This module holds centralized the connection to the database
The database credentials are held in the config.js in the root directory
*/
const mysql = require("mysql");
const config = require("../../../config.js");
const shared = require("../../shared");

var connection = mysql.createConnection({
  host: config.database.connection.host,
  database: config.database.connection.database,
  user: config.database.connection.user,
  password: config.database.connection.password,
  timezone: "UTC"
});

module.exports = connection;
