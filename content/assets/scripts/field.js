const overlayFieldCreate = document.querySelector(".overlay-field_create");
const buttonFieldCreate = document.querySelector('.button[data-resource="field"][data-action="create"]');
if (buttonFieldCreate) {
    buttonFieldCreate.addEventListener("click", function () {
        displayOverlay(overlayFieldCreate);
    })
}

const formFieldCreate = document.querySelector("#form_field-create");
if (formFieldCreate) {
    formFieldCreate.addEventListener("submit", function (event) {
        event.preventDefault();
        toggleOverlay(overlayProcess, true);
        const resource = formFieldCreate.querySelector('select[name="resource"]').value;
        const type = formFieldCreate.querySelector('select[name="type"]').value;
        const code = formFieldCreate.querySelector('input[name="code"]').value;
        const name = formFieldCreate.querySelector('input[name="name"]').value;
        console.log({
            resource: resource,
            type: type,
            code: code,
            name: name,
            user_uuid: userUuid
        })
        socket.emit("backend/field/create", {
            resource: resource,
            type: type,
            code: code,
            name: name,
            user_uuid: userUuid
        }, function(response) {
            socketStatusOverlay(response);
            toggleOverlay(overlayProcess, false);
        })
    })
}

const formFieldUpdate = document.querySelector("#form_field-update");
if (formFieldUpdate) {
    formFieldUpdate.addEventListener("submit", function (event) {
        event.preventDefault();
        toggleOverlay(overlayProcess, true);
        const resource = formFieldUpdate.querySelector('select[name="resource"]').value;
        const type = formFieldUpdate.querySelector('select[name="type"]').value;
        const code = formFieldUpdate.querySelector('input[name="code"]').value;
        const name = formFieldUpdate.querySelector('input[name="name"]').value;
        const prefix = formFieldUpdate.querySelector('input[name="prefix"]').value;
        const suffix = formFieldUpdate.querySelector('input[name="suffix"]').value;
        const description = formFieldUpdate.querySelector('textarea[name="description"]').value;
        socket.emit("backend/field/update", {
            uuid: formFieldUpdate.dataset.uuid,
            user_uuid: userUuid,
            resource: resource,
            type: type,
            code: code,
            name: name,
            prefix: prefix,
            suffix: suffix,
            description: description,
        }, function (response) {
            socketStatusOverlay(response);
            toggleOverlay(overlayProcess, false);
        })
    })

    const fieldRemoveToggle = document.querySelector("#field-remove-toggle");
    if (fieldRemoveToggle) {
        fieldRemoveToggle.addEventListener("click", function() {
            toggleOverlay(overlayProcess, true);
            socket.emit("backend/field/remove", {
                uuid: formFieldUpdate.dataset.uuid
            }, function(response) {
                toggleOverlay(overlayProcess, false);
                socketStatusOverlay(response);
            })
        })    
    }
}


