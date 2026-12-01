#!/usr/bin/env node
// Brightness Contrast: definition ranges/units, and the shader's Display / Linear math.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const register = read("public/modules/brightnessContrast/brightness-contrast-register.js");
const glSrc = read("public/modules/brightnessContrast/brightness-contrast-gl.js");

function paramBlock(key) {
  const re = new RegExp(`\\{[^{}]*key: "${key}"[\\s\\S]*?\\}`, "m");
  const m = register.match(re);
  assert.ok(m, `parameter ${key} missing`);
  return m[0];
}

const exposure = paramBlock("exposure");
assert.match(exposure, /unit: "st"/);
assert.match(exposure, /min: "-4"/);
assert.match(exposure, /max: "4"/);
assert.match(exposure, /defaultValue: "0"/);
assert.match(exposure, /tooltip: "/);
const contrast = paramBlock("contrast");
assert.match(contrast, /min: "-1"/);
assert.match(contrast, /max: "1"/);
assert.match(contrast, /defaultValue: "0"/);
assert.match(contrast, /tooltip: "/);
const pivot = paramBlock("pivot");
assert.match(pivot, /defaultValue: "0.5"/);
assert.match(pivot, /min: "0"/);
assert.match(pivot, /max: "1"/);
assert.match(pivot, /tooltip: "/);
const space = paramBlock("space");
assert.match(space, /choices: \["Display", "Linear"\]/);
assert.match(space, /defaultValue: "0"/);
assert.match(space, /step: "1"/);
assert.match(space, /tooltip: "/);

assert.doesNotMatch(register, /hover|title:/);
assert.match(read("public/modules/brightnessContrast/brightness-contrast-display.js"), /nodeGraphPictureParam/);
assert.doesNotMatch(glSrc, /clamp\s*\(\s*col/);

const grab = (name) => {
  const m = glSrc.match(new RegExp("const " + name + " = `([\\s\\S]*?)`;"));
  assert.ok(m, name + " not found");
  return m[1];
};
const VERT = grab("VERT");
const FRAG = grab("FRAG");

for (const page of ["public/index.html", "public/perform.html"]) {
  const html = read(page);
  for (const file of [
    "brightness-contrast-register.js",
    "brightness-contrast-ui.js",
    "brightness-contrast-gl.js",
    "brightness-contrast-display.js",
  ]) {
    assert.match(html, new RegExp(file.replace(".", "\\.")), `${page} missing ${file}`);
  }
}
assert.match(read("public/node-graph-video-graph.js"), /"brightnessContrast"/);

function srgbToLin(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function linToSrgb(c) {
  c = Math.max(c, 0);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * (c ** (1 / 2.4)) - 0.055;
}

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  const result = await page.evaluate(({ VERT, FRAG }) => {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    const gl = c.getContext("webgl", { preserveDrawingBuffer: true });
    if (!gl) return { error: "no webgl" };
    const mk = (type, s) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, s);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const uPic = gl.getUniformLocation(prog, "uPic");
    const uHasPic = gl.getUniformLocation(prog, "uHasPic");
    const uSpace = gl.getUniformLocation(prog, "uSpace");
    const uExposure = gl.getUniformLocation(prog, "uExposure");
    const uContrast = gl.getUniformLocation(prog, "uContrast");
    const uPivot = gl.getUniformLocation(prog, "uPivot");
    function run(rgb, space, exposure, contrast, pivot, hasPic = 1) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([rgb, rgb, rgb, 255]));
      gl.uniform1i(uPic, 0);
      gl.uniform1f(uHasPic, hasPic);
      gl.uniform1f(uSpace, space);
      gl.uniform1f(uExposure, exposure);
      gl.uniform1f(uContrast, contrast);
      gl.uniform1f(uPivot, pivot);
      gl.viewport(0, 0, 1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px[0];
    }
    return {
      identity80: run(80, 0, 0, 0, 0.5),
      identity200: run(200, 0, 0, 0, 0.5),
      expUp: run(80, 0, 1, 0, 0.5),
      expDown: run(80, 0, -1, 0, 0.5),
      flat: run(200, 0, 0, -1, 64 / 255),
      contrastUp: run(144, 0, 0, 1, 128 / 255),
      linearExp: run(128, 1, 1, 0, 0.5),
      displayExpMid: run(128, 0, 1, 0, 0.5),
      noPic: run(200, 0, 1, 0, 0.5, 0),
    };
  }, { VERT, FRAG });
  assert.ok(!result.error, result.error);
  assert.equal(result.identity80, 80, `defaults should leave 80: ${JSON.stringify(result)}`);
  assert.equal(result.identity200, 200, `defaults should leave 200: ${JSON.stringify(result)}`);
  assert.equal(result.expUp, 160, `Display +1 st on 80 should be 160: ${JSON.stringify(result)}`);
  assert.equal(result.expDown, 40, `Display -1 st on 80 should be 40: ${JSON.stringify(result)}`);
  assert.equal(result.flat, 64, `Contrast -1 should flatten to pivot 64: ${JSON.stringify(result)}`);
  assert.equal(result.contrastUp, 192, `Contrast +1 around 128 on 144 should be 192: ${JSON.stringify(result)}`);
  const lin = srgbToLin(128 / 255) * 2;
  const expectedLinear = Math.round(linToSrgb(lin) * 255);
  assert.ok(Math.abs(result.linearExp - expectedLinear) <= 1, `Linear +1 st on 128: got ${result.linearExp}, expected ~${expectedLinear}`);
  assert.notEqual(result.linearExp, result.displayExpMid, "Linear and Display +1 st on mid grey must differ");
  assert.equal(result.noPic, 0, `no picture should be black: ${JSON.stringify(result)}`);
  console.log(`test_brightness_contrast: ok ${JSON.stringify(result)} (linear expected ~${expectedLinear})`);
} finally {
  await browser.close();
}
