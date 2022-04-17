/*
member edit form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  const formMemberEdit = document.querySelector("#form_member-edit");
  // when the user submits the form using the button in the header
  formMemberEdit.onsubmit = function(element) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let genderUuid = formMemberEdit.querySelector("#select_gender").dataset.resourceGroupUuid;
    let memberUuid = formMemberEdit.querySelector('input[name="memberUuid"]').value;
    let firstName = formMemberEdit.querySelector('input[name="firstName"]').value;
    let lastName = formMemberEdit.querySelector('input[name="lastName"]').value;
    let email = formMemberEdit.querySelector('input[name="email"]').value;
    let businessUuid = formMemberEdit.querySelector("#select_business").dataset.resourceGroupUuid;
    let membershipUuid = formMemberEdit.querySelector("#select_membership").dataset.resourceGroupUuid;
    let active = (formMemberEdit.querySelector("#member_active").dataset.active === "true");
    let emailUpdate = (formMemberEdit.querySelector("#member_email_update").dataset.active === "true");
    // structure the data for submitting
    let formData = {
      userUuid: userUuid,
      genderUuid: genderUuid,
      memberUuid: memberUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      businessUuid: businessUuid,
      membershipUuid: membershipUuid,
      active: active,
      emailUpdate: emailUpdate
    }
    // emit the socket to the server
    socket.emit("backend/member/edit", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/member/edit", function(data) {
  socketStatusOverlay(data);
})

/*
member add form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  const formMemberAdd = document.querySelector("#form_member-add");
  formMemberAdd.onsubmit = function(element) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let genderUuid = formMemberAdd.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formMemberAdd.querySelector('input[name="firstName"]').value;
    let lastName = formMemberAdd.querySelector('input[name="lastName"]').value;
    let email = formMemberAdd.querySelector('input[name="email"]').value;
    let businessUuid = formMemberAdd.querySelector("#select_business").dataset.resourceGroupUuid;
    let membershipUuid = formMemberAdd.querySelector("#select_membership").dataset.resourceGroupUuid;
    let active = (formMemberAdd.querySelector("#member_active").dataset.active === "true");
    let emailUpdate = (formMemberAdd.querySelector("#member_email_update").dataset.active === "true");
    let createdBy = formMemberAdd.querySelector('input[name="userUuid"]').value;
    // structure the data for submitting
    let formData = {
      userUuid: userUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      businessUuid: businessUuid,
      membershipUuid: membershipUuid,
      active: active,
      emailUpdate: emailUpdate,
      createdBy: createdBy
    };
    // emit the socket to the server
    socket.emit("backend/member/add", formData);
  }
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/member/add", function(data) {
  socketStatusOverlay(data);
})
