// Administration : prévenir les abonnés après un ajout

// Les clés sont créées une seule fois, à la première ouverture de l'administration
async function prepareNotifications() {
  const { data, error } = await supabaseClient.from("notif_cles").select("id");
  if (error) return; // script Supabase pas encore installé
  if (data.length === 0) {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
    const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const publique = btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    const { error: insertError } = await supabaseClient.from("notif_cles").insert([{ id: 1, publique, privee: jwk.d }]);
    if (insertError && insertError.code !== "23505") return; // 23505 : déjà créées ailleurs
  }
  document.querySelectorAll(".notify-choice").forEach((el) => { el.dataset.ready = "1"; });
}

// Renvoie la phrase à ajouter au message de réussite. Un échec n'annule jamais l'ajout.
async function notifySubscribers(checkboxId, texte) {
  const box = document.getElementById(checkboxId);
  if (!box.checked || !box.closest(".notify-choice").dataset.ready) return "";
  try {
    const { data: { session } } = await supabaseClient.auth.getSession();
    const res = await fetch("/api/notifier", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token || ""}` },
      body: JSON.stringify({ titre: CONFIG.NOM_CHAT, texte })
    });
    if (!res.ok) throw new Error(res.status);
    const { deja, envoyes, total } = await res.json();
    if (deja) return " Les abonnés ont déjà été prévenus aujourd'hui.";
    if (total === 0) return " Personne n'est encore abonné aux notifications.";
    if (envoyes === 0) return " Aucun appareil n'a pu être prévenu.";
    return envoyes > 1 ? ` ${envoyes} appareils prévenus.` : " 1 appareil prévenu.";
  } catch (err) {
    console.error(err);
    return " Mais les abonnés n'ont pas pu être prévenus.";
  }
}
