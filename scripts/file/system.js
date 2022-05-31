const fs = require("fs");
const path = require("path");
// custom modules
const config = require("../../config.js");
const database = {
  file: require("../database/file"),
  setting: require("../database/setting")
};
const shared = require("../shared");
const file = {
  image: require("./image.js"),
  theme: require("./theme.js"),
  utility: require("./utility.js")
}

let filePathName = path.join(config.app.root, config.app.file.path, config.app.file.directory);
let mediaPathName = path.join(config.app.root, config.app.media.path, config.app.media.directory);
let themePathName = path.join(config.app.root, config.app.theme.path, config.app.theme.directory);

// index all user uploadable and managable files
// content/files
function indexFiles() {
  return new Promise(async function(resolve, reject) {
    let filePathTree = file.utility.createPathTree(filePathName);
    // clear all records in the table associated with the file resource_group
    await database.file.all.clearByResourceGroup("file");
    // iterate over all items and their subdirectorys
    filePathTree.content.forEach(async function(filePathItem, index) {
      await databaseInsert(filePathItem);
      // make sure all items have been processed before resolving the promise
      if (index == filePathTree.content.length - 1) {
        resolve();
      }
    })
    async function databaseInsert(filePathItem) {
      await database.file.data.create(filePathItem.name, null, null, "file", filePathItem.type, filePathItem.path, filePathItem.extension, filePathItem.information.size, true, filePathItem.information.created_at, "index");
      if (filePathItem.type == "directory" && filePathItem.content.length > 0) {
        filePathItem.content.map(async function(item) {
          databaseInsert(item)
        })
      }
    }
  })
}

function create(name, resourceGroup, type, relativePath, userUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      if (resourceGroup == "file") {
        if (type == "directory") {
          let targetPath = path.join(filePathName, relativePath, name);
          fs.mkdirSync(targetPath);
          let stat = fs.statSync(targetPath);
          await database.file.data.create(name, null, null, resourceGroup, type, relativePath, null, stat.size, true, null, userUuid);
        }
      }
      resolve()
    } catch(error) {
      reject(error)
    }
  })
}

function move(itemUuid, targetUuid, resourceGroup) {
  return new Promise(async function(resolve, reject) {
    try {
      // relative path
      let itemData = await database.file.data.get(itemUuid);
      let targetData = await database.file.data.get(targetUuid);
      let pathNew;
      let fileNameOld;
      let fileNameNew;
      // construct the path
      if (targetData.path == "/" && itemData.path == "/") {
        // moving files that are both located in the root directory
        pathNew = targetData.path + targetData.name;
        fileNameOld = itemData.path + itemData.name;
        fileNameNew = pathNew + "/" + itemData.name;
      } else if (targetData.path == "/") {
        // moving files to the root directory that are in nested directories
        pathNew = targetData.path + targetData.name;
        fileNameOld = itemData.path + "/" + itemData.name;
        fileNameNew = pathNew + "/" + itemData.name;
      } else {
        pathNew = targetData.path + "/" + targetData.name;
        fileNameOld = itemData.path + "/" + itemData.name
        fileNameNew = pathNew + "/" + itemData.name;
      };
      if (itemData.type == "file") {
        fileNameOld += itemData.extension;
        fileNameNew += itemData.extension;
      }
      // absolute path
      fs.renameSync(file.utility.makePathAbsolute(fileNameOld, "file"), file.utility.makePathAbsolute(fileNameNew, "file"));
      await database.file.data.updatePath(itemUuid, pathNew);
      resolve();
    } catch(error) {
      reject(error);
    }
  })
}

function read(fileUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      let fileData = await database.file.data.get(fileUuid);
      let pathRelative = file.utility.createPathRelative(fileData);
      let buffer = fs.readFileSync(file.utility.makePathAbsolute(pathRelative, fileData.kind));
      resolve({
        buffer: buffer,
        name: fileData.name,
        extension: fileData.extension
      })
    } catch(error) {
      reject(error)
    }
  })
}

function remove(fileUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      let fileData = await database.file.data.get(fileUuid);
      // evaluate wether there are versions linked to the file that need to be removed, too
      if ("version" in fileData.config) {
        if (fileData.config.version.length > 0) {
          // delete all versions
          await Promise.all(fileData.config.version.map(async function(versionItemUuid) {
            let versionFileData = await database.file.data.get(versionItemUuid);
            await removeFileItem(versionFileData)
          }))
        }
      } else {
        // file has no versions, so only the file itself needs to be removed
        await removeFileItem(fileData);
      }
      // shared function that removes a file from the disk and from the database
      function removeFileItem(fileData) {
        return new Promise(async function(resolve, reject) {
          let pathRelative = file.utility.createPathRelative(fileData);
          if (fileData.type == "file") {
            fs.rmSync(file.utility.makePathAbsolute(pathRelative, fileData.kind));
          } else {
            fs.rmSync(file.utility.makePathAbsolute(pathRelative, fileData.kind), {
              recursive: true
            });
          }
          await database.file.data.remove(fileData.uuid);
          resolve()
        })
      }
      // resolve the remove() function
      resolve();
    } catch(error) {
      reject(error)
    }
  })
}

function rename(fileUuid, nameNew) {
  return new Promise(async function(resolve, reject) {
    try {
      let fileData = await database.file.data.get(fileUuid);
      if (fileData.name !== nameNew) {
        let fileNameOld;
        let fileNameNew;
        if (fileData.path == "/") {
          fileNameOld = fileData.path + fileData.name;
          fileNameNew = fileData.path + nameNew;
        } else {
          fileNameOld = fileData.path + "/" + fileData.name;
          fileNameNew = fileData.path + "/" + nameNew;
        }
        if (fileData.type == "file") {
          fileNameOld += fileData.extension;
          fileNameNew += fileData.extension;
        }
        fs.renameSync(file.utility.makePathAbsolute(fileNameOld, "file"), file.utility.makePathAbsolute(fileNameNew, "file"));
        resolve();
      } else {
        resolve()
      }
    } catch(error) {
      reject()
    }
  })
}

function upload(buffer, data) {
  return new Promise(async function(resolve, reject) {
    try {
      let imageSize;
      let stat;
      let mediaPathRelative;
      // evaluate the kind of file ("file", "media", "theme", ...) and handle them differently
      switch (data.kind) {
        // ----------
        // file of kind "file"
        // ----------
        case "file":
          let targetPath = file.utility.makePathAbsolute(path.join(data.path, data.name + data.extension), data.kind);
          // write the file to disk
          await writeFile(buffer, targetPath);
          // get the stats of the newly created file
          stat = fs.statSync(targetPath);
          // create a record for the file in the database
          await database.file.data.create(data.name, null, null, data.kind, data.type, data.path, data.extension, stat.size, null, true, null, data.user_uuid);
          // -----
          // thumbnail
          // -----
          // define the file types of the uploaded file that thumbnails can be generated for
          let thumbnailSupportedExtensions = [".jpg", ".png", ".gif", ".tiff"];
          // function for checking if the upload file type is valid for thumbnail conversion
          function thumbnailSupported(thumbnailExtension) {
            // make sure that all cases are processed, e.g. .JPG instead of .jpg
            return data.extension.toLowerCase() == thumbnailExtension
          }
          // check if a thumbnail can be generated
          if (thumbnailSupportedExtensions.some(thumbnailSupported)) {
            // check if there is already an entry matching the name and relative path
            let createdFile = await database.file.data.getByNameAndPath(data.name, data.path);
            // get the relative path in the media directory for the file to be uploaded
            mediaPathRelative = file.utility.createMediaPathRelative("file", createdFile.uuid, "thumbnail");
            let thumbnailBuffer = await file.image.resize(buffer, data.extension, "png", 250);
            let thumbnailPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, "thumbnail.png"), "media")
            await writeFile(thumbnailBuffer, thumbnailPath);
          }
          resolve();
          break;
        // ----------
        // file of kind "media"
        // ----------
        case "media":
          switch (data.media_resource_group) {
            // ----------
            // media of kind "avatar"
            // ----------
            case "favicon":
              // get the relative path in the media directory for the file to be uploaded
              mediaPathRelative = "/" + path.join(data.resource_group, data.media_resource_group);
              // update the absolute file path
              let targetPathFavicon = file.utility.makePathAbsolute(path.join(mediaPathRelative, "favicon.png"), data.kind);
              // resize the file and retreive the new buffer
              let faviconBuffer = await file.image.createFavicon(buffer, 32);
              await writeFile(faviconBuffer, targetPathFavicon);
              // get the stats of the newly created file
              stat = fs.statSync(targetPathFavicon);
              resolve();
              break;
            case "custom":
              // get the relative path in the media directory for the file to be uploaded
              mediaPathRelative = file.utility.createMediaPathRelative(data.resource_group, data.resource_uuid, "custom");
              // ----------
              // automatic image resizing
              // ----------
              if (data.resize == true) {
                // get the different media sizes defined in the theme from the database
                imageSize = await database.setting.core.image.getSize();
                // initialize the array that will hold uuids of the versions of the original file
                let resizeUuid = [];
                // ----------
                // resized files
                // ----------
                // process the uploaded file for each size individually
                await Promise.all(imageSize.map(function(imageSizeItem, index) {
                  return new Promise(async function(resolve, reject) {
                    // construct the file name containing the current size
                    let fileName = data.name + "_" + imageSizeItem.name;
                    // construct the file path on the server to which the file will be uploaded
                    let targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + ".png"), data.kind);
                    // resize the file and retreive the new buffer
                    let resizeBuffer = await file.image.resize(buffer, data.extension, "png", parseInt(imageSizeItem.width));
                    // write the file to disk
                    await writeFile(resizeBuffer, targetPath);
                    // get the stats of the newly created file
                    stat = fs.statSync(targetPath);
                    // write the record to the database; if the file already exists, update the record, else create a new one
                    await overwriteIfExists({
                      file_name: fileName,
                      stat: stat,
                      media_path_relative: mediaPathRelative
                    });
                    resolve()
                  })
                }))
                // ----------
                // original file
                // ----------
                // update the file name
                let fileName = data.name;
                // update the absolute file path
                let targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + ".png"), data.kind);
                // write the file to disk
                await writeFile(buffer, targetPath);
                // get the stats of the newly created file
                stat = fs.statSync(targetPath);
                // write the record to the database; if the file already exists, update the record, else create a new one
                await overwriteIfExists({
                  file_name: fileName,
                  stat: stat,
                  media_path_relative: mediaPathRelative,
                  resize: {
                    original: true
                  },
                  version: resizeUuid
                });
                // shared function for handling the file entry into the database
                function overwriteIfExists(options) {
                  return new Promise(async function(resolve, reject) {
                    // check if there is already an entry matching the name and relative path
                    let existingFile = await database.file.data.getByNameAndPath(options.file_name, options.media_path_relative);
                    if (existingFile !== null) {
                      resizeUuid.push(existingFile.uuid)
                      // there is already a record which needs to updated
                      await database.file.data.replace(existingFile.uuid, options.file_name, null, null, options.stat.size, existingFile.config, true, data.user_uuid);
                      resolve();
                    } else {
                      let uuid = shared.uuid.create();
                      resizeUuid.push(uuid)
                      let config = {
                        resize: true,
                        hidden: true
                      };
                      if (typeof options !== "undefined" && "resize" in options && options.resize.original == true) {
                        config.resize = {
                          original: true
                        }
                        config.version = options.version
                        delete config.hidden
                      }
                      // there is no record yet, so a new one is created
                      await database.file.data.create(options.file_name, null, null, data.kind, "file", options.media_path_relative, ".png", options.stat.size, config, true, null, data.user_uuid, uuid);
                      resolve();
                    }
                  })
                }
              } else {
                // update the absolute file path
                let targetPathCustom = file.utility.makePathAbsolute(path.join(mediaPathRelative, data.name + data.extension), data.kind);
                await writeFile(buffer, targetPathCustom);
                // get the stats of the newly created file
                stat = fs.statSync(targetPathCustom);
                // create a record for the file in the database
                await database.file.data.create(data.name, null, null, data.kind, data.type, mediaPathRelative, data.extension, stat.size, true, null, data.user_uuid);
                resolve();
              }
              break;
            case "signin-background":
              // get the relative path in the media directory for the file to be uploaded
              mediaPathRelative = "/" + path.join(data.resource_group, "signin");
              // get the different media sizes defined in the theme from the database
              imageSize = await database.setting.core.image.getSize();
              // process the uploaded file for each size individually
              await Promise.all(imageSize.map(async function(imageSizeItem, index) {
                // construct the file name containing the current size
                let fileName = "background_" + imageSizeItem.name;
                // construct the file path on the server to which the file will be uploaded
                let targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + ".png"), data.kind);
                // resize the file and retreive the new buffer
                let resizeBuffer = await file.image.resize(buffer, data.extension, "png", parseInt(imageSizeItem.width));
                // write the file to disk
                await writeFile(resizeBuffer, targetPath);
                // get the stats of the newly created file
                stat = fs.statSync(targetPath);
                // write the record to the database; if the file already exists, update the record, else create a new one
                await overwriteIfExists();
                // make sure that all sizes where processed and also store the file in the original resolution
                if (index == imageSize.length - 1) {
                  // update the file name
                  fileName = "background_original";
                  // update the absolute file path
                  targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + ".png"), data.kind);
                  // write the file to disk
                  await writeFile(buffer, targetPath);
                  // get the stats of the newly created file
                  stat = fs.statSync(targetPath);
                  // write the record to the database; if the file already exists, update the record, else create a new one
                  await overwriteIfExists({
                    resize: {
                      original: true
                    }
                  });
                }
                // shared function for handling the file entry into the database
                function overwriteIfExists(options) {
                  return new Promise(async function(resolve, reject) {
                    // check if there is already an entry matching the name and relative path
                    let existingFile = await database.file.data.getByNameAndPath(fileName, mediaPathRelative);
                    if (existingFile !== null) {
                      // there is already a record which needs to updated
                      await database.file.data.replace(existingFile.uuid, fileName, null, null, stat.size, existingFile.config, true, data.user_uuid);
                      resolve();
                    } else {
                      let config = {
                        resize: true,
                        hidden: true
                      };
                      if (typeof options !== "undefined" && "resize" in options && options.resize.original == true) {
                        config.resize = {
                          original: true
                        }
                        delete config.hidden
                      }
                      // there is no record yet, so a new one is created
                      await database.file.data.create(fileName, null, null, data.kind, "file", mediaPathRelative, ".png", stat.size, config, true, null, data.user_uuid);
                      resolve();
                    }
                  })
                }
              }))
              break;
            default:
              // get the relative path in the media directory for the file to be uploaded
              mediaPathRelative = file.utility.createMediaPathRelative(data.resource_group, data.resource_uuid, data.media_resource_group);
              // get the different media sizes defined in the theme from the database
              imageSize = await database.setting.core.image.getSize();
              // process the uploaded file for each size individually
              await Promise.all(imageSize.map(async function(imageSizeItem, index) {
                // construct the file name containing the current size
                let fileName = data.media_resource_group + "_" + imageSizeItem.name;
                // construct the file path on the server to which the file will be uploaded
                let targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + ".png"), data.kind);
                // resize the file and retreive the new buffer
                let resizeBuffer = await file.image.resize(buffer, data.extension, "png", parseInt(imageSizeItem.width));
                // write the file to disk
                await writeFile(resizeBuffer, targetPath);
                // get the stats of the newly created file
                stat = fs.statSync(targetPath);
                // write the record to the database; if the file already exists, update the record, else create a new one
                await overwriteIfExists();
                // make sure that all sizes where processed and also store the file in the original resolution
                if (index == imageSize.length - 1) {
                  // update the file name
                  fileName = data.media_resource_group;
                  // update the absolute file path
                  targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + ".png"), data.kind);
                  // write the file to disk
                  await writeFile(buffer, targetPath);
                  // get the stats of the newly created file
                  stat = fs.statSync(targetPath);
                  // write the record to the database; if the file already exists, update the record, else create a new one
                  await overwriteIfExists({
                    resize: {
                      original: true
                    }
                  });
                }
                // shared function for handling the file entry into the database
                function overwriteIfExists(options) {
                  return new Promise(async function(resolve, reject) {
                    // check if there is already an entry matching the name and relative path
                    let existingFile = await database.file.data.getByNameAndPath(fileName, mediaPathRelative);
                    if (existingFile !== null) {
                      // there is already a record which needs to updated
                      await database.file.data.replace(existingFile.uuid, fileName, null, null, stat.size, existingFile.config, true, data.user_uuid);
                      resolve();
                    } else {
                      let config = {
                        resize: true,
                        hidden: true
                      };
                      if (typeof options !== "undefined" && "resize" in options && options.resize.original == true) {
                        config.resize = {
                          original: true
                        }
                        delete config.hidden
                      }
                      // there is no record yet, so a new one is created
                      await database.file.data.create(fileName, null, null, data.kind, "file", mediaPathRelative, ".png", stat.size, config, true, null, data.user_uuid);
                      resolve();
                    }
                  })
                }
              }))
              break;
          }
          resolve();
          break;
        // ----------
        // file of kind "theme"
        // ----------
        case "theme":
          try {
            await file.theme.validate(buffer);
          } catch(error) {
            throw error
          }
          // await database.file.data.create()
          targetPath = file.utility.makePathAbsolute("test" + ".zip", data.kind);
          resolve();
          break;
        // ----------
        // file of kind "backup"
        // ----------
        case "backup":
          let targetPathBackup = file.utility.makePathAbsolute(path.join(data.path, data.name + data.extension), data.kind);
          // write the file to disk
          await writeFile(buffer, targetPathBackup);
          // get the stats of the newly created file
          stat = fs.statSync(targetPathBackup);
          // create a record for the file in the database
          await database.file.data.create(data.name, data.display_name, null, data.kind, data.type, data.path, data.extension, stat.size, true, null, data.user_uuid);
          resolve();
          break;
      }
    } catch(error) {
      reject(error)
    }
  })
}

function writeFile(buffer, targetPath) {
  return new Promise(function(resolve, reject) {
    try {
      // get the target directory
      let targetDirectory = path.dirname(targetPath);
      // check if it already exists
      if (fs.existsSync(targetDirectory) == false) {
        // if not, create it recursively
        fs.mkdirSync(targetDirectory, {
          recursive: true
        })
      }
      let writestream = fs.createWriteStream(targetPath);
      writestream.write(buffer);
      writestream.end();
      writestream.on("finish", function() {
        resolve();
      })
    } catch(error) {
      reject(error)
    }
  })
}

module.exports = {
  create: create,
  indexFiles: indexFiles,
  move: move,
  read: read,
  remove: remove,
  rename: rename,
  upload: upload,
  writeFile: writeFile
}
