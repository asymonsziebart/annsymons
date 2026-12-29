// The Sims (1999 Tribute) — Playable Retro Room & Needs Simulation
window.TT99Sims = (function () {
  function open() {
    const state = {
      simoleons: 1250,
      simX: 46, simY: 56,
      needs: { Hunger: 78, Energy: 82, Fun: 70, Hygiene: 85, Comfort: 75, Social: 68 },
      log: ["Welcome to 1999 Sim Lane! Click furniture to keep your Sim happy."]
    };

    const FURNITURE = [
      { id: "fridge", label: "Fridge", ico: "🧊", x: 6, y: 14, fx: { Hunger: +28, Fun: +3 }, cost: 0, msg: "Made a microwave burrito & Surge soda! Sul sul!" },
      { id: "bed", label: "Bed", ico: "🛏️", x: 74, y: 16, fx: { Energy: +35, Comfort: +18 }, cost: 0, msg: "Took a cozy 1999 power nap. Zzz..." },
      { id: "tv", label: "CRT TV", ico: "📺", x: 38, y: 12, fx: { Fun: +26, Comfort: +8, Energy: -4 }, cost: 0, msg: "Watched TRL & Friends rerun on the 27\" CRT!" },
      { id: "shower", label: "Shower", ico: "🚿", x: 80, y: 62, fx: { Hygiene: +36, Energy: +4 }, cost: 0, msg: "Freshly showered and singing Backstreet Boys!" },
      { id: "pc", label: "90s PC", ico: "🖥️", x: 8, y: 62, fx: { Fun: +20, Social: +15, Energy: -6 }, earn: 85, msg: "Chatted on AIM & coded a GeoCities page! Earned §85!" },
      { id: "stereo", label: "Boombox", ico: "📻", x: 56, y: 58, fx: { Fun: +22, Social: +12 }, cost: 0, msg: "Blasted the 1999 Mix CD and danced!" },
      { id: "sofa", label: "Plaid Sofa", ico: "🛋️", x: 32, y: 60, fx: { Comfort: +28, Energy: +10 }, cost: 0, msg: "Lounged on the comfy plaid couch." },
      { id: "phone", label: "Corded Phone", ico: "☎️", x: 58, y: 14, fx: { Social: +30, Fun: +8 }, cost: 0, msg: "Called bestie on the landline (kicked brother off AOL!)." }
    ];

    let tickId = null;
    const win = window.TT99WM.createWindow({
      id: "app_sims",
      singleton: true,
      title: "The Sims (1999 Tribute)",
      icon: "🏠",
      width: 640,
      height: 430,
      onClose: function () { if (tickId) clearInterval(tickId); }
    });

    win.body.innerHTML =
      '<div class="win-toolbar">' +
        '<span class="sims-money" style="font-weight:bold;color:#006400;">§1,250</span>' +
        '<span class="sims-mood" style="margin-left:10px;font-size:11px;">Mood: Happy</span>' +
        '<div style="flex:1"></div>' +
        '<button class="win-btn sims-rosebud" type="button">Cheat: rosebud (+§500)</button>' +
      '</div>' +
      '<div class="sims-wrap">' +
        '<div class="sims-stage-col">' +
          '<div class="sims-room"></div>' +
          '<div class="sims-log win-inset"></div>' +
        '</div>' +
        '<div class="sims-side"></div>' +
      '</div>';

    const roomEl = win.body.querySelector(".sims-room");
    const sideEl = win.body.querySelector(".sims-side");
    const logEl = win.body.querySelector(".sims-log");
    const moneyEl = win.body.querySelector(".sims-money");
    const moodEl = win.body.querySelector(".sims-mood");

    const actorEl = document.createElement("div");
    actorEl.className = "sims-actor";
    actorEl.innerHTML = '<div class="sims-plumbob">💎</div><div style="font-size:26px;line-height:1;">🧍</div>';
    roomEl.appendChild(actorEl);

    FURNITURE.forEach(function (f) {
      const btn = document.createElement("div");
      btn.className = "sims-furn";
      btn.style.left = f.x + "%";
      btn.style.top = f.y + "%";
      btn.innerHTML = '<div style="font-size:22px;line-height:1;">' + f.ico + '</div><div>' + f.label + '</div>';
      btn.addEventListener("click", function () {
        state.simX = f.x + 2;
        state.simY = f.y + 8;
        Object.keys(f.fx).forEach(function (k) {
          state.needs[k] = Math.max(0, Math.min(100, state.needs[k] + f.fx[k]));
        });
        if (f.earn) state.simoleons += f.earn;
        state.log.unshift(f.msg);
        if (state.log.length > 12) state.log.pop();
        window.TT99Sound.playDing();
        render();
      });
      roomEl.appendChild(btn);
    });

    win.body.querySelector(".sims-rosebud").addEventListener("click", function () {
      state.simoleons += 500;
      state.log.unshift("Cheat activated: rosebud;!;!;! (+§500 Simoleons)");
      window.TT99Sound.playWin();
      render();
    });

    function render() {
      actorEl.style.left = state.simX + "%";
      actorEl.style.top = state.simY + "%";
      moneyEl.textContent = "§" + state.simoleons.toLocaleString();

      const vals = Object.values(state.needs);
      const avg = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
      const plumbob = actorEl.querySelector(".sims-plumbob");
      if (avg >= 65) { plumbob.style.filter = "hue-rotate(90deg)"; moodEl.textContent = "Mood: Feeling Great (Green Plumbob)"; }
      else if (avg >= 38) { plumbob.style.filter = "hue-rotate(20deg)"; moodEl.textContent = "Mood: Getting Tired (Yellow Plumbob)"; }
      else { plumbob.style.filter = "hue-rotate(300deg)"; moodEl.textContent = "Mood: Grumpy! Needs Attention (Red)"; }

      sideEl.innerHTML = "<div style='font-weight:bold;color:#000080;'>Live Needs</div>";
      Object.keys(state.needs).forEach(function (k) {
        const v = Math.round(state.needs[k]);
        const col = v >= 60 ? "#22c55e" : (v >= 35 ? "#eab308" : "#ef4444");
        const row = document.createElement("div");
        row.className = "sims-need";
        row.innerHTML =
          '<div style="display:flex;justify-content:space-between;"><span>' + k + '</span><span>' + v + '%</span></div>' +
          '<div class="sims-bar"><div class="sims-bar-fill" style="width:' + v + '%;background:' + col + ';"></div></div>';
        sideEl.appendChild(row);
      });

      logEl.innerHTML = state.log.map(function (l) { return "<div>• " + l + "</div>"; }).join("");
    }

    tickId = setInterval(function () {
      state.needs.Hunger = Math.max(0, state.needs.Hunger - 1.4);
      state.needs.Energy = Math.max(0, state.needs.Energy - 1.0);
      state.needs.Fun = Math.max(0, state.needs.Fun - 1.2);
      state.needs.Hygiene = Math.max(0, state.needs.Hygiene - 0.8);
      state.needs.Comfort = Math.max(0, state.needs.Comfort - 0.9);
      state.needs.Social = Math.max(0, state.needs.Social - 1.1);
      render();
    }, 2500);

    render();
  }

  return { open };
})();
