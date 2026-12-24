// Ajout de vidéos : réencodage sur l'appareil, puis envoi.
// Une vidéo est une ligne de la table galerie dont le fichier finit par .mp4 ou .mov ;
// sa vignette porte le même nom avec l'extension .jpg.
(() => {
  const LIB = "https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs";
  const MAX_SECONDS = 30;
  const MAX_BYTES = 50 * 1024 * 1024; // limite Supabase gratuit
  const bucket = () => supabaseClient.storage.from("photos-freddy");

  const form = document.getElementById("video-form");
  const fileInput = document.getElementById("video-input");
  const dateInput = document.getElementById("video-date");
  const legendeInput = document.getElementById("video-legende");
  const preview = document.getElementById("video-preview");
  const btn = document.getElementById("video-submit-btn");
  const list = document.getElementById("video-recent-list");
  let limit = PAGE_SIZE;
  let items = [];

  const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
  const posterOf = (url) => url.replace(/\.(mp4|mov)$/i, ".jpg");

  dateInput.value = localToday();

  fileInput.addEventListener("change", async () => {
    clearStatus();
    const file = fileInput.files[0];
    if (preview.src) URL.revokeObjectURL(preview.src);
    if (!file) {
      preview.removeAttribute("src");
      preview.style.display = "none";
      return;
    }
    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";

    // Date de prise de vue, si la vidéo la contient
    try {
      const { Input, BlobSource, ALL_FORMATS } = await import(LIB);
      const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
      const { date } = await input.getMetadataTags();
      if (date && date.getFullYear() > 2000) dateInput.value = toInputDate(date);
    } catch (err) {
      console.warn("Date de la vidéo illisible", err);
    }
  });

  // Vidéo en MP4 H.264, petit côté limité à 720 points
  async function compress(lib, input, track, onProgress) {
    const { Conversion, Output, Mp4OutputFormat, BufferTarget } = lib;
    const width = await track.getDisplayWidth();
    const height = await track.getDisplayHeight();
    const size = width < height ? { width: Math.min(720, width) } : { height: Math.min(720, height) };

    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input,
      output,
      tracks: "primary",
      video: { ...size, codec: "avc", bitrate: 1_200_000, forceTranscode: true },
      showWarnings: false
    });
    // Ne jamais perdre l'image ou le son sans le dire
    const lost = conversion.discardedTracks.some(
      (d) => d.reason !== "discarded_by_user" && (d.track.type === "video" || d.track.type === "audio")
        && d.reason !== "max_track_count_of_type_reached"
    );
    if (!conversion.isValid || lost) throw new Error("conversion impossible sur cet appareil");
    conversion.onProgress = onProgress;
    await conversion.execute();
    return new Blob([output.target.buffer], { type: "video/mp4" });
  }

  // Vignette : une image prise au début de la vidéo
  async function makePoster(lib, blob) {
    const { Input, BlobSource, ALL_FORMATS, CanvasSink } = lib;
    const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
    const track = await input.getPrimaryVideoTrack();
    const duration = await input.computeDuration();
    const sink = new CanvasSink(track, { width: 480 });
    const frame = (await sink.getCanvas(Math.min(0.5, duration / 2))) || (await sink.getCanvas(0));
    const canvas = document.createElement("canvas");
    canvas.width = frame.canvas.width;
    canvas.height = frame.canvas.height;
    canvas.getContext("2d").drawImage(frame.canvas, 0, 0);
    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("vignette impossible"))), "image/jpeg", 0.8)
    );
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearStatus();
    const file = fileInput.files[0];
    if (!file) return;

    btn.disabled = true;
    const uploaded = [];
    try {
      btn.textContent = "Préparation...";
      const lib = await import(LIB);
      const input = new lib.Input({ source: new lib.BlobSource(file), formats: lib.ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      if (!track) throw new Error("ce fichier n'est pas une vidéo lisible.");
      const duration = await input.computeDuration();
      if (duration > MAX_SECONDS + 0.5) {
        throw new Error(`la vidéo dure ${Math.round(duration)} secondes, le maximum est de ${MAX_SECONDS}. Raccourcissez-la dans l'app Photos.`);
      }

      let video;
      let extension = "mp4";
      try {
        video = await compress(lib, input, track, (p) => {
          btn.textContent = `Conversion ${Math.round(p * 100)} %`;
        });
      } catch (err) {
        console.warn(err);
        if (file.size > MAX_BYTES) throw new Error(`conversion impossible, et l'original (${mb(file.size)}) dépasse 50 Mo.`);
        if (!confirm(`La conversion a échoué. Envoyer la vidéo originale (${mb(file.size)}) ?`)) return;
        video = file;
        if (file.type === "video/quicktime") extension = "mov";
      }
      if (video.size > MAX_BYTES) throw new Error(`la vidéo pèse ${mb(video.size)}, le maximum est de 50 Mo.`);

      btn.textContent = "Envoi...";
      const poster = await makePoster(lib, video);
      const name = `video-${Date.now()}`;
      for (const [fileName, body, contentType] of [
        [`${name}.jpg`, poster, "image/jpeg"],
        [`${name}.${extension}`, video, video.type || "video/mp4"]
      ]) {
        const { error } = await bucket().upload(fileName, body, { contentType });
        if (error) throw error;
        uploaded.push(fileName);
      }

      const { data } = bucket().getPublicUrl(`${name}.${extension}`);
      const { error } = await supabaseClient.from("galerie").insert([{
        date_photo: dateInput.value,
        legende: legendeInput.value.trim() || null,
        photo_url: data.publicUrl
      }]);
      if (error) throw error;
      uploaded.length = 0;

      fileInput.value = "";
      fileInput.dispatchEvent(new Event("change"));
      legendeInput.value = "";
      showStatus(video === file
        ? `Vidéo ajoutée (originale, ${mb(file.size)}).`
        : `Vidéo ajoutée : ${mb(file.size)} → ${mb(video.size)}.`, "success");
      await loadRecentVideos();
    } catch (err) {
      showStatus("Erreur : " + err.message, "error");
    } finally {
      // Pas de fichiers orphelins si l'envoi s'est arrêté en route
      if (uploaded.length) await bucket().remove(uploaded);
      btn.disabled = false;
      btn.textContent = "Ajouter la vidéo";
    }
  });

  async function loadRecentVideos() {
    const { data, error } = await supabaseClient
      .from("galerie")
      .select("*")
      .or("photo_url.ilike.*.mp4,photo_url.ilike.*.mov")
      .order("date_photo", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit + 1);

    if (error) return showListError(list);
    if (!data || data.length === 0) {
      list.innerHTML = `<p style="color: var(--muted); font-size: 0.9rem;">Aucune vidéo enregistrée.</p>`;
      return;
    }

    items = data.slice(0, limit);
    list.innerHTML = items.map(item => `
      <div class="recent-item">
        <div style="display: flex; align-items: center; gap: 10px;">
          <img src="${escapeHtml(posterOf(item.photo_url))}" style="width: 42px; height: 42px; border-radius: 8px; object-fit: cover;" />
          <div>
            <strong>${new Date(item.date_photo + "T12:00:00").toLocaleDateString("fr-BE")}</strong>
            ${item.legende ? `<div style="color: var(--muted); font-size: 0.84rem;">${escapeHtml(item.legende)}</div>` : ""}
          </div>
        </div>
        <button type="button" class="btn-delete" data-id="${item.id}">Supprimer</button>
      </div>
    `).join("");
    if (data.length > limit) {
      showMoreButton(list, () => { limit += PAGE_SIZE; loadRecentVideos(); });
    }
  }

  list.addEventListener("click", async (e) => {
    const del = e.target.closest(".btn-delete");
    if (!del) return;
    const item = items.find(x => String(x.id) === del.dataset.id);
    if (!item || !confirm("Supprimer cette vidéo de la galerie ?")) return;
    const { error } = await supabaseClient.from("galerie").delete().eq("id", item.id);
    if (error) return showStatus("Erreur : " + error.message, "error");
    const path = item.photo_url.split("/photos-freddy/")[1];
    if (path) await bucket().remove([path, posterOf(path)]);
    showStatus("Vidéo supprimée.", "success");
    loadRecentVideos();
  });

  window.loadRecentVideos = loadRecentVideos;
  supabaseClient.auth.getSession().then(({ data: { session } }) => { if (session) loadRecentVideos(); });
  supabaseClient.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN") setTimeout(loadRecentVideos, 0);
  });
})();
