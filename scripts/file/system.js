import fs from "fs";
import path from "path";
// custom modules
import * as config from "../../config.js";
// import * as fileDatabase from "../database/file/index.js";
// import * as settingDatabase from "../database/setting/index.js";
// import * as themeDatabase from "../database/theme/index.js";
// const database = {
//   file: fileDatabase,
//   setting: settingDatabase,
//   theme: themeDatabase
// };
import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import * as archive from "./archive.js";
import * as image from "./image.js";
import * as theme from "./theme.js";
import * as utility from "./utility.js";
const file = {
    archive: archive,
    image: image,
    theme: theme,
    utility: utility
}

const filePathName = path.join(config.app.root, config.app.file.path, config.app.file.directory);
const mediaPathName = path.join(config.app.root, config.app.media.path, config.app.media.directory);
const themePathName = path.join(config.app.root, config.app.theme.path, config.app.theme.directory);

// define the file types of the uploaded file that thumbnails can be generated for
const thumbnailSupportedExtensions = [".jpg", ".jpeg", ".png", ".gif", ".tiff", ".pdf"];
const thumbnailFormat = [".png", ".webp"];

// index all user uploadable and managable files
// content/files
function indexFiles() {
    return new Promise(async function (resolve, reject) {
        let filePathTree = file.utility.createPathTree(filePathName);
        // clear all records in the table associated with the file resource_group
        await database.file.all.clearByResourceGroup("file");
        // iterate over all items and their subdirectorys
        filePathTree.content.forEach(async function (filePathItem, index) {
            await databaseInsert(filePathItem);
            // make sure all items have been processed before resolving the promise
            if (index == filePathTree.content.length - 1) {
                resolve();
            }
        })
        async function databaseInsert(filePathItem) {
            await database.file.data.create(filePathItem.name, null, null, "file", filePathItem.type, filePathItem.path, filePathItem.extension, filePathItem.information.size, null, true, filePathItem.information.created_at, "index");
            if (filePathItem.type == "directory" && filePathItem.content.length > 0) {
                filePathItem.content.map(async function (item) {
                    databaseInsert(item)
                })
            }
        }
    })
}

function create(name, kind, type, relativePath, resource, resourceUuid, userUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            let stat;
            let targetPath;
            let mediaPathRelative;
            switch (kind) {
                case "file":
                    if (type == "directory") {
                        mediaPathRelative = relativePath;
                        targetPath = path.join(filePathName, mediaPathRelative, name);
                    }
                    break;
                case "media":
                    if (type == "directory") {
                        mediaPathRelative = file.utility.createMediaPathRelative(resource, resourceUuid, "custom") + (relativePath !== "/" ? relativePath : "")
                        targetPath = path.join(mediaPathName, mediaPathRelative, name);
                    }
                    break;
            }
            if (fs.existsSync(targetPath) == false) {
                // if not, create it recursively
                fs.mkdirSync(targetPath, {
                    recursive: true
                })
            } else {
                throw "already exists"
            }
            stat = fs.statSync(targetPath);
            await database.file.data.create(name, null, null, kind, type, mediaPathRelative, null, stat.size, null, true, null, userUuid);
            resolve()
        } catch (error) {
            reject(error)
        }
    })
}

function move(itemUuid, targetUuid, resourceGroup) {
    return new Promise(async function (resolve, reject) {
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
        } catch (error) {
            reject(error);
        }
    })
}

function read(fileUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            let fileData = await database.file.data.get(fileUuid);
            let pathRelative = file.utility.createPathRelative(fileData);
            let buffer = fs.readFileSync(file.utility.makePathAbsolute(pathRelative, fileData.kind));
            resolve({
                buffer: buffer,
                name: fileData.name,
                extension: fileData.extension
            })
        } catch (error) {
            reject(error)
        }
    })
}

function remove(fileUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            let fileData = await database.file.data.get(fileUuid);
            // evaluate wether there are versions linked to the file that need to be removed, too
            if (fileData.config !== null && "version" in fileData.config) {
                if (fileData.config.version.length > 0) {
                    // delete all versions
                    await Promise.all(fileData.config.version.map(async function (versionItemUuid) {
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
                return new Promise(async function (resolve, reject) {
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
        } catch (error) {
            reject(error)
        }
    })
}

function rename(fileUuid, nameNew) {
    return new Promise(async function (resolve, reject) {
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
        } catch (error) {
            reject()
        }
    })
}

function upload(buffer, data) {
    return new Promise(async function (resolve, reject) {
        try {
            let imageSize;
            let stat;
            let fileName;
            let targetPath;
            let mediaPathRelative;
            // let resizeUuid = {};
            let resizeUuid = [];
            // evaluate the kind of file ("file", "media", "theme", ...) and handle them differently
            switch (data.kind) {
                // ----------
                // file of kind "file"
                // ----------
                case "file":
                    targetPath = file.utility.makePathAbsolute(path.join(data.path, data.name + data.extension), data.kind);
                    // write the file to disk
                    await writeFile(buffer, targetPath);
                    // get the stats of the newly created file
                    stat = fs.statSync(targetPath);
                    // create a record for the file in the database
                    await database.file.data.create(data.name, null, null, data.kind, data.type, data.path, data.extension, stat.size, null, true, null, data.user_uuid);
                    // -----
                    // thumbnail
                    // -----
                    // function for checking if the upload file type is valid for thumbnail conversion
                    function thumbnailSupported(thumbnailExtension) {
                        // make sure that all cases are processed, e.g. .JPG instead of .jpg
                        return data.extension.toLowerCase() == thumbnailExtension
                    }
                    // check if a thumbnail can be generated
                    if (thumbnailSupportedExtensions.some(thumbnailSupported)) {
                        // check if there is already an entry matching the name and relative path
                        const createdFile = await database.file.data.getByNameExtensionAndPath(data.name, data.extension, data.path);
                        // get the relative path in the media directory for the file to be uploaded
                        mediaPathRelative = file.utility.createMediaPathRelative("file", createdFile.uuid, "thumbnail");
                        imageSize = await database.setting.core.image.getSize();
                        await Promise.all(imageSize.map(async function (imageSizeItem, index) {
                            let fileName = "thumbnail";
                            let width = 250;
                            if (index !== imageSize.length - 1) {
                                fileName += ("_" + imageSizeItem.name);
                                width = parseInt(imageSizeItem.width)
                            }
                            await Promise.all(thumbnailFormat.map(async function (thumbnailFormatItem) {
                                const thumbnailBuffer = await file.image.resize(buffer, data.extension, thumbnailFormatItem, width);
                                const thumbnailPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + thumbnailFormatItem), "media")
                                await writeFile(thumbnailBuffer, thumbnailPath);
                                stat = fs.statSync(thumbnailPath);
                                await database.file.data.create(fileName, null, null, "media", "file", mediaPathRelative, thumbnailFormatItem, stat.size, null, true, new Date.now(), "core")
                            }));
                        }))
                    }
                    break;
                // ----------
                // file of kind "media"
                // ----------
                case "media":
                    switch (data.media_resource_group) {
                        // ----------
                        // media of kind "favicon"
                        // ----------
                        case "favicon":
                            // get the relative path in the media directory for the file to be uploaded
                            mediaPathRelative = "/" + path.join(data.resource_group, data.media_resource_group);
                            // update the absolute file path
                            targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, "favicon.png"), data.kind);
                            // resize the file and retreive the new buffer
                            let faviconBuffer = await file.image.createFavicon(buffer, 32);
                            await writeFile(faviconBuffer, targetPath);
                            // get the stats of the newly created file
                            stat = fs.statSync(targetPath);
                            break;
                        case "custom":
                            // get the relative path in the media directory for the file to be uploaded
                            mediaPathRelative = file.utility.createMediaPathRelative(data.resource_group, data.resource_uuid, "custom") + (data.path !== "/" ? data.path : "");
                            // ----------
                            // automatic image resizing
                            // ----------
                            if (data.resize == true) {
                                // get the different media sizes defined in the theme from the database
                                imageSize = await database.setting.core.image.getSize();
                                // ----------
                                // resized files
                                // ----------
                                for (const thumbnailFormatItem of thumbnailFormat) {
                                    // resizeUuid[thumbnailFormatItem] = [];
                                    await Promise.all(imageSize.map(async function (imageSizeItem) {
                                        // construct the file name containing the current size
                                        let fileName = data.name + "_" + imageSizeItem.name;
                                        // construct the file path on the server to which the file will be uploaded
                                        let targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + thumbnailFormatItem), data.kind);
                                        // resize the file and retreive the new buffer
                                        let resizeBuffer = await file.image.resize(buffer, data.extension, thumbnailFormatItem, parseInt(imageSizeItem.width));
                                        // write the file to disk
                                        await writeFile(resizeBuffer, targetPath);
                                        // get the stats of the newly created file
                                        stat = fs.statSync(targetPath);
                                        // write the record to the database; if the file already exists, update the record, else create a new one
                                        await overwriteIfExists({
                                            file_name: fileName,
                                            extension: thumbnailFormatItem,
                                            stat: stat,
                                            media_path_relative: mediaPathRelative
                                        });
                                    }))
                                }

                                // ----------
                                // original file
                                // ----------
                                // update the file name
                                fileName = data.name;
                                await Promise.all(thumbnailFormat.map(async function (thumbnailFormatItem) {
                                    // update the absolute file path
                                    targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + thumbnailFormatItem), data.kind);
                                    // write the file to disk
                                    await writeFile(buffer, targetPath);
                                    // get the stats of the newly created file
                                    stat = fs.statSync(targetPath);
                                    // write the record to the database; if the file already exists, update the record, else create a new one
                                    await overwriteIfExists({
                                        file_name: fileName,
                                        extension: thumbnailFormatItem,
                                        stat: stat,
                                        media_path_relative: mediaPathRelative,
                                        resize: {
                                            original: thumbnailFormatItem == ".webp" ? true : false
                                        }
                                    });
                                }))
                            } else {
                                // update the absolute file path
                                targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, data.name + data.extension), data.kind);
                                await writeFile(buffer, targetPath);
                                // get the stats of the newly created file
                                stat = fs.statSync(targetPath);
                                const fileUuid = shared.uuid.create();
                                // create a record for the file in the database
                                await database.file.data.create(data.name, null, null, data.kind, data.type, mediaPathRelative, data.extension, stat.size, null, true, stat.ctime, data.user_uuid, fileUuid);
                                await database[`${data.resource_group}HasResource`].file.create(fileUuid, data.resource_uuid);
                            }
                            break;
                        case "signin-background":
                            // get the relative path in the media directory for the file to be uploaded
                            mediaPathRelative = "/" + path.join(data.resource_group, "signin");
                            // get the different media sizes defined in the theme from the database
                            imageSize = await database.setting.core.image.getSize();
                            for (const thumbnailFormatItem of thumbnailFormat) {
                                // resizeUuid[thumbnailFormatItem] = [];
                                // process the uploaded file for each size individually
                                await Promise.all(imageSize.map(async function (imageSizeItem) {
                                    // construct the file name containing the current size
                                    let fileName = "background_" + imageSizeItem.name;
                                    // construct the file path on the server to which the file will be uploaded
                                    let targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + thumbnailFormatItem), data.kind);
                                    // resize the file and retreive the new buffer
                                    let resizeBuffer = await file.image.resize(buffer, data.extension, thumbnailFormatItem, parseInt(imageSizeItem.width));
                                    // write the file to disk
                                    await writeFile(resizeBuffer, targetPath);
                                    // get the stats of the newly created file
                                    stat = fs.statSync(targetPath);
                                    // write the record to the database; if the file already exists, update the record, else create a new one
                                    await overwriteIfExists({
                                        file_name: fileName,
                                        extension: thumbnailFormatItem,
                                        stat: stat,
                                        media_path_relative: mediaPathRelative
                                    });
                                }))
                            }
                            // ----------
                            // original file
                            // ----------
                            // update the file name
                            fileName = "background_original";
                            await Promise.all(thumbnailFormat.map(async function (thumbnailFormatItem) {
                                // update the absolute file path
                                targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + thumbnailFormatItem), data.kind);
                                // write the file to disk
                                await writeFile(buffer, targetPath);
                                // get the stats of the newly created file
                                stat = fs.statSync(targetPath);
                                // write the record to the database; if the file already exists, update the record, else create a new one
                                await overwriteIfExists({
                                    file_name: fileName,
                                    extension: thumbnailFormatItem,
                                    stat: stat,
                                    media_path_relative: mediaPathRelative,
                                    resize: {
                                        original: true
                                    }
                                });
                            }));
                            break;
                        default:
                            // get the relative path in the media directory for the file to be uploaded
                            mediaPathRelative = file.utility.createMediaPathRelative(data.resource_group, data.resource_uuid, data.media_resource_group);
                            // get the different media sizes defined in the theme from the database
                            imageSize = await database.setting.core.image.getSize();
                            for (const thumbnailFormatItem of thumbnailFormat) {
                                // resizeUuid[thumbnailFormatItem] = [];
                                // process the uploaded file for each size individually
                                await Promise.all(imageSize.map(async function (imageSizeItem) {
                                    // construct the file name containing the current size
                                    let fileName = data.media_resource_group + "_" + imageSizeItem.name;
                                    // construct the file path on the server to which the file will be uploaded
                                    let targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + thumbnailFormatItem), data.kind);
                                    // resize the file and retreive the new buffer
                                    let resizeBuffer = await file.image.resize(buffer, data.extension, thumbnailFormatItem, parseInt(imageSizeItem.width));
                                    // write the file to disk
                                    await writeFile(resizeBuffer, targetPath);
                                    // get the stats of the newly created file
                                    stat = fs.statSync(targetPath);
                                    // write the record to the database; if the file already exists, update the record, else create a new one
                                    await overwriteIfExists({
                                        file_name: fileName,
                                        extension: thumbnailFormatItem,
                                        stat: stat,
                                        media_path_relative: mediaPathRelative
                                    });
                                }))
                            }
                            // ----------
                            // original file
                            // ----------
                            // update the file name
                            fileName = data.media_resource_group;
                            await Promise.all(thumbnailFormat.map(async function (thumbnailFormatItem) {
                                // update the absolute file path
                                targetPath = file.utility.makePathAbsolute(path.join(mediaPathRelative, fileName + thumbnailFormatItem), data.kind);
                                // write the file to disk
                                await writeFile(buffer, targetPath);
                                // get the stats of the newly created file
                                stat = fs.statSync(targetPath);
                                // write the record to the database; if the file already exists, update the record, else create a new one
                                await overwriteIfExists({
                                    file_name: fileName,
                                    extension: thumbnailFormatItem,
                                    stat: stat,
                                    media_path_relative: mediaPathRelative,
                                    resize: {
                                        original: true
                                    }
                                });
                            }))
                            break;
                    }
                    break;
                // ----------
                // file of kind "theme"
                // ----------
                case "theme":
                    await file.theme.validate(buffer);
                    let themeConfig = await file.theme.getConfig(buffer);
                    targetPathExtract = file.utility.makePathAbsolute(data.name, data.kind)
                    await file.archive.extract(buffer, targetPathExtract)
                    stat = fs.statSync(targetPathExtract);
                    let fileUuid = shared.uuid.create();
                    await database.file.data.create(data.name, themeConfig.information.name, null, data.kind, "directory", "/", null, stat.size, null, false, null, data.user_uuid, fileUuid);
                    await database.theme.data.create({
                        file_uuid: fileUuid,
                        name: themeConfig.information.name,
                        version: themeConfig.information.version,
                        description: themeConfig.information.description,
                        author: themeConfig.information.author,
                        license: themeConfig.information.license,
                        config: themeConfig.setting,
                        active: true,
                        user_uuid: data.user_uuid
                    })
                    break;
                // ----------
                // file of kind "backup"
                // ----------
                case "backup":
                    targetPath = file.utility.makePathAbsolute(path.join(data.path, data.name + data.extension), data.kind);
                    // write the file to disk
                    await writeFile(buffer, targetPath);
                    // get the stats of the newly created file
                    stat = fs.statSync(targetPath);
                    // create a record for the file in the database
                    await database.file.data.create(data.name, data.display_name, null, data.kind, data.type, data.path, data.extension, stat.size, null, true, null, data.user_uuid);
                    break;
            }
            // shared function for handling the file entry into the database
            function overwriteIfExists(options) {
                return new Promise(async function (resolve, reject) {
                    // check if there is already an entry matching the name and relative path
                    let existingFile = await database.file.data.getByNameExtensionAndPath(options.file_name, options.media_path_relative);
                    if (existingFile !== null) {
                        // there is already a record which needs to updated
                        await database.file.data.replace(existingFile.uuid, options.file_name, null, null, options.stat.size, existingFile.config, true, data.user_uuid);
                    } else {
                        const uuid = shared.uuid.create();
                        // resizeUuid[options.extension].push(uuid);
                        resizeUuid.push(uuid)
                        let config = {
                            resize: {
                                version: true
                            },
                            hidden: true
                        };
                        if ("resize" in options && options.resize.original == true) {
                            config.resize = {
                                original: true
                            }
                            // config.version = resizeUuid[options.extension]
                            config.version = resizeUuid;
                            delete config.hidden
                        }
                        // there is no record yet, so a new one is created
                        await database.file.data.create(options.file_name, null, null, data.kind, "file", options.media_path_relative, options.extension, options.stat.size, config, true, options.stat.ctime, data.user_uuid, uuid);
                    }
                    resolve();
                })
            }
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function writeFile(buffer, targetPath) {
    return new Promise(function (resolve, reject) {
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
            const writestream = fs.createWriteStream(targetPath);
            writestream.write(buffer);
            writestream.end();
            writestream.on("finish", function () {
                resolve();
            })
            writestream.on("error", function(error) {
                throw error
            })
        } catch (error) {
            reject(error)
        }
    })
}

export { create, indexFiles, move, read, remove, rename, upload, writeFile, thumbnailSupportedExtensions };