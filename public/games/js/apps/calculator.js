// Classic Windows 98 Calculator
window.TT99Calculator = (function () {
  function open() {
    const win = window.TT99WM.createWindow({
      id: "app_calc",
      singleton: true,
      title: "Calculator",
      icon: "🧮",
      width: 280,
      height: 310
    });

    win.body.innerHTML =
      '<div class="calc-wrap">' +
        '<input class="win-inset calc-display" readonly value="0">' +
        '<div style="display:flex;gap:4px;">' +
          '<button class="win-btn calc-btn op" data-k="Back" style="flex:1">Backspace</button>' +
          '<button class="win-btn calc-btn op" data-k="CE" style="flex:1">CE</button>' +
          '<button class="win-btn calc-btn op" data-k="C" style="flex:1">C</button>' +
        '</div>' +
        '<div class="calc-grid">' +
          '<button class="win-btn calc-btn op" data-k="MC">MC</button>' +
          '<button class="win-btn calc-btn num" data-k="7">7</button>' +
          '<button class="win-btn calc-btn num" data-k="8">8</button>' +
          '<button class="win-btn calc-btn num" data-k="9">9</button>' +
          '<button class="win-btn calc-btn op" data-k="/">/</button>' +

          '<button class="win-btn calc-btn op" data-k="MR">MR</button>' +
          '<button class="win-btn calc-btn num" data-k="4">4</button>' +
          '<button class="win-btn calc-btn num" data-k="5">5</button>' +
          '<button class="win-btn calc-btn num" data-k="6">6</button>' +
          '<button class="win-btn calc-btn op" data-k="*">*</button>' +

          '<button class="win-btn calc-btn op" data-k="MS">MS</button>' +
          '<button class="win-btn calc-btn num" data-k="1">1</button>' +
          '<button class="win-btn calc-btn num" data-k="2">2</button>' +
          '<button class="win-btn calc-btn num" data-k="3">3</button>' +
          '<button class="win-btn calc-btn op" data-k="-">-</button>' +

          '<button class="win-btn calc-btn op" data-k="M+">M+</button>' +
          '<button class="win-btn calc-btn num" data-k="0">0</button>' +
          '<button class="win-btn calc-btn num" data-k="+-">+/-</button>' +
          '<button class="win-btn calc-btn num" data-k=".">.</button>' +
          '<button class="win-btn calc-btn op" data-k="+">+</button>' +

          '<button class="win-btn calc-btn op" data-k="sqrt">sqrt</button>' +
          '<button class="win-btn calc-btn op" data-k="%">%</button>' +
          '<button class="win-btn calc-btn op" data-k="1/x">1/x</button>' +
          '<button class="win-btn calc-btn op" data-k="=" style="grid-column:span 2">=</button>' +
        '</div>' +
      '</div>';

    const disp = win.body.querySelector(".calc-display");
    let current = "0", acc = null, pendingOp = null, resetNext = false, memory = 0;

    function fmt(n) {
      if (!isFinite(n)) return "Error";
      return String(parseFloat(n.toPrecision(12)));
    }

    function compute(a, op, b) {
      if (op === "+") return a + b;
      if (op === "-") return a - b;
      if (op === "*") return a * b;
      if (op === "/") return b === 0 ? Infinity : a / b;
      return b;
    }

    function press(k) {
      window.TT99Sound.playClick();
      if (/^[0-9]$/.test(k)) {
        current = (resetNext || current === "0" || current === "Error") ? k : current + k;
        resetNext = false;
      } else if (k === ".") {
        if (resetNext) { current = "0."; resetNext = false; }
        else if (!current.includes(".")) current += ".";
      } else if (k === "C") {
        current = "0"; acc = null; pendingOp = null; resetNext = false;
      } else if (k === "CE") {
        current = "0"; resetNext = false;
      } else if (k === "Back") {
        current = current.length > 1 ? current.slice(0, -1) : "0";
      } else if (k === "+-") {
        current = fmt(-parseFloat(current || "0"));
      } else if (k === "sqrt") {
        const v = parseFloat(current);
        current = v < 0 ? "Error" : fmt(Math.sqrt(v));
        resetNext = true;
      } else if (k === "1/x") {
        const v = parseFloat(current);
        current = v === 0 ? "Error" : fmt(1 / v);
        resetNext = true;
      } else if (k === "%") {
        current = fmt((acc !== null ? acc : 1) * parseFloat(current) / 100);
        resetNext = true;
      } else if (k === "MC") { memory = 0; }
      else if (k === "MR") { current = fmt(memory); resetNext = true; }
      else if (k === "MS") { memory = parseFloat(current) || 0; resetNext = true; }
      else if (k === "M+") { memory += parseFloat(current) || 0; resetNext = true; }
      else if (["+", "-", "*", "/"].includes(k)) {
        const v = parseFloat(current);
        if (acc !== null && pendingOp && !resetNext) {
          acc = compute(acc, pendingOp, v);
          current = fmt(acc);
        } else {
          acc = v;
        }
        pendingOp = k;
        resetNext = true;
      } else if (k === "=") {
        if (acc !== null && pendingOp) {
          acc = compute(acc, pendingOp, parseFloat(current));
          current = fmt(acc);
          pendingOp = null;
          resetNext = true;
        }
      }
      disp.value = current;
    }

    win.body.querySelectorAll(".calc-btn").forEach(function (b) {
      b.addEventListener("click", function () { press(b.dataset.k); });
    });
  }

  return { open };
})();
