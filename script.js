
/* =====================================
   NOVACALC - PREMIUM CALCULATOR ENGINE
===================================== */

const $ = id => document.getElementById(id);

const expressionDisplay = $("expression");
const resultDisplay = $("result");

let expression = "";
let lastAnswer = 0;
let history = JSON.parse(localStorage.getItem("novaHistory") || "[]");

// =====================================
// DISPLAY
// =====================================

function updateDisplay() {
  expressionDisplay.textContent = expression || "";

  if (!expression) {
    resultDisplay.textContent = "0";
    return;
  }

  try {
    const value = calculate(expression);
    resultDisplay.textContent = formatNumber(value);
  } catch {
    resultDisplay.textContent = "0";
  }
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return "Error";

  if (Math.abs(value) < 1e-12 && value !== 0) {
    return "0";
  }

  return Number(value.toPrecision(12)).toString();
}

// =====================================
// SAFE MATHEMATICAL ENGINE
// =====================================

function calculate(input) {

  let tokens = input
    .replace(/π/g, "pi")
    .replace(/×/g, "*")
    .replace(/÷/g, "/");

  const allowed = /^[0-9+\-*/().,%^!a-zA-Z\s]+$/;

  if (!allowed.test(tokens)) {
    throw new Error("Invalid input");
  }

  tokens = tokens.replace(
    /\b(sin|cos|tan|log|ln|sqrt|pi|Ans)\b/g,
    " $1 "
  );

  const parts = tokens.match(
    /(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?|[a-zA-Z]+|[()+\-*/%^!]/g
  ) || [];

  if (parts.join("").length !== tokens.replace(/\s/g, "").length) {
    throw new Error("Invalid expression");
  }

  let position = 0;

  const peek = () => parts[position];

  const consume = () => parts[position++];

  const factorial = n => {
    if (!Number.isInteger(n) || n < 0 || n > 170) {
      throw new Error("Invalid factorial");
    }

    let answer = 1;

    for (let i = 2; i <= n; i++) {
      answer *= i;
    }

    return answer;
  };

  const functions = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    log: Math.log10,
    ln: Math.log,
    sqrt: Math.sqrt
  };

  function primary() {

    let token = consume();

    if (token === undefined) {
      throw new Error("Unexpected end");
    }

    if (token === "+") return primary();
    if (token === "-") return -primary();

    if (token === "(") {
      const value = addSub();

      if (consume() !== ")") {
        throw new Error("Missing bracket");
      }

      return value;
    }

    if (token === "pi") return Math.PI;
    if (token === "Ans") return lastAnswer;

    if (functions[token]) {
      if (consume() !== "(") {
        throw new Error("Function requires brackets");
      }

      const value = addSub();

      if (consume() !== ")") {
        throw new Error("Missing bracket");
      }

      return functions[token](value);
    }

    if (/^\d/.test(token)) {
      return Number(token);
    }

    throw new Error("Invalid value");
  }

  function power() {

    let value = primary();

    if (peek() === "^") {
      consume();
      value = Math.pow(value, unary());
    }

    return value;
  }

  function factorialPostfix() {

    let value = power();

    while (peek() === "!") {
      consume();
      value = factorial(value);
    }

    return value;
  }

  function unary() {

    if (peek() === "+") {
      consume();
      return unary();
    }

    if (peek() === "-") {
      consume();
      return -unary();
    }

    return factorialPostfix();
  }

  function multiplyDivide() {

    let value = unary();

    while (["*", "/", "%"].includes(peek())) {

      const operator = consume();
      const next = unary();

      if (operator === "*") value *= next;

      if (operator === "/") value /= next;

      if (operator === "%") value %= next;
    }

    return value;
  }

  function addSub() {

    let value = multiplyDivide();

    while (peek() === "+" || peek() === "-") {

      const operator = consume();
      const next = multiplyDivide();

      value = operator === "+"
        ? value + next
        : value - next;
    }

    return value;
  }

  const answer = addSub();

  if (position !== parts.length || !Number.isFinite(answer)) {
    throw new Error("Math error");
  }

  return answer;
}

// =====================================
// BUTTON INPUT
// =====================================

function addValue(value) {

  if (value === "±") {

    if (!expression) {
      expression = "-";
    } else {
      expression = "-(" + expression + ")";
    }

  } else {

    if (expression === "Error") expression = "";

    expression += value;
  }

  updateDisplay();
}

document.querySelectorAll("[data-value]").forEach(button => {

  button.addEventListener("click", () => {

    addValue(button.dataset.value);

  });

});


/* =====================================
   CLEAR ALL + DELETE
===================================== */

// AC - Clear everything
$("clearBtn").addEventListener("click", () => {

  expression = "";
  updateDisplay();

});

// DEL - Delete last character
$("deleteBtn").addEventListener("click", () => {

  expression = expression.slice(0, -1);

  updateDisplay();

});


// =====================================
// CALCULATE
// =====================================

function calculateResult() {

  if (!expression) return;

  try {

    const answer = calculate(expression);

    const oldExpression = expression;

    lastAnswer = answer;

    history.unshift({
      expression: oldExpression,
      result: formatNumber(answer)
    });

    history = history.slice(0, 100);

    localStorage.setItem(
      "novaHistory",
      JSON.stringify(history)
    );

    expression = formatNumber(answer);

    updateDisplay();
    renderHistory();

  } catch {

    resultDisplay.textContent = "Error";

  }

}

$("equalBtn").addEventListener("click", calculateResult);

// =====================================
// SCIENTIFIC MODE
// =====================================

$("scientificBtn").addEventListener("click", () => {

  $("scientificPanel").classList.remove("hidden");

  $("scientificBtn").classList.add("active");
  $("standardBtn").classList.remove("active");

  $("modeLabel").textContent = "SCIENTIFIC MODE";

});

$("standardBtn").addEventListener("click", () => {

  $("scientificPanel").classList.add("hidden");

  $("standardBtn").classList.add("active");
  $("scientificBtn").classList.remove("active");

  $("modeLabel").textContent = "STANDARD MODE";

});

// =====================================
// HISTORY PANEL
// =====================================

function renderHistory() {

  const list = $("historyList");

  list.innerHTML = "";

  if (history.length === 0) {

    list.innerHTML = `
      <p class="empty-history">
        No calculations yet.
      </p>
    `;

    return;
  }

  history.forEach((item, index) => {

    const div = document.createElement("div");

    div.className = "history-item";

    const exp = document.createElement("div");
    exp.className = "history-expression";
    exp.textContent = item.expression;

    const res = document.createElement("div");
    res.className = "history-result";
    res.textContent = "= " + item.result;

    div.append(exp, res);

    div.addEventListener("click", () => {

      expression = item.expression;
      updateDisplay();

      $("historyPanel").classList.add("hidden");

    });

    list.appendChild(div);

  });

}

$("historyBtn").addEventListener("click", () => {

  $("historyPanel").classList.toggle("hidden");

  renderHistory();

});

$("closeHistoryBtn").addEventListener("click", () => {

  $("historyPanel").classList.add("hidden");

});

$("clearHistoryBtn").addEventListener("click", () => {

  history = [];

  localStorage.removeItem("novaHistory");

  renderHistory();

});

// =====================================
// LIGHT / DARK THEME
// =====================================

const savedTheme = localStorage.getItem("novaTheme");

if (savedTheme === "light") {
  document.body.classList.add("light");
}

function updateThemeIcon() {

  $("themeBtn").textContent =
    document.body.classList.contains("light")
      ? "☾"
      : "☀";

}

updateThemeIcon();

$("themeBtn").addEventListener("click", () => {

  document.body.classList.toggle("light");

  const theme = document.body.classList.contains("light")
    ? "light"
    : "dark";

  localStorage.setItem("novaTheme", theme);

  updateThemeIcon();

});

// =====================================
// KEYBOARD SUPPORT
// =====================================

document.addEventListener("keydown", event => {

  if (event.key >= "0" && event.key <= "9") {
    addValue(event.key);
  }

  else if (["+", "-", "*", "/", ".", "(", ")", "%", "^", "!"].includes(event.key)) {
    addValue(event.key);
  }

  else if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    calculateResult();
  }

  else if (event.key === "Backspace") {
    expression = expression.slice(0, -1);
    updateDisplay();
  }

  else if (event.key === "Escape") {
    expression = "";
    updateDisplay();
  }

});

// =====================================
// INITIALIZE
// =====================================

renderHistory();
updateDisplay();

console.log("NovaCalc Premium Calculator Loaded!");
