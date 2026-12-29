// Classic Windows 98 Minesweeper (Beginner 9x9 / Intermediate 16x16 + iPhone Flag Mode)
window.TT99Minesweeper = (function () {
  const NUM_COLORS = ["", "#0000ff", "#008000", "#ff0000", "#000080", "#800000", "#008080", "#000000", "#808080"];

  function open() {
    let rows = 9, cols = 9, mines = 10;
    let board = [], revealed = [], flagged = [];
    let started = false, over = false, flagMode = false, timer = 0, timerId = null;

    const win = window.TT99WM.createWindow({
      id: "app_minesweeper",
      singleton: true,
      title: "Minesweeper",
      icon: "💣",
      width: 340,
      height: 410,
      onClose: function () { if (timerId) clearInterval(timerId); }
    });

    win.body.innerHTML =
      '<div class="win-menubar">' +
        '<button class="win-menu-btn ms-beg" type="button">Beginner (9×9)</button>' +
        '<button class="win-menu-btn ms-int" type="button">Intermediate (16×16)</button>' +
        '<button class="win-menu-btn ms-flag-toggle" type="button">🚩 Flag Mode: OFF</button>' +
      '</div>' +
      '<div class="ms-wrap">' +
        '<div class="ms-header win-inset">' +
          '<div class="ms-led ms-mines">010</div>' +
          '<button class="win-btn ms-face" type="button" style="font-size:18px;padding:2px 8px;">🙂</button>' +
          '<div class="ms-led ms-time">000</div>' +
        '</div>' +
        '<div class="ms-grid"></div>' +
      '</div>';

    const gridEl = win.body.querySelector(".ms-grid");
    const minesEl = win.body.querySelector(".ms-mines");
    const timeEl = win.body.querySelector(".ms-time");
    const faceEl = win.body.querySelector(".ms-face");
    const flagBtn = win.body.querySelector(".ms-flag-toggle");

    function pad3(n) { return String(Math.max(-99, Math.min(999, n))).padStart(3, "0"); }

    function init(r, c, m) {
      rows = r; cols = c; mines = m;
      started = false; over = false; timer = 0;
      if (timerId) { clearInterval(timerId); timerId = null; }
      board = Array.from({ length: rows }, function () { return Array(cols).fill(0); });
      revealed = Array.from({ length: rows }, function () { return Array(cols).fill(false); });
      flagged = Array.from({ length: rows }, function () { return Array(cols).fill(false); });
      faceEl.textContent = "🙂";
      timeEl.textContent = "000";
      minesEl.textContent = pad3(mines);
      render();
    }

    function placeMines(safeR, safeC) {
      let placed = 0;
      while (placed < mines) {
        const rr = Math.floor(Math.random() * rows);
        const cc = Math.floor(Math.random() * cols);
        if (board[rr][cc] === -1 || (Math.abs(rr - safeR) <= 1 && Math.abs(cc - safeC) <= 1)) continue;
        board[rr][cc] = -1;
        placed++;
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (board[r][c] === -1) continue;
          let cnt = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc] === -1) cnt++;
            }
          }
          board[r][c] = cnt;
        }
      }
    }

    function revealCell(r, c) {
      if (over || flagged[r][c] || revealed[r][c]) return;
      if (!started) {
        started = true;
        placeMines(r, c);
        timerId = setInterval(function () {
          timer++;
          timeEl.textContent = pad3(timer);
        }, 1000);
      }
      revealed[r][c] = true;
      if (board[r][c] === -1) {
        over = true;
        if (timerId) clearInterval(timerId);
        faceEl.textContent = "😵";
        window.TT99Sound.playError();
        for (let rr = 0; rr < rows; rr++) {
          for (let cc = 0; cc < cols; cc++) {
            if (board[rr][cc] === -1) revealed[rr][cc] = true;
          }
        }
        render();
        return;
      }
      if (board[r][c] === 0) {
        const stack = [[r, c]];
        while (stack.length) {
          const cur = stack.pop();
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = cur[0] + dr, nc = cur[1] + dc;
              if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !revealed[nr][nc] && !flagged[nr][nc]) {
                revealed[nr][nc] = true;
                if (board[nr][nc] === 0) stack.push([nr, nc]);
              }
            }
          }
        }
      }
      // Check win
      let unrevealedSafe = 0;
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = 0; cc < cols; cc++) {
          if (board[rr][cc] !== -1 && !revealed[rr][cc]) unrevealedSafe++;
        }
      }
      if (unrevealedSafe === 0) {
        over = true;
        if (timerId) clearInterval(timerId);
        faceEl.textContent = "😎";
        window.TT99Sound.playWin();
      } else {
        window.TT99Sound.playClick();
      }
      render();
    }

    function toggleFlag(r, c) {
      if (over || revealed[r][c]) return;
      flagged[r][c] = !flagged[r][c];
      let fCount = 0;
      for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) if (flagged[rr][cc]) fCount++;
      minesEl.textContent = pad3(mines - fCount);
      window.TT99Sound.playClick();
      render();
    }

    function render() {
      gridEl.style.gridTemplateColumns = "repeat(" + cols + ", 24px)";
      gridEl.innerHTML = "";
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = document.createElement("button");
          cell.type = "button";
          cell.className = "win-btn ms-cell" + (revealed[r][c] ? " revealed" : "");
          if (revealed[r][c]) {
            if (board[r][c] === -1) {
              cell.textContent = "💣";
              cell.style.background = "#ff9999";
            } else if (board[r][c] > 0) {
              cell.textContent = String(board[r][c]);
              cell.style.color = NUM_COLORS[board[r][c]];
            }
          } else if (flagged[r][c]) {
            cell.textContent = "🚩";
          }
          (function (rr, cc) {
            cell.addEventListener("click", function () {
              if (flagMode) toggleFlag(rr, cc);
              else revealCell(rr, cc);
            });
            cell.addEventListener("contextmenu", function (e) {
              e.preventDefault();
              toggleFlag(rr, cc);
            });
          })(r, c);
          gridEl.appendChild(cell);
        }
      }
    }

    faceEl.addEventListener("click", function () { init(rows, cols, mines); });
    win.body.querySelector(".ms-beg").addEventListener("click", function () { init(9, 9, 10); });
    win.body.querySelector(".ms-int").addEventListener("click", function () {
      if (!win.maximized) { win.el.style.width = "445px"; win.el.style.height = "520px"; }
      init(16, 16, 40);
    });
    flagBtn.addEventListener("click", function () {
      flagMode = !flagMode;
      flagBtn.textContent = "🚩 Flag Mode: " + (flagMode ? "ON" : "OFF");
    });

    init(9, 9, 10);
  }

  return { open };
})();
