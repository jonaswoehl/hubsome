// ----------
// keyboard shortcuts
// ----------
document.addEventListener("keydown", function (event) {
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
        }, function (data) {
            if (data.status == "success") {
                // replace the content in the sidebar with the newly rendered one
                sidebar.innerHTML = data.html;
                // recreate the functionality for the action icons
                addFileDeleteEventListener(sidebar);
                addFileDownloadEventListener(sidebar);
                addFileShareEventListener(sidebar);
                sidebar.classList.toggle("file-sidebar-hidden");
                // show the sidebar when the data inside was updated
                sidebar.addEventListener("transitionend", showsidebarBody);
            }
        });
    } else {
        sidebarBody.classList.toggle("transparent");
        sidebarBody.addEventListener("transitionend", hidesidebarBody);
        fileListRowItem.dataset.select = "false";
    }
    fileListRow.forEach(function (item) {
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
}

// --------------------
// file upload
// --------------------
const fileUploadToggle = document.querySelector('.icon-toggle[data-action="upload"]');
const overlayFileUpload = document.querySelector('.overlay-file_upload[data-kind="media"]');
if (fileUploadToggle) {
    fileUploadToggle.addEventListener("click", function () {
        displayOverlay(overlayFileUpload);
    })
}
// --------------------
// file create
// --------------------
const toggleDirectoryCreate = document.querySelector(".file-browser-icon_directory-create");
if (toggleDirectoryCreate) {
    toggleDirectoryCreate.addEventListener("click", function () {
        const fileCreateOverlay = document.querySelector('.overlay-file-create[data-kind="file"]');
        displayOverlay(fileCreateOverlay)
    })
}

// --------------------------------------------------
// file upload overlay
// --------------------------------------------------
let fileUploadOverlay = document.querySelector('.overlay-file_upload[data-kind="file"]');
let toggleFileUpload = document.querySelector(".file-browser-icon_file-upload");
if (toggleFileUpload) {
    toggleFileUpload.addEventListener("click", function () {
        displayOverlay(fileUploadOverlay)
    })
}

// get all file browsers in the document in case of there are multiple ones
let fileBrowser = document.querySelectorAll(".file-browser");
try {
    fileBrowser.forEach(function (fileBrowserItem) {
        addFileBrowserEventListener(fileBrowserItem)
    })
} catch (error) {
    console.log(error)
}

function addFileBrowserEventListener(fileBrowserItem) {
    // --------------------
    // layout toggle configuration
    // --------------------
    let fileList = fileBrowserItem.querySelector(".file-list");
    let fileListLayoutToggleActive = fileBrowserItem.querySelector('.file-list-layout-toggle .file-list-icon[data-active="true"]');
    fileList.dataset.layout = fileListLayoutToggleActive.dataset.layout;
    let fileListLayoutToggle = fileBrowserItem.querySelectorAll(".file-list-layout-toggle .file-list-icon");
    fileListLayoutToggle.forEach(function (fileListLayoutToggleItem) {
        fileListLayoutToggleItem.addEventListener("click", function () {
            let clickedToggle = this;
            fileList.dataset.layout = clickedToggle.dataset.layout;
            clickedToggle.dataset.active = "true";
            fileListLayoutToggle.forEach(function (item) {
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
    directory.forEach(function (directoryItem) {
        makeFileListItemDraggable(directoryItem);
        makeFileListItemDroppable(directoryItem);
    })
    // files
    let file = fileBrowserItem.querySelectorAll('.file-list-row[data-type="file"]');
    file.forEach(function (fileItem) {
        makeFileListItemDraggable(fileItem);
    })
    // path navigator at the top
    let subPath = fileBrowserItem.querySelectorAll('.file-list-path_subpath[data-type="directory"]');
    subPath.forEach(function (subPathItem) {
        makeFileListItemDroppable(subPathItem);
    })

    // ----------
    // enable drag functionality for file list items
    // ----------
    function makeFileListItemDraggable(fileListItem) {
        fileListItem.draggable = "true";
        fileListItem.addEventListener("dragstart", function () {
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
        fileListItem.addEventListener("dragover", function (event) {
            // prevent the default behavior for making a custom solution possible
            event.preventDefault();
        })
        fileListItem.addEventListener("drop", function (event) {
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

    // --------------------
    // file type "media"
    // --------------------
    if ("kind" in fileBrowserItem.dataset && fileBrowserItem.dataset.kind == "media") {
        // ----------
        // file upload
        // ----------
        const fileUploadToggle = fileBrowserItem.querySelector('.icon-toggle[data-action="upload"]');
        if (fileUploadToggle) {
            const overlayFileUpload = document.querySelector('.overlay-file_upload[data-kind="media"]');
            fileUploadToggle.addEventListener("click", function () {
                displayOverlay(overlayFileUpload);
            })
        }
        // ----------
        // file create
        // ----------
        const toggleDirectoryCreate = document.querySelector(".file-browser-icon_directory-create");
        if (toggleDirectoryCreate) {
            toggleDirectoryCreate.addEventListener("click", function () {
                const fileCreateOverlay = document.querySelector('.overlay-file-create[data-kind="media"]');
                fileCreateOverlay.dataset.resource = fileBrowserItem.dataset.resource;
                fileCreateOverlay.dataset.resourceUuid = fileBrowserItem.dataset.resourceUuid;
                displayOverlay(fileCreateOverlay)
            })
        }
    }

    let fileListUploadDescription = fileBrowserItem.querySelector('.file-list-description[data-type="upload"]');
    if (fileListUploadDescription) {
        fileListUploadDescription.addEventListener("click", function () {
            toggleFileUpload.click();
        })
    }

    // --------------------
    // file batch delete
    // --------------------
    const formFileBatchDelete = document.querySelector("#form-file_batch-delete");
    const fileBatchDeleteOverlay = document.querySelector(".overlay-file_batch-delete")
    const toggleBatchDelete = document.querySelector(".file-browser-icon_batch-delete");
    if (formFileBatchDelete && fileBatchDeleteOverlay && toggleBatchDelete) {
        toggleBatchDelete.addEventListener("click", function () {
            socket.emit("backend/render/file/list", getSelectedFileUuids());
            socket.on("backend/render/file/list", function (data) {
                let resourceList = formFileBatchDelete.querySelector(".overlay-file_resource-list");
                if (data.status == "success") {
                    resourceList.innerHTML = data.html;
                    displayOverlay(fileBatchDeleteOverlay);
                    // stop listening to the socket again since it is shared with other overlays
                    socket.off("backend/render/file/list");
                }
            });
            formFileBatchDelete.addEventListener("submit", function (event) {
                event.preventDefault();
                let fileUuid = getSelectedFileUuids();
                socket.emit("backend/file/remove", {
                    batch: true,
                    file_uuid: fileUuid
                })
                socket.on("backend/file/remove", function (response) {
                    console.log(response)
                })
            })
        })
        // when a file was removed give visual feedback
        socket.on("backend/file/remove", function (data) {
            socketStatusOverlay(data);
            if (data.status == "success") {
                if (data.batch == false) {
                    fileBrowser.forEach(function (fileBrowserItem) {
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
    }
    // --------------------------------------------------
    // sidebar
    // --------------------------------------------------
    // --------------------
    // sidebar toggle
    // --------------------
    let sidebar = fileBrowserItem.querySelector(".file-sidebar");
    let fileListRow = fileBrowserItem.querySelectorAll(".file-list-row");
    if (fileListRow) {
        fileListRow.forEach(function (fileListRowItem) {
            let sidebarToggle = fileListRowItem.querySelector(".file-list-column_sidebar-toggle");
            if (sidebarToggle) {
                sidebarToggle.addEventListener("click", function () {
                    toggleSidebar(fileBrowserItem, fileListRowItem.dataset.uuid);
                })
            }
        })
    }

    // --------------------
    // file edit
    // --------------------
    let formFileEdit = sidebar;
    if (formFileEdit) {
        formFileEdit.addEventListener("submit", function (event) {
            event.preventDefault();
            // collect all data to be transmitted
            let fileUuid = formFileEdit.dataset.uuid;
            let name = formFileEdit.querySelector('input[name="name"]').value;
            let displayName = formFileEdit.querySelector('input[name="display-name"]').value;
            let description = formFileEdit.querySelector('textarea[name="description"]').value;
            let advisor = [];
            formFileEdit.querySelectorAll("#multi-select_results-advisor .multi-select_result").forEach(function (item) {
                advisor.push(item.dataset.uuid)
            });
            let membership = [];
            formFileEdit.querySelectorAll("#multi-select_results-membership .multi-select_result").forEach(function (item) {
                membership.push(item.dataset.uuid)
            });
            let tag = [];
            formFileEdit.querySelectorAll("#multi-select_results-tag .multi-select_result").forEach(function (item) {
                tag.push(item.dataset.uuid)
            });
            let active = (formFileEdit.querySelector('.toggle[data-resource="file"][data-attribute="active"]').dataset.active === "true");
            const version = formFileEdit.querySelector('input[name="version"]').value;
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
                active: active,
                version
            })
        })
        socket.on("backend/file/update", function (data) {
            socketStatusOverlay(data);
        })
    }
}

let fileListDragElement;

socket.on("backend/file/move", function (data) {
    socketStatusOverlay(data);
})
// --------------------
// file delete
// --------------------
let formFileDelete = document.querySelector(".form-file_delete");
try {
    formFileDelete.addEventListener("submit", function (event) {
        event.preventDefault();
        let fileUuid = formFileDelete.dataset.uuid;
        socket.emit("backend/file/remove", {
            batch: false,
            file_uuid: fileUuid
        });
    })
} catch (error) {
    console.log(error)
}


// needs to be called on every sidebar toggle since the html inside is re-rendered
function addFileDeleteEventListener(formFileEdit) {
    let fileDeleteIcon = formFileEdit.querySelector(".file-sidebar-icon_delete");
    let fileDeleteOverlay = document.querySelector(".overlay-file_delete");
    fileDeleteIcon.addEventListener("click", function () {
        formFileDelete.dataset.uuid = formFileEdit.dataset.uuid;
        socket.emit("backend/render/file/list", [formFileEdit.dataset.uuid]);
        socket.on("backend/render/file/list", function (data) {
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
    fileDownloadIcon.addEventListener("click", function () {
        socket.emit("backend/file/download", {
            batch: false,
            type: formFileEdit.dataset.type,
            file_uuid: formFileEdit.dataset.uuid
        })
        socket.on("backend/file/download", function (data) {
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
    formFileShareAdd.addEventListener("submit", function (event) {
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
        socket.on("backend/file/share", async function (data) {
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
} catch (error) {

}


let fileShareOverlay = document.querySelector(".overlay-file_share");

function addFileShareEventListener(formFileEdit) {
    let fileShareIcon = formFileEdit.querySelector(".file-sidebar-icon_share");
    fileShareIcon.addEventListener("click", async function () {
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
    clipboardIcon.forEach(function (clipboardIconItem) {
        clipboardIconItem.addEventListener("click", function () {
            // get the share url to the selected file
            let fileShareUrl = clipboardIconItem.closest(".list-row").dataset.url;
            writeToClipboard(fileShareUrl);
        })
    })
}
function addFileShareRemoveEventListener() {
    let removeIcon = fileShareOverlay.querySelectorAll('.file-share-list-column_action-icon[data-action="remove"]');
    removeIcon.forEach(function (removeIconItem) {
        removeIconItem.addEventListener("click", function () {
            let fileShareItem = removeIconItem.closest(".list-row");
            let fileShareUuid = fileShareItem.dataset.uuid;
            socket.emit("backend/share/remove", {
                share: {
                    uuid: fileShareUuid
                }
            })
            socket.on("backend/share/remove", function (data) {
                socketStatusOverlay(data);
                fileShareItem.remove();
            })
        })
    })
}

function getResourceListHtml() {
    return new Promise(function (resolve, reject) {
        socket.on("backend/render/file/list", function (data) {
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
    return new Promise(function (resolve, reject) {
        socket.on("backend/render/file/share-list", function (data) {
            if (data.status == "success") {
                formFileShareEdit.innerHTML = data.html;
                // stop listening to the socket again since it is shared with other overlays
                socket.off("backend/render/file/share-list");
                resolve();
            }
        })
    })
}


addFormFileCreateEventListener(document);
function addFormFileCreateEventListener(parent) {
    let formFileCreate = parent.querySelector("#form-file_create");
    if (formFileCreate) {
        formFileCreate.addEventListener("submit", function (event) {
            event.preventDefault();
            const overlayFileCreate = formFileCreate.closest(".overlay-file-create");
            const name = formFileCreate.querySelector('input[name="name"]').value;
            socket.emit("backend/file/create", {
                user_uuid: userUuid,
                name: name,
                kind: "kind" in overlayFileCreate.dataset ? overlayFileCreate.dataset.kind : "file",
                type: overlayFileCreate.dataset.type,
                path: overlayFileCreate.dataset.path,
                resource: "resource" in overlayFileCreate.dataset ? overlayFileCreate.dataset.resource : null,
                resource_uuid: "resourceUuid" in overlayFileCreate.dataset ? overlayFileCreate.dataset.resourceUuid : null
            })
        })
        socket.on("backend/file/create", function (data) {
            socketStatusOverlay(data);
        })
    }
}


// --------------------------------------------------
// file batch edit overlay
// --------------------------------------------------
let fileBatchEditOverlay = document.querySelector(".overlay-file_batch-edit")
let toggleBatchEdit = document.querySelector(".file-browser-icon_batch-edit");
let formFileBatchEdit = document.querySelector("#form-file_batch-edit");
try {
    toggleBatchEdit.addEventListener("click", function () {
        // ----------
        // rendering of the overlay
        // ----------
        socket.emit("backend/render/file/list", getSelectedFileUuids());
        // ----------
        // editing
        // ----------
        formFileBatchEdit.addEventListener("submit", function () {
            event.preventDefault();
            let advisor = [];
            formFileBatchEdit.querySelectorAll("#multi-select_results-advisor .multi-select_result").forEach(function (item) {
                advisor.push(item.dataset.uuid)
            });
            let membership = [];
            formFileBatchEdit.querySelectorAll("#multi-select_results-membership .multi-select_result").forEach(function (item) {
                membership.push(item.dataset.uuid)
            });
            let tag = [];
            formFileBatchEdit.querySelectorAll("#multi-select_results-tag .multi-select_result").forEach(function (item) {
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
        socket.on("backend/render/file/list", function (data) {
            let resourceList = formFileBatchEdit.querySelector(".overlay-file_resource-list");
            if (data.status == "success") {
                resourceList.innerHTML = data.html;
                displayOverlay(fileBatchEditOverlay);
                socket.off("backend/render/file/list");
            }
        })
    })
} catch (error) {

}


// --------------------------------------------------
// file sidebar
// --------------------------------------------------


// --------------------------------------------------
// file list download (e.g. as archive if multiple list items are selected)
// --------------------------------------------------
let toggleListDownload = document.querySelector(".file-browser-icon_file-download-list");
if (toggleListDownload) {
    toggleListDownload.addEventListener("click", function () {
        let fileListRow = document.querySelectorAll('.file-list-row[data-select="true"]');
        let resourceData = [];
        fileListRow.forEach(function (fileListRowItem) {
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
        socket.on("backend/file/download", function (data) {
            socketStatusOverlay(data);
            if (data.status == "success") {
                downloadBlob(data.buffer, "list-download.zip");
                socket.off("backend/file/download");
            }
        })
    })
}

// applies styling via css to all elements that where deleted since the last site load
function markFileDeleted(fileUuid) {
    fileUuid.forEach(function (uuidItem) {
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
    selectedResources.forEach(function (selectedResourceItem) {
        fileUuid.push(selectedResourceItem.dataset.uuid);
    })
    return fileUuid;
}


addFileListRowEventListener(document);
function addFileListRowEventListener(parent) {
    const fileListRow = parent.querySelectorAll('.file-list-row[data-type="directory"] .file-list-column_main, .file-list-path_subpath, .file-list-path_root');
    if (fileListRow) {
        fileListRow.forEach(function (item) {
            let fileBrowser = "classList" in parent && parent.classList.contains(".file-browser") ? parent : item.closest(".file-browser");
            item.addEventListener("click", function () {
                socket.emit("backend/render/file/browser", {
                    kind: fileBrowser.dataset.kind,
                    file_uuid: item.classList.contains("file-list-column") ? item.closest(".file-list-row").dataset.uuid : "uuid" in item.dataset ? item.dataset.uuid : null,
                    path: "path" in fileBrowser.dataset ? fileBrowser.dataset.path : null,
                    resource: "resource" in fileBrowser.dataset ? fileBrowser.dataset.resource : null,
                    resource_uuid: "resourceUuid" in fileBrowser.dataset ? fileBrowser.dataset.resourceUuid : null
                }, async function (response) {
                    console.log(response)
                    if (response.status === "success") {
                        const parent = fileBrowser.parentNode;
                        parent.insertAdjacentHTML("beforeend", response.data.html);
                        fileBrowser.remove();
                        fileBrowser = parent.querySelector(".file-browser");
                        await updateFileUploadOverlay(fileBrowser);
                        await updateFileCreateOverlay(fileBrowser);
                        addListSelectEventListener(fileBrowser);
                        addFileBrowserEventListener(fileBrowser);
                        addFileListRowEventListener(fileBrowser);
                        const url = new URL(window.location);
                        url.searchParams.set("path", fileBrowser.dataset.path)
                        window.history.pushState({}, "", url);
                    }
                })
            })
        })
    }
}

function updateFileUploadOverlay(fileBrowser) {
    return new Promise(function (resolve, reject) {
        socket.emit("backend/render/file/overlay/upload", {
            kind: fileBrowser.dataset.kind,
            path: fileBrowser.dataset.path
        }, function(response) {
            if (response.status == "success") {
                siteOverlay.querySelector(`.overlay-file_upload[data-kind="${fileBrowser.dataset.kind}"]`).remove();
                siteOverlay.insertAdjacentHTML("beforeend", response.data.html);
                fileUploadOverlay = document.querySelector(`.overlay-file_upload[data-kind="${fileBrowser.dataset.kind}"]`);
                addFileDropzoneEventListener(fileUploadOverlay);
                addFormFileUploadEventListener(fileUploadOverlay);
                resolve();
            } else {
                reject();
            }

        })
    })
}

function updateFileCreateOverlay(fileBrowser) {
    return new Promise(function (resolve, reject) {
        socket.emit("backend/render/file/overlay/create", {
            kind: fileBrowser.dataset.kind,
            path: fileBrowser.dataset.path
        }, function(response) {
            if (response.status == "success") {
                siteOverlay.querySelector(`.overlay-file-create[data-kind="${fileBrowser.dataset.kind}"]`).remove();
                siteOverlay.insertAdjacentHTML("beforeend", response.data.html);
                const overlayFileCreate = siteOverlay.querySelector(`.overlay-file-create[data-kind="${fileBrowser.dataset.kind}"]`);
                addFormFileCreateEventListener(overlayFileCreate);
                resolve();
            } else {
                reject();
            }
        })
    })
}