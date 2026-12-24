// Ajout de l'icône de Freddy sur l'écran d'accueil (iPhone et Android)
(() => {
  const btn = document.getElementById("install-btn");
  const help = document.getElementById("install-help");
  const steps = document.getElementById("install-steps");
  let prompt = null;

  const ua = navigator.userAgent;
  // Un iPad récent se présente comme un Mac, mais il a un écran tactile
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(ua);

  // Réservé aux téléphones et tablettes : rien sur PC, Mac ou Linux
  if (!isIos && !isAndroid) return;
  // Déjà ouvert depuis l'icône : le bouton ne sert à rien
  if (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone) return;
  btn.hidden = false;

  // Android (Chrome) permet de lancer l'installation directement
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    prompt = e;
  });
  window.addEventListener("appinstalled", () => { btn.hidden = true; });

  btn.addEventListener("click", async () => {
    if (prompt) {
      const event = prompt;
      prompt = null;
      event.prompt();
      return;
    }
    let list;
    if (isIos) {
      list = [
        "Touchez le bouton Partager (carré avec une flèche vers le haut). S'il n'est pas visible, touchez d'abord\u00a0···",
        "Faites défiler et touchez « Sur l'écran d'accueil »",
        "Touchez « Ajouter »"
      ];
    } else {
      list = [
        "Touchez le menu ⋮ en haut à droite",
        "Touchez « Ajouter à l'écran d'accueil » ou « Installer l'application »",
        "Confirmez"
      ];
    }
    steps.replaceChildren(...list.map((text) => Object.assign(document.createElement("li"), { textContent: text })));
    help.showModal();
  });
})();
