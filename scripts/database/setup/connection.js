/*
This module holds centralized the connection to the database
The database credentials are held in the config.js in the root directory
*/
import mysql from "mysql";
import * as config from "../../../config.js";
import * as shared from "../../shared/index.js";

export default mysql.createConnection({
  host: config.database.connection.host,
  database: config.database.connection.database,
	port: config.database.connection.port,
  user: config.database.connection.user,
  password: config.database.connection.password,
  timezone: "+02:00"
});
