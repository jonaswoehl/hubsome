/*
member edit form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  let buttonMemberAdd = document.querySelector('.button[data-resource="member"][data-action="create"]');
  buttonMemberAdd.addEventListener("click", function() {
    let overlayMemberCreate = document.querySelector(".overlay-member_create");
    displayOverlay(overlayMemberCreate);
    let select = overlayMemberCreate.querySelectorAll(".select_option-container");
    select.forEach(function(selectItem) {
      setSelectOptionContainerHeight(selectItem);
    })
  })
} catch(error) {
  console.log(error)
}

try {
  const formMemberEdit = document.querySelector("#form_member-edit");
  let iconMemberImpersonate = document.querySelector("#icon-member_impersonate");
  iconMemberImpersonate.addEventListener("click", function() {
    socket.emit("backend/signin/create", {
      resource: "member",
      uuid: formMemberEdit.dataset.uuid
    })
  })
  socket.on("backend/signin/create", function(data) {
    console.log(data)
    if (data.status == "success") {
      writeToClipboard(data.signin_url);
    }
  })
  // when the user submits the form using the button in the header
  formMemberEdit.addEventListener("submit", function(event) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let genderUuid = formMemberEdit.querySelector("#select_gender").dataset.resourceGroupUuid;
    let memberUuid = formMemberEdit.dataset.uuid;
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
  })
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
  const formMemberCreate = document.querySelector("#form_member-create");
  formMemberCreate.onsubmit = function(element) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let genderUuid = formMemberCreate.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formMemberCreate.querySelector('input[name="firstName"]').value;
    let lastName = formMemberCreate.querySelector('input[name="lastName"]').value;
    let email = formMemberCreate.querySelector('input[name="email"]').value;
    let businessUuid = formMemberCreate.querySelector("#select_business").dataset.resourceGroupUuid;
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      businessUuid: businessUuid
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
