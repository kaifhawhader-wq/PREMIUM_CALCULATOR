
/* =========================================
   KAI CALCULATOR
   PREMIUM SCIENTIFIC CALCULATOR ENGINE
   Version: 2.0
========================================= */

"use strict";

// =========================================
// ELEMENT SELECTOR
// =========================================

const $ = id => document.getElementById(id);

const expressionDisplay = $("expression");
const resultDisplay = $("result");

if (!expressionDisplay || !resultDisplay) {
  throw new Error("KAI Calculator HTML elements not found.");
}

// =========================================
// SAFE STORAGE
// =========================================

function storageGet(key, fallback = null) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn("Storage unavailable:", error);
  }
}

function storageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function loadHistory() {
  try {
    const data = JSON.parse(
      storageGet("kaiHistory", "[]")
    );

    return Array.isArray(data)
      ? data.filter(item =>
          item &&
          typeof item.expression === "string" &&
          typeof item.result === "string"
        ).slice(0, 100)
      : [];
  } catch {
    return [];
  }
}

// =========================================
// CALCULATOR STATE
// =========================================

let expression = "";
let lastAnswer = Number(storageGet("kaiAnswer", "0")) || 0;
let history = loadHistory();

let angleMode = storageGet("kaiAngleMode", "DEG");

if (!["DEG", "RAD"].includes(angleMode)) {
  angleMode = "DEG";
}

let justCalculated = false;

// =========================================
// NUMBER FORMAT
// =========================================

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    throw new Error("Math Error");
  }

  if (Object.is(value, -0)) {
    value = 0;
  }

  if (Math.abs(value) < 1e-12 && value !== 0) {
    return "0";
  }

  return Number(value.toPrecision(12)).toString();
}

// =========================================
// ANGLE CONVERSION
// =========================================

function toRadians(value) {
  return angleMode === "DEG"
    ? value * Math.PI / 180
    : value;
}

// =========================================
// TOKENIZER
// =========================================

function tokenize(input) {

  const source = input
    .replace(/π/g, "pi")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/,/g, ".");

  const pattern =
    /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z]+|[()+\-*/%^!]/g;

  const tokens = source.match(pattern) || [];

  const cleaned = source.replace(/\s/g, "");

  if (tokens.join("").toLowerCase() !== cleaned.toLowerCase()) {
    throw new Error("Invalid Input");
  }

  const functions = [
    "sin", "cos", "tan",
    "log", "ln", "sqrt"
  ];

  const constants = ["pi", "ans"];

  const validWords = [...functions, ...constants];

  for (const token of tokens) {

    if (/^[a-zA-Z]+$/.test(token)) {

      if (!validWords.includes(token.toLowerCase())) {
        throw new Error("Unknown Function");
      }

    }

  }

  // Implicit multiplication
  const result = [];

  function canEnd(token) {
    return (
      /^(\d|\.)/.test(token) ||
      constants.includes(token.toLowerCase()) ||
      token === ")" ||
      token === "!"
    );
  }

  function canStart(token) {
    return (
      /^(\d|\.)/.test(token) ||
      constants.includes(token.toLowerCase()) ||
      functions.includes(token.toLowerCase()) ||
      token === "("
    );
  }

  for (let i = 0; i < tokens.length; i++) {

    const current = tokens[i];
    const previous = result[result.length - 1];

    if (
      previous &&
      canEnd(previous) &&
      canStart(current)
    ) {
      result.push("*");
    }

    result.push(current);
  }

  return result;
}

// =========================================
// MATHEMATICAL PARSER
// =========================================

function calculate(input) {

  if (!input.trim()) {
    throw new Error("Empty Expression");
  }

  const tokens = tokenize(input);

  let position = 0;

  const peek = () => tokens[position];

  const consume = () => tokens[position++];

  const factorial = number => {

    if (
      !Number.isInteger(number) ||
      number < 0 ||
      number > 170
    ) {
      throw new Error("Invalid Factorial");
    }

    let result = 1;

    for (let i = 2; i <= number; i++) {
      result *= i;
    }

    return result;
  };

  const functions = {

    sin: value =>
      Math.sin(toRadians(value)),

    cos: value =>
      Math.cos(toRadians(value)),

    tan: value => {
      const radians = toRadians(value);

      if (Math.abs(Math.cos(radians)) < 1e-12) {
        throw new Error("Undefined Tangent");
      }

      return Math.tan(radians);
    },

    log: value => {
      if (value <= 0) {
        throw new Error("Invalid Logarithm");
      }

      return Math.log10(value);
    },

    ln: value => {
      if (value <= 0) {
        throw new Error("Invalid Logarithm");
      }

      return Math.log(value);
    },

    sqrt: value => {
      if (value < 0) {
        throw new Error("Invalid Square Root");
      }

      return Math.sqrt(value);
    }

  };

  function primary() {

    const token = consume();

    if (token === undefined) {
      throw new Error("Unexpected End");
    }

    if (token === "(") {

      const result = addSub();

      if (consume() !== ")") {
        throw new Error("Missing Bracket");
      }

      return result;

    }

    const lower = token.toLowerCase();

    if (lower === "pi") {
      return { value: Math.PI, percent: false };
    }

    if (lower === "ans") {
      return { value: lastAnswer, percent: false };
    }

    if (functions[lower]) {

      if (consume() !== "(") {
        throw new Error("Function Requires Brackets");
      }

      const argument = addSub();

      if (consume() !== ")") {
        throw new Error("Missing Bracket");
      }

      return {
        value: functions[lower](argument.value),
        percent: false
      };

    }

    if (/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(token)) {

      return {
        value: Number(token),
        percent: false
      };

    }

    throw new Error("Invalid Value");
  }

  function postfix() {

    let result = primary();

    while (peek() === "!" || peek() === "%") {

      const operator = consume();

      if (operator === "!") {

        if (result.percent) {
          throw new Error("Invalid Factorial");
        }

        result.value = factorial(result.value);

      }

      if (operator === "%") {

        if (result.percent) {
          throw new Error("Repeated Percentage");
        }

        result.value /= 100;
        result.percent = true;

      }

    }

    return result;
  }

  function power() {

    const left = postfix();

    if (peek() === "^") {

      consume();

      const right = unary();

      return {
        value: Math.pow(left.value, right.value),
        percent: false
      };

    }

    return left;
  }

  function unary() {

    if (peek() === "+") {
      consume();
      return unary();
    }

    if (peek() === "-") {
      consume();

      const result = unary();

      return {
        value: -result.value,
        percent: false
      };
    }

    return power();
  }

  function multiplyDivide() {

    let result = unary();

    while (["*", "/", "%"].includes(peek())) {

      const operator = consume();
      const right = unary();

      if (operator === "*") {
        result = {
          value: result.value * right.value,
          percent: false
        };
      }

      else if (operator === "/") {

        if (right.value === 0) {
          throw new Error("Cannot Divide By Zero");
        }

        result = {
          value: result.value / right.value,
          percent: false
        };

      }

      else if (operator === "%") {

        if (right.value === 0) {
          throw new Error("Invalid Modulo");
        }

        result = {
          value: result.value % right.value,
          percent: false
        };

      }

    }

    return result;
  }

  function addSub() {

    let result = multiplyDivide();

    while (peek() === "+" || peek() === "-") {

      const operator = consume();

      const right = multiplyDivide();

      let rightValue = right.value;

      // Standard calculator percentage
      if (right.percent) {
        rightValue *= result.value;
      }

      result = {
        value: operator === "+"
          ? result.value + rightValue
          : result.value - rightValue,

        percent: false
      };

    }

    return result;
  }

  const answer = addSub();

  if (position !== tokens.length) {
    throw new Error("Invalid Expression");
  }

  if (!Number.isFinite(answer.value)) {
    throw new Error("Math Error");
  }

  return answer.value;
}

// =========================================
// DISPLAY
// =========================================

function updateDisplay() {

  expressionDisplay.textContent = expression;

  if (!expression) {

    resultDisplay.textContent = "0";
    return;

  }

  try {

    const answer = calculate(expression);

    resultDisplay.textContent = formatNumber(answer);

  } catch {

    resultDisplay.textContent = "0";

  }

}

// =========================================
// INPUT HANDLER
// =========================================

function addValue(value) {

  if (justCalculated) {

    if (
      /^[0-9.]$/.test(value) ||
      value === "pi" ||
      value === "sqrt("
    ) {
      expression = "";
    }

    justCalculated = false;

  }

  if (value === "±") {

    if (!expression) {
      expression = "-";
    } else {
      expression = "-(" + expression + ")";
    }

  }

  else {

    if (expression === "Error") {
      expression = "";
    }

    expression += value;

  }

  updateDisplay();

}

// =========================================
// BUTTON EVENTS
// =========================================

document.querySelectorAll("[data-value]").forEach(button => {

  button.addEventListener("click", () => {

    addValue(button.dataset.value);

  });

});

// =========================================
// CLEAR ALL
// =========================================

$("clearBtn").addEventListener("click", () => {

  expression = "";
  justCalculated = false;

  updateDisplay();

});

// =========================================
// DELETE
// =========================================

$("deleteBtn").addEventListener("click", () => {

  if (justCalculated) {
    expression = "";
    justCalculated = false;
  } else {
    expression = expression.slice(0, -1);
  }

  updateDisplay();

});

// =========================================
// CALCULATE RESULT
// =========================================

function calculateResult() {

  if (!expression) return;

  try {

    const answer = calculate(expression);

    const oldExpression = expression;

    const formatted = formatNumber(answer);

    lastAnswer = answer;

    storageSet("kaiAnswer", String(answer));

    history.unshift({
      expression: oldExpression,
      result: formatted
    });

    history = history.slice(0, 100);

    storageSet(
      "kaiHistory",
      JSON.stringify(history)
    );

    expression = formatted;

    justCalculated = true;

    updateDisplay();
    renderHistory();

  } catch (error) {

    resultDisplay.textContent = "Error";

    console.warn("Calculation Error:", error.message);

  }

}

$("equalBtn").addEventListener("click", calculateResult);

// =========================================
// SCIENTIFIC MODE
// =========================================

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

// =========================================
// DEG / RAD CONTROL
// =========================================

const angleButton = document.createElement("button");

angleButton.type = "button";
angleButton.id = "angleBtn";
angleButton.textContent = angleMode;

angleButton.style.cssText = `
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--accent-2);
  border-radius: 8px;
  padding: 5px 9px;
  font-size: 11px;
  font-weight: bold;
  cursor: pointer;
  margin-left: 8px;
`;

$("modeLabel").insertAdjacentElement(
  "afterend",
  angleButton
);

angleButton.addEventListener("click", () => {

  angleMode = angleMode === "DEG" ? "RAD" : "DEG";

  angleButton.textContent = angleMode;

  storageSet("kaiAngleMode", angleMode);

  updateDisplay();

});

// =========================================
// HISTORY
// =========================================

function renderHistory() {

  const list = $("historyList");

  list.replaceChildren();

  if (!history.length) {

    const empty = document.createElement("p");

    empty.className = "empty-history";
    empty.textContent = "No calculations yet.";

    list.appendChild(empty);

    return;

  }

  history.forEach(item => {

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

      justCalculated = false;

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

  storageRemove("kaiHistory");

  renderHistory();

});

// =========================================
// LIGHT / DARK THEME
// =========================================

const savedTheme = storageGet("kaiTheme", "dark");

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

  storageSet("kaiTheme", theme);

  updateThemeIcon();

});

// =========================================
// KEYBOARD SUPPORT
// =========================================

document.addEventListener("keydown", event => {

  if (
    event.target.tagName === "INPUT" ||
    event.target.tagName === "TEXTAREA"
  ) {
    return;
  }

  if (/^[0-9]$/.test(event.key)) {

    addValue(event.key);

  }

  else if (
    ["+", "-", "*", "/", ".", "(", ")", "%", "^", "!"].includes(event.key)
  ) {

    addValue(event.key);

  }

  else if (
    event.key === "Enter" ||
    event.key === "="
  ) {

    event.preventDefault();

    calculateResult();

  }

  else if (event.key === "Backspace") {

    expression = expression.slice(0, -1);

    justCalculated = false;

    updateDisplay();

  }

  else if (event.key === "Escape") {

    expression = "";

    justCalculated = false;

    updateDisplay();

  }

});

// =========================================
// INITIALIZE
// =========================================

renderHistory();

updateDisplay();

console.log("KAI CALCULATOR v2.0 LOADED SUCCESSFULLY");
