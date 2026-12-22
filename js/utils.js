export const supabaseClient = window.supabase.createClient(
  CONFIG.SUPABASE_URL,
  CONFIG.SUPABASE_KEY
);

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function formatWeight(grams, showSign = false) {
  const abs = Math.abs(grams);
  const sign = showSign ? (grams >= 0 ? "+" : "-") : (grams < 0 ? "-" : "");
  if (abs >= 1000) {
    const kg = (abs / 1000)
      .toFixed(2)
      .replace(".", ",")
      .replace(/,00$/, "")
      .replace(/(,\d)0$/, "$1");
    return `${sign}${kg} Kg`;
  }
  return `${sign}${Math.round(abs)} gr`;
}

export function formatWeightHtml(grams, showSign = false) {
  const abs = Math.abs(grams);
  const sign = showSign ? (grams >= 0 ? "+" : "-") : (grams < 0 ? "-" : "");
  if (abs >= 1000) {
    const kg = (abs / 1000)
      .toFixed(2)
      .replace(".", ",")
      .replace(/,00$/, "")
      .replace(/(,\d)0$/, "$1");
    return `${sign}${kg}<span class="stat-unit">Kg</span>`;
  }
  return `${sign}${Math.round(abs)}<span class="stat-unit">gr</span>`;
}

export function formatShortDate(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit"
  });
}

export function computeAgeHtml(birthDateStr) {
  if (!birthDateStr) return "—";
  const birth = new Date(birthDateStr + "T12:00:00");
  const now = new Date();
  let months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months--;
  if (months < 0) months = 0;

  if (months >= 12) {
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    const yLabel = `an${years > 1 ? "s" : ""}`;
    return remMonths > 0
      ? `${years}<span class="stat-unit">${yLabel}</span> ${remMonths}<span class="stat-unit">mois</span>`
      : `${years}<span class="stat-unit">${yLabel}</span>`;
  }
  return `${months}<span class="stat-unit">mois</span>`;
}
