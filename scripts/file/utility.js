const config = require("../../config.js");
const path = require("path");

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

// convert a relative file path into an absolut one
// necessary for fs operations
function makePathAbsolute(pathRelative, resourceGroup) {
  switch (resourceGroup) {
    case "file":
      // path is from a file of type "file" (user managable in the backend)
      return path.join(config.app.root, config.app.file.path, config.app.file.directory, pathRelative)
      break;
    case "media":
      // path is from a file of type "media" (not user managable in the backend)
      return path.join(config.app.root, config.app.media.path, config.app.media.directory, pathRelative)
      break;
    case "theme":
      return path.join(config.app.root, config.app.theme.path, config.app.theme.directory)
      break;
  }
}

module.exports = {
  createMediaPathRelative: createMediaPathRelative,
  createPathRelative: createPathRelative,
  makePathAbsolute: makePathAbsolute
}
