// --------------------------------------------------
// navigation add
// --------------------------------------------------
const overlayNavigationAdd = document.querySelector(".overlay-navigation_create");
if (overlayNavigationAdd) {
  const buttonNavigationAdd = document.querySelector('.button[data-resource="navigation"][data-action="create"]');
  buttonNavigationAdd.addEventListener("click", function() {
    displayOverlay(overlayNavigationAdd);
  })
}

const formNavigationAdd = document.querySelector("#form_navigation-create");
if (formNavigationAdd) {
  formNavigationAdd.addEventListener("submit", function(event) {
    event.preventDefault();
    const name = formNavigationAdd.querySelector('input[name="name"]').value;
    const code = formNavigationAdd.querySelector('input[name="code"]').value;
    socket.emit("backend/navigation/add", {
      name: name,
      code: code
    }, function(response) {
      socketStatusOverlay(response)
    })
  })
}

const formNavigationEdit = document.querySelector("#form_navigation-edit");
if (formNavigationEdit) {
  // --------------------------------------------------
  // section toggle
  // --------------------------------------------------
  const settingNavigationSection = formNavigationEdit.querySelectorAll(".expand");
  // process each element of a particular navigation individually
  for (const sectionItem of settingNavigationSection) {
    makeDraggable(sectionItem);
    addSectionEventListener(sectionItem)
  }

  function addSectionEventListener(sectionItem) {
    const deleteIcon = sectionItem.querySelector('.icon-toggle[data-action="delete"]');
    deleteIcon.addEventListener("click", function() {
      console.log("click")
      sectionItem.remove();
    })
    // expand header title updates
    const expandHeaderTitle = sectionItem.querySelector(".expand-header_title");
    const sectionTitle = sectionItem.querySelector('input[name="title"]');
    expandHeaderTitle.textContent = sectionTitle.value ? sectionTitle.value : "{Titel definieren}";
    sectionTitle.addEventListener("input", function() {
        expandHeaderTitle.textContent = sectionTitle.value
    })
    // subdivided updates
    const toggleSubdivided = sectionItem.querySelector('.toggle[data-attribute="subdivided"]');
    sectionItem.dataset.subdivided = toggleSubdivided.dataset.active === "true";
    toggleSubdivided.addEventListener("click", function() {
        sectionItem.dataset.subdivided = toggleSubdivided.dataset.active === "true" ? "true" : "false" 
    })
  }
  // --------------------------------------------------
  // navigation update
  // --------------------------------------------------
  formNavigationEdit.addEventListener("submit", async function(event) {
    event.preventDefault();
    const section = [];
    const navigationSection = formNavigationEdit.querySelectorAll(".expand");
    const avatarUpdated = [];
    for (const sectionItem of navigationSection) {
      const navigationSectionItem = sectionItem.querySelectorAll('.multi-select[data-resource="item"] .multi-select_result[data-visible="true"]');
      const itemUuid = [];
      for (const item of navigationSectionItem) {
        if (item.offsetParent !== null) {
          itemUuid.push(item.dataset.uuid)
        }
      }
      section.push({
        uuid: "uuid" in sectionItem.dataset && sectionItem.dataset.uuid !== "undefined" ? sectionItem.dataset.uuid : null,
        title: sectionItem.querySelector(".expand-header_title").textContent,
        subdivided: sectionItem.querySelector('.toggle[data-attribute="subdivided"]').dataset.active === "true",
        item: itemUuid
      })
      const fileDropzoneUpdated = sectionItem.querySelector('.file-dropzone[data-update="true"]');
      console.log(fileDropzoneUpdated)
      if (fileDropzoneUpdated) {
        await uploadFile(fileDropzoneUpdated, {
          progress: {
            overlay: true
          }
        })
      }
    }
    const navigation = {
      uuid: formNavigationEdit.dataset.uuid,
      code: formNavigationEdit.querySelector('input[name="code"]').value,
      name: formNavigationEdit.querySelector('input[name="name"]').value
    }
    console.log(section)
    socket.emit("backend/navigation/update", {
      navigation: navigation,
      section: section
    }, function(response) {
      socketStatusOverlay(response)
    });
  })

   // --------------------------------------------------
   // section add
   // --------------------------------------------------
   const sectionAddToggle = formNavigationEdit.querySelector("#section-add-toggle");
   let insertCount = 0;
   sectionAddToggle.addEventListener("click", function() {
      const expandLast = formNavigationEdit.querySelectorAll(".expand");
      const expandTemplate = expandLast[expandLast.length - 1].cloneNode(true);
      delete expandTemplate.dataset.uuid;
      expandTemplate.querySelector(".expand-header_title").textContent = "{insert section title}";
      expandTemplate.querySelector(".expand-header_description").textContent = expandTemplate.querySelector(".expand-header_description").textContent.replace(/[0-9]/gm, "0")
      addExpandEventListener(expandTemplate);
      // clear default values
      expandTemplate.querySelectorAll(".multi-select_option").forEach(function(item) {
         item.dataset.visible = "false"
      })
      expandTemplate.querySelectorAll(".multi-select_results").forEach(function(item) {
         item.innerHTML = "";
      })
      expandTemplate.querySelectorAll('input[type="text"]').forEach(function(item) {
         console.log(item)
         item.value = "";
      })
      expandTemplate.querySelectorAll('img').forEach(function(item) {
         console.log(item)
         item.src = "";
      })
      addSectionEventListener(expandTemplate)
      const dropIndicator = document.createElement("div");
      dropIndicator.classList.add("drop-indicator");
      if (insertCount !== 0) {
         formNavigationEdit.insertBefore(dropIndicator, sectionAddToggle)         
      }
      formNavigationEdit.insertBefore(expandTemplate, sectionAddToggle)
      insertCount++;
      console.log(expandTemplate)
   })
}


// --------------------------------------------------
// title edit of expand
// --------------------------------------------------


