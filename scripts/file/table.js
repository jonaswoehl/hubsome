import ExcelJS from "exceljs";

/**
 *
 * @param {array} column
 * @param {array} row
 * @param {object} options
 * @param {string} option.format
 * @param {string} option.sheet_name
 * @returns
 */
async function create(column, row, options) {
  try {
    if (!column) {
        throw `missing column data`
    }
    if (!Array.isArray(column)) {
        throw "column data must be of type array"
    }
    if (row && !Array.isArray(row)) {
        throw "row data must be of type array"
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
        header: item.name,
      });
    }
    worksheet.columns = columns;
    worksheet.addRows(row);
    // applyStyles(worksheet);
    // create the file buffer for the client
    // the file type is based on the type passed when calling the function
    const buffer = await workbook[options.format].writeBuffer();
    return buffer;
  } catch (error) {
    throw error;
  }
}

// --------------------------------------------------
// basic styling
// --------------------------------------------------
function applyStyles(worksheet) {
  // common styles of all rows
  worksheet.eachRow(function (row, rowNumber) {
    row.border = {
      bottom: {
        style: "thin",
      },
    };
  });
  // styling of header row
  worksheet.getRow(1).height = 24;
  worksheet.getRow(1).eachCell({ includeEmpty: true }, function (cell) {
    cell.font = {
      bold: true,
    };
    cell.border = {
      bottom: {
        style: "thin",
      },
    };
    cell.height = 18;
  });
  // content aware width for each individual column
  worksheet.columns.forEach(function (item, index) {
    // reset the variable for each column
    let maxWidth = 0;
    // get the max length of the column by iterating over each cell in it
    item.eachCell({ includeEmpty: true }, function (cell) {
      if (cell.value && cell.value.toString().length > maxWidth) {
        // update the maximum value
        maxWidth = cell.value.toString().length;
      }
    });
    // define a minimum width
    if (maxWidth < 10) {
      item.width = 10;
    } else {
      item.width = maxWidth;
    }
  });
}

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
