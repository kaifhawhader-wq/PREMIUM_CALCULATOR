
const result = document.getElementById("result");
const history = document.getElementById("history");
const buttons = document.querySelectorAll("button");

let expression = "";
let justCalculated = false;

function updateDisplay() {
  result.textContent = expression || "0";
}

function addValue(value) {
  if (justCalculated) {
    if (!["+", "-", "*", "/", "%"].includes(value)) {
      expression = "";
    }
    justCalculated = false;
  }

  if (value === ".") {
    const current = expression.split(/[+\-*/%]/).pop();
    if (current.includes(".")) return;
    if (!current) expression += "0";
  }

  expression += value;
  updateDisplay();
}

function clearAll() {
  expression = "";
  history.textContent = "";
  justCalculated = false;
  updateDisplay();
}

function deleteLast() {
  expression = expression.slice(0, -1);
  updateDisplay();
}

function calculate() {
  if (!expression) return;

  try {
    if (!/^[0-9+\-*/%.() ]+$/.test(expression)) {
      throw new Error("Invalid");
    }

    const safeExpression = expression.replace(
      /(\d+(?:\.\d+)?)%/g,
      "($1/100)"
    );

    const answer = Function(
      '"use strict"; return (' + safeExpression + ')'
    )();

    if (!Number.isFinite(answer)) {
      throw new Error("Invalid");
    }

    history.textContent = expression + " =";

    expression = String(
      Number.parseFloat(answer.toPrecision(12))
    );

    justCalculated = true;
    updateDisplay();

  } catch {
    result.textContent = "Error";
    expression = "";
    justCalculated = false;
  }
}

buttons.forEach(button => {
  button.addEventListener("click", () => {
    const value = button.dataset.value;
    const action = button.dataset.action;

    if (action === "clear") clearAll();
    else if (action === "delete") deleteLast();
    else if (action === "calculate") calculate();
    else if (value) addValue(value);
  });
});

document.addEventListener("keydown", event => {
  if (/^[0-9.+\-*/%]$/.test(event.key)) {
    addValue(event.key);
  }

  if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    calculate();
  }

  if (event.key === "Backspace") deleteLast();
  if (event.key === "Escape") clearAll();
});

updateDisplay();
