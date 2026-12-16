import { formatWeight, formatShortDate } from "./utils.js";

export function initBentoGalerie(mesures, galerie) {
  const peseePhotos = (mesures || [])
    .filter((m) => m.photo_url)
    .map((m) => ({
      type: "pesee",
      date: m.date_mesure,
      created_at: m.created_at,
      url: m.photo_url,
      badge: formatWeight(m.poids_g),
      caption: m.commentaire || ""
    }));

  const momentPhotos = (galerie || []).map((g) => ({
    type: "moment",
    date: g.date_photo,
    created_at: g.created_at,
    url: g.photo_url,
    badge: null,
    caption: g.legende || ""
  }));

  const allPhotos = [...peseePhotos, ...momentPhotos].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.created_at || "").localeCompare(a.created_at || "");
  });

  let currentFilter = "all";
  const grid = document.getElementById("gallery-grid");
  const empty = document.getElementById("gallery-empty");
  const lightbox = document.getElementById("lightbox");

  function getFiltered() {
    return currentFilter === "all"
      ? allPhotos
      : allPhotos.filter((p) => p.type === currentFilter);
  }

  function renderGallery() {
    const filtered = getFiltered();
    if (filtered.length === 0) {
      grid.innerHTML = "";
      empty.style.display = "block";
      return;
    }

    empty.style.display = "none";
    grid.innerHTML = filtered
      .map(
        (item, idx) => `
        <div class="gallery-item" data-index="${idx}">
          <img src="${item.url}" alt="Freddy" loading="lazy" />
          ${item.badge ? `<span class="gallery-badge">${item.badge}</span>` : ""}
        </div>
      `
      )
      .join("");
  }

  // Filtres (Toutes / Pesées / Moments)
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.filter;
      document
        .querySelectorAll(".filter-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderGallery();
    });
  });

  // Ouverture Lightbox
  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".gallery-item");
    if (!card) return;
    const item = getFiltered()[Number(card.dataset.index)];
    if (!item) return;

    document.getElementById("lightbox-img").src = item.url;
    const parts = [formatShortDate(item.date)];
    if (item.badge) parts.push(item.badge);
    if (item.caption) parts.push(item.caption);
    document.getElementById("lightbox-caption").textContent = parts.join(" — ");
    lightbox.classList.add("open");
  });

  // Fermeture Lightbox
  lightbox.addEventListener("click", (e) => {
    if (e.target.id === "lightbox" || e.target.classList.contains("lightbox-close")) {
      lightbox.classList.remove("open");
    }
  });

  renderGallery();
}
