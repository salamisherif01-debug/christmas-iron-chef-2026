/**
 * Christmas Iron Chef 2026: The Apple Edition
 * Self-contained Three.js 3D Golden Championship Trophy Stage Module
 *
 * Requires classic global `THREE` UMD build (e.g. three@0.149.0)
 * so the page runs seamlessly both online and via local `file://` openings.
 */
(function (global) {
  'use strict';

  var STAGE_SELECTOR = '#trophy3dStage';
  var READY_CLASS = 'webgl-ready';
  var TAU = Math.PI * 2;

  // ---------------------------------------------------------------------------
  // Math & Procedural Noise Utilities
  // ---------------------------------------------------------------------------

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function fract(x) {
    return x - Math.floor(x);
  }

  function hash3(ix, iy, iz) {
    var n = ix * 127.1 + iy * 311.7 + iz * 74.7;
    return fract(Math.sin(n) * 43758.5453123);
  }

  function valueNoise3D(x, y, z) {
    var ix = Math.floor(x);
    var iy = Math.floor(y);
    var iz = Math.floor(z);

    var fx = x - ix;
    var fy = y - iy;
    var fz = z - iz;

    var ux = fx * fx * (3 - 2 * fx);
    var uy = fy * fy * (3 - 2 * fy);
    var uz = fz * fz * (3 - 2 * fz);

    var n000 = hash3(ix, iy, iz);
    var n100 = hash3(ix + 1, iy, iz);
    var n010 = hash3(ix, iy + 1, iz);
    var n110 = hash3(ix + 1, iy + 1, iz);
    var n001 = hash3(ix, iy, iz + 1);
    var n101 = hash3(ix + 1, iy, iz + 1);
    var n011 = hash3(ix, iy + 1, iz + 1);
    var n111 = hash3(ix + 1, iy + 1, iz + 1);

    var nx00 = n000 + (n100 - n000) * ux;
    var nx10 = n010 + (n110 - n010) * ux;
    var nx01 = n001 + (n101 - n001) * ux;
    var nx11 = n011 + (n111 - n011) * ux;

    var nxy0 = nx00 + (nx10 - nx00) * uy;
    var nxy1 = nx01 + (nx11 - nx01) * uy;

    return nxy0 + (nxy1 - nxy0) * uz;
  }

  function fbm3D(x, y, z, octaves) {
    var sum = 0;
    var amp = 0.5;
    var freq = 1;
    var norm = 0;
    for (var i = 0; i < octaves; i++) {
      sum += amp * valueNoise3D(x * freq, y * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return sum / norm;
  }

  function createSeededRandom(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function setSRGBTexture(tex) {
    if (!tex) return tex;
    if ('colorSpace' in tex && global.THREE && global.THREE.SRGBColorSpace) {
      tex.colorSpace = global.THREE.SRGBColorSpace;
    } else if ('encoding' in tex && global.THREE && global.THREE.sRGBEncoding) {
      tex.encoding = global.THREE.sRGBEncoding;
    }
    return tex;
  }

  function configureRendererColor(renderer) {
    if ('outputColorSpace' in renderer && global.THREE && global.THREE.SRGBColorSpace) {
      renderer.outputColorSpace = global.THREE.SRGBColorSpace;
    } else if ('outputEncoding' in renderer && global.THREE && global.THREE.sRGBEncoding) {
      renderer.outputEncoding = global.THREE.sRGBEncoding;
    }
  }

  // ---------------------------------------------------------------------------
  // Procedural Textures (Nameplate, Walnut, Velvet, Contact Shadow, Star Motes)
  // ---------------------------------------------------------------------------

  function drawSpacedSerifText(ctx, text, centerX, y, tracking) {
    var chars = String(text).split('');
    if (!chars.length) return;

    var widths = [];
    var totalWidth = 0;
    for (var i = 0; i < chars.length; i++) {
      var w = ctx.measureText(chars[i]).width;
      widths.push(w);
      totalWidth += w + (i < chars.length - 1 ? tracking : 0);
    }

    var cursorX = centerX - totalWidth * 0.5;
    var prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (var j = 0; j < chars.length; j++) {
      ctx.fillText(chars[j], cursorX, y);
      cursorX += widths[j] + tracking;
    }
    ctx.textAlign = prevAlign;
  }

  function createNameplateTextures(maxAnisotropy) {
    var width = 1024;
    var height = 320;

    var colorCanvas = document.createElement('canvas');
    colorCanvas.width = width;
    colorCanvas.height = height;
    var cCtx = colorCanvas.getContext('2d');

    var metalCanvas = document.createElement('canvas');
    metalCanvas.width = width;
    metalCanvas.height = height;
    var mCtx = metalCanvas.getContext('2d');

    var roughCanvas = document.createElement('canvas');
    roughCanvas.width = width;
    roughCanvas.height = height;
    var rCtx = roughCanvas.getContext('2d');

    var bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = width;
    bumpCanvas.height = height;
    var bCtx = bumpCanvas.getContext('2d');

    // 1. Base brushed-brass perimeter frame across entire canvas
    var brassGrad = cCtx.createLinearGradient(0, 0, width, height);
    brassGrad.addColorStop(0.0, '#D4A542');
    brassGrad.addColorStop(0.28, '#F4D584');
    brassGrad.addColorStop(0.55, '#C89535');
    brassGrad.addColorStop(0.82, '#EED07C');
    brassGrad.addColorStop(1.0, '#BA862B');
    cCtx.fillStyle = brassGrad;
    cCtx.fillRect(0, 0, width, height);

    // Fine horizontal brushed-brass grain lines
    var rand = createSeededRandom(202604);
    for (var row = 0; row < height; row++) {
      var streak = rand();
      cCtx.fillStyle = streak > 0.5
        ? 'rgba(255, 248, 220, ' + (0.04 + (streak - 0.5) * 0.10).toFixed(3) + ')'
        : 'rgba(65, 42, 10, ' + (0.04 + (0.5 - streak) * 0.10).toFixed(3) + ')';
      cCtx.fillRect(0, row, width, 1);
    }

    // Metalness / Roughness / Bump base for brushed brass border
    mCtx.fillStyle = 'rgb(236, 236, 236)';
    mCtx.fillRect(0, 0, width, height);

    rCtx.fillStyle = 'rgb(64, 64, 64)'; // ~0.25 roughness on brushed brass
    rCtx.fillRect(0, 0, width, height);

    bCtx.fillStyle = 'rgb(168, 168, 168)'; // raised brass rim
    bCtx.fillRect(0, 0, width, height);

    // 2. Deep royal crimson enamel recessed inset
    var padX = 28;
    var padY = 24;
    var insetW = width - padX * 2;
    var insetH = height - padY * 2;

    var crimsonGrad = cCtx.createRadialGradient(
      width * 0.5, height * 0.45, 30,
      width * 0.5, height * 0.5, width * 0.56
    );
    crimsonGrad.addColorStop(0.0, '#96101D');
    crimsonGrad.addColorStop(0.55, '#760914');
    crimsonGrad.addColorStop(1.0, '#4E040B');
    cCtx.fillStyle = crimsonGrad;
    cCtx.fillRect(padX, padY, insetW, insetH);

    // Recessed enamel properties: glossy lacquer (low metalness, low roughness, lowered bump)
    mCtx.fillStyle = 'rgb(24, 24, 24)';
    mCtx.fillRect(padX, padY, insetW, insetH);

    rCtx.fillStyle = 'rgb(52, 52, 52)';
    rCtx.fillRect(padX, padY, insetW, insetH);

    bCtx.fillStyle = 'rgb(96, 96, 96)';
    bCtx.fillRect(padX, padY, insetW, insetH);

    // Subtle dark bevel shadow inside brass frame
    cCtx.strokeStyle = 'rgba(28, 3, 6, 0.75)';
    cCtx.lineWidth = 4;
    cCtx.strokeRect(padX + 2, padY + 2, insetW - 4, insetH - 4);

    // Inner gold hairline pinstripe border
    var innerPadX = padX + 16;
    var innerPadY = padY + 14;
    var innerW = width - innerPadX * 2;
    var innerH = height - innerPadY * 2;

    var lineGold = cCtx.createLinearGradient(innerPadX, 0, innerPadX + innerW, 0);
    lineGold.addColorStop(0.0, '#D4A542');
    lineGold.addColorStop(0.5, '#FFE8A3');
    lineGold.addColorStop(1.0, '#D4A542');

    cCtx.strokeStyle = lineGold;
    cCtx.lineWidth = 3;
    cCtx.strokeRect(innerPadX, innerPadY, innerW, innerH);

    mCtx.strokeStyle = 'rgb(238, 238, 238)';
    mCtx.lineWidth = 3;
    mCtx.strokeRect(innerPadX, innerPadY, innerW, innerH);

    rCtx.strokeStyle = 'rgb(48, 48, 48)';
    rCtx.lineWidth = 3;
    rCtx.strokeRect(innerPadX, innerPadY, innerW, innerH);

    bCtx.strokeStyle = 'rgb(160, 160, 160)';
    bCtx.lineWidth = 3;
    bCtx.strokeRect(innerPadX, innerPadY, innerW, innerH);

    // 3. High-contrast serif gold typography: "IRON CHEF" & "2026"
    var textGold = cCtx.createLinearGradient(0, 62, 0, 260);
    textGold.addColorStop(0.0, '#FFF1BE');
    textGold.addColorStop(0.42, '#ECC467');
    textGold.addColorStop(0.74, '#C9932C');
    textGold.addColorStop(1.0, '#F6DA86');

    cCtx.textBaseline = 'middle';
    mCtx.textBaseline = 'middle';
    rCtx.textBaseline = 'middle';
    bCtx.textBaseline = 'middle';

    // Decorative gold divider rule & flanking diamonds between lines
    var ruleY = 176;
    var ruleGrad = cCtx.createLinearGradient(width * 0.22, ruleY, width * 0.78, ruleY);
    ruleGrad.addColorStop(0.0, 'rgba(230, 189, 99, 0.0)');
    ruleGrad.addColorStop(0.22, '#E6BD63');
    ruleGrad.addColorStop(0.5, '#FFF0BA');
    ruleGrad.addColorStop(0.78, '#E6BD63');
    ruleGrad.addColorStop(1.0, 'rgba(230, 189, 99, 0.0)');

    cCtx.fillStyle = ruleGrad;
    cCtx.fillRect(width * 0.22, ruleY - 1.5, width * 0.56, 3);
    mCtx.fillStyle = 'rgb(232, 232, 232)';
    mCtx.fillRect(width * 0.28, ruleY - 1.5, width * 0.44, 3);
    bCtx.fillStyle = 'rgb(154, 154, 154)';
    bCtx.fillRect(width * 0.28, ruleY - 1.5, width * 0.44, 3);

    // Top title: "IRON CHEF"
    var titleFont = '700 84px Georgia, "Times New Roman", Times, serif';
    cCtx.font = titleFont;
    mCtx.font = titleFont;
    rCtx.font = titleFont;
    bCtx.font = titleFont;

    // Crisp dark crimson drop shadow behind gold letters for razor-sharp contrast
    cCtx.fillStyle = 'rgba(26, 2, 5, 0.90)';
    drawSpacedSerifText(cCtx, 'IRON CHEF', width * 0.5 + 2, 114 + 3, 10);

    cCtx.fillStyle = textGold;
    drawSpacedSerifText(cCtx, 'IRON CHEF', width * 0.5, 114, 10);

    mCtx.fillStyle = 'rgb(245, 245, 245)';
    drawSpacedSerifText(mCtx, 'IRON CHEF', width * 0.5, 114, 10);

    rCtx.fillStyle = 'rgb(42, 42, 42)';
    drawSpacedSerifText(rCtx, 'IRON CHEF', width * 0.5, 114, 10);

    bCtx.fillStyle = 'rgb(190, 190, 190)';
    drawSpacedSerifText(bCtx, 'IRON CHEF', width * 0.5, 114, 10);

    // Bottom year: "2026"
    var yearFont = '700 66px Georgia, "Times New Roman", Times, serif';
    cCtx.font = yearFont;
    mCtx.font = yearFont;
    rCtx.font = yearFont;
    bCtx.font = yearFont;

    cCtx.fillStyle = 'rgba(26, 2, 5, 0.90)';
    drawSpacedSerifText(cCtx, '2026', width * 0.5 + 2, 224 + 3, 16);

    cCtx.fillStyle = textGold;
    drawSpacedSerifText(cCtx, '2026', width * 0.5, 224, 16);

    mCtx.fillStyle = 'rgb(245, 245, 245)';
    drawSpacedSerifText(mCtx, '2026', width * 0.5, 224, 16);

    rCtx.fillStyle = 'rgb(42, 42, 42)';
    drawSpacedSerifText(rCtx, '2026', width * 0.5, 224, 16);

    bCtx.fillStyle = 'rgb(190, 190, 190)';
    drawSpacedSerifText(bCtx, '2026', width * 0.5, 224, 16);

    // Small flanking diamond ornaments beside 2026
    function drawDiamond(ctx, cx, cy, rad) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - rad);
      ctx.lineTo(cx + rad * 1.25, cy);
      ctx.lineTo(cx, cy + rad);
      ctx.lineTo(cx - rad * 1.25, cy);
      ctx.closePath();
      ctx.fill();
    }
    var diamondOffsets = [width * 0.5 - 166, width * 0.5 + 166];
    for (var di = 0; di < diamondOffsets.length; di++) {
      cCtx.fillStyle = 'rgba(26, 2, 5, 0.85)';
      drawDiamond(cCtx, diamondOffsets[di] + 1.5, 224 + 2, 7.5);
      cCtx.fillStyle = '#F7DC88';
      drawDiamond(cCtx, diamondOffsets[di], 224, 7.5);
      mCtx.fillStyle = 'rgb(242, 242, 242)';
      drawDiamond(mCtx, diamondOffsets[di], 224, 7.5);
      bCtx.fillStyle = 'rgb(180, 180, 180)';
      drawDiamond(bCtx, diamondOffsets[di], 224, 7.5);
    }

    var map = setSRGBTexture(new THREE.CanvasTexture(colorCanvas));
    map.anisotropy = maxAnisotropy;
    map.needsUpdate = true;

    var metalnessMap = new THREE.CanvasTexture(metalCanvas);
    metalnessMap.anisotropy = maxAnisotropy;
    metalnessMap.needsUpdate = true;

    var roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.anisotropy = maxAnisotropy;
    roughnessMap.needsUpdate = true;

    var bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.anisotropy = maxAnisotropy;
    bumpMap.needsUpdate = true;

    return {
      map: map,
      metalnessMap: metalnessMap,
      roughnessMap: roughnessMap,
      bumpMap: bumpMap
    };
  }

  function createWalnutTextures(maxAnisotropy) {
    var width = 512;
    var height = 256;

    var colorCanvas = document.createElement('canvas');
    colorCanvas.width = width;
    colorCanvas.height = height;
    var cCtx = colorCanvas.getContext('2d');
    var cImg = cCtx.createImageData(width, height);
    var cData = cImg.data;

    var roughCanvas = document.createElement('canvas');
    roughCanvas.width = width;
    roughCanvas.height = height;
    var rCtx = roughCanvas.getContext('2d');
    var rImg = rCtx.createImageData(width, height);
    var rData = rImg.data;

    // Seamless cylindrical dark espresso walnut grain (#261915 base with subtle warm grain)
    for (var py = 0; py < height; py++) {
      var v = py / (height - 1);
      for (var px = 0; px < width; px++) {
        var u = px / width;
        var phi = u * TAU;
        var cx = Math.cos(phi);
        var sy = Math.sin(phi);

        var broad = fbm3D(cx * 2.2 + 1.5, sy * 2.2 - 3.1, v * 5.2, 3);
        var ringWave = Math.sin((v * 24.0 + broad * 4.5 + valueNoise3D(cx * 4, sy * 4, v * 8) * 1.4));
        var pore = valueNoise3D(cx * 36.0 + 7.2, sy * 36.0 + 2.4, v * 12.0);
        var grain = clamp(0.5 + 0.34 * ringWave + (pore - 0.5) * 0.25, 0, 1);

        // Multiplicative grain around neutral-warm white so material color 0x261915 remains exact
        var lum = lerp(192, 255, grain);
        var idx = (py * width + px) * 4;
        cData[idx] = Math.round(lum);
        cData[idx + 1] = Math.round(lum * 0.94);
        cData[idx + 2] = Math.round(lum * 0.89);
        cData[idx + 3] = 255;

        // Roughness variation around 0.35 (encoded 0..1 via material roughness: 0.35 * roughMap)
        var rVal = Math.round(lerp(215, 255, 1 - grain * 0.7));
        rData[idx] = rVal;
        rData[idx + 1] = rVal;
        rData[idx + 2] = rVal;
        rData[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    var map = setSRGBTexture(new THREE.CanvasTexture(colorCanvas));
    map.wrapS = THREE.RepeatWrapping;
    map.anisotropy = maxAnisotropy;
    map.needsUpdate = true;

    var roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.anisotropy = maxAnisotropy;
    roughnessMap.needsUpdate = true;

    return { map: map, roughnessMap: roughnessMap };
  }

  function createVelvetTextures(maxAnisotropy) {
    var size = 256;
    var bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    var bCtx = bumpCanvas.getContext('2d');
    var bImg = bCtx.createImageData(size, size);
    var bData = bImg.data;

    var colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    var cCtx = colorCanvas.getContext('2d');
    var cImg = cCtx.createImageData(size, size);
    var cData = cImg.data;

    // Seamless plush micro-nap weave for crimson velvet cushion ring
    for (var py = 0; py < size; py++) {
      var v = py / (size - 1);
      for (var px = 0; px < size; px++) {
        var u = px / size;
        var phi = u * TAU;
        var cx = Math.cos(phi);
        var sy = Math.sin(phi);

        var nap = valueNoise3D(cx * 38.0 + 4.1, sy * 38.0 - 2.3, v * 34.0);
        var plush = fbm3D(cx * 6.5 - 1.2, sy * 6.5 + 3.7, v * 6.0, 2);

        var bumpVal = Math.round(lerp(90, 220, nap * 0.72 + plush * 0.28));
        var colVal = Math.round(lerp(208, 255, plush * 0.68 + nap * 0.32));

        var idx = (py * size + px) * 4;
        bData[idx] = bumpVal;
        bData[idx + 1] = bumpVal;
        bData[idx + 2] = bumpVal;
        bData[idx + 3] = 255;

        cData[idx] = colVal;
        cData[idx + 1] = colVal;
        cData[idx + 2] = colVal;
        cData[idx + 3] = 255;
      }
    }

    bCtx.putImageData(bImg, 0, 0);
    cCtx.putImageData(cImg, 0, 0);

    var map = setSRGBTexture(new THREE.CanvasTexture(colorCanvas));
    map.wrapS = THREE.RepeatWrapping;
    map.anisotropy = maxAnisotropy;
    map.needsUpdate = true;

    var bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.anisotropy = maxAnisotropy;
    bumpMap.needsUpdate = true;

    return { map: map, bumpMap: bumpMap };
  }

  function createContactShadowTexture() {
    var size = 512;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');

    var cx = size * 0.5;
    var cy = size * 0.5;

    // Wide soft ambient penumbra fading cleanly to 0 inside quad edges
    var outerGrad = ctx.createRadialGradient(cx, cy, size * 0.03, cx, cy, size * 0.42);
    outerGrad.addColorStop(0.0, 'rgba(30, 18, 16, 0.34)');
    outerGrad.addColorStop(0.38, 'rgba(34, 22, 19, 0.16)');
    outerGrad.addColorStop(0.72, 'rgba(38, 26, 22, 0.04)');
    outerGrad.addColorStop(1.0, 'rgba(38, 26, 22, 0.0)');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(0, 0, size, size);

    // Tight grounded umbra core right beneath the dark walnut plinth base
    var innerGrad = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, size * 0.24);
    innerGrad.addColorStop(0.0, 'rgba(20, 11, 10, 0.32)');
    innerGrad.addColorStop(0.60, 'rgba(24, 14, 12, 0.12)');
    innerGrad.addColorStop(1.0, 'rgba(24, 14, 12, 0.0)');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(0, 0, size, size);

    var tex = setSRGBTexture(new THREE.CanvasTexture(canvas));
    tex.needsUpdate = true;
    return tex;
  }

  function createGoldStarMoteTexture() {
    var size = 128;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var c = size * 0.5;

    var glow = ctx.createRadialGradient(c, c, 2, c, c, size * 0.46);
    glow.addColorStop(0.0, 'rgba(255, 242, 194, 0.98)');
    glow.addColorStop(0.28, 'rgba(222, 170, 62, 0.72)');
    glow.addColorStop(0.66, 'rgba(198, 142, 36, 0.20)');
    glow.addColorStop(1.0, 'rgba(198, 142, 36, 0.0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    ctx.fillStyle = 'rgba(218, 162, 48, 0.98)';
    ctx.beginPath();
    var outerR = size * 0.44;
    var innerR = size * 0.085;
    for (var i = 0; i < 8; i++) {
      var ang = (i * Math.PI) / 4;
      var rad = i % 2 === 0 ? outerR : innerR;
      var px = Math.cos(ang) * rad;
      var py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 250, 226, 0.96)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.075, 0, TAU);
    ctx.fill();
    ctx.restore();

    var tex = setSRGBTexture(new THREE.CanvasTexture(canvas));
    tex.needsUpdate = true;
    return tex;
  }

  // ---------------------------------------------------------------------------
  // High-Contrast Procedural Studio PMREM Environment (Tuned for 24k Gold)
  // ---------------------------------------------------------------------------

  function createStudioEnvironment(renderer) {
    var envScene = new THREE.Scene();
    var disposables = [];

    // High-contrast studio negative-fill dome so metallic 24k gold displays deep
    // burnished bronze shadows alongside bright champagne-white specular bands.
    var domeCanvas = document.createElement('canvas');
    domeCanvas.width = 64;
    domeCanvas.height = 128;
    var dCtx = domeCanvas.getContext('2d');
    var domeGrad = dCtx.createLinearGradient(0, 0, 0, 128);
    domeGrad.addColorStop(0.0, '#E6DFD4');
    domeGrad.addColorStop(0.22, '#5E4D3E');
    domeGrad.addColorStop(0.48, '#1B1412');
    domeGrad.addColorStop(0.76, '#2A1D19');
    domeGrad.addColorStop(1.0, '#624E42');
    dCtx.fillStyle = domeGrad;
    dCtx.fillRect(0, 0, 64, 128);

    var domeTex = setSRGBTexture(new THREE.CanvasTexture(domeCanvas));
    var domeGeo = new THREE.SphereGeometry(28, 24, 16);
    var domeMat = new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    disposables.push(domeTex, domeGeo, domeMat);

    // Feathered softbox card texture (opaque to avoid RGBE alpha corruption)
    var softCanvas = document.createElement('canvas');
    softCanvas.width = 128;
    softCanvas.height = 128;
    var sCtx = softCanvas.getContext('2d');
    var sGrad = sCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
    sGrad.addColorStop(0.0, '#FFFFFF');
    sGrad.addColorStop(0.48, '#E4E0D8');
    sGrad.addColorStop(0.80, '#443832');
    sGrad.addColorStop(1.0, '#1B1412');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 128, 128);
    var softTex = setSRGBTexture(new THREE.CanvasTexture(softCanvas));
    disposables.push(softTex);

    function addStudioPanel(w, h, pos, colorRgb) {
      var geo = new THREE.PlaneGeometry(w, h);
      var col = new THREE.Color(colorRgb[0], colorRgb[1], colorRgb[2]);
      var mat = new THREE.MeshBasicMaterial({
        color: col,
        map: softTex,
        side: THREE.DoubleSide,
        toneMapped: false
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
      disposables.push(geo, mat);
    }

    // Tall left-front hero softbox strip (signature curved champagne highlight on chalice & handle)
    addStudioPanel(5.2, 16.0, [-8.8, 3.8, 7.8], [3.2, 3.12, 2.96]);
    // Overhead top beauty softbox (illuminates tulip lip, handle crests & Star of Bethlehem bevels)
    addStudioPanel(11.0, 9.0, [0.5, 11.5, 3.2], [2.75, 2.68, 2.52]);
    // Crisp right-edge rim strip softbox
    addStudioPanel(2.8, 15.0, [9.6, 2.8, 5.4], [2.9, 2.75, 2.45]);
    // Warm amber-gold rear rim panel (back-right edge separation)
    addStudioPanel(10.0, 8.5, [7.0, 4.2, -9.8], [2.45, 1.85, 0.95]);
    // Subtle secondary front-left low fill card so nameplate brass gleams
    addStudioPanel(7.5, 5.0, [-4.2, -3.5, 10.2], [1.45, 1.38, 1.24]);
    // Soft crimson stage floor bounce (warm festive reflection in chalice belly underside)
    addStudioPanel(13.0, 7.5, [3.8, -9.5, 4.2], [0.85, 0.16, 0.22]);

    var pmrem = new THREE.PMREMGenerator(renderer);
    if (typeof pmrem.compileEquirectangularShader === 'function') {
      pmrem.compileEquirectangularShader();
    }
    var envRT = pmrem.fromScene(envScene, 0.032);

    for (var i = 0; i < disposables.length; i++) {
      disposables[i].dispose();
    }
    pmrem.dispose();

    return envRT;
  }

  // ---------------------------------------------------------------------------
  // Normal Welding Helper for LatheGeometry
  // ---------------------------------------------------------------------------

  function weldLatheNormals(geometry, radialSegments, rowCount) {
    geometry.computeVertexNormals();
    var norm = geometry.attributes.normal;
    var vA = new THREE.Vector3();
    var vB = new THREE.Vector3();

    // Weld seam normals across col 0 and col radialSegments
    for (var j = 0; j < rowCount; j++) {
      var idx0 = j;
      var idxN = radialSegments * rowCount + j;
      vA.fromBufferAttribute(norm, idx0);
      vB.fromBufferAttribute(norm, idxN);
      vA.add(vB);
      if (vA.lengthSq() > 0) vA.normalize();
      norm.setXYZ(idx0, vA.x, vA.y, vA.z);
      norm.setXYZ(idxN, vA.x, vA.y, vA.z);
    }

    // Average polar normals at first and last profile points
    var polarRows = [0, rowCount - 1];
    for (var pr = 0; pr < polarRows.length; pr++) {
      var rowIdx = polarRows[pr];
      vA.set(0, 0, 0);
      for (var seg = 0; seg <= radialSegments; seg++) {
        vB.fromBufferAttribute(norm, seg * rowCount + rowIdx);
        vA.add(vB);
      }
      if (vA.lengthSq() > 0) {
        vA.normalize();
        for (var seg2 = 0; seg2 <= radialSegments; seg2++) {
          norm.setXYZ(seg2 * rowCount + rowIdx, vA.x, vA.y, vA.z);
        }
      }
    }

    norm.needsUpdate = true;
  }

  function appendSplinePoints(target, pts, samples) {
    var curve = new THREE.SplineCurve(pts);
    var sampled = curve.getSpacedPoints(samples);
    for (var i = 0; i < sampled.length; i++) {
      if (target.length > 0 && i === 0) {
        var last = target[target.length - 1];
        if (last.distanceTo(sampled[0]) < 0.0005) continue;
      }
      target.push(sampled[i]);
    }
  }

  // ---------------------------------------------------------------------------
  // 3D Sculptural Championship Trophy Geometry Builders
  // ---------------------------------------------------------------------------

  function buildChaliceMesh(goldMaterial, accentGoldMaterial) {
    var group = new THREE.Group();
    var radialSegments = 64;
    var profile = [];

    // 1. Stepped pedestal foot bottom & flared trumpet base (y = -0.90 to -0.58)
    profile.push(new THREE.Vector2(0.000, -0.900));
    profile.push(new THREE.Vector2(0.455, -0.900));
    profile.push(new THREE.Vector2(0.485, -0.888));
    profile.push(new THREE.Vector2(0.495, -0.865));
    profile.push(new THREE.Vector2(0.475, -0.842));
    profile.push(new THREE.Vector2(0.425, -0.832));
    profile.push(new THREE.Vector2(0.415, -0.805));

    appendSplinePoints(profile, [
      new THREE.Vector2(0.415, -0.805),
      new THREE.Vector2(0.365, -0.768),
      new THREE.Vector2(0.285, -0.718),
      new THREE.Vector2(0.195, -0.660),
      new THREE.Vector2(0.132, -0.605),
      new THREE.Vector2(0.118, -0.568)
    ], 18);

    // 2. Turned classical baluster stem (y = -0.568 to -0.06)
    appendSplinePoints(profile, [
      new THREE.Vector2(0.118, -0.568),
      new THREE.Vector2(0.155, -0.548), // lower astragal collar
      new THREE.Vector2(0.120, -0.525),
      new THREE.Vector2(0.082, -0.465), // slender lower waist
      new THREE.Vector2(0.115, -0.405),
      new THREE.Vector2(0.168, -0.335), // classic baluster swell
      new THREE.Vector2(0.140, -0.265),
      new THREE.Vector2(0.088, -0.205), // upper waist
      new THREE.Vector2(0.154, -0.152), // upper astragal collar
      new THREE.Vector2(0.112, -0.116),
      new THREE.Vector2(0.145, -0.080)  // bowl calyx seat
    ], 34);

    // 3. Deep gleaming golden bowl & flared tulip rim (y = -0.080 to +0.925)
    appendSplinePoints(profile, [
      new THREE.Vector2(0.145, -0.080),
      new THREE.Vector2(0.245, -0.025),
      new THREE.Vector2(0.390, 0.085),
      new THREE.Vector2(0.505, 0.225),
      new THREE.Vector2(0.558, 0.375),
      new THREE.Vector2(0.576, 0.525),
      new THREE.Vector2(0.605, 0.665),
      new THREE.Vector2(0.668, 0.790),
      new THREE.Vector2(0.735, 0.875),
      new THREE.Vector2(0.748, 0.905), // rolled outer tulip lip
      new THREE.Vector2(0.722, 0.925)  // rim crest
    ], 34);

    var outerLimit = profile.length;

    // 4. Hollow interior golden chalice cavity (y = +0.925 down to +0.200)
    appendSplinePoints(profile, [
      new THREE.Vector2(0.722, 0.925),
      new THREE.Vector2(0.684, 0.908),
      new THREE.Vector2(0.635, 0.825),
      new THREE.Vector2(0.562, 0.695),
      new THREE.Vector2(0.520, 0.535),
      new THREE.Vector2(0.492, 0.375),
      new THREE.Vector2(0.415, 0.255),
      new THREE.Vector2(0.245, 0.206),
      new THREE.Vector2(0.000, 0.198)
    ], 26);

    profile[0].x = 0;
    profile[profile.length - 1].x = 0;

    var geometry = new THREE.LatheGeometry(profile, radialSegments);
    var pos = geometry.attributes.position;
    var uv = geometry.attributes.uv;
    var rowCount = profile.length;

    // Subtle 16-flute classical gadrooning on the baluster swell & lower bowl calyx
    // (only outer vertices: stop at outerLimit before the interior cavity rows)
    for (var seg = 0; seg <= radialSegments; seg++) {
      for (var row = 0; row < outerLimit; row++) {
        var idx = seg * rowCount + row;
        var x = pos.getX(idx);
        var y = pos.getY(idx);
        var z = pos.getZ(idx);
        var phi = uv.getX(idx) * TAU;

        var balusterBand = smoothstep(-0.42, -0.35, y) * (1 - smoothstep(-0.29, -0.22, y));
        var calyxBand = smoothstep(-0.02, 0.07, y) * (1 - smoothstep(0.18, 0.30, y));
        var fluteWeight = balusterBand * 0.036 + calyxBand * 0.022;

        if (fluteWeight > 0.0001) {
          var flute = Math.cos(16 * phi);
          var scale = 1.0 + flute * fluteWeight;
          pos.setXYZ(idx, x * scale, y, z * scale);
        }
      }
    }

    weldLatheNormals(geometry, radialSegments, rowCount);

    var chaliceMesh = new THREE.Mesh(geometry, goldMaterial);
    group.add(chaliceMesh);

    // Subtle crisp turned gold trim rings around bowl shoulder & stem waist
    var collarSpecs = [
      { radius: 0.580, tube: 0.012, y: 0.545 },
      { radius: 0.156, tube: 0.011, y: -0.150 },
      { radius: 0.418, tube: 0.010, y: -0.805 }
    ];
    for (var ci = 0; ci < collarSpecs.length; ci++) {
      var cs = collarSpecs[ci];
      var ringGeo = new THREE.TorusGeometry(cs.radius, cs.tube, 12, 64);
      var ringMesh = new THREE.Mesh(ringGeo, accentGoldMaterial);
      ringMesh.rotation.x = Math.PI * 0.5;
      ringMesh.position.y = cs.y;
      group.add(ringMesh);
    }

    return group;
  }

  function buildTwinHandles(goldMaterial, accentGoldMaterial) {
    var group = new THREE.Group();

    function createSingleHandle(sideSign) {
      var handleGroup = new THREE.Group();

      // Symmetric C-scroll rising gracefully above the tulip rim and tucking cleanly into the calyx
      var curvePoints = [
        new THREE.Vector3(0.615 * sideSign, 0.725, 0),
        new THREE.Vector3(0.840 * sideSign, 0.875, 0),
        new THREE.Vector3(1.065 * sideSign, 0.755, 0),
        new THREE.Vector3(1.115 * sideSign, 0.455, 0),
        new THREE.Vector3(0.935 * sideSign, 0.165, 0),
        new THREE.Vector3(0.640 * sideSign, 0.032, 0),
        new THREE.Vector3(0.320 * sideSign, 0.056, 0)
      ];
      var curve = new THREE.CatmullRomCurve3(curvePoints);

      var tubularSegments = 48;
      var radialSegments = 16;
      var baseRadius = 0.044;
      var tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, baseRadius, radialSegments, false);

      // Smooth sculptural taper: flared brazed socket ends, proud upper crest, slender lower scroll
      var pos = tubeGeo.attributes.position;
      var ringVerts = radialSegments + 1;
      var center = new THREE.Vector3();
      var v = new THREE.Vector3();

      for (var i = 0; i <= tubularSegments; i++) {
        var t = i / tubularSegments;
        curve.getPointAt(t, center);
        var startFlare = 0.42 * Math.pow(1 - t, 7.0);
        var endFlare = 0.34 * Math.pow(t, 7.0);
        var midCrest = 0.16 * Math.sin(clamp(t / 0.55, 0, 1) * Math.PI);
        var lowerSlender = -0.24 * Math.sin(clamp((t - 0.38) / 0.56, 0, 1) * Math.PI);
        var taper = clamp(0.96 + startFlare + endFlare + midCrest + lowerSlender, 0.68, 1.48);

        for (var j = 0; j < ringVerts; j++) {
          var idx = i * ringVerts + j;
          v.fromBufferAttribute(pos, idx);
          v.sub(center).multiplyScalar(taper).add(center);
          pos.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      tubeGeo.computeVertexNormals();

      var tubeMesh = new THREE.Mesh(tubeGeo, goldMaterial);
      handleGroup.add(tubeMesh);

      // Forged gold attachment rosettes seating the handle ends cleanly into the bowl wall
      var topSocketGeo = new THREE.CylinderGeometry(0.068, 0.074, 0.040, 18);
      var topSocket = new THREE.Mesh(topSocketGeo, accentGoldMaterial);
      topSocket.position.set(0.642 * sideSign, 0.745, 0);
      topSocket.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        curve.getTangentAt(0.03).normalize()
      );
      handleGroup.add(topSocket);

      var botSocketGeo = new THREE.CylinderGeometry(0.064, 0.070, 0.038, 18);
      var botSocket = new THREE.Mesh(botSocketGeo, accentGoldMaterial);
      botSocket.position.set(0.354 * sideSign, 0.052, 0);
      botSocket.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        curve.getTangentAt(0.96).normalize()
      );
      handleGroup.add(botSocket);

      return handleGroup;
    }

    group.add(createSingleHandle(1));
    group.add(createSingleHandle(-1));
    return group;
  }

  function createCurvedPlaqueGeometry(innerR, outerR, height, thetaSpan, segX, segY) {
    var halfTheta = thetaSpan * 0.5;
    var halfH = height * 0.5;
    var backPadTheta = 0.032;
    var backPadH = 0.016;

    var positions = [];
    var uvs = [];
    var indices = [];

    function pushVert(x, y, z, u, v) {
      var idx = positions.length / 3;
      positions.push(x, y, z);
      uvs.push(u, v);
      return idx;
    }

    function pushQuad(a, b, c, d) {
      indices.push(a, b, c);
      indices.push(a, c, d);
    }

    // Group 0: Curved front face displaying the CanvasTexture nameplate
    var frontStart = indices.length;
    var frontGrid = [];
    for (var iy = 0; iy <= segY; iy++) {
      var v = iy / segY;
      var y = lerp(-halfH, halfH, v);
      var row = [];
      for (var ix = 0; ix <= segX; ix++) {
        var u = ix / segX;
        var th = lerp(-halfTheta, halfTheta, u);
        row.push(pushVert(outerR * Math.sin(th), y, outerR * Math.cos(th), u, v));
      }
      frontGrid.push(row);
    }
    for (var fy = 0; fy < segY; fy++) {
      for (var fx = 0; fx < segX; fx++) {
        pushQuad(
          frontGrid[fy][fx],
          frontGrid[fy][fx + 1],
          frontGrid[fy + 1][fx + 1],
          frontGrid[fy + 1][fx]
        );
      }
    }
    var frontCount = indices.length - frontStart;

    // Group 1: Chamfered brushed-brass perimeter bevel walls
    var bevelStart = indices.length;
    var backHalfTheta = halfTheta + backPadTheta;
    var backHalfH = halfH + backPadH;

    // Top bevel wall (+Y, +Z outward)
    var topFront = [];
    var topBack = [];
    for (var tx = 0; tx <= segX; tx++) {
      var tu = tx / segX;
      var fTh = lerp(-halfTheta, halfTheta, tu);
      var bTh = lerp(-backHalfTheta, backHalfTheta, tu);
      topFront.push(pushVert(outerR * Math.sin(fTh), halfH, outerR * Math.cos(fTh), tu, 1));
      topBack.push(pushVert(innerR * Math.sin(bTh), backHalfH, innerR * Math.cos(bTh), tu, 1));
    }
    for (var txi = 0; txi < segX; txi++) {
      pushQuad(topFront[txi], topFront[txi + 1], topBack[txi + 1], topBack[txi]);
    }

    // Bottom bevel wall (-Y, +Z outward)
    var botFront = [];
    var botBack = [];
    for (var bx = 0; bx <= segX; bx++) {
      var bu = bx / segX;
      var bfTh = lerp(-halfTheta, halfTheta, bu);
      var bbTh = lerp(-backHalfTheta, backHalfTheta, bu);
      botFront.push(pushVert(outerR * Math.sin(bfTh), -halfH, outerR * Math.cos(bfTh), bu, 0));
      botBack.push(pushVert(innerR * Math.sin(bbTh), -backHalfH, innerR * Math.cos(bbTh), bu, 0));
    }
    for (var bxi = 0; bxi < segX; bxi++) {
      pushQuad(botBack[bxi], botBack[bxi + 1], botFront[bxi + 1], botFront[bxi]);
    }

    // Left bevel wall (-X outward)
    var leftBackBot = pushVert(innerR * Math.sin(-backHalfTheta), -backHalfH, innerR * Math.cos(-backHalfTheta), 0, 0);
    var leftFrontBot = pushVert(outerR * Math.sin(-halfTheta), -halfH, outerR * Math.cos(-halfTheta), 0, 0);
    var leftFrontTop = pushVert(outerR * Math.sin(-halfTheta), halfH, outerR * Math.cos(-halfTheta), 0, 1);
    var leftBackTop = pushVert(innerR * Math.sin(-backHalfTheta), backHalfH, innerR * Math.cos(-backHalfTheta), 0, 1);
    pushQuad(leftBackBot, leftFrontBot, leftFrontTop, leftBackTop);

    // Right bevel wall (+X outward)
    var rightFrontBot = pushVert(outerR * Math.sin(halfTheta), -halfH, outerR * Math.cos(halfTheta), 1, 0);
    var rightBackBot = pushVert(innerR * Math.sin(backHalfTheta), -backHalfH, innerR * Math.cos(backHalfTheta), 1, 0);
    var rightBackTop = pushVert(innerR * Math.sin(backHalfTheta), backHalfH, innerR * Math.cos(backHalfTheta), 1, 1);
    var rightFrontTop = pushVert(outerR * Math.sin(halfTheta), halfH, outerR * Math.cos(halfTheta), 1, 1);
    pushQuad(rightFrontBot, rightBackBot, rightBackTop, rightFrontTop);

    var bevelCount = indices.length - bevelStart;

    var geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.addGroup(frontStart, frontCount, 0);
    geo.addGroup(bevelStart, bevelCount, 1);
    geo.computeVertexNormals();
    return geo;
  }

  function buildPlinthAndNameplate(goldMaterial, accentGoldMaterial, walnutTextures, velvetTextures, nameplateTextures) {
    var group = new THREE.Group();
    var radialSegments = 64;

    // 1. Dark espresso walnut tiered museum plinth (y = -1.55 to -0.94)
    var walnutProfile = [
      new THREE.Vector2(0.000, -1.550),
      new THREE.Vector2(0.840, -1.550),
      new THREE.Vector2(0.865, -1.535),
      new THREE.Vector2(0.868, -1.495),
      new THREE.Vector2(0.842, -1.468),
      new THREE.Vector2(0.790, -1.452),
      new THREE.Vector2(0.774, -1.430),
      new THREE.Vector2(0.766, -1.125), // clean cylindrical nameplate drum
      new THREE.Vector2(0.782, -1.100),
      new THREE.Vector2(0.776, -1.072),
      new THREE.Vector2(0.708, -1.045),
      new THREE.Vector2(0.655, -1.012),
      new THREE.Vector2(0.628, -0.975),
      new THREE.Vector2(0.585, -0.955),
      new THREE.Vector2(0.320, -0.955),
      new THREE.Vector2(0.000, -0.955)
    ];

    var walnutGeo = new THREE.LatheGeometry(walnutProfile, radialSegments);
    weldLatheNormals(walnutGeo, radialSegments, walnutProfile.length);

    var walnutMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x261915,
      map: walnutTextures.map,
      roughnessMap: walnutTextures.roughnessMap,
      roughness: 0.35,
      metalness: 0.04,
      clearcoat: 0.4,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.95
    });
    var walnutMesh = new THREE.Mesh(walnutGeo, walnutMaterial);
    group.add(walnutMesh);

    // 2. Rich crimson velvet base ring cushion (y = -0.958 to -0.892)
    var velvetProfile = [];
    velvetProfile.push(new THREE.Vector2(0.000, -0.958));
    velvetProfile.push(new THREE.Vector2(0.552, -0.958));
    appendSplinePoints(velvetProfile, [
      new THREE.Vector2(0.552, -0.958),
      new THREE.Vector2(0.594, -0.936),
      new THREE.Vector2(0.592, -0.910),
      new THREE.Vector2(0.542, -0.892),
      new THREE.Vector2(0.455, -0.892),
      new THREE.Vector2(0.300, -0.896),
      new THREE.Vector2(0.000, -0.896)
    ], 18);

    var velvetGeo = new THREE.LatheGeometry(velvetProfile, radialSegments);
    weldLatheNormals(velvetGeo, radialSegments, velvetProfile.length);

    var velvetMatOpts = {
      color: 0x9E121D,
      map: velvetTextures.map,
      bumpMap: velvetTextures.bumpMap,
      bumpScale: 0.005,
      roughness: 0.85,
      metalness: 0.02,
      envMapIntensity: 0.55
    };
    var velvetMaterial = new THREE.MeshPhysicalMaterial(velvetMatOpts);
    if ('sheen' in velvetMaterial) {
      velvetMaterial.sheen = 0.65;
      velvetMaterial.sheenRoughness = 0.72;
      velvetMaterial.sheenColor = new THREE.Color(0xd93644);
    }
    var velvetMesh = new THREE.Mesh(velvetGeo, velvetMaterial);
    group.add(velvetMesh);

    // Subtle gleaming brass trim bezel ring separating walnut tier & crimson velvet cushion
    var trimGeo = new THREE.TorusGeometry(0.590, 0.011, 12, 64);
    var trimMesh = new THREE.Mesh(trimGeo, accentGoldMaterial);
    trimMesh.rotation.x = Math.PI * 0.5;
    trimMesh.position.y = -0.956;
    group.add(trimMesh);

    // 3. Gleaming brushed-brass curved front nameplate ("IRON CHEF" / "2026")
    var plaqueR = 0.790;
    var plaqueH = 0.228;
    var plaqueSpan = 1.12;
    var plaqueGeo = createCurvedPlaqueGeometry(0.764, plaqueR, plaqueH, plaqueSpan, 28, 4);

    var plaqueFaceMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: nameplateTextures.map,
      metalnessMap: nameplateTextures.metalnessMap,
      roughnessMap: nameplateTextures.roughnessMap,
      bumpMap: nameplateTextures.bumpMap,
      bumpScale: 0.0032,
      metalness: 1.0,
      roughness: 1.0,
      clearcoat: 0.62,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.38
    });

    var plaqueMesh = new THREE.Mesh(plaqueGeo, [plaqueFaceMaterial, goldMaterial]);
    plaqueMesh.position.y = -1.278;
    group.add(plaqueMesh);

    // 4 tiny domed brushed-brass corner pins securing the nameplate
    var rivetGeo = new THREE.SphereGeometry(0.010, 12, 10);
    var rivetThetas = [-plaqueSpan * 0.455, plaqueSpan * 0.455];
    var rivetYs = [-1.278 - plaqueH * 0.365, -1.278 + plaqueH * 0.365];
    for (var ryi = 0; ryi < rivetYs.length; ryi++) {
      for (var rti = 0; rti < rivetThetas.length; rti++) {
        var rTh = rivetThetas[rti];
        var rivet = new THREE.Mesh(rivetGeo, goldMaterial);
        rivet.position.set(
          (plaqueR + 0.001) * Math.sin(rTh),
          rivetYs[ryi],
          (plaqueR + 0.001) * Math.cos(rTh)
        );
        group.add(rivet);
      }
    }

    return group;
  }

  function buildBethlehemFinial(goldMaterial, accentGoldMaterial) {
    var group = new THREE.Group();

    // Counter-clockwise 8-point Star of Bethlehem silhouette with elongated bottom ray
    var starShape = new THREE.Shape();
    var pointCount = 16;
    for (var i = 0; i < pointCount; i++) {
      var ang = Math.PI * 0.5 + (i / pointCount) * TAU;
      var rad;
      if (i % 2 === 1) {
        rad = 0.125; // clean inner valley leaving ample wall outside center bezel hole
      } else if (i === 8) {
        rad = 0.370; // signature elongated Bethlehem lower ray pointing into bowl
      } else if (i === 0) {
        rad = 0.330; // proud top crown ray
      } else if (i % 4 === 0) {
        rad = 0.300; // left/right horizontal rays
      } else {
        rad = 0.200; // crisp secondary diagonal rays
      }
      var sx = Math.cos(ang) * rad;
      var sy = Math.sin(ang) * rad;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();

    // Clockwise circular aperture centered inside star for the ruby apple jewel
    var holePath = new THREE.Path();
    holePath.absarc(0, 0, 0.086, 0, TAU, true);
    starShape.holes.push(holePath);

    var starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.010,
      bevelSegments: 3,
      curveSegments: 24
    });
    starGeo.translate(0, 0, -0.018);
    starGeo.computeVertexNormals();

    var starMaterial = goldMaterial.clone();
    starMaterial.emissive = new THREE.Color(0x52390b);
    starMaterial.emissiveIntensity = 0.14;

    var starMesh = new THREE.Mesh(starGeo, starMaterial);
    group.add(starMesh);

    // Turned golden bezel ring framing the miniature ruby apple jewel
    var bezelGeo = new THREE.TorusGeometry(0.082, 0.012, 14, 36);
    var bezelMesh = new THREE.Mesh(bezelGeo, accentGoldMaterial);
    group.add(bezelMesh);

    // Miniature glossy ruby-red Honeycrisp apple jewel nestled squarely inside center
    var appleGroup = new THREE.Group();
    var miniProfile = [
      new THREE.Vector2(0.000, -0.044),
      new THREE.Vector2(0.014, -0.047),
      new THREE.Vector2(0.032, -0.049),
      new THREE.Vector2(0.048, -0.038),
      new THREE.Vector2(0.056, -0.010),
      new THREE.Vector2(0.058, 0.016),
      new THREE.Vector2(0.052, 0.038),
      new THREE.Vector2(0.034, 0.050),
      new THREE.Vector2(0.016, 0.042),
      new THREE.Vector2(0.000, 0.028)
    ];
    var miniCurve = new THREE.SplineCurve(miniProfile);
    var miniPoints = miniCurve.getSpacedPoints(28);
    miniPoints[0].x = 0;
    miniPoints[miniPoints.length - 1].x = 0;

    var miniAppleGeo = new THREE.LatheGeometry(miniPoints, 32);
    weldLatheNormals(miniAppleGeo, 32, miniPoints.length);

    var rubyAppleMat = new THREE.MeshPhysicalMaterial({
      color: 0xB81422,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.55
    });
    var miniAppleMesh = new THREE.Mesh(miniAppleGeo, rubyAppleMat);
    appleGroup.add(miniAppleMesh);

    // Tiny golden stem & miniature sculpted gold leaf tucked into the jewel apple crown
    var miniStemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.024, 0),
      new THREE.Vector3(0.003, 0.044, 0),
      new THREE.Vector3(0.009, 0.060, 0)
    ]);
    var miniStemGeo = new THREE.TubeGeometry(miniStemCurve, 10, 0.0042, 8, false);
    var miniStemMesh = new THREE.Mesh(miniStemGeo, goldMaterial);
    appleGroup.add(miniStemMesh);

    var miniLeafShape = new THREE.Shape();
    miniLeafShape.moveTo(0, 0);
    miniLeafShape.quadraticCurveTo(0.016, 0.014, 0.030, 0.006);
    miniLeafShape.quadraticCurveTo(0.016, -0.008, 0, 0);
    var miniLeafGeo = new THREE.ExtrudeGeometry(miniLeafShape, {
      depth: 0.003,
      bevelEnabled: false,
      curveSegments: 8
    });
    var miniLeafMesh = new THREE.Mesh(miniLeafGeo, goldMaterial);
    miniLeafMesh.position.set(0.005, 0.048, -0.0015);
    miniLeafMesh.rotation.z = 0.25;
    appleGroup.add(miniLeafMesh);

    appleGroup.position.y = -0.004;
    group.add(appleGroup);

    return {
      group: group,
      starMaterial: starMaterial
    };
  }

  function buildAmbientStarMotes(goldTex) {
    var rand = createSeededRandom(122599);
    var count = 18;
    var positions = new Float32Array(count * 3);
    var meta = [];

    for (var i = 0; i < count; i++) {
      var theta = (i / count) * TAU + (rand() - 0.5) * 0.35;
      var radius = lerp(1.02, 1.72, rand());
      var y = lerp(-0.35, 1.65, rand());
      positions[i * 3] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * radius;
      meta.push({
        theta: theta,
        radius: radius,
        baseY: y,
        speed: (0.045 + rand() * 0.055) * (rand() > 0.3 ? 1 : -1),
        bobAmp: 0.04 + rand() * 0.05,
        bobFreq: 0.55 + rand() * 0.65,
        phase: rand() * TAU
      });
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var baseSize = 0.165;
    var baseOpacity = 0.85;
    var mat = new THREE.PointsMaterial({
      map: goldTex,
      size: baseSize,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      blending: THREE.NormalBlending,
      sizeAttenuation: true
    });

    return {
      points: new THREE.Points(geo, mat),
      meta: meta,
      baseSize: baseSize,
      baseOpacity: baseOpacity
    };
  }

  // ---------------------------------------------------------------------------
  // 3D Physics Confetti & Starlight Fountain System (75 Pieces)
  // ---------------------------------------------------------------------------

  function buildConfettiPool(goldTex) {
    var group = new THREE.Group();
    var CONFETTI_COUNT = 75;
    var rand = createSeededRandom(20261219);

    // Shared geometries (metallic confetti squares/ribbons & 4-point confetti stars)
    var squareGeo = new THREE.PlaneGeometry(0.088, 0.070);

    var starShape = new THREE.Shape();
    for (var s = 0; s < 8; s++) {
      var sAng = (s / 8) * TAU;
      var sRad = s % 2 === 0 ? 0.062 : 0.025;
      var sx = Math.cos(sAng) * sRad;
      var sy = Math.sin(sAng) * sRad;
      if (s === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    var starGeo = new THREE.ShapeGeometry(starShape, 1);

    // Festive metallic palette: 24k Champagne Gold, Crimson Red, Frosted Snow-White
    var palette = [
      { color: 0xE6BD63, metalness: 0.92, roughness: 0.18 },
      { color: 0xB81422, metalness: 0.34, roughness: 0.28 },
      { color: 0xEDF2F8, metalness: 0.24, roughness: 0.28 }
    ];

    var pieces = [];
    for (var i = 0; i < CONFETTI_COUNT; i++) {
      var isStar = i % 3 === 0; // 25 stars + 50 metallic confetti squares
      var spec = palette[i % palette.length];
      var mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        metalness: spec.metalness,
        roughness: spec.roughness,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        envMapIntensity: 1.35
      });

      var mesh = new THREE.Mesh(isStar ? starGeo : squareGeo, mat);
      mesh.visible = false;
      var scaleJitter = isStar ? lerp(0.85, 1.25, rand()) : lerp(0.82, 1.30, rand());
      mesh.scale.set(scaleJitter, isStar ? scaleJitter : scaleJitter * lerp(0.72, 1.18, rand()), 1);
      group.add(mesh);

      pieces.push({
        mesh: mesh,
        material: mat,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        avx: 0,
        avy: 0,
        avz: 0,
        age: 0,
        life: 2.5,
        flutterFreq: 4 + rand() * 5,
        flutterPhase: rand() * TAU,
        flutterAmp: 0.35 + rand() * 0.45,
        alive: false
      });
    }

    // Starlight fountain flash bursts (24 lightweight upward starlight sparks)
    var sparkCount = 24;
    var sparkPos = new Float32Array(sparkCount * 3);
    var sparkMeta = [];
    for (var si = 0; si < sparkCount; si++) {
      sparkMeta.push({
        vx: 0,
        vy: 0,
        vz: 0,
        px: 0,
        py: 0,
        pz: 0,
        life: 1.5,
        age: 0
      });
    }
    var sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    var sparkMat = new THREE.PointsMaterial({
      map: goldTex,
      size: 0.21,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
      sizeAttenuation: true
    });
    var sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.visible = false;
    group.add(sparkPoints);

    var active = false;
    var burstTime = 0;

    function launch() {
      active = true;
      burstTime = 0;

      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        var angle = (i / pieces.length) * TAU + (rand() - 0.5) * 0.45;
        var spawnR = lerp(0.05, 0.42, rand());
        var radialSpeed = lerp(0.55, 1.95, Math.sqrt(rand()));

        p.mesh.position.set(
          Math.cos(angle) * spawnR,
          lerp(0.68, 0.88, rand()),
          Math.sin(angle) * spawnR
        );

        p.vx = Math.cos(angle) * radialSpeed;
        p.vy = lerp(2.85, 4.75, rand());
        p.vz = Math.sin(angle) * radialSpeed;

        p.rx = rand() * TAU;
        p.ry = rand() * TAU;
        p.rz = rand() * TAU;
        p.mesh.rotation.set(p.rx, p.ry, p.rz);

        p.avx = (rand() - 0.5) * 18;
        p.avy = (rand() - 0.5) * 18;
        p.avz = (rand() - 0.5) * 18;

        p.age = -rand() * 0.14; // slight crisp staggered eruption over 140ms
        p.life = lerp(2.15, 2.95, rand());
        p.alive = true;
        p.material.opacity = p.age >= 0 ? 1 : 0;
        p.mesh.visible = true;
      }

      sparkPoints.visible = true;
      sparkMat.opacity = 0.95;
      var posAttr = sparkGeo.attributes.position;
      for (var j = 0; j < sparkMeta.length; j++) {
        var sm = sparkMeta[j];
        var sAng = (j / sparkMeta.length) * TAU + (rand() - 0.5) * 0.4;
        var sRad = lerp(0.04, 0.34, rand());
        sm.px = Math.cos(sAng) * sRad;
        sm.py = lerp(0.75, 0.96, rand());
        sm.pz = Math.sin(sAng) * sRad;
        sm.vx = Math.cos(sAng) * lerp(0.45, 1.55, rand());
        sm.vy = lerp(2.2, 3.8, rand());
        sm.vz = Math.sin(sAng) * lerp(0.45, 1.55, rand());
        sm.age = 0;
        sm.life = lerp(1.05, 1.55, rand());
        posAttr.setXYZ(j, sm.px, sm.py, sm.pz);
      }
      posAttr.needsUpdate = true;
    }

    function update(dt) {
      if (!active) return false;
      burstTime += dt;

      var anyAlive = false;
      var gravity = -5.2;
      var horizDrag = Math.exp(-1.65 * dt);
      var rotDrag = Math.exp(-0.55 * dt);

      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (!p.alive) continue;

        p.age += dt;
        if (p.age < 0) {
          p.material.opacity = 0;
          anyAlive = true;
          continue;
        }

        if (p.age >= p.life) {
          p.alive = false;
          p.mesh.visible = false;
          p.material.opacity = 0;
          continue;
        }

        anyAlive = true;

        // Air drag & terminal flutter speed on falling metallic foil
        p.vx *= horizDrag;
        p.vz *= horizDrag;
        p.vy += gravity * dt;
        if (p.vy < -1.25) {
          p.vy = lerp(p.vy, -1.25, 1 - Math.exp(-4.0 * dt));
        }

        var flutterFactor = smoothstep(0.25, 0.9, p.age);
        var flutterX = Math.sin(p.age * p.flutterFreq + p.flutterPhase) * p.flutterAmp * flutterFactor;
        var flutterZ = Math.cos(p.age * p.flutterFreq * 0.85 + p.flutterPhase) * p.flutterAmp * flutterFactor;

        var nx = p.mesh.position.x + (p.vx + flutterX) * dt;
        var ny = p.mesh.position.y + p.vy * dt;
        var nz = p.mesh.position.z + (p.vz + flutterZ) * dt;

        // Settle softly on studio floor rather than sinking below contact shadow
        if (ny < -1.52) {
          ny = -1.52;
          p.vy = 0;
          p.vx *= 0.82;
          p.vz *= 0.82;
          p.avx *= 0.72;
          p.avy *= 0.72;
          p.avz *= 0.72;
        }
        p.mesh.position.set(nx, ny, nz);

        p.avx *= rotDrag;
        p.avy *= rotDrag;
        p.avz *= rotDrag;
        p.rx += p.avx * dt;
        p.ry += p.avy * dt;
        p.rz += p.avz * dt;
        p.mesh.rotation.set(p.rx, p.ry, p.rz);

        // Smooth opacity fade-out over the final 35% of life
        var lifeNorm = p.age / p.life;
        var fadeIn = smoothstep(0.0, 0.06, lifeNorm);
        var fadeOut = 1 - smoothstep(0.65, 1.0, lifeNorm);
        p.material.opacity = fadeIn * fadeOut;
      }

      // Update starlight burst sparks
      var posAttr = sparkGeo.attributes.position;
      var sparkDrag = Math.exp(-2.1 * dt);
      var sparkMaxAlpha = 0;
      for (var j = 0; j < sparkMeta.length; j++) {
        var sm = sparkMeta[j];
        sm.age += dt;
        if (sm.age < sm.life) {
          sm.vx *= sparkDrag;
          sm.vz *= sparkDrag;
          sm.vy = sm.vy * sparkDrag - 1.6 * dt;
          sm.px += sm.vx * dt;
          sm.py += sm.vy * dt;
          sm.pz += sm.vz * dt;
          posAttr.setXYZ(j, sm.px, sm.py, sm.pz);
          sparkMaxAlpha = Math.max(sparkMaxAlpha, 1 - smoothstep(0.35, 1.0, sm.age / sm.life));
          anyAlive = true;
        }
      }
      posAttr.needsUpdate = true;
      sparkMat.opacity = sparkMaxAlpha * 0.95;
      if (sparkMaxAlpha <= 0.005) {
        sparkPoints.visible = false;
      }

      if (!anyAlive) {
        active = false;
      }
      return active;
    }

    function resetImmediate() {
      active = false;
      for (var i = 0; i < pieces.length; i++) {
        pieces[i].alive = false;
        pieces[i].mesh.visible = false;
        pieces[i].material.opacity = 0;
      }
      sparkPoints.visible = false;
      sparkMat.opacity = 0;
    }

    return {
      group: group,
      launch: launch,
      update: update,
      resetImmediate: resetImmediate,
      isActive: function () { return active; }
    };
  }

  // ---------------------------------------------------------------------------
  // Disposal Helper
  // ---------------------------------------------------------------------------

  function disposeSceneObjects(root, extraTextures) {
    var disposedGeos = [];
    var disposedMats = [];
    var disposedTex = [];

    function disposeOnce(list, obj) {
      if (!obj || typeof obj.dispose !== 'function') return;
      if (list.indexOf(obj) !== -1) return;
      list.push(obj);
      obj.dispose();
    }

    if (root) {
      root.traverse(function (obj) {
        if (obj.geometry) {
          disposeOnce(disposedGeos, obj.geometry);
        }
        if (obj.material) {
          var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (var i = 0; i < mats.length; i++) {
            var mat = mats[i];
            disposeOnce(disposedTex, mat.map);
            disposeOnce(disposedTex, mat.bumpMap);
            disposeOnce(disposedTex, mat.roughnessMap);
            disposeOnce(disposedTex, mat.metalnessMap);
            disposeOnce(disposedMats, mat);
          }
        }
      });
    }

    if (extraTextures) {
      for (var t = 0; t < extraTextures.length; t++) {
        disposeOnce(disposedTex, extraTextures[t]);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Main Stage Controller
  // ---------------------------------------------------------------------------

  function initTrophy3DStage(containerOverride) {
    if (typeof global.THREE === 'undefined') {
      return null;
    }

    var stage = typeof containerOverride === 'string'
      ? document.querySelector(containerOverride)
      : (containerOverride || document.querySelector(STAGE_SELECTOR));

    if (!stage) {
      return null;
    }

    if (stage.__trophy3dInstance) {
      return stage.__trophy3dInstance;
    }

    var THREE = global.THREE;
    var renderer = null;
    var envRT = null;
    var scene = null;
    var camera = null;
    var rafId = 0;
    var isDestroyed = false;

    try {
      var computedPos = global.getComputedStyle(stage).position;
      if (computedPos === 'static') {
        stage.style.position = 'relative';
      }

      var rect = stage.getBoundingClientRect();
      var initW = Math.max(rect.width || stage.clientWidth || 480, 1);
      var initH = Math.max(rect.height || stage.clientHeight || 480, 1);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      renderer.setSize(initW, initH, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      configureRendererColor(renderer);

      var canvas = renderer.domElement;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.zIndex = '1';
      canvas.style.touchAction = 'pan-y';
      canvas.style.userSelect = 'none';
      canvas.style.webkitUserSelect = 'none';
      canvas.style.cursor = 'grab';
      canvas.setAttribute('aria-hidden', 'true');

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 40);

      envRT = createStudioEnvironment(renderer);
      scene.environment = envRT.texture;

      // Studio lighting calibrated for 24k champagne gold, crimson velvet, and walnut
      var hemiLight = new THREE.HemisphereLight(0xfffcf6, 0x2d1c19, 0.32);
      scene.add(hemiLight);

      var keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
      keyLight.position.set(-4.0, 5.8, 5.4);
      scene.add(keyLight);

      var rimLight = new THREE.DirectionalLight(0xffd27d, 1.12);
      rimLight.position.set(4.8, 3.2, -4.6);
      scene.add(rimLight);

      var fillLight = new THREE.DirectionalLight(0xf2f5fc, 0.30);
      fillLight.position.set(3.6, -1.2, 4.2);
      scene.add(fillLight);

      var plaqueFillLight = new THREE.DirectionalLight(0xfff4d8, 0.28);
      plaqueFillLight.position.set(0.4, -1.8, 6.2);
      scene.add(plaqueFillLight);

      var maxAniso = Math.min(
        renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function'
          ? renderer.capabilities.getMaxAnisotropy()
          : 4,
        8
      );

      // Studio PBR Gold Materials
      var champagneGoldMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xE6BD63,
        metalness: 0.95,
        roughness: 0.16,
        clearcoat: 0.6,
        clearcoatRoughness: 0.10,
        envMapIntensity: 1.45
      });

      var accentGoldMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xD6A84C,
        metalness: 0.94,
        roughness: 0.24,
        clearcoat: 0.45,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.35
      });

      // Assemble Trophy Sculpture
      var rootGroup = new THREE.Group();
      var trophyGroup = new THREE.Group();

      var walnutTextures = createWalnutTextures(maxAniso);
      var velvetTextures = createVelvetTextures(maxAniso);
      var nameplateTextures = createNameplateTextures(maxAniso);

      var chaliceGroup = buildChaliceMesh(champagneGoldMaterial, accentGoldMaterial);
      var handlesGroup = buildTwinHandles(champagneGoldMaterial, accentGoldMaterial);
      var plinthGroup = buildPlinthAndNameplate(
        champagneGoldMaterial,
        accentGoldMaterial,
        walnutTextures,
        velvetTextures,
        nameplateTextures
      );

      trophyGroup.add(chaliceGroup, handlesGroup, plinthGroup);

      // Crowning 3D Star of Bethlehem Finial hovering gently above chalice rim
      var BASE_FINIAL_Y = 1.32;
      var finial = buildBethlehemFinial(champagneGoldMaterial, accentGoldMaterial);
      finial.group.position.y = BASE_FINIAL_Y;
      trophyGroup.add(finial.group);

      // Hero 3/4 gallery angle showing nameplate, twin handles, and 3D depth
      var HERO_YAW = -0.18;
      var HERO_PITCH = 0.08;
      trophyGroup.rotation.set(HERO_PITCH, HERO_YAW, 0);
      rootGroup.add(trophyGroup);

      // Soft radial ground contact shadow beneath walnut plinth
      var shadowTex = createContactShadowTexture();
      var shadowGeo = new THREE.PlaneGeometry(2.75, 2.75);
      var shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.90,
        depthWrite: false
      });
      var shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI * 0.5;
      shadowMesh.position.set(0.02, -1.56, 0);
      rootGroup.add(shadowMesh);

      // Ambient gold starlight motes & 75-piece celebration confetti physics pool
      var goldTex = createGoldStarMoteTexture();
      var motes = buildAmbientStarMotes(goldTex);
      rootGroup.add(motes.points);

      var confetti = buildConfettiPool(goldTex);
      rootGroup.add(confetti.group);

      scene.add(rootGroup);

      // Camera framing tuned so trophy + hovering star + shadow + bottom controls breathe cleanly
      var BASE_CAM_X = 0;
      var BASE_CAM_Y = 0.34;
      var BASE_CAM_Z = 6.45;
      var BASE_LOOK_AT_Y = -0.06;
      var BASE_FOV = 34;

      var motionQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
      var prefersReducedMotion = !!(motionQuery && motionQuery.matches);
      var userPaused = false;
      var isStageVisible = true;
      var isDocHidden = typeof document.hidden === 'boolean' ? document.hidden : false;
      var contextLost = false;
      var readyMarked = false;

      var yaw = HERO_YAW;
      var pitch = HERO_PITCH;
      var velYaw = 0;
      var velPitch = 0;

      var isPointerDown = false;
      var dragConfirmed = false;
      var activePointerId = null;
      var downX = 0;
      var downY = 0;
      var lastPointerX = 0;
      var lastPointerY = 0;
      var lastTapTime = 0;
      var lastTapX = 0;
      var lastTapY = 0;
      var lastCelebrateStamp = 0;

      var targetParallaxX = 0;
      var targetParallaxY = 0;
      var currentParallaxX = 0;
      var currentParallaxY = 0;

      var currentAspect = Math.max(initW / Math.max(initH, 1), 0.35);
      var currentCamZ = BASE_CAM_Z;

      var celebrateActive = false;
      var celebrateElapsed = 0;
      var celebrateDuration = 1.35;
      var celebrateStartYaw = HERO_YAW;
      var celebrateTargetYaw = HERO_YAW;
      var celebratePulse = 0;
      var celebrateHopY = 0;

      var animTime = 0;
      var lastTimestamp = 0;

      function computeResponsiveCamZ(baseZ, aspect) {
        return aspect < 1 ? clamp(baseZ / Math.pow(aspect, 0.56), baseZ, 9.8) : baseZ;
      }

      function updateCameraFraming(w, h) {
        currentAspect = Math.max(w / Math.max(h, 1), 0.35);
        camera.aspect = currentAspect;
        currentCamZ = computeResponsiveCamZ(BASE_CAM_Z, currentAspect);
        camera.fov = BASE_FOV;
        camera.position.set(BASE_CAM_X, BASE_CAM_Y, currentCamZ);
        camera.lookAt(0, BASE_LOOK_AT_Y, 0);
        camera.updateProjectionMatrix();
      }

      function applyTransforms(dt) {
        var ambientActive = !userPaused && !prefersReducedMotion;
        if (ambientActive) {
          animTime += dt;
        }

        // Joyful 360-degree victory spin during celebrate()
        if (celebrateActive && !isPointerDown && !prefersReducedMotion) {
          celebrateElapsed += dt;
          var p = clamp(celebrateElapsed / celebrateDuration, 0, 1);
          var easeQuint = p * p * p * (p * (p * 6 - 15) + 10);
          yaw = lerp(celebrateStartYaw, celebrateTargetYaw, easeQuint);
          pitch = lerp(pitch, HERO_PITCH, dt > 0 ? 1 - Math.exp(-6.5 * dt) : 1);
          celebratePulse = Math.sin(p * Math.PI);
          celebrateHopY = Math.sin(p * Math.PI) * 0.065;
          if (p >= 1) {
            celebrateActive = false;
            celebratePulse = 0;
            celebrateHopY = 0;
          }
        } else if (!isPointerDown) {
          celebratePulse = Math.max(0, celebratePulse - dt * 2.5);
          celebrateHopY = lerp(celebrateHopY, 0, dt > 0 ? 1 - Math.exp(-8 * dt) : 1);

          // Smooth 360° drag inertia
          yaw += velYaw * dt;
          pitch += velPitch * dt;

          var damp = Math.exp(-dt * 5.2);
          velYaw *= damp;
          velPitch *= damp;
          if (Math.abs(velYaw) < 0.0005) velYaw = 0;
          if (Math.abs(velPitch) < 0.0005) velPitch = 0;

          if (ambientActive && Math.abs(velYaw) < 0.05) {
            var pitchRelax = 1 - Math.exp(-dt * 0.75);
            pitch = lerp(pitch, HERO_PITCH, pitchRelax);
          }
        }

        pitch = clamp(pitch, -0.58, 0.78);

        var smooth = dt > 0 ? 1 - Math.exp(-dt * 8.5) : 1;
        currentParallaxX = lerp(currentParallaxX, targetParallaxX, smooth);
        currentParallaxY = lerp(currentParallaxY, targetParallaxY, smooth);

        // Subtle idle sculptural sway keeping the brushed-brass nameplate heroically legible
        var swayYaw = ambientActive ? Math.sin(animTime * 0.62) * 0.19 : 0;
        var swayRoll = ambientActive ? Math.cos(animTime * 0.48) * 0.014 : 0;
        var floatY = ambientActive ? Math.sin(animTime * 1.1) * 0.018 : 0;

        trophyGroup.position.y = celebrateHopY + floatY * 0.4;
        trophyGroup.rotation.set(
          pitch + currentParallaxY * 0.07,
          yaw + swayYaw + currentParallaxX * 0.14,
          swayRoll - currentParallaxX * 0.025
        );

        // Ground contact shadow stays anchored, subtly softening as trophy lifts on celebration
        var shadowLift = celebrateHopY / 0.065;
        var shadowScale = 1 + shadowLift * 0.04;
        shadowMesh.scale.set(shadowScale, shadowScale, 1);
        shadowMat.opacity = clamp(0.90 - shadowLift * 0.12, 0.72, 0.94);

        // Crowning Star of Bethlehem Finial hovers gently & rotates softly above cup rim
        var finialBob = ambientActive ? Math.sin(animTime * 1.55) * 0.036 : 0;
        finial.group.position.y = BASE_FINIAL_Y + finialBob + celebratePulse * 0.09;
        finial.group.rotation.y = (ambientActive ? Math.sin(animTime * 0.85) * 0.34 : 0) + celebratePulse * 0.65;
        finial.group.rotation.z = ambientActive ? Math.sin(animTime * 1.05) * 0.035 : 0;
        finial.group.scale.setScalar(1 + celebratePulse * 0.12);
        finial.starMaterial.emissiveIntensity =
          0.14 + celebratePulse * 0.42 + (ambientActive ? 0.06 * Math.sin(animTime * 2.2) : 0);

        // Subtle camera hover parallax
        camera.position.x = BASE_CAM_X + currentParallaxX * 0.13;
        camera.position.y = BASE_CAM_Y - currentParallaxY * 0.08;
        camera.position.z = currentCamZ;
        camera.lookAt(0, BASE_LOOK_AT_Y, 0);

        // Ambient starlight motes
        if (ambientActive || celebrateActive) {
          var posAttr = motes.points.geometry.attributes.position;
          var speedScale = 1.0 + celebratePulse * 0.85;
          for (var i = 0; i < motes.meta.length; i++) {
            var m = motes.meta[i];
            var ang = m.theta + animTime * m.speed * speedScale;
            var my = m.baseY + Math.sin(animTime * m.bobFreq + m.phase) * m.bobAmp;
            posAttr.setXYZ(i, Math.cos(ang) * m.radius, my, Math.sin(ang) * m.radius);
          }
          posAttr.needsUpdate = true;

          motes.points.material.opacity = clamp(
            motes.baseOpacity * (0.85 + 0.15 * Math.sin(animTime * 1.5) + celebratePulse * 0.25),
            0,
            1
          );
          motes.points.material.size = motes.baseSize * (1 + celebratePulse * 0.35);
        }

        // Update 3D physics confetti fountain if active
        if (!prefersReducedMotion && confetti.isActive()) {
          confetti.update(dt);
        }
      }

      function hasActiveMotion() {
        if (isPointerDown) return true;
        if (celebrateActive || celebratePulse > 0.002) return true;
        if (confetti.isActive()) return true;
        if (Math.abs(velYaw) > 0.002 || Math.abs(velPitch) > 0.002) return true;
        if (Math.abs(targetParallaxX - currentParallaxX) > 0.001) return true;
        if (Math.abs(targetParallaxY - currentParallaxY) > 0.001) return true;
        return false;
      }

      function renderOneFrame(dt) {
        if (isDestroyed || contextLost) return false;
        applyTransforms(dt);
        renderer.render(scene, camera);

        var gl = renderer.getContext();
        if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) {
          return false;
        }

        if (!readyMarked) {
          var programs = renderer.info && renderer.info.programs;
          if (programs && programs.length) {
            var hasRunnable = false;
            for (var pi = 0; pi < programs.length; pi++) {
              var diag = programs[pi] && programs[pi].diagnostics;
              if (!diag || diag.runnable !== false) {
                hasRunnable = true;
                break;
              }
            }
            if (!hasRunnable) return false;
          }

          if (gl && typeof gl.readPixels === 'function') {
            var dbW = gl.drawingBufferWidth || 0;
            var dbH = gl.drawingBufferHeight || 0;
            if (dbW > 8 && dbH > 8) {
              var sample = new Uint8Array(4 * 4 * 4);
              gl.readPixels(
                Math.floor(dbW * 0.5) - 2,
                Math.floor(dbH * 0.5) - 2,
                4,
                4,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                sample
              );
              var maxAlpha = 0;
              for (var si = 3; si < sample.length; si += 4) {
                if (sample[si] > maxAlpha) maxAlpha = sample[si];
              }
              if (maxAlpha === 0) return false;
            }
          }

          readyMarked = true;
          stage.classList.add(READY_CLASS);
        }
        return true;
      }

      function shouldLoop() {
        if (isDestroyed || contextLost || !isStageVisible || isDocHidden) return false;
        if (!prefersReducedMotion && !userPaused) return true;
        return hasActiveMotion();
      }

      function ensureLoop() {
        if (rafId || !shouldLoop()) return;
        lastTimestamp = 0;
        rafId = global.requestAnimationFrame(tick);
      }

      function stopLoop() {
        if (rafId) {
          global.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastTimestamp = 0;
      }

      function tick(timestamp) {
        rafId = 0;
        if (isDestroyed) return;

        var dt = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0.016;
        lastTimestamp = timestamp;

        renderOneFrame(dt);

        if (shouldLoop()) {
          rafId = global.requestAnimationFrame(tick);
        }
      }

      function triggerCelebration() {
        if (isDestroyed || contextLost) return false;

        var now = Date.now();
        if (now - lastCelebrateStamp < 180) return false;
        lastCelebrateStamp = now;

        if (prefersReducedMotion) {
          confetti.resetImmediate();
          celebrateActive = false;
          celebratePulse = 0;
          celebrateHopY = 0;
          yaw = HERO_YAW;
          pitch = HERO_PITCH;
          renderOneFrame(0);
          return true;
        }

        velYaw = 0;
        velPitch = 0;
        celebrateActive = true;
        celebrateElapsed = 0;
        celebrateStartYaw = yaw;
        celebrateTargetYaw = yaw + TAU;
        confetti.launch();

        if (typeof global.CustomEvent === 'function') {
          try {
            stage.dispatchEvent(new global.CustomEvent('trophy3d:celebrate'));
          } catch (_) {}
        }

        ensureLoop();
        return true;
      }

      // -----------------------------------------------------------------------
      // Pointer Interaction (360° Drag-to-Spin + Hover Parallax + Double-Tap)
      // -----------------------------------------------------------------------

      function onPointerDown(e) {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        isPointerDown = true;
        dragConfirmed = e.pointerType === 'mouse';
        activePointerId = e.pointerId;
        downX = e.clientX;
        downY = e.clientY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;

        if (dragConfirmed) {
          celebrateActive = false;
          velYaw = 0;
          velPitch = 0;
          canvas.style.cursor = 'grabbing';
          if (typeof canvas.setPointerCapture === 'function') {
            try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
          }
        }
        ensureLoop();
      }

      function onPointerMove(e) {
        var r = stage.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && e.pointerType === 'mouse') {
          var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
          var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
          targetParallaxX = clamp(nx, -1, 1);
          targetParallaxY = clamp(ny, -1, 1);
          if (!prefersReducedMotion) ensureLoop();
        }

        if (!isPointerDown || (activePointerId !== null && e.pointerId !== activePointerId)) {
          return;
        }

        if (!dragConfirmed) {
          var totalDx = Math.abs(e.clientX - downX);
          var totalDy = Math.abs(e.clientY - downY);
          if (totalDx < 6 && totalDy < 6) return;

          // Yield cleanly to vertical touch scrolling on mobile
          if (totalDy > totalDx * 1.15) {
            isPointerDown = false;
            activePointerId = null;
            return;
          }

          dragConfirmed = true;
          celebrateActive = false;
          velYaw = 0;
          velPitch = 0;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
          if (typeof canvas.setPointerCapture === 'function') {
            try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
          }
        }

        var dx = e.clientX - lastPointerX;
        var dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;

        var scaleFactor = 1 / Math.max(Math.min(r.width, r.height), 240);
        var dYaw = dx * scaleFactor * 3.5;
        var dPitch = dy * scaleFactor * 2.1;

        yaw += dYaw;
        pitch = clamp(pitch + dPitch, -0.58, 0.78);

        velYaw = clamp(dYaw * 55, -14, 14);
        velPitch = clamp(dPitch * 55, -10, 10);

        if (prefersReducedMotion) {
          renderOneFrame(0.016);
        } else {
          ensureLoop();
        }
      }

      function endPointerDrag(e) {
        if (!isPointerDown) return;
        if (activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) {
          return;
        }

        var movedDist = Math.hypot((e.clientX || downX) - downX, (e.clientY || downY) - downY);
        isPointerDown = false;
        dragConfirmed = false;
        canvas.style.cursor = 'grab';

        if (activePointerId !== null && typeof canvas.releasePointerCapture === 'function') {
          try { canvas.releasePointerCapture(activePointerId); } catch (_) {}
        }
        activePointerId = null;

        // Touch double-tap detection for mobile celebration burst
        if (e.pointerType !== 'mouse' && movedDist < 10) {
          var now = Date.now();
          var tapDist = Math.hypot((e.clientX || 0) - lastTapX, (e.clientY || 0) - lastTapY);
          if (now - lastTapTime < 340 && tapDist < 36) {
            lastTapTime = 0;
            triggerCelebration();
            return;
          }
          lastTapTime = now;
          lastTapX = e.clientX || 0;
          lastTapY = e.clientY || 0;
        }

        if (!prefersReducedMotion) {
          ensureLoop();
        }
      }

      function onDoubleClick() {
        triggerCelebration();
      }

      function onPointerLeave() {
        targetParallaxX = 0;
        targetParallaxY = 0;
        if (!prefersReducedMotion) ensureLoop();
      }

      canvas.addEventListener('pointerdown', onPointerDown, { passive: true });
      canvas.addEventListener('dblclick', onDoubleClick);
      global.addEventListener('pointermove', onPointerMove, { passive: true });
      global.addEventListener('pointerup', endPointerDrag, { passive: true });
      global.addEventListener('pointercancel', endPointerDrag, { passive: true });
      stage.addEventListener('pointerleave', onPointerLeave, { passive: true });

      // -----------------------------------------------------------------------
      // Resize, Visibility, Reduced-Motion & Context-Loss Observers
      // -----------------------------------------------------------------------

      function handleResize() {
        if (isDestroyed) return;
        var r = stage.getBoundingClientRect();
        var w = Math.max(Math.round(r.width), 1);
        var h = Math.max(Math.round(r.height), 1);
        renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        updateCameraFraming(w, h);
        renderOneFrame(0);
      }

      var resizeObserver = null;
      if (typeof global.ResizeObserver === 'function') {
        resizeObserver = new global.ResizeObserver(handleResize);
        resizeObserver.observe(stage);
      } else {
        global.addEventListener('resize', handleResize, { passive: true });
      }

      var intersectionObserver = null;
      if (typeof global.IntersectionObserver === 'function') {
        intersectionObserver = new global.IntersectionObserver(
          function (entries) {
            for (var i = 0; i < entries.length; i++) {
              if (entries[i].target === stage) {
                isStageVisible = entries[i].isIntersecting;
                if (isStageVisible) {
                  ensureLoop();
                } else {
                  stopLoop();
                }
              }
            }
          },
          { threshold: 0.02 }
        );
        intersectionObserver.observe(stage);
      }

      function onVisibilityChange() {
        isDocHidden = typeof document.hidden === 'boolean' ? document.hidden : false;
        if (isDocHidden) {
          stopLoop();
        } else {
          ensureLoop();
        }
      }
      document.addEventListener('visibilitychange', onVisibilityChange);

      function onReducedMotionChange(ev) {
        prefersReducedMotion = !!ev.matches;
        if (prefersReducedMotion) {
          stopLoop();
          celebrateActive = false;
          celebratePulse = 0;
          celebrateHopY = 0;
          confetti.resetImmediate();
          velYaw = 0;
          velPitch = 0;
          yaw = HERO_YAW;
          pitch = HERO_PITCH;
          renderOneFrame(0);
        } else {
          ensureLoop();
        }
      }
      if (motionQuery) {
        if (typeof motionQuery.addEventListener === 'function') {
          motionQuery.addEventListener('change', onReducedMotionChange);
        } else if (typeof motionQuery.addListener === 'function') {
          motionQuery.addListener(onReducedMotionChange);
        }
      }

      function onContextLost(e) {
        e.preventDefault();
        contextLost = true;
        readyMarked = false;
        stage.classList.remove(READY_CLASS);
        stopLoop();
      }

      function onContextRestored() {
        contextLost = false;
        if (envRT && typeof envRT.dispose === 'function') envRT.dispose();
        envRT = createStudioEnvironment(renderer);
        scene.environment = envRT.texture;
        renderOneFrame(0);
        ensureLoop();
      }
      canvas.addEventListener('webglcontextlost', onContextLost);
      canvas.addEventListener('webglcontextrestored', onContextRestored);

      // Mount canvas & verify runnable initial frame before marking .webgl-ready
      stage.appendChild(canvas);
      updateCameraFraming(initW, initH);

      var firstFrameOk = renderOneFrame(0);
      if (!firstFrameOk) {
        throw new Error('Initial WebGL trophy frame failed to render.');
      }

      if (!prefersReducedMotion && !userPaused) {
        ensureLoop();
      }

      // Public controller API
      var controller = {
        celebrate: function () {
          return triggerCelebration();
        },
        setPaused: function (paused) {
          userPaused = !!paused;
          if (userPaused) {
            if (!hasActiveMotion()) stopLoop();
          } else {
            ensureLoop();
          }
          return userPaused;
        },
        isPaused: function () {
          return userPaused || prefersReducedMotion;
        },
        isReady: function () {
          return readyMarked && !isDestroyed && !contextLost;
        },
        destroy: function () {
          if (isDestroyed) return;
          isDestroyed = true;
          stopLoop();
          stage.classList.remove(READY_CLASS);

          canvas.removeEventListener('pointerdown', onPointerDown);
          canvas.removeEventListener('dblclick', onDoubleClick);
          global.removeEventListener('pointermove', onPointerMove);
          global.removeEventListener('pointerup', endPointerDrag);
          global.removeEventListener('pointercancel', endPointerDrag);
          stage.removeEventListener('pointerleave', onPointerLeave);
          document.removeEventListener('visibilitychange', onVisibilityChange);
          canvas.removeEventListener('webglcontextlost', onContextLost);
          canvas.removeEventListener('webglcontextrestored', onContextRestored);

          if (resizeObserver) resizeObserver.disconnect();
          else global.removeEventListener('resize', handleResize);
          if (intersectionObserver) intersectionObserver.disconnect();
          if (motionQuery) {
            if (typeof motionQuery.removeEventListener === 'function') {
              motionQuery.removeEventListener('change', onReducedMotionChange);
            } else if (typeof motionQuery.removeListener === 'function') {
              motionQuery.removeListener(onReducedMotionChange);
            }
          }

          disposeSceneObjects(scene, [
            goldTex,
            shadowTex,
            walnutTextures.map,
            walnutTextures.roughnessMap,
            velvetTextures.map,
            velvetTextures.bumpMap,
            nameplateTextures.map,
            nameplateTextures.metalnessMap,
            nameplateTextures.roughnessMap,
            nameplateTextures.bumpMap
          ]);
          if (envRT) envRT.dispose();
          if (renderer) renderer.dispose();
          if (canvas.parentNode === stage) {
            stage.removeChild(canvas);
          }
          delete stage.__trophy3dInstance;
          if (activeController === controller) {
            activeController = null;
          }
        }
      };

      stage.__trophy3dInstance = controller;
      return controller;
    } catch (_) {
      try {
        if (rafId) global.cancelAnimationFrame(rafId);
        if (envRT) envRT.dispose();
        if (scene) disposeSceneObjects(scene);
        if (renderer) {
          var dom = renderer.domElement;
          if (dom && dom.parentNode === stage) {
            stage.removeChild(dom);
          }
          renderer.dispose();
        }
      } catch (__) {}
      stage.classList.remove(READY_CLASS);
      return null;
    }
  }

  var activeController = null;

  var api = {
    init: function (selectorOrEl) {
      var ctrl = initTrophy3DStage(selectorOrEl);
      if (ctrl) activeController = ctrl;
      return ctrl;
    },
    celebrate: function () {
      if (!activeController) api.init();
      return activeController ? activeController.celebrate() : false;
    },
    setPaused: function (paused) {
      if (activeController) return activeController.setPaused(paused);
      return false;
    },
    isPaused: function () {
      return activeController ? activeController.isPaused() : false;
    },
    isReady: function () {
      return activeController ? activeController.isReady() : false;
    },
    destroy: function () {
      if (activeController) {
        activeController.destroy();
        activeController = null;
      }
    }
  };

  global.Trophy3DStage = api;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        api.init();
      });
    } else {
      api.init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
