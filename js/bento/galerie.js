import { formatWeight, formatShortDate, escapeHtml } from "../utils.js";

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

  // Les anciennes vidéos (.mp4, .mov) ne sont pas affichées
  const momentPhotos = (galerie || []).filter((g) => !/\.(mp4|mov)$/i.test(g.photo_url || "")).map((g) => ({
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
  let currentIndex = -1;

  const grid = document.getElementById("gallery-grid");
  const empty = document.getElementById("gallery-empty");
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");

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
          <img src="${escapeHtml(item.url)}" alt="Freddy" loading="lazy" />
          ${item.badge ? `<span class="gallery-badge">${item.badge}</span>` : ""}
        </div>
      `
      )
      .join("");
  }

  function showLightboxAt(index) {
    const filtered = getFiltered();
    if (index < 0 || index >= filtered.length) return;

    currentIndex = index;
    const item = filtered[index];

    lightboxImg.src = item.url;
    const parts = [formatShortDate(item.date)];
    if (item.badge) parts.push(item.badge);
    if (item.caption) parts.push(item.caption);
    lightboxCaption.textContent = parts.join(" — ");

    prevBtn.style.display = index > 0 ? "flex" : "none";
    nextBtn.style.display = index < filtered.length - 1 ? "flex" : "none";

    lightbox.classList.add("open");
  }

  // Filtres (Toutes / Pesées / Moments)
  document.querySelectorAll(".gallery-header .filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.filter;
      document
        .querySelectorAll(".gallery-header .filter-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderGallery();
    });
  });

  // Ouverture Lightbox
  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".gallery-item");
    if (!card) return;
    showLightboxAt(Number(card.dataset.index));
  });

  // Navigation flèches
  prevBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    showLightboxAt(currentIndex - 1);
  });

  nextBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    showLightboxAt(currentIndex + 1);
  });

  // Fermeture Lightbox
  lightbox.addEventListener("click", (e) => {
    if (e.target.id === "lightbox" || e.target.classList.contains("lightbox-close")) {
      lightbox.classList.remove("open");
    }
  });

  // Navigation clavier (ordinateur)
  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("open")) return;
    if (e.key === "ArrowLeft") showLightboxAt(currentIndex - 1);
    if (e.key === "ArrowRight") showLightboxAt(currentIndex + 1);
    if (e.key === "Escape") lightbox.classList.remove("open");
  });

  renderGallery();
}
