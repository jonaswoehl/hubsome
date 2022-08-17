/*
advisor add form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  let buttonAdvisorCreate = document.querySelector('.button[data-resource="advisor"][data-action="create"]');
  buttonAdvisorCreate.addEventListener("click", function() {
    let overlayAdvisorCreate = document.querySelector(".overlay-advisor_create");
    displayOverlay(overlayAdvisorCreate);
    let select = overlayAdvisorCreate.querySelectorAll(".select_option-container");
    select.forEach(function(selectItem) {
      setSelectOptionContainerHeight(selectItem);
    })
  })
} catch(error) {
  console.log(error)
}

try {
  const formAdvisorCreate = document.querySelector("#form_advisor-create");
  formAdvisorCreate.onsubmit = function(element) {
    element.preventDefault();
    let genderUuid = formAdvisorCreate.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formAdvisorCreate.querySelector('input[name="firstName"]').value;
    let lastName = formAdvisorCreate.querySelector('input[name="lastName"]').value;
    let email = formAdvisorCreate.querySelector('input[name="email"]').value;
    let businessUuid = formAdvisorCreate.querySelector("#select_business").dataset.resourceGroupUuid;
    let formData = {
      user_uuid: userUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      businessUuid: businessUuid,
    }
    console.log(formData)
    socket.emit("backend/advisor/add", formData)
  }
} catch(error) {
  console.log(error)
}

socket.on("backend/advisor/add", function(data) {
  socketStatusOverlay(data);
})

/*
advisor edit form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  const formAdvisorEdit = document.querySelector("#form_advisor-edit");
  formAdvisorEdit.onsubmit = function(element) {
    element.preventDefault();
    let advisorUuid = formAdvisorEdit.dataset.uuid;
    let genderUuid = formAdvisorEdit.querySelector("#select_gender").dataset.resourceGroupUuid;
    let title = formAdvisorEdit.querySelector('input[name="title"]').value;
    let firstName = formAdvisorEdit.querySelector('input[name="firstName"]').value;
    let lastName = formAdvisorEdit.querySelector('input[name="lastName"]').value;
    let email = formAdvisorEdit.querySelector('input[name="email"]').value;
    let phoneMobile = formAdvisorEdit.querySelector('input[name="phoneMobile"]').value;
    let phoneLandline = formAdvisorEdit.querySelector('input[name="phoneLandline"]').value;
    let businessUuid = formAdvisorEdit.querySelector("#select_business").dataset.resourceGroupUuid;
    let divisionUuid = formAdvisorEdit.querySelector("#select_division").dataset.resourceGroupUuid;
    let position = formAdvisorEdit.querySelector('input[name="position"]').value;
    let emailUpdate = (formAdvisorEdit.querySelector('.toggle[data-resource="advisor"][data-attribute="email_update"]').dataset.active === "true");
    let active = (formAdvisorEdit.querySelector('.toggle[data-resource="advisor"][data-attribute="active"]').dataset.active === "true");
    let property = [];
    formArticleUpdate.querySelectorAll('.form_section-element[data-type="property"]').forEach(function(item) {
      let input = item.querySelector('input[type="text"], input[type="number"], textarea');
      property.push({
        code: input.name,
        value: input.value
      })
    })
    let formData = {
      userUuid: userUuid,
      advisorUuid: advisorUuid,
      genderUuid: genderUuid,
      title: title,
      firstName: firstName,
      lastName: lastName,
      email: email,
      phoneMobile: phoneMobile,
      phoneLandline: phoneLandline,
      businessUuid: businessUuid,
      divisionUuid: divisionUuid,
      position: position,
      emailUpdate: emailUpdate,
      active: active,
      property: property
    }
    console.log(formData)
    socket.emit("backend/advisor/edit", formData)
    }
  } catch(error) {
    console.log(error)
}

// retrieve the status of the request
socket.on("backend/advisor/edit", function(data) {
  socketStatusOverlay(data);
})
