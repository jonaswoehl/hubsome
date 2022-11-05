const overlayScriptCreate = document.querySelector(".overlay-script_create");
const buttonScriptCreate = document.querySelector('.button[data-resource="script"][data-action="create"]');
if (buttonScriptCreate) {
    buttonScriptCreate.addEventListener("click", function() {
    displayOverlay(overlayScriptCreate);
  })
}

const formScriptCreate = document.querySelector("#form_script-create");
if (formScriptCreate) {
    formScriptCreate.addEventListener("submit", function(event) {
        event.preventDefault();
        const code = formScriptCreate.querySelector('input[name="code"]').value;
        const name = formScriptCreate.querySelector('input[name="name"]').value;
        socket.emit("backend/script/create", {
            user_uuid: userUuid,
            code: code,
            name: name
        }, function(response) {
            socketStatusOverlay(response);
        })
    })
}

const formScriptUpdate = document.querySelector("#form_script-update");
if (formScriptUpdate) {
    formScriptUpdate.addEventListener("submit", function(event) {
        event.preventDefault();
        const scriptUuid = formScriptUpdate.dataset.uuid;
        const code = formScriptUpdate.querySelector('input[name="code"]').value;
        const name = formScriptUpdate.querySelector('input[name="name"]').value;
        const description = formScriptUpdate.querySelector('textarea[name="description"]').value;
        const js = formScriptUpdate.querySelector("#editor-code_script-js_input").value;
        const active = formScriptUpdate.querySelector('.toggle[data-attribute="active"]').dataset.active === "true";
        const cookie = [...formScriptUpdate.querySelectorAll("#multi-select_cookie .multi-select_result")].map(function(item) {
            return item.dataset.uuid
        })
        socket.emit("backend/script/update", {
            user_uuid: userUuid,
            script_uuid: scriptUuid,
            code: code,
            name: name,
            description: description,
            js: js,
            active: active,
            cookie: cookie
        }, function(response) {
            socketStatusOverlay(response)
        })
    })
}