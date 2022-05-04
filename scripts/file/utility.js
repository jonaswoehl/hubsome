const config = require("../../config.js");
const path = require("path");

let filePathName = path.join(config.app.root, config.app.file.path, config.app.file.directory);

function createMediaPathRelative(resourceGroup, resourceUuid, mediaResourceGroup) {
  return "/" + path.join(resourceGroup, resourceUuid, mediaResourceGroup)
}

function createPathRelative(fileData) {
  let pathRelative;
  if (fileData.path == "/") {
    pathRelative = fileData.path + fileData.name;
  } else {
    pathRelative = fileData.path + "/" + fileData.name;
  };
  if (fileData.type == "file") {
    pathRelative += fileData.extension;
  };
  return pathRelative;
}

// create an overview of all items (files and directorys) of a given path
function createPathTree(pathName) {
  let stat = fs.statSync(pathName);
  let pathTree = {};
  let relativePathName = "/";
  // cut the root path from the path name so only the relative path is resolved
  if (pathName != filePathName) {
    relativePathName = pathName.replace(filePathName, "");
  }
  // evaluate if the path is a directory
  if (stat.isDirectory()) {
    // information for directorys
    pathTree.type = "directory";
    pathTree.extension = null;
    pathTree.content = fs.readdirSync(pathName).map(function(subpathName) {
      return createPathTree(path.join(pathName, subpathName))
    });
  } else {
    // information for files
    pathTree.type = "file";
    pathTree.extension = path.extname(pathName);
  };
  // information for both file and directory
  pathTree.path = path.dirname(relativePathName);
  pathTree.name = path.basename(pathName);
  pathTree.information = {
    size: stat.size,
    created_at: stat.birthtime,
    updated_at: stat.mtime
  };
  return pathTree
}

// convert a relative file path into an absolut one
// necessary for fs operations
function makePathAbsolute(pathRelative, resourceGroup) {
  switch (resourceGroup) {
    case "file":
      // path is from a file of type "file" (user managable in the backend)
      return path.join(config.app.root, config.app.file.path, config.app.file.directory, pathRelative);
      break;
    case "media":
      // path is from a file of type "media" (not user managable in the backend)
      return path.join(config.app.root, config.app.media.path, config.app.media.directory, pathRelative);
      break;
    case "theme":
      return path.join(config.app.root, config.app.theme.path, config.app.theme.directory);
      break;
    case "backup":
      return path.join(config.app.root, config.app.backup.path, config.app.backup.directory, pathRelative);
      break;
  }
}

module.exports = {
  createMediaPathRelative: createMediaPathRelative,
  createPathRelative: createPathRelative,
  createPathTree: createPathTree,
  makePathAbsolute: makePathAbsolute
}
