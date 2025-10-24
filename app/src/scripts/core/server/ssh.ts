import ssh2 from "ssh2";
import fs from "fs/promises";
import path from "path";
import { Blob } from "node:buffer";

import {
    htmlToMarkdown,
    markdownToHtml,
    prettify
} from "@src/scripts/shared/convert.js";
import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import * as config from "@src/config.js";
import hook from "@src/scripts/hook/index.js";
import type {
    Article,
    Field,
    Page,
    Post,
    ResourceTable
} from "@src/types/index.js";

const {
    utils: {
        sftp: { STATUS_CODE, flagsToString }
    }
} = ssh2;

const user = "root";
const password = "test_password_123";

const messageAuthSuccess = `
----------------------------------------
Welcome to the SSH2 interface
----------------------------------------
`;

const messageGreeting = `
----------------------------------------
Welcome to the SFTP interface
----------------------------------------
`.replace(/^\n|\n$/gm, "");

export async function create() {
    try {
        return new ssh2.Server(
            {
                banner: messageGreeting,
                greeting: messageGreeting,
                hostKeys: [
                    await fs.readFile(path.join(config.app.root, "test.key"))
                ]
            },
            function (client, info) {
                client.on("authentication", function (connection) {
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
                            connection.reject(["password"], true);
                            break;
                        default:
                            accessPermitted = false;
                            break;
                    }

                    if (accessPermitted === true) {
                        connection.accept();
                    } else {
                        connection.reject();
                    }
                });
                client.on("ready", function () {
                    client.on("session", function (accept, reject) {
                        const session = accept();
                        session.on("pty", function (accept, reject) {
                            accept();
                        });
                        session.on("shell", function (accept, reject) {
                            const shell = accept();
                            shell.write(messageAuthSuccess);
                            shell.exit(0);
                        });
                        session.on("sftp", function (accept, reject) {
                            let listSent = false;
                            let handleCount = 0;
                            const openFiles = new Map();
                            const sftp = accept();
                            sftp.on("OPENDIR", function (reqId, pathRequest) {
                                listSent = false;
                                const regexSlashAtEnd = /\/$/gm;
                                if (
                                    pathRequest !== "/" &&
                                    regexSlashAtEnd.test(pathRequest)
                                ) {
                                    pathRequest = pathRequest.slice(0, -1);
                                }
                                sftp.handle(reqId, Buffer.from(pathRequest));
                            });
                            sftp.on("REALPATH", function (reqId, pathRequest) {
                                const fileName =
                                    pathRequest !== "."
                                        ? path.resolve(pathRequest)
                                        : "/";
                                sftp.name(reqId, [
                                    {
                                        filename: fileName,
                                        longname: fileName,
                                        attrs: getFileAttributes("directory")
                                    }
                                ]);
                            });
                            sftp.on("READDIR", function (reqId, handle) {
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
                                            filename: "article",
                                            longname: getFileLongname(
                                                "article",
                                                "directory"
                                            ),
                                            attrs: getFileAttributes(
                                                "directory"
                                            )
                                        });
                                        directoryEntry.push({
                                            filename: "page",
                                            longname: getFileLongname(
                                                "page",
                                                "directory"
                                            ),
                                            attrs: getFileAttributes(
                                                "directory"
                                            )
                                        });
                                        directoryEntry.push({
                                            filename: "post",
                                            longname: getFileLongname(
                                                "post",
                                                "directory"
                                            ),
                                            attrs: getFileAttributes(
                                                "directory"
                                            )
                                        });
                                        break;
                                    case "/page":
                                        const pageAll =
                                            core.cache.core.get<Page>("page");
                                        if (pageAll) {
                                            for (const pageItem of pageAll) {
                                                directoryEntry.push({
                                                    filename: pageItem.slug,
                                                    longname: getFileLongname(
                                                        pageItem.slug,
                                                        "directory"
                                                    ),
                                                    attrs: getFileAttributes(
                                                        "directory"
                                                    )
                                                });
                                            }
                                        }
                                        break;
                                    case "/post":
                                        const postAll =
                                            core.cache.core.get<Post>("post");
                                        if (postAll) {
                                            for (const postItem of postAll) {
                                                directoryEntry.push({
                                                    filename: postItem.slug,
                                                    longname: getFileLongname(
                                                        postItem.slug,
                                                        "directory"
                                                    ),
                                                    attrs: getFileAttributes(
                                                        "directory"
                                                    )
                                                });
                                            }
                                        }
                                        break;
                                    case "/article":
                                        const articleAll =
                                            core.cache.core.get<Article>(
                                                "article"
                                            );
                                        if (articleAll) {
                                            for (const articleItem of articleAll) {
                                                directoryEntry.push({
                                                    filename: articleItem.name,
                                                    longname: getFileLongname(
                                                        articleItem.name,
                                                        "directory"
                                                    ),
                                                    attrs: getFileAttributes(
                                                        "directory"
                                                    )
                                                });
                                            }
                                        }
                                        break;
                                    default:
                                        const requestResourceData =
                                            getRequestResourceData(
                                                handle.toString(),
                                                true
                                            );
                                        if (
                                            !requestResourceData ||
                                            !requestResourceData.resource_data
                                        ) {
                                            return;
                                        }
                                        switch (requestResourceData.resource) {
                                            case "article":
                                                for (const property of [
                                                    "description"
                                                ]) {
                                                    directoryEntry.push({
                                                        filename: `${property}.md`,
                                                        longname:
                                                            getFileLongname(
                                                                `${property}.md`,
                                                                "file"
                                                            ),
                                                        attrs: getFileAttributes(
                                                            requestResourceData
                                                                .resource_data[
                                                                property
                                                            ]
                                                        )
                                                    });
                                                }
                                                for (const field of core.cache.core.get<Field>(
                                                    "field"
                                                )) {
                                                    if (
                                                        field.resource !==
                                                            "article" ||
                                                        ![
                                                            "html",
                                                            "text"
                                                        ].includes(field.type)
                                                    ) {
                                                        continue;
                                                    }
                                                    directoryEntry.push({
                                                        filename: `${field.code}.md`,
                                                        longname:
                                                            getFileLongname(
                                                                `${field.code}.md`,
                                                                "file"
                                                            ),
                                                        attrs: getFileAttributes(
                                                            requestResourceData
                                                                .resource_data[
                                                                field.code
                                                            ]
                                                        )
                                                    });
                                                }
                                                break;
                                            case "page":
                                            case "post":
                                                directoryEntry.push({
                                                    filename: "index.hbs",
                                                    longname: getFileLongname(
                                                        "index.hbs",
                                                        "file"
                                                    ),
                                                    attrs: getFileAttributes(
                                                        requestResourceData
                                                            .resource_data.html,
                                                        "file"
                                                    )
                                                });
                                                directoryEntry.push({
                                                    filename: "index.md",
                                                    longname: getFileLongname(
                                                        "index.md",
                                                        "file"
                                                    ),
                                                    attrs: getFileAttributes(
                                                        requestResourceData
                                                            .resource_data.md,
                                                        "file"
                                                    )
                                                });
                                                directoryEntry.push({
                                                    filename: "index.css",
                                                    longname: getFileLongname(
                                                        "index.css",
                                                        "file"
                                                    ),
                                                    attrs: getFileAttributes(
                                                        requestResourceData
                                                            .resource_data.css,
                                                        "file"
                                                    )
                                                });
                                                directoryEntry.push({
                                                    filename: "index.js",
                                                    longname: getFileLongname(
                                                        "index.js",
                                                        "file"
                                                    ),
                                                    attrs: getFileAttributes(
                                                        requestResourceData
                                                            .resource_data.js,
                                                        "file"
                                                    )
                                                });
                                                break;
                                        }
                                        break;
                                }
                                listSent = true;
                                sftp.name(reqId, directoryEntry);
                            });
                            sftp.on("STAT", function (reqId, path) {
                                const requestResourceData =
                                    getRequestResourceData(path);
                                sftp.attrs(
                                    reqId,
                                    getFileAttributes(
                                        "file",
                                        requestResourceData.content
                                    )
                                );
                            });
                            sftp.on("FSTAT", function (reqId, path) {
                                const requestResourceData =
                                    getRequestResourceData(path.toString());
                                sftp.attrs(
                                    reqId,
                                    getFileAttributes(
                                        "file",
                                        requestResourceData.content
                                    )
                                );
                            });
                            sftp.on("LSTAT", function (reqId, path) {
                                try {
                                    const requestResourceData =
                                        getRequestResourceData(path);
                                    sftp.attrs(
                                        reqId,
                                        getFileAttributes(
                                            getFileType(path),
                                            requestResourceData.content
                                        )
                                    );
                                } catch (error) {
                                    sftp.attrs(
                                        reqId,
                                        getFileAttributes(getFileType(path))
                                    );
                                }
                            });
                            sftp.on("OPEN", function (reqId, filename, flags) {
                                openFiles.set(handleCount, {
                                    read: false
                                });
                                sftp.handle(reqId, Buffer.from(filename));
                            });
                            sftp.on(
                                "READ",
                                function (reqId, handle, offset, length) {
                                    const requestResourceData =
                                        getRequestResourceData(
                                            handle.toString()
                                        );
                                    const state = openFiles.get(handleCount);
                                    if (state.read === true) {
                                        sftp.status(reqId, STATUS_CODE.EOF);
                                    } else {
                                        state.read = true;
                                        sftp.data(
                                            reqId,
                                            Buffer.from(
                                                requestResourceData.content ??
                                                    ""
                                            )
                                        );
                                    }
                                }
                            );
                            const offsetCache = new Map();
                            sftp.on(
                                "WRITE",
                                function (reqId, handle, offset, data) {
                                    let contentCached = offsetCache.get(
                                        handle.toString()
                                    );
                                    if (contentCached === undefined) {
                                        offsetCache.set(
                                            handle.toString(),
                                            data.toString()
                                        );
                                    } else {
                                        offsetCache.set(
                                            handle.toString(),
                                            contentCached + data.toString()
                                        );
                                    }
                                    contentCached = offsetCache.get(
                                        handle.toString()
                                    );
                                    if (
                                        (offset === 0 &&
                                            data.length < (256 * 1024) / 8) ||
                                        data.length < (256 * 1024) / 8
                                    ) {
                                        (async function () {
                                            const requestResourceData =
                                                getRequestResourceData(
                                                    handle.toString()
                                                );
                                            if (
                                                requestResourceData.resource &&
                                                requestResourceData.resource_data
                                            ) {
                                                const resourceData =
                                                    await database[
                                                        requestResourceData
                                                            .resource
                                                    ].data.get(
                                                        requestResourceData
                                                            .resource_data.uuid
                                                    );
                                                if (!resourceData) {
                                                    throw `can not find ${requestResourceData.resource} with uuid ${requestResourceData.resource_data.uuid}`;
                                                }
                                                const extended = await database[
                                                    requestResourceData.resource
                                                ].shared.extend(
                                                    resourceData as never
                                                );
                                                switch (
                                                    requestResourceData.format
                                                ) {
                                                    case "hbs":
                                                        resourceData.html =
                                                            contentCached;
                                                        break;
                                                    case "md":
                                                        const html =
                                                            markdownToHtml(
                                                                contentCached
                                                            );
                                                        const formatted =
                                                            prettify(
                                                                html,
                                                                "html"
                                                            );
                                                        switch (
                                                            requestResourceData.property
                                                        ) {
                                                            case "index":
                                                                resourceData.html =
                                                                    contentCached;
                                                                break;
                                                            case null:
                                                                throw "";
                                                            default:
                                                                resourceData[
                                                                    requestResourceData.property
                                                                ] = formatted;
                                                                break;
                                                        }
                                                        break;
                                                    case "css":
                                                    case "js":
                                                        await database[
                                                            requestResourceData.resource as
                                                                | "page"
                                                                | "post"
                                                        ].data.updateCss(
                                                            requestResourceData
                                                                .resource_data
                                                                .uuid,
                                                            contentCached
                                                        );
                                                        break;
                                                }
                                                await hook[
                                                    `${requestResourceData.resource}/update`
                                                ](extended as never);
                                            }
                                            offsetCache.delete(
                                                handle.toString()
                                            );
                                        })();
                                    }
                                    sftp.status(reqId, STATUS_CODE.OK);
                                }
                            );
                            sftp.on("CLOSE", function (reqId, handle) {
                                // handleCount = 0;
                                // openFiles.clear();
                                sftp.status(reqId, STATUS_CODE.OK);
                            });
                        });
                    });
                });
                client.on("close", function () {});
                client.on("end", function () {});
                client.on("error", function (error) {});
            }
        ).listen(config.ssh2.server.port, config.ssh2.server.host, () => {
            console.log(
                `ssh2 server listening on port ${config.ssh2.server.port}`
            );
        });
    } catch (error) {}
}

/**
 * checks the type of file resource requested (file or directory)
 */
function getFileType(path: string): "file" | "directory" {
    return isFile(path) ? "file" : "directory";
}

/**
 * checks, if a requested path requests a file
 */
function isFile(path: string): boolean {
    return /\..*$/gm.test(path);
}

const allowedRequestResources = ["page", "post", "article"] as const;
const allowedRequestFormat = ["hbs", "md", "css", "js"] as const;

type AllowedRequestResource = (typeof allowedRequestResources)[number];
type AllowedRequestFormat = (typeof allowedRequestFormat)[number];

function isAllowedResource(value?: string): value is AllowedRequestResource {
    if (!value) {
        return false;
    }
    return (allowedRequestResources as readonly string[]).includes(value);
}

function isAllowedFormat(value?: string | null): value is AllowedRequestFormat {
    if (!value) {
        return false;
    }
    return (allowedRequestFormat as readonly string[]).includes(value);
}

/**
 *
 * @returns containing various information about the requested resource and the requested content (hbs, css or js)
 */
function getRequestResourceData(
    /** requested file path in the format /{resource}/{slug}/main.{format} */
    path: string,
    fileListRequest?: boolean
): {
    resource: AllowedRequestResource | null;
    resource_data: Page | Post | Article | null;
    content: string | null;
    format: "hbs" | "md" | "css" | "js" | null;
    property: string | null;
} {
    // regex to detect and cut off "/." prefixes provided by some sftp clients
    const regex = /^\/\./gm;
    if (regex.test(path)) {
        path = path.replace(regex, "");
    }
    const [resource, identifier, file] = path.split("/").slice(1);
    if (!isAllowedResource(resource)) {
        throw "invalid resource";
    }
    const [property, format] = file?.split(".") ?? [null, null];
    if (!isAllowedFormat(format)) {
        throw "invalid format";
    }
    let resourceData = null;
    let fileContent: string | null = "";
    if (property && ["masterkey"].includes(property)) {
        return {
            resource: resource ?? null,
            resource_data: null,
            content: fileContent,
            format: format ?? null,
            property: null
        };
    }
    switch (resource) {
        case "page":
        case "post":
            resourceData = core.cache.core
                .get<Page | Post>(resource)
                .find(function (item) {
                    return item.slug === identifier;
                });
            if (!resourceData) {
                throw `site with slug ${identifier} and path ${path} not found`;
            }
            switch (format) {
                case "hbs":
                    fileContent = resourceData.html;
                    break;
                case "md":
                    fileContent = resourceData.html
                        ? htmlToMarkdown(resourceData.html)
                        : "";
                    break;
                case "css":
                    fileContent = resourceData.css;
                    break;
                case "js":
                    fileContent = resourceData.js;
                    break;
            }
            if (!fileContent) {
                fileContent = "";
            }
            break;
        case "article":
            resourceData = core.cache.core
                .get<Article>("article")
                .find(function (item) {
                    return item.name === identifier;
                });
            if (!resourceData) {
                throw `article ${identifier} not found`;
            }
            if (fileListRequest) {
                break;
            }
            fileContent =
                property && resourceData[property]
                    ? htmlToMarkdown(resourceData[property])
                    : "";
            break;
    }
    return {
        resource: resource ?? null,
        resource_data: resourceData,
        content: fileContent,
        property: property ?? null,
        format: format ?? null
    };
}

/**
 * constructs a ssh2 conform file name
 */
function getFileLongname(fileName: string, fileType: "file" | "directory") {
    const prefix = fileType === "directory" ? "d" : "-";
    return `${prefix}rw-rw-rw- root root 0 Jan 1 00:00 ${fileName}`;
}

/**
 * gets the ssh2 conform item attributes of a file or directory
 */
function getFileAttributes(
    fileType: "file" | "directory",
    fileContent?: string | null
): ssh2.Attributes {
    const mode = fileType === "directory" ? 16822 : 438;
    if (!fileContent) {
        fileContent = "";
    }
    return {
        size: new Blob([fileContent]).size,
        mode,
        atime: 0,
        gid: 0,
        mtime: 0,
        uid: 0
    };
}
