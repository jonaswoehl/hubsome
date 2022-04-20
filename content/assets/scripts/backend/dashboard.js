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
// const chartLabels = Object.keys(data.user.signin);
// // process the data from the server into the correct format
// let userSigninCount = [];
// Object.entries(data.user.signin).forEach(function(item) {
//   userSigninCount.push(item[1].length)
// });
// let shareCount = [];
// Object.entries(data.share.create).forEach(function(item) {
//   shareCount.push(item[1].length)
// });
// let fileUploadCount = [];
// Object.entries(data.file.upload).forEach(function(item) {
//   fileUploadCount.push(item[1].length)
// });
// let memberCreateCount = [];
// Object.entries(data.member.create).forEach(function(item) {
//   memberCreateCount.push(item[1].length)
// });

let kpiHeaderTrend = document.querySelectorAll(".kpi-header_trend");
kpiHeaderTrend.forEach(function(kpiHeaderTrendItem) {
  if (parseInt(kpiHeaderTrendItem.innerHTML) > 0) {
    kpiHeaderTrendItem.dataset.positive = true;
  } else {
    kpiHeaderTrendItem.dataset.positive = false;
    kpiHeaderTrendItem.innerHTML = kpiHeaderTrendItem.innerHTML.replace("-", "");
  }
})

function externalTooltip(context) {
  console.log(context)
  let chartTooltip = document.querySelector(".chart_tooltip");
  if (context.tooltip.opacity == 1) {
    chartTooltip.innerHTML = "";
    let heading = document.createElement("h3");
    heading.classList.add("chart-tooltip_title");
    heading.textContent = context.tooltip.title;
    chartTooltip.appendChild(heading);
    context.tooltip.dataPoints.forEach(function(item) {
      let divItem = document.createElement("div");
      divItem.classList.add("chart-tooltip_item");
      let divPreview = document.createElement("div");
      divPreview.classList.add("chart-tooltip-item_preview");
      divPreview.style.backgroundColor = item.dataset.backgroundColor;
      divItem.appendChild(divPreview)
      let divLabel = document.createElement("div");
      divLabel.textContent = item.dataset.label;
      divLabel.classList.add("chart-tooltip-item_label");
      divItem.appendChild(divLabel);
      let divValue = document.createElement("div");
      divValue.textContent = item.raw;
      divValue.classList.add("chart-tooltip-item_value");
      divItem.appendChild(divValue)
      chartTooltip.appendChild(divItem)
    })
    chartTooltip.dataset.visible = "true";
  } else {
    chartTooltip.dataset.visible = "false";
  }
}
