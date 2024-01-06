import mysql from "mysql";
import * as config from "../../../config.js";

const connectionOptions = {
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password
}

let connection = mysql.createConnection(connectionOptions);

export default connection

export function reconnect() {
    connection.query("USE ??;", [config.database.connection.name]);
    return connection
}