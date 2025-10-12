import ExcelJS, { type Workbook } from "exceljs";

export type TableColumnDefinition = {
    /** the internal column identifier */
    id: string;
    /** the name of the column used in the table */
    name: string
}

export async function create(
    column: TableColumnDefinition[],
    row: Record<string, string | number | boolean>[],
    options?: {
        format?: "xlsx" | "csv";
        sheet_name?: string;
    }
): Promise<Buffer> {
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
    return Buffer.from(await workbook[options.format].writeBuffer());
}

export async function read(
    fileBuffer: Buffer,
    fileType: "xlsx"
): Promise<Workbook> {
    const workbook = new ExcelJS.Workbook();
    await workbook[fileType].load(fileBuffer as unknown as ExcelJS.Buffer);
    return workbook;
}
