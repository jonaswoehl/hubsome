try {
  let buttonBackupCreate = document.querySelector('.button[data-resource="backup"][date-action="create"]');
  buttonBackupCreate.addEventListener("click", function() {
    let overlayBackupCreate = document.querySelector(".overlay-backup_create");
    displayOverlay(overlayBackupCreate);
  })
} catch(error) {
  console.log(error)
}

let buttonBackupCreate = document.querySelector('.button[data-action="backup-create"]');
buttonBackupCreate.addEventListener("click", function() {
  socket.emit("backend/backup/create", {
    user_uuid: userUuid
  })
})
socket.on("backend/backup/create", function(data) {
  socketStatusOverlay(data);
  downloadBlob(data.buffer, "backup.json");
})
