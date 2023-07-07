// --------------------------------------------------
// overview chart
// --------------------------------------------------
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
const overlayDashboardChartMainFilter = document.querySelector(".overlay-dashboard_chart-main-filter");
const filterToggle = document.querySelector('.icon-toggle[data-target="chart-main-filter"]');

const formDashboardChartMainFilter = document.querySelector("#form-dashboard_chart-main-filter");
if (formDashboardChartMainFilter) {
  filterToggle.addEventListener("click", function() {
    displayOverlay(overlayDashboardChartMainFilter)
  })
  formDashboardChartMainFilter.addEventListener("submit", function(event) {
    event.preventDefault();
    socket.emit("backend/user/config/dashboard/chart/main", {
      user_uuid: userUuid,
      resource: {
        api: {
          request: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-api-request"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-api-request"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-api-request"][data-attribute="background"]').dataset.value : null
            }
          }
        },
        business: {
          create: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-business-create"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-business-create"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-business-create"][data-attribute="background"]').dataset.value : null
            }
          }
        },
        member: {
          create: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-member-create"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-member-create"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-member-create"][data-attribute="background"]').dataset.value : null
            }
          },
          signin: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-member-signin"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-member-signin"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-member-signin"][data-attribute="background"]').dataset.value : null
            }
          }
        },
        page: {
          view: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-page-view"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-page-view"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-page-view"][data-attribute="background"]').dataset.value : null
            }
          }
        },
        user: {
          create: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-user-create"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-user-create"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-user-create"][data-attribute="background"]').dataset.value : null
            }
          },
          signin: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-user-signin"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-user-signin"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-user-signin"][data-attribute="background"]').dataset.value : null
            }
          }
        },
        share: {
          create: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-share-create"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-share-create"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-share-create"][data-attribute="background"]').dataset.value : null
            }
          },
          view: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-share-view"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-share-view"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-share-view"][data-attribute="background"]').dataset.value : null
            }
          }
        },
        file: {
          upload: {
            visible: document.querySelector('.toggle[data-resource="dashboard-chart-main-file-upload"][data-attribute="visible"]').dataset.active == "true" ? true : false,
            color: {
              background: document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-file-upload"][data-attribute="background"]').dataset.value !== "" ? document.querySelector('.color-picker[data-type="hex"][data-resource="dashboard-chart-main-file-upload"][data-attribute="background"]').dataset.value : null
            }
          }
        }
      }
    })
  })
}
socket.on("backend/user/config/dashboard/chart/main", function(response) {
  if (response.status === "success") {
    socket.emit("backend/render/dashboard/chart/main", function(response) {
      if (response.status === "success") {
        const chartMainCurrent = document.querySelector(".chart-main");
        if (chartMainCurrent) {
          chartMainCurrent.remove()
        }
        const insertHtml = document.createRange().createContextualFragment(response.html);
        const chart = document.querySelector(".chart");
        chart.appendChild(insertHtml);
        destroyChartMain();
        hideOverlay(overlayDashboardChartMainFilter)
      }
    })
  }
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
