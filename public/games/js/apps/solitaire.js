// Classic Windows 98 Klondike Solitaire (Draw 1/3, Click & Drag, Auto-Foundation, Bouncing Win Cascade)
window.TT99Solitaire = (function () {
  const SUITS = ["♠", "♥", "♣", "♦"];
  const RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const isRed = function (s) { return s === "♥" || s === "♦"; };

  function open() {
    let stock = [], waste = [], found = [[], [], [], []], tab = [[], [], [], [], [], [], []];
    let drawCount = 1, cardBack = "back-classic", score = 0, seconds = 0, timerId = null;
    let selected = null, undoHistory = [], animId = null;

    const win = window.TT99WM.createWindow({
      id: "app_solitaire",
      singleton: true,
      title: "Solitaire",
      icon: "🃏",
      width: 680,
      height: 520,
      onClose: function () {
        if (timerId) clearInterval(timerId);
        if (animId) cancelAnimationFrame(animId);
      }
    });

    win.body.innerHTML =
      '<div class="win-menubar">' +
        '<button class="win-menu-btn sol-new" type="button">New Deal</button>' +
        '<button class="win-menu-btn sol-undo" type="button">Undo</button>' +
        '<button class="win-menu-btn sol-draw" type="button">Draw: 1</button>' +
        '<button class="win-menu-btn sol-back" type="button">Deck: Classic</button>' +
      '</div>' +
      '<div class="sol-board">' +
        '<div class="sol-top-row"></div>' +
        '<div class="sol-tableau"></div>' +
        '<canvas class="sol-win-canvas"></canvas>' +
      '</div>' +
      '<div class="win-statusbar"><span class="sol-score">Score: 0</span><span class="sol-time">Time: 0s</span></div>';

    const topRow = win.body.querySelector(".sol-top-row");
    const tabRow = win.body.querySelector(".sol-tableau");
    const winCanvas = win.body.querySelector(".sol-win-canvas");
    const scoreEl = win.body.querySelector(".sol-score");
    const timeEl = win.body.querySelector(".sol-time");
    const drawBtn = win.body.querySelector(".sol-draw");
    const backBtn = win.body.querySelector(".sol-back");

    const BACKS = [
      ["back-classic", "Classic"],
      ["back-castle", "Castle"],
      ["back-beach", "Beach"],
      ["back-robot", "Robot"]
    ];
    let backIdx = 0;

    function saveState() {
      undoHistory.push(JSON.stringify({ stock, waste, found, tab, score }));
      if (undoHistory.length > 30) undoHistory.shift();
    }

    function newDeal() {
      if (animId) { cancelAnimationFrame(animId); animId = null; }
      const wctx = winCanvas.getContext("2d");
      wctx.clearRect(0, 0, winCanvas.width, winCanvas.height);

      const deck = [];
      SUITS.forEach(function (s) {
        for (let r = 1; r <= 13; r++) deck.push({ suit: s, rank: r, faceUp: false });
      });
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
      }

      found = [[], [], [], []];
      tab = [[], [], [], [], [], [], []];
      waste = [];
      selected = null;
      undoHistory = [];
      score = 0; seconds = 0;

      for (let c = 0; c < 7; c++) {
        for (let r = 0; r <= c; r++) {
          const card = deck.pop();
          card.faceUp = (r === c);
          tab[c].push(card);
        }
      }
      stock = deck;

      if (timerId) clearInterval(timerId);
      timerId = setInterval(function () {
        seconds++;
        timeEl.textContent = "Time: " + seconds + "s";
      }, 1000);
      render();
    }

    function canPlaceOnFoundation(card, fIdx) {
      const pile = found[fIdx];
      if (!pile.length) return card.rank === 1;
      const top = pile[pile.length - 1];
      return top.suit === card.suit && card.rank === top.rank + 1;
    }

    function canPlaceOnTableau(card, colIdx) {
      const pile = tab[colIdx];
      if (!pile.length) return card.rank === 13;
      const top = pile[pile.length - 1];
      return top.faceUp && isRed(top.suit) !== isRed(card.suit) && card.rank === top.rank - 1;
    }

    function moveCards(from, toType, toIdx) {
      let moving = [];
      if (from.type === "waste") {
        if (!waste.length) return false;
        moving = [waste[waste.length - 1]];
      } else if (from.type === "tab") {
        moving = tab[from.col].slice(from.idx);
      } else if (from.type === "found") {
        if (!found[from.col].length) return false;
        moving = [found[from.col][found[from.col].length - 1]];
      }
      if (!moving.length) return false;

      if (toType === "found") {
        if (moving.length !== 1 || !canPlaceOnFoundation(moving[0], toIdx)) return false;
        saveState();
        removeFrom(from);
        found[toIdx].push(moving[0]);
        score += 10;
      } else if (toType === "tab") {
        if (!canPlaceOnTableau(moving[0], toIdx)) return false;
        saveState();
        removeFrom(from);
        moving.forEach(function (c) { tab[toIdx].push(c); });
        if (from.type === "waste") score += 5;
      } else {
        return false;
      }

      if (from.type === "tab" && tab[from.col].length) {
        const last = tab[from.col][tab[from.col].length - 1];
        if (!last.faceUp) { last.faceUp = true; score += 5; }
      }
      window.TT99Sound.playCard();
      selected = null;
      render();
      checkWin();
      return true;
    }

    function removeFrom(from) {
      if (from.type === "waste") waste.pop();
      else if (from.type === "found") found[from.col].pop();
      else if (from.type === "tab") tab[from.col].splice(from.idx);
    }

    function tryAutoFoundation(from) {
      const card = from.type === "waste" ? waste[waste.length - 1]
        : (from.type === "tab" && from.idx === tab[from.col].length - 1 ? tab[from.col][from.idx] : null);
      if (!card) return;
      for (let f = 0; f < 4; f++) {
        if (canPlaceOnFoundation(card, f)) {
          moveCards(from, "found", f);
          return;
        }
      }
    }

    function checkWin() {
      const total = found.reduce(function (acc, p) { return acc + p.length; }, 0);
      if (total === 52) {
        if (timerId) clearInterval(timerId);
        window.TT99Sound.playWin();
        startWinCascade();
      }
    }

    function startWinCascade() {
      const rect = winCanvas.parentElement.getBoundingClientRect();
      winCanvas.width = rect.width;
      winCanvas.height = rect.height;
      const wctx = winCanvas.getContext("2d");
      const bouncers = [];
      for (let i = 0; i < 20; i++) {
        bouncers.push({
          x: 80 + Math.random() * (winCanvas.width - 160),
          y: 20 + Math.random() * 80,
          vx: (Math.random() > 0.5 ? 1 : -1) * (2.5 + Math.random() * 3),
          vy: -2 - Math.random() * 4,
          suit: SUITS[i % 4],
          rank: RANKS[(i % 13) + 1]
        });
      }
      function step() {
        bouncers.forEach(function (b) {
          b.vy += 0.35;
          b.x += b.vx;
          b.y += b.vy;
          if (b.y + 72 > winCanvas.height) { b.y = winCanvas.height - 72; b.vy *= -0.82; }
          if (b.x < 0 || b.x + 52 > winCanvas.width) b.vx *= -1;
          wctx.fillStyle = "#fff";
          wctx.strokeStyle = "#222";
          wctx.fillRect(b.x, b.y, 52, 72);
          wctx.strokeRect(b.x, b.y, 52, 72);
          wctx.fillStyle = isRed(b.suit) ? "#cc0000" : "#111";
          wctx.font = "bold 14px Tahoma";
          wctx.fillText(b.rank + b.suit, b.x + 6, b.y + 18);
          wctx.font = "24px Tahoma";
          wctx.fillText(b.suit, b.x + 17, b.y + 46);
        });
        animId = requestAnimationFrame(step);
      }
      step();
    }

    function makeCardEl(card, src) {
      const el = document.createElement("div");
      if (!card.faceUp) {
        el.className = "sol-card facedown " + cardBack;
        return el;
      }
      el.className = "sol-card " + (isRed(card.suit) ? "red" : "black");
      if (selected && selected.type === src.type && selected.col === src.col && selected.idx === src.idx) {
        el.classList.add("selected");
      }
      el.innerHTML =
        '<div>' + RANKS[card.rank] + card.suit + '</div>' +
        '<div class="sol-card-mid">' + card.suit + '</div>' +
        '<div style="text-align:right;transform:rotate(180deg)">' + RANKS[card.rank] + card.suit + '</div>';

      el.draggable = true;
      el.addEventListener("dragstart", function (e) {
        selected = src;
        e.dataTransfer.setData("text/plain", JSON.stringify(src));
      });
      el.addEventListener("dblclick", function (e) {
        e.stopPropagation();
        tryAutoFoundation(src);
      });
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        if (selected) {
          if (selected.type === src.type && selected.col === src.col && selected.idx === src.idx) {
            selected = null;
            render();
            return;
          }
          if (src.type === "tab" && moveCards(selected, "tab", src.col)) return;
          if (src.type === "found" && moveCards(selected, "found", src.col)) return;
        }
        selected = src;
        render();
      });
      return el;
    }

    function render() {
      scoreEl.textContent = "Score: " + score;
      topRow.innerHTML = "";
      tabRow.innerHTML = "";

      // Stock
      const stockSlot = document.createElement("div");
      stockSlot.className = "sol-slot";
      if (stock.length) {
        const back = document.createElement("div");
        back.className = "sol-card facedown " + cardBack;
        stockSlot.appendChild(back);
      } else {
        stockSlot.innerHTML = '<div style="color:#fff;text-align:center;line-height:70px;font-size:20px;cursor:pointer;">↺</div>';
      }
      stockSlot.addEventListener("click", function () {
        saveState();
        selected = null;
        if (stock.length) {
          for (let i = 0; i < drawCount && stock.length; i++) {
            const c = stock.pop();
            c.faceUp = true;
            waste.push(c);
          }
        } else {
          while (waste.length) {
            const c = waste.pop();
            c.faceUp = false;
            stock.push(c);
          }
        }
        window.TT99Sound.playCard();
        render();
      });
      topRow.appendChild(stockSlot);

      // Waste
      const wasteSlot = document.createElement("div");
      wasteSlot.className = "sol-slot";
      if (waste.length) {
        const top = waste[waste.length - 1];
        wasteSlot.appendChild(makeCardEl(top, { type: "waste", col: 0, idx: waste.length - 1 }));
      }
      topRow.appendChild(wasteSlot);

      // Spacer
      topRow.appendChild(document.createElement("div"));

      // 4 Foundations
      for (let f = 0; f < 4; f++) {
        const fSlot = document.createElement("div");
        fSlot.className = "sol-slot";
        fSlot.innerHTML = '<div style="color:rgba(255,255,255,0.35);text-align:center;line-height:70px;font-size:22px;">' + SUITS[f] + '</div>';
        (function (fi) {
          fSlot.addEventListener("dragover", function (e) { e.preventDefault(); });
          fSlot.addEventListener("drop", function (e) {
            e.preventDefault();
            if (selected) moveCards(selected, "found", fi);
          });
          fSlot.addEventListener("click", function () {
            if (selected) moveCards(selected, "found", fi);
          });
        })(f);
        if (found[f].length) {
          const top = found[f][found[f].length - 1];
          fSlot.appendChild(makeCardEl(top, { type: "found", col: f, idx: found[f].length - 1 }));
        }
        topRow.appendChild(fSlot);
      }

      // 7 Tableau columns
      for (let c = 0; c < 7; c++) {
        const colSlot = document.createElement("div");
        colSlot.className = "sol-slot";
        colSlot.style.minHeight = "260px";
        colSlot.style.borderStyle = "dashed";
        (function (ci) {
          colSlot.addEventListener("dragover", function (e) { e.preventDefault(); });
          colSlot.addEventListener("drop", function (e) {
            e.preventDefault();
            if (selected) moveCards(selected, "tab", ci);
          });
          colSlot.addEventListener("click", function () {
            if (selected) moveCards(selected, "tab", ci);
          });
        })(c);
        tab[c].forEach(function (card, idx) {
          const cEl = makeCardEl(card, { type: "tab", col: c, idx: idx });
          cEl.style.top = (idx * (card.faceUp ? 22 : 12)) + "px";
          colSlot.appendChild(cEl);
        });
        tabRow.appendChild(colSlot);
      }
    }

    win.body.querySelector(".sol-new").addEventListener("click", newDeal);
    win.body.querySelector(".sol-undo").addEventListener("click", function () {
      if (!undoHistory.length) return;
      const prev = JSON.parse(undoHistory.pop());
      stock = prev.stock; waste = prev.waste; found = prev.found; tab = prev.tab; score = prev.score;
      selected = null;
      render();
    });
    drawBtn.addEventListener("click", function () {
      drawCount = drawCount === 1 ? 3 : 1;
      drawBtn.textContent = "Draw: " + drawCount;
      newDeal();
    });
    backBtn.addEventListener("click", function () {
      backIdx = (backIdx + 1) % BACKS.length;
      cardBack = BACKS[backIdx][0];
      backBtn.textContent = "Deck: " + BACKS[backIdx][1];
      render();
    });

    newDeal();
  }

  return { open };
})();
