// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

class Init {
  constructor() {
    this.dashboard = {
      chart: {
        main: {
          api: {
            request: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            }
          },
          business: {
            create: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            }
          },
          member: {
            create: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            },
            signin: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            }
          },
          file: {
            download: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            },
            upload: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            }
          },
          page: {
            view: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            }
          },
          share: {
            create: {
              visible: true,
              color: {
                background: "#3B5998"
              }
            },
            view: {
              visible: true,
              color: {
                background: "#3B5998"
              }
            }
          },
          user: {
            create: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            },
            signin: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            }
          },
          site: {
            view: {
              visible: true,
              color: {
                background: "#ffffff"
              }
            }
          }
        }
      }
    };
    this.editor = {
      sidebar: {
        visible: true
      }
    };
    this.file = {
      list: {
        layout: "list"
      }
    };
    this.navigation = {
      visible: true,
      category: {
        site: {
          visible: true
        },
        profile: {
          visible: true
        }
      }
    }
  }
}

function get(userUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT config FROM user WHERE uuid=?",
      values: [userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let config = results[0].config;
        if (config == null || config == "") {
          await updateConfig(userUuid, new Init());
          config = new Init();
        } else {
          config = JSON.parse(results[0].config)
        };
        resolve(config);
      }
    })
  })
}

function updateConfig(userUuid, config) {
  return new Promise(function(resolve, reject) {
    connection.query({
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

function updateDashboardChartMainVisibility(userUuid, resource) {
  return new Promise(async function(resolve, reject) {
    let config = await get(userUuid);
    const configBlueprint = new Init();
    if ("dashboard" in config) {
      for (let resourceItem in resource) {
        if (resourceItem in configBlueprint.dashboard.chart.main) {
          for (let resourceEvent in resource[resourceItem]) {
            config.dashboard.chart.main[resourceItem][resourceEvent].visible = resource[resourceItem][resourceEvent].visible;
            config.dashboard.chart.main[resourceItem][resourceEvent].color.background = resource[resourceItem][resourceEvent].color.background !== null ? resource[resourceItem][resourceEvent].color.background.toUpperCase() : configBlueprint.dashboard.chart.main[resourceItem][resourceEvent].color.background.toUpperCase();
          }
        }
      }
    }
    await updateConfig(userUuid, config)
    resolve()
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

export {Init, get, updateDashboardChartMainVisibility, updateEditorSidebarVisible, updateFileListLayout, updateNavigationVisibility}