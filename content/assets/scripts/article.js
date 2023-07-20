// --------------------------------------------------
// article add form
// --------------------------------------------------
let overlayArticleCreate = document.querySelector(".overlay-article_create");
let buttonArticleCreate = document.querySelector('.button[data-resource="article"][data-action="create"]');
if (buttonArticleCreate) {
    buttonArticleCreate.addEventListener("click", function () {
        displayOverlay(overlayArticleCreate);
    })
}

let formArticleCreate = document.querySelector("#form_article-create");
if (formArticleCreate) {
    formArticleCreate.addEventListener("submit", function (event) {
        event.preventDefault();
        toggleOverlay(overlayProcess, true);
        let name = formArticleCreate.querySelector('input[name="name"]').value;
        let referenceNumber = formArticleCreate.querySelector('input[name="reference_number"]').value ? formArticleCreate.querySelector('input[name="reference_number"]').value : null;
        let type = formArticleCreate.dataset.type;
        socket.emit("backend/article/create", {
            user_uuid: userUuid,
            name: name,
            reference_number: referenceNumber,
            type: type
        })
        socket.on("backend/article/create", function (data) {
            socketStatusOverlay(data);
            toggleOverlay(overlayProcess, false);
        })
    })
}

// --------------------------------------------------
// article update form
// --------------------------------------------------
let formArticleUpdate = document.querySelector("#form_article-update");
if (formArticleUpdate) {
    let toggleArticleVersion = formArticleUpdate.querySelector('.toggle[data-resource="article"][data-attribute="version"]');
    let multiSelectArticleSection = formArticleUpdate.querySelector("#multi-select_article").closest(".form_input-container");
    let listArticleVersion = formArticleUpdate.querySelector('.list[data-content="article_version"]');
    toggleArticleVersion.addEventListener("click", function () {
        if (multiSelectArticleSection.dataset.enabled == "true") {
            multiSelectArticleSection.dataset.enabled = "false";
            if (listArticleVersion) {
                listArticleVersion.dataset.enabled = "true";
            }
        } else {
            multiSelectArticleSection.dataset.enabled = "true";
            if (listArticleVersion) {
                listArticleVersion.dataset.enabled = "false";
            }
        }
    })
    formArticleUpdate.addEventListener("submit", function (event) {
        event.preventDefault();
        toggleOverlay(overlayProcess, true);
        const referenceNumber = formArticleUpdate.querySelector('input[name="reference_number"]').value ? formArticleUpdate.querySelector('input[name="reference_number"]').value : null;
        const name = formArticleUpdate.querySelector('input[name="name"]').value;
        const version = (formArticleUpdate.querySelector('.toggle[data-resource="article"][data-attribute="version"]').dataset.active == "true");
        const description = formArticleUpdate.querySelector('textarea[name="editor-code_input"]').value;
        const priceCost = formArticleUpdate.querySelector('input[name="price_cost"]').value;
        const priceSales = formArticleUpdate.querySelector('input[name="price_sales"]').value;
        const active = (formArticleUpdate.querySelector('.toggle[data-resource="article"][data-attribute="active"]').dataset.active == "true");
        const uuid = formArticleUpdate.dataset.uuid;
        const vendorUuid = formArticleUpdate.querySelector('.select[data-resource="vendor"] .select_option-active').dataset.resourceGroupUuid;
        const tagInternal = [];
        formArticleUpdate.querySelectorAll("#multi-select_results-tag-internal .multi-select_result").forEach(function (item) {
            tagInternal.push(item.dataset.uuid)
        })
        const tagExternal = [];
        formArticleUpdate.querySelectorAll("#multi-select_results-tag-external .multi-select_result").forEach(function (item) {
            tagExternal.push(item.dataset.uuid)
        })
        const article = [];
        formArticleUpdate.querySelectorAll("#multi-select_results-article .multi-select_result").forEach(function (item) {
            article.push(item.dataset.uuid)
        })
        const membership = [];
        formArticleUpdate.querySelectorAll("#multi-select_results-membership .multi-select_result").forEach(function (item) {
            membership.push(item.dataset.uuid)
        })
        const field = [];
        formArticleUpdate.querySelectorAll('.form_section-element[data-type="field"]').forEach(function (item) {
            const input = item.querySelector('input[type="text"], input[type="number"], textarea');
            field.push({
                uuid: item.dataset.uuid,
                value: input.value
            })
        })
        socket.emit("backend/article/update", {
            uuid: uuid,
            user_uuid: userUuid,
            reference_number: referenceNumber,
            name: name,
            version: version,
            description: description,
            price_cost: priceCost,
            price_sales: priceSales,
            active: active,
            tag_internal: tagInternal,
            tag_external: tagExternal,
            article: article,
            membership: membership,
            field: field,
            vendor_uuid: vendorUuid
        }, function (response) {
            socketStatusOverlay(response)
            toggleOverlay(overlayProcess, false);
        })
    });
}


const overlayArticleImport = document.querySelector("#overlay-article-import");
if (overlayArticleImport) {
    const toggleArticleImport = document.querySelector("#toggle-article-import");
    toggleArticleImport.addEventListener("click", function() {
        displayOverlay(overlayArticleImport);  
    })
    const formArticleImport = overlayArticleImport.querySelector("#form-article-import");
    const fileDropzone = overlayArticleImport.querySelector(".file-dropzone");
    const inputFile = fileDropzone.querySelector('input[type="file"]');
    fileDropzone.addEventListener("dragover", function(event) {
        event.preventDefault()
    })
    fileDropzone.addEventListener("dragenter", function(event) {
        event.preventDefault()
    })
    fileDropzone.addEventListener("dragleave", function(event) {
        event.preventDefault()
    })
    fileDropzone.addEventListener("drop", async function(event) {
        event.preventDefault();
        inputFile.files = event.dataTransfer.files;
		function readFile() {
			return new Promise(function(resolve, reject) {
				const reader = new FileReader();
				reader.addEventListener("loadend", function(event) {
                    if (event.target.readyState === FileReader.DONE) {
                        resolve(reader.result)
                    }
				}, false);
				reader.readAsArrayBuffer(inputFile.files[0]);
			})
		}
		const buffer = await readFile();
        socket.transfer("backend/article/import", buffer, function(status) {
            
        })
        socket.on("backend/article/import", function(response) {
            if (response.status !== "success") {
                return
            }
            const { data } = response;
            const articleImportSummary = overlayArticleImport.querySelector("#article-import-summary");
            const table = document.createElement("table");
            const tableHeader = document.createElement("tr");
            for (const item of data.column) {
                const th = document.createElement("th");
                th.textContent = item;
                tableHeader.appendChild(th);
            }
            table.appendChild(tableHeader);
            for (const item of data.data) {
                const tr = document.createElement("tr");
                for (const value of Object.values(item)) {
                    const td = document.createElement("td");
                    td.textContent = value;
                    tr.appendChild(td);
                }
                table.appendChild(tr);
            }
            formArticleImport.dataset.uuid = data.uuid;
            articleImportSummary.appendChild(table);
        })
    })
    console.log(formArticleImport)
    formArticleImport.addEventListener("submit", function(event) {
        event.preventDefault();
        const { uuid } = formArticleImport.dataset;
        if (!uuid) {
            throw "no uuid found"
        }
        socket.emit("backend/article/import/confirm", uuid, function(response) {
            console.log(response)
            socketStatusOverlay(response)
        });
    })
}