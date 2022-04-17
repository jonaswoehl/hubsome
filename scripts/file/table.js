const shared = require("../shared");
const ExcelJS = require("exceljs");

// --------------------------------------------------
// generic function for creating a table
// columns, sheetName and fileType are mandatory; initial rows are optional
// --------------------------------------------------
function create(sheetName, fileType, worksheetColumn, worksheetRow) {
  return new Promise(async function(resolve, reject) {
    try {
      // create a new workbook
      const workbook = new ExcelJS.Workbook();
      // apply basic view options
      let options = {
        properties: {
          defaultRowHeight: 20
        },
        views: [{
          showGridLines: false
        }]
      };
      // create a sheet inside the workbook
      const worksheet = workbook.addWorksheet(sheetName, options);
      // add the columns provided at the function call
      worksheet.columns = worksheetColumn;
      // if rows for inserting were provided append them (e.g. not the case with template tables)
      if (worksheetRow) {
        worksheetRow.forEach(function(item) {
          // initialize the array for a single row
          let rowItem = [];
          // split the object into the individual values and push them into the row array
          for (let tmp in item) {
            rowItem.push(item[tmp])
          }
          // append the total row
          worksheet.addRow(rowItem);
        })
      };
      applyStyles(worksheet);
      // create the file buffer for the client
      // the file type is based on the type passed when calling the function
      let buffer = await workbook[fileType].writeBuffer();
      resolve(buffer);
    } catch(error) {
      reject(error);
    }
  })
}

// --------------------------------------------------
// basic styling
// --------------------------------------------------
function applyStyles(worksheet) {
  // common styles of all rows
  worksheet.eachRow(function(row, rowNumber) {
    row.border = {
      bottom: {
        style: "thin"
      }
    }
  })
  // styling of header row
  worksheet.getRow(1).height = 24;
  worksheet.getRow(1).eachCell({ includeEmpty : true }, function(cell) {
    cell.font = {
      bold: true
    };
    cell.border = {
      bottom: {
        style: "thin"
      }
    };
    cell.height = 18;
  })
  // content aware width for each individual column
  worksheet.columns.forEach(function(item, index) {
    // reset the variable for each column
    let maxWidth = 0;
    // get the max length of the column by iterating over each cell in it
    item.eachCell({ includeEmpty: true }, function(cell) {
        if (cell.value && cell.value.toString().length > maxWidth) {
          // update the maximum value
          maxWidth = cell.value.toString().length
        }
    })
    // define a minimum width
    if (maxWidth < 10) {
      item.width = 10
    } else {
      item.width = maxWidth
    }
  })
}


function read(fileBuffer, fileType) {
  return new Promise(async function(resolve, reject) {
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook[fileType].load(fileBuffer);
      resolve(workbook);
    } catch(error) {
      reject(error);
    }
  })
}

module.exports = {
  create: create,
  read: read
}
