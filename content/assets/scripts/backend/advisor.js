/*
advisor add form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  const formAdvisorAdd = document.querySelector("#form_advisor-add");
  formAdvisorAdd.onsubmit = function(element) {
    element.preventDefault();
    let genderUuid = formAdvisorAdd.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formAdvisorAdd.querySelector('input[name="firstName"]').value;
    let lastName = formAdvisorAdd.querySelector('input[name="lastName"]').value;
    let email = formAdvisorAdd.querySelector('input[name="email"]').value;
    let phoneMobile = formAdvisorAdd.querySelector('input[name="phoneMobile"]').value;
    let phoneLandline = formAdvisorAdd.querySelector('input[name="phoneLandline"]').value;
    let businessUuid = formAdvisorAdd.querySelector("#select_business").dataset.resourceGroupUuid;
    let divisionUuid = formAdvisorAdd.querySelector("#select_division").dataset.resourceGroupUuid;
    let position = formAdvisorAdd.querySelector('input[name="position"]').value;
    let biography = formAdvisorAdd.querySelector('textarea[name="biography"]').value;
    let emailUpdate = (formAdvisorAdd.querySelector("#advisor_email_update").dataset.active === "true");
    let active = (formAdvisorAdd.querySelector("#advisor_active").dataset.active === "true");
    let formData = {
      userUuid: userUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      phoneMobile: phoneMobile,
      phoneLandline: phoneLandline,
      businessUuid: businessUuid,
      divisionUuid: divisionUuid,
      position: position,
      biography: biography,
      emailUpdate: emailUpdate,
      active: active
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
    let advisorUuid = formAdvisorEdit.querySelector('input[name="advisorUuid"]').value;
    let genderUuid = formAdvisorEdit.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formAdvisorEdit.querySelector('input[name="firstName"]').value;
    let lastName = formAdvisorEdit.querySelector('input[name="lastName"]').value;
    let email = formAdvisorEdit.querySelector('input[name="email"]').value;
    let phoneMobile = formAdvisorEdit.querySelector('input[name="phoneMobile"]').value;
    let phoneLandline = formAdvisorEdit.querySelector('input[name="phoneLandline"]').value;
    let businessUuid = formAdvisorEdit.querySelector("#select_business").dataset.resourceGroupUuid;
    let divisionUuid = formAdvisorEdit.querySelector("#select_division").dataset.resourceGroupUuid;
    let position = formAdvisorEdit.querySelector('input[name="position"]').value;
    let biography = formAdvisorEdit.querySelector('textarea[name="biography"]').value;
    let emailUpdate = (formAdvisorEdit.querySelector("#advisor_email_update").dataset.active === "true");
    let active = (formAdvisorEdit.querySelector("#advisor_active").dataset.active === "true");
    let formData = {
      userUuid: userUuid,
      advisorUuid: advisorUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      phoneMobile: phoneMobile,
      phoneLandline: phoneLandline,
      businessUuid: businessUuid,
      divisionUuid: divisionUuid,
      position: position,
      biography: biography,
      emailUpdate: emailUpdate,
      active: active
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
