import type {
    CoreResource,
    Field,
    ResourceIdentifier,
    ResourceUUID,
    UUID
} from "@src/types/index.js";

import ExcelJS from "exceljs";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

export const importQueue: Map<UUID, ImportDataset> = new Map();

/** a dataset holding resource data to import */
type ImportDataset = {
    uuid: ResourceUUID;
    resource: ResourceIdentifier;
    /** an array of property/field codes */
    column: string[];
    /** an array of objects where the key matches a property/field code defined in the column array and the value is the corresponding data */
    data: Record<string, any>[];
};

type ColumnData = {
    name: string | null;
    format: "md" | "html" | "url" | null;
    type: string | null;
};

/**
 * creates an import dataset from a xlsx input, validates it and pushes it to the import queue, if valid
 * @returns the parsed import dataset ready for importing, containing an import uuid to reference
 */
export default async function (
    /** a xlsx buffer */
    buffer: Buffer,
    resource: ResourceIdentifier
): Promise<ImportDataset> {
    const workbook = new ExcelJS.Workbook();
    const loaded = await workbook.xlsx.load(
        buffer as unknown as ExcelJS.Buffer
    );
    const worksheet = loaded.worksheets[0];
    if (!worksheet) {
        throw "can not find worksheet";
    }
    const uuid = shared.uuid.create();
    const importDataset: ImportDataset = {
        uuid,
        resource,
        column: [],
        data: []
    };
    const columnRegistry: Map<
        string,
        {
            name: string;
            format: string;
        }
    > = new Map();
    worksheet.columns.forEach(function (column) {
        function getColumnData(columnText: string): ColumnData {
            const columnData: ColumnData = {
                name: null,
                format: null,
                type: null
            };
            if (/\[.*?\]/gm.test(columnText)) {
                const [columnName, inputConfig] = columnText
                    .replace(/\]$/gm, "")
                    .split("[");
                if (!columnName) {
                    throw "can not detect column name";
                }
                if (!inputConfig) {
                    throw "can not detect input config";
                }
                columnData.name = columnName;
                const config = inputConfig.split(",");
                for (const item of config) {
                    try {
                        if (!/:/gm.test(item)) {
                            throw `input config of column ${columnName} is missing ":" character (${item})`;
                        }
                        const [selector, value] = item.split(":");
                        if (!value) {
                            throw "can not detect value";
                        }
                        switch (selector) {
                            case "format":
                                if (!["md", "html", "url"].includes(value)) {
                                    throw `invalid selector ${value} as format for column ${columnName}`;
                                }
                                columnData.format =
                                    value as ColumnData["format"];
                                break;
                            case "type":
                                switch (columnName) {
                                    case "media":
                                        if (!["avatar"].includes(value)) {
                                            throw `invalid media type ${value}`;
                                        }
                                        columnData.type = value;
                                        break;
                                }
                                break;
                        }
                    } catch (error) {
                        continue;
                    }
                }
            } else {
                columnData.name = columnText;
            }
            return columnData;
        }
        const columnText = column.values?.[1]?.toString();
        if (!columnText) {
            throw "unable to get column text";
        }
        const { name: columnName, format: columnFormat } =
            getColumnData(columnText);
        if (!columnName) {
            throw "can not detect column name";
        }
        if (!columnFormat) {
            throw "can not detect column format";
        }
        columnRegistry.set(columnName, {
            name: columnName,
            format: columnFormat
        });
        column.key = columnName;
        const columnFunctional = ["media"];
        if (
            columnFunctional.includes(columnName) ||
            database[resource as CoreResource].setup.column[columnName] ||
            core.cache.core.get<Field>("field")?.some(function (item) {
                return item.code === columnName;
            })
        ) {
            importDataset.column.push(columnName);
        }
    });
    if (importDataset.column.length === 0) {
        throw "no datasets to import";
    }
    worksheet.eachRow(function (row, rowNumber) {
        if (rowNumber === 1) {
            return;
        }
        const dataset: Record<string, any> = {};
        for (const column of importDataset.column) {
            const columnRegistryDataset = columnRegistry.get(column);
            if (!columnRegistryDataset) {
                throw `column ${column} not found in column registry`;
            }
            const { format } = columnRegistryDataset;
            let value = row.getCell(column).value?.toString() ?? null;
            switch (column) {
                case "media":
                    switch (format) {
                        case "url":
                            if (
                                !dataset[column] ||
                                !Array.isArray(dataset[column])
                            ) {
                                dataset[column] = [];
                            }
                            dataset[column].push({
                                url: value
                            });
                            break;
                    }
                    break;
                default:
                    switch (format) {
                        case "md":
                            try {
                                if (!value) {
                                    throw "no input found";
                                }
                                value = shared.convert.markdownToHtml(value);
                            } catch (error) {
                                value = null;
                            }
                            break;
                    }
                    dataset[column] = value;
                    break;
            }
        }
        importDataset.data.push(dataset);
    });
    importQueue.set(uuid, importDataset);
    return importDataset;
}
