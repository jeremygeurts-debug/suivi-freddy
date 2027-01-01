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

    // Les photos voisines sont chargées d'avance, pour un balayage fluide
    [photos[index + 1], photos[index - 1]].forEach((p) => { if (p) new Image().src = p.url; });
  }

  initSwipe(lightbox, img, {
    canMove: (step) => Boolean(getPhotos()[current + step]),
    move: (step) => showAt(current + step),
    close: () => lightbox.classList.remove("open")
  });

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

// Au doigt : gauche ou droite pour changer de photo, vers le bas pour fermer
function initSwipe(area, img, { canMove, move, close }) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let start = null; // position de départ du doigt
  let axis = null; // "x" ou "y", fixé dès les premiers pixels
  let dx = 0;
  let dy = 0;
  let busy = false;

  const place = (x, y = 0, ms = 0) => {
    img.style.transition = ms ? `transform ${ms}ms ease-out, opacity ${ms}ms ease-out` : "none";
    img.style.transform = x || y ? `translate(${x}px, ${y}px)` : "";
    img.style.opacity = y > 0 ? String(Math.max(0.3, 1 - y / 400)) : "";
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reset = () => { start = null; axis = null; dx = 0; dy = 0; };

  area.addEventListener("touchstart", (e) => {
    // Deux doigts, ou photo agrandie : on laisse le zoom du téléphone
    const zoomed = window.visualViewport && window.visualViewport.scale > 1.05;
    if (busy) return;
    if (e.touches.length > 1 || zoomed) {
      if (axis) place(0, 0, 150);
      reset();
      return;
    }
    reset();
    start = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
  }, { passive: true });

  area.addEventListener("touchmove", (e) => {
    if (busy) { e.preventDefault(); return; }
    if (!start || e.touches.length > 1) return;
    dx = e.touches[0].clientX - start.x;
    dy = e.touches[0].clientY - start.y;
    if (!axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    e.preventDefault(); // la page derrière ne doit pas défiler
    if (axis === "x") place(canMove(dx < 0 ? 1 : -1) ? dx : dx / 4); // résistance au bout de la liste
    if (axis === "y") place(0, Math.max(0, dy));
  }, { passive: false });

  area.addEventListener("touchend", async () => {
    if (!start || busy) return;
    const fast = Date.now() - start.time < 250;
    const step = dx < 0 ? 1 : -1;
    const swiped = axis === "x" && canMove(step) && Math.abs(dx) > (fast ? 30 : area.clientWidth / 4);
    const closed = axis === "y" && dy > (fast ? 50 : 110);
    const moved = Boolean(axis);
    reset();

    if (closed) {
      close();
      place(0);
    } else if (swiped) {
      busy = true;
      const width = area.clientWidth;
      if (!calm) {
        place(-step * width, 0, 160);
        await wait(160);
      }
      move(step);
      await Promise.race([img.decode().catch(() => {}), wait(600)]);
      if (!calm) {
        place(step * width);
        void img.offsetWidth; // applique la position avant de l'animer
      }
      place(0, 0, calm ? 0 : 180);
      busy = false;
    } else if (moved) {
      place(0, 0, 150);
    }
  });

  area.addEventListener("touchcancel", () => {
    if (axis && !busy) place(0, 0, 150);
    reset();
  });
}
