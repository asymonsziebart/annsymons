// Time Travel (Windows 98 PC) — Boot Screen, Desktop Icons, Start Menu, Clock, App Launcher
(function () {
  const bootScreen = document.getElementById("boot-screen");
  const bootBios = document.getElementById("boot-bios");
  const bootWin98 = document.getElementById("boot-win98");
  const bootSkipBtn = document.getElementById("boot-skip-btn");
  const bootSoundBtn = document.getElementById("boot-sound-btn");
  const desktopEl = document.getElementById("desktop");
  const iconsEl = document.getElementById("desktop-icons");
  const startBtn = document.getElementById("start-btn");
  const startMenu = document.getElementById("start-menu");
  const ctxMenu = document.getElementById("context-menu");
  const traySound = document.getElementById("tray-sound");
  const trayClock = document.getElementById("tray-clock");

  /** Real family games open on the home server via /games/play/<app> (new tab). */
  const REAL_GAME_APPS = {
    barbie: "detective_barbie",
    billnye: "bill_nye_stop_the_rock",
    nfs2: "need_for_speed_ii",
    spooky: "spooky_mansion"
  };

  let booted = false;
  function finishBoot(playChime) {
    if (booted) return;
    booted = true;
    if (playChime) window.TT99Sound.playStartup();
    bootScreen.classList.add("fade-out");
    setTimeout(function () { bootScreen.style.display = "none"; }, 380);
  }

  setTimeout(function () {
    if (!booted) {
      bootBios.style.display = "none";
      bootWin98.style.display = "block";
    }
  }, 1100);
  setTimeout(function () { finishBoot(false); }, 2900);

  bootSkipBtn.addEventListener("click", function () { finishBoot(false); });
  bootSoundBtn.addEventListener("click", function () { finishBoot(true); });

  function openRealGame(appId) {
    const url = "/games/play/" + encodeURIComponent(appId);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function launchApp(app, arg) {
    startMenu.style.display = "none";
    ctxMenu.style.display = "none";
    window.TT99Sound.playClick();
    if (REAL_GAME_APPS[app]) {
      openRealGame(REAL_GAME_APPS[app]);
      return;
    }
    if (app === "explorer") window.TT99Explorer.open(arg || "C:\\");
    else if (app === "dos") window.TT99CDROM.launchDosRunner({});
    else if (app === "paint") window.TT99Paint.open(arg || null);
    else if (app === "solitaire") window.TT99Solitaire.open();
    else if (app === "minesweeper") window.TT99Minesweeper.open();
    else if (app === "sims") window.TT99Sims.open();
    else if (app === "barbie-tribute") window.TT99Barbie.open();
    else if (app === "notepad") window.TT99Notepad.open(arg || null);
    else if (app === "calculator") window.TT99Calculator.open();
  }

  const DESKTOP_ICONS = [
    { label: "My Computer", ico: "💻", app: "explorer", arg: "C:\\" },
    { label: "D:\\ CD-ROM Drive", ico: "💿", app: "explorer", arg: "D:\\" },
    { label: "My Documents", ico: "📁", app: "explorer", arg: "C:\\My Documents" },
    { label: "Recycle Bin", ico: "🗑️", app: "explorer", arg: "RECYCLE" },
    { label: "The Sims (1999)", ico: "🏠", app: "sims" },
    { label: "Detective Barbie", ico: "👗", app: "barbie", title: "Opens in a new tab" },
    { label: "Bill Nye: Stop the Rock!", ico: "🔬", app: "billnye", title: "Opens in a new tab" },
    { label: "Need for Speed II", ico: "🏎️", app: "nfs2", title: "Opens in a new tab" },
    { label: "Spooky Mansion", ico: "👻", app: "spooky", title: "Opens in a new tab" },
    { label: "Paint", ico: "🎨", app: "paint" },
    { label: "Solitaire", ico: "🃏", app: "solitaire" },
    { label: "Minesweeper", ico: "💣", app: "minesweeper" },
    { label: "MS-DOS Prompt", ico: "⬛", app: "dos" },
    { label: "Notepad", ico: "📝", app: "notepad" },
    { label: "Calculator", ico: "🧮", app: "calculator" }
  ];

  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;

  function renderIcons() {
    iconsEl.innerHTML = "";
    DESKTOP_ICONS.forEach(function (item) {
      const el = document.createElement("div");
      el.className = "desktop-icon";
      el.innerHTML = '<div class="di-glyph">' + item.ico + '</div><div class="di-label"></div>';
      el.querySelector(".di-label").textContent = item.label;
      if (item.title) el.title = item.title;
      if (REAL_GAME_APPS[item.app]) {
        el.setAttribute("data-opens-new-tab", "1");
        const tip = document.createElement("div");
        tip.className = "di-newtab-tip";
        tip.textContent = "new tab";
        el.appendChild(tip);
      }
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        iconsEl.querySelectorAll(".desktop-icon").forEach(function (n) { n.classList.remove("selected"); });
        el.classList.add("selected");
        if (isTouch) launchApp(item.app, item.arg);
      });
      el.addEventListener("dblclick", function (e) {
        e.stopPropagation();
        launchApp(item.app, item.arg);
      });
      iconsEl.appendChild(el);
    });
  }
  renderIcons();

  // Start menu
  startBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    ctxMenu.style.display = "none";
    const open = startMenu.style.display === "flex";
    startMenu.style.display = open ? "none" : "flex";
    window.TT99Sound.playClick();
  });

  startMenu.querySelectorAll(".start-item").forEach(function (item) {
    item.addEventListener("click", function () {
      if (item.dataset.action === "back-hub") {
        window.location.href = "/";
        return;
      }
      launchApp(item.dataset.app, item.dataset.arg);
    });
  });

  // Desktop click & context menu
  desktopEl.addEventListener("click", function () {
    startMenu.style.display = "none";
    ctxMenu.style.display = "none";
    iconsEl.querySelectorAll(".desktop-icon").forEach(function (n) { n.classList.remove("selected"); });
  });

  desktopEl.addEventListener("contextmenu", function (e) {
    if (e.target.closest(".win-window")) return;
    e.preventDefault();
    startMenu.style.display = "none";
    ctxMenu.style.display = "block";
    ctxMenu.style.left = Math.min(e.clientX, window.innerWidth - 205) + "px";
    ctxMenu.style.top = Math.min(e.clientY, window.innerHeight - 230) + "px";
  });

  const WALLPAPERS = ["", "wp-clouds", "wp-plum", "wp-matrix"];
  let wpIdx = 0;
  ctxMenu.querySelectorAll(".ctx-item").forEach(function (item) {
    item.addEventListener("click", function (e) {
      e.stopPropagation();
      ctxMenu.style.display = "none";
      const act = item.dataset.action;
      if (act === "arrange" || act === "refresh") renderIcons();
      else if (act === "new-note") launchApp("notepad");
      else if (act === "open-cd") launchApp("explorer", "D:\\");
      else if (act === "open-dos") launchApp("dos");
      else if (act === "wallpaper") {
        desktopEl.classList.remove("wp-clouds", "wp-plum", "wp-matrix");
        wpIdx = (wpIdx + 1) % WALLPAPERS.length;
        if (WALLPAPERS[wpIdx]) desktopEl.classList.add(WALLPAPERS[wpIdx]);
      } else if (act === "about") {
        alert("Time Travel — Windows 98 PC (Dec 28, 1999)\nHosted on annsymons.com\n\nTip: Real CD games (Barbie, Bill Nye, NFS II, Spooky Mansion) open in a new tab. Open Recycle Bin for a secret clue, and open D:\\ CD-ROM Drive to upload & play DOS games in the browser!");
      }
    });
  });

  // Sound toggle
  traySound.addEventListener("click", function () {
    const muted = window.TT99Sound.toggleMute();
    traySound.textContent = muted ? "🔇" : "🔊";
  });

  // 1999 System Tray Clock (Dec 28, 1999 + live time)
  function updateClock() {
    const now = new Date();
    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    trayClock.textContent = "Dec 28, 1999  " + h + ":" + m + " " + ampm;
  }
  updateClock();
  setInterval(updateClock, 15000);
})();
