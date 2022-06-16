// --------------------------------------------------
// node modules
// --------------------------------------------------
const AdmZip = require("adm-zip");
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const config = require("../../config.js");
const database = {
  file: require("../database/file")
};
const file = {
  utility: require("./utility.js")
}
const shared = require("../shared");

function compile(fileData) {
  return new Promise(function(resolve, reject) {
    let filePath = [];
    fileData.forEach(async function(fileItem, index) {
      let fileItemData = await database.file.data.get(fileItem.uuid);
      let pathRelative;
      if (fileItemData.type == "directory") {
        pathRelative = path.join(fileItemData.path, fileItemData.name);
      } else {
        pathRelative = path.join(fileItemData.path, fileItemData.name + fileItemData.extension);
      }
      let pathAbsolute = file.utility.makePathAbsolute(pathRelative, "file");
      let result = {};
      let name = fileItemData.name;
      if (fileItemData.extension !== null) {
        name += fileItemData.extension
      }
      filePath.push({
        type: fileItemData.type,
        name: name,
        path: pathAbsolute
      });
      if (index == fileData.length - 1) {
        resolve(filePath)
      }
    })
  })
}

function create(fileData, dataType) {
  return new Promise(async function(resolve, reject) {
    let zip = new AdmZip();
    // get the absolute paths of all uuids inside the fileData array
    let pathAbsolute = await compile(fileData);
    if (dataType == "buffer") {
      pathAbsolute.forEach(function(pathItem) {
        if (pathItem.type == "file") {
          zip.addLocalFile(pathItem.path, "/")
        } else {
          zip.addLocalFolder(pathItem.path, pathItem.name)
        }
      })
      resolve(zip.toBuffer());
    }
  })
}

function extract(buffer, targetPath) {
  return new Promise(function(resolve, reject) {
    try {
      let zip;
      try {
        zip = new AdmZip(buffer);
      } catch(error) {
        throw "error initializing the zip object: " + error
      }
      zip.extractAllTo(targetPath, true);
      resolve();
    } catch(error) {
      reject(error)
    }
  })
}


module.exports = {
  compile: compile,
  create: create,
  extract: extract
}
