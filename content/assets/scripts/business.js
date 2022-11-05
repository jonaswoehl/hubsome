// --------------------------------------------------
// business edit form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
let overlayBusinessCreate = document.querySelector(".overlay-business_create");
let buttonBusinessCreate = document.querySelector('.button[data-resource="business"][data-action="create"]');
try {
  buttonBusinessCreate.addEventListener("click", function() {
    displayOverlay(overlayBusinessCreate)
  })
} catch(error) {
  console.log(error)
}

try {
  const formBusinessEdit = document.querySelector("#form_business-edit");
  formBusinessEdit.addEventListener("submit", function(event) {
    event.preventDefault();
    // compile the data for the server
    const businessUuid = formBusinessEdit.dataset.uuid;
    const name = formBusinessEdit.querySelector('input[name="name"]').value;
    const alias = formBusinessEdit.querySelector('input[name="alias"]').value;
    const street = formBusinessEdit.querySelector('input[name="street"]').value;
    const streetNumber = formBusinessEdit.querySelector('input[name="streetNumber"]').value;
    const postalCode = formBusinessEdit.querySelector('input[name="postalCode"]').value;
    const city = formBusinessEdit.querySelector('input[name="city"]').value;
    const countryUuid = formBusinessEdit.querySelector("#select_country").dataset.resourceGroupUuid;
    const referenceNumber = formBusinessEdit.querySelector('input[name="referenceNumber"]').value;
    const website = formBusinessEdit.querySelector('input[name="website"]').value;
    const advisor = [];
    formBusinessEdit.querySelectorAll("#multi-select_results-advisor .multi-select_result").forEach(function(item) {
      advisor.push(item.dataset.uuid)
    })
    const contact = [];
    formBusinessEdit.querySelectorAll("#multi-select_results-contact .multi-select_result").forEach(function(item) {
      contact.push(item.dataset.uuid)
    })
    const membershipUuid = formBusinessEdit.querySelector("#select_membership").dataset.resourceGroupUuid;
    const emailUpdate = (formBusinessEdit.querySelector('.toggle[data-resource="business"][data-attribute="email_update"]').dataset.active === "true");
    const active = (formBusinessEdit.querySelector('.toggle[data-resource="business"][data-attribute="active"]').dataset.active === "true");
    const formData = {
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
      website: website,
      membershipUuid: membershipUuid,
      emailUpdate: emailUpdate,
      active: active,
      advisor: advisor,
      contact: contact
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
  if (data.status == "success") {
    hideOverlay(overlayBusinessCreate);
  }
})

// --------------------------------------------------
// business add form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formBusinessCreate = document.querySelector("#form_business-create");
  //when the user submits the form using the button in the header
  formBusinessCreate.onsubmit = function(element) {
    element.preventDefault();
    // compile the data for the server
    const name = formBusinessCreate.querySelector('input[name="name"]').value;
    const alias = formBusinessCreate.querySelector('input[name="alias"]').value;
    const formData = {
      userUuid: userUuid,
      name: name,
      alias: alias
    }
    console.log(formData)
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
