import { formatWeight, formatShortDate } from "./utils.js";

const timeMarkersPlugin = {
  id: "timeMarkers",
  beforeDatasetsDraw(chart, args, pluginOptions) {
    const mesures = pluginOptions.mesures;
    if (!mesures || mesures.length < 2) return;

    const { ctx, chartArea, scales } = chart;
    const xScale = scales.x;

    ctx.save();

    for (let i = 1; i < mesures.length; i++) {
      const dPrev = new Date(mesures[i - 1].date_mesure + "T12:00:00");
      const dCurr = new Date(mesures[i].date_mesure + "T12:00:00");
      if (dCurr <= dPrev) continue;

      const xPrev = xScale.getPixelForValue(i - 1);
      const xCurr = xScale.getPixelForValue(i);

      // Premier jour du mois suivant la pesée précédente
      let cursor = new Date(dPrev.getFullYear(), dPrev.getMonth() + 1, 1, 12, 0, 0);

      while (cursor <= dCurr) {
        const ratio = (cursor - dPrev) / (dCurr - dPrev);
        const x = xPrev + ratio * (xCurr - xPrev);
        const isYear = cursor.getMonth() === 0;

        // Ligne verticale
        ctx.beginPath();
        ctx.moveTo(x, chartArea.top);
        ctx.lineTo(x, chartArea.bottom);
        ctx.lineWidth = isYear ? 1.5 : 1;
        ctx.strokeStyle = isYear
          ? "rgba(200, 109, 59, 0.35)"
          : "rgba(160, 145, 130, 0.25)";
        ctx.setLineDash(isYear ? [] : [4, 4]);
        ctx.stroke();

        // Étiquette discrète en haut de la ligne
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
        ctx.fillText(label, x + 4, chartArea.top + 11);

        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1, 12, 0, 0);
      }
    }

    ctx.restore();
  }
};

export function initBentoGraphique(mesures) {
  if (!mesures || mesures.length === 0) return;

  const ctx = document.getElementById("growthChart").getContext("2d");
  new Chart(ctx, {
    type: "line",
    data: {
      labels: mesures.map((m) => formatShortDate(m.date_mesure)),
      datasets: [
        {
          label: "Poids",
          data: mesures.map((m) => m.poids_g),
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
        timeMarkers: { mesures },
        tooltip: {
          callbacks: {
            label: (ctx) => formatWeight(ctx.parsed.y)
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
          grid: { display: false }
        }
      }
    },
    plugins: [timeMarkersPlugin]
  });
}
