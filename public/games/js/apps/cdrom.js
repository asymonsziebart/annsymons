// D:\\ CD-ROM Drive & Real x86 DOS PC Game Runner (js-dos)
// CD uploads are stored in IndexedDB on this site (no home-server /api/time-travel/cds).
window.TT99CDROM = (function () {
  // Absolute prefix — document URL may be /games without a trailing slash.
  const PATH_PREFIX = "/games/vendor/js-dos/emulators/";
  const IDB_NAME = "tt99-cdrom";
  const IDB_STORE = "cds";
  const IDB_VER = 1;

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      const req = indexedDB.open(IDB_NAME, IDB_VER);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("IndexedDB open failed")); };
    });
  }

  function idbReq(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function listCds() {
    const db = await openDb();
    const tx = db.transaction(IDB_STORE, "readonly");
    const rows = await idbReq(tx.objectStore(IDB_STORE).getAll());
    return (rows || []).map(function (row) {
      return {
        id: row.id,
        name: row.name,
        filename: row.filename,
        size: row.size,
        ext: row.ext,
        executables: row.executables || [],
        blob: row.blob
      };
    });
  }

  async function getCd(id) {
    const db = await openDb();
    const tx = db.transaction(IDB_STORE, "readonly");
    return idbReq(tx.objectStore(IDB_STORE).get(id));
  }

  async function deleteCd(id) {
    const db = await openDb();
    const tx = db.transaction(IDB_STORE, "readwrite");
    await idbReq(tx.objectStore(IDB_STORE).delete(id));
  }

  function extOf(filename) {
    const m = /\.[^.]+$/.exec(filename || "");
    return m ? m[0].toLowerCase() : "";
  }

  function guessExecutablesFromZipName(filename) {
    // Without unzipping, offer a prompt-only default; user can type EXE in DOS.
    void filename;
    return [];
  }

  async function insertCd(file) {
    const id = "cd_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    const ext = extOf(file.name);
    const name = file.name.replace(/\.[^.]+$/, "") || file.name;
    const record = {
      id: id,
      name: name,
      filename: file.name,
      size: file.size,
      ext: ext,
      executables: ext === ".zip" ? guessExecutablesFromZipName(file.name) : [],
      blob: file,
      createdAt: Date.now()
    };
    const db = await openDb();
    const tx = db.transaction(IDB_STORE, "readwrite");
    await idbReq(tx.objectStore(IDB_STORE).put(record));
    return { ok: true, cd: { id: id, name: name, filename: file.name, size: file.size, ext: ext, executables: record.executables } };
  }

  function buildDosboxConf(autoexecLines) {
    return [
      "[sdl]",
      "autolock=false",
      "",
      "[dosbox]",
      "machine=svga_s3",
      "memsize=16",
      "",
      "[cpu]",
      "core=auto",
      "cycles=auto",
      "",
      "[sblaster]",
      "sbtype=sb16",
      "",
      "[autoexec]",
      "@echo off",
      ...autoexecLines
    ].join("\n") + "\n";
  }

  async function launchDosRunner(opts) {
    const title = opts && opts.title ? opts.title : "MS-DOS Prompt (Real x86 PC)";
    let dosProps = null;

    const win = window.TT99WM.createWindow({
      title: title,
      icon: opts && opts.cd ? "💿" : "⬛",
      width: 680,
      height: 500,
      onClose: function () {
        if (dosProps && typeof dosProps.stop === "function") {
          dosProps.stop().catch(function () {});
          dosProps = null;
        }
      }
    });

    win.body.innerHTML =
      '<div class="win-toolbar">' +
        '<span class="dos-status" style="font-size:11px;font-weight:bold;">Booting x86 DOSBox emulator...</span>' +
        '<div style="flex:1"></div>' +
        '<button class="win-btn dos-fs-btn" type="button">Fullscreen</button>' +
      '</div>' +
      '<div class="dos-host"></div>';

    const statusEl = win.body.querySelector(".dos-status");
    const hostEl = win.body.querySelector(".dos-host");
    win.body.querySelector(".dos-fs-btn").addEventListener("click", function () {
      if (dosProps && typeof dosProps.setFullScreen === "function") {
        dosProps.setFullScreen(true);
      } else if (hostEl.requestFullscreen) {
        hostEl.requestFullscreen().catch(function () {});
      }
    });

    if (typeof window.Dos !== "function") {
      statusEl.textContent = "Error: js-dos failed to load.";
      return;
    }

    try {
      const baseOpts = {
        pathPrefix: PATH_PREFIX,
        backend: "dosbox",
        backendLocked: true,
        autoStart: true,
        thinSidebar: true,
        kiosk: false
      };

      if (!opts || !opts.cd) {
        baseOpts.dosboxConf = buildDosboxConf([
          "mount c .",
          "c:",
          "cls",
          "echo =====================================================",
          "echo  Microsoft(R) Windows 98 MS-DOS Prompt (Real x86 PC)",
          "echo  Powered by DOSBox WebAssembly on annsymons.com",
          "echo =====================================================",
          "echo Type DIR or upload a game CD in D:\\ (CD-ROM Drive).",
          "echo."
        ]);
        statusEl.textContent = "MS-DOS Prompt ready (C:\\>)";
      } else {
        const cdMeta = opts.cd;
        const stored = await getCd(cdMeta.id);
        if (!stored || !stored.blob) throw new Error("CD not found in browser storage");
        const ext = (stored.ext || cdMeta.ext || "").toLowerCase();
        const blob = stored.blob;

        if (ext === ".jsdos") {
          statusEl.textContent = "Loading .jsdos bundle: " + stored.name + "...";
          baseOpts.url = URL.createObjectURL(blob);
        } else {
          statusEl.textContent = "Loading " + stored.filename + " (" + formatSize(stored.size) + ")...";
          const buf = await blob.arrayBuffer();
          const bytes = new Uint8Array(buf);

          if (ext === ".zip") {
            const runTarget = (opts.execPath || "").trim();
            const lines = [
              "mount d .",
              "d:",
              "cls",
              "echo Mounted CD-ROM on D:\\ (" + stored.filename + ")"
            ];
            if (runTarget) {
              const norm = runTarget.replace(/\//g, "\\");
              const lastSlash = norm.lastIndexOf("\\");
              if (lastSlash > 0) {
                lines.push("cd " + norm.slice(0, lastSlash));
                lines.push(norm.slice(lastSlash + 1));
              } else {
                lines.push(norm);
              }
            } else {
              lines.push("dir /w");
              lines.push("echo Type an .EXE, .COM, or .BAT name to play!");
            }
            baseOpts.dosboxConf = buildDosboxConf(lines);
            baseOpts.initFs = [bytes];
          } else if (ext === ".iso") {
            baseOpts.dosboxConf = buildDosboxConf([
              "imgmount d disc.iso -t iso",
              "d:",
              "cls",
              "echo Mounted ISO CD-ROM on D:\\ (" + stored.filename + ")",
              "dir /w"
            ]);
            baseOpts.initFs = [{ path: "disc.iso", contents: bytes }];
          } else if (ext === ".img") {
            baseOpts.dosboxConf = buildDosboxConf([
              "imgmount d disc.img -t floppy",
              "d:",
              "cls",
              "echo Mounted IMG on D:\\ (" + stored.filename + ")",
              "dir /w"
            ]);
            baseOpts.initFs = [{ path: "disc.img", contents: bytes }];
          } else {
            const dosName = (stored.filename || "GAME.EXE").replace(/[^A-Za-z0-9._-]/g, "_");
            baseOpts.dosboxConf = buildDosboxConf([
              "mount d cdrom",
              "d:",
              "cls",
              "echo Running D:\\" + dosName + "...",
              dosName
            ]);
            baseOpts.initFs = [{ path: "cdrom/" + dosName, contents: bytes }];
          }
          statusEl.textContent = "Running " + stored.name + " (D:\\)";
        }
      }

      dosProps = window.Dos(hostEl, baseOpts);
      if (dosProps && typeof dosProps.setNoCloud === "function") {
        dosProps.setNoCloud(true);
      }
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Error: " + (err && err.message ? err.message : String(err));
      window.TT99Sound.playError();
    }
  }

  function renderCdPanel(container, onStatus) {
    container.innerHTML =
      '<div class="cd-panel">' +
        '<div class="cd-header-bar">' +
          '<input type="file" class="cd-file-input" accept=".zip,.jsdos,.exe,.com,.bat,.iso,.img" style="display:none;">' +
          '<button class="win-btn cd-upload-btn" type="button">💿 Insert / Upload Game CD...</button>' +
          '<button class="win-btn cd-dos-btn" type="button">⬛ Open MS-DOS Prompt (Real x86 PC)</button>' +
          '<button class="win-btn cd-refresh-btn" type="button">🔄 Refresh</button>' +
        '</div>' +
        '<div class="cd-note">CDs are stored in this browser (IndexedDB). Real DOS PC games (.zip, .jsdos, .exe, .com, .iso) run in the built-in emulator.</div>' +
        '<div class="cd-progress"><div class="cd-progress-fill"></div></div>' +
        '<div class="cd-msg" style="font-size:11px;color:#000080;"></div>' +
        '<div class="cd-list">Loading D:\\ CD-ROM Drive...</div>' +
      '</div>';

    const fileInput = container.querySelector(".cd-file-input");
    const uploadBtn = container.querySelector(".cd-upload-btn");
    const dosBtn = container.querySelector(".cd-dos-btn");
    const refreshBtn = container.querySelector(".cd-refresh-btn");
    const progressWrap = container.querySelector(".cd-progress");
    const progressFill = container.querySelector(".cd-progress-fill");
    const msgEl = container.querySelector(".cd-msg");
    const listEl = container.querySelector(".cd-list");

    dosBtn.addEventListener("click", function () {
      window.TT99Sound.playClick();
      launchDosRunner({});
    });

    uploadBtn.addEventListener("click", function () {
      window.TT99Sound.playClick();
      fileInput.value = "";
      fileInput.click();
    });

    fileInput.addEventListener("change", async function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      progressWrap.style.display = "block";
      progressFill.style.width = "30%";
      msgEl.textContent = "Saving " + file.name + " (" + formatSize(file.size) + ") to this browser...";
      try {
        const data = await insertCd(file);
        progressFill.style.width = "100%";
        progressWrap.style.display = "none";
        window.TT99Sound.playDing();
        msgEl.textContent = "Inserted CD: " + data.cd.name;
        loadList();
      } catch (e) {
        progressWrap.style.display = "none";
        window.TT99Sound.playError();
        msgEl.textContent = "Save failed: " + (e && e.message ? e.message : String(e));
      }
    });

    async function loadList() {
      listEl.textContent = "Reading D:\\ CD-ROM Drive...";
      try {
        const cds = await listCds();
        if (onStatus) onStatus(cds.length + " game CD(s) in D:\\");

        if (!cds.length) {
          listEl.innerHTML =
            '<div style="padding:18px;text-align:center;color:#555;border:1px dashed #999;">' +
              '<div style="font-size:32px;margin-bottom:6px;">💿</div>' +
              '<div><b>No Game CDs inserted yet.</b></div>' +
              '<div style="margin-top:4px;">Click <b>Insert / Upload Game CD...</b> above to store a .zip, .jsdos, .exe, .com, .bat, .iso, or .img in this browser, or click <b>Open MS-DOS Prompt</b> to test the live x86 emulator.</div>' +
            '</div>';
          return;
        }

        listEl.innerHTML = "";
        cds.forEach(function (cd) {
          const card = document.createElement("div");
          card.className = "cd-card";

          const info = document.createElement("div");
          info.className = "cd-card-info";
          info.innerHTML =
            '<span style="font-size:28px;">💿</span>' +
            '<div>' +
              '<div style="font-weight:bold;"></div>' +
              '<div style="font-size:11px;color:#555;"></div>' +
            '</div>';
          info.querySelector("div > div:first-child").textContent = cd.name;
          info.querySelector("div > div:last-child").textContent =
            cd.filename + " • " + formatSize(cd.size) + " • " + (cd.ext || "").toUpperCase();

          const actions = document.createElement("div");
          actions.className = "cd-card-actions";

          let execSelect = null;
          if (cd.ext === ".zip" && Array.isArray(cd.executables) && cd.executables.length) {
            execSelect = document.createElement("select");
            execSelect.className = "win-inset";
            execSelect.style.padding = "2px 4px";
            execSelect.style.maxWidth = "170px";
            const optPrompt = document.createElement("option");
            optPrompt.value = "";
            optPrompt.textContent = "D:\\> Prompt (DIR)";
            execSelect.appendChild(optPrompt);
            cd.executables.forEach(function (ex, idx) {
              const o = document.createElement("option");
              o.value = ex;
              o.textContent = ex;
              if (idx === 0) o.selected = true;
              execSelect.appendChild(o);
            });
            actions.appendChild(execSelect);
          }

          const playBtn = document.createElement("button");
          playBtn.type = "button";
          playBtn.className = "win-btn";
          playBtn.textContent = "▶ Play / Run CD";
          playBtn.addEventListener("click", function () {
            window.TT99Sound.playClick();
            launchDosRunner({
              title: "MS-DOS — " + cd.name,
              cd: cd,
              execPath: execSelect ? execSelect.value : ""
            });
          });

          const ejectBtn = document.createElement("button");
          ejectBtn.type = "button";
          ejectBtn.className = "win-btn";
          ejectBtn.textContent = "⏏ Eject";
          ejectBtn.addEventListener("click", async function () {
            if (!confirm("Eject and remove '" + cd.name + "' from D:\\?")) return;
            try {
              await deleteCd(cd.id);
              window.TT99Sound.playClick();
              msgEl.textContent = "Ejected " + cd.name;
              loadList();
            } catch (e) {
              window.TT99Sound.playError();
              msgEl.textContent = "Could not eject CD.";
            }
          });

          actions.appendChild(playBtn);
          actions.appendChild(ejectBtn);
          card.appendChild(info);
          card.appendChild(actions);
          card.addEventListener("dblclick", function () { playBtn.click(); });
          listEl.appendChild(card);
        });
      } catch (err) {
        listEl.textContent = "Error reading D:\\ drive: " + err.message;
      }
    }

    refreshBtn.addEventListener("click", loadList);
    loadList();
  }

  return { renderCdPanel, launchDosRunner };
})();
