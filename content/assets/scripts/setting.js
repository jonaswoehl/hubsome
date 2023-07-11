
const settingRowAddIcon = document.querySelectorAll('.image-size_item-action[data-action="add"]');
settingRowAddIcon.forEach(function (settingRowAddIconItem) {
    settingRowAddIconItem.addEventListener("click", function () {
        const collectionItemCopy = this.parentNode.cloneNode(true);
        // remove the data attribute that marks the row as a template so it is caught when submitting the form
        delete collectionItemCopy.dataset.template;
        if (collectionItemCopy.dataset.enabled) {
            delete collectionItemCopy.dataset.enabled
        }
        console.log(collectionItemCopy)
        console.log(this.closest(".form_section"))
        console.log(this.closest(".form-setting-core_item-row"))
        this.closest(".form_section").insertBefore(collectionItemCopy, this.closest(".form-setting-core_item-row"));
        if (this.parentNode.querySelector("input")) {
            this.parentNode.querySelector("input").value = "";
        }
        let expand = collectionItemCopy.querySelectorAll(".expand")
        if (expand.length > 0) {
            expand.forEach(function (expandItem) {
                addExpandEventListener(expandItem)
            })
        }
        if (this.closest(".form_section").dataset.type && this.closest(".form_section").dataset.type == "collection") {
            addCollectionSlugPreviewEventListener(collectionItemCopy);
        }
        // remove the add toggle icon for the newly created item
        collectionItemCopy.querySelector('.image-size_item-action[data-action="add"]').remove()
    })
})

try {
    let formSettingCoreEdit = document.querySelector("#form_setting-core-edit");
    // --------------------------------------------------
    // core settings
    // --------------------------------------------------
    let imageSizeDeleteIcon = formSettingCoreEdit.querySelectorAll('.image-size_item-action[data-action="remove"]');
    imageSizeDeleteIcon.forEach(function (imageSizeDeleteIconItem) {
        imageSizeDeleteIconItem.addEventListener("click", function () {
            this.closest("section").dataset.update = "true";
            this.parentNode.remove();
        })
    })

    // --------------------
    // setting category: link
    // --------------------
    let linkSetting = formSettingCoreEdit.querySelector('.expand[data-type="link"]');
    let root = linkSetting.querySelector('.form_section[data-type="root"]');
    let collection = linkSetting.querySelectorAll('.form_section[data-type="collection"] .form-setting-core_item-row');
    collection.forEach(function (collectionItem) {
        addCollectionSlugPreviewEventListener(collectionItem);
        updateCollectionSlugPreview(collectionItem);
    });
    let rootURL = root.querySelector('input[name="root-url"]');
    rootURL.addEventListener("input", function () {
        let collectionPreviewRoot = linkSetting.querySelectorAll(".collection-preview_root");
        collectionPreviewRoot.forEach(function (collectionPreviewRootItem) {
            collectionPreviewRootItem.textContent = rootURL.value;
        })
    })

    function addCollectionSlugPreviewEventListener(collectionItem) {
        let collectionSlug = collectionItem.querySelector('input[name="slug"]');
        collectionSlug.addEventListener("input", function () {
            updateCollectionSlugPreview(collectionItem);
        })
    }
    function updateCollectionSlugPreview(collectionItem) {
        let collectionSlugPreview = collectionItem.querySelector(".collection-preview_slug");
        let collectionSlug = collectionItem.querySelector('input[name="slug"]');
        let collectionPreviewPlaceholder = collectionItem.querySelector(".collection-preview_placeholder");
        collectionSlugPreview.textContent = collectionSlug.value;
        if (collectionSlug.value !== "") {
            collectionPreviewPlaceholder.textContent = "/[ressource-slug]";
        } else {
            collectionPreviewPlaceholder.textContent = "";
        }
    }
    // --------------------
    // form submit
    // --------------------
    formSettingCoreEdit.addEventListener("submit", function (event) {
        event.preventDefault();
        // get all updated categories to handle only the updated ones
        let updateCategory = formSettingCoreEdit.querySelectorAll('.expand[data-update="true"]');
        updateCategory.forEach(async function (updateCategoryItem) {
            switch (updateCategoryItem.dataset.type) {
                case "brand":
                    // ----------
                    // setting - core - brand
                    // ----------
                    // favicon
                    let faviconRow = updateCategoryItem.querySelector('.form-setting_row[data-media-resource-group="favicon"]');
                    let faviconDropzone = faviconRow.querySelector('.file-dropzone[data-drop-media-resource-group="favicon"]');
                    if (faviconDropzone.dataset.update == "true") {
                        await uploadFile(faviconRow, {
                            progress: {
                                overlay: true
                            }
                        })
                    }
                    // signin background
                    let signinBackgroundRow = updateCategoryItem.querySelector('.form-setting_row[data-media-resource-group="signin-background"]');
                    let signinBackgroundDropzone = signinBackgroundRow.querySelector('.file-dropzone[data-drop-media-resource-group="signin-background"]');
                    if (signinBackgroundDropzone.dataset.update == "true") {
                        await uploadFile(signinBackgroundRow, {
                            progress: {
                                overlay: true
                            }
                        })
                    }
                    socket.emit("backend/setting/core/update", {
                        user: userUuid,
                        business: {
                            uuid: updateCategoryItem.querySelector("#select_business").dataset.resourceGroupUuid.trim()
                        },
                        type: "brand"
                    })
                    break;
                case "image":
                    // ----------
                    // setting - core - image
                    // ----------
                    let imageSize = [];
                    let imageSizeRow = updateCategoryItem.querySelectorAll('.form_section[data-type="image-size"] .form-setting-core_item-row:not([data-template="true"])');
                    imageSizeRow.forEach(function (imageSizeRowItem) {
                        imageSize.push({
                            name: imageSizeRowItem.querySelector('input[name="name"]').value,
                            width: imageSizeRowItem.querySelector('input[name="width"]').value,
                            height: imageSizeRowItem.querySelector('input[name="height"]').value
                        })
                    })
                    socket.emit("backend/setting/core/update", {
                        user: userUuid,
                        size: imageSize,
                        type: "image"
                    })
                    break;
                case "language":
                    // ----------
                    // setting - core - language
                    // ----------
                    // get the selected uuids of all selected countries
                    let language = [];
                    updateCategoryItem.querySelectorAll('#multi-select_language .multi-select_result').forEach(function (languageItem) {
                        language.push(languageItem.dataset.uuid);
                    });
                    socket.emit("backend/setting/core/update", {
                        user: userUuid,
                        language: {
                            available: language
                        },
                        type: "language"
                    })
                    break;
                case "terminology":
                    // ----------
                    // setting - core - terminology
                    // ----------
                    // get all terminologies
                    let terminology = updateCategoryItem.querySelectorAll('input[type="text"]');
                    // initialize the object that will hold the resource names and their according terminologies
                    let result = {};
                    // iterate over the terminologies
                    terminology.forEach(function (terminologyItem) {
                        result[terminologyItem.name] = terminologyItem.value
                    })
                    socket.emit("backend/setting/core/update", {
                        user: userUuid,
                        resource: result,
                        type: "terminology"
                    })
                    break;
                case "link":
                    // ----------
                    // setting - core - link
                    // ----------
                    const rootURL = updateCategoryItem.querySelector('input[name="root-url"]').value;
                    const rootName = updateCategoryItem.querySelector('input[name="root-name"]').value;
                    const collection = updateCategoryItem.querySelectorAll('.form_section[data-type="collection"] .form-setting-core_item-row:not([data-template="true"])');
                    const collectionArray = [];
                    for (const collectionItem of collection) {
                        const collectionObject = {};
                        if (collectionItem.dataset.default === "true") {
                            collectionObject.default = true;
                            collectionObject.type = collectionItem.dataset.type;
                            collectionObject.slug = collectionItem.querySelector('input[name="slug"]').value;
                        } else {
                            const tagInternalUuid = collectionItem.querySelector("#select_tag").dataset.resourceGroupUuid;
                            const slug = collectionItem.querySelector('input[name="slug"]').value;
                            collectionObject.tag_uuid = tagInternalUuid;
                            collectionObject.slug = slug;
                        }
                        collectionArray.push(collectionObject);
                    }
                    socket.emit("backend/setting/core/update", {
                        user: userUuid,
                        collection: collectionArray,
                        root: {
                            name: rootName,
                            url: rootURL
                        },
                        type: "link"
                    })
                    break;
                case "linkage":
                    const serverArray = [];
                    const server = updateCategoryItem.querySelectorAll('.form_section[data-type="linkage-server"] .form-setting-core_item-row:not([data-template="true"])')
                    for (const item of server) {
                        serverArray.push({
                            domain: item.querySelector('input[name="domain"]').value,
                            token: item.querySelector('input[name="token"]').value
                        })
                    }
                    const clientArray = [];
                    const client = updateCategoryItem.querySelectorAll('.form_section[data-type="linkage-client"] .form-setting-core_item-row:not([data-template="true"])')
                    for (const item of client) {
                        clientArray.push({
                            domain: item.querySelector('input[name="domain"]').value,
                            token: item.querySelector('input[name="token"]').value
                        })
                    }
                    socket.emit("backend/setting/core/update", {
                        user: userUuid,
                        server: serverArray,
                        client: clientArray,
                        type: "linkage"
                    })
                    break;
                case "social":
                    // ----------
                    // setting - core - social
                    // ----------
                    let facebookURL = updateCategoryItem.querySelector('input[name="facebook-url"]').value;
                    let linkedinURL = updateCategoryItem.querySelector('input[name="linkedin-url"]').value;
                    let websiteURL = updateCategoryItem.querySelector('input[name="website-url"]').value;
                    socket.emit("backend/setting/core/update", {
                        user_uuid: userUuid,
                        social: {
                            facebook: {
                                url: facebookURL
                            },
                            linkedin: {
                                url: linkedinURL
                            },
                            website: {
                                url: websiteURL
                            }
                        },
                        type: "social"
                    })
                    break;
                case "article":
                    // ----------
                    // setting - core - article
                    // ----------
                    let articleGroup = updateCategoryItem.querySelectorAll('.form_section[data-type="group"] .form-setting-core_item-row:not([data-template="true"])');
                    let articleGroupArray = [];
                    articleGroup.forEach(function (item) {
                        class ArticleGroup {
                            constructor(tagUuid, slug, name) {
                                this.name = name;
                                this.slug = slug;
                                this.tag_uuid = tagUuid
                            }
                        };
                        let name = item.querySelector('input[name="name"').value;
                        let slug = item.querySelector('input[name="slug"').value;
                        let tagUuid = item.querySelector('.select[data-resource="tag"] .select_option-active').dataset.resourceGroupUuid;
                        articleGroupArray.push(new ArticleGroup(tagUuid, slug, name))
                    })
                    socket.emit("backend/setting/core/update", {
                        user_uuid: userUuid,
                        group: articleGroupArray,
                        type: "article"
                    })
                    break;
                case "mailbox":
                    let mailbox = updateCategoryItem.querySelectorAll('.form-setting-core_item-row:not([data-template="true"]) .expand[data-type="mailbox-item"]');
                    let mailboxArray = [];
                    mailbox.forEach(function (item) {
                        let uuid;
                        if (item.dataset.uuid) {
                            uuid = item.dataset.uuid
                        } else {
                            uuid = null
                        }
                        let mailboxObject = {
                            uuid: uuid,
                            title: item.querySelector('input[name="title"]').value,
                            description: item.querySelector('input[name="description"]').value,
                            name: item.querySelector('input[name="name"]').value,
                            address: item.querySelector('input[name="address"]').value,
                            server: item.querySelector('input[name="server"]').value,
                            user: item.querySelector('input[name="user"]').value,
                            password: item.querySelector('input[name="password"]').value,
                            active: (item.querySelector('.toggle[data-resource="mailbox"][data-attribute="active"]').dataset.active == "true"),
                            default: (item.querySelector('.toggle[data-resource="mailbox"][data-attribute="default"]').dataset.active == "true")
                        };
                        mailboxArray.push(mailboxObject)
                    })
                    socket.emit("backend/setting/core/update", {
                        user_uuid: userUuid,
                        mailbox: mailboxArray,
                        type: "mailbox"
                    })
                    break;
            }
        })
    })
    socket.on("backend/setting/core/update", function (data) {
        socketStatusOverlay(data);
        hideOverlay(overlayProgress);
    })
} catch (error) {
    // to do
    console.log(error)
}
// --------------------------------------------------
// tracking of changes
// --------------------------------------------------
try {
    let formSetting = document.querySelectorAll('form[class*="form_setting"]');
    // --------------------
    // individual tracking for changes on setting category level
    // --------------------
    formSetting.forEach(function (formSettingItem) {
        let expandBodyInner = formSettingItem.querySelectorAll(".expand-body > *");
        expandBodyInner.forEach(function (expandBodyInnerItem) {
            // ----------
            // input elements
            // ----------
            // get all input elements per category
            let input = expandBodyInnerItem.querySelectorAll('input, textarea, *[contenteditable="true"]');
            // make sure there is at least one element before adding the event listener
            if (input.length > 0) {
                // listen for changes in the input values
                input.forEach(function (inputItem) {
                    inputItem.addEventListener("keydown", function () {
                        let parentExpand = inputItem.closest(".expand");
                        let parentSection = inputItem.closest(".expand section");
                        // mark the parent expand element as updated
                        parentExpand.dataset.update = "true";
                        // if there is a section inside the expand, mark it as updated, too
                        if (parentSection) {
                            parentSection.dataset.update = "true";
                        }
                        if (parentExpand.dataset.type && parentExpand.dataset.type == "mailbox-item") {
                            inputItem.closest('.expand[data-type="mailbox"]').dataset.update = "true";
                        }
                    })
                })
            }
            // ----------
            // attributes, character data, child nodes
            // ----------
            let observer = new MutationObserver(function (mutationList) {
                // iterate over all detected changes
                mutationList.forEach(function (mutationItem) {
                    // filter out certain changes to prevent infinite loops or interpret the expanding animation as change
                    let regex = /data-expand|data-visible|data-update|class/g;
                    // if any other change was detected, mark the parent expand element as updated
                    if (regex.test(mutationItem.attributeName) == false) {
                        mutationItem.target.parentNode.closest('.expand[data-expand="true"]').dataset.update = "true";
                    }
                })
            });
            // start observing the changes
            observer.observe(formSettingItem, {
                attributes: true,
                characterData: true,
                childList: true,
                subtree: true
            })
        })
    })
} catch (error) {
    // to do
}

// --------------------------------------------------
// mailbox settings
// --------------------------------------------------
// ----------
// deletion of mailbox item
// ----------
let buttonMailboxDelete = document.querySelectorAll('.expand[data-type="mailbox-item"] .icon-toggle[data-action="delete"]');
buttonMailboxDelete.forEach(function (item) {
    item.addEventListener("click", function () {
        // collapse the expand again
        let buttonExpandToggle = item.closest(".expand").querySelector(".expand-header_toggle").click()
        // mark the expand as deleted which e.g. disables all pointer events
        item.closest(".expand").dataset.delete = "true"
    })
})

// --------------------------------------------------
// theme settings
// --------------------------------------------------
try {
    const formSettingThemeEdit = document.querySelector("#form_setting-theme-edit");
    const themeDropzone = formSettingThemeEdit.querySelector('.file-dropzone[data-drop-resource="file"][data-file-resource-group="theme"]');
    themeDropzone.addEventListener("drop", async function () {
        let inputFile = themeDropzone.querySelector('input[name="import_file"]');
        let inputFileExtension = getFileExtension(inputFile.files[0].name);
        let regex = /.zip/gm;
        if (regex.test(inputFileExtension.toLowerCase()) == true) {
            await uploadFile(themeDropzone, {
                progress: {
                    overlay: true
                }
            })
        } else {
            console.log("wrong format")
        }
    })
    formSettingThemeEdit.addEventListener("submit", function (event) {
        event.preventDefault();
        // get all updated categories to handle only the updated ones
        const updateCategory = formSettingThemeEdit.querySelectorAll('.expand[data-update="true"]');
        const themeUuid = formSettingThemeEdit.dataset.uuid;
        updateCategory.forEach(function (updateCategoryItem) {
            // get all setting items of the category
            const setting = updateCategoryItem.querySelectorAll(".form-setting_row");
            // initialize the array that will hold all setting items of the category
            const settingData = [];
            // iterate over all settings of the category
            setting.forEach(function (settingItem) {
                let value;
                // get the appropriate type of input and extract the set value
                if (settingItem.querySelector("input")) {
                    value = settingItem.querySelector("input").value
                } else if (settingItem.querySelector(".toggle")) {
                    value = settingItem.querySelector(".toggle").dataset.active == "true"
                };
                // add the id and value to the setting array
                settingData.push({
                    id: settingItem.dataset.settingId,
                    value: value
                })
            });
            // submit the data to the server
            socket.emit("backend/theme/update", {
                user_uuid: userUuid,
                theme_uuid: themeUuid,
                category: updateCategoryItem.dataset.type,
                setting: settingData,
            }, function(response) {
                socketStatusOverlay(response)
            })
        })
    })
} catch (error) {
    // to do
}


const formSettingThemeViewUpdate = document.querySelector("#setting-theme-view-update");
if (formSettingThemeViewUpdate) {
    formSettingThemeViewUpdate.addEventListener("submit", function(event) {
        event.preventDefault();
        const viewMapping = formSettingThemeViewUpdate.querySelectorAll('.view-mapping:not([data-template="true"])');
        console.log(viewMapping)
        const result = [];
        for (const item of viewMapping) {
            const tagInternal = item.querySelector('select[name="tag-internal"]');
            const view = item.querySelector('select[name="view"]');
            result.push({
                tag_uuid: tagInternal.options[tagInternal.selectedIndex].value,
                view: view.options[view.selectedIndex].value
            })
        };
        socket.emit("backend/setting/theme/update", {
            mapping: result
        }, function(response) {
            socketStatusOverlay(response)
        })
    })
}