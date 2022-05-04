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
