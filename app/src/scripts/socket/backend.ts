import type {
    ResourceBase,
    ResourceTable,
    ResourceUUID,
    SocketClient,
    User,
    EditorCard
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";
import core from "@src/scripts/core/index.js";

export default function (
    socket: SocketClient,
    sessionData: SocketClient["session"]
) {
    /**
     *
     * @returns an object representing the database entry for the currently signed in user
     */
    async function getSessionUser(): Promise<User> {
        if (!sessionData.data?.user?.uuid) {
            throw "no session user found";
        }
        const user = await database.user.data.get(sessionData.data.user.uuid);
        if (!user) {
            throw `user with uuid ${sessionData.data.user.uuid} not found`;
        }
        return await database.user.shared.extend(user);
    }

    socket.on("editor/get-cards", (callback) => {
        const cards: EditorCard[] = [
            {
                type: "markdown-wysiwyg",
                kind: "text",
                title: "Markdown WYSIWYG",
                editable: true
            },
            {
                type: "markdown",
                kind: "text",
                title: "Markdown",
                editable: true
            },
            {
                type: "html",
                kind: "code",
                title: "HTML",
                editable: true
            },
            {
                type: "css",
                kind: "code",
                title: "CSS",
                editable: true
            },
            {
                type: "js",
                kind: "code",
                title: "Javscript",
                editable: true
            },
            {
                type: "mermaid",
                kind: "visual",
                title: "Mermaid Diagramm",
                editable: true
            },
            {
                type: "separator",
                kind: "element",
                title: "Separator",
                editable: false
            }
        ]
        callback(cards)
    })

    socket.on("editor/raw", async function (data, callback) {
        try {
            const { resource, uuid, property } = data as {
                resource: ResourceTable;
                uuid: ResourceUUID;
                property: string;
            };
            const sessionCache = core.cache.session.get(
                socket.session.session_id,
                "backend",
                false
            );
            if (!sessionCache) {
                throw `no cache for session ${socket.session.session_id} found`;
            }
            const resourceData = sessionCache[resource]?.find(
                (item) => item.uuid === uuid
            );
            if (!resourceData) {
                throw `can not find ${resource} with uuid ${uuid}`;
            }
            callback({
                status: "success",
                data: resourceData[property]
            });
        } catch (error) {
            callback({
                status: "error",
                error
            });
        }
    });

    socket.on("editor/preview", function (data, callback) {
        try {
            let html = "";
            const lines = [];
            let regex;
            switch (data.language) {
                case "css":
                    regex =
                        /(?<linebreak>\r\n|\r|\n)|(?<tab>\t)|(?<space>[^\S\t\n\r])|(?<class>\..*?(?=\s))|(?<id>#.*?(?=\s))|(?<unit>(?<=\:.[0-9])[^0-9|;|\.|(|)].*?(?=;|\s))|(?<attribute>.*?(?=:))|(?<value>(?<=:\s).*(?=;))|(?<comment>\/\*(.|\n)*?\*\/)|(?<bracket>\{\})|(?<regular>.*)/gm;
                    [...data.input.matchAll(regex)].forEach(function (match) {
                        const directMatch = match[0];
                        if (match.groups.id) {
                            html += `<span class="editor-code_css-id">${directMatch}</span>`;
                        }
                        if (match.groups.class) {
                            html += `<span class="editor-code_css-class">${directMatch}</span>`;
                        }
                        if (match.groups.attribute) {
                            html += `<span class="editor-code_css-attribute">${directMatch}:</span>`;
                        }
                        if (match.groups.value) {
                            html += `<span class="editor-code_css-value">${directMatch}</span>`;
                        }
                        if (match.groups.comment) {
                            html += `<span class="editor-code_css-comment">${directMatch}</span>`;
                        }
                        if (match.groups.unit) {
                            html += `<span class="editor-code_css-unit">${directMatch}</span>`;
                        }
                        if (match.groups.regular) {
                            html += `<span class="editor-code_css-regular">${directMatch}</span>`;
                        }
                        if (match.groups.tab) {
                            html += `<span class="editor-code_html-tab"><pre>&#9;</pre></span>`;
                        }
                        if (match.groups.space) {
                            html += `<span class="editor-code_html-space"><pre>&nbsp;</pre></span>`;
                        }
                        if (match.groups.linebreak) {
                            html += `<span class="editor-code_css-linebreak"><br></span>`;
                            lines.push(html);
                            html = "";
                        }
                    });
                    break;
                case "html":
                    regex =
                        /(?<linebreak>\r\n|\r|\n)|(?<tab>\t)|(?<space>[^\S\t\n\r])|(?<handlebars_comment>\{\{!--.*?--\}\})|(?<handlebars_expression>\{\{#.*?\}\})|(?<handlebars>\{\{\{|\}\}\})|(?<tag><.*?>)|(?<attribute>(?<=\s).*?(?=\=))|(?<value>(?<=\=\").*?(?=\"))|\{\{|\}\}|(?<regular>.)/gm;
                    [...data.input.matchAll(regex)].forEach(function (match) {
                        const directMatch = escapeHtmlString(match[0]);
                        if (match.groups.attribute) {
                            html += `<span class="editor-code_html-attribute">${directMatch}</span>`;
                        }
                        if (match.groups.value) {
                            html += `<span class="editor-code_html-value">${directMatch}</span>`;
                        }
                        if (match.groups.tag) {
                            html += `<span class="editor-code_html-tag">${directMatch}</span>`;
                        }
                        if (match.groups.handlebars) {
                            html += `<span class="editor-code_html-handlebars">${directMatch}</span>`;
                        }
                        if (match.groups.handlebars_comment) {
                            html += `<span class="editor-code_html-handlebars-comment">${directMatch}</span>`;
                        }
                        if (match.groups.handlebars_expression) {
                            html += `<span class="editor-code_html-handlebars-expression">${directMatch}</span>`;
                        }
                        if (match.groups.regular) {
                            html += `<span class="editor-code_html-regular">${directMatch}</span>`;
                        }
                        if (match.groups.tab) {
                            html += `<span class="editor-code_html-tab"><pre>&#9;</pre></span>`;
                        }
                        if (match.groups.space) {
                            html += `<span class="editor-code_html-space"><pre>&nbsp;</pre></span>`;
                        }
                        if (match.groups.linebreak) {
                            html += `<span class="editor-code_html-linebreak"><br></span>`;
                            lines.push(html);
                            html = "";
                        }
                    });
                    break;
                case "js":
                    regex =
                        /(?<linebreak>\r\n|\r|\n)|(?<tab>\t)|(?<space>[^\S\t\n\r])|(?<declaration>(const|var|let|function|class)(?=\s))|(?<const>(?<=const\s).*?(?=\s))|(?<comment>\/\/.*$|\/\*[^*]*?\*\/)|(?<regular>.)/gm;
                    const variableConst: string[] = [];
                    [...data.input.matchAll(regex)].forEach(function (match) {
                        const directMatch = escapeHtmlString(match[0]);
                        if (match.groups.declaration) {
                            html += `<span class="editor-code_js-declaration">${directMatch}</span>`;
                        }
                        if (match.groups.const) {
                            html += `<span class="editor-code_js-const">${directMatch}</span>`;
                            variableConst.push(directMatch);
                        }
                        if (match.groups.regular) {
                            // const regex = /<span class="editor-code_js-regular">.*?<\/span>$/gm;
                            const regex =
                                /(<span class="editor-code_js-regular">.*?<\/span>)/gm;
                            try {
                                if (regex.test(html) === true) {
                                    let lastIndex = null;
                                    for (const matchNew of html.matchAll(
                                        regex
                                    )) {
                                        lastIndex = matchNew.index;
                                    }
                                    if (lastIndex !== null) {
                                        // const lastIndex = html.search(regex);
                                        const textBefore = html.substring(
                                            0,
                                            lastIndex
                                        );
                                        const textAfter = html.substring(
                                            lastIndex,
                                            html.length
                                        );
                                        const regularContent = textAfter
                                            .match(
                                                /(?<=<span class="editor-code_js-regular">).*?(?=<\/span>)/gm
                                            )
                                            ?.at(0);
                                        const textRemaining =
                                            textAfter.replaceAll(
                                                `<span class="editor-code_js-regular">${regularContent}</span>`,
                                                ""
                                            );
                                        const textModified = `<span class="editor-code_js-regular">${regularContent + directMatch}</span>`;
                                        html =
                                            textBefore +
                                            textModified +
                                            textRemaining;
                                    } else {
                                        throw "no regular content found after regex.test()";
                                    }
                                } else {
                                    throw "no regular content found";
                                }
                            } catch (error) {
                                html += `<span class="editor-code_js-regular">${directMatch}</span>`;
                            }
                        }
                        if (match.groups.comment) {
                            html += `<span class="editor-code_js-comment">${directMatch}</span>`;
                        }
                        if (match.groups.tab) {
                            html += `<span class="editor-code_js-tab"><pre>&#9;</pre></span>`;
                        }
                        if (match.groups.space) {
                            html += `<span class="editor-code_js-space"><pre>&nbsp;</pre></span>`;
                        }
                        if (match.groups.linebreak) {
                            html += `<span class="editor-code_js-linebreak"><br></span>`;
                            lines.push(html);
                            html = "";
                        }
                    });
                    // highlight all used const variables
                    variableConst.forEach(function (variableConstItem) {
                        const regexRegular =
                            /(?<=<span class="editor-code_js-regular">).*(?=<\/span>)/gm;
                        html = html.replaceAll(regexRegular, function (match) {
                            let result = match;
                            if (match.includes(variableConstItem)) {
                                const index = match.indexOf(variableConstItem);
                                const before = match.substring(0, index);
                                const after = match.substring(
                                    index,
                                    match.length
                                );
                                result = `<span class="editor-code_js-regular">${before}</span><span class="editor-code_js-const">${variableConstItem}</span><span class="editor-code_js-regular">${after.replace(variableConstItem, "")}</span>`;
                            }
                            return result;
                        });
                    });
                    break;
            }
            if (html !== "") {
                lines.push(html);
            }
            let htmlCompiled = "";
            lines.forEach(function (item, index) {
                htmlCompiled += `
          <div class="editor-code_html-line">
            <div class="editor-code_html-line_number">${index + 1}</div>
            <div class="editor-code_html-line_content">${item}</div>
          </div>
          `;
            });
            callback({
                status: "success",
                data: htmlCompiled
            });
        } catch (error) {
            callback({
                status: "error",
                error: error
            });
        }
    });

    function escapeHtmlString(string: string): string {
        return string.replace("<", "&lt;").replace(">", "&gt;");
    }

    // download of file(s) as archive
    socket.on("backend/file/download", async function (data) {
        try {
            if (data.batch == true) {
                // download of multiple files at once
                if (data.archive == true) {
                    // create a .zip containing all files in the original folder structure
                    // file uuids are expected as an array
                    let buffer = await file.archive.create(
                        data.resource,
                        "buffer"
                    );
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer
                    });
                } else {
                    // TO DO, e.g. all files independently
                }
            } else {
                // file uuid is expected as string
                if (data.type == "directory") {
                    // if the requested file item is a directory, a .zip archive is compiled recursively
                    // get the data of the requested directory
                    const fileData = await database.file.data.get(
                        data.file_uuid
                    );
                    if (!fileData) {
                        throw `file with uuid ${data.file_uuid} not found`;
                    }
                    // create the zip
                    let buffer = await file.archive.create(
                        [fileData.uuid],
                        "buffer"
                    );
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer,
                        name: fileData.name,
                        extension: ".zip"
                    });
                } else {
                    // returns a raw buffer for the requested file uuid
                    let fileReadData = await file.system.read(data.file_uuid);
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: fileReadData.buffer,
                        name: fileReadData.name,
                        extension: fileReadData.extension
                    });
                }
            }
        } catch (error) {
            socket.emit("backend/file/download", {
                status: "error",
                error: error
            });
        }
    });
}

// ----------
// shared function to improve data consistency for database inserts
// ----------
function cleanupClientData(data: Record<string, any>) {
    for (const key in data) {
        if (Array.isArray(data[key]) && data[key].length > 0) {
            data[key].forEach(function (item) {
                cleanupClientData(item);
            });
        } else {
            if (
                data[key] === undefined ||
                data[key] === "" ||
                (Array.isArray(data[key]) && data[key].length == 0)
            ) {
                data[key] = null;
            }
        }
    }
    return;
}
