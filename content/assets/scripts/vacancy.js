try {
    const buttonVacancyCreate = document.querySelector('.button[data-resource="vacancy"][data-action="create"]');
    buttonVacancyCreate.addEventListener("click", function () {
        const overlayVacancyCreate = document.querySelector("#overlay-vacancy-create");
        displayOverlay(overlayVacancyCreate);
        let select = overlayVacancyCreate.querySelectorAll(".select_option-container");
        select.forEach(function (selectItem) {
            setSelectOptionContainerHeight(selectItem);
        })
    })
} catch (error) {
    console.log(error)
}

const formVacancyCreate = document.querySelector("#form-vacancy-create");
if (formVacancyCreate) {
    formVacancyCreate.addEventListener("submit", function(event) {
        event.preventDefault();
        socket.emit("backend/vacancy/create", {
            title: formVacancyCreate.querySelector('input[name="title"]').value,
            business_uuid: formVacancyCreate.querySelector('select[name="business"]').value,
            user_uuid: userUuid
        }, function(response) {
            socketStatusOverlay(response)
        })
    })
}

const formVacancyUpdate = document.querySelector("#form-vacancy-update");
if (formVacancyUpdate) {
    formVacancyUpdate.addEventListener("submit", async function(event) {
        event.preventDefault();
		const coverUploadForm = formVacancyUpdate.querySelector('.file-dropzone[data-drop-media-resource-group="cover"]')
		if (coverUploadForm.dataset.update == "true") {
			await uploadFile(coverUploadForm, {
				progress: {
					overlay: true
				}
			})
		}
        const uuid = formVacancyUpdate.dataset.uuid;
        const title = formVacancyUpdate.querySelector('input[name="title"]').value;
        const description = formVacancyUpdate.querySelector('textarea[name="description"]').value;
        const assignment = formVacancyUpdate.querySelector('.editor[data-property="assignment"] textarea').value;
        const qualification = formVacancyUpdate.querySelector('.editor[data-property="qualification"] textarea').value;
        const benefit = formVacancyUpdate.querySelector('.editor[data-property="benefit"] textarea').value;
        const active = formVacancyUpdate.querySelector('.toggle[data-resource="vacancy"][data-attribute="active"]').dataset.active === "true";
        const start_at = formVacancyUpdate.querySelector('input[type="date"][name="start-at"]').value;
        const end_at = formVacancyUpdate.querySelector('input[type="date"][name="end-at"]').value;
        const business_uuid = formVacancyUpdate.querySelector('select[name="business"]').value;
        const division_uuid = formVacancyUpdate.querySelector('select[name="division"]').value;
        console.log({
            uuid,
            title,
            description,
            assignment,
            qualification,
            benefit,
            start_at,
            end_at,
            business_uuid,
            division_uuid,
            active,
            user_uuid: userUuid
        })
        socket.emit("backend/vacancy/update", {
            uuid,
            title,
            description,
            assignment,
            qualification,
            benefit,
            start_at,
            end_at,
            business_uuid,
            division_uuid,
            active,
            user_uuid: userUuid
        }, function(response) {
            socketStatusOverlay(response)
        })
    })
}