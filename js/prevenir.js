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
  // L'état est lu sur le serveur : il peut avoir changé depuis un autre appareil
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  document.getElementById("notif-switch-card").hidden = false;
  showNotifState(!user.user_metadata?.notif_coupe);
}

function showNotifState(on) {
  document.getElementById("notif-switch").checked = on;
  document.getElementById("notif-switch-text").textContent = on
    ? "Actives : les abonnés sont prévenus de vos ajouts."
    : "Coupées : personne n'est prévenu. Les abonnés sont conservés.";
  document.querySelectorAll(".notify-choice").forEach((el) => {
    if (on) el.dataset.ready = "1";
    else delete el.dataset.ready;
  });
}

// Interrupteur général, valable pour tous les appareils
document.getElementById("notif-switch").addEventListener("change", async (e) => {
  const on = e.target.checked;
  e.target.disabled = true;
  try {
    const { error } = await supabaseClient.auth.updateUser({ data: { notif_coupe: !on } });
    if (error) throw error;
    showNotifState(on);
  } catch (err) {
    console.error(err);
    showNotifState(!on);
    showStatus(`Les notifications n'ont pas pu être ${on ? "réactivées" : "coupées"}. Vérifiez la connexion, puis réessayez.`, "error");
  } finally {
    e.target.disabled = false;
  }
});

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
    const { coupe, deja, envoyes, total } = await res.json();
    if (coupe) return " Les notifications sont coupées.";
    if (deja) return " Les abonnés ont déjà été prévenus aujourd'hui.";
    if (total === 0) return " Personne n'est encore abonné aux notifications.";
    if (envoyes === 0) return " Aucun appareil n'a pu être prévenu.";
    return envoyes > 1 ? ` ${envoyes} appareils prévenus.` : " 1 appareil prévenu.";
  } catch (err) {
    console.error(err);
    return " Mais les abonnés n'ont pas pu être prévenus.";
  }
}
