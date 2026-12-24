// Partage du site : menu du téléphone, ou fenêtre de choix sur ordinateur
(() => {
  const btn = document.getElementById("share-btn");
  const dialog = document.getElementById("share-dialog");
  const copyBtn = document.getElementById("share-copy");
  const data = {
    title: "Suivi de Freddy",
    text: "Viens voir Freddy grandir 🐱",
    url: "https://suivi-freddy.vercel.app/"
  };
  const url = encodeURIComponent(data.url);
  const message = encodeURIComponent(`${data.text} ${data.url}`);
  document.getElementById("share-whatsapp").href = `https://wa.me/?text=${message}`;
  document.getElementById("share-facebook").href = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
  document.getElementById("share-mail").href = `mailto:?subject=${encodeURIComponent(data.title)}&body=${message}`;

  const ua = navigator.userAgent;
  // Un iPad récent se présente comme un Mac, mais il a un écran tactile
  const isMobile = /iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  btn.addEventListener("click", async () => {
    if (isMobile && navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (err) {
        if (err.name === "AbortError") return; // menu fermé sans partager
      }
    }
    copyBtn.textContent = "🔗 Copier le lien";
    dialog.showModal();
  });

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(data.url);
      copyBtn.textContent = "Lien copié ✓";
    } catch (err) {
      copyBtn.textContent = data.url; // à sélectionner à la main
    }
  });
})();
