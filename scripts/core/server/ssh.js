import ssh2 from "ssh2";
import { promises as fs } from "fs";
import path from "path";
import { Blob } from 'node:buffer';
import * as database from "../../database/index.js";
import * as coreCache from "../cache/index.js";
import * as config from "../../../config.js";
const core = {
    cache: coreCache
}

const {
    utils: {
        sftp: {
            STATUS_CODE,
            flagsToString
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
`.replace(/^\n|\n$/gm, "");

async function create() {
    try {
        return new ssh2.Server({
            banner: messageGreeting,
            greeting: messageGreeting,
            hostKeys: [await fs.readFile(path.join(config.app.root, "test.key"))],
            // debug: console.log
        }, function(client, info) {
            console.log(`SSH2 connection requested by ${info.ip}`)
            client.on("authentication", function(connection) {
                // console.log(connection)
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
                        sftp.on("OPENDIR", function(reqId, pathRequest) {
                            listSent = false;
                            console.log(`SSH2 OPENDIR opening path ${pathRequest} with reqId ${reqId}`);
                            const regexSlashAtEnd = /\/$/gm;
                            if (pathRequest !== "/" && regexSlashAtEnd.test(pathRequest)) {
                                pathRequest = pathRequest.slice(0, -1)
                            }
                            sftp.handle(reqId, Buffer.from(pathRequest));
                        })
                        sftp.on("REALPATH", function(reqId, pathRequest) {
                            console.log(`SSH2 REALPATH path ${pathRequest} with reqId ${reqId} `)
                            sftp.name(reqId, [
                                {
                                    filename: pathRequest !== "." ? path.resolve(pathRequest) : "/"
                                }
                            ])
                        })
                        sftp.on("READDIR", function(reqId, handle) {
                            console.log(`SSH2 READDIR path ${handle} with reqId ${reqId}`);
                            if (listSent) {
                                listSent = false;
                                return sftp.status(reqId, STATUS_CODE.EOF);
                            }
                            // will have the entries of the currently requested directory inside
                            const directoryEntry = [];
                            switch (handle.toString()) {
                                case "/.":
                                case "/":
                                    directoryEntry.push({
                                        filename: "page",
                                        longname: getFileLongname("page", "directory"),
                                        attrs: getFileAttributes("", "directory")
                                    })
                                    directoryEntry.push({
                                        filename: "post",
                                        longname: getFileLongname("post", "directory"),
                                        attrs: getFileAttributes("", "directory")
                                    })
                                    break;
                                case "/page":
                                    const pageAll = core.cache.core.get("page");
                                    if (pageAll !== null) {
                                        for (const pageItem of pageAll) {
                                            directoryEntry.push({
                                                filename: pageItem.slug,
                                                longname: getFileLongname(pageItem.slug, "directory"),
                                                attrs: getFileAttributes("", "directory")
                                            })                                            
                                        }
                                    }
                                    break;
                                case "/post":
                                    const postAll = core.cache.core.get("post");
                                    if (postAll !== null) {
                                        for (const postItem of postAll) {
                                            directoryEntry.push({
                                                filename: postItem.slug,
                                                longname: getFileLongname(postItem.slug, "directory"),
                                                attrs: getFileAttributes("", "directory")
                                            })                                            
                                        }
                                    }
                                    break;
                                default:
                                    const requestResourceData = getRequestResourceData(handle.toString() + "/index.placeholder");
                                    if (requestResourceData !== null) {
                                        directoryEntry.push({
                                            filename: "index.hbs",
                                            longname: getFileLongname("index.hbs", "file"),
                                            attrs: getFileAttributes(requestResourceData.resource_data.html, "file")
                                        })
                                        directoryEntry.push({
                                            filename: "index.css",
                                            longname: getFileLongname("index.css", "file"),
                                            attrs: getFileAttributes(requestResourceData.resource_data.css, "file")
                                        })
                                        directoryEntry.push({
                                            filename: "index.js",
                                            longname: getFileLongname("index.js", "file"),
                                            attrs: getFileAttributes(requestResourceData.resource_data.js, "file")
                                        })                                        
                                    }
                                    break;
                            }
                            listSent = true;
                            console.log("SSH2 list sent")
                            sftp.name(reqId, directoryEntry);
                        })
                        sftp.on("STAT", function(reqId, path) {
                            const requestResourceData = getRequestResourceData(path);
                            sftp.attrs(reqId, getFileAttributes(requestResourceData.content, "file"))
                        })
                        sftp.on("FSTAT", function(reqId, path) {
                            const requestResourceData = getRequestResourceData(path);
                            sftp.attrs(reqId, getFileAttributes(requestResourceData.content, "file"))
                        })
                        sftp.on("LSTAT", function(reqId, path) {
                            try {
                                const requestResourceData = getRequestResourceData(path);
                                sftp.attrs(reqId, getFileAttributes(requestResourceData.content, getFileType(path)));
                            } catch(error) {
                                sftp.attrs(reqId, getFileAttributes(" ", getFileType(path)))
                            }
                        })
                        sftp.on("OPEN", function(reqId, filename, flags) {
                            console.log(`SSH2 OPEN ${filename} with reqId ${reqId}`)
                            console.log(`SSH2 OPEN FLAGS ${flagsToString(flags)}`)
                            openFiles.set(handleCount, {
                                read: false
                            });
                            sftp.handle(reqId, Buffer.from(filename))
                        })
                        sftp.on("READ", function(reqId, handle, offset, length) {
                            console.log(`sftp READ offset: ${offset}`)
                            console.log(`SSH2 READ handle ${handle.toString()}`)
                            const requestResourceData = getRequestResourceData(handle.toString());
                            const state = openFiles.get(handleCount);
                            if (state.read === true) {
                                sftp.status(reqId, STATUS_CODE.EOF);
                            } else {
                                state.read = true;
                                sftp.data(reqId, Buffer.from(requestResourceData.content));
                            }
                        });
                        const offsetCache = new Map();
                        sftp.on("WRITE", function(reqId, handle, offset, data) {
                            console.log("WRITE")
                            let contentCached = offsetCache.get(handle.toString());
                            if (contentCached === undefined) {
                                offsetCache.set(handle.toString(), data.toString());
                            } else {
                                offsetCache.set(handle.toString(), contentCached + data.toString())
                            }
                            contentCached = offsetCache.get(handle.toString());
                            console.log({
                                offset: offset,
                                data_length: data.length,
                                handle: handle.toString(),
                                req_id: reqId
                            })
                            if ((offset === 0 && data.length < (256 * 1024 / 8)) || data.length < (256 * 1024 / 8)) {
                                const requestResourceData = getRequestResourceData(handle.toString());
                                if (requestResourceData.resource_data !== null) {
                                    switch (requestResourceData.format) {
                                        case "hbs":
                                            database[requestResourceData.resource].data.updateHtml(requestResourceData.resource_data.uuid, contentCached);
                                            break;
                                        case "css":
                                            database[requestResourceData.resource].data.updateCss(requestResourceData.resource_data.uuid, contentCached);
                                            break;
                                        case "js":
                                            database[requestResourceData.resource].data.updateJs(requestResourceData.resource_data.uuid, contentCached);
                                            break;
                                    }
                                    switch (requestResourceData.resource) {
                                        case "page":
                                            core.cache.core.initializeDatabasePage();
                                            break;
                                        case "post":
                                            core.cache.core.initializeDatabasePost();
                                            break;
                                    }
                                    core.cache.session.clear();
                                }
                                console.log("RESET AFTER WRITE")
                                offsetCache.delete(handle.toString());
                            }
                            sftp.status(reqId, STATUS_CODE.OK);
                        })
                        sftp.on("CLOSE", function(reqId, handle) {
                            // handleCount = 0;
                            // openFiles.clear();
                            sftp.status(reqId, STATUS_CODE.OK)
                        })
                    });
                });
            });
            client.on("close", function() {
                console.log("SSH2 CLOSE")
            });
            client.on("end", function() {
                console.log("SSH2 END")
            })
            client.on("error", function(error) {
                console.log(error)
            });
        }).listen(config.ssh2.server.port, config.ssh2.server.host, function() {
            console.log(`[scripts/ssh2] server listening on host ${config.ssh2.server.host} and port ${config.ssh2.server.port}`)
        })
    } catch(error) {
        console.log("Error ssh2 script: " + error)
    }
}

/**
 * 
 * @param {*} path 
 * @returns 
 */
function getFileType(path) {
    return isFile(path) ? "file" : "directory"
}

/**
 * 
 * @param {*} path 
 * @returns 
 */
function isFile(path) {
    return /\..*$/gm.test(path)
}

/**
 * 
 * @param {String} path requested file path in the format /{resource}/{slug}/main.{format}
 * @returns {Object} containing various information about the requested resource and the requested content (hbs, css or js)
 */
function getRequestResourceData(path) {
    try {
        // "path" may be a buffer, so it needs to be converted to a string in this case
        if (typeof path !== "string") {
            path = path.toString()
        }
        // regex to detect and cut off "/." prefixes provided by some sftp clients
        const regex = /^\/\./gm;
        if (regex.test(path)) {
            path = path.replace(regex, "")
        }
        const pathComponent = path.split("/");
        const resource = pathComponent[1];
        const slug = pathComponent[pathComponent.length - 2];
        const format = pathComponent.pop().split(".").pop(); 
        const pageAll = core.cache.core.get(resource);
        const indexSlug = Array.isArray(pageAll) ? pageAll.findIndex(function(pageItem) {
            return pageItem.slug == slug
        }) : -1;
        if (indexSlug === -1) {
            throw `page with slug ${slug} and path ${path} not found`
        }
        const pageData = pageAll[indexSlug]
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
        return {
            resource: resource,
            resource_data: pageData,
            content: fileContent,
            format: format
        }
    } catch(error) {
        console.log(`error at getRequestResourceData: ${error}`)
        throw error
    }
}
function getFileLongname(fileName, fileType) {
    const prefix = fileType === "directory" ? "d" : "-";
    return `${prefix}rw-rw-rw- root root 0 Jan 1 00:00 ${fileName}`
}

function getFileAttributes(fileContent, fileType) {
    const mode = fileType === "directory" ? 16822 : 438;
    return {
        size: new Blob([fileContent]).size,
        mode: mode
    }
}

export { create }