// Sauvegarde complète : pesées, galerie et photos dans un fichier ZIP
(() => {
  const prepareBtn = document.getElementById("backup-btn");
  const saveBtn = document.getElementById("backup-save-btn");
  let backupFile = null;

  // Supabase renvoie au maximum 1000 lignes par requête
  async function fetchAll(table) {
    const rows = [];
    for (;;) {
      const { data, error } = await supabaseClient
        .from(table)
        .select("*")
        .order("id")
        .range(rows.length, rows.length + 999);
      if (error) throw error;
      if (data.length === 0) return rows;
      rows.push(...data);
    }
  }

  // CSV avec points-virgules, lisible par Numbers et Excel
  function toCsv(rows) {
    if (rows.length === 0) return "";
    const columns = Object.keys(rows[0]);
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [columns, ...rows.map((r) => columns.map((c) => r[c]))];
    return "\ufeff" + lines.map((l) => l.map(cell).join(";")).join("\r\n");
  }

  prepareBtn.addEventListener("click", async () => {
    clearStatus();
    prepareBtn.disabled = true;
    saveBtn.style.display = "none";
    try {
      prepareBtn.textContent = "Lecture des données...";
      const mesures = await fetchAll("mesures");
      const galerie = await fetchAll("galerie");

      const zip = new JSZip();
      zip.file("donnees.json", JSON.stringify({ mesures, galerie }, null, 2));
      zip.file("pesees.csv", toCsv(mesures));
      zip.file("galerie.csv", toCsv(galerie));

      const files = [...mesures, ...galerie].map((r) => r.photo_url).filter(Boolean);
      // Chaque vidéo a aussi sa vignette
      const posters = files.filter((u) => /\.(mp4|mov)$/i.test(u)).map((u) => u.replace(/\.(mp4|mov)$/i, ".jpg"));
      const urls = [...new Set([...files, ...posters])];
      let missing = 0;
      for (const [i, url] of urls.entries()) {
        prepareBtn.textContent = `Fichier ${i + 1} sur ${urls.length}...`;
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(response.status);
          zip.file(`photos/${url.split("/").pop().split("?")[0]}`, await response.blob());
        } catch (err) {
          missing++;
        }
      }

      prepareBtn.textContent = "Création du fichier...";
      const blob = await zip.generateAsync({ type: "blob" });
      backupFile = new File([blob], `sauvegarde-freddy-${localToday()}.zip`, { type: "application/zip" });
      saveBtn.style.display = "block";

      const summary = `${mesures.length} pesées, ${galerie.length} photos et vidéos libres, ${urls.length - missing} fichiers`;
      if (missing) showStatus(`Sauvegarde incomplète : ${missing} fichier(s) non récupéré(s). ${summary}.`, "error");
      else showStatus(`Sauvegarde prête : ${summary}. Enregistrez le fichier en bas de page.`, "success");
    } catch (err) {
      showStatus("Sauvegarde impossible : " + err.message, "error");
    } finally {
      prepareBtn.disabled = false;
      prepareBtn.textContent = "Préparer une sauvegarde";
    }
  });

  // Second appui : iOS n'autorise le partage que juste après un geste
  saveBtn.addEventListener("click", async () => {
    if (!backupFile) return;
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (isTouch && navigator.canShare?.({ files: [backupFile] })) {
      try {
        await navigator.share({ files: [backupFile] });
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(backupFile);
    link.download = backupFile.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  });
})();
