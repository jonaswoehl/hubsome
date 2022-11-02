const overlayCookieCreate = document.querySelector(".overlay-cookie_create");
const buttonCookieCreate = document.querySelector('.button[data-resource="cookie"][data-action="create"]');
if (buttonCookieCreate) {
    buttonCookieCreate.addEventListener("click", function() {
    displayOverlay(overlayCookieCreate);
    const select = overlayCookieCreate.querySelectorAll(".select_option-container");
    select.forEach(function(selectItem) {
        console.log(selectItem)
        setSelectOptionContainerHeight(selectItem);
    })
  })
}

const formCookieCreate = document.querySelector("#form_cookie-create");
if (formCookieCreate) {
    formCookieCreate.addEventListener("submit", function(event) {
        event.preventDefault();
        const type = formCookieCreate.querySelector('.select[data-resource="type"] .select_option-active').dataset.resourceGroupUuid;
        const code = formCookieCreate.querySelector('input[name="code"]').value;
        const name = formCookieCreate.querySelector('input[name="name"]').value;
        socket.emit("backend/cookie/create", {
            type: type,
            code: code,
            name: name,
            user_uuid: userUuid
        }, function(response) {
            socketStatusOverlay(response);
        })
    })
}

const formCookieUpdate = document.querySelector("#form_cookie-update");
if (formCookieUpdate) {
    formCookieUpdate.addEventListener("submit", function(event) {
        event.preventDefault();
        const type = formCookieUpdate.querySelector('.select[data-resource="type"] .select_option-active').dataset.resourceGroupUuid;
        const code = formCookieUpdate.querySelector('input[name="code"]').value;
        const name = formCookieUpdate.querySelector('input[name="name"]').value;
        const description = formCookieUpdate.querySelector('textarea[name="description"]').value;
        const businessUuid = formCookieUpdate.querySelector('.select[data-resource="business"] .select_option-active').dataset.resourceGroupUuid;
        console.log({
            user_uuid: userUuid,
            cookie_uuid: formCookieUpdate.dataset.uuid,
            type: type,
            code: code,
            name: name,
            description: description,
            business_uuid: businessUuid
        })
        socket.emit("backend/cookie/update", {
            user_uuid: userUuid,
            cookie_uuid: formCookieUpdate.dataset.uuid,
            type: type,
            code: code,
            name: name,
            description: description,
            business_uuid: businessUuid
        }, function(response) {
            socketStatusOverlay(response);
        })
    })
}