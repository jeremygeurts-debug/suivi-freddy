import { buildPhotos, photoHtml, initLightbox } from "../photos.js";

const ALBUM_LABELS = { all: "Voir toutes les photos", pesee: "Voir toutes les pesées", moment: "Voir tous les moments" };

// Seulement les dernières photos : les autres sont dans l'album
export function initBentoGalerie(mesures, galerie) {
  const allPhotos = buildPhotos(mesures, galerie);
  const limit = window.matchMedia("(min-width: 600px)").matches ? 8 : 6;
  let currentFilter = "all";

  const grid = document.getElementById("gallery-grid");
  const empty = document.getElementById("gallery-empty");
  const albumLink = document.getElementById("album-link");

  const getFiltered = () =>
    currentFilter === "all" ? allPhotos : allPhotos.filter((p) => p.type === currentFilter);

  function renderGallery() {
    const filtered = getFiltered();
    empty.style.display = filtered.length ? "none" : "block";
    grid.innerHTML = filtered.slice(0, limit).map(photoHtml).join("");

    albumLink.hidden = filtered.length <= limit;
    albumLink.textContent = `${ALBUM_LABELS[currentFilter]} (${filtered.length})`;
    albumLink.href = currentFilter === "all" ? "album.html" : `album.html?filtre=${currentFilter}`;
  }

  // Filtres (Toutes / Pesées / Moments)
  const buttons = document.querySelectorAll(".gallery-header .filter-btn");
  buttons.forEach((btn) => btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    buttons.forEach((b) => b.classList.toggle("active", b === btn));
    renderGallery();
  }));

  initLightbox(grid, getFiltered);
  renderGallery();
}
