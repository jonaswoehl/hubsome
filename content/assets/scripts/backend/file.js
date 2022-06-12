// ----------
// keyboard shortcuts
// ----------
document.addEventListener("keydown", function(event) {
  // toggle upload overlay
  if (event.altKey && event.keyCode == 85) {
    event.preventDefault();
    toggleFileUpload.click();
  }
  // toggle new folder overlay
  // toggle upload overlay
  if (event.altKey && event.keyCode == 78) {
    event.preventDefault();
    toggleDirectoryCreate.click();
  }
})

function toggleSidebar(fileBrowserItem, fileUuid) {
  let sidebar = fileBrowserItem.querySelector(".file-sidebar");
  let sidebarBody = sidebar.querySelector(".file-sidebar_body");
  let fileListRow = fileBrowserItem.querySelectorAll(".file-list-row");
  let fileListRowItem = fileBrowserItem.querySelector('.file-list-row[data-uuid="' + fileUuid + '"]');
  if (sidebar.dataset.visible == "false") {
    sidebar.dataset.uuid = fileListRowItem.dataset.uuid;
    sidebar.dataset.type = fileListRowItem.dataset.type;
    fileListRowItem.dataset.select = "true";
    socket.emit("backend/render/file/sidebar", {
      uuid: fileListRowItem.dataset.uuid,
      type: fileListRowItem.dataset.type
    });
  } else {
    sidebarBody.classList.toggle("transparent");
    sidebarBody.addEventListener("transitionend", hidesidebarBody);
    fileListRowItem.dataset.select = "false";
  }
  fileListRow.forEach(function(item) {
    if (item.dataset.uuid !== sidebar.dataset.uuid) {
      item.classList.toggle("defocus");
    }
  })
  // generic function for showing the content of the file browser sidebar
  function showsidebarBody() {
    sidebarBody = sidebar.querySelector(".file-sidebar_body");
    sidebarBody.classList.toggle("transparent");
    sidebar.removeEventListener("transitionend", showsidebarBody);
    sidebar.dataset.visible = "true";
  }
  // generic function for hiding the content of the file browser sidebar
  function hidesidebarBody() {
    sidebarBody = sidebar.querySelector(".file-sidebar_body");
    sidebar.classList.toggle("file-sidebar-hidden");
    sidebarBody.removeEventListener("transitionend", hidesidebarBody);
    sidebar.dataset.visible = "false";
  }
  // wait for the rendered html content of the sidebar emitted by the server
  socket.on("backend/render/file/sidebar", function(data) {
    if (data.status == "success") {
      // replace the content in the sidebar with the newly rendered one
      sidebar.innerHTML = data.html;
      // restore the functionality for custom input elements since that is usually done on site load
      let multiSelect = sidebar.querySelectorAll(".multi-select");
      multiSelect.forEach(function(multiSelectItem) {
        addMultiSelectEventlistener(multiSelectItem);
      })
      let toggle = sidebar.querySelectorAll(".toggle");
      toggle.forEach(function(toggleItem) {
        addToggleEventlistener(toggleItem);
      })
      // recreate the functionality for the action icons
      addFileDeleteEventListener(sidebar);
      addFileDownloadEventListener(sidebar);
      addFileShareEventListener(sidebar);
      sidebar.classList.toggle("file-sidebar-hidden");
      // show the sidebar when the data inside was updated
      sidebar.addEventListener("transitionend", showsidebarBody);
    }
  })
}


// get all file browsers in the document in case of there are multiple ones
let fileBrowser = document.querySelectorAll(".file-browser");
try {
  fileBrowser.forEach(function(fileBrowserItem) {
    // --------------------
    // layout toggle configuration
    // --------------------
    let fileList = fileBrowserItem.querySelector(".file-list");
    let fileListLayoutToggleActive = fileBrowserItem.querySelector('.file-list-layout-toggle .file-list-icon[data-active="true"]');
    fileList.dataset.layout = fileListLayoutToggleActive.dataset.layout;
    let fileListLayoutToggle = fileBrowserItem.querySelectorAll(".file-list-layout-toggle .file-list-icon");
    fileListLayoutToggle.forEach(function(fileListLayoutToggleItem) {
      fileListLayoutToggleItem.addEventListener("click", function() {
        let clickedToggle = this;
        fileList.dataset.layout = clickedToggle.dataset.layout;
        clickedToggle.dataset.active = "true";
        fileListLayoutToggle.forEach(function(item) {
          if (item !== clickedToggle) {
            item.dataset.active = "false"
          }
        })
        socket.emit("backend/user/config/file/list", {
          user_uuid: userUuid,
          layout: clickedToggle.dataset.layout
        })
      })
    })
    // --------------------
    // drang and drop configuration
    // --------------------
    // directories
    let directory = fileBrowserItem.querySelectorAll('.file-list-row[data-type="directory"]');
    directory.forEach(function(directoryItem) {
      makeFileListItemDraggable(directoryItem);
      makeFileListItemDroppable(directoryItem);
    })
    // files
    let file = fileBrowserItem.querySelectorAll('.file-list-row[data-type="file"]');
    file.forEach(function(fileItem) {
      makeFileListItemDraggable(fileItem);
    })
    // path navigator at the top
    let subPath = fileBrowserItem.querySelectorAll('.file-list-path_subpath[data-type="directory"]');
    subPath.forEach(function(subPathItem) {
      makeFileListItemDroppable(subPathItem);
    })

    // ----------
    // enable drag functionality for file list items
    // ----------
    function makeFileListItemDraggable(fileListItem) {
      fileListItem.draggable = "true";
      fileListItem.addEventListener("dragstart", function() {
        fileListDragElement = event.target;
      })
    }
    // ----------
    // enable drop functionality for file list items
    // ----------
    function makeFileListItemDroppable(fileListItem) {
      // highlight the potential dropzone when it is hovered
      fileListItem.addEventListener("dragenter", toggleDropIndicator);
      // hide the dropzone after it is left and nothing was dropped
      fileListItem.addEventListener("dragleave", toggleDropIndicator);
      fileListItem.addEventListener("dragover", function(event) {
        // prevent the default behavior for making a custom solution possible
        event.preventDefault();
      })
      fileListItem.addEventListener("drop", function(event) {
        // prevent the default behavior for making a custom solution possible
        event.preventDefault();
        // get each source and target uuid
        let itemUuid;
        // handle each dragging of the anchor in the list and from the sidebar toggle
        if (fileListDragElement.dataset.uuid) {
          // dragged from the sidebar toggle
          itemUuid = fileListDragElement.dataset.uuid;
        } else {
          // dragged from the anchor
          itemUuid = fileListDragElement.parentNode.dataset.uuid;
        }
        let targetUuid = fileListItem.dataset.uuid;
        socket.emit("backend/file/move", {
          item_uuid: itemUuid,
          target_uuid: targetUuid
        })
        // hide the drop indicator again
        toggleDropIndicator();
      })
      // display the dropzone when its hovered with the drag element
      function toggleDropIndicator() {
        fileListItem.classList.toggle("file-list-row_drop-indicator")
      }
    }
    // --------------------------------------------------
    // sidebar
    // --------------------------------------------------
    // --------------------
    // sidebar toggle
    // --------------------
    let sidebar = fileBrowserItem.querySelector(".file-sidebar");
    let fileListRow = fileBrowserItem.querySelectorAll(".file-list-row");
    try {
      fileListRow.forEach(function(fileListRowItem) {
        let sidebarToggle = fileListRowItem.querySelector(".file-list-column_sidebar-toggle");
        sidebarToggle.addEventListener("click", function() {
          toggleSidebar(fileBrowserItem, fileListRowItem.dataset.uuid);
        })
      })
    } catch(error) {
      console.log(error)
    }


    // --------------------
    // file edit
    // --------------------
    let formFileEdit = sidebar;
    try {
      formFileEdit.addEventListener("submit", function(event) {
        event.preventDefault();
        // collect all data to be transmitted
        let fileUuid = formFileEdit.dataset.uuid;
        let name = formFileEdit.querySelector('input[name="name"]').value;
        let displayName = formFileEdit.querySelector('input[name="display-name"]').value;
        let description = formFileEdit.querySelector('textarea[name="description"]').value;
        let advisor = [];
        formFileEdit.querySelectorAll("#multi-select_results-advisor .multi-select_result").forEach(function(item) {
          advisor.push(item.dataset.uuid)
        });
        let membership = [];
        formFileEdit.querySelectorAll("#multi-select_results-membership .multi-select_result").forEach(function(item) {
          membership.push(item.dataset.uuid)
        });
        let tag = [];
        formFileEdit.querySelectorAll("#multi-select_results-tag .multi-select_result").forEach(function(item) {
          tag.push(item.dataset.uuid)
        });
        let active = (formFileEdit.querySelector('.toggle[data-resource="file"][data-attribute="active"]').dataset.active === "true");
        socket.emit("backend/file/update", {
          batch: false,
          user_uuid: userUuid,
          file_uuid: fileUuid,
          name: name,
          display_name: displayName,
          description: description,
          advisor: advisor,
          membership: membership,
          tag: tag,
          active: active
        })
      })
      socket.on("backend/file/update", function(data) {
        socketStatusOverlay(data);
      })
    } catch(error) {
      console.log(error)
    }

  })
} catch(error) {
  console.log(error)
}

let fileListDragElement;

socket.on("backend/file/move", function(data) {
  socketStatusOverlay(data);
})
// --------------------
// file delete
// --------------------
let formFileDelete = document.querySelector(".form-file_delete");
try {
  formFileDelete.addEventListener("submit", function(event) {
    event.preventDefault();
    let fileUuid = formFileDelete.dataset.uuid;
    socket.emit("backend/file/remove", {
      batch: false,
      file_uuid: fileUuid
    });
  })
} catch(error) {
  console.log(error)
}


// needs to be called on every sidebar toggle since the html inside is re-rendered
function addFileDeleteEventListener(formFileEdit) {
  let fileDeleteIcon = formFileEdit.querySelector(".file-sidebar-icon_delete");
  let fileDeleteOverlay = document.querySelector(".overlay-file_delete");
  fileDeleteIcon.addEventListener("click", function() {
    formFileDelete.dataset.uuid = formFileEdit.dataset.uuid;
    socket.emit("backend/render/file/list", [formFileEdit.dataset.uuid]);
    socket.on("backend/render/file/list", function(data) {
      let resourceList = formFileDelete.querySelector(".overlay-file_resource-list");
      if (data.status == "success") {
        resourceList.innerHTML = data.html;
        displayOverlay(fileDeleteOverlay);
        // stop listening to the socket again since it is shared with other overlays
        socket.off("backend/render/file/list");
      }
    })
  });
}
// --------------------
// file download
// --------------------
function addFileDownloadEventListener(formFileEdit) {
  let fileDownloadIcon = formFileEdit.querySelector(".file-sidebar-icon_download");
  fileDownloadIcon.addEventListener("click", function() {
    socket.emit("backend/file/download", {
      batch: false,
      type: formFileEdit.dataset.type,
      file_uuid: formFileEdit.dataset.uuid
    })
    socket.on("backend/file/download", function(data) {
      socketStatusOverlay(data);
      if (data.status == "success") {
        downloadBlob(data.buffer, data.name + data.extension);
        socket.off("backend/file/download");
      }
    })
  })
}
// --------------------
// file share
// --------------------
let formFileShareEdit = document.querySelector(".form-file-share_edit");
let formFileShareAdd = document.querySelector(".form-file-share_add");
try {
  formFileShareAdd.addEventListener("submit", function(event) {
    event.preventDefault();
    // get and submit the information for the new share token to be generated
    socket.emit("backend/file/share", {
      user_uuid: userUuid,
      file: {
        uuid: fileShareOverlay.dataset.uuid
      },
      name: formFileShareAdd.querySelector('input[name="name"]').value,
      // message: formFileShareAdd.querySelector('textarea[name="message"]').value
    })
    socket.on("backend/file/share", async function(data) {
      socketStatusOverlay(data);
      if (data.status == "success") {
        socket.emit("backend/render/file/share-list", {
          file: {
            uuid: fileShareOverlay.dataset.uuid
          }
        });
        await getFileShareListHtml();
        addFileShareClipboardEventListener();
        addFileShareRemoveEventListener();
        socket.off("backend/file/share");
      }
    })
  })
} catch(error) {

}


let fileShareOverlay = document.querySelector(".overlay-file_share");

function addFileShareEventListener(formFileEdit) {
  let fileShareIcon = formFileEdit.querySelector(".file-sidebar-icon_share");
  fileShareIcon.addEventListener("click", async function() {
    fileShareOverlay.dataset.uuid = formFileEdit.dataset.uuid;
    socket.emit("backend/render/file/list", [fileShareOverlay.dataset.uuid]);
    socket.emit("backend/render/file/share-list", {
      file: {
        uuid: fileShareOverlay.dataset.uuid
      }
    });
    // wait for the server to render the html
    await getResourceListHtml();
    await getFileShareListHtml();
    // when all html was received, display the overlay
    displayOverlay(fileShareOverlay);
    addFileShareClipboardEventListener();
    addFileShareRemoveEventListener();
  })
}
function addFileShareClipboardEventListener() {
  let clipboardIcon = fileShareOverlay.querySelectorAll('.file-share-list-column_action-icon[data-action="clipboard"]');
  clipboardIcon.forEach(function(clipboardIconItem) {
    clipboardIconItem.addEventListener("click", function() {
      // get the share url to the selected file
      let fileShareUrl = clipboardIconItem.closest(".list-row").dataset.url;
      writeToClipboard(fileShareUrl);
    })
  })
}
function addFileShareRemoveEventListener() {
  let removeIcon = fileShareOverlay.querySelectorAll('.file-share-list-column_action-icon[data-action="remove"]');
  removeIcon.forEach(function(removeIconItem) {
    removeIconItem.addEventListener("click", function() {
      let fileShareItem = removeIconItem.closest(".list-row");
      let fileShareUuid = fileShareItem.dataset.uuid;
      socket.emit("backend/share/remove", {
        share: {
          uuid: fileShareUuid
        }
      })
      socket.on("backend/share/remove", function(data) {
        socketStatusOverlay(data);
        fileShareItem.remove();
      })
    })
  })
}

function getResourceListHtml() {
  return new Promise(function(resolve, reject) {
    socket.on("backend/render/file/list", function(data) {
      let resourceList = fileShareOverlay.querySelector(".overlay-file_resource-list");
      if (data.status == "success") {
        resourceList.innerHTML = data.html;
        // stop listening to the socket again since it is shared with other overlays
        socket.off("backend/render/file/list");
        resolve();
      }
    })
  })
}
function getFileShareListHtml() {
  return new Promise(function(resolve, reject) {
    socket.on("backend/render/file/share-list", function(data) {
      if (data.status == "success") {
        formFileShareEdit.innerHTML = data.html;
        // stop listening to the socket again since it is shared with other overlays
        socket.off("backend/render/file/share-list");
        resolve();
      }
    })
  })
}
// --------------------------------------------------
// file create overlay
// --------------------------------------------------
let fileCreateOverlay = document.querySelector(".overlay-file-create")
let toggleDirectoryCreate = document.querySelector(".file-browser-icon_directory-create");
try {
  toggleDirectoryCreate.addEventListener("click", function() {
    displayOverlay(fileCreateOverlay)
  })
} catch(error) {
  console.log(error)
}

let formFileCreate = document.querySelector("#form-file_create");
try {
  formFileCreate.addEventListener("submit", function() {
    event.preventDefault();
    let name = formFileCreate.querySelector('input[name="name"]').value;
    let type = formFileCreate.dataset.type;
    let path = formFileCreate.dataset.path;
    socket.emit("backend/file/create", {
      user_uuid: userUuid,
      name: name,
      resource_group: "file",
      type: type,
      path: path
    })
  })
  socket.on("backend/file/create", function(data) {
    socketStatusOverlay(data);
  })
} catch(error) {
  console.log(error)
}


// --------------------------------------------------
// file upload overlay
// --------------------------------------------------
let fileUploadOverlay = document.querySelector('.overlay-file_upload[data-file-kind="file"]');
let toggleFileUpload = document.querySelector(".file-browser-icon_file-upload");
try {
  toggleFileUpload.addEventListener("click", function() {
    displayOverlay(fileUploadOverlay)
  })
} catch(error) {
  console.log(error)
}

let fileListUploadDescription = document.querySelector('.file-list-description[data-type="upload"]');
try {
  fileListUploadDescription.addEventListener("click", function() {
    displayOverlay(fileUploadOverlay)
  })
} catch(error) {
  console.log(error)
}

// --------------------------------------------------
// file batch edit overlay
// --------------------------------------------------
let fileBatchEditOverlay = document.querySelector(".overlay-file_batch-edit")
let toggleBatchEdit = document.querySelector(".file-browser-icon_batch-edit");
let formFileBatchEdit = document.querySelector("#form-file_batch-edit");
try {
  toggleBatchEdit.addEventListener("click", function() {
    // ----------
    // rendering of the overlay
    // ----------
    socket.emit("backend/render/file/list", getSelectedFileUuids());
    // ----------
    // editing
    // ----------
    formFileBatchEdit.addEventListener("submit", function() {
      event.preventDefault();
      let advisor = [];
      formFileBatchEdit.querySelectorAll("#multi-select_results-advisor .multi-select_result").forEach(function(item) {
        advisor.push(item.dataset.uuid)
      });
      let membership = [];
      formFileBatchEdit.querySelectorAll("#multi-select_results-membership .multi-select_result").forEach(function(item) {
        membership.push(item.dataset.uuid)
      });
      let tag = [];
      formFileBatchEdit.querySelectorAll("#multi-select_results-tag .multi-select_result").forEach(function(item) {
        tag.push(item.dataset.uuid)
      });
      let active = (formFileBatchEdit.querySelector('.toggle[data-resource="file"][data-attribute="active"]').dataset.active === "true");
      socket.emit("backend/file/update", {
        batch: true,
        user_uuid: userUuid,
        file_uuid: getSelectedFileUuids(),
        advisor: advisor,
        membership: membership,
        tag: tag,
        active: active
      })
    })
    socket.on("backend/render/file/list", function(data) {
      let resourceList = formFileBatchEdit.querySelector(".overlay-file_resource-list");
      if (data.status == "success") {
        resourceList.innerHTML = data.html;
        displayOverlay(fileBatchEditOverlay);
        socket.off("backend/render/file/list");
      }
    })
  })
} catch(error) {

}


// --------------------------------------------------
// file sidebar
// --------------------------------------------------


// --------------------------------------------------
// file list download (e.g. as archive if multiple list items are selected)
// --------------------------------------------------
let toggleListDownload = document.querySelector(".file-browser-icon_file-download-list");
try {
  toggleListDownload.addEventListener("click", function() {
    let fileListRow = document.querySelectorAll('.file-list-row[data-select="true"]');
    let resourceData = [];
    fileListRow.forEach(function(fileListRowItem) {
      resourceData.push({
        uuid: fileListRowItem.dataset.uuid,
        type: fileListRowItem.dataset.type
      })
    });
    socket.emit("backend/file/download", {
      batch: true,
      archive: true,
      resource: resourceData
    })
    socket.on("backend/file/download", function(data) {
      socketStatusOverlay(data);
      if (data.status == "success") {
        downloadBlob(data.buffer, "list-download.zip");
        socket.off("backend/file/download");
      }
    })
  })
} catch(error) {
  console.log(error)
}



// --------------------------------------------------
// file batch delete overlay
// --------------------------------------------------
let formFileBatchDelete = document.querySelector("#form-file_batch-delete");
let fileBatchDeleteOverlay = document.querySelector(".overlay-file_batch-delete")
let toggleBatchDelete = document.querySelector(".file-browser-icon_batch-delete");
try {
  toggleBatchDelete.addEventListener("click", function() {
    socket.emit("backend/render/file/list", getSelectedFileUuids());
    socket.on("backend/render/file/list", function(data) {
      let resourceList = formFileBatchDelete.querySelector(".overlay-file_resource-list");
      if (data.status == "success") {
        resourceList.innerHTML = data.html;
        displayOverlay(fileBatchDeleteOverlay);
        // stop listening to the socket again since it is shared with other overlays
        socket.off("backend/render/file/list");
      }
    });
    formFileBatchDelete.addEventListener("submit", function(event) {
      event.preventDefault();
      let fileUuid = getSelectedFileUuids();
      socket.emit("backend/file/remove", {
        batch: true,
        file_uuid: fileUuid
      })
    })
  })
  // when a file was removed give visual feedback
  socket.on("backend/file/remove", function(data) {
    socketStatusOverlay(data);
    if (data.status == "success") {
      if (data.batch == false) {
        fileBrowser.forEach(function(fileBrowserItem) {
          let sidebar = fileBrowserItem.querySelector(".file-sidebar");
          let fileListRow = fileBrowserItem.querySelectorAll(".file-list-row");
          let fileListRowItem = fileBrowserItem.querySelector('.file-list-row[data-uuid="' + data.file_uuid + '"]')
          if (sidebar.dataset.visible == "true") {
            toggleSidebar(fileBrowserItem, data.file_uuid)
          }
        })
        markFileDeleted([data.file_uuid]);
        let fileDeleteOverlay = document.querySelector(".overlay-file_delete");
        hideOverlay(fileDeleteOverlay);
      } else {
        markFileDeleted(data.file_uuid);
      }
      // if the files where deleted successfully mark them visually until the next page reload
      hideOverlay(fileBatchDeleteOverlay)
    }
  })
} catch(error) {
  console.log(error)
}

// applies styling via css to all elements that where deleted since the last site load
function markFileDeleted(fileUuid) {
  fileUuid.forEach(function(uuidItem) {
    let fileDeleteRow = document.querySelector('.file-list-row[data-uuid="' + uuidItem + '"]');
    fileDeleteRow.dataset.select = "false";
    fileDeleteRow.dataset.status = "remove";
  })
}


// --------------------------------------------------
// helper functions
// --------------------------------------------------
// returns all selected list items of a file list
function getSelectedFileUuids() {
  let selectedResources = document.querySelectorAll('.file-list-row[data-select="true"]');
  // compile the uuids of all selected elements
  let fileUuid = [];
  selectedResources.forEach(function(selectedResourceItem) {
    fileUuid.push(selectedResourceItem.dataset.uuid);
  })
  return fileUuid;
}
