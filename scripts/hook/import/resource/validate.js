import ExcelJS from "exceljs";
import { create as createUuid } from "../../../shared/uuid.js";
import setupArticle from "../../../database/article/setup.js";
import setupBusiness from "../../../database/business/setup.js";
const database = {
    article: {
        setup: setupArticle
    },
    business: {
        setup: setupBusiness
    }
}
import { core as cacheCore } from "../../../core/cache/index.js";
const core = {
    cache: {
        core: cacheCore
    }
}
import { markdownToHtml } from "../../../shared/convert.js";

const shared = {
    uuid: {
        create: createUuid
    }
}

const importQueue = new Map();
export default async function (buffer, resource) {
    try {
        const workbook = new ExcelJS.Workbook();
        const loaded = await workbook.xlsx.load(buffer);
        const worksheet = loaded.worksheets[0];
        const uuid = shared.uuid.create();
        const importDataset = {
            uuid,
            resource,
            column: [],
            data: []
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
            if (columnFunctional.includes(columnName) || database[resource].setup.column[columnName] || core.cache.core.get("field")?.some(function(item) {
                return item.code === columnName
            })) {
                importDataset.column.push(columnName)
            } else {
                console.log(`ignored column ${columnName}`)
            }
        })
        if (importDataset.column.length === 0) {
            throw "no datasets to import"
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
                                try {
                                    value = markdownToHtml(value);
                                } catch(error) {
                                    value = null
                                }
                                break;
                        }
                        dataset[column] = value;
                        break;
                }
            }
            importDataset.data.push(dataset)
        })
        importQueue.set(uuid, importDataset);
        return importDataset
    } catch(error) {
        throw error
    }
}

export {
    importQueue
}