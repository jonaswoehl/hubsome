const formLocaleUpdate = document.querySelector("#form_locale-update");

if (formLocaleUpdate) {
    formLocaleUpdate.addEventListener("submit", function(event) {
        event.preventDefault();
        const localeUpdated = formLocaleUpdate.querySelectorAll('.locale-item[data-update="true"]');
        const updated = [];
        localeUpdated.forEach(function(item) {
            const result = {
                uuid: item.dataset.uuid
            }
            const input = item.querySelectorAll('input[type="text"]');
            input.forEach(function(inputItem) {
                result[inputItem.dataset.language] = inputItem.value
            })
            updated.push(result)
        })
        socket.emit("backend/locale/update", updated, function(response) {
            socketStatusOverlay(response);
            console.log(response)
        })
    })

    const localeInput = document.querySelectorAll('.locale-item input[type="text"]');
    localeInput.forEach(function(localeInputItem) {
        localeInputItem.addEventListener("input", function() {
            localeInputItem.closest(".locale-item").dataset.update = "true"
        })
    })
}