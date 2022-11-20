import ssh2 from "ssh2";
import { promises as fs } from "fs";
import * as config from "../../config.js";
import path from "path";
import * as database from "../database/index.js";

const {
    utils: {
        sftp: {
            STATUS_CODE
        }
    }
} = ssh2;

const user = "root";
const password = "test_password_123";

const messageAuthSuccess = `
----------------------------------------
Welcome to the SSH2 interface for
- core url: ${config.app.url}
- core name: ${config.app.name}
- core version: ${config.app.version}
----------------------------------------
`;

const messageGreeting = `
----------------------------------------
Welcome to the SFTP interface for
- core url: ${config.app.url}
- core name: ${config.app.name}
- core version: ${config.app.version}
----------------------------------------
`;

async function startServer() {
    try {
        return new ssh2.Server({
            banner: "",
            greeting: messageGreeting,
            hostKeys: [await fs.readFile(path.join(config.app.root, "test.key"))],
            debug: console.log
        }, function(client, info) {
            console.log(`SSH2 connection requested by ${info.ip}`)
            client.on("authentication", function(connection) {
                console.log(`SSH2 user ${connection.username} from ip ${info.ip} attempting to authenticate with method= ${connection.method}`);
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
            });
            client.on("ready", function() {
                console.log("SSH2 client authenticated")
                client.on("session", function(accept, reject) {
                    const session = accept();
                    session.on("pty", function(accept, reject) {
                        accept();
                    });
                    session.on("shell", function(accept, reject) {
                        const shell = accept();
                        shell.write(messageAuthSuccess);
                        shell.exit(0);
                    });
                    session.on("sftp", function(accept, reject) {
                        let listSent = false;
                        console.log(`OPENED SSH2 SFTP SESSION`)
                        const sftp = accept();
                        sftp.on("OPENDIR", function(reqId, path) {
                            listSent = false;
                            console.log(`SSH2 SFTP opening path ${path} with reqId ${reqId}`);
                            sftp.handle(reqId, new Buffer(path));
                        })
                        sftp.on("READDIR", async function(reqId, handle) {
                            console.log(`SSH2 SFTP reading path ${handle} with reqId ${reqId}`);
                            if (listSent) {
                                console.log(`setting sftp status for request id ${reqId}`);
                                sftp.status(reqId, STATUS_CODE.EOF);
                                return
                            }
                            const name = [];
                            const pageAll = await database.page.all.get();
                            if (pageAll !== null) {
                                pageAll.forEach(function(pageItem) {
                                    name.push({
                                        filename: `${pageItem.slug}.hbs`
                                    })
                                    name.push({
                                        filename: `${pageItem.slug}.css`
                                    })
                                    name.push({
                                        filename: `${pageItem.slug}.js`
                                    })
                                })
                            }
                            sftp.name(reqId, name);
                            listSent = true;
                            console.log("SSH2 list sent")
                        })
                        sftp.on("CLOSE", function(reqId, handle) {
                            sftp.status(reqId, STATUS_CODE.OK)
                        })

                    });
                });
            });
            client.on("close", function() {
                console.log("SSH2 session closed")
            });
            client.on("error", function(error) {
                throw error
            });
        }).listen(config.ssh2.server.port, config.ssh2.server.host, function() {
            console.log(`SSH SERVER LISTENING ON HOST ${config.ssh2.server.host} AND PORT ${config.ssh2.server.port}`)
        })
    } catch(error) {
        console.log("Error ssh2 script: " + error)
    }
}

export {startServer}