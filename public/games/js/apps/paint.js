// Classic Windows 98 MS Paint (Pencil, Brush, Spray, Line, Rect, Ellipse, Fill, Eraser, Picker, Undo, Save)
window.TT99Paint = (function () {
  const PALETTE = [
    "#000000","#808080","#800000","#808000","#008000","#008080","#000080","#800080","#808040","#004040","#0080ff","#004080","#4000ff","#804000",
    "#ffffff","#c0c0c0","#ff0000","#ffff00","#00ff00","#00ffff","#0000ff","#ff00ff","#ffff80","#00ff80","#80ffff","#8080ff","#ff0080","#ff8040"
  ];

  function open(filePath) {
    let currentPath = filePath || null;
    const win = window.TT99WM.createWindow({
      title: (currentPath ? window.TT99FS.getName(currentPath) : "untitled.png") + " - Paint",
      icon: "🎨",
      width: 680,
      height: 500
    });

    win.body.innerHTML =
      '<div class="win-menubar">' +
        '<button class="win-menu-btn pt-save" type="button">File: Save to Pictures</button>' +
        '<button class="win-menu-btn pt-undo" type="button">Edit: Undo</button>' +
        '<button class="win-menu-btn pt-clear" type="button">Image: Clear</button>' +
        '<span style="margin-left:auto;font-size:11px;display:flex;align-items:center;gap:4px;">Size:' +
          '<select class="pt-size win-inset"><option value="2">2px</option><option value="5" selected>5px</option><option value="10">10px</option><option value="18">18px</option></select>' +
        '</span>' +
      '</div>' +
      '<div class="paint-wrap">' +
        '<div class="paint-tools"></div>' +
        '<div class="paint-canvas-area"><canvas class="paint-canvas" width="540" height="340"></canvas></div>' +
      '</div>' +
      '<div class="paint-palette">' +
        '<div class="paint-active-colors win-inset"><div class="paint-bg"></div><div class="paint-fg"></div></div>' +
        '<div class="paint-swatches"></div>' +
      '</div>' +
      '<div class="win-statusbar"><span class="pt-status">Tool: Pencil</span><span class="pt-coords">0, 0</span></div>';

    const toolsEl = win.body.querySelector(".paint-tools");
    const canvas = win.body.querySelector(".paint-canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const fgEl = win.body.querySelector(".paint-fg");
    const bgEl = win.body.querySelector(".paint-bg");
    const swatchesEl = win.body.querySelector(".paint-swatches");
    const statusEl = win.body.querySelector(".pt-status");
    const coordsEl = win.body.querySelector(".pt-coords");
    const sizeSel = win.body.querySelector(".pt-size");

    let tool = "pencil";
    let fg = "#000000";
    let bg = "#ffffff";
    let drawing = false;
    let startX = 0, startY = 0;
    let snapshot = null;
    const undoStack = [];

    function pushUndo() {
      undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (undoStack.length > 20) undoStack.shift();
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (currentPath) {
      const f = window.TT99FS.getFile(currentPath);
      if (f && f.content && f.content.startsWith("data:image")) {
        const img = new Image();
        img.onload = function () {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          pushUndo();
        };
        img.src = f.content;
      }
    }
    pushUndo();

    const TOOLS = [
      ["pencil", "✏️", "Pencil"],
      ["brush", "🖌️", "Brush"],
      ["spray", "💨", "Spray Can"],
      ["fill", "🪣", "Fill Bucket"],
      ["eraser", "🧽", "Eraser"],
      ["picker", "💉", "Color Picker"],
      ["line", "╱", "Line"],
      ["rect", "▭", "Rectangle"],
      ["ellipse", "◯", "Ellipse"]
    ];

    function renderTools() {
      toolsEl.innerHTML = "";
      TOOLS.forEach(function (t) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "win-btn paint-tool-btn" + (tool === t[0] ? " active" : "");
        b.title = t[2];
        b.textContent = t[1];
        b.addEventListener("click", function () {
          tool = t[0];
          statusEl.textContent = "Tool: " + t[2];
          renderTools();
        });
        toolsEl.appendChild(b);
      });
    }
    renderTools();

    function updateColors() {
      fgEl.style.background = fg;
      bgEl.style.background = bg;
    }
    updateColors();

    PALETTE.forEach(function (hex) {
      const sw = document.createElement("div");
      sw.className = "paint-swatch";
      sw.style.background = hex;
      sw.addEventListener("click", function () { fg = hex; updateColors(); });
      sw.addEventListener("contextmenu", function (e) { e.preventDefault(); bg = hex; updateColors(); });
      swatchesEl.appendChild(sw);
    });

    function getPos(ev) {
      const rect = canvas.getBoundingClientRect();
      const pt = ev.touches ? ev.touches[0] : ev;
      return {
        x: Math.floor((pt.clientX - rect.left) * (canvas.width / rect.width)),
        y: Math.floor((pt.clientY - rect.top) * (canvas.height / rect.height))
      };
    }

    function hexToRgba(hex) {
      const v = parseInt(hex.slice(1), 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255];
    }

    function floodFill(x, y, fillHex) {
      if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = img.data;
      const w = canvas.width, h = canvas.height;
      const idx0 = (y * w + x) * 4;
      const sr = data[idx0], sg = data[idx0 + 1], sb = data[idx0 + 2];
      const [fr, fg2, fb] = hexToRgba(fillHex);
      if (sr === fr && sg === fg2 && sb === fb) return;
      const stack = [[x, y]];
      while (stack.length) {
        const [cx, cy] = stack.pop();
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
        const i = (cy * w + cx) * 4;
        if (Math.abs(data[i] - sr) > 12 || Math.abs(data[i + 1] - sg) > 12 || Math.abs(data[i + 2] - sb) > 12) continue;
        data[i] = fr; data[i + 1] = fg2; data[i + 2] = fb; data[i + 3] = 255;
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      ctx.putImageData(img, 0, 0);
    }

    function onStart(ev) {
      ev.preventDefault();
      const p = getPos(ev);
      startX = p.x; startY = p.y;
      if (tool === "picker") {
        const px = ctx.getImageData(p.x, p.y, 1, 1).data;
        fg = "#" + [px[0], px[1], px[2]].map(function (n) { return n.toString(16).padStart(2, "0"); }).join("");
        updateColors();
        return;
      }
      pushUndo();
      if (tool === "fill") {
        floodFill(p.x, p.y, fg);
        return;
      }
      drawing = true;
      snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const sz = parseInt(sizeSel.value, 10) || 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (tool === "pencil" || tool === "brush" || tool === "eraser") {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.strokeStyle = tool === "eraser" ? bg : fg;
        ctx.lineWidth = tool === "pencil" ? Math.max(1, Math.floor(sz / 2)) : (tool === "eraser" ? sz * 2 : sz);
        ctx.lineTo(p.x + 0.1, p.y + 0.1);
        ctx.stroke();
      } else if (tool === "spray") {
        sprayAt(p.x, p.y, sz * 2);
      }
    }

    function sprayAt(x, y, radius) {
      ctx.fillStyle = fg;
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * radius;
        ctx.fillRect(Math.floor(x + Math.cos(a) * r), Math.floor(y + Math.sin(a) * r), 1, 1);
      }
    }

    function onMove(ev) {
      const p = getPos(ev);
      coordsEl.textContent = p.x + ", " + p.y;
      if (!drawing) return;
      ev.preventDefault();
      const sz = parseInt(sizeSel.value, 10) || 5;
      if (tool === "pencil" || tool === "brush" || tool === "eraser") {
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (tool === "spray") {
        sprayAt(p.x, p.y, sz * 2);
      } else if (tool === "line" || tool === "rect" || tool === "ellipse") {
        ctx.putImageData(snapshot, 0, 0);
        ctx.strokeStyle = fg;
        ctx.lineWidth = sz;
        ctx.beginPath();
        if (tool === "line") {
          ctx.moveTo(startX, startY);
          ctx.lineTo(p.x, p.y);
        } else if (tool === "rect") {
          ctx.rect(startX, startY, p.x - startX, p.y - startY);
        } else {
          ctx.ellipse(
            (startX + p.x) / 2, (startY + p.y) / 2,
            Math.abs(p.x - startX) / 2, Math.abs(p.y - startY) / 2,
            0, 0, Math.PI * 2
          );
        }
        ctx.stroke();
      }
    }

    function onEnd() { drawing = false; }

    canvas.addEventListener("mousedown", onStart);
    canvas.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
    canvas.addEventListener("touchstart", onStart, { passive: false });
    canvas.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);

    win.onClose = function () {
      window.removeEventListener("mouseup", onEnd);
      window.removeEventListener("touchend", onEnd);
    };

    win.body.querySelector(".pt-undo").addEventListener("click", function () {
      if (undoStack.length > 1) {
        ctx.putImageData(undoStack.pop(), 0, 0);
      }
    });
    win.body.querySelector(".pt-clear").addEventListener("click", function () {
      pushUndo();
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    });
    win.body.querySelector(".pt-save").addEventListener("click", function () {
      const def = currentPath ? window.TT99FS.getName(currentPath) : ("Drawing_" + Date.now().toString().slice(-4) + ".png");
      const name = prompt("Save drawing to C:\\My Documents\\Pictures\\ as:", def);
      if (!name) return;
      const clean = name.trim().replace(/[\\/:*?"<>|]/g, "_");
      const path = "C:\\My Documents\\Pictures\\" + (clean.toLowerCase().endsWith(".png") ? clean : clean + ".png");
      window.TT99FS.writeFile(path, "png", canvas.toDataURL("image/png"));
      currentPath = path;
      win.setTitle(window.TT99FS.getName(path) + " - Paint");
      statusEl.textContent = "Saved to " + path;
      window.TT99Sound.playDing();
    });
  }

  return { open };
})();
