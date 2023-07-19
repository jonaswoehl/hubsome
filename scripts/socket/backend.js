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
import * as url from 'url';
const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

import { thumbnailSupportedExtensions } from "../file/system.js";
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
    // system information
    // --------------------------------------------------
    socket.on("system/file/thumbnail", function (data, callback) {
        switch (data.type) {
            case "supported_extensions":
                callback({
                    status: "success",
                    data: thumbnailSupportedExtensions
                });
                break;
        }
    })
    // --------------------------------------------------
    // search
    // --------------------------------------------------
    socket.on("search/index/article", async function () {
        try {
            const articleAll = core.cache.core.get("article");
            const data = {
                article: articleAll
            }
            socket.emit("search/index/article", {
                status: "success",
                data: data
            })
        } catch (error) {
            socket.emit("search/index/article", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("search/index", async function () {
        try {
            const data = {
                article: await database.article.all.get(),
                advisor: await database.advisor.all.get(),
                // api: await database.api.all.get(),
                // business: await database.business.all.get(),
                // division: core.cache.core.get("division"),
                // email: await database.email.all.get(),
                // file: await database.file.all.get(),
                // inquiry: await database.inquiry.all.get(),
                // member: await database.member.all.get(),
                page: await database.page.all.get(),
                post: core.cache.core.get("post"),
                // tag: core.cache.core.get("tag"),
                // user: core.cache.core.get("user")
            }
            socket.emit("search/index", {
                status: "success",
                data: data
            })
        } catch (error) {
            socket.emit("search/index", {
                status: "errror",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // signin
    // --------------------------------------------------
    socket.on("backend/signin/create", async function (data) {
        try {
            let token = shared.token.create(config.security.token_length);
            // register the token in the database
            await database.token.data.register(data.resource, data.uuid, token, {
                impersonate: true
            }, shared.token.getExpiryDate(new Date()));
            let signinUrl = session.signinUrl.create(token);
            socket.emit("backend/signin/create", {
                status: "success",
                signin_url: signinUrl
            })
        } catch (error) {
            socket.emit("backend/signin/create", {
                status: "error",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // field
    // --------------------------------------------------
    socket.on("backend/field/create", async function(data, callback) {
        try {
            const fieldUuid = shared.uuid.create();
            const { resource, type, code, name, description, prefix, suffix, localize, user_uuid } = data;
            await database.field.data.create(fieldUuid, resource, type, code, name, description, prefix, suffix, localize, user_uuid);
            await database.field.shared.createResourceField(resource, code, type);
            callback({
                status: "success",
                uuid: fieldUuid
            })
        } catch(error) {
            callback({
                status: "error",
                error: error
            })
        }
    });
    socket.on("backend/field/update", async function(data, callback) {
        try {
            const { uuid, resource, type, code, name, description, prefix, suffix, localize, user_uuid } = data;
            await database.field.data.update(uuid, resource, type, code, name, description, prefix, suffix, localize, user_uuid);
            callback({
                status: "success"
            })
        } catch(error) {
            callback({
                status: "error",
                error: error
            })
        }
    });
    socket.on("backend/field/remove", async function(data, callback) {
        try {
            const { uuid } = data;
            await database.field.shared.removeResourceField(uuid);
            await database.field.data.remove(uuid);
            callback({
                status: "success"
            })
        } catch(error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // article
    // --------------------------------------------------
    socket.on("backend/article/create", async function (data) {
        try {
            await database.article.data.create({
                reference_number: data.reference_number,
                name: data.name,
                type: data.type,
                config: null,
                active: false,
                description: null,
                user_uuid: data.user_uuid
            })
            core.cache.session.clear();
            socket.emit("backend/article/create", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/article/create", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/article/update", async function (data, callback) {
        try {
            cleanupClientData(data);
            await database.article.data.update(data.uuid, data.reference_number, data.name, data.description, data.price_cost, data.price_sales, data.version, data.active, data.vendor_uuid, data.field, data.user_uuid);
            await database.articleHasResource.tag.update(data.uuid, data.tag_interal !== null || data.tag_external !== null ? [...data.tag_internal || [], ...data.tag_external || []] : null);
            await database.articleHasResource.article.update(data.uuid, data.article);
            await database.articleHasResource.membership.update(data.uuid, data.membership);
            /*
            (async function() {
                await core.cache.core.initializeDatabaseArticle();
                core.cache.session.clear();
            })();
            */
            callback({
                status: "success"
            });
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    const importQueue = new Map();
    socket.receive("backend/article/import", async function(status, data) {
        if (status.status === "done") {
            const workbook = new ExcelJS.Workbook();
            const loaded = await workbook.xlsx.load(data);
            const worksheet = loaded.worksheets[0];
            const uuid = shared.uuid.create();
            const importDataset = {
                uuid,
                column: [],
                data: [],
                media: []
            };
            const columnRegistry = new Map();
            worksheet.columns.forEach(function(column) {
                function getColumnData(columnText) {
                    const columnData = {
                        name: null,
                        format: null,
                        type: null
                    }
                    if (/\[.*?\]/gm.test(columnText)) {
                        const [ columnName, inputConfig ] = columnText.replace(/\]$/gm, "").split("[");
                        columnData.name = columnName;
                        const config = inputConfig.split(",");
                        console.log(config)
                        for (const item of config) {
                            try {
                                if (!/:/gm.test(item)) {
                                    throw `input config of column ${columnName} is missing ":" character (${item})`;
                                }
                                const [ selector, value ] = item.split(":");
                                switch (selector) {
                                    case "format":
                                        if (!["md", "html", "url"].includes(value)) {
                                            throw `invalid selector ${value} as format for column ${columnName}`;
                                        }
                                        columnData.format = value;
                                        break;
                                    case "type":
                                        switch (columnName) {
                                            case "media":
                                                if (!["avatar"].includes(value)) {
                                                    throw `invalid media type ${value}`
                                                }
                                                columnData.type = value;
                                                break;
                                        }
                                        break;
                                }
                            } catch(error) {
                                console.log(error)
                                continue
                            }
                        }
                    } else {
                        columnData.name = columnText
                    }
                    return columnData
                }

                const { 
                    name: columnName, 
                    format: columnFormat
                } = getColumnData(column.values[1]);
                columnRegistry.set(columnName, {
                    name: columnName,
                    format: columnFormat
                })
                column.key = columnName;
                const columnFunctional = ["media"];
                if (columnFunctional.includes(columnName) || database.article.setup.column[columnName] || core.cache.core.get("field")?.some(function(item) {
                    return item.code === columnName
                })) {
                    importDataset.column.push(columnName)
                } else {
                    console.log(`ignored column ${columnName}`)
                }
            })
            if (importDataset.column.length === 0) {
                return socket.emit("backend/article/import", {
                    status: "error"
                })
            }
            worksheet.eachRow(function(row, rowNumber) {
                if (rowNumber === 1) {
                    return
                }
                const dataset = {};
                for (const column of importDataset.column) {
                    const { format, type } = columnRegistry.get(column);
                    let value = row.getCell(column).value;
                    switch (column) {
                        case "media":
                            switch (format) {
                                case "url":
                                    if (!dataset[column] || !Array.isArray(dataset[column])) {
                                        dataset[column] = [];
                                    }
                                    dataset[column].push({
                                        url: value,
                                        type: type
                                    })
                                    break;
                            }
                            break;
                        default:
                            switch (format) {
                                case "md":
                                    value = markdownToHtml(value);
                                    break;
                            }
                            dataset[column] = value;
                            break;
                    }
                }
                importDataset.data.push(dataset)
            })
            importQueue.set(uuid, importDataset);
            socket.emit("backend/article/import", {
                status: "success",
                data: importDataset
            })
        }
    })
    socket.on("backend/article/import/confirm", async function(importUuid, callback) {
        try {
            if (!importQueue.has(importUuid)) {
                throw `uuid ${importUuid} not found in import queue`
            }
            const importData = importQueue.get(importUuid);
            const sessionUser = await getSessionUser();
            console.log(sessionUser)
            for (const dataset of importData.data) {
                try {
                    const { uuid, reference_number, name, config, active, description, user_uuid, vendor_uuid, price_cost, price_sales } = dataset;
                    const dataExisting = uuid ? await database.article.data.get(uuid) : await database.article.data.getByReferenceNumber(reference_number);
                    if (dataExisting) {
                        console.log(`import of article ${reference_number} already exists`)
                        for (const insertKey in dataset) {
                            switch (insertKey) {
                                case "media":
                                    for (const item of dataset[insertKey]) {
                                        const response = await fetch(item.url);
                                        const buffer = await response.arrayBuffer();
                                        await file.system.upload(Buffer.from(buffer), {
                                            kind: "media",
                                            resize: true,
                                            resource_uuid: dataExisting.uuid,
                                            resource_group: "article",
                                            media_resource_group: "avatar",
                                            extension: item.url.split("/").at(-1).replace(/.*\./gm, ""),
                                            user_uuid: sessionUser.uuid
                                        })
                                    }
                                    continue;
                            }
                            await database.article.data.updateProperty(dataExisting.uuid, insertKey, dataset[insertKey])
                        }
                        continue
                    }
                    
                    for (const [ columnName, columnData ] of Object.entries(database.article.setup.column)) {
                        if (columnData.required && !["uuid", "id"].includes(columnName) && columnName in dataset === false) {
                            throw `missing required column '${columnName}' in import data`
                        }
                    }
                    const insertUuid = shared.uuid.create();
                    await database.article.data.create({
                        uuid: insertUuid,
                        reference_number,
                        name,
                        config: config ?? null,
                        active: active ?? false,
                        description: description ?? null,
                        user_uuid: user_uuid ?? "import",
                        vendor_uuid: vendor_uuid ?? null
                    })
                    for (const insertKey in dataset) {
                        if (!database.article.setup.column[insertKey]) {
                            await database.article.data.updateProperty(insertUuid, insertKey, dataset[insertKey])
                        }
                    }
                    console.log(`successfully imported article ${name} with reference_number ${reference_number}`)
                } catch(error) {
                    console.log(error)
                }
            }
            importQueue.delete(importUuid);
            callback({
                status: "success"
            })
        } catch(error) {
            callback({
                status: "error",
                error
            })
        }
    })
    // --------------------------------------------------
    // locale
    // --------------------------------------------------
    socket.on("backend/locale/update", async function (data, callback) {
        try {
            for (const localeDataset of data) {
                for (let key in localeDataset) {
                    if (key !== "uuid") {
                        await database.locale.data.update(localeDataset.uuid, key, localeDataset[key] !== "" ? localeDataset[key] : null)
                    }
                }
            }
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // cookie
    // --------------------------------------------------
    socket.on("backend/cookie/create", async function (data, callback) {
        try {
            const uuid = shared.uuid.create();
            await database.cookie.data.create(uuid, data.type, data.code, data.name, null, null, data.user_uuid);
            callback({
                status: "success",
                cookie: {
                    uuid: uuid
                }
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/cookie/update", async function (data, callback) {
        try {
            await database.cookie.data.update(data.cookie_uuid, data.type, data.code, data.name, data.description, data.business_uuid, data.user_uuid);
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // script
    // --------------------------------------------------
    socket.on("backend/script/create", async function (data, callback) {
        try {
            const uuid = shared.uuid.create();
            await database.script.data.create(uuid, data.code, data.name, null, null, false, data.user_uuid);
            callback({
                status: "success",
                script: {
                    uuid: uuid
                }
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/script/update", async function (data, callback) {
        try {
            await database.script.data.update(data.script_uuid, data.code, data.name, data.description, data.js, data.active, data.user_uuid);
            await database.scriptHasResource.cookie.update(data.script_uuid, data.cookie);
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // backup
    // --------------------------------------------------
    socket.on("backend/backup/create", async function (data) {
        try {
            const buffer = await core.backup.create(data.user_uuid);
            // send a json as buffer back to the client
            socket.emit("backend/backup/create", {
                status: "success",
                buffer: buffer
            })
        } catch (error) {
            console.log(`error creating backup: ${error}`)
            socket.emit("backend/backup/create", {
                status: "error",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // shared
    // --------------------------------------------------
    // generic function for creating a table template for batch importing resource data
    socket.on("backend/import-template", async function (resourceGroup) {
        try {
            // initialize the arrays
            let worksheetColumn = [];
            // get all columns of the resource table
            let columnData = await database.setup.utility.getColumn(resourceGroup);
            columnData.forEach(function (item) {
                worksheetColumn.push({
                    header: item.Field,
                    id: item.Field
                })
            });
            // create the file buffer of the table
            let buffer = await file.table.create(resourceGroup, "xlsx", worksheetColumn);
            // prepare the data to be emitted to the client
            let fileData = {
                buffer: buffer,
                name: resourceGroup + "_import-template",
                type: "xlsx"
            }
            // emit the file data to the client
            socket.emit("backend/import-template", fileData)
        } catch (error) {
            socket.emit("backend/import-template", error)
        }
    })

    // --------------------------------------------------
    // shared
    // --------------------------------------------------
    socket.on("backend/user/config/navigation/visibility", async function (requestData) {
        try {
            await database.user.config.updateNavigationVisibility(requestData.user_uuid, requestData.visible);
        } catch (error) {
            // to do
        }
    })
    socket.on("backend/user/config/file/list", async function (data) {
        try {
            await database.user.config.updateFileListLayout(data.user_uuid, data.layout);
            socket.emit("backend/user/config/file/list", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/user/config/file/list", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/user/config/editor/sidebar/visible", async function (data) {
        try {
            await database.user.config.updateEditorSidebarVisible(data.user_uuid, data.visible);
        } catch (error) {
            // to do
        }
    })
    socket.on("backend/user/config/dashboard/chart/main", async function (data) {
        try {
            await database.user.config.updateDashboardChartMainVisibility(data.user_uuid, data.resource);
            socket.emit("backend/user/config/dashboard/chart/main", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/user/config/dashboard/chart/main", {
                status: "error",
                error: error
            })
        }
    })

    // --------------------------------------------------
    // dashboard
    // --------------------------------------------------
    socket.on("backend/dashboard/chart", async function (data) {
        try {
            switch (data.type) {
                case "overview":
                    const eventFileUpload = await database.event.all.getByResource("file", "upload", data.segment);
                    const eventMemberCreate = await database.event.all.getByResource("member", "create", data.segment);
                    const eventUserSignin = await database.event.all.getByResource("user", "signin", data.segment);
                    const eventShareCreate = await database.event.all.getByResource("share", "create", data.segment);
                    socket.emit("backend/dashboard/chart", {
                        type: "overview",
                        data: {
                            file: {
                                upload: eventFileUpload
                            },
                            member: {
                                create: eventMemberCreate
                            },
                            share: {
                                create: eventShareCreate
                            },
                            user: {
                                signin: eventUserSignin
                            }
                        }
                    })
                    break;
            }
        } catch (error) {

        }
    })

    // --------------------------------------------------
    // advisor
    // --------------------------------------------------
    // adding of an advisor
    socket.on("backend/advisor/add", async function (formData) {
        try {
            await database.advisor.data.create(formData.genderUuid, null, formData.firstName, formData.lastName, formData.email, formData.businessUuid, null, false, false, formData.user_uuid);
            socket.emit("backend/advisor/add", {
                status: "success"
            });
            await core.cache.core.initializeDatabaseAdvisor();
            core.cache.session.clear();
        } catch (error) {
            socket.emit("backend/advisor/add", error);
        }
    })
    // editing of an advisor
    socket.on("backend/advisor/edit", async function (formData) {
        try {
            await database.advisor.data.update(formData.advisorUuid, formData.genderUuid, formData.title, formData.firstName, formData.lastName, formData.email, formData.businessUuid, formData.divisionUuid, formData.emailUpdate, formData.active, formData.field, formData.userUuid);
            await core.cache.core.initializeDatabaseAdvisor();
            await core.cache.core.initializeDatabaseBusiness();
            await core.cache.core.initializeDatabaseDivision();
            core.cache.session.clear();
            socket.emit("backend/advisor/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/advisor/edit", {
                status: "error",
                error: error
            });
        }
    })

    // --------------------------------------------------
    // api
    // --------------------------------------------------
    // adding of an api access
    socket.on("backend/api/create", async function (data) {
        try {
            await database.api.data.create(data.name, null, false, data.user_uuid);
            socket.emit("backend/api/create", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/api/create", {
                status: "error",
                error: error
            })
        }
    })
    // editing of an api access
    socket.on("backend/api/edit", async function (data, callback) {
        try {
            await database.api.data.update(data.api_uuid, data.name, data.description, data.config, data.active, data.user_uuid);
            await database.apiHasResource.article.updateArticle(data.api_uuid, data.article)
            await core.cache.core.initializeDatabaseApi();
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })

    // --------------------------------------------------
    // business
    // --------------------------------------------------
    // editing of a business
    socket.on("backend/business/edit", async function (formData) {
        try {
            await database.business.data.update(formData.businessUuid, formData.name, formData.alias, formData.street, formData.streetNumber, formData.postalCode, formData.city, formData.countryUuid, formData.referenceNumber, formData.website, formData.membershipUuid, formData.emailUpdate, formData.active, formData.userUuid);
            await database.businessHasResource.advisor.update(formData.businessUuid, formData.advisor);
            await database.businessHasResource.contact.update(formData.businessUuid, formData.contact);
            await core.cache.core.initializeDatabaseBusiness();
            core.cache.session.clear();
            socket.emit("backend/business/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/business/edit", {
                status: "error",
                error: error
            })
        }
    });
    // adding of a business
    socket.on("backend/business/add", async function (formData) {
        try {
            await database.business.data.create(formData.name, formData.alias, null, null, null, null, null, null, null, false, false, formData.userUuid);
            core.cache.session.clear();
            socket.emit("backend/business/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/business/edit", {
                status: "error",
                error: error
            })
        }
    });
    // import
    socket.on("backend/business/import", async function (fileData) {
        try {
            await database.business.data.migrate(fileData.buffer, fileData.type);
            socket.emit("backend/business/import", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/business/import", {
                status: "error",
                error: error
            })
        }
    });
    // export
    socket.on("backend/business/export", async function (fileType) {
        try {
            // get the file buffer of the table
            let buffer = await database.business.all.toTable("businesses", fileType);
            // construct the data to be emitted to the client
            let fileData = {
                buffer: buffer,
                type: fileType,
                name: helper.date(new Date().toISOString(), "yy-mm-dd_hh-mm-ss") + "_business-export"
            }
            socket.emit("backend/business/export", fileData);
        } catch (error) {
            socket.emit("backend/business/export", {
                status: "error",
                error: error
            })
        }
    });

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

    // --------------------------------------------------
    // email
    // --------------------------------------------------

    // --------------------------------------------------
    socket.on("backend/email/add", async function (data) {
        try {
            let uuid = shared.uuid.create();
            await database.email.data.create(uuid, data.subject, data.html, null, data.text, "draft", data.user_uuid);
            if (data.recipient.length > 0) {
                data.recipient.forEach(async function (recipientItem, recipientItemIndex) {
                    await database.emailHasResource[recipientItem.resource].update(uuid, recipientItem.uuid);
                    if (recipientItemIndex == data.recipient.length - 1) {
                        socket.emit("backend/email/add", {
                            status: "success"
                        })
                    }
                })
            } else {
                socket.emit("backend/email/add", {
                    status: "success"
                })
            }
        } catch (error) {
            socket.emit("backend/email/add", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/email/edit", async function (data) {
        try {
            await database.email.data.update({
                email_uuid: data.email_uuid,
                mailbox_uuid: data.mailbox_uuid,
                user_uuid: data.user_uuid,
                subject: data.subject,
                html: data.html,
                css: data.css,
                text: data.text,
                status: data.status
            });
            await database.emailHasResource.all.clearByEmail(data.email_uuid);
            if (data.recipient.length > 0) {
                data.recipient.forEach(async function (recipientItem, recipientItemIndex) {
                    await database.emailHasResource[recipientItem.resource].update(data.email_uuid, recipientItem.uuid);
                    if (recipientItemIndex == data.recipient.length - 1) {
                        socket.emit("backend/email/edit", {
                            status: "success"
                        })
                    }
                })
            } else {
                socket.emit("backend/email/edit", {
                    status: "success"
                })
            }
        } catch (error) {
            socket.emit("backend/email/edit", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/email/send", async function (data) {
        try {
            let recipient = await database.email.data.getRecipient(data.email_uuid);
            recipient.forEach(async function (recipientItem) {
                if (recipientItem.business_uuid !== null) {
                    recipientItem.business = await database.business.data.get(recipientItem.business_uuid);
                    recipientItem.membership = await database.membership.data.get(recipientItem.business.membership_uuid);
                }
                await email.send({
                    recipient: recipientItem,
                    email_uuid: data.email_uuid
                })
            })
            socket.emit("backend/email/send", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/email/send", {
                status: "error",
                error: error
            })
        }
    })
    // --------------------------------------------------
    // file
    // --------------------------------------------------
    // updating of a file
    socket.on("backend/file/update", async function (data) {
        try {
            if (data.batch == true) {
                // editing of multiple files
                data.file_uuid.forEach(async function (fileUuid, index) {
                    await database.fileHasResource.advisor.update(fileUuid, data.advisor);
                    await database.fileHasResource.membership.update(fileUuid, data.membership);
                    await database.fileHasResource.tag.update(fileUuid, data.tag);
                    if (index == data.file_uuid.length - 1) {
                        socket.emit("backend/file/update", {
                            status: "success"
                        })
                    }
                })
            } else {
                // editing of a singular file
                await file.system.rename(data.file_uuid, data.name);
                await database.file.data.update(data.file_uuid, data.name, data.display_name, data.description, data.version, data.active, data.user_uuid);
                await database.fileHasResource.advisor.update(data.file_uuid, data.advisor);
                await database.fileHasResource.membership.update(data.file_uuid, data.membership);
                await database.fileHasResource.tag.update(data.file_uuid, data.tag);
                socket.emit("backend/file/update", {
                    status: "success"
                })
            }
            await core.cache.core.initializeDatabaseFile();
            core.cache.session.clear();
        } catch (error) {
            socket.emit("backend/file/update", {
                status: "error",
                error: error
            })
        }
    })
    // moving of a file
    socket.on("backend/file/move", async function (fileData) {
        try {
            await file.system.move(fileData.item_uuid, fileData.target_uuid, "file");
            await core.cache.core.initializeDatabaseFile();
            core.cache.session.clear();
            socket.emit("backend/file/move", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/file/move", {
                status: "error",
                error: error
            })
        }
    })

    // removing of a file
    socket.on("backend/file/remove", async function (data) {
        try {
            if (data.batch == true) {
                data.file_uuid.forEach(async function (fileUuid, index) {
                    await file.system.remove(fileUuid)
                    if (index == data.file_uuid.length - 1) {
                        socket.emit("backend/file/remove", {
                            status: "success",
                            file_uuid: data.file_uuid
                        })
                    }
                })
            } else {
                await file.system.remove(data.file_uuid);
                socket.emit("backend/file/remove", {
                    status: "success",
                    batch: false,
                    file_uuid: data.file_uuid
                })
            }
        } catch (error) {
            socket.emit("backend/file/remove", {
                status: "error",
                error: error
            })
        }
    })
    // creating of a file
    socket.on("backend/file/create", async function (fileData) {
        try {
            await file.system.create(fileData.name, fileData.kind, fileData.type, fileData.path, fileData.resource, fileData.resource_uuid, fileData.user_uuid);
            await core.cache.core.initializeDatabaseFile();
            core.cache.session.clear();
            socket.emit("backend/file/create", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/file/create", {
                status: "error",
                error: error
            })
        }
    })
    var bufferArray = [];
    // upload of a file
    socket.on("backend/file/upload", async function (data) {
        try {
            if (data.chunk == true) {
                // data is sent in chunks to allow tracking of the upload progress
                if (bufferArray.length < 100) {
                    bufferArray.push(data.buffer);
                    socket.emit("backend/file/upload/progress", {
                        progress: bufferArray.length,
                        resource_group: data.resource_group
                    })
                } else {
                    socket.emit("backend/file/process/progress", {
                        status: "pending"
                    })
                    // convert the received buffer chunks to an actual buffer
                    // the array must be flattened since it is nested
                    let buffer = Buffer.from(bufferArray.flat());
                    // write the buffer to the server and the database
                    await file.system.upload(buffer, data);
                    // reset the buffer array for the next upload
                    bufferArray = [];
                    socket.emit("backend/file/process/progress", {
                        status: "success"
                    })
                    socket.emit("backend/file/upload", {
                        status: "success"
                    })
                }
            } else {
                // data is sent as a whole which does not allow upload progress tracking
                await file.system.upload(data.buffer, data);
                await core.cache.core.initializeDatabaseFile();
                core.cache.session.clear();
                socket.emit("backend/file/upload", {
                    status: "success"
                })
            }
        } catch (error) {
            socket.emit("backend/file/upload", {
                status: "error",
                error: error
            })
        }
    })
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
    // sharing
    socket.on("backend/file/share", async function (data) {
        try {
            await database.share.data.create(data.name, "file", data.file.uuid, data.message, data.user_uuid);
            socket.emit("backend/file/share", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/file/share", {
                status: "error",
                error: error
            })
        }
    })

    // --------------------------------------------------
    // member
    // --------------------------------------------------
    // editing of a member
    socket.on("backend/member/edit", async function (formData) {
        try {
            await database.member.data.update(formData.memberUuid, formData.genderUuid, formData.firstName, formData.lastName, formData.email, formData.businessUuid, formData.active, formData.property, formData.userUuid);
            core.cache.session.clear();
            socket.emit("backend/member/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/member/edit", {
                status: "error",
                error: error
            })
        }
    });
    // adding of a member
    socket.on("backend/member/add", async function (formData) {
        try {
            await database.member.data.create(formData.businessUuid, formData.genderUuid, formData.firstName, formData.lastName, formData.email, false, formData.user_uuid);
            socket.emit("backend/member/add", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/member/add", {
                status: "error",
                error: error
            })
        }
    });

    // --------------------------------------------------
    // membership
    // --------------------------------------------------
    // editing of a membership
    socket.on("backend/membership/edit", async function (formData) {
        try {
            await database.membership.data.update(formData.membership_uuid, formData.name, formData.description_external, formData.description_internal, formData.user_uuid);
            socket.emit("backend/membership/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/membership/edit", {
                status: "error",
                error: error
            })
        }
    });
    // adding of a membership
    socket.on("backend/membership/add", async function (formData) {
        try {
            await database.membership.data.create(formData.name, null, null, formData.user_uuid);
            socket.emit("backend/membership/add", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/membership/add", {
                status: "error",
                error: error
            })
        }
    });

    // --------------------------------------------------
    // role
    // --------------------------------------------------
    // update of role
    socket.on("backend/role/edit", async function (formData) {
        try {
            await database.role.data.update(formData.role_uuid, formData.code, formData.name, formData.user_uuid);
            await database.roleHasResource.component.update(formData.role_uuid, formData.component);
            socket.emit("backend/role/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/role/edit", {
                status: "error",
                error: error
            })
        }
    });
    // adding of a role
    socket.on("backend/role/add", async function (formData) {
        try {
            let uuid = shared.uuid.create();
            await database.role.data.create(uuid, formData.code, formData.name, formData.user_uuid);
            await database.roleHasResource.component.update(uuid, formData.component);
            socket.emit("backend/role/add", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/role/add", {
                status: "error",
                error: error
            })
        }
    });

    // --------------------------------------------------
    // navigation
    // --------------------------------------------------
    socket.on("backend/navigation/add", async function (data, callback) {
        try {
            const sessionUser = await getSessionUser();
            await database.navigation.data.create("frontend", data.code, data.name, sessionUser.uuid);
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    // update of navigation
    socket.on("backend/navigation/update", async function (formData, callback) {
        try {
            const sessionUser = await getSessionUser();
            // ----------
            // updating of existing navigation
            // ----------
            const navigationSectionOriginal = await database.navigationHasResource.section.getSectionUuid(formData.navigation.uuid);
            await database.navigation.data.update(formData.navigation.uuid, "frontend", formData.navigation.code, formData.navigation.name, sessionUser.uuid);
            for (const sectionItem of formData.section) {
                if (sectionItem.uuid === null) {
                    sectionItem.uuid = shared.uuid.create();
                    await database.section.data.create(sectionItem.uuid, sectionItem.title, sectionItem.subdivided, sessionUser.uuid);
                    await database.navigationHasResource.section.create(formData.navigation.uuid, sectionItem.uuid)
                } else {
                    await database.section.data.update(sectionItem.uuid, sectionItem.title, sectionItem.subdivided, sessionUser.uuid);
                }
                await database.sectionHasResource.page.update(sectionItem.uuid, sectionItem.item);
            }
            // check for deleted sections by comparing the previously stored and the newly submitted
            for (const sectionOriginalItem of navigationSectionOriginal) {
                const index = formData.section.findIndex(function (item) {
                    return item.uuid === sectionOriginalItem.resource_uuid
                })
                if (index === -1) {
                    await database.section.data.remove(sectionOriginalItem.resource_uuid);
                    await database.navigationHasResource.section.removeSection(formData.navigation.uuid, sectionOriginalItem.resource_uuid);
                    await database.sectionHasResource.data.removeSection(sectionOriginalItem.resource_uuid);
                }
            }
            // update the order of the sections
            await database.navigationHasResource.section.update(formData.navigation.uuid, formData.section.map(function (item) {
                return item.uuid
            }));
            // make sure the changes are reflected in the frontend
            await core.cache.core.initializeDatabaseNavigation();
            core.cache.session.clear();
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    });

    socket.on("backend/setting/theme/update", async function(data, callback) {
        try {
            const viewSettingCurrent = await database.setting.theme.view.get();
            if (data.mapping) {
                viewSettingCurrent.mapping = data.mapping;
            }
            await database.setting.theme.view.update(viewSettingCurrent);
            callback({
                status: "success"
            })
        } catch(error) {
            callback({
                status: "error",
                error: error
            })
        }
    })

    socket.on("backend/setting/core/update", async function (data) {
        try {
            const cacheUpdateQueue = new Set();
            switch (data.type) {
                case "brand":
                    await database.setting.core.brand.updateBusiness(data.business.uuid);
                    break;
                case "image":
                    await database.setting.core.image.updateSize(data.size);
                    break;
                case "language":
                    await database.setting.core.language.updateAvailable(data.language.available);
                    break;
                case "link":
                    await database.setting.core.link.updateRoot(data.root);
                    await database.setting.core.link.updateCollection(data.collection);
                    cacheUpdateQueue.add(core.cache.core.initializeDatabasePage);
                    cacheUpdateQueue.add(core.cache.core.initializeDatabasePost);
                    break;
                case "linkage":
                    await database.setting.core.linkage.updateServer(data.server, data.user);
                    await database.setting.core.linkage.updateClient(data.client, data.user);
                    cacheUpdateQueue.add(core.cache.core.initializeDatabaseSetting);
                    break;
                case "social":
                    await database.setting.core.social.update({
                        user_uuid: data.user_uuid,
                        social: data.social
                    });
                    break;
                case "terminology":
                    await database.setting.core.terminology.updateResource(data.resource);
                    break;
                case "mailbox":
                    if (data.mailbox.length > 0) {
                        await Promise.all(data.mailbox.map(async function (item) {
                            if (item.uuid !== null) {
                                await database.mailbox.data.update({
                                    title: item.title,
                                    description: item.description,
                                    name: item.name,
                                    address: item.address,
                                    server: item.server,
                                    user: item.user,
                                    password: item.password,
                                    default: item.default,
                                    active: item.active,
                                    config: {},
                                    user_uuid: item.user_uuid,
                                    uuid: item.uuid
                                })
                            } else {
                                await database.mailbox.data.create({
                                    title: item.title,
                                    description: item.description,
                                    name: item.name,
                                    address: item.address,
                                    server: item.server,
                                    user: item.user,
                                    password: item.password,
                                    default: false,
                                    active: false,
                                    config: {},
                                    user_uuid: data.user_uuid
                                })
                            }
                        }))
                    }
                    break;
            };
            await core.cache.core.initializeDatabaseSetting();
            for (const initializeMethod of cacheUpdateQueue.values()) {
                await initializeMethod();
            }
            core.cache.session.clear();
            socket.emit("backend/setting/core/update", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/setting/core/update", {
                status: "error",
                message: error
            })
        }
    })

    socket.on("backend/theme/update", async function (data, callback) {
        try {
            await database.theme.data.updateConfigCustom({
                category_id: data.category,
                setting: data.setting,
                theme_uuid: data.theme_uuid,
                user_uuid: data.user_uuid
            });
            core.cache.session.clear();
            callback("backend/theme/update", {
                status: "success"
            })
        } catch (error) {
            callback("backend/theme/update", {
                status: "error",
                message: error
            })
        }
    })

    // --------------------------------------------------
    // share
    // --------------------------------------------------
    // removing of a share
    socket.on("backend/share/remove", async function (data) {
        try {
            await database.share.data.remove(data.share.uuid);
            socket.emit("backend/share/remove", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/share/remove", {
                status: "error",
                error: error
            })
        }
    })

    // --------------------------------------------------
    // tag
    // --------------------------------------------------
    // editing of a tag
    socket.on("backend/tag/edit", async function (formData) {
        try {
            await database.tag.data.update(formData.tag_uuid, formData.name, formData.slug, formData.description_external, formData.description_internal, formData.internal, formData.active, formData.user_uuid);
            socket.emit("backend/tag/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/tag/edit", {
                status: "error",
                error: error
            })
        }
    });
    // adding of a tag
    socket.on("backend/tag/add", async function (formData) {
        try {
            await database.tag.data.create(formData.name, formData.slug, null, null, formData.internal, false, formData.user_uuid);
            socket.emit("backend/tag/add", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/tag/add", {
                status: "error",
                error: error
            })
        }
    });

    // --------------------------------------------------
    // user
    // --------------------------------------------------
    // adding of a user
    socket.on("backend/user/add", async function (formData) {
        try {
            await database.user.data.create(formData.genderUuid, formData.firstName, formData.lastName, formData.email, null, formData.roleUuid, false, false, formData.userUuid);
            socket.emit("backend/user/add", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/user/add", {
                status: "error",
                error: error
            });
        }
    });
    // editing of a user
    socket.on("backend/user/edit", async function (formData) {
        try {
            await database.user.data.update(formData.user_edit_uuid, formData.gender_uuid, formData.first_name, formData.last_name, formData.email, formData.business_uuid, formData.role_uuid, formData.email_update, formData.active, formData.user_uuid);
            socket.emit("backend/user/edit", {
                status: "success"
            });
        } catch (error) {
            socket.emit("backend/user/edit", {
                status: "error",
                error: error
            });
        }
    });

    // --------------------------------------------------
    // page
    // --------------------------------------------------
    // adding of a page
    socket.on("backend/page/add", async function (data) {
        try {
            route.slug.validate(data.slug);
            await database.page.data.create(data.slug, data.title, null, null, null, false, false, data.user_uuid);
            await core.cache.core.initializeDatabasePage();
            core.cache.session.clear();
            socket.emit("backend/page/add", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/page/add", {
                status: "error",
                error: error
            })
        }
    })
    // editing of a page
    socket.on("backend/page/edit", async function (formData) {
        try {
            const pageDataCurrent = await database.page.data.get(formData.pageUuid);
            if (pageDataCurrent.slug !== formData.slug) {
                route.slug.validate(formData.slug);
            }
            await database.page.data.update(formData.pageUuid, formData.slug, formData.title, formData.description, formData.html, formData.css, formData.js, formData.audience, formData.restricted, formData.published, formData.userUuid);
            await database.pageHasResource.division.update(formData.pageUuid, formData.division);
            await database.pageHasResource.membership.update(formData.pageUuid, formData.membership);
            await database.pageHasResource.role.update(formData.pageUuid, formData.role);
            await database.pageHasResource.tag.update(formData.pageUuid, formData.tag);
            await core.cache.core.initializeDatabasePage();
            core.cache.session.clear();
            socket.emit("backend/page/edit", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/page/edit", {
                status: "error",
                error: error
            })
        }
    })

    // --------------------------------------------------
    // post
    // --------------------------------------------------
    // adding of a post
    socket.on("backend/post/add", async function (data) {
        try {
            route.slug.validate(data.slug);
            await database.post.data.create(data.slug, data.title, null, null, null, null, false, false, data.user_uuid);
            await core.cache.core.initializeDatabasePost();
            core.cache.session.clear();
            socket.emit("backend/post/add", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/post/add", {
                status: "error",
                error: error
            })
        }
    })
    // editing of a post
    socket.on("backend/post/edit", async function (formData) {
        try {
            route.slug.validate(formData.slug);
            cleanupClientData(formData);
            await database.post.data.update(formData.postUuid, formData.slug, formData.title, formData.html, formData.css, formData.js, formData.excerpt, formData.published, formData.restricted, formData.featured, formData.publishedAt, formData.userUuid);
            await database.postHasResource.membership.update(formData.postUuid, formData.membership);
            await database.postHasResource.tag.update(formData.postUuid, formData.tag);
            await database.postHasResource.user.update(formData.postUuid, formData.author, "author");
            await core.cache.core.initializeDatabasePost();
            core.cache.session.clear();
            socket.emit("backend/post/edit", {
                status: "success"
            })
        } catch (error) {
            socket.emit("backend/post/edit", {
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
            await database.inquiryHasResource.message.create(data.inquiry_uuid, messageUuid);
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
            await database.inquiryHasResource.member.update({
                inquiry_uuid: data.inquiry_uuid,
                resource: data.member
            })
            // advisor      
            await database.inquiryHasResource.advisor.update({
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

    // --------------------------------------------------
    // vacancy
    // --------------------------------------------------
    socket.on("backend/vacancy/create", async function (data, callback) {
        try {
            const uuid = shared.uuid.create();
            await database.vacancy.data.create(uuid, data.title, null, null, null, null, null, null, data.business_uuid, null, false, data.user_uuid);
            await core.cache.core.initializeDatabaseVacancy();
            core.cache.session.clear();
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error
            })
        }
    })

    socket.on("backend/vacancy/update", async function (data, callback) {
        try {
            cleanupClientData(data);
            await database.vacancy.data.update(data.uuid, data.title, data.description, data.assignment, data.qualification, data.benefit, data.start_at, data.end_at, data.business_uuid, data.division_uuid, data.active, data.user_uuid);
            await core.cache.core.initializeDatabaseVacancy();
            core.cache.session.clear();
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error
            })
        }
    })    

    // --------------------------------------------------
    // rendering of views and partials
    // --------------------------------------------------
    socket.on("backend/render/file/browser", async function (data, callback) {
        try {
            let viewPath;
            let context;
            let fileData = null;
            let fileRequestPath = null;
            if (data.file_uuid !== null) {
                fileData = await database.file.data.get(data.file_uuid);
                fileRequestPath = path.join(fileData.path, fileData.name);
            } else {
                switch (data.kind) {
                    case "media":
                        fileRequestPath = file.utility.createMediaPathRelative(data.resource, data.resource_uuid, "custom");
                        break;
                    case "file":
                        fileRequestPath = "/";
                        break;
                }
            }
            const fileRequestData = await database.file.all.getByPath(fileRequestPath);
            switch (data.kind) {
                case "media":
                    viewPath = path.join(config.app.root, "views/partials/file_browser-resource.hbs");
                    context = {
                        layout: false,
                        session: {
                            user: await database.user.data.get(sessionData.data.user.uuid)
                        },
                        resource_string: data.resource,
                        resource: {
                            uuid: data.resource_uuid
                        },
                        path: fileData !== null ? `${fileData.path.split("/custom")[1]}/${fileData.name}` : "/",
                        file: {
                            path: {
                                data: fileRequestData,
                                level: data.file_uuid !== null ? await database.file.data.getPathLevel(`/${fileRequestPath.replaceAll(/\/.*?\/.*?\/.*?\//gm, "")}`, `${fileRequestPath.replaceAll(/\/custom\/.*/g, "")}/custom`) : null
                            },
                            view: {
                                hidden: {
                                    size: true,
                                    sidebar: true,
                                    updated_at: true
                                }
                            }
                        }
                    };
                    break;
                case "file":
                    viewPath = path.join(config.app.root, "views/partials/file_browser.hbs");
                    const sessionUserData = await database.user.data.get(sessionData.data.user.uuid);
                    await database.user.shared.extend(sessionUserData);
                    context = {
                        layout: false,
                        session: {
                            user: sessionUserData
                        },
                        path: fileData !== null ? `${fileData.path !== "/" ? fileData.path : ""}/${fileData.name}` : "/",
                        file: {
                            path: {
                                data: fileRequestData,
                                level: data.file_uuid !== null ? await database.file.data.getPathLevel(fileRequestPath) : null
                            }
                        }
                    }
                    break;
            }
            const html = await core.engine.backend.renderViewFromFile(viewPath, context);
            callback({
                status: "success",
                data: {
                    html: html,
                    context: context
                }
            })

        } catch (error) {
            console.log(error)
            callback({
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/render/file/overlay/upload", async function (data, callback) {
        try {
            const viewPath = path.join(config.app.root, "views/partials/overlay/file_upload.hbs");
            const context = {
                layout: false,
                kind: data.kind,
                path: data.path
            }
            const html = await core.engine.backend.renderViewFromFile(viewPath, context);
            callback({
                status: "success",
                data: {
                    html: html
                }
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    socket.on("backend/render/file/overlay/create", async function (data, callback) {
        try {
            const viewPath = path.join(config.app.root, "views/partials/overlay/file_create.hbs");
            const context = {
                layout: false,
                kind: data.kind,
                path: data.path,
                type: "directory"
            }
            const html = await core.engine.backend.renderViewFromFile(viewPath, context);
            callback({
                status: "success",
                data: {
                    html: html
                }
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })

    socket.on("backend/render/dashboard/chart/main", async function (callback) {
        try {
            const viewPath = path.join(config.app.root, "views/partials/dashboard_chart-main.hbs");
            const context = {
                layout: false,
                event: {
                    api: {
                      request: await getDashboardChartMainDataset("api", "request"),
                    },
                    business: {
                      create: await getDashboardChartMainDataset("business", "create")
                    },
                    file: {
                      upload: await getDashboardChartMainDataset("file", "upload")
                    },
                    member: {
                      create: await getDashboardChartMainDataset("member", "create"),
                      signin: await getDashboardChartMainDataset("member", "signin")
                    },
                    page: {
                      view: await getDashboardChartMainDataset("page", "view")
                    },
                    share: {
                      create: await getDashboardChartMainDataset("share", "create"),
                      view: await getDashboardChartMainDataset("share", "view")
                    },
                    user: {
                      create: await getDashboardChartMainDataset("user", "create"),
                      signin: await getDashboardChartMainDataset("user", "signin")
                    }
                },
                session: {
                    user: await getSessionUser()
                }
            }
            await database.user.shared.extend(context.session.user);
            const html = await core.engine.backend.renderViewFromFile(viewPath, context);
            callback({
                status: "success",
                html: html,
                context: context
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    // ----------
    // file list
    // ----------
    // returns the html of a file list containing the given uuids
    // the list is shortened and read only
    socket.on("backend/render/file/list", function (data) {
        try {
            let pathData = [];
            data.forEach(async function (fileUuid, index) {
                pathData.push(await database.file.data.get(fileUuid));
                if (index == data.length - 1) {
                    const html = await core.engine.backend.renderViewFromFile(path.join(config.app.root, "views/partials/file_list.hbs"), {
                        layout: false,
                        file: {
                            path: {
                                data: pathData
                            },
                            view: {
                                hidden: {
                                    select: true,
                                    size: true,
                                    created_at: true,
                                    updated_at: true,
                                    sidebar: true
                                }
                            }
                        }
                    });
                    socket.emit("backend/render/file/list", {
                        status: "success",
                        html: html
                    })
                }
            })
        } catch (error) {
            socket.emit("backend/render/file/list", {
                status: "error",
                error: error
            })
        }
    });
    // ----------
    // file shares
    // ----------
    socket.on("backend/render/file/share-list", async function (data) {
        try {
            let fileData = await database.file.data.get(data.file.uuid);
            const html = await core.engine.backend.renderViewFromFile(path.join(config.app.root, "partials/file_share-list.hbs"), {
                layout: false,
                file: {
                    share: {
                        data: await database.share.all.getByFile(data.file.uuid)
                    }
                },
                core: {
                    link: {
                        root: await database.setting.core.link.getRoot()
                    }
                }
            });
            socket.emit("backend/render/file/share-list", {
                status: "success",
                html: html
            })
        } catch (error) {
            socket.emit("backend/render/file/share-list", {
                status: "error",
                error: error
            })
        }
    })
    // ----------
    // file sidebar
    // ----------
    // returns the html for the sidebar of a given uuid inside the file browser
    socket.on("backend/render/file/sidebar", async function (resourceData, callback) {
        try {
            let fileData = await database.file.data.get(resourceData.uuid);
            let membershipData = await database.membership.all.get();
            let advisorData = await database.advisor.all.get();
            let tagData = await database.tag.all.get();
            let fileAdvisor = await database.fileHasResource.advisor.getAdvisor(resourceData.uuid);
            let fileMembership = await database.fileHasResource.membership.getMembership(resourceData.uuid);
            let fileTag = await database.fileHasResource.tag.getTag(resourceData.uuid);
            const html = await core.engine.backend.renderViewFromFile("views/partials/file_sidebar.hbs", {
                layout: false,
                advisor: advisorData,
                file: {
                    advisor: fileAdvisor,
                    data: fileData,
                    membership: fileMembership,
                    tag: fileTag
                },
                membership: membershipData,
                tag: tagData
            });
            callback({
                status: "success",
                html: html,
                file_uuid: resourceData.uuid
            })
        } catch (error) {
           callback({
                status: "error",
                error: error
            })
        }
    })
    // returns the html for a multi select container for a resource group as a recipient for an email
    socket.on("backend/render/email/recipient-input", function (data) {
        try {
            if (data.resource.length > 0) {
                data.resource.forEach(async function (resourceItem) {
                    let resourceData = await database[resourceItem].all.get();
                    const html = await core.engine.backend.renderViewFromFile(path.join(config.app.root, "partials/email_recipient-input.hbs"), {
                        layout: false,
                        resource_name: resourceItem,
                        resource_data: resourceData
                    });
                    socket.emit("backend/render/email/recipient-input", {
                        status: "success",
                        html: html
                    });
                })
            }
        } catch (error) {
            socket.emit("backend/render/email/recipient-input", {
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
    socket.on("backend/render/email/send", async function (data) {
        try {
            const emailData = await database.email.data.get(data.email_uuid);
            emailData.mailbox = await database.mailbox.data.get(emailData.mailbox_uuid);
            const html = await core.engine.backend.renderViewFromFile("views/partials/overlay/email_send.hbs", {
                layout: false,
                email: emailData,
                recipient: await database.email.data.getRecipient(data.email_uuid)
            })
            callback({
                status: "success",
                html: html
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    // ----------
    // chats
    // ----------
    socket.on("backend/render/chat/conversation", async function (data, callback) {
        try {
            const chatData = await database.chat.data.get(data.chat_uuid);
            await database.chat.shared.extend(chatData);
            const html = await core.engine.backend.renderViewFromFile("views/partials/chat_conversation.hbs", {
                layout: false,
                message: chatData.message
            })
            callback({
                status: "success",
                data: html
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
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