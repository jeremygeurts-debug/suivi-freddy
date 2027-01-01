// Bouton « M'avertir » de la page d'accueil
(async () => {
  const btn = document.getElementById("notif-btn");
  const help = document.getElementById("notif-help");
  const helpText = document.getElementById("notif-help-text");
  const client = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "freddy-notif" }
  });

  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  function explain(text) {
    helpText.textContent = text;
    help.showModal();
  }

  // Tant que le script Supabase n'est pas installé, le bouton reste caché
  const { data: publicKey, error } = await client.rpc("notif_cle_publique");
  if (error || !publicKey) return;

  if (!supported) {
    // Sur iPhone, les notifications n'existent que dans le site ouvert depuis son icône
    if (!isIos || navigator.standalone) return;
    btn.hidden = false;
    btn.addEventListener("click", () => explain(
      "Sur iPhone, mettez d'abord Freddy sur votre écran d'accueil avec le bouton juste en dessous. Ouvrez ensuite le site avec cette icône, puis touchez à nouveau « M'avertir »."
    ));
    return;
  }

  const save = async (sub) => {
    const { keys } = sub.toJSON();
    const { error } = await client.rpc("notif_abonner", { p_endpoint: sub.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth });
    if (error) throw error;
  };
  const show = (on) => { btn.textContent = on ? "🔕 Ne plus m'avertir" : "🔔 M'avertir des nouveautés"; };

  const existing = await navigator.serviceWorker.getRegistration("/");
  let sub = existing ? await existing.pushManager.getSubscription() : null;
  if (sub && Notification.permission === "granted") save(sub).catch(console.error);
  else sub = null;
  show(Boolean(sub));
  btn.hidden = false;

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      if (sub) {
        const { error } = await client.rpc("notif_desabonner", { p_endpoint: sub.endpoint });
        if (error) throw error;
        await sub.unsubscribe();
        sub = null;
        show(false);
        return;
      }
      if (await Notification.requestPermission() !== "granted") {
        explain("Les notifications sont bloquées sur cet appareil. Vous pouvez les autoriser dans les réglages du téléphone, à la ligne « Freddy » ou à celle de votre navigateur.");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const created = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))
      });
      await save(created);
      sub = created;
      show(true);
      await reg.showNotification("C'est noté !", { body: "Vous serez averti des prochaines nouvelles de Freddy.", icon: "/images/icone-192.png" });
    } catch (err) {
      console.error(err);
      explain("Ça n'a pas fonctionné. Vérifiez la connexion, puis réessayez.");
    } finally {
      btn.disabled = false;
    }
  });
})();
