// Classic Windows 98 Notepad
window.TT99Notepad = (function () {
  function open(filePath) {
    let currentPath = filePath || null;
    const existing = currentPath ? window.TT99FS.getFile(currentPath) : null;
    const titleName = currentPath ? window.TT99FS.getName(currentPath) : "Untitled.txt";

    const win = window.TT99WM.createWindow({
      title: titleName + " - Notepad",
      icon: "📝",
      width: 520,
      height: 380
    });

    win.body.innerHTML =
      '<div class="win-menubar">' +
        '<button class="win-menu-btn np-new" type="button">New</button>' +
        '<button class="win-menu-btn np-save" type="button">Save</button>' +
        '<button class="win-menu-btn np-saveas" type="button">Save As...</button>' +
        '<button class="win-menu-btn np-wrap" type="button">Word Wrap: ON</button>' +
      '</div>' +
      '<textarea class="win-inset np-text" style="flex:1;width:100%;resize:none;padding:8px;font-family:\'Courier New\',monospace;font-size:13px;line-height:1.45;outline:none;"></textarea>' +
      '<div class="win-statusbar"><span class="np-status">Ready</span><span class="np-count">0 chars</span></div>';

    const ta = win.body.querySelector(".np-text");
    const statusEl = win.body.querySelector(".np-status");
    const countEl = win.body.querySelector(".np-count");
    let wrap = true;

    ta.value = existing ? existing.content : "";
    function updateCount() { countEl.textContent = ta.value.length + " chars"; }
    updateCount();
    ta.addEventListener("input", updateCount);

    function doSave(forcePrompt) {
      let target = currentPath;
      if (!target || forcePrompt) {
        const defName = target ? window.TT99FS.getName(target) : "My_Note_99.txt";
        const name = prompt("Save file in C:\\My Documents\\ as:", defName);
        if (!name) return;
        const clean = name.trim().replace(/[\\/:*?"<>|]/g, "_");
        target = "C:\\My Documents\\" + (clean.toLowerCase().endsWith(".txt") ? clean : clean + ".txt");
      }
      window.TT99FS.writeFile(target, "txt", ta.value);
      currentPath = target;
      win.setTitle(window.TT99FS.getName(target) + " - Notepad");
      statusEl.textContent = "Saved to " + target;
      window.TT99Sound.playDing();
    }

    win.body.querySelector(".np-new").addEventListener("click", function () {
      currentPath = null;
      ta.value = "";
      win.setTitle("Untitled.txt - Notepad");
      statusEl.textContent = "New document";
      updateCount();
    });
    win.body.querySelector(".np-save").addEventListener("click", function () { doSave(false); });
    win.body.querySelector(".np-saveas").addEventListener("click", function () { doSave(true); });
    win.body.querySelector(".np-wrap").addEventListener("click", function (e) {
      wrap = !wrap;
      ta.style.whiteSpace = wrap ? "pre-wrap" : "pre";
      e.target.textContent = "Word Wrap: " + (wrap ? "ON" : "OFF");
    });
  }

  return { open };
})();
