// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function get(userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT config FROM user WHERE uuid=?",
      values: [userUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.parse(results[0].config));
      }
    })
  })
}

function updateConfig(userUuid, config) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE user SET config=? WHERE uuid=?",
      values: [JSON.stringify(config), userUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateEditorSidebarVisible(userUuid, visible) {
  return new Promise(async function(resolve, reject) {
    let config = await get(userUuid);
    if ("editor" in config) {
      config.editor.sidebar.visible = visible;
    } else {
      config.editor = {
        sidebar: {}
      };
      config.editor.sidebar.visible = visible;
    }
    await updateConfig(userUuid, config);
    resolve();
  })
}

function updateFileListLayout(userUuid, layout) {
  return new Promise(async function(resolve, reject) {
    let config = await get(userUuid);
    config.file.list.layout = layout;
    await updateConfig(userUuid, config);
    resolve();
  })
}

function updateNavigationVisibility(userUuid, visible) {
  return new Promise(async function(resolve, reject) {
    let config = await get(userUuid);
    config.navigation.visible = visible;
    await updateConfig(userUuid, config);
    resolve();
  })
}

module.exports = {
  get: get,
  updateEditorSidebarVisible: updateEditorSidebarVisible,
  updateFileListLayout: updateFileListLayout,
  updateNavigationVisibility: updateNavigationVisibility
}
