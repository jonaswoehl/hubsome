import ssh2 from "ssh2";
import { promises as fs } from "fs";
import * as config from "../../config.js";
import path from "path";

const user = "root";
const password = "test_password_123";

const messageAuthSuccess = `
----------------------------------------
Welcome to the SSH2 interface for
- core url: ${config.app.url}
- core name: ${config.app.name}
----------------------------------------
`;

async function startServer() {
    try {
        return new ssh2.Server({
            hostKeys: [await fs.readFile(path.join(config.app.root, "test.key"))]
        }, function(client) {
            client.on("authentication", function(connection) {
                console.log("SSH2", "AUTHENTICATION", connection.username, connection.password, connection.method)
                let accessPermitted = true;
                if (connection.username !== user) {
                    accessPermitted = false;
                }

                switch (connection.method) {
                    case "password":
                        if (connection.password !== password) {
                            return connection.reject();
                        }
                        break;
                    default:
                        return connection.reject();
                }

                if (accessPermitted === true) {
                    connection.accept()
                } else {
                    connection.reject()
                }
            }).on("ready", function() {
                console.log("SSH2 CLIENT AUTHENTICATED")
                client.on("session", function(accept, reject) {
                    console.log("CLIENT ON SESSION")
                    const session = accept();
                    session.on("pty", function(accept, reject) {
                        accept();
                    })
                    session.on("shell", function(accept, reject) {
                        const shell = accept();
                        shell.write(messageAuthSuccess);
                        shell.end();
                    })
                });
            }).on("close", function() {
                console.log("SSH2 SESSION CLOSED")
            })
        }).listen(config.ssh2.server.port, config.ssh2.server.host, function() {
            console.log(`SSH SERVER LISTENING ON HOST ${config.ssh2.server.host} AND PORT ${config.ssh2.server.port}`)
        })
    } catch(error) {
        console.log("Error ssh2 script: " + error)
    }
}

export {startServer}