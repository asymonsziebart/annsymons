// My Computer / File Explorer (C:\, D:\ CD-ROM Drive, Recycle Bin, Show Hidden Files)
window.TT99Explorer = (function () {
  function open(startPath) {
    let currentPath = startPath || "C:\\";
    let showHidden = false;
    const history = [currentPath];
    let histIdx = 0;

    const win = window.TT99WM.createWindow({
      title: "Exploring - " + currentPath,
      icon: currentPath === "D:\\" ? "💿" : (currentPath === "RECYCLE" ? "🗑️" : "💻"),
      width: 650,
      height: 440
    });

    win.body.innerHTML =
      '<div class="win-menubar">' +
        '<button class="win-menu-btn btn-hidden" type="button">View: Show Hidden Files [OFF]</button>' +
        '<button class="win-menu-btn btn-new-txt" type="button">File: New Note</button>' +
      '</div>' +
      '<div class="win-toolbar">' +
        '<button class="win-btn btn-back" type="button">◀ Back</button>' +
        '<button class="win-btn btn-up" type="button">⬆ Up</button>' +
        '<button class="win-btn btn-ref" type="button">🔄</button>' +
        '<span style="font-size:11px;margin-left:4px;">Address:</span>' +
        '<input class="win-inset exp-addr" readonly style="flex:1;padding:2px 6px;min-width:120px;">' +
      '</div>' +
      '<div class="exp-layout">' +
        '<div class="exp-tree win-inset"></div>' +
        '<div class="exp-right" style="flex:1;display:flex;min-width:0;min-height:0;"></div>' +
      '</div>' +
      '<div class="win-statusbar"><span class="exp-status">Ready</span><span>My Computer (1999)</span></div>';

    const treeEl = win.body.querySelector(".exp-tree");
    const rightEl = win.body.querySelector(".exp-right");
    const addrEl = win.body.querySelector(".exp-addr");
    const statusEl = win.body.querySelector(".exp-status");
    const hiddenBtn = win.body.querySelector(".btn-hidden");

    const treeNodes = [
      { label: "Local Disk (C:)", path: "C:\\", icon: "💽", indent: 0 },
      { label: "My Documents", path: "C:\\My Documents", icon: "📁", indent: 1 },
      { label: "Pictures", path: "C:\\My Documents\\Pictures", icon: "🖼️", indent: 2 },
      { label: "Secret_Stash", path: "C:\\My Documents\\Secret_Stash", icon: "🔒", indent: 2, hidden: true },
      { label: "Windows", path: "C:\\Windows", icon: "🪟", indent: 1 },
      { label: "CD-ROM Drive (D:)", path: "D:\\", icon: "💿", indent: 0 },
      { label: "Recycle Bin", path: "RECYCLE", icon: "🗑️", indent: 0 }
    ];

    function navigate(path, push) {
      currentPath = path;
      if (push !== false) {
        history.splice(histIdx + 1);
        history.push(path);
        histIdx = history.length - 1;
      }
      render();
    }

    function openFileItem(file) {
      if (file.password && !file._unlocked) {
        const attempt = prompt(
          "🔒 Password Required for " + window.TT99FS.getName(file.path) + "\n\nHint: " + (file.hint || "Check the Recycle Bin!")
        );
        if (attempt === null) return;
        if (attempt.trim().toUpperCase() !== file.password.toUpperCase()) {
          window.TT99Sound.playError();
          alert("Access Denied! Wrong password. (Hint: check the Recycle Bin for a diary clue!)");
          return;
        }
        file._unlocked = true;
        window.TT99Sound.playWin();
      }
      if (file.type === "png") {
        window.TT99Paint.open(file.path);
      } else {
        window.TT99Notepad.open(file.path);
      }
    }

    function renderTree() {
      treeEl.innerHTML = "";
      treeNodes.forEach(function (node) {
        if (node.hidden && !showHidden) return;
        const div = document.createElement("div");
        div.className = "exp-tree-item" + (node.path === currentPath ? " active" : "");
        div.style.paddingLeft = (6 + node.indent * 14) + "px";
        div.textContent = node.icon + " " + node.label;
        div.addEventListener("click", function () {
          window.TT99Sound.playClick();
          navigate(node.path);
        });
        treeEl.appendChild(div);
      });
    }

    function render() {
      addrEl.value = currentPath === "RECYCLE" ? "Recycle Bin" : currentPath;
      win.setTitle("Exploring - " + addrEl.value);
      hiddenBtn.textContent = "View: Show Hidden Files [" + (showHidden ? "ON" : "OFF") + "]";
      renderTree();

      if (currentPath === "D:\\") {
        window.TT99CDROM.renderCdPanel(rightEl, function (msg) { statusEl.textContent = msg; });
        return;
      }

      const listing = window.TT99FS.listDir(currentPath, showHidden);
      rightEl.innerHTML = '<div class="exp-files win-inset"></div>';
      const grid = rightEl.querySelector(".exp-files");

      const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
      const openEvt = isTouch ? "click" : "dblclick";

      listing.folders.forEach(function (folder) {
        const el = document.createElement("div");
        el.className = "exp-item" + (folder.hidden ? " hidden-entry" : "");
        el.innerHTML = '<div class="ei-ico">' + (folder.hidden ? "🔒" : "📁") + '</div><div class="ei-name"></div>';
        el.querySelector(".ei-name").textContent = folder.name;
        el.addEventListener(openEvt, function () {
          window.TT99Sound.playClick();
          navigate(folder.path);
        });
        grid.appendChild(el);
      });

      listing.files.forEach(function (file) {
        const el = document.createElement("div");
        el.className = "exp-item" + (file.hidden ? " hidden-entry" : "");
        const ico = file.type === "png" ? "🖼️" : (file.password ? "🔐" : "📄");
        el.innerHTML = '<div class="ei-ico">' + ico + '</div><div class="ei-name"></div>';
        el.querySelector(".ei-name").textContent = window.TT99FS.getName(file.path);
        el.addEventListener(openEvt, function () {
          window.TT99Sound.playClick();
          openFileItem(file);
        });
        grid.appendChild(el);
      });

      const total = listing.folders.length + listing.files.length;
      if (!total) {
        grid.innerHTML = '<div style="color:#666;padding:12px;">This folder is empty.</div>';
      }
      statusEl.textContent = total + " object(s)" + (showHidden ? " (showing hidden files)" : "");
    }

    hiddenBtn.addEventListener("click", function () {
      showHidden = !showHidden;
      window.TT99Sound.playClick();
      render();
    });
    win.body.querySelector(".btn-new-txt").addEventListener("click", function () {
      window.TT99Notepad.open(null);
    });
    win.body.querySelector(".btn-back").addEventListener("click", function () {
      if (histIdx > 0) { histIdx--; navigate(history[histIdx], false); }
    });
    win.body.querySelector(".btn-up").addEventListener("click", function () {
      if (currentPath === "C:\\My Documents\\Pictures" || currentPath === "C:\\My Documents\\Secret_Stash") {
        navigate("C:\\My Documents");
      } else if (currentPath === "C:\\My Documents" || currentPath === "C:\\Windows") {
        navigate("C:\\");
      }
    });
    win.body.querySelector(".btn-ref").addEventListener("click", render);

    const onFsChange = function () { if (currentPath !== "D:\\") render(); };
    window.addEventListener("tt99-fs-change", onFsChange);
    win.onClose = function () { window.removeEventListener("tt99-fs-change", onFsChange); };

    render();
  }

  return { open };
})();
