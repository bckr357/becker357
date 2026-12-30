window.MTGPowerPointMath = (() => {
  const environment = /^\\begin\{([^{}]+)\}[\s\S]*\\end\{\1\}$/;

  function clean(body) {
    return body
      .trim()
      .replace(/\\(?:class|style)\{[^{}]*\}/g, "")
      .replace(/\\dfrac\b/g, "\\frac")
      .replace(/^(?:\\q?quad\b\s*)+/, "")
      .replace(/^[ \t]+|[ \t]+$/gm, "")
      .replace(/&&\s*\|\s*\\,\s*/g, "&\\quad | ")
      .replace(
        /\\underline\{\\hspace\{(1\.5|2)cm\}\}/g,
        (_, width) =>
          "\\underline{\\phantom{" + (width === "2" ? "0000" : "000") + "}}",
      );
  }
  function delimit(tex, preview = false) {
    if (environment.test(tex)) return preview ? "\\[" + tex + "\\]" : tex;
    return "\\(" + tex + "\\)";
  }
  return { clean, delimit, environment };
})();
