import * as database from "../database/index.js";
import * as config from "../../config.js";
import * as email from "../email/index.js";
import * as file from "../file/index.js";
import * as helper from "../helper/index.js";
import * as shared from "../shared/index.js";
import * as session from "../session/index.js";
import * as route from "../route/index.js";
import * as core from "../core/index.js";

import ExcelJS from "exceljs";

import { getDataset as getDashboardChartMainDataset } from "../../routes/backend/index.js";

import path from "path";

import { markdownToHtml } from "../shared/convert.js";

export default function (socket, sessionData) {
    /**
     * 
     * @returns an object representing the database entry for the currently signed in user
     */
    function getSessionUser() {
        return new Promise(async function (resolve, reject) {
            try {
                if ("user" in sessionData.data === false) {
                    throw "no session user found"
                }
                const user = await database.user.data.get(sessionData.data.user.uuid);
                resolve(user)
            } catch (error) {
                reject(error)
            }
        })
    }

    socket.on("editor/raw", async function(data, callback) {
        try {
            const { 
                resource,
                uuid,
                property
            } = data;
            const sessionCache = core.cache.session.get(socket.session.session_id, "backend", false);
            const resourceData = sessionCache[resource].find(function(item) {
                return item.uuid === uuid
            })
            callback({
                status: "success",
                data: resourceData[property] 
            })
        } catch(error) {
            callback({
                status: "error",
                error
            })
        }
    })

    socket.on("editor/preview", function (data, callback) {
        try {
            let html = "";
            const lines = [];
            let regex;
            switch (data.language) {
                case "css":
                    regex = /(?<linebreak>\r\n|\r|\n)|(?<tab>\t)|(?<space>[^\S\t\n\r])|(?<class>\..*?(?=\s))|(?<id>#.*?(?=\s))|(?<unit>(?<=\:.[0-9])[^0-9|;|\.|(|)].*?(?=;|\s))|(?<attribute>.*?(?=:))|(?<value>(?<=:\s).*(?=;))|(?<comment>\/\*(.|\n)*?\*\/)|(?<bracket>\{\})|(?<regular>.*)/gm;
                    [...data.input.matchAll(regex)].forEach(function (match) {
                        const directMatch = match[0];
                        if (match.groups.id) {
                            html += `<span class="editor-code_css-id">${directMatch}</span>`
                        }
                        if (match.groups.class) {
                            html += `<span class="editor-code_css-class">${directMatch}</span>`
                        }
                        if (match.groups.attribute) {
                            html += `<span class="editor-code_css-attribute">${directMatch}:</span>`
                        }
                        if (match.groups.value) {
                            html += `<span class="editor-code_css-value">${directMatch}</span>`
                        }
                        if (match.groups.comment) {
                            html += `<span class="editor-code_css-comment">${directMatch}</span>`
                        }
                        if (match.groups.unit) {
                            html += `<span class="editor-code_css-unit">${directMatch}</span>`
                        }
                        if (match.groups.regular) {
                            html += `<span class="editor-code_css-regular">${directMatch}</span>`
                        }
                        if (match.groups.tab) {
                            html += `<span class="editor-code_html-tab"><pre>&#9;</pre></span>`
                        }
                        if (match.groups.space) {
                            html += `<span class="editor-code_html-space"><pre>&nbsp;</pre></span>`
                        }
                        if (match.groups.linebreak) {
                            html += `<span class="editor-code_css-linebreak"><br></span>`
                            lines.push(html)
                            html = "";
                        }
                    })
                    break;
                case "html":
                    regex = /(?<linebreak>\r\n|\r|\n)|(?<tab>\t)|(?<space>[^\S\t\n\r])|(?<handlebars_comment>\{\{!--.*?--\}\})|(?<handlebars_expression>\{\{#.*?\}\})|(?<handlebars>\{\{\{|\}\}\})|(?<tag><.*?>)|(?<attribute>(?<=\s).*?(?=\=))|(?<value>(?<=\=\").*?(?=\"))|\{\{|\}\}|(?<regular>.)/gm;
                    [...data.input.matchAll(regex)].forEach(function (match) {
                        const directMatch = escapeHtmlString(match[0]);
                        if (match.groups.attribute) {
                            html += `<span class="editor-code_html-attribute">${directMatch}</span>`
                        }
                        if (match.groups.value) {
                            html += `<span class="editor-code_html-value">${directMatch}</span>`
                        }
                        if (match.groups.tag) {
                            html += `<span class="editor-code_html-tag">${directMatch}</span>`
                        }
                        if (match.groups.handlebars) {
                            html += `<span class="editor-code_html-handlebars">${directMatch}</span>`
                        }
                        if (match.groups.handlebars_comment) {
                            html += `<span class="editor-code_html-handlebars-comment">${directMatch}</span>`
                        }
                        if (match.groups.handlebars_expression) {
                            html += `<span class="editor-code_html-handlebars-expression">${directMatch}</span>`
                        }
                        if (match.groups.regular) {
                            html += `<span class="editor-code_html-regular">${directMatch}</span>`
                        }
                        if (match.groups.tab) {
                            html += `<span class="editor-code_html-tab"><pre>&#9;</pre></span>`
                        }
                        if (match.groups.space) {
                            html += `<span class="editor-code_html-space"><pre>&nbsp;</pre></span>`
                        }
                        if (match.groups.linebreak) {
                            html += `<span class="editor-code_html-linebreak"><br></span>`
                            lines.push(html)
                            html = "";
                        }
                    })
                    break;
                case "js":
                    regex = /(?<linebreak>\r\n|\r|\n)|(?<tab>\t)|(?<space>[^\S\t\n\r])|(?<declaration>(const|var|let|function|class)(?=\s))|(?<const>(?<=const\s).*?(?=\s))|(?<comment>\/\/.*$|\/\*[^*]*?\*\/)|(?<regular>.)/gm;
                    const variableConst = [];
                    [...data.input.matchAll(regex)].forEach(function (match) {
                        const directMatch = escapeHtmlString(match[0]);
                        if (match.groups.declaration) {
                            html += `<span class="editor-code_js-declaration">${directMatch}</span>`
                        }
                        if (match.groups.const) {
                            html += `<span class="editor-code_js-const">${directMatch}</span>`
                            variableConst.push(directMatch)
                        }
                        if (match.groups.regular) {
                            // const regex = /<span class="editor-code_js-regular">.*?<\/span>$/gm;
                            const regex = /(<span class="editor-code_js-regular">.*?<\/span>)/gm;
                            try {
                                if (regex.test(html) === true) {
                                    let lastIndex = null;
                                    for (const matchNew of html.matchAll(regex)) {
                                        lastIndex = matchNew.index
                                    }
                                    if (lastIndex !== null) {
                                        // const lastIndex = html.search(regex);
                                        const textBefore = html.substring(0, lastIndex);
                                        const textAfter = html.substring(lastIndex, html.length);
                                        const regularContent = textAfter.match(/(?<=<span class="editor-code_js-regular">).*?(?=<\/span>)/gm)[0];
                                        const textRemaining = textAfter.replaceAll(`<span class="editor-code_js-regular">${regularContent}</span>`, "");
                                        const textModified = `<span class="editor-code_js-regular">${regularContent + directMatch}</span>`
                                        html = textBefore + textModified + textRemaining;
                                    } else {
                                        throw "no regular content found after regex.test()"
                                    }
                                } else {
                                    throw "no regular content found"
                                }
                            } catch (error) {
                                html += `<span class="editor-code_js-regular">${directMatch}</span>`
                            }
                        }
                        if (match.groups.comment) {
                            html += `<span class="editor-code_js-comment">${directMatch}</span>`
                        }
                        if (match.groups.tab) {
                            html += `<span class="editor-code_js-tab"><pre>&#9;</pre></span>`
                        }
                        if (match.groups.space) {
                            html += `<span class="editor-code_js-space"><pre>&nbsp;</pre></span>`
                        }
                        if (match.groups.linebreak) {
                            html += `<span class="editor-code_js-linebreak"><br></span>`
                            lines.push(html)
                            html = "";
                        }
                    });
                    // highlight all used const variables
                    variableConst.forEach(function (variableConstItem) {
                        const regexRegular = /(?<=<span class="editor-code_js-regular">).*(?=<\/span>)/gm
                        html = html.replaceAll(regexRegular, function (match) {
                            let result = match;
                            if (match.includes(variableConstItem)) {
                                const index = match.indexOf(variableConstItem);
                                const before = match.substring(0, index);
                                const after = match.substring(index, match.length);
                                result = `<span class="editor-code_js-regular">${before}</span><span class="editor-code_js-const">${variableConstItem}</span><span class="editor-code_js-regular">${after.replace(variableConstItem, "")}</span>`
                            }
                            return result
                        })
                    })
                    break;
            }
            if (html !== "") {
                lines.push(html)
            }
            let htmlCompiled = "";
            lines.forEach(function (item, index) {
                htmlCompiled += `
          <div class="editor-code_html-line">
            <div class="editor-code_html-line_number">${index + 1}</div>
            <div class="editor-code_html-line_content">${item}</div>
          </div>
          `
            });
            callback({
                status: "success",
                data: htmlCompiled
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })

    function escapeHtmlString(string) {
        return string
            .replace("<", "&lt;")
            .replace(">", "&gt;")
    }

    // --------------------------------------------------
    // division
    // --------------------------------------------------
    // editing of a divsion
    socket.on("backend/division/edit", async function (formData) {
        try {
            await database.division.data.update(formData.division_uuid, formData.code, formData.name, formData.user_uuid);
            socket.emit("backend/division/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/division/edit", {
                status: "error",
                error: error
            })
        }
    });
    // adding of a member
    socket.on("backend/division/add", async function (formData) {
        try {
            await database.division.data.create(formData.code, formData.name, formData.user_uuid);
            socket.emit("backend/division/add", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/division/add", {
                status: "error",
                error: error
            })
        }
    });
    // download of file(s) as archive
    socket.on("backend/file/download", async function (data) {
        try {
            if (data.batch == true) {
                // download of multiple files at once
                if (data.archive == true) {
                    // create a .zip containing all files in the original folder structure
                    // file uuids are expected as an array
                    let buffer = await file.archive.create(data.resource, "buffer");
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer
                    })
                } else {
                    // TO DO, e.g. all files independently
                }
            } else {
                // file uuid is expected as string
                if (data.type == "directory") {
                    // if the requested file item is a directory, a .zip archive is compiled recursively
                    // get the data of the requested directory
                    let fileData = await database.file.data.get(data.file_uuid);
                    // create the zip
                    let buffer = await file.archive.create([{ uuid: fileData.uuid, type: fileData.type }], "buffer");
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer,
                        name: fileData.name,
                        extension: ".zip"
                    })
                } else {
                    // returns a raw buffer for the requested file uuid
                    let fileReadData = await file.system.read(data.file_uuid);
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: fileReadData.buffer,
                        name: fileReadData.name,
                        extension: fileReadData.extension
                    })
                }
            }
        } catch (error) {
            socket.emit("backend/file/download", {
                status: "error",
                error: error
            })
        }
    })

    // --------------------------------------------------
    // inquiries
    // --------------------------------------------------
    socket.on("backend/inquiry/reply", async function (data) {
        try {
            const messageUuid = shared.uuid.create();
            await database.message.data.create(data.sender, "advisor", data.message, messageUuid);
            await database.inquiry_has_resource.message.create(data.inquiry_uuid, messageUuid);
            socket.emit("backend/inquiry/reply", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/inquiry/reply", {
                status: "error",
                error: error
            })
        }
    })

    socket.on("backend/inquiry/update", async function (data) {
        try {
            // inquiry
            await database.inquiry.data.update({
                uuid: data.inquiry_uuid,
                user_uuid: data.user_uuid,
                title: data.title,
                status: data.status
            });
            // member
            await database.inquiry_has_resource.member.update({
                inquiry_uuid: data.inquiry_uuid,
                resource: data.member
            })
            // advisor      
            await database.inquiry_has_resource.advisor.update({
                inquiry_uuid: data.inquiry_uuid,
                resource: data.advisor
            })
            socket.emit("backend/inquiry/update", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/inquiry/update", {
                status: "error",
                error: error
            })
        }
    }) 
    // ----------
    // email preview
    // ----------
    socket.on("backend/render/email/preview", async function (data) {
        try {
            let recipient = await database.email.data.getRecipient(data.email_uuid);
            if (recipient.length > 0) {
                if (recipient[0].business_uuid !== null) {
                    recipient[0].business = await database.business.data.get(recipient[0].business_uuid);
                    recipient[0].membership = await database.membership.data.get(recipient[0].business.membership_uuid);
                }
            }
            let context = {
                recipient: recipient[0]
            };
            let template = core.engine.frontend._compileTemplate(data.html);
            let html = core.engine.frontend._renderTemplate(template, context);
            socket.emit("backend/render/email/preview", {
                status: "success",
                html: html,
                view: data.view
            })
        } catch (error) {
            socket.emit("backend/render/email/preview", {
                status: "error",
                error: error,
                view: data.view
            })
        }
    })
}

// ----------
// shared function to improve data consistency for database inserts
// ----------
function cleanupClientData(data) {
    for (const key in data) {
        if (Array.isArray(data[key]) && data[key].length > 0) {
            data[key].forEach(function (item) {
                cleanupClientData(item)
            })
        } else {
            if (data[key] === undefined || data[key] === "" || (Array.isArray(data[key]) && data[key].length == 0)) {
                data[key] = null
            }
        }
    }
    return
}