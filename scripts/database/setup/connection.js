import mysql from "mysql";
import * as config from "../../../config.js";

const connectionOptions = {
    connectionLimit: 5,
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password
}

let connection = null;

try {
    createConnection();
} catch(error) {
    console.log(error)
}

function createConnection() {
    connection = mysql.createPool(connectionOptions);
    connection.on("error", function(error) {
        console.log(error)
        switch (error.code) {
            case "PROTOCOL_CONNECTION_LOST":
                createConnection();
                break;
        }
    })
}

export default connection

export {
    createConnection,
    connectionOptions
}

export function reconnect() {
    try {
        connection.query("USE ??;", [config.database.connection.name]);
        return connection
    } catch(error) {
        console.log(error)
    }
}