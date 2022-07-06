// --------------------------------------------------
// node modules
// --------------------------------------------------
import AdmZip from "adm-zip";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as config from "../../config.js";
import * as fileDatabase from "../database/file/index.js";
const database = {
  file: fileDatabase
};
import * as utility from "./utility.js";
const file = {
  utility: utility
}
import * as shared from "../shared/index.js";

function compile(fileData) {
  return new Promise(async function(resolve, reject) {
    let filePath = [];
    await Promise.all(fileData.map(async function(fileItem, index) {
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
    }))
    resolve(filePath)
  })
}

function create(fileData, dataType) {
  return new Promise(async function(resolve, reject) {
    let zip = new AdmZip();
    // get the absolute paths of all uuids inside the fileData array
    let pathAbsolute = await compile(fileData);
    switch (dataType) {
      case "buffer":
        pathAbsolute.forEach(function(pathItem) {
          if (pathItem.type == "file") {
            zip.addLocalFile(pathItem.path, "/")
          } else {
            zip.addLocalFolder(pathItem.path, pathItem.name)
          }
        })
        resolve(zip.toBuffer());
        break;
      default:
        break;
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

export {compile, create, extract};