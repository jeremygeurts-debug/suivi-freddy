// Photos et plein écran, partagés par la page d'accueil et l'album
import { formatWeight, formatShortDate, escapeHtml } from "./utils.js";

// Photos des pesées et photos libres, de la plus récente à la plus ancienne
export function buildPhotos(mesures, galerie) {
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

  return [...peseePhotos, ...momentPhotos].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.created_at || "").localeCompare(a.created_at || "");
  });
}

export function photoHtml(item, index) {
  return `
    <div class="gallery-item" data-index="${index}">
      <img src="${escapeHtml(item.url)}" alt="Freddy" loading="lazy" />
      ${item.badge ? `<span class="gallery-badge">${item.badge}</span>` : ""}
    </div>`;
}

// Plein écran : un appui sur une vignette de « container » ouvre la photo,
// et les flèches parcourent toutes les photos renvoyées par getPhotos()
export function initLightbox(container, getPhotos) {
  const lightbox = document.getElementById("lightbox");
  const img = document.getElementById("lightbox-img");
  const caption = document.getElementById("lightbox-caption");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");
  let current = -1;

  function showAt(index) {
    const photos = getPhotos();
    if (index < 0 || index >= photos.length) return;
    current = index;
    const item = photos[index];

    img.src = item.url;
    const parts = [formatShortDate(item.date)];
    if (item.badge) parts.push(item.badge);
    if (item.caption) parts.push(item.caption);
    caption.textContent = parts.join(" — ");

    prevBtn.style.display = index > 0 ? "flex" : "none";
    nextBtn.style.display = index < photos.length - 1 ? "flex" : "none";
    lightbox.classList.add("open");
  }

  container.addEventListener("click", (e) => {
    const card = e.target.closest(".gallery-item");
    if (card) showAt(Number(card.dataset.index));
  });
  prevBtn.addEventListener("click", (e) => { e.stopPropagation(); showAt(current - 1); });
  nextBtn.addEventListener("click", (e) => { e.stopPropagation(); showAt(current + 1); });
  lightbox.addEventListener("click", (e) => {
    if (e.target.id === "lightbox" || e.target.classList.contains("lightbox-close")) lightbox.classList.remove("open");
  });

  // Navigation clavier (ordinateur)
  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("open")) return;
    if (e.key === "ArrowLeft") showAt(current - 1);
    if (e.key === "ArrowRight") showAt(current + 1);
    if (e.key === "Escape") lightbox.classList.remove("open");
  });
}
