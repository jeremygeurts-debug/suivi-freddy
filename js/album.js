// Album : toutes les photos, regroupées par mois
import { supabaseClient, initYearFilter } from "./utils.js";
import { buildPhotos, photoHtml, initLightbox } from "./photos.js";

const content = document.getElementById("album-content");
const monthName = (month) => {
  const text = new Date(month + "-15T12:00:00").toLocaleDateString("fr-BE", { month: "long", year: "numeric" });
  return text[0].toUpperCase() + text.slice(1);
};

// Supabase renvoie au maximum 1000 lignes par requête
async function fetchAll(table) {
  const rows = [];
  for (;;) {
    const { data, error } = await supabaseClient.from(table).select("*").order("id").range(rows.length, rows.length + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function loadAlbum() {
  const [mesures, galerie] = await Promise.all([fetchAll("mesures"), fetchAll("galerie")]);
  const allPhotos = buildPhotos(mesures, galerie);
  const buttons = document.querySelectorAll("#album-filters .filter-btn");
  const asked = new URLSearchParams(location.search).get("filtre");
  let type = ["pesee", "moment"].includes(asked) ? asked : "all";
  let year = "";
  let visible = [];

  function render() {
    buttons.forEach((b) => b.classList.toggle("active", b.dataset.filter === type));
    visible = allPhotos.filter((p) => (type === "all" || p.type === type) && p.date.startsWith(year));
    document.getElementById("album-count").textContent = `${visible.length} photo${visible.length > 1 ? "s" : ""}`;

    const months = new Map();
    visible.forEach((photo, index) => {
      const key = photo.date.slice(0, 7);
      if (!months.has(key)) months.set(key, []);
      months.get(key).push(photoHtml(photo, index));
    });
    content.innerHTML = [...months].map(([key, items]) => `
      <section class="card album-month">
        <h2>${monthName(key)} <span>${items.length}</span></h2>
        <div class="album-grid">${items.join("")}</div>
      </section>`).join("") || '<p class="empty-state">Aucune photo ici pour le moment.</p>';
  }

  buttons.forEach((btn) => btn.addEventListener("click", () => { type = btn.dataset.filter; render(); }));
  initYearFilter(document.getElementById("album-years"), allPhotos.map((p) => p.date), (y) => { year = y; render(); });
  initLightbox(content, () => visible);
  render();
}

loadAlbum().catch((err) => {
  console.error(err);
  content.innerHTML = '<p class="status-msg error" role="alert">Impossible de charger les photos. Vérifiez la connexion, puis rechargez la page.</p>';
});
