// Windows 98 Window Manager (drag, resize, minimize, maximize, focus, taskbar)
window.TT99WM = (function () {
  const layer = document.getElementById("window-layer");
  const taskbarList = document.getElementById("taskbar-windows");
  let zCounter = 20;
  let winCounter = 0;
  const windows = new Map();

  function isMobile() { return window.innerWidth <= 720; }

  function focusWindow(id) {
    windows.forEach(function (w, wid) {
      const active = wid === id;
      w.el.classList.toggle("focused", active);
      w.tab.classList.toggle("active-tab", active && !w.minimized);
    });
    const w = windows.get(id);
    if (w) {
      w.minimized = false;
      w.el.classList.remove("minimized");
      w.el.style.zIndex = String(++zCounter);
      w.tab.classList.add("active-tab");
    }
  }

  function minimizeWindow(id) {
    const w = windows.get(id);
    if (!w) return;
    w.minimized = true;
    w.el.classList.add("minimized");
    w.el.classList.remove("focused");
    w.tab.classList.remove("active-tab");
  }

  function toggleMaximize(id) {
    const w = windows.get(id);
    if (!w) return;
    w.maximized = !w.maximized;
    w.el.classList.toggle("maximized", w.maximized);
    if (typeof w.onResize === "function") w.onResize();
  }

  function closeWindow(id) {
    const w = windows.get(id);
    if (!w) return;
    if (typeof w.onClose === "function") {
      try { w.onClose(); } catch (e) { console.error(e); }
    }
    w.el.remove();
    w.tab.remove();
    windows.delete(id);
  }

  function createWindow(opts) {
    const id = opts.id || ("win_" + (++winCounter));
    if (opts.singleton && windows.has(id)) {
      focusWindow(id);
      return windows.get(id);
    }

    const mobile = isMobile();
    const width = Math.min(opts.width || 560, window.innerWidth - 16);
    const height = Math.min(opts.height || 420, window.innerHeight - 50);
    const offset = (winCounter % 6) * 24;
    const left = mobile ? 0 : Math.max(12, Math.min(60 + offset, window.innerWidth - width - 12));
    const top = mobile ? 0 : Math.max(10, Math.min(28 + offset, window.innerHeight - height - 46));

    const el = document.createElement("div");
    el.className = "win-window win-outset" + (mobile || opts.maximized ? " maximized" : "");
    el.style.width = width + "px";
    el.style.height = height + "px";
    el.style.left = left + "px";
    el.style.top = top + "px";
    el.style.zIndex = String(++zCounter);

    el.innerHTML =
      '<div class="win-titlebar">' +
        '<div class="win-title-left"><span class="wt-ico"></span><span class="wt-text"></span></div>' +
        '<div class="win-controls">' +
          '<button class="win-btn win-ctrl-btn btn-min" type="button" title="Minimize">_</button>' +
          '<button class="win-btn win-ctrl-btn btn-max" type="button" title="Maximize">□</button>' +
          '<button class="win-btn win-ctrl-btn btn-close" type="button" title="Close">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="win-body"></div>' +
      '<div class="win-resize-handle"></div>';

    el.querySelector(".wt-ico").textContent = opts.icon || "🪟";
    el.querySelector(".wt-text").textContent = opts.title || "Window";
    const body = el.querySelector(".win-body");

    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "win-btn taskbar-tab active-tab";
    tab.innerHTML = '<span>' + (opts.icon || "🪟") + '</span><span class="tb-t"></span>';
    tab.querySelector(".tb-t").textContent = opts.title || "Window";
    tab.addEventListener("click", function () {
      const w = windows.get(id);
      if (!w) return;
      if (w.minimized || !w.el.classList.contains("focused")) {
        focusWindow(id);
      } else {
        minimizeWindow(id);
      }
    });

    const record = {
      id, el, body, tab,
      minimized: false,
      maximized: mobile || !!opts.maximized,
      onClose: opts.onClose || null,
      onResize: opts.onResize || null,
      setTitle: function (t) {
        el.querySelector(".wt-text").textContent = t;
        tab.querySelector(".tb-t").textContent = t;
      },
      close: function () { closeWindow(id); }
    };
    windows.set(id, record);

    el.addEventListener("mousedown", function () { focusWindow(id); });
    el.addEventListener("touchstart", function () { focusWindow(id); }, { passive: true });
    el.querySelector(".btn-min").addEventListener("click", function (e) { e.stopPropagation(); minimizeWindow(id); });
    el.querySelector(".btn-max").addEventListener("click", function (e) { e.stopPropagation(); toggleMaximize(id); });
    el.querySelector(".btn-close").addEventListener("click", function (e) { e.stopPropagation(); closeWindow(id); });

    const titlebar = el.querySelector(".win-titlebar");
    titlebar.addEventListener("dblclick", function () { toggleMaximize(id); });
    function startDrag(clientX, clientY) {
      if (record.maximized) return;
      const startL = el.offsetLeft;
      const startT = el.offsetTop;
      function onMove(ev) {
        const pt = ev.touches ? ev.touches[0] : ev;
        el.style.left = Math.max(-el.offsetWidth + 80, Math.min(window.innerWidth - 60, startL + (pt.clientX - clientX))) + "px";
        el.style.top = Math.max(0, Math.min(window.innerHeight - 60, startT + (pt.clientY - clientY))) + "px";
      }
      function onUp() {
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        document.removeEventListener("touchmove", onMove);
        document.removeEventListener("touchend", onUp);
      }
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
      document.addEventListener("touchmove", onMove, { passive: true });
      document.addEventListener("touchend", onUp);
    }
    titlebar.addEventListener("mousedown", function (e) {
      if (e.target.closest(".win-controls")) return;
      startDrag(e.clientX, e.clientY);
    });
    titlebar.addEventListener("touchstart", function (e) {
      if (e.target.closest(".win-controls")) return;
      startDrag(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    const handle = el.querySelector(".win-resize-handle");
    handle.addEventListener("mousedown", function (e) {
      e.preventDefault();
      const startW = el.offsetWidth;
      const startH = el.offsetHeight;
      const sx = e.clientX, sy = e.clientY;
      function onMove(ev) {
        el.style.width = Math.max(260, startW + (ev.clientX - sx)) + "px";
        el.style.height = Math.max(180, startH + (ev.clientY - sy)) + "px";
        if (typeof record.onResize === "function") record.onResize();
      }
      function onUp() {
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
      }
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
    });

    layer.appendChild(el);
    taskbarList.appendChild(tab);
    focusWindow(id);
    return record;
  }

  return { createWindow, focusWindow, minimizeWindow, closeWindow };
})();
