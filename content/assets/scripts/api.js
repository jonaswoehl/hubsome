const overlayApiCreate = document.querySelector(".overlay-api_create");
const buttonApiCreate = document.querySelector('.button[data-resource="api"][data-action="create"]');
if (buttonApiCreate) {
    buttonApiCreate.addEventListener("click", function () {
        displayOverlay(overlayApiCreate);
    })
}

const listPlaceholder = document.querySelector(".list-placeholder");
if (listPlaceholder && buttonApiCreate) {
    listPlaceholder.addEventListener("click", function () {
        buttonApiCreate.click();
    })
}

const formApiCreate = document.querySelector("#form_api-create");
if (formApiCreate) {
    formApiCreate.addEventListener("submit", function (event) {
        event.preventDefault();
        socket.emit("backend/api/create", {
            user_uuid: userUuid,
            name: formApiCreate.querySelector('input[name="name"]').value
        })
    })
    // listen for server response
    socket.on("backend/api/create", function (data) {
        console.log(data)
        socketStatusOverlay(data);
    })
}

const formApiEdit = document.querySelector("#form_api-edit");
if (formApiEdit) {
    formApiEdit.addEventListener("submit", function (event) {
        event.preventDefault();
        socket.emit("backend/api/edit", {
            user_uuid: userUuid,
            api_uuid: formApiEdit.dataset.uuid,
            name: formApiEdit.querySelector('input[name="name"]').value,
            description: formApiEdit.querySelector('textarea[name="description"]').value,
            active: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="active"]').dataset.active == "true"),
            article: [...formApiEdit.querySelectorAll('.multi-select[data-resource="article"] .multi-select_results .multi-select_result')].map(function(item) {
                return item.dataset.uuid
            }),
            config: {
                resource: {
                    advisor: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="advisor"][data-attribute="active"]').dataset.active == "true")
                    },
                    article: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="article"][data-attribute="active"]').dataset.active == "true"),
                        filter: {
                            query: formApiEdit.querySelector('input[type="text"][name="article-filter-query"]').value
                        }
                    },
                    business: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="business"][data-attribute="active"]').dataset.active == "true")
                    },
                    division: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="division"][data-attribute="active"]').dataset.active == "true")
                    },
                    member: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="member"][data-attribute="active"]').dataset.active == "true")
                    },
                    membership: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="membership"][data-attribute="active"]').dataset.active == "true")
                    },
                    page: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="page"][data-attribute="active"]').dataset.active == "true")
                    },
                    post: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="post"][data-attribute="active"]').dataset.active == "true")
                    },
                    tag: {
                        active: (formApiEdit.querySelector('.toggle[data-resource="tag"][data-attribute="active"]').dataset.active == "true")
                    }
                },
                access: {
                    permission: {
                        read: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="read"]').dataset.active == "true"),
                        write: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="write"]').dataset.active == "true"),
                        edit: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="edit"]').dataset.active == "true")
                    }
                },
                property: {
                    exclude: formApiEdit.querySelectorAll('.multi-select[data-resource="exclude"] .multi-select_result').length > 0 ? [...formApiEdit.querySelectorAll('.multi-select[data-resource="exclude"] .multi-select_result')].map(function (item) {
                        return item.dataset.uuid
                    }) : null
                }
            }
        }, function(response) {
            console.log(response)
            socketStatusOverlay(response)
        })
    })
    // --------------------
    // clipboard functionality
    // --------------------
    let clipboardToggle = document.querySelectorAll('.icon-toggle[data-action="clipboard"]');
    clipboardToggle.forEach(function (clipboardToggleItem) {
        clipboardToggleItem.addEventListener("click", function () {
            let clipboardTarget = clipboardToggleItem.closest(".content-profile-action-item").querySelector('*[data-clipboard="target"]');
            writeToClipboard(clipboardTarget.textContent)
        })
    })
    // listen for server response
}