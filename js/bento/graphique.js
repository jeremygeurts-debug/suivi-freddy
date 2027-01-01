import { formatWeight, formatShortDate, formatDuration, escapeHtml } from "../utils.js";

const toTime = (dateStr) => new Date(dateStr + "T12:00:00").getTime();
const timeToShortDate = (time) =>
  new Date(time).toLocaleDateString("fr-BE", { day: "2-digit", month: "2-digit", year: "2-digit" });

const timeMarkersPlugin = {
  id: "timeMarkers",
  beforeDatasetsDraw(chart, args, pluginOptions) {
    const mesures = pluginOptions.mesures;
    if (!mesures || mesures.length < 2) return;

    const { ctx, chartArea, scales } = chart;
    const xScale = scales.x;

    ctx.save();

    const first = new Date(mesures[0].date_mesure + "T12:00:00");
    const last = new Date(mesures[mesures.length - 1].date_mesure + "T12:00:00");
    let cursor = new Date(first.getFullYear(), first.getMonth() + 1, 1, 12, 0, 0);

    // Sur une longue période, seulement un mois sur 2, 3, 6 ou 12 pour que les noms restent lisibles
    const monthWidth = (chartArea.width / (last - first)) * 30.4 * 86400000;
    const step = [1, 2, 3, 6].find((n) => n * monthWidth >= 40) || 12;

      while (cursor <= last) {
        if (cursor.getMonth() % step !== 0) {
          cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1, 12, 0, 0);
          continue;
        }
        const x = xScale.getPixelForValue(cursor.getTime());
        const isYear = cursor.getMonth() === 0;

        ctx.beginPath();
        ctx.moveTo(x, chartArea.top);
        ctx.lineTo(x, chartArea.bottom);
        ctx.lineWidth = isYear ? 1.5 : 1;
        ctx.strokeStyle = isYear
          ? "rgba(200, 109, 59, 0.35)"
          : "rgba(160, 145, 130, 0.25)";
        ctx.setLineDash(isYear ? [] : [4, 4]);
        ctx.stroke();

        const label = isYear
          ? String(cursor.getFullYear())
          : cursor.toLocaleDateString("fr-BE", { month: "short" });

        ctx.setLineDash([]);
        ctx.font = isYear
          ? "700 10px -apple-system, BlinkMacSystemFont, sans-serif"
          : "500 10px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillStyle = isYear
          ? "rgba(200, 109, 59, 0.75)"
          : "rgba(130, 118, 108, 0.65)";
        ctx.textAlign = "left";
        // Trop près du bord droit, le texte serait coupé : on attend qu'il ait la place
        if (x + 4 + ctx.measureText(label).width <= chartArea.right) {
          ctx.fillText(label, x + 4, chartArea.top + 11);
        }

        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1, 12, 0, 0);
      }

    ctx.restore();
  }
};

// Dates réparties à intervalles égaux, de la première à la dernière pesée :
// leur nombre dépend de la largeur, elles ne peuvent donc pas se superposer
function spreadDateTicks(scale) {
  const { min, max } = scale;
  // Une seule date de pesée : on n'affiche que celle-là
  const points = scale.chart.data.datasets[0].data;
  if (points.length && points.every((p) => p.x === points[0].x)) {
    scale.ticks = [{ value: points[0].x }];
    return;
  }
  const days = Math.round((max - min) / 86400000);
  const room = Math.max(2, Math.floor(scale.chart.width / 85));
  const steps = Math.min(room, 7, days + 1) - 1;
  if (steps < 1) {
    scale.ticks = [{ value: min }];
    return;
  }
  scale.ticks = Array.from({ length: steps + 1 }, (_, i) => ({ value: min + ((max - min) * i) / steps }));
}

function getOrCreateTooltip(chart) {
  const parent = chart.canvas.parentNode;
  parent.style.position = "relative";

  let tooltipEl = parent.querySelector(".custom-chart-tooltip");
  if (!tooltipEl) {
    tooltipEl = document.createElement("div");
    tooltipEl.className = "custom-chart-tooltip";
    Object.assign(tooltipEl.style, {
      position: "absolute",
      pointerEvents: "none",
      background: "rgba(38, 33, 29, 0.92)",
      color: "#ffffff",
      borderRadius: "10px",
      padding: "8px 10px",
      fontSize: "12px",
      lineHeight: "1.35",
      boxShadow: "0 6px 18px rgba(0, 0, 0, 0.22)",
      transition: "opacity 0.12s ease",
      opacity: "0",
      zIndex: "20",
      textAlign: "center",
      whiteSpace: "nowrap"
    });
    parent.appendChild(tooltipEl);
  }
  return tooltipEl;
}

// Boutons « Tout », 2027, 2026... : visibles dès que les pesées couvrent deux années
function initYearFilter(mesures, onChange) {
  const box = document.getElementById("chart-years");
  const years = [...new Set(mesures.map((m) => m.date_mesure.slice(0, 4)))].sort().reverse();
  if (years.length < 2) return;

  const buttons = ["", ...years].map((year) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter-btn";
    btn.textContent = year || "Tout";
    btn.addEventListener("click", () => {
      select(btn);
      onChange(year);
    });
    return btn;
  });
  const select = (active) => buttons.forEach((b) => {
    b.classList.toggle("active", b === active);
    b.setAttribute("aria-pressed", b === active);
  });
  select(buttons[0]);
  box.replaceChildren(...buttons);
  box.hidden = false;
}

export function initBentoGraphique(mesures, galerie = []) {
  if (!mesures || mesures.length === 0) return;

  const galerieByDate = new Map();
  for (const g of galerie) {
    if (g.date_photo && g.photo_url && !galerieByDate.has(g.date_photo)) {
      galerieByDate.set(g.date_photo, g.photo_url);
    }
  }

  // Pesées affichées : toutes, ou celles de l'année choisie
  let visibles = mesures;
  const toPoints = (list) => list.map((m) => ({ x: toTime(m.date_mesure), y: m.poids_g }));

  const ctx = document.getElementById("growthChart").getContext("2d");
  const chart = new Chart(ctx, {
    type: "line",
    data: {
      datasets: [
        {
          label: "Poids",
          data: toPoints(visibles),
          borderColor: "#c86d3b",
          backgroundColor: "rgba(200, 109, 59, 0.12)",
          borderWidth: 3,
          pointBackgroundColor: "#ffffff",
          pointBorderColor: "#c86d3b",
          pointBorderWidth: 2.5,
          pointRadius: 5,
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        timeMarkers: { mesures: visibles },
        tooltip: {
          enabled: false,
          external: (context) => {
            const { chart, tooltip } = context;
            const tooltipEl = getOrCreateTooltip(chart);

            if (tooltip.opacity === 0) {
              tooltipEl.style.opacity = "0";
              return;
            }

            const dataIndex = tooltip.dataPoints?.[0]?.dataIndex;
            const mesure = visibles[dataIndex];
            if (!mesure) return;

            const photoUrl = mesure.photo_url || galerieByDate.get(mesure.date_mesure) || null;

            const previous = mesures[mesures.indexOf(mesure) - 1];
            const diffText = previous
              ? `${formatWeight(mesure.poids_g - previous.poids_g, true)} ${formatDuration(previous.date_mesure, mesure.date_mesure)}`
              : "1re pesée";

            tooltipEl.innerHTML = `
              ${photoUrl ? `<img src="${escapeHtml(photoUrl)}" alt="Freddy" style="display:block; width:88px; height:88px; object-fit:cover; border-radius:6px; margin:0 auto 6px;" />` : ""}
              <div style="font-weight:700;">${formatShortDate(mesure.date_mesure)}</div>
              <div style="color:#f3c8ae; font-weight:600;">${formatWeight(mesure.poids_g)}</div>
              <div style="font-size:11px; opacity:0.8;">${diffText}</div>
            `;

            tooltipEl.style.opacity = "1";

            const w = tooltipEl.offsetWidth;
            const h = tooltipEl.offsetHeight;
            const maxW = chart.canvas.parentNode.clientWidth;

            let left = tooltip.caretX - w / 2;
            left = Math.max(6, Math.min(left, maxW - w - 6));

            let top = tooltip.caretY - h - 12;
            if (top < 4) {
              top = tooltip.caretY + 12;
            }

            tooltipEl.style.left = `${left}px`;
            tooltipEl.style.top = `${top}px`;
          }
        }
      },
      scales: {
        y: {
          ticks: {
            callback: (val) => formatWeight(val)
          },
          grid: { color: "rgba(232, 223, 213, 0.6)" }
        },
        x: {
          type: "linear",
          bounds: "data",
          afterBuildTicks: spreadDateTicks,
          ticks: { autoSkip: false, maxRotation: 0, callback: (val) => timeToShortDate(val) },
          grid: { display: false }
        }
      }
    },
    plugins: [timeMarkersPlugin]
  });

  initYearFilter(mesures, (year) => {
    visibles = year ? mesures.filter((m) => m.date_mesure.startsWith(year)) : mesures;
    chart.data.datasets[0].data = toPoints(visibles);
    chart.options.plugins.timeMarkers.mesures = visibles;
    // Une seule pesée dans l'année : on la centre sur un mois
    const seule = new Set(visibles.map((m) => m.date_mesure)).size === 1 ? toTime(visibles[0].date_mesure) : null;
    chart.options.scales.x.min = seule ? seule - 15 * 86400000 : undefined;
    chart.options.scales.x.max = seule ? seule + 15 * 86400000 : undefined;
    chart.update();
  });
}
