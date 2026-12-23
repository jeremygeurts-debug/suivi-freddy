import { formatWeightHtml, formatShortDate, computeAgeHtml } from "../utils.js";

export function initBentoInfos(mesures) {
  const catName = CONFIG.CAT_NAME || CONFIG.NAME || "Freddy";
  const birthDate =
    CONFIG.BIRTH_DATE ||
    CONFIG.DATE_NAISSANCE ||
    CONFIG.CAT_BIRTH_DATE ||
    CONFIG.birthDate;

  document.getElementById("stat-name").textContent = catName;
  document.getElementById("stat-age").innerHTML = computeAgeHtml(birthDate);
  if (birthDate) {
    document.getElementById("stat-birth").textContent = `(né le ${formatShortDate(birthDate)})`;
  }

  if (!mesures || mesures.length === 0) return;

  const last = mesures[mesures.length - 1];
  document.getElementById("stat-weight").innerHTML = formatWeightHtml(last.poids_g);
  document.getElementById("stat-last-date").textContent = `(le ${formatShortDate(last.date_mesure)})`;

  if (mesures.length >= 2) {
    const prev = mesures[mesures.length - 2];
    const diffG = last.poids_g - prev.poids_g;
    const dLast = new Date(last.date_mesure + "T12:00:00");
    const dPrev = new Date(prev.date_mesure + "T12:00:00");
    const days = Math.round((dLast - dPrev) / (1000 * 60 * 60 * 24));

    document.getElementById("stat-diff").innerHTML = formatWeightHtml(diffG, true);
    document.getElementById("stat-days").textContent =
      days === 0 ? "le même jour" : `en ${days} jour${days > 1 ? "s" : ""}`;
  } else {
    document.getElementById("stat-diff").textContent = "—";
    document.getElementById("stat-days").textContent = "1re pesée";
  }
}
