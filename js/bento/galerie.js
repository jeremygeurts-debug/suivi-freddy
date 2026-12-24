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

  // Une vidéo se reconnaît à son extension ; sa vignette porte le même nom en .jpg
  const momentPhotos = (galerie || []).map((g) => {
    const isVideo = /\.(mp4|mov)$/i.test(g.photo_url || "");
    return {
      type: isVideo ? "video" : "moment",
      date: g.date_photo,
      created_at: g.created_at,
      url: g.photo_url,
      thumb: isVideo ? g.photo_url.replace(/\.(mp4|mov)$/i, ".jpg") : g.photo_url,
      badge: null,
      caption: g.legende || ""
    };
  });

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
  const lightboxVideo = document.getElementById("lightbox-video");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");

  function getFiltered() {
    // « Tout » ne montre que les photos : les vidéos ont leur propre catégorie
    return currentFilter === "all"
      ? allPhotos.filter((p) => p.type !== "video")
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
          <img src="${escapeHtml(item.thumb || item.url)}" alt="Freddy" loading="lazy" />
          ${item.type === "video" ? `<span class="gallery-play">▶</span>` : ""}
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

    stopVideo();
    const isVideo = item.type === "video";
    lightboxImg.hidden = isVideo;
    lightboxVideo.hidden = !isVideo;
    if (isVideo) {
      lightboxImg.removeAttribute("src");
      lightboxVideo.poster = item.thumb;
      lightboxVideo.src = item.url;
      lightboxVideo.play().catch(() => {}); // sinon, le bouton lecture reste disponible
    } else {
      lightboxImg.src = item.url;
    }
    const parts = [formatShortDate(item.date)];
    if (item.badge) parts.push(item.badge);
    if (item.caption) parts.push(item.caption);
    lightboxCaption.textContent = parts.join(" — ");

    prevBtn.style.display = index > 0 ? "flex" : "none";
    nextBtn.style.display = index < filtered.length - 1 ? "flex" : "none";

    lightbox.classList.add("open");
  }

  function stopVideo() {
    lightboxVideo.pause();
    lightboxVideo.removeAttribute("src");
    lightboxVideo.load();
  }

  function closeLightbox() {
    stopVideo();
    lightbox.classList.remove("open");
  }

  // Photos ou Vidéos ; les sous-catégories ne concernent que les photos
  const subFilters = document.getElementById("gallery-sub");
  let photoFilter = "all";
  document.querySelectorAll(".media-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const isVideo = btn.dataset.media === "video";
      currentFilter = isVideo ? "video" : photoFilter;
      subFilters.hidden = isVideo;
      // Le bouton « + » ouvre l'onglet d'ajout correspondant
      document.querySelector(".gallery-bento .bento-admin-btn").href = isVideo ? "admin.html#video" : "admin.html#galerie";
      document.querySelectorAll(".media-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderGallery();
    });
  });

  // Sous-catégories (Tout / Pesées / Moments)
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = photoFilter = btn.dataset.filter;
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
      closeLightbox();
    }
  });

  // Navigation clavier (ordinateur)
  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("open")) return;
    if (e.key === "ArrowLeft") showLightboxAt(currentIndex - 1);
    if (e.key === "ArrowRight") showLightboxAt(currentIndex + 1);
    if (e.key === "Escape") closeLightbox();
  });

  renderGallery();
}
