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

// Moins d'un an : mois et jours. À partir d'un an : années et mois.
export function computeAgeHtml(birthDateStr, now = new Date()) {
  if (!birthDateStr) return "—";
  const birth = new Date(birthDateStr + "T12:00:00");
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);

  // Anniversaire mensuel n° m (ramené à la fin du mois si le jour n'existe pas)
  const monthiversary = (m) => {
    const lastDay = new Date(birth.getFullYear(), birth.getMonth() + m + 1, 0).getDate();
    return new Date(birth.getFullYear(), birth.getMonth() + m, Math.min(birth.getDate(), lastDay), 12);
  };

  let months =
    (today.getFullYear() - birth.getFullYear()) * 12 +
    (today.getMonth() - birth.getMonth());
  if (monthiversary(months) > today) months--;
  if (months < 0) return '0<span class="stat-unit">jour</span>';

  const part = (n, unit) => `<span class="stat-age-part">${n}<span class="stat-unit">${unit}</span></span>`;

  if (months >= 12) {
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    const yearsHtml = part(years, years > 1 ? "ans" : "an");
    return remMonths > 0 ? `${yearsHtml} ${part(remMonths, "mois")}` : yearsHtml;
  }

  const days = Math.round((today - monthiversary(months)) / (1000 * 60 * 60 * 24));
  const daysHtml = part(days, days > 1 ? "jours" : "jour");
  if (months === 0) return daysHtml;
  return days > 0 ? `${part(months, "mois")} ${daysHtml}` : part(months, "mois");
}

// Durée entre deux pesées : jours, puis mois et jours, puis années et mois
export function formatDuration(fromDateStr, toDateStr) {
  if (fromDateStr === toDateStr) return "le même jour";
  const text = computeAgeHtml(fromDateStr, new Date(toDateStr + "T12:00:00"))
    .replace(/<span class="stat-unit">/g, " ")
    .replace(/<[^>]+>/g, "");
  return `en ${text}`;
}

// Boutons « Tout », 2027, 2026... : visibles dès que les dates couvrent deux années
export function initYearFilter(box, dates, onChange) {
  const years = [...new Set(dates.map((d) => d.slice(0, 4)))].sort().reverse();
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
