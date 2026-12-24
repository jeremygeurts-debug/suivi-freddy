// Partage du site avec le menu de l'appareil (Messages, WhatsApp, Messenger...)
(() => {
  const btn = document.getElementById("share-btn");
  const data = {
    title: "Suivi de Freddy",
    text: "Viens voir Freddy grandir 🐱",
    url: "https://suivi-freddy.vercel.app/"
  };
  const label = btn.textContent;

  btn.addEventListener("click", async () => {
    try {
      if (navigator.share) return await navigator.share(data);
      // Ordinateurs sans menu de partage : on copie le lien à sa place
      await navigator.clipboard.writeText(data.url);
      btn.textContent = "Lien copié ✓";
    } catch (err) {
      if (err.name === "AbortError") return; // menu fermé sans partager
      btn.textContent = data.url;
    }
    setTimeout(() => { btn.textContent = label; }, 4000);
  });
})();
