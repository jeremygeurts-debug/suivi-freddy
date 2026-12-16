import { formatWeight, formatShortDate } from "./utils.js";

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
    }
  });
}
