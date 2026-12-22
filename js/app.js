import { supabaseClient } from "./utils.js";
import { initBentoInfos } from "./bento/infos.js";
import { initBentoGraphique } from "./bento/graphique.js";
import { initBentoGalerie } from "./bento/galerie.js";

function showLoadError() {
  const el = document.createElement("div");
  el.className = "status-msg error";
  el.setAttribute("role", "alert");
  el.textContent = "Impossible de charger toutes les données. Vérifiez la connexion, puis rechargez la page.";
  document.querySelector(".container").prepend(el);
}

async function loadApp() {
  const [mesuresRes, galerieRes] = await Promise.all([
    supabaseClient
      .from("mesures")
      .select("*")
      .order("date_mesure", { ascending: true })
      .order("created_at", { ascending: true }),
    supabaseClient
      .from("galerie")
      .select("*")
      .order("date_photo", { ascending: false })
      .order("created_at", { ascending: false })
  ]);

  const mesures = mesuresRes.error ? [] : mesuresRes.data || [];
  const galerie = galerieRes.error ? [] : galerieRes.data || [];

  if (mesuresRes.error || galerieRes.error) showLoadError();

  initBentoInfos(mesures);
  initBentoGraphique(mesures, galerie);
  initBentoGalerie(mesures, galerie);
}

loadApp();
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    window.location.reload();
  }
});

let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    hiddenAt = Date.now();
  } else if (
    document.visibilityState === "visible" &&
    hiddenAt &&
    Date.now() - hiddenAt > 5000
  ) {
    window.location.reload();
  }
});
