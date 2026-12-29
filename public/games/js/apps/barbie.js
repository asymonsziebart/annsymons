// Barbie Fashion Studio (1998 Tribute) — Dress-Up Studio + Runway Walk + Save Snapshot
window.TT99Barbie = (function () {
  function open() {
    const cfg = {
      skin: "#f6c9a5",
      hairStyle: "long",
      hairColor: "#facc15",
      top: "#ec4899",
      bottom: "#3b82f6",
      shoes: "#be185d",
      accessory: "tiara",
      bg: "runway",
      walking: false
    };

    const win = window.TT99WM.createWindow({
      id: "app_barbie",
      singleton: true,
      title: "Barbie Fashion Studio (1998)",
      icon: "👗",
      width: 640,
      height: 480
    });

    win.body.innerHTML =
      '<div class="win-toolbar">' +
        '<button class="win-btn bb-rand" type="button">✨ Randomize</button>' +
        '<button class="win-btn bb-walk" type="button">💃 Runway Walk</button>' +
        '<button class="win-btn bb-save" type="button">📸 Save Snapshot to Pictures</button>' +
      '</div>' +
      '<div class="barbie-wrap">' +
        '<div class="barbie-stage">' +
          '<canvas class="bb-canvas win-inset" width="280" height="350" style="background:#fff;"></canvas>' +
        '</div>' +
        '<div class="barbie-controls"></div>' +
      '</div>';

    const canvas = win.body.querySelector(".bb-canvas");
    const ctx = canvas.getContext("2d");
    const ctrlEl = win.body.querySelector(".barbie-controls");
    let walkFrame = 0, walkId = null;

    const GROUPS = [
      { title: "Hair Style", key: "hairStyle", opts: [["long","Long Waves"],["ponytail","High Ponytail"],["bob","90s Bob"],["buns","Space Buns"]] },
      { title: "Hair Color", key: "hairColor", opts: [["#facc15","Blonde"],["#7c2d12","Brunette"],["#111827","Jet Black"],["#f472b6","Hot Pink"],["#dc2626","Auburn"]] },
      { title: "Top", key: "top", opts: [["#ec4899","Barbie Pink"],["#a855f7","Sparkle Purple"],["#06b6d4","Malibu Teal"],["#ffffff","Crop White"],["#facc15","Sunshine"]] },
      { title: "Skirt / Dress", key: "bottom", opts: [["#3b82f6","90s Denim"],["#f43f5e","Party Dress"],["#c084fc","Lavender Mini"],["#10b981","Mint Pleated"],["#111827","Velvet Black"]] },
      { title: "Platform Shoes", key: "shoes", opts: [["#be185d","Pink Heels"],["#ffffff","White Platforms"],["#facc15","Gold Sparkle"],["#111827","Black Boots"]] },
      { title: "Accessories", key: "accessory", opts: [["tiara","👑 Tiara"],["sunglasses","🕶️ Shades"],["clips","🦋 Butterfly Clips"],["handbag","👜 Purse"],["none","None"]] },
      { title: "Runway Background", key: "bg", opts: [["runway","1998 Runway"],["malibu","Malibu Beach"],["mall","90s Mall"],["prom","Disco Prom"]] }
    ];

    function draw() {
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background
      if (cfg.bg === "runway") {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#4c1d95"); g.addColorStop(0.65, "#be185d"); g.addColorStop(1, "#fbcfe8");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.beginPath(); ctx.moveTo(90, 230); ctx.lineTo(190, 230); ctx.lineTo(260, 350); ctx.lineTo(20, 350); ctx.fill();
      } else if (cfg.bg === "malibu") {
        ctx.fillStyle = "#38bdf8"; ctx.fillRect(0, 0, w, 210);
        ctx.fillStyle = "#0284c7"; ctx.fillRect(0, 175, w, 55);
        ctx.fillStyle = "#fde68a"; ctx.fillRect(0, 230, w, 120);
        ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(230, 50, 26, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.bg === "mall") {
        ctx.fillStyle = "#e0f2fe"; ctx.fillRect(0, 0, w, 230);
        ctx.fillStyle = "#f472b6"; ctx.fillRect(15, 25, 250, 36);
        ctx.fillStyle = "#fff"; ctx.font = "bold 16px Tahoma"; ctx.fillText("★ 1998 FASHION MALL ★", 42, 48);
        ctx.fillStyle = "#cbd5e1"; ctx.fillRect(0, 230, w, 120);
      } else {
        ctx.fillStyle = "#1e1b4b"; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.arc(140, 38, 22, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 18; i++) {
          ctx.fillStyle = i % 2 ? "#f472b6" : "#38bdf8";
          ctx.fillRect((i * 37) % w, 70 + (i * 23) % 240, 5, 5);
        }
      }

      // Camera flash sparkles during runway walk
      const sway = cfg.walking ? Math.sin(walkFrame * 0.25) * 8 : 0;
      const bob = cfg.walking ? Math.abs(Math.sin(walkFrame * 0.25)) * -4 : 0;
      if (cfg.walking && walkFrame % 12 < 3) {
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath(); ctx.arc(40 + (walkFrame * 19) % 200, 40 + (walkFrame * 13) % 140, 18, 0, Math.PI * 2); ctx.fill();
      }

      ctx.save();
      ctx.translate(140 + sway, 95 + bob);

      // Hair back
      ctx.fillStyle = cfg.hairColor;
      if (cfg.hairStyle === "long") {
        ctx.beginPath(); ctx.roundRect(-34, -18, 68, 95, 22); ctx.fill();
      } else if (cfg.hairStyle === "ponytail") {
        ctx.beginPath(); ctx.ellipse(26, 22, 16, 46, -0.25, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.hairStyle === "bob") {
        ctx.beginPath(); ctx.roundRect(-30, -18, 60, 54, 18); ctx.fill();
      } else if (cfg.hairStyle === "buns") {
        ctx.beginPath(); ctx.arc(-26, -24, 14, 0, Math.PI * 2); ctx.arc(26, -24, 14, 0, Math.PI * 2); ctx.fill();
      }

      // Legs
      ctx.fillStyle = cfg.skin;
      ctx.fillRect(-16, 130, 12, 80);
      ctx.fillRect(4, 130, 12, 80);

      // Shoes
      ctx.fillStyle = cfg.shoes;
      ctx.fillRect(-18, 206, 16, 16);
      ctx.fillRect(2, 206, 16, 16);

      // Arms
      ctx.strokeStyle = cfg.skin;
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-22, 46); ctx.lineTo(-42, 102); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(22, 46); ctx.lineTo(42, 102); ctx.stroke();

      // Top
      ctx.fillStyle = cfg.top;
      ctx.beginPath(); ctx.moveTo(-22, 36); ctx.lineTo(22, 36); ctx.lineTo(16, 94); ctx.lineTo(-16, 94); ctx.closePath(); ctx.fill();

      // Skirt / Dress
      ctx.fillStyle = cfg.bottom;
      ctx.beginPath(); ctx.moveTo(-18, 92); ctx.lineTo(18, 92); ctx.lineTo(36, 156); ctx.lineTo(-36, 156); ctx.closePath(); ctx.fill();

      // Neck & Head
      ctx.fillStyle = cfg.skin;
      ctx.fillRect(-6, 22, 12, 16);
      ctx.beginPath(); ctx.arc(0, 4, 24, 0, Math.PI * 2); ctx.fill();

      // Hair bangs
      ctx.fillStyle = cfg.hairColor;
      ctx.beginPath(); ctx.arc(0, -4, 25, Math.PI, Math.PI * 2); ctx.fill();

      // Face
      ctx.fillStyle = "#1e293b";
      ctx.beginPath(); ctx.arc(-8, 4, 2.6, 0, Math.PI * 2); ctx.arc(8, 4, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e11d48";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 12, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

      // Accessories
      if (cfg.accessory === "tiara") {
        ctx.fillStyle = "#facc15";
        ctx.beginPath(); ctx.moveTo(-16, -20); ctx.lineTo(-8, -32); ctx.lineTo(0, -24); ctx.lineTo(8, -32); ctx.lineTo(16, -20); ctx.closePath(); ctx.fill();
      } else if (cfg.accessory === "sunglasses") {
        ctx.fillStyle = "#111";
        ctx.fillRect(-18, -1, 15, 9); ctx.fillRect(3, -1, 15, 9); ctx.fillRect(-3, 2, 6, 2);
      } else if (cfg.accessory === "clips") {
        ctx.font = "14px serif"; ctx.fillText("🦋", -24, -12); ctx.fillText("🦋", 12, -12);
      } else if (cfg.accessory === "handbag") {
        ctx.fillStyle = "#ec4899"; ctx.fillRect(34, 96, 22, 18);
        ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.strokeRect(39, 88, 12, 9);
      }

      ctx.restore();
    }

    function renderControls() {
      ctrlEl.innerHTML = "";
      GROUPS.forEach(function (g) {
        const box = document.createElement("div");
        const title = document.createElement("div");
        title.className = "barbie-group-title";
        title.textContent = g.title;
        box.appendChild(title);
        const opts = document.createElement("div");
        opts.className = "barbie-opts";
        g.opts.forEach(function (o) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "win-btn" + (cfg[g.key] === o[0] ? " active" : "");
          btn.style.fontSize = "11px";
          btn.style.padding = "2px 6px";
          btn.textContent = o[1];
          btn.addEventListener("click", function () {
            cfg[g.key] = o[0];
            window.TT99Sound.playClick();
            renderControls();
            draw();
          });
          opts.appendChild(btn);
        });
        box.appendChild(opts);
        ctrlEl.appendChild(box);
      });
    }

    win.body.querySelector(".bb-rand").addEventListener("click", function () {
      GROUPS.forEach(function (g) {
        cfg[g.key] = g.opts[Math.floor(Math.random() * g.opts.length)][0];
      });
      window.TT99Sound.playDing();
      renderControls();
      draw();
    });

    const walkBtn = win.body.querySelector(".bb-walk");
    walkBtn.addEventListener("click", function () {
      cfg.walking = !cfg.walking;
      walkBtn.classList.toggle("active", cfg.walking);
      if (cfg.walking) {
        window.TT99Sound.playWin();
        walkId = setInterval(function () { walkFrame++; draw(); }, 50);
      } else if (walkId) {
        clearInterval(walkId); walkId = null; draw();
      }
    });

    win.body.querySelector(".bb-save").addEventListener("click", function () {
      const name = "Barbie_Look_" + Date.now().toString().slice(-4) + ".png";
      const path = "C:\\My Documents\\Pictures\\" + name;
      window.TT99FS.writeFile(path, "png", canvas.toDataURL("image/png"));
      window.TT99Sound.playDing();
      alert("Saved snapshot to " + path + "! Open File Explorer -> My Documents -> Pictures to view it.");
    });

    win.onClose = function () { if (walkId) clearInterval(walkId); };
    renderControls();
    draw();
  }

  return { open };
})();
