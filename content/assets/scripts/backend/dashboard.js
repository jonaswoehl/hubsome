// --------------------------------------------------
// overview chart
// --------------------------------------------------
// --------------------
// fetching the data from the server
// --------------------
socket.emit("backend/dashboard/chart", {
  type: "overview",
  timescale: "month",
  segment: "day",
  range: "current"
});
socket.on("backend/dashboard/chart", function(data) {
  // ----------
  // chart rendering
  // ----------
})
// --------------------
// tiles
// --------------------
let kpiHeaderTrend = document.querySelectorAll(".kpi-header_trend");
kpiHeaderTrend.forEach(function(kpiHeaderTrendItem) {
  if (parseInt(kpiHeaderTrendItem.textContent) < 0) {
    kpiHeaderTrendItem.dataset.negative = "true";
  }
})
// --------------------
// filter overlay
// --------------------
let overlayDashboardChartMainFilter = document.querySelector(".overlay-dashboard_chart-main-filter");
let filterToggle = document.querySelector('.icon-toggle[data-target="chart-main-filter"]');
filterToggle.addEventListener("click", function() {
  displayOverlay(overlayDashboardChartMainFilter)
})

let chartMainLabelItem = document.querySelectorAll(".chart-main-label-item");
chartMainLabelItem.forEach(function(item) {
  item.addEventListener("mouseover", function() {
    document.querySelector("#chart-main").dataset.defocus = "true"
  })
  item.addEventListener("mouseout", function() {
    delete document.querySelector("#chart-main").dataset.defocus
  })
})
