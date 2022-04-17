// --------------------------------------------------
// business edit form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formBusinessEdit = document.querySelector("#form_business-edit");
  formBusinessEdit.addEventListener("submit", function() {
    event.preventDefault();
    // compile the data for the server
    let businessUuid = formBusinessEdit.dataset.uuid;
    let name = formBusinessEdit.querySelector('input[name="name"]').value;
    let alias = formBusinessEdit.querySelector('input[name="alias"]').value;
    let street = formBusinessEdit.querySelector('input[name="street"]').value;
    let streetNumber = formBusinessEdit.querySelector('input[name="streetNumber"]').value;
    let postalCode = formBusinessEdit.querySelector('input[name="postalCode"]').value;
    let city = formBusinessEdit.querySelector('input[name="city"]').value;
    let countryUuid = formBusinessEdit.querySelector("#select_country").dataset.resourceGroupUuid;
    let referenceNumber = formBusinessEdit.querySelector('input[name="referenceNumber"]').value;
    let advisor = [];
    formBusinessEdit.querySelectorAll("#multi-select_results-advisor .multi-select_result").forEach(function(item) {
      advisor.push(item.dataset.uuid)
    })
    let membershipUuid = formBusinessEdit.querySelector("#select_membership").dataset.resourceGroupUuid;
    let emailUpdate = (formBusinessEdit.querySelector("#business_email_update").dataset.active === "true");
    let active = (formBusinessEdit.querySelector("#business_active").dataset.active === "true");
    let formData = {
      userUuid: userUuid,
      businessUuid: businessUuid,
      name: name,
      alias: alias,
      street: street,
      streetNumber: streetNumber,
      postalCode: postalCode,
      city: city,
      countryUuid: countryUuid,
      referenceNumber: referenceNumber,
      membershipUuid: membershipUuid,
      emailUpdate: emailUpdate,
      active: active,
      advisor: advisor
    }
    // emit the socket to the server
    socket.emit("backend/business/edit", formData);
  })
  // when the user submits the form using the button in the header
} catch(error) {
  console.log(error)
  // TO DO
}

// retreive the data from the server
socket.on("backend/business/edit", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// business add form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formBusinessAdd = document.querySelector("#form_business-add");
  //when the user submits the form using the button in the header
  formBusinessAdd.onsubmit = function(element) {
    element.preventDefault();
    // compile the data for the server
    let name = formBusinessAdd.querySelector('input[name="name"]').value;
    let alias = formBusinessAdd.querySelector('input[name="alias"]').value;
    let street = formBusinessAdd.querySelector('input[name="street"]').value;
    let streetNumber = formBusinessAdd.querySelector('input[name="streetNumber"]').value;
    let postalCode = formBusinessAdd.querySelector('input[name="postalCode"]').value;
    let city = formBusinessAdd.querySelector('input[name="city"]').value;
    let countryUuid = formBusinessAdd.querySelector("#select_country").dataset.resourceGroupUuid;
    let referenceNumber = formBusinessAdd.querySelector('input[name="referenceNumber"]').value;
    let membershipUuid = formBusinessAdd.querySelector("#select_membership").dataset.resourceGroupUuid;
    let emailUpdate = (formBusinessAdd.querySelector("#business_email_update").dataset.active === "true");
    let active = (formBusinessAdd.querySelector("#business_active").dataset.active === "true");
    let formData = {
      userUuid: userUuid,
      name: name,
      alias: alias,
      street: street,
      streetNumber: streetNumber,
      postalCode: postalCode,
      city: city,
      countryUuid: countryUuid,
      referenceNumber: referenceNumber,
      membershipUuid: membershipUuid,
      emailUpdate: emailUpdate,
      active: active
    }
    // emit the socket to the server
    socket.emit("backend/business/add", formData);
  }
} catch(error) {
  console.log(error)
  // TO DO
}

// retreive the data from the server
socket.on("backend/business/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// business import form
// --------------------------------------------------
try {
	let formImportBusiness = document.querySelector("#form-import_business");
  let importFile = formImportBusiness.querySelector('input[name="import_file"]');
  let formImportLinkTemplate = formImportBusiness.querySelector(".form-import_link-template");
  formImportLinkTemplate.addEventListener("click", function() {
    socket.emit("backend/import-template", "business");
  })
	formImportBusiness.addEventListener("submit", function(event) {
		event.preventDefault();
    let fileData = {
      buffer: importFile.files[0],
      type: importFile.files[0].name.split(".").pop()
    }
		socket.emit("backend/business/import", fileData);
	});
} catch(error) {
	console.log(error);
}

socket.on("backend/import-template", function(fileData) {
  // automatically download the file when the buffer is received from the host
  downloadBlob(fileData.buffer, fileData.name + "." + fileData.type);
  // visual feedback
  socketStatusOverlay(fileData);
})

socket.on("backend/business/import", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// business export form
// --------------------------------------------------
try {
	let formBusinessExport = document.querySelector("#form-export_business");
	formBusinessExport.addEventListener("submit", function(event) {
		event.preventDefault();
    // compile the data for the server
    let fileType = formBusinessExport.querySelector("#select_file-type").dataset.resourceGroupUuid;
		socket.emit("backend/business/export", fileType);
	});
} catch(error) {
	console.log(error);
}

socket.on("backend/business/export", function(fileData) {
  // automatically download the file when the buffer is received from the host
  downloadBlob(fileData.buffer, fileData.name + "." + fileData.type);
  socketStatusOverlay(fileData);
})
