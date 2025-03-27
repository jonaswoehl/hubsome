import ExcelJS from "exceljs";

/**
 *
 * @param {object[]} column
 * @param {object[]} row
 * @param {object} [options]
 * @param {string} [options.format]
 * @param {string} [options.sheet_name]
 * @returns
 */
async function create(column, row, options) {
    try {
        if (!column) {
            throw `missing column data`;
        }
        if (!Array.isArray(column)) {
            throw "column data must be of type array";
        }
        if (row && !Array.isArray(row)) {
            throw "row data must be of type array";
        }
        if (!options) {
            options = {};
        }
        if (!options.format) {
            options.format = "xlsx";
        }
        if (!options.sheet_name) {
            options.sheet_name = "main";
        }
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet(options.sheet_name);
        const columns = [];
        for (const item of column) {
            columns.push({
                key: item.id,
                header: item.name
            });
        }
        worksheet.columns = columns;
        worksheet.addRows(row);
        return await workbook[options.format].writeBuffer();
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {Buffer} fileBuffer
 * @param {"xlsx"} fileType
 * @returns {Promise<Workbook>}
 */
async function read(fileBuffer, fileType) {
    try {
        const workbook = new ExcelJS.Workbook();
        await workbook[fileType].load(fileBuffer);
        return workbook;
    } catch (error) {
        throw error;
    }
}

export { create, read };
