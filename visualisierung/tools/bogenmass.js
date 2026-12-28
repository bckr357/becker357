(() => {
  const canvas = document.querySelector("#circle");
  const ink = canvas.getContext("2d");
  const canvasFont = getComputedStyle(canvas).fontFamily;
  const slider = document.querySelector("#angle");
  const arcSlider = document.querySelector("#arc-slider");
  const degrees = document.querySelector("#degrees");
  const radians = document.querySelector("#radians");
  const toRadians = document.querySelector("#to-radians");
  const toDegrees = document.querySelector("#to-degrees");
  function toRadianFormula(value) {
    return "\\dfrac{" + value + "}{180^\\circ}\\cdot\\pi";
  }

  function toDegreeFormula(value) {
    return "\\dfrac{" + value + "}{\\pi}\\cdot180^\\circ";
  }

  let formulaFrame;
  let mathReady = false;
  const arcLength = document.querySelector("#arc-length");
  const presets = document.querySelectorAll("[data-angle]");
  const valueFormat = new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: 2,
  });
  const fullTurn = 2 * Math.PI;
  const degreesPerRadian = 180 / Math.PI;
  const width = 360;
  const height = 320;
  const center = { x: 180, y: 160 };
  const radius = 130;
  let angle = Number(slider.value);
  let dragPointer = null;

  function pointOnCircle(radianAngle, distance = radius) {
    return {
      x: center.x + distance * Math.cos(radianAngle),
      y: center.y - distance * Math.sin(radianAngle),
    };
  }

  function line(from, to) {
    ink.beginPath();
    ink.moveTo(from.x, from.y);
    ink.lineTo(to.x, to.y);
    ink.stroke();
  }

  function drawCircle() {
    const bounds = canvas.getBoundingClientRect();
    const pixelWidth = Math.round(bounds.width * window.devicePixelRatio);
    const pixelHeight = Math.round(bounds.height * window.devicePixelRatio);
    if (!pixelWidth || !pixelHeight) return;
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ink.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    ink.clearRect(0, 0, width, height);

    const radianAngle = angle / degreesPerRadian;
    const end = pointOnCircle(radianAngle);
    const dark = window.MTGSiteTheme.isDark();
    const blue = dark ? "#93c5fd" : "#145ab0";
    const radiusColor = dark ? "#cbd5e1" : "#263950";

    ink.strokeStyle = dark ? "#475569" : "#dce4ec";
    ink.lineWidth = 1;
    line({ x: 28, y: center.y }, { x: 332, y: center.y });
    line({ x: center.x, y: 10 }, { x: center.x, y: 310 });

    if (angle > 0) {
      ink.beginPath();
      ink.moveTo(center.x, center.y);
      ink.arc(center.x, center.y, radius, 0, -radianAngle, true);
      ink.closePath();
      ink.fillStyle = dark ? "#253f5a" : "#e3effe";
      ink.fill();
    }

    ink.beginPath();
    ink.arc(center.x, center.y, radius, 0, fullTurn);
    ink.lineWidth = 2;
    ink.strokeStyle = "#9bacc0";
    ink.stroke();

    ink.strokeStyle = radiusColor;
    line(center, pointOnCircle(0));

    if (angle > 0) {
      ink.strokeStyle = blue;
      line(center, end);
      ink.beginPath();
      ink.arc(center.x, center.y, radius, 0, -radianAngle, true);
      ink.lineWidth = 5;
      ink.stroke();

      if (angle >= 20 && angle <= 340) {
        const label = pointOnCircle(radianAngle / 2, 60);
        ink.fillStyle = blue;
        ink.font = "700 22px " + canvasFont;
        ink.textAlign = "center";
        ink.textBaseline = "middle";
        ink.fillText("α", label.x, label.y);
      }
    }

    ink.fillStyle = radiusColor;
    ink.font = "700 15px " + canvasFont;
    ink.textAlign = "left";
    ink.textBaseline = "middle";
    ink.fillText("r = 1", center.x + 37, center.y + 16);
    ink.beginPath();
    ink.arc(center.x, center.y, 3, 0, fullTurn);
    ink.fill();

    ink.beginPath();
    ink.arc(end.x, end.y, 8, 0, fullTurn);
    ink.fillStyle = blue;
    ink.fill();
    ink.lineWidth = 2;
    ink.strokeStyle = "#fff";
    ink.stroke();
  }

  function exactRadians() {
    if (angle === 0) return valueFormat.format(0);
    if (angle === degreesPerRadian) return valueFormat.format(1);

    for (let denominator = 1; denominator <= 24; denominator++) {
      const numerator = Math.round((angle * denominator) / 180);
      if (
        numerator === 0 ||
        Math.abs(angle - (180 * numerator) / denominator) > 1e-8
      )
        continue;
      const multiple = numerator === 1 ? "π" : numerator + "π";
      return denominator === 1 ? multiple : multiple + "/" + denominator;
    }
    return null;
  }

  function typeset(element, tex) {
    element.replaceChildren(MathJax.tex2svg(tex, { display: true }));
  }

  function renderConversions() {
    const exact = exactRadians();
    const decimal = angle / degreesPerRadian;
    const oneRadian = angle === degreesPerRadian;
    const degreeText =
      valueFormat.format(angle).replace(",", "{,}") + "^\\circ";
    const degreeInput = oneRadian ? "\\frac{180^\\circ}{\\pi}" : degreeText;
    const radianText = valueFormat.format(decimal).replace(",", "{,}");
    let radianInput = radianText;
    let radianResult = "\\approx " + radianText;
    let degreeResult = "\\approx " + degreeText;
    if (exact !== null) {
      const [multiple, denominator] = exact
        .replace(",", "{,}")
        .replace("π", "\\pi")
        .split("/");
      radianInput = denominator
        ? "\\frac{" + multiple + "}{" + denominator + "}"
        : multiple;
      radianResult = "= " + radianInput;
      if (exact.includes("π")) radianResult += "\\approx " + radianText;
      degreeResult = "= " + degreeInput;
      if (oneRadian) degreeResult += "\\approx " + degreeText;
    }
    typeset(toRadians, toRadianFormula(degreeInput) + radianResult);
    typeset(toDegrees, toDegreeFormula(radianInput) + degreeResult);
  }

  MathJax.startup.promise.then(() => {
    document.head.append(MathJax.svgStylesheet());
    typeset(document.querySelector("#half-pi"), "\\frac{1}{2}\\,\\pi");
    typeset(document.querySelector("#three-halves-pi"), "\\frac{3}{2}\\,\\pi");
    typeset(document.querySelector("#ratio"), "\\frac{b}{r}");
    typeset(
      document.querySelector("#general-radians"),
      "b = " + toRadianFormula("\\alpha"),
    );
    typeset(
      document.querySelector("#general-degrees"),
      "\\alpha = " + toDegreeFormula("b"),
    );
    mathReady = true;
    renderConversions();
  });

  function render() {
    const degreeValue = valueFormat.format(angle) + "°";
    const radianValue = angle / degreesPerRadian;
    const exactRadianValue = exactRadians();
    const approximateDegrees = angle === degreesPerRadian ? "≈ " : "";
    const approximateRadians = "≈ " + valueFormat.format(radianValue) + " rad";
    degrees.value = approximateDegrees + degreeValue;
    radians.value =
      exactRadianValue === null
        ? approximateRadians
        : exactRadianValue + " rad";
    if (exactRadianValue?.includes("π")) {
      radians.value += " " + approximateRadians;
    }
    if (mathReady) {
      cancelAnimationFrame(formulaFrame);
      formulaFrame = requestAnimationFrame(renderConversions);
    }
    slider.value = angle;
    arcSlider.value = angle;
    arcSlider.setAttribute("aria-valuetext", radians.value);
    slider.setAttribute("aria-valuetext", degrees.value + ", " + radians.value);
    arcLength.style.width = (angle / 360) * 100 + "%";
    for (const button of presets) {
      button.setAttribute(
        "aria-pressed",
        Number(button.dataset.angle) === angle ||
          (button.dataset.angle === "rad" && angle === degreesPerRadian),
      );
    }
    drawCircle();
  }

  function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) * width) / bounds.width,
      y: ((event.clientY - bounds.top) * height) / bounds.height,
    };
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || dragPointer !== null) return;
    const point = canvasPoint(event);
    const end = pointOnCircle(angle / degreesPerRadian);
    if (Math.hypot(point.x - end.x, point.y - end.y) > 24) return;
    dragPointer = event.pointerId;
    canvas.setPointerCapture(dragPointer);
  });

  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== dragPointer) return;
    const point = canvasPoint(event);
    const dx = point.x - center.x;
    const dy = center.y - point.y;
    if (Math.hypot(dx, dy) < 20) return;
    const bearing = Math.atan2(dy, dx) * degreesPerRadian;
    // Keep 0° and 360° distinct when dragging across the start ray.
    const nearestAngle = bearing + 360 * Math.round((angle - bearing) / 360);
    angle = Math.min(360, Math.max(0, Math.round(nearestAngle * 10) / 10));
    render();
  });

  canvas.addEventListener("lostpointercapture", (event) => {
    if (event.pointerId === dragPointer) dragPointer = null;
  });

  for (const control of [slider, arcSlider]) {
    control.addEventListener("input", () => {
      angle = control.valueAsNumber;
      render();
    });
  }

  for (const button of presets) {
    button.addEventListener("click", () => {
      angle =
        button.dataset.angle === "rad"
          ? degreesPerRadian
          : Number(button.dataset.angle);
      render();
    });
  }

  new ResizeObserver(drawCircle).observe(canvas);
  window.MTGSiteTheme.onChange(drawCircle);
  document.fonts.load("700 15px " + canvasFont).then(drawCircle, () => {});
  render();
})();
