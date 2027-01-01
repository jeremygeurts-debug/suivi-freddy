    const supabaseClient = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
      auth: { experimental: { passkey: true } }
    });
    let currentMode = "scale";
    let computedGrams = null;
    let lastKnownWeightG = null;
    let recentItems = [];
    let editingId = null;
    let editingOldPhotoUrl = null;

    // Date du jour à l'heure locale (toISOString donne la date UTC)
    function localToday() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
    const todayStr = localToday();

    const PAGE_SIZE = 10;
    let measuresLimit = PAGE_SIZE;
    let galerieLimit = PAGE_SIZE;
    let galerieItems = [];

    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function showMoreButton(container, onClick) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary";
      btn.style.marginTop = "12px";
      btn.textContent = "Voir plus";
      btn.addEventListener("click", () => { btn.disabled = true; onClick(); });
      container.appendChild(btn);
    }

    function showListError(container) {
      container.innerHTML = `<p style="color: var(--danger); font-size: 0.9rem;">Impossible de charger la liste. Vérifiez la connexion, puis rechargez la page.</p>`;
    }
    document.getElementById("date_mesure").value = todayStr;

    function formatWeight(grams) {
      if (grams >= 1000) {
        const kg = (grams / 1000).toFixed(2).replace(".", ",").replace(/,00$/, "").replace(/(,\d)0$/, "$1");
        return `${kg} Kg`;
      }
      return `${Math.round(grams)} gr`;
    }

    function switchTab(tab) {
      clearStatus();
      document.getElementById("tab-pesee").classList.toggle("active", tab === "pesee");
      document.getElementById("tab-galerie").classList.toggle("active", tab === "galerie");
      document.getElementById("panel-pesee").style.display = tab === "pesee" ? "block" : "none";
      document.getElementById("panel-galerie").style.display = tab === "galerie" ? "block" : "none";
      document.getElementById("tab-stats").classList.toggle("active", tab === "stats");
      document.getElementById("panel-stats").style.display = tab === "stats" ? "block" : "none";
      if (tab === "stats") loadStats();
    }

    function showStatus(msg, type) {
      const el = document.getElementById("status-msg");
      el.textContent = msg;
      el.className = `status-msg ${type}`;
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function clearStatus() {
      const el = document.getElementById("status-msg");
      el.className = "status-msg";
      el.textContent = "";
    }

    function parseDecimal(val) {
      if (!val) return NaN;
      return parseFloat(val.trim().replace(",", "."));
    }

    function setMode(mode) {
      currentMode = mode;
      document.getElementById("btn-mode-scale").classList.toggle("active", mode === "scale");
      document.getElementById("btn-mode-direct").classList.toggle("active", mode === "direct");
      document.getElementById("scale-fields").style.display = mode === "scale" ? "block" : "none";
      document.getElementById("direct-fields").style.display = mode === "direct" ? "block" : "none";
      updateWeightCalc();
    }

    function updateWeightCalc() {
      const preview = document.getElementById("calc-preview");
      const resultEl = document.getElementById("calc-result");
      const submitBtn = document.getElementById("submit-btn");

      computedGrams = null;
      preview.classList.remove("error");

      if (currentMode === "scale") {
        const seul = parseDecimal(document.getElementById("poids_seul").value);
        const avec = parseDecimal(document.getElementById("poids_avec").value);
        if (isNaN(seul) || isNaN(avec)) {
          preview.style.display = "none";
          submitBtn.disabled = true;
          return;
        }
        const diffG = Math.round((avec - seul) * 1000);
        preview.style.display = "block";
        if (diffG <= 0) {
          preview.classList.add("error");
          resultEl.textContent = "Le poids avec Freddy doit être plus grand";
          submitBtn.disabled = true;
          return;
        }
        computedGrams = diffG;
      } else {
        const direct = parseDecimal(document.getElementById("poids_direct").value);
        if (isNaN(direct) || direct <= 0) {
          preview.style.display = "none";
          submitBtn.disabled = true;
          return;
        }
        computedGrams = Math.round(direct * 1000);
        preview.style.display = "block";
      }

      resultEl.textContent = formatWeight(computedGrams);
      submitBtn.disabled = false;
    }

    ["poids_seul", "poids_avec", "poids_direct"].forEach(id => {
      document.getElementById(id).addEventListener("input", updateWeightCalc);
    });

    document.getElementById("photo-input").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      const preview = document.getElementById("photo-preview");
      if (file) {
        preview.src = URL.createObjectURL(file);
        preview.style.display = "block";
        // La date de prise de vue remplit la date de la pesée (pas en modification)
        if (!editingId) {
          const photoDate = await readExifDate(file);
          if (photoDate) document.getElementById("date_mesure").value = toInputDate(photoDate);
        }
      } else if (editingOldPhotoUrl) {
        preview.src = editingOldPhotoUrl;
        preview.style.display = "block";
      } else {
        preview.style.display = "none";
      }
    });

async function readExifDate(file) {
    let photoDate = null;

    try {
      if (window.exifr) {
        const exif = await window.exifr.parse(file, [
          "DateTimeOriginal",
          "CreateDate",
          "ModifyDate"
        ]);
        if (exif) {
          const rawDate = exif.DateTimeOriginal || exif.CreateDate || exif.ModifyDate;
          if (rawDate instanceof Date && !isNaN(rawDate)) {
            photoDate = rawDate;
          } else if (typeof rawDate === "string") {
            const parsed = new Date(rawDate.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3"));
            if (!isNaN(parsed)) photoDate = parsed;
          }
        }
      }
    } catch (err) {
      console.warn("Erreur lecture EXIF :", err);
    }

      return photoDate;
    }

    function toInputDate(d) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    // Photos libres choisies, en attente d'envoi : chacune a sa date et sa légende
    let galPhotos = [];

    function updateGalSubmit() {
      const btn = document.getElementById("gal-submit-btn");
      const n = galPhotos.length;
      btn.disabled = n === 0;
      btn.textContent = n > 1 ? `Ajouter ${n} photos à la galerie` : "Ajouter à la galerie";
      document.getElementById("gal-pick-label").textContent = n ? "📷 Ajouter d'autres photos" : "📷 Choisir ou prendre des photos";
    }

    function removeGalPhoto(photo) {
      URL.revokeObjectURL(photo.preview);
      photo.row.remove();
      galPhotos = galPhotos.filter((p) => p !== photo);
      updateGalSubmit();
    }

    function addGalPhoto(file, taken) {
      const photo = { file, taken: taken.getTime(), preview: URL.createObjectURL(file), row: document.createElement("div") };
      photo.row.className = "gal-row";
      photo.row.innerHTML = `
        <img alt="Aperçu de la photo" />
        <div class="gal-row-fields">
          <input type="date" aria-label="Date de la photo" required />
          <input type="text" aria-label="Légende" placeholder="Légende" />
        </div>
        <button type="button" class="gal-row-remove" aria-label="Retirer cette photo">✕</button>`;
      photo.row.querySelector("img").src = photo.preview;
      [photo.dateInput, photo.legendInput] = photo.row.querySelectorAll("input");
      photo.dateInput.value = toInputDate(taken);
      photo.row.querySelector("button").addEventListener("click", () => removeGalPhoto(photo));
      document.getElementById("gal-selection").appendChild(photo.row);
      galPhotos.push(photo);
    }

    document.getElementById("gal-photo-input").addEventListener("change", async (e) => {
      const files = [...e.target.files];
      if (files.length === 0) return;
      e.target.disabled = true;
      document.getElementById("gal-submit-btn").disabled = true;
      document.getElementById("gal-pick-label").textContent = "Lecture des photos...";
      for (const file of files) {
        // Date de prise de vue, sinon date du fichier
        const taken = await readExifDate(file) || new Date(file.lastModified || Date.now());
        addGalPhoto(file, taken);
      }
      e.target.value = ""; // permet de choisir d'autres photos ensuite
      e.target.disabled = false;
      updateGalSubmit();
    });

    function startEdit(id) {
      const item = recentItems.find(x => x.id === id);
      if (!item) return;

      clearStatus();
      editingId = item.id;
      editingOldPhotoUrl = item.photo_url || null;

      document.getElementById("date_mesure").value = item.date_mesure;
      document.getElementById("commentaire").value = item.commentaire || "";
      document.getElementById("photo-input").value = "";

      setMode("direct");
      document.getElementById("poids_direct").value = (item.poids_g / 1000).toFixed(2).replace(".", ",");
      updateWeightCalc();

      const preview = document.getElementById("photo-preview");
      if (editingOldPhotoUrl) {
        preview.src = editingOldPhotoUrl;
        preview.style.display = "block";
        document.getElementById("photo-label").textContent = "Remplacer la photo actuelle (optionnel)";
      } else {
        preview.style.display = "none";
        document.getElementById("photo-label").textContent = "Ajouter une photo (optionnelle)";
      }

      const dateFr = new Date(item.date_mesure + "T12:00:00").toLocaleDateString("fr-BE");
      document.getElementById("edit-banner-text").textContent = `Modification du ${dateFr}`;
      document.getElementById("edit-banner").classList.add("active");
      document.getElementById("submit-btn").textContent = "Enregistrer les modifications";
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function cancelEdit() {
      editingId = null;
      editingOldPhotoUrl = null;
      document.getElementById("edit-banner").classList.remove("active");
      document.getElementById("date_mesure").value = localToday();
      document.getElementById("poids_seul").value = "";
      document.getElementById("poids_avec").value = "";
      document.getElementById("poids_direct").value = "";
      document.getElementById("commentaire").value = "";
      document.getElementById("photo-input").value = "";
      document.getElementById("photo-preview").style.display = "none";
      document.getElementById("photo-label").textContent = "Photo du jour (optionnelle)";
      document.getElementById("submit-btn").textContent = "Enregistrer la pesée";
      setMode("scale");
      updateWeightCalc();
    }

    function compressImageToJpeg(file, maxWidth = 1200, quality = 0.82) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          let { width, height } = img;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => blob ? resolve(blob) : reject(new Error("Échec de compression photo")),
            "image/jpeg",
            quality
          );
        };
        img.onerror = () => reject(new Error("Impossible de lire cette image"));
        img.src = objectUrl;
      });
    }

    // Enregistrement Pesée
    document.getElementById("measure-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      clearStatus();
      if (!computedGrams || computedGrams <= 0) return;

      if (computedGrams > 15000) {
        if (!confirm(`Le poids calculé est de ${formatWeight(computedGrams)}. Confirmer ?`)) return;
      } else if (!editingId && lastKnownWeightG && Math.abs(computedGrams - lastKnownWeightG) > 2000) {
        if (!confirm(`Gros écart par rapport à la dernière pesée (${formatWeight(lastKnownWeightG)}). Confirmer ${formatWeight(computedGrams)} ?`)) return;
      }

      const btn = document.getElementById("submit-btn");
      btn.disabled = true;
      btn.textContent = "Enregistrement en cours...";

      try {
        let photoUrl = editingId ? editingOldPhotoUrl : null;
        const fileInput = document.getElementById("photo-input");
        let uploadedNewPhoto = false;

        if (fileInput.files.length > 0) {
          btn.textContent = "Compression et envoi de la photo...";
          const compressedBlob = await compressImageToJpeg(fileInput.files[0]);
          const fileName = `freddy-${Date.now()}.jpg`;
          const { error: uploadError } = await supabaseClient.storage
            .from("photos-freddy")
            .upload(fileName, compressedBlob, { contentType: "image/jpeg" });
          if (uploadError) throw uploadError;

          const { data: urlData } = supabaseClient.storage.from("photos-freddy").getPublicUrl(fileName);
          photoUrl = urlData.publicUrl;
          uploadedNewPhoto = true;
        }

        const payload = {
          date_mesure: document.getElementById("date_mesure").value,
          poids_g: computedGrams,
          commentaire: document.getElementById("commentaire").value.trim() || null,
          photo_url: photoUrl
        };

        if (editingId) {
          const { error: updateError } = await supabaseClient.from("mesures").update(payload).eq("id", editingId);
          if (updateError) throw updateError;
          if (uploadedNewPhoto && editingOldPhotoUrl && editingOldPhotoUrl.includes("/photos-freddy/")) {
            await supabaseClient.storage.from("photos-freddy").remove([editingOldPhotoUrl.split("/photos-freddy/")[1]]);
          }
          cancelEdit();
          showStatus("Pesée modifiée avec succès !", "success");
        } else {
          const { error: insertError } = await supabaseClient.from("mesures").insert([payload]);
          if (insertError) throw insertError;
          // L'évolution n'a de sens que si cette pesée est la plus récente
          const previous = recentItems[0];
          const diff = previous && payload.date_mesure >= previous.date_mesure ? payload.poids_g - previous.poids_g : null;
          const evolution = diff === null ? "" : ` (${diff < 0 ? "-" : "+"}${formatWeight(Math.abs(diff))})`;
          cancelEdit();
          const suite = await notifySubscribers("notify-pesee", `Nouvelle pesée : ${formatWeight(payload.poids_g)}${evolution}`);
          showStatus("Pesée de Freddy enregistrée avec succès !" + suite, "success");
        }

        await loadRecentMeasures();
      } catch (err) {
        showStatus("Erreur : " + err.message, "error");
        btn.disabled = false;
        btn.textContent = editingId ? "Enregistrer les modifications" : "Enregistrer la pesée";
      }
    });

    // Enregistrement Photos libres
    async function uploadGalPhoto(photo) {
      const compressedBlob = await compressImageToJpeg(photo.file);
      const fileName = `galerie-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
      const storage = supabaseClient.storage.from("photos-freddy");
      const { error: uploadError } = await storage.upload(fileName, compressedBlob, { contentType: "image/jpeg" });
      if (uploadError) throw uploadError;

      const { error: insertError } = await supabaseClient.from("galerie").insert([{
        date_photo: photo.dateInput.value,
        legende: photo.legendInput.value.trim() || null,
        photo_url: storage.getPublicUrl(fileName).data.publicUrl
      }]);
      if (insertError) {
        await storage.remove([fileName]);
        throw insertError;
      }
    }

    document.getElementById("galerie-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      clearStatus();
      if (galPhotos.length === 0) return;

      const btn = document.getElementById("gal-submit-btn");
      const controls = document.querySelectorAll("#galerie-form input, .gal-row-remove");
      btn.disabled = true;
      controls.forEach((el) => { el.disabled = true; });

      // De la plus ancienne à la plus récente, pour garder l'ordre dans la galerie
      const queue = [...galPhotos].sort((a, b) => a.taken - b.taken);
      let added = 0;
      let lastError = null;
      for (const [i, photo] of queue.entries()) {
        btn.textContent = queue.length > 1 ? `Envoi de la photo ${i + 1} sur ${queue.length}...` : "Compression et envoi...";
        try {
          await uploadGalPhoto(photo);
          removeGalPhoto(photo);
          btn.disabled = true;
          added++;
        } catch (err) {
          console.error(err);
          lastError = err;
        }
      }

      const suite = added ? await notifySubscribers("notify-photo", "Du nouveau dans la galerie !") : "";
      controls.forEach((el) => { el.disabled = false; });
      updateGalSubmit();
      const done = added > 1 ? `${added} photos ajoutées à la galerie !` : added ? "Photo ajoutée à la galerie !" : "";
      if (lastError) {
        // Les photos en échec restent dans la liste, prêtes à être renvoyées
        const left = galPhotos.length;
        showStatus(`${done ? done + " " : ""}${left > 1 ? `${left} photos n'ont pas pu être envoyées` : "Une photo n'a pas pu être envoyée"} (${lastError.message}). Réessayez.`, "error");
      } else {
        showStatus(done + suite, "success");
      }
      if (added) await loadRecentGalerie();
    });

    async function loadRecentMeasures() {
      const { data, error } = await supabaseClient
        .from("mesures")
        .select("*")
        .order("date_mesure", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(measuresLimit + 1);

      const container = document.getElementById("recent-list");
      if (error) return showListError(container);
      if (!data || data.length === 0) {
        container.innerHTML = `<p style="color: var(--muted); font-size: 0.9rem;">Aucune pesée enregistrée.</p>`;
        recentItems = [];
        lastKnownWeightG = null;
        return;
      }

      recentItems = data.slice(0, measuresLimit);
      lastKnownWeightG = data[0].poids_g;

      container.innerHTML = recentItems.map(item => `
        <div class="recent-item">
          <div>
            <strong>${formatWeight(item.poids_g)}</strong>
            <span style="color: var(--muted); font-size: 0.9rem;"> — ${new Date(item.date_mesure + "T12:00:00").toLocaleDateString("fr-BE")}</span>
            ${item.photo_url ? " 📷" : ""}
          </div>
          <div class="recent-actions">
            <button type="button" class="btn-edit" onclick="startEdit(${item.id})">Modifier</button>
            <button type="button" class="btn-delete" onclick="deleteMeasure(${item.id})">Supprimer</button>
          </div>
        </div>
      `).join("");
      if (data.length > measuresLimit) {
        showMoreButton(container, () => { measuresLimit += PAGE_SIZE; loadRecentMeasures(); });
      }
    }

    async function loadRecentGalerie() {
      const { data, error } = await supabaseClient
        .from("galerie")
        .select("*")
        .not("photo_url", "ilike", "%.mp4")
        .not("photo_url", "ilike", "%.mov")
        .order("date_photo", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(galerieLimit + 1);

      const container = document.getElementById("galerie-recent-list");
      if (error) return showListError(container);
      if (!data || data.length === 0) {
        container.innerHTML = `<p style="color: var(--muted); font-size: 0.9rem;">Aucune photo libre enregistrée.</p>`;
        return;
      }

      galerieItems = data.slice(0, galerieLimit);

      container.innerHTML = galerieItems.map(item => `
        <div class="recent-item">
          <div style="display: flex; align-items: center; gap: 10px;">
            <img src="${escapeHtml(item.photo_url)}" style="width: 42px; height: 42px; border-radius: 8px; object-fit: cover;" />
            <div>
              <strong>${new Date(item.date_photo + "T12:00:00").toLocaleDateString("fr-BE")}</strong>
              ${item.legende ? `<div style="color: var(--muted); font-size: 0.84rem;">${escapeHtml(item.legende)}</div>` : ""}
            </div>
          </div>
          <button type="button" class="btn-delete" onclick="deleteGaleriePhoto(${item.id})">Supprimer</button>
        </div>
      `).join("");
      if (data.length > galerieLimit) {
        showMoreButton(container, () => { galerieLimit += PAGE_SIZE; loadRecentGalerie(); });
      }
    }

    async function deleteMeasure(id) {
      const photoUrl = recentItems.find(x => x.id === id)?.photo_url;
      if (!confirm("Supprimer cette pesée ?")) return;
      const { error } = await supabaseClient.from("mesures").delete().eq("id", id);
      if (error) return showStatus("Erreur : " + error.message, "error");
      if (photoUrl && photoUrl.includes("/photos-freddy/")) {
        await supabaseClient.storage.from("photos-freddy").remove([photoUrl.split("/photos-freddy/")[1]]);
      }
      if (editingId === id) cancelEdit();
      showStatus("Pesée supprimée.", "success");
      loadRecentMeasures();
    }

    async function deleteGaleriePhoto(id) {
      const photoUrl = galerieItems.find(x => x.id === id)?.photo_url;
      if (!confirm("Supprimer cette photo de la galerie ?")) return;
      const { error } = await supabaseClient.from("galerie").delete().eq("id", id);
      if (error) return showStatus("Erreur : " + error.message, "error");
      if (photoUrl && photoUrl.includes("/photos-freddy/")) {
        await supabaseClient.storage.from("photos-freddy").remove([photoUrl.split("/photos-freddy/")[1]]);
      }
      showStatus("Photo supprimée.", "success");
      loadRecentGalerie();
    }

    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      clearStatus();
      const btn = document.getElementById("login-btn");
      btn.disabled = true;
      btn.textContent = "Connexion...";
      const { error } = await supabaseClient.auth.signInWithPassword({
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value
      });
      btn.disabled = false;
      btn.textContent = "Se connecter";
      if (error) showStatus("Identifiants incorrects.", "error");
      else checkSession();
    });

    // Connexion par passkey (Face ID / Touch ID), liée à l'adresse principale du site
    const passkeyLoginBtn = document.getElementById("passkey-login-btn");
    const passkeyRegisterBtn = document.getElementById("passkey-register-btn");

    if (window.PublicKeyCredential) {
      passkeyLoginBtn.style.display = "block";
      passkeyRegisterBtn.style.display = "block";
    }

    async function runPasskey(btn, action, failureText, onSuccess) {
      clearStatus();
      btn.disabled = true;
      try {
        const { error } = await action();
        if (error) throw error;
        onSuccess();
      } catch (err) {
        showStatus(`${failureText} (${err.message})`, "error");
      } finally {
        btn.disabled = false;
      }
    }

    passkeyLoginBtn.addEventListener("click", () => runPasskey(
      passkeyLoginBtn,
      () => supabaseClient.auth.signInWithPasskey(),
      "Connexion avec Face ID impossible. Utilisez le mot de passe.",
      checkSession
    ));

    passkeyRegisterBtn.addEventListener("click", () => runPasskey(
      passkeyRegisterBtn,
      () => supabaseClient.auth.registerPasskey(),
      "Activation impossible.",
      () => showStatus("Face ID / Touch ID est activé.", "success")
    ));

    async function logout() {
      await supabaseClient.auth.signOut();
      checkSession();
    }

    async function checkSession() {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session) {
        // Les visites de cet appareil ne sont plus comptées (voir index.html)
        try { localStorage.setItem("freddy-hors-stats", "1"); } catch (e) {}
        document.getElementById("login-section").style.display = "none";
        document.getElementById("admin-section").style.display = "block";
        loadRecentMeasures();
        loadRecentGalerie();
        prepareNotifications().catch(console.error);
      } else {
        document.getElementById("login-section").style.display = "block";
        document.getElementById("admin-section").style.display = "none";
      }
    }
if (window.location.hash === "#galerie") {
      switchTab("galerie");
    }
    checkSession();
