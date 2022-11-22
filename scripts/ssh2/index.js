import ssh2 from "ssh2";
import { promises as fs } from "fs";
import * as config from "../../config.js";
import path from "path";
import { Blob } from 'node:buffer';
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
            // debug: console.log
        }, function(client, info) {
            console.log(`SSH2 connection requested by ${info.ip}`)
            client.on("authentication", function(connection) {
                console.log(connection)
                // console.log(`SSH2 user ${connection.username} from ip ${info.ip} attempting to authenticate with method ${connection.method} and password ${connection.password}`);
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
                    case "none":
                        connection.reject(["password"], true)
                        break;
                    default:
                        accessPermitted = false
                        break;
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
                        let handleCount = 0;
                        const openFiles = new Map();
                        console.log(`OPENED SSH2 SFTP SESSION`)
                        const sftp = accept();
                        sftp.on("OPENDIR", function(reqId, path) {
                            listSent = false;
                            console.log(`SSH2 SFTP opening path ${path} with reqId ${reqId}`);
                            sftp.handle(reqId, Buffer.from(path));
                        })
                        sftp.on("REALPATH", function(reqId, path) {
                            console.log(`SSH2 REALPATH path ${path} with reqId ${reqId} `)
                            sftp.name(reqId, [
                                {
                                    filename: "/"
                                }
                            ])
                        })
                        sftp.on("READDIR", async function(reqId, handle) {
                            console.log(`SSH2 SFTP reading path ${handle} with reqId ${reqId}`);
                            if (listSent) {
                                console.log(`setting sftp status for request id ${reqId}`);
                                sftp.status(reqId, STATUS_CODE.EOF);
                                return
                            }
                            // will have the entries of the currently requested directory inside
                            const directoryEntry = [];
                            switch (handle.toString()) {
                                case "/":
                                    directoryEntry.push({
                                        filename: "page",
                                        longname: "drwxrwxrwx root root 0 Nov 18 15:03 page",
                                        attrs: {
                                            mode: 16895
                                        }
                                    })
                                    directoryEntry.push({
                                        filename: "post",
                                        longname: "drwxrwxrwx root root 0 Nov 18 15:03 post",
                                        attrs: {
                                            mode: 16895
                                        }
                                    })
                                    break;
                                case "/page":
                                    const pageAll = await database.page.all.get();
                                    if (pageAll !== null) {
                                        pageAll.forEach(function(pageItem) {
                                            directoryEntry.push({
                                                filename: pageItem.slug,
                                                longname: `drwxrwxrwx root root 0 Nov 18 15:03 ${pageItem.slug}`,
                                                attrs: {
                                                    mode: 16895
                                                }
                                            })
                                        })
                                    }
                                    break;
                                case "/post":
                                    const postAll = await database.post.all.get();
                                    if (postAll !== null) {
                                        postAll.forEach(function(postItem) {
                                            directoryEntry.push({
                                                filename: postItem.slug,
                                                longname: `drwxrwxrwx root root 0 Nov 18 15:03 ${postItem.slug}`,
                                                attrs: {
                                                    mode: 16895
                                                }
                                            })
                                        })
                                    }
                                    break;
                                default:
                                    const requestResourceData = await getRequestResourceData(handle.toString() + "/main.placeholder");
                                    console.log("REQUESTED RESOURCE DATA", requestResourceData)
                                    directoryEntry.push({
                                        filename: "main.hbs",
                                        longname: "-rwxrwxrwx root root 0 Nov 18 15:03 main.hbs",
                                        attrs: {
                                            size: new Blob([requestResourceData.resource_data.html]).size,
                                            mode: 511
                                        }
                                    })
                                    directoryEntry.push({
                                        filename: "main.css",
                                        longname: "-rwxrwxrwx root root 0 Nov 18 15:03 main.css",
                                        attrs: {
                                            size: new Blob([requestResourceData.resource_data.css]).size,
                                            mode: 511
                                        }
                                    })
                                    directoryEntry.push({
                                        filename: "main.js",
                                        longname: "-rwxrwxrwx root root 0 Nov 18 15:03 main.js",
                                        attrs: {
                                            size: new Blob([requestResourceData.resource_data.js]).size,
                                            mode: 511
                                        }
                                    })
                                    break;
                            }
                            sftp.name(reqId, directoryEntry);
                            listSent = true;
                            console.log("SSH2 list sent")
                        })
                        sftp.on("OPEN", function(reqId, filename, flags) {
                            openFiles.set(handleCount, {
                                read: false
                            });
                            sftp.handle(reqId, Buffer.from(filename))
                        })
                        sftp.on("READ", async function(reqId, handle, offset, length) {
                            const requestResourceData = await getRequestResourceData(handle.toString());
                            const state = openFiles.get(handleCount);
                            if (state.read === true) {
                                sftp.status(reqId, STATUS_CODE.EOF);
                            } else {
                                state.read = true
                                sftp.data(reqId, Buffer.from(requestResourceData.content))
                            }
                        })
                        sftp.on("WRITE", function(reqId, handle, offset, data) {
                            console.log("WRITE DATA", data.toString())
                            sftp.status(reqId, STATUS_CODE.OK)
                        })
                        sftp.on("CLOSE", function(reqId, handle) {
                            handleCount = 0;
                            openFiles.clear();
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

/**
 * 
 * @param {String} path requested file path in the format /{resource}/{slug}/main.{format}
 * @returns {Object} containing various information about the requested resource and the requested content (hbs, css or js)
 */
function getRequestResourceData(path) {
    return new Promise(async function(resolve, reject) {
        console.log("GET REQUEST RESOURCE PATH", path)
        const pathComponent = path.split("/");
        const resource = pathComponent[1];
        const slug = pathComponent[pathComponent.length - 2];
        const pageData = await database[resource].data.getBySlug(slug);
        const format = pathComponent.pop().split(".").pop();          
        let fileContent = ""; 
        switch (format) {
            case "hbs":
                fileContent = pageData.html
                break;
            case "css":
                fileContent = pageData.css
                break;
            case "js":
                fileContent = pageData.js
                break;
        }
        if (fileContent === null) {
            fileContent = ""
        }
        resolve({
            resource: resource,
            resource_data: pageData,
            content: fileContent
        })
    })
}

export {startServer}