/**
 * Christmas Iron Chef 2026: The Apple Edition
 * Self-contained Three.js 3D Honeycrisp Hero Stage Module
 *
 * Requires classic global `THREE` UMD build (e.g. three@0.149.0 or three@0.128.0)
 * so the page runs seamlessly both online and via local `file://` openings.
 */
(function (global) {
  'use strict';

  var STAGE_SELECTOR = '#apple3dStage';
  var READY_CLASS = 'webgl-ready';
  var TAU = Math.PI * 2;

  // ---------------------------------------------------------------------------
  // Math & Seamless Procedural Noise Utilities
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
  // Procedural Textures (Honeycrisp Skin, Bark, Holly Leaf, Shadow, Motes)
  // ---------------------------------------------------------------------------

  function createHoneycrispTextures(maxAnisotropy) {
    var width = 1024;
    var height = 512;

    var colorCanvas = document.createElement('canvas');
    colorCanvas.width = width;
    colorCanvas.height = height;
    var colorCtx = colorCanvas.getContext('2d');
    var colorImg = colorCtx.createImageData(width, height);
    var cData = colorImg.data;

    var bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = width;
    bumpCanvas.height = height;
    var bumpCtx = bumpCanvas.getContext('2d');
    var bumpImg = bumpCtx.createImageData(width, height);
    var bData = bumpImg.data;

    var roughCanvas = document.createElement('canvas');
    roughCanvas.width = width;
    roughCanvas.height = height;
    var roughCtx = roughCanvas.getContext('2d');
    var roughImg = roughCtx.createImageData(width, height);
    var rData = roughImg.data;

    // Pre-generate seamless lenticel speckles wrapped across u in [0, 1)
    var rand = createSeededRandom(20261225);
    var lenticelCount = 720;
    var lenticels = [];
    for (var l = 0; l < lenticelCount; l++) {
      var lu = rand();
      // Concentrate mostly on cheeks/shoulders (v between 0.14 and 0.86)
      var lv = 0.12 + rand() * 0.76;
      lenticels.push({
        u: lu,
        v: lv,
        radiusU: (0.8 + rand() * 1.35) / width,
        radiusV: (0.8 + rand() * 1.45) / height,
        strength: 0.45 + rand() * 0.55
      });
    }

    // Build spatial hash rows for ultra-fast lenticel lookup
    var rowBuckets = new Array(height);
    for (var rb = 0; rb < height; rb++) {
      rowBuckets[rb] = [];
    }
    for (var k = 0; k < lenticels.length; k++) {
      var lt = lenticels[k];
      var minPy = Math.max(0, Math.floor((lt.v - lt.radiusV * 2.2) * height));
      var maxPy = Math.min(height - 1, Math.ceil((lt.v + lt.radiusV * 2.2) * height));
      for (var pyIdx = minPy; pyIdx <= maxPy; pyIdx++) {
        rowBuckets[pyIdx].push(lt);
      }
    }

    // Honeycrisp color anchors
    // Deep festive crimson-red (#B81422), dark wine cheek (#840915), warm scarlet (#D22933)
    // Honeycrisp golden-amber blush (#E9B352), warm russet cavity (#7A5631)
    for (var py = 0; py < height; py++) {
      // Canvas y=0 corresponds to texture top (v=1: stem cavity) when flipY=true
      var v = 1 - py / (height - 1);
      var rowBucket = rowBuckets[py];

      // Zones along profile arc-length
      var calyxRusset = 1 - smoothstep(0.03, 0.13, v);
      var stemRusset = smoothstep(0.87, 0.96, v);
      var cavityMask = Math.max(calyxRusset, stemRusset);

      var crownCollar = smoothstep(0.70, 0.87, v) * (1 - smoothstep(0.88, 0.96, v));
      var lowerCollar = smoothstep(0.09, 0.24, v) * (1 - smoothstep(0.26, 0.42, v));

      for (var px = 0; px < width; px++) {
        var u = px / width;
        var phi = u * TAU;
        var cx = Math.cos(phi);
        var sy = Math.sin(phi);

        // Seamless cylindrical coordinates
        var broadMottle = fbm3D(cx * 2.2 + 4.1, sy * 2.2 + 1.7, v * 3.1, 4);
        var fineMottle = fbm3D(cx * 6.5 - 2.3, sy * 6.5 + 5.2, v * 8.0, 3);
        var waxMicro = valueNoise3D(cx * 22.0 + 9.0, sy * 22.0 - 3.0, v * 28.0);

        // Vertical vascular striations (high angular frequency, stretched vertically)
        var streakBase = fbm3D(cx * 18.5 + 1.2, sy * 18.5 - 4.4, v * 2.1 + broadMottle * 0.45, 3);
        var fineStreak = valueNoise3D(cx * 42.0 - 3.1, sy * 42.0 + 2.7, v * 3.2);
        var striation = clamp((streakBase * 0.68 + fineStreak * 0.32 - 0.34) * 1.9, 0, 1);

        // Directional golden-amber Honeycrisp blush on upper side shoulder + crown streaks
        // Keep ~75% lush Christmas crimson (#B81422), with honeyed amber blush peaking across the upper crown
        var blushAngle = 0.5 + 0.5 * Math.cos(phi - 1.72);
        var blushNoise = fbm3D(cx * 2.6 + 11.4, sy * 2.6 - 7.1, v * 3.4, 3);
        var cheekGold = smoothstep(0.52, 0.90, blushAngle * 0.58 + blushNoise * 0.46) *
                        smoothstep(0.38, 0.82, v) * (1 - smoothstep(0.84, 0.93, v));

        var crownGoldStreaks = (crownCollar * 0.85 + lowerCollar * 0.28) *
                               smoothstep(0.34, 0.78, streakBase * 0.72 + broadMottle * 0.35);

        var goldMix = clamp(cheekGold * 0.62 + crownGoldStreaks * 0.66 - striation * 0.26, 0, 0.72);

        // Base festive Honeycrisp crimson (#B81422 = 184, 20, 34)
        var deepMix = smoothstep(0.22, 0.80, broadMottle * 0.65 + fineMottle * 0.35);
        var r = lerp(130, 184, deepMix);
        var g = lerp(8, 20, deepMix);
        var b = lerp(18, 34, deepMix);

        // Blend in vibrant crimson mid-tone & crisp red striations
        var redFlame = striation * (1 - goldMix * 0.65);
        r = lerp(r, 204, redFlame * 0.42);
        g = lerp(g, 24, redFlame * 0.30);
        b = lerp(b, 36, redFlame * 0.30);

        // Blend Honeycrisp golden-amber blush (#DE9E36 -> #EEBD58)
        var goldR = lerp(218, 238, fineMottle);
        var goldG = lerp(142, 188, broadMottle);
        var goldB = lerp(46, 82, fineMottle);
        r = lerp(r, goldR, goldMix);
        g = lerp(g, goldG, goldMix);
        b = lerp(b, goldB, goldMix);

        // Subtle warm Honeycrisp mottling flecks
        var fleck = smoothstep(0.68, 0.86, fineMottle) * (1 - cavityMask) * 0.16;
        r = lerp(r, 224, fleck);
        g = lerp(g, 162, fleck);
        b = lerp(b, 84, fleck);

        // Feathery russet inside stem cavity and bottom calyx
        if (cavityMask > 0.001) {
          var russetRay = smoothstep(0.32, 0.78, streakBase * 0.55 + fineMottle * 0.45);
          var russetBlend = clamp(cavityMask * (0.65 + 0.5 * russetRay), 0, 1);
          var rusR = lerp(104, 146, fineMottle);
          var rusG = lerp(74, 104, fineMottle);
          var rusB = lerp(42, 58, fineMottle);
          r = lerp(r, rusR, russetBlend);
          g = lerp(g, rusG, russetBlend);
          b = lerp(b, rusB, russetBlend);
        }

        // Crisp pale lenticel speckles
        var lenticelBump = 0;
        var lenticelStrength = 0;
        if (rowBucket.length > 0 && cavityMask < 0.55) {
          for (var li = 0; li < rowBucket.length; li++) {
            var sp = rowBucket[li];
            var du = Math.abs(u - sp.u);
            if (du > 0.5) du = 1 - du;
            if (du > sp.radiusU * 2.2) continue;
            var dv = Math.abs(v - sp.v);
            var distSq = (du / sp.radiusU) * (du / sp.radiusU) + (dv / sp.radiusV) * (dv / sp.radiusV);
            if (distSq < 1.8) {
              var core = Math.exp(-distSq * 2.1) * sp.strength * (1 - cavityMask);
              if (core > lenticelStrength) {
                lenticelStrength = core;
              }
              lenticelBump -= core * 0.35;
            }
          }
        }

        if (lenticelStrength > 0.01) {
          r = lerp(r, 234, lenticelStrength * 0.46);
          g = lerp(g, 198, lenticelStrength * 0.46);
          b = lerp(b, 134, lenticelStrength * 0.46);
        }

        var idx = (py * width + px) * 4;
        cData[idx] = clamp(Math.round(r), 0, 255);
        cData[idx + 1] = clamp(Math.round(g), 0, 255);
        cData[idx + 2] = clamp(Math.round(b), 0, 255);
        cData[idx + 3] = 255;

        // Bump height: soft skin micro-relief + striations + subtle lenticel dimples
        var bumpVal = 128 + (waxMicro - 0.5) * 28 + (striation - 0.5) * 16 +
                      (fineMottle - 0.5) * 18 + lenticelBump * 36 + cavityMask * (fineMottle - 0.5) * 32;
        var bByte = clamp(Math.round(bumpVal), 0, 255);
        bData[idx] = bByte;
        bData[idx + 1] = bByte;
        bData[idx + 2] = bByte;
        bData[idx + 3] = 255;

        // Roughness map (multiplied by material.roughness = 0.24):
        // Buffed skin ~205-240, russet cavity ~255
        var roughVal = 205 + waxMicro * 24 + lenticelStrength * 34 + cavityMask * 48;
        var rByte = clamp(Math.round(roughVal), 0, 255);
        rData[idx] = rByte;
        rData[idx + 1] = rByte;
        rData[idx + 2] = rByte;
        rData[idx + 3] = 255;
      }
    }

    colorCtx.putImageData(colorImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);
    roughCtx.putImageData(roughImg, 0, 0);

    var map = setSRGBTexture(new THREE.CanvasTexture(colorCanvas));
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.anisotropy = maxAnisotropy;
    map.needsUpdate = true;

    var bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.ClampToEdgeWrapping;
    bumpMap.anisotropy = maxAnisotropy;
    bumpMap.needsUpdate = true;

    var roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
    roughnessMap.anisotropy = maxAnisotropy;
    roughnessMap.needsUpdate = true;

    return { map: map, bumpMap: bumpMap, roughnessMap: roughnessMap };
  }

  function createBarkTextures(maxAnisotropy) {
    var size = 256;
    var colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    var cCtx = colorCanvas.getContext('2d');
    var cImg = cCtx.createImageData(size, size);

    var bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    var bCtx = bumpCanvas.getContext('2d');
    var bImg = bCtx.createImageData(size, size);

    for (var y = 0; y < size; y++) {
      var v = y / size;
      for (var x = 0; x < size; x++) {
        var u = x / size;
        var phi = u * TAU;
        var grain = fbm3D(Math.cos(phi) * 6.0, Math.sin(phi) * 6.0, v * 2.5, 4);
        var fiber = valueNoise3D(Math.cos(phi) * 18.0 + 3.0, Math.sin(phi) * 18.0, v * 6.0);
        var pithTop = smoothstep(0.92, 0.99, v);

        var r = lerp(66, 114, grain * 0.7 + fiber * 0.3);
        var g = lerp(42, 78, grain * 0.7 + fiber * 0.3);
        var b = lerp(25, 46, grain * 0.7 + fiber * 0.3);

        // Lighter warm pith ring toward snapped top of stem
        r = lerp(r, 158, pithTop * 0.65);
        g = lerp(g, 128, pithTop * 0.65);
        b = lerp(b, 86, pithTop * 0.65);

        var idx = (y * size + x) * 4;
        cImg.data[idx] = Math.round(r);
        cImg.data[idx + 1] = Math.round(g);
        cImg.data[idx + 2] = Math.round(b);
        cImg.data[idx + 3] = 255;

        var bump = clamp(Math.round(90 + grain * 100 + fiber * 55), 0, 255);
        bImg.data[idx] = bump;
        bImg.data[idx + 1] = bump;
        bImg.data[idx + 2] = bump;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    var map = setSRGBTexture(new THREE.CanvasTexture(colorCanvas));
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.anisotropy = maxAnisotropy;

    var bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.ClampToEdgeWrapping;
    bumpMap.anisotropy = maxAnisotropy;

    return { map: map, bumpMap: bumpMap };
  }

  function createLeafTextures(maxAnisotropy) {
    var size = 512;
    var cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    var cCtx = cCanvas.getContext('2d');

    var bCanvas = document.createElement('canvas');
    bCanvas.width = size;
    bCanvas.height = size;
    var bCtx = bCanvas.getContext('2d');

    // Rich holly emerald (#1B5E3B) base gradient
    var grad = cCtx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#164F31');
    grad.addColorStop(0.5, '#1B5E3B');
    grad.addColorStop(1, '#267349');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);

    // Subtle organic leaf cell mottling
    var rand = createSeededRandom(9941);
    for (var i = 0; i < 420; i++) {
      var mx = rand() * size;
      var my = rand() * size;
      var mr = 8 + rand() * 24;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(46, 130, 79, 0.045)' : 'rgba(13, 52, 31, 0.055)';
      cCtx.beginPath();
      cCtx.arc(mx, my, mr, 0, TAU);
      cCtx.fill();
    }

    // Bump base
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Central midrib vein (runs along x = 0..size at center y = size/2)
    function drawVein(ctx, x1, y1, cx1, cy1, x2, y2, widthPx, stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = widthPx;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx1, cy1, x2, y2);
      ctx.stroke();
    }

    // Main central vein
    drawVein(cCtx, 0, size * 0.5, size * 0.5, size * 0.5, size * 0.98, size * 0.5, 6.5, '#3E8D5B');
    drawVein(cCtx, 0, size * 0.5, size * 0.5, size * 0.5, size * 0.98, size * 0.5, 2.4, '#62AF78');
    drawVein(bCtx, 0, size * 0.5, size * 0.5, size * 0.5, size * 0.98, size * 0.5, 7, '#dcdcdc');

    // Pinnate lateral veins arcing gracefully from midrib to edge
    var pairs = 8;
    for (var p = 0; p < pairs; p++) {
      var t = 0.1 + (p / pairs) * 0.78;
      var sx = t * size;
      var sy = size * 0.5;
      var reachX = sx + size * (0.19 - t * 0.09);
      var reachSpan = size * (0.42 * Math.sin(Math.PI * (0.12 + t * 0.78)));
      var w = lerp(3.4, 1.3, t);

      for (var side = -1; side <= 1; side += 2) {
        var ey = sy + side * reachSpan;
        var ctrlX = sx + (reachX - sx) * 0.45;
        var ctrlY = sy + side * reachSpan * 0.62;
        drawVein(cCtx, sx, sy, ctrlX, ctrlY, reachX, ey, w, 'rgba(84, 158, 108, 0.55)');
        drawVein(bCtx, sx, sy, ctrlX, ctrlY, reachX, ey, w * 1.2, '#b4b4b4');
      }
    }

    var map = setSRGBTexture(new THREE.CanvasTexture(cCanvas));
    map.anisotropy = maxAnisotropy;
    map.needsUpdate = true;

    var bumpMap = new THREE.CanvasTexture(bCanvas);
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

    // Wide soft ambient penumbra fading cleanly to 0 well inside quad bounds
    var outerGrad = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, size * 0.40);
    outerGrad.addColorStop(0.0, 'rgba(30, 18, 18, 0.28)');
    outerGrad.addColorStop(0.35, 'rgba(34, 22, 20, 0.14)');
    outerGrad.addColorStop(0.70, 'rgba(38, 28, 26, 0.035)');
    outerGrad.addColorStop(1.0, 'rgba(38, 28, 26, 0.0)');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(0, 0, size, size);

    // Tight grounded umbra core right beneath the calyx base
    var innerGrad = ctx.createRadialGradient(cx, cy, size * 0.01, cx, cy, size * 0.17);
    innerGrad.addColorStop(0.0, 'rgba(20, 10, 10, 0.26)');
    innerGrad.addColorStop(0.55, 'rgba(24, 14, 13, 0.10)');
    innerGrad.addColorStop(1.0, 'rgba(24, 14, 13, 0.0)');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(0, 0, size, size);

    var tex = setSRGBTexture(new THREE.CanvasTexture(canvas));
    tex.needsUpdate = true;
    return tex;
  }

  function createGoldStarTexture() {
    var size = 128;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var c = size * 0.5;

    // Warm antique champagne-gold halo legible on snow-white studio backdrop
    var glow = ctx.createRadialGradient(c, c, 2, c, c, size * 0.46);
    glow.addColorStop(0.0, 'rgba(255, 240, 188, 0.98)');
    glow.addColorStop(0.28, 'rgba(218, 166, 58, 0.72)');
    glow.addColorStop(0.65, 'rgba(198, 142, 36, 0.22)');
    glow.addColorStop(1.0, 'rgba(198, 142, 36, 0.0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    // Crisp 4-point diamond star glint
    ctx.save();
    ctx.translate(c, c);
    ctx.fillStyle = 'rgba(214, 158, 44, 0.98)';
    ctx.beginPath();
    var outerR = size * 0.45;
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

    // Bright warm core spark
    ctx.fillStyle = 'rgba(255, 249, 224, 0.96)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.075, 0, TAU);
    ctx.fill();
    ctx.restore();

    var tex = setSRGBTexture(new THREE.CanvasTexture(canvas));
    tex.needsUpdate = true;
    return tex;
  }

  function createSnowMoteTexture() {
    var size = 64;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var c = size * 0.5;

    // Frosted cool-pearl halo so delicate snow particles stay crisp over snow-white
    var grad = ctx.createRadialGradient(c, c, 1, c, c, size * 0.45);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.32, 'rgba(176, 196, 218, 0.78)');
    grad.addColorStop(0.72, 'rgba(148, 170, 196, 0.24)');
    grad.addColorStop(1.0, 'rgba(148, 170, 196, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    var tex = setSRGBTexture(new THREE.CanvasTexture(canvas));
    tex.needsUpdate = true;
    return tex;
  }

  function createSnowflakeTexture() {
    var size = 96;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var c = size * 0.5;

    // Soft cool winter-ice aura so crisp crystal branches read cleanly on #FAF8F5
    var aura = ctx.createRadialGradient(c, c, 1, c, c, size * 0.46);
    aura.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    aura.addColorStop(0.30, 'rgba(182, 204, 228, 0.68)');
    aura.addColorStop(0.68, 'rgba(148, 174, 204, 0.20)');
    aura.addColorStop(1.0, 'rgba(148, 174, 204, 0.0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    // Delicate 6-point winter crystal geometry
    ctx.save();
    ctx.translate(c, c);
    ctx.strokeStyle = 'rgba(144, 172, 204, 0.92)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    var armLen = size * 0.36;
    for (var i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -armLen);
      ctx.moveTo(0, -armLen * 0.56);
      ctx.lineTo(-armLen * 0.24, -armLen * 0.76);
      ctx.moveTo(0, -armLen * 0.56);
      ctx.lineTo(armLen * 0.24, -armLen * 0.76);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();

    var tex = setSRGBTexture(new THREE.CanvasTexture(canvas));
    tex.needsUpdate = true;
    return tex;
  }

  // ---------------------------------------------------------------------------
  // High-Contrast Procedural Studio PMREM Environment
  // ---------------------------------------------------------------------------

  function createStudioEnvironment(renderer) {
    var envScene = new THREE.Scene();
    var disposables = [];

    // High-contrast dark-studio negative-fill dome punctuated by frosted softboxes.
    // Prevents clearcoat reflections from washing out rich crimson or reflecting sharp polygons.
    var domeCanvas = document.createElement('canvas');
    domeCanvas.width = 64;
    domeCanvas.height = 128;
    var dCtx = domeCanvas.getContext('2d');
    var domeGrad = dCtx.createLinearGradient(0, 0, 0, 128);
    domeGrad.addColorStop(0.0, '#D4D0CA');
    domeGrad.addColorStop(0.28, '#554A4A');
    domeGrad.addColorStop(0.56, '#281F20');
    domeGrad.addColorStop(0.84, '#362627');
    domeGrad.addColorStop(1.0, '#5A4A48');
    dCtx.fillStyle = domeGrad;
    dCtx.fillRect(0, 0, 64, 128);

    var domeTex = setSRGBTexture(new THREE.CanvasTexture(domeCanvas));
    var domeGeo = new THREE.SphereGeometry(26, 24, 16);
    var domeMat = new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    disposables.push(domeTex, domeGeo, domeMat);

    // Opaque feathered softbox map (avoids alpha-blending corruption in r128 RGBEEncoding PMREM)
    var softCanvas = document.createElement('canvas');
    softCanvas.width = 128;
    softCanvas.height = 128;
    var sCtx = softCanvas.getContext('2d');
    var sGrad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
    sGrad.addColorStop(0.0, '#FFFFFF');
    sGrad.addColorStop(0.45, '#DFDFDF');
    sGrad.addColorStop(0.78, '#463C3D');
    sGrad.addColorStop(1.0, '#281F20');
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

    // Overhead-left hero softbox (signature Apple-keynote catchlight)
    addStudioPanel(12.5, 8.8, [-7.2, 8.2, 8.8], [3.0, 2.96, 2.9]);
    // Crisp right-edge rim strip softbox
    addStudioPanel(2.6, 12.0, [9.2, 2.4, 6.2], [2.5, 2.48, 2.44]);
    // Warm golden Honeycrisp rim panel (back-right)
    addStudioPanel(9.5, 7.5, [7.2, 4.4, -9.2], [2.05, 1.52, 0.85]);
    // Soft crimson floor bounce (lower-right)
    addStudioPanel(12.0, 7.5, [4.5, -8.2, 4.8], [0.74, 0.14, 0.20]);
    // Subtle warm-neutral stage bounce card (gentle lift without grey blotch on belly)
    addStudioPanel(15.0, 15.0, [0, -11.5, 1.5], [0.42, 0.32, 0.32]);

    var pmrem = new THREE.PMREMGenerator(renderer);
    if (typeof pmrem.compileEquirectangularShader === 'function') {
      pmrem.compileEquirectangularShader();
    }
    var envRT = pmrem.fromScene(envScene, 0.035);

    for (var i = 0; i < disposables.length; i++) {
      disposables[i].dispose();
    }
    pmrem.dispose();

    return envRT;
  }

  // ---------------------------------------------------------------------------
  // Sculptural 3D Honeycrisp Geometry Builders
  // ---------------------------------------------------------------------------

  function buildAppleGeometry() {
    var radialSegments = 64;
    var profileSamples = 72;

    // True Honeycrisp apple profile: deep calyx indentation -> tapered lower cheek ->
    // proud upper shoulder -> gracefully funneled stem cavity
    var controlPoints = [
      new THREE.Vector2(0.000, -0.74),
      new THREE.Vector2(0.115, -0.76),
      new THREE.Vector2(0.245, -0.845),
      new THREE.Vector2(0.395, -0.885),
      new THREE.Vector2(0.585, -0.82),
      new THREE.Vector2(0.765, -0.635),
      new THREE.Vector2(0.895, -0.36),
      new THREE.Vector2(0.975, -0.05),
      new THREE.Vector2(1.022, 0.275),
      new THREE.Vector2(0.985, 0.56),
      new THREE.Vector2(0.855, 0.775),
      new THREE.Vector2(0.655, 0.895),
      new THREE.Vector2(0.435, 0.918),
      new THREE.Vector2(0.255, 0.825),
      new THREE.Vector2(0.135, 0.67),
      new THREE.Vector2(0.055, 0.545),
      new THREE.Vector2(0.000, 0.495)
    ];

    var spline = new THREE.SplineCurve(controlPoints);
    // Uniform arc-length sampling ensures UVs never stretch across tight curves
    var profile = spline.getSpacedPoints(profileSamples);
    // Lock exact polar endpoints to r = 0
    profile[0].x = 0;
    profile[profile.length - 1].x = 0;

    var geometry = new THREE.LatheGeometry(profile, radialSegments);
    var pos = geometry.attributes.position;
    var uv = geometry.attributes.uv;
    var rowCount = profile.length;

    // Deform vertices with 5-carpel organic lobes & subtle natural asymmetry
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var y = pos.getY(i);
      var z = pos.getZ(i);
      var r = Math.hypot(x, z);
      var phi = uv.getX(i) * TAU;

      var topWeight = smoothstep(0.32, 0.92, y) * smoothstep(0.06, 0.36, r);
      var botWeight = smoothstep(-0.22, -0.88, y) * smoothstep(0.06, 0.34, r);
      var radialFade = smoothstep(0.03, 0.30, r);

      var lobe5 = Math.cos(5 * phi + 0.38);
      var asym2 = Math.cos(2 * phi - 0.65);
      var asym3 = Math.sin(3 * phi + 1.05);

      var radialScale = 1.0 + radialFade * (
        0.026 * lobe5 * (0.42 + 0.58 * (topWeight + botWeight)) +
        0.021 * asym2 +
        0.013 * asym3
      );

      var yOffset =
        (0.042 * lobe5 + 0.018 * Math.sin(2 * phi + 0.4)) * topWeight -
        (0.030 * lobe5 + 0.014 * Math.cos(3 * phi - 0.5)) * botWeight;

      // Subtle natural lean toward the upper crown
      var crownLeanX = 0.024 * smoothstep(-0.35, 0.85, y);

      pos.setXYZ(i, x * radialScale + crownLeanX, y + yOffset, z * radialScale);
    }

    geometry.computeVertexNormals();

    // Weld seam normals (col 0 === col radialSegments) and polar normals so shading is seamless
    var norm = geometry.attributes.normal;
    var vA = new THREE.Vector3();
    var vB = new THREE.Vector3();

    for (var j = 0; j < rowCount; j++) {
      var idx0 = j;
      var idxN = radialSegments * rowCount + j;
      vA.fromBufferAttribute(norm, idx0);
      vB.fromBufferAttribute(norm, idxN);
      vA.add(vB).normalize();
      norm.setXYZ(idx0, vA.x, vA.y, vA.z);
      norm.setXYZ(idxN, vA.x, vA.y, vA.z);
    }

    // Smooth polar rows (j = 0 bottom calyx, j = rowCount - 1 top stem cavity)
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
    return {
      geometry: geometry,
      stemAnchor: new THREE.Vector3(0.024, 0.49, 0),
      calyxAnchor: new THREE.Vector3(0, -0.745, 0)
    };
  }

  function buildStemMesh(stemAnchor, barkTextures) {
    var stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(stemAnchor.x, stemAnchor.y - 0.04, stemAnchor.z),
      new THREE.Vector3(stemAnchor.x + 0.008, stemAnchor.y + 0.24, 0.012),
      new THREE.Vector3(stemAnchor.x + 0.048, stemAnchor.y + 0.54, -0.018),
      new THREE.Vector3(stemAnchor.x + 0.118, stemAnchor.y + 0.82, -0.048)
    ]);

    var tubularSegments = 28;
    var radialSegments = 14;
    var baseRadius = 0.045;
    var geometry = new THREE.TubeGeometry(stemCurve, tubularSegments, baseRadius, radialSegments, false);

    // Taper tube rings along curve length: thick socket, slender curved waist, flared cut tip
    var pos = geometry.attributes.position;
    var ringVerts = radialSegments + 1;
    var center = new THREE.Vector3();
    var v = new THREE.Vector3();

    for (var i = 0; i <= tubularSegments; i++) {
      var t = i / tubularSegments;
      stemCurve.getPointAt(t, center);
      // Taper curve: 1.15 at base -> 0.72 waist -> 1.18 flared abscission tip
      var taper = 0.72 + 0.43 * Math.pow(1 - t, 2.2) + 0.46 * Math.pow(t, 3.0);
      for (var j = 0; j < ringVerts; j++) {
        var idx = i * ringVerts + j;
        v.fromBufferAttribute(pos, idx);
        v.sub(center).multiplyScalar(taper).add(center);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    geometry.computeVertexNormals();

    var material = new THREE.MeshStandardMaterial({
      map: barkTextures.map,
      bumpMap: barkTextures.bumpMap,
      bumpScale: 0.012,
      roughness: 0.78,
      metalness: 0.02
    });

    var stemMesh = new THREE.Mesh(geometry, material);

    // Beveled wood pith cap closing the top cut tip cleanly
    var topPoint = stemCurve.getPointAt(1);
    var topTangent = stemCurve.getTangentAt(1);
    var capGeo = new THREE.CylinderGeometry(0.049, 0.052, 0.016, radialSegments);
    var capMat = new THREE.MeshStandardMaterial({
      color: 0x9b7e58,
      roughness: 0.85,
      metalness: 0.0
    });
    var capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.copy(topPoint);
    capMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), topTangent);

    var group = new THREE.Group();
    group.add(stemMesh, capMesh);
    return { group: group, curve: stemCurve };
  }

  function buildLeafMesh(stemCurve, leafTextures) {
    // Structured organic leaf grid so the central vein crease is crisp without triangulation kinks
    var uSteps = 28;
    var vSteps = 16;
    var cols = uSteps + 1;
    var rows = vSteps + 1;

    var positions = [];
    var uvs = [];
    var indices = [];

    for (var iu = 0; iu <= uSteps; iu++) {
      var u = iu / uSteps; // 0 = stem junction, 1 = leaf tip
      // Apple leaf silhouette width + subtle fine edge serration
      var bladeEnvelope = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.74)), 0.82);
      var serration = 1 + 0.045 * Math.sin(u * Math.PI * 18) * smoothstep(0.12, 0.85, u);
      var halfWidth = 0.28 * bladeEnvelope * serration;
      var length = 0.74;

      for (var iv = 0; iv <= vSteps; iv++) {
        var vNorm = (iv / vSteps) * 2 - 1; // -1 .. 1 across width
        var x = u * length;
        var z = vNorm * halfWidth;

        // Graceful 3D arch + midrib V-fold + subtle organic twist
        var archY = 0.16 * Math.sin(u * Math.PI * 0.82) - 0.13 * Math.pow(u, 2.2);
        var midribFold = 0.052 * Math.abs(vNorm) * (1 - 0.35 * u) * bladeEnvelope;
        var curlTwist = 0.095 * u * vNorm * bladeEnvelope;

        positions.push(x, archY + midribFold + curlTwist, z);
        uvs.push(u, iv / vSteps);
      }
    }

    for (var iu2 = 0; iu2 < uSteps; iu2++) {
      for (var iv2 = 0; iv2 < vSteps; iv2++) {
        var a = iu2 * rows + iv2;
        var b = (iu2 + 1) * rows + iv2;
        var c = (iu2 + 1) * rows + (iv2 + 1);
        var d = iu2 * rows + (iv2 + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();

    var material = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: leafTextures.map,
      bumpMap: leafTextures.bumpMap,
      bumpScale: 0.014,
      roughness: 0.34,
      metalness: 0.01,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.05,
      side: THREE.DoubleSide
    });

    var leafMesh = new THREE.Mesh(geometry, material);

    // Short slender petiole stalk linking stem to leaf blade
    var petioleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.045, -0.025, 0),
      new THREE.Vector3(-0.018, -0.008, 0),
      new THREE.Vector3(0.015, 0.004, 0)
    ]);
    var petioleGeo = new THREE.TubeGeometry(petioleCurve, 8, 0.013, 8, false);
    var petioleMat = new THREE.MeshStandardMaterial({
      color: 0x2f6338,
      roughness: 0.65,
      metalness: 0.0
    });
    var petioleMesh = new THREE.Mesh(petioleGeo, petioleMat);

    var leafGroup = new THREE.Group();
    leafGroup.add(petioleMesh, leafMesh);

    // Attach organically along the exposed upper stem above the apple shoulder crest
    var nodePoint = stemCurve.getPointAt(0.68);
    leafGroup.position.copy(nodePoint);
    leafGroup.position.x += 0.014;
    leafGroup.rotation.set(-0.20, -0.22, 0.14);

    return leafGroup;
  }

  function buildCalyxTufts(calyxAnchor) {
    var group = new THREE.Group();
    group.position.copy(calyxAnchor);
    group.position.y -= 0.005;

    var sepalShape = new THREE.Shape();
    sepalShape.moveTo(-0.024, 0);
    sepalShape.quadraticCurveTo(-0.018, 0.042, 0, 0.072);
    sepalShape.quadraticCurveTo(0.018, 0.042, 0.024, 0);
    sepalShape.closePath();

    var sepalGeo = new THREE.ShapeGeometry(sepalShape, 6);
    var sepalMat = new THREE.MeshStandardMaterial({
      color: 0x4b3522,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide
    });

    for (var i = 0; i < 5; i++) {
      var ang = (i / 5) * TAU + 0.2;
      var sepal = new THREE.Mesh(sepalGeo, sepalMat);
      sepal.position.set(Math.cos(ang) * 0.042, -0.012, Math.sin(ang) * 0.042);
      sepal.rotation.y = -ang + Math.PI * 0.5;
      sepal.rotation.x = 1.92;
      group.add(sepal);
    }

    return group;
  }

  function buildBethlehemHalo(goldMaterial) {
    var tiltGroup = new THREE.Group();
    // Inclined armillary tilt: upper-right foreground arc + lower-left background arc
    var BASE_TILT_X = -0.28;
    var BASE_TILT_Y = 0.06;
    var BASE_TILT_Z = 0.32;
    tiltGroup.rotation.set(BASE_TILT_X, BASE_TILT_Y, BASE_TILT_Z);

    var spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);

    var RING_RADIUS = 1.62;
    var RING_TUBE = 0.011;
    var ringGeo = new THREE.TorusGeometry(RING_RADIUS, RING_TUBE, 16, 144);
    var ringMesh = new THREE.Mesh(ringGeo, goldMaterial);
    ringMesh.rotation.x = Math.PI * 0.5;
    spinGroup.add(ringMesh);

    // Sculpted 3D 8-point Star of Bethlehem mounted along the orbital arc
    var STAR_ANGLE = 0.52;
    var starCarrier = new THREE.Group();
    starCarrier.position.set(
      Math.cos(STAR_ANGLE) * RING_RADIUS,
      0,
      Math.sin(STAR_ANGLE) * RING_RADIUS
    );
    spinGroup.add(starCarrier);

    // Tiny brushed-gold clasp sleeve seating the star cleanly onto the orbital wire
    var claspGeo = new THREE.CylinderGeometry(0.020, 0.020, 0.044, 14);
    var claspMesh = new THREE.Mesh(claspGeo, goldMaterial);
    claspMesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-Math.sin(STAR_ANGLE), 0, Math.cos(STAR_ANGLE))
    );
    starCarrier.add(claspMesh);

    var starPivot = new THREE.Group();
    starCarrier.add(starPivot);

    // 8-point Star of Bethlehem silhouette (long cardinal rays + elongated bottom ray + diagonal rays)
    var starShape = new THREE.Shape();
    var pointCount = 16;
    for (var i = 0; i < pointCount; i++) {
      var ang = Math.PI * 0.5 - (i / pointCount) * TAU;
      var rad;
      if (i % 2 === 1) {
        rad = 0.038;
      } else if (i === 8) {
        rad = 0.198; // Signature elongated Bethlehem downward ray
      } else if (i === 0) {
        rad = 0.168;
      } else if (i % 4 === 0) {
        rad = 0.148;
      } else {
        rad = 0.094;
      }
      var sx = Math.cos(ang) * rad;
      var sy = Math.sin(ang) * rad;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();

    var starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.005,
      bevelSegments: 3,
      curveSegments: 1
    });
    starGeo.translate(0, 0, -0.008);
    starGeo.computeVertexNormals();

    var starMaterial = goldMaterial.clone();
    starMaterial.emissive = new THREE.Color(0x52390b);
    starMaterial.emissiveIntensity = 0.14;

    var starMesh = new THREE.Mesh(starGeo, starMaterial);
    starPivot.add(starMesh);

    // Faceted champagne-gold center jewel cabochon
    var jewelGeo = new THREE.OctahedronGeometry(0.028, 0);
    var jewelMesh = new THREE.Mesh(jewelGeo, starMaterial);
    jewelMesh.scale.set(1, 1.15, 0.75);
    starMesh.add(jewelMesh);

    // Subtle micro-beads along opposing orbital arcs so counter-rotation stays legible
    var beadGeo = new THREE.SphereGeometry(0.022, 14, 10);
    var beadOffsets = [STAR_ANGLE + 2.15, STAR_ANGLE - 2.15];
    for (var bi = 0; bi < beadOffsets.length; bi++) {
      var bAng = beadOffsets[bi];
      var bead = new THREE.Mesh(beadGeo, goldMaterial);
      bead.position.set(
        Math.cos(bAng) * RING_RADIUS,
        0,
        Math.sin(bAng) * RING_RADIUS
      );
      spinGroup.add(bead);
    }

    return {
      tiltGroup: tiltGroup,
      spinGroup: spinGroup,
      starPivot: starPivot,
      starMesh: starMesh,
      starMaterial: starMaterial,
      baseTiltX: BASE_TILT_X,
      baseTiltY: BASE_TILT_Y,
      baseTiltZ: BASE_TILT_Z
    };
  }

  function buildChristmasBaubles(goldMaterial) {
    var group = new THREE.Group();

    function createSingleBauble(radius, bodyMaterial) {
      var bauble = new THREE.Group();

      var sphereGeo = new THREE.SphereGeometry(radius, 32, 24);
      var sphereMesh = new THREE.Mesh(sphereGeo, bodyMaterial);
      bauble.add(sphereMesh);

      var capGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.28, radius * 0.22, 16);
      var capMesh = new THREE.Mesh(capGeo, goldMaterial);
      capMesh.position.y = radius * 0.96;
      bauble.add(capMesh);

      var lipGeo = new THREE.TorusGeometry(radius * 0.25, radius * 0.032, 8, 20);
      var lipMesh = new THREE.Mesh(lipGeo, goldMaterial);
      lipMesh.rotation.x = Math.PI * 0.5;
      lipMesh.position.y = radius * 0.88;
      bauble.add(lipMesh);

      var loopGeo = new THREE.TorusGeometry(radius * 0.135, radius * 0.026, 8, 20);
      var loopMesh = new THREE.Mesh(loopGeo, goldMaterial);
      loopMesh.position.y = radius * 1.15;
      bauble.add(loopMesh);

      return bauble;
    }

    var rubyMat = new THREE.MeshPhysicalMaterial({
      color: 0x9c0c1b,
      roughness: 0.09,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.35
    });

    var pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6ebf2,
      roughness: 0.28,
      metalness: 0.16,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.25
    });

    var goldBaubleMat = goldMaterial.clone();
    goldBaubleMat.clearcoat = 0.52;
    goldBaubleMat.clearcoatRoughness = 0.12;

    var specs = [
      {
        radius: 0.135,
        material: rubyMat,
        orbitRadius: 1.52,
        baseAngle: 2.28,
        baseY: -0.24,
        orbitSpeed: 0.085,
        bobAmp: 0.055,
        bobFreq: 0.92,
        phase: 0.4,
        spinSpeed: 0.36,
        tiltAmp: 0.08
      },
      {
        radius: 0.118,
        material: pearlMat,
        orbitRadius: 1.80,
        baseAngle: 0.72,
        baseY: -0.48,
        orbitSpeed: -0.075,
        bobAmp: 0.055,
        bobFreq: 1.08,
        phase: 2.1,
        spinSpeed: -0.32,
        tiltAmp: 0.07
      },
      {
        radius: 0.125,
        material: goldBaubleMat,
        orbitRadius: 1.66,
        baseAngle: -2.08,
        baseY: 0.72,
        orbitSpeed: 0.068,
        bobAmp: 0.058,
        bobFreq: 0.84,
        phase: 4.0,
        spinSpeed: 0.28,
        tiltAmp: 0.065
      }
    ];

    var items = [];
    for (var i = 0; i < specs.length; i++) {
      var s = specs[i];
      var meshGroup = createSingleBauble(s.radius, s.material);
      meshGroup.position.set(
        Math.cos(s.baseAngle) * s.orbitRadius,
        s.baseY,
        Math.sin(s.baseAngle) * s.orbitRadius
      );
      group.add(meshGroup);
      items.push({
        group: meshGroup,
        orbitRadius: s.orbitRadius,
        baseAngle: s.baseAngle,
        baseY: s.baseY,
        orbitSpeed: s.orbitSpeed,
        bobAmp: s.bobAmp,
        bobFreq: s.bobFreq,
        phase: s.phase,
        spinSpeed: s.spinSpeed,
        tiltAmp: s.tiltAmp
      });
    }

    return {
      group: group,
      items: items
    };
  }

  function buildParticleSystem(goldTex, snowTex, crystalTex) {
    var group = new THREE.Group();
    var rand = createSeededRandom(12252026);

    function createMotes(count, tex, size, opacity, minRadius, maxRadius, ySpan, fallSpeed) {
      var positions = new Float32Array(count * 3);
      var meta = [];
      for (var i = 0; i < count; i++) {
        var theta = (i / count) * TAU + (rand() - 0.5) * 0.4;
        var radius = lerp(minRadius, maxRadius, rand());
        var y = (rand() - 0.5) * ySpan;
        positions[i * 3] = Math.cos(theta) * radius;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(theta) * radius;
        meta.push({
          theta: theta,
          radius: radius,
          baseY: y,
          ySpan: ySpan,
          speed: (0.045 + rand() * 0.055) * (rand() > 0.25 ? 1 : -1),
          bobAmp: 0.04 + rand() * 0.06,
          bobFreq: 0.5 + rand() * 0.65,
          fallSpeed: fallSpeed ? fallSpeed * (0.75 + rand() * 0.5) : 0,
          swayAmp: fallSpeed ? 0.04 + rand() * 0.06 : 0,
          phase: rand() * TAU
        });
      }

      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      var mat = new THREE.PointsMaterial({
        map: tex,
        size: size,
        transparent: true,
        opacity: opacity,
        depthWrite: false,
        blending: THREE.NormalBlending,
        sizeAttenuation: true
      });

      var points = new THREE.Points(geo, mat);
      return { points: points, meta: meta, baseOpacity: opacity, baseSize: size };
    }

    var goldMotes = createMotes(22, goldTex, 0.185, 0.88, 1.28, 2.06, 2.05, 0);
    var snowMotes = createMotes(24, snowTex, 0.085, 0.62, 1.22, 2.25, 2.30, 0.075);
    var snowCrystals = createMotes(14, crystalTex, 0.125, 0.76, 1.28, 2.18, 2.25, 0.095);

    group.add(goldMotes.points);
    group.add(snowMotes.points);
    group.add(snowCrystals.points);

    return {
      group: group,
      goldMotes: goldMotes,
      snowMotes: snowMotes,
      snowCrystals: snowCrystals
    };
  }

  // ---------------------------------------------------------------------------
  // Disposal & Lifecycle Helpers
  // ---------------------------------------------------------------------------

  function disposeSceneObjects(root, extraTextures) {
    if (root) {
      root.traverse(function (obj) {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
        }
        if (obj.material) {
          var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (var i = 0; i < mats.length; i++) {
            var mat = mats[i];
            if (mat.map) mat.map.dispose();
            if (mat.bumpMap) mat.bumpMap.dispose();
            if (mat.roughnessMap) mat.roughnessMap.dispose();
            if (typeof mat.dispose === 'function') mat.dispose();
          }
        }
      });
    }
    if (extraTextures) {
      for (var t = 0; t < extraTextures.length; t++) {
        if (extraTextures[t] && typeof extraTextures[t].dispose === 'function') {
          extraTextures[t].dispose();
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Main Stage Controller
  // ---------------------------------------------------------------------------

  function initApple3DStage(containerOverride) {
    if (typeof global.THREE === 'undefined') {
      return null;
    }

    var stage = typeof containerOverride === 'string'
      ? document.querySelector(containerOverride)
      : (containerOverride || document.querySelector(STAGE_SELECTOR));

    if (!stage) {
      return null;
    }

    if (stage.__apple3dInstance) {
      return stage.__apple3dInstance;
    }

    var THREE = global.THREE;
    var renderer = null;
    var envRT = null;
    var scene = null;
    var camera = null;
    var rafId = 0;
    var isDestroyed = false;

    try {
      // Ensure positioning context so absolute canvas never escapes static stage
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
      renderer.toneMappingExposure = 1.06;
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

      // Studio environment reflections
      envRT = createStudioEnvironment(renderer);
      scene.environment = envRT.texture;

      // Studio 3-point + hemisphere lighting tuned to preserve rich crimson saturation
      var hemiLight = new THREE.HemisphereLight(0xfffdf9, 0x3b2224, 0.36);
      scene.add(hemiLight);

      var keyLight = new THREE.DirectionalLight(0xfffbf2, 1.22);
      keyLight.position.set(-4.2, 5.4, 5.2);
      scene.add(keyLight);

      var rimLight = new THREE.DirectionalLight(0xffcf82, 0.92);
      rimLight.position.set(4.5, 3.0, -4.8);
      scene.add(rimLight);

      var fillLight = new THREE.DirectionalLight(0xf3f6fc, 0.26);
      fillLight.position.set(3.4, -1.8, 3.8);
      scene.add(fillLight);

      var maxAniso = Math.min(
        renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function'
          ? renderer.capabilities.getMaxAnisotropy()
          : 4,
        8
      );

      // Build Honeycrisp apple assembly + festive Christmas constellation
      var BASE_APPLE_Y = 0.06;
      var rootGroup = new THREE.Group();
      var appleGroup = new THREE.Group();
      // Signature hero tilt showing off golden crown blush, stem, and holly leaf
      var HERO_ROT_X = 0.14;
      var HERO_ROT_Y = -0.58;
      var HERO_ROT_Z = -0.04;

      var appleData = buildAppleGeometry();
      var skinTextures = createHoneycrispTextures(maxAniso);
      var appleMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: skinTextures.map,
        bumpMap: skinTextures.bumpMap,
        bumpScale: 0.0085,
        roughnessMap: skinTextures.roughnessMap,
        roughness: 0.24,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.96
      });
      var appleMesh = new THREE.Mesh(appleData.geometry, appleMaterial);

      var barkTextures = createBarkTextures(maxAniso);
      var stemResult = buildStemMesh(appleData.stemAnchor, barkTextures);
      var leafTextures = createLeafTextures(maxAniso);
      var leafGroup = buildLeafMesh(stemResult.curve, leafTextures);
      var calyxGroup = buildCalyxTufts(appleData.calyxAnchor);

      appleGroup.add(appleMesh, stemResult.group, leafGroup, calyxGroup);
      appleGroup.position.y = BASE_APPLE_Y;
      appleGroup.rotation.set(HERO_ROT_X, HERO_ROT_Y, HERO_ROT_Z);
      rootGroup.add(appleGroup);

      // Brushed champagne-gold material shared by halo ring, Bethlehem star & ornament caps
      var brushedGoldMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xe4ba63,
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.48,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.35
      });

      // Sculpted brushed-gold Bethlehem Star halo & counter-rotating orbital ring
      var halo = buildBethlehemHalo(brushedGoldMaterial);
      halo.tiltGroup.position.y = BASE_APPLE_Y;
      rootGroup.add(halo.tiltGroup);

      // 3 floating glossy/frosted Christmas mini-baubles at varied parallax depths
      var baubles = buildChristmasBaubles(brushedGoldMaterial);
      baubles.group.position.y = BASE_APPLE_Y;
      rootGroup.add(baubles.group);

      // Ground contact shadow plane (elevated cleanly with apple above bottom stage controls)
      var shadowTex = createContactShadowTexture();
      var shadowGeo = new THREE.PlaneGeometry(2.25, 2.25);
      var shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      });
      var shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI * 0.5;
      shadowMesh.position.set(0.02, -1.04, 0);
      rootGroup.add(shadowMesh);

      // Restrained floating winter gold-star motes & crisp 3D snowfall sparkles
      var goldTex = createGoldStarTexture();
      var snowTex = createSnowMoteTexture();
      var snowCrystalTex = createSnowflakeTexture();
      var particles = buildParticleSystem(goldTex, snowTex, snowCrystalTex);
      particles.group.position.y = BASE_APPLE_Y * 0.5;
      rootGroup.add(particles.group);

      scene.add(rootGroup);

      // Interactive 3D camera presets
      var PRESET_NAMES = ['hero', 'crown', 'orbit', 'celebrate'];
      var PRESETS = {
        hero: {
          camX: 0,
          camY: 0.10,
          camZ: 6.30,
          lookAtY: -0.06,
          fov: 36,
          pitch: HERO_ROT_X,
          yaw: HERO_ROT_Y,
          idleSpin: 0.22
        },
        crown: {
          camX: 0.16,
          camY: 0.90,
          camZ: 3.85,
          lookAtY: 0.36,
          fov: 30,
          pitch: 0.72,
          yaw: -0.68,
          idleSpin: 0.11
        },
        orbit: {
          camX: -0.42,
          camY: 0.50,
          camZ: 7.35,
          lookAtY: 0.02,
          fov: 38,
          pitch: 0.22,
          yaw: -0.95,
          idleSpin: 0.24
        },
        celebrate: {
          camX: 0,
          camY: 0.14,
          camZ: 6.15,
          lookAtY: -0.05,
          fov: 35.5,
          pitch: HERO_ROT_X,
          yaw: HERO_ROT_Y,
          idleSpin: 0.24
        }
      };

      // Motion & interaction state
      var motionQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
      var prefersReducedMotion = !!(motionQuery && motionQuery.matches);
      var userPaused = false;
      var isStageVisible = true;
      var isDocHidden = typeof document.hidden === 'boolean' ? document.hidden : false;
      var contextLost = false;
      var readyMarked = false;

      var yaw = HERO_ROT_Y;
      var pitch = HERO_ROT_X;
      var velYaw = 0;
      var velPitch = 0;

      var isPointerDown = false;
      var dragConfirmed = false;
      var activePointerId = null;
      var downX = 0;
      var downY = 0;
      var lastPointerX = 0;
      var lastPointerY = 0;

      var targetParallaxX = 0;
      var targetParallaxY = 0;
      var currentParallaxX = 0;
      var currentParallaxY = 0;

      var targetScrollProgress = 0;
      var currentScrollProgress = 0;
      var currentAspect = Math.max(initW / Math.max(initH, 1), 0.35);

      var activePresetName = 'hero';
      var activePreset = PRESETS.hero;
      var presetRotActive = false;
      var targetYaw = HERO_ROT_Y;
      var targetPitch = HERO_ROT_X;

      var targetCamX = PRESETS.hero.camX;
      var targetCamY = PRESETS.hero.camY;
      var targetCamZ = PRESETS.hero.camZ;
      var targetLookAtY = PRESETS.hero.lookAtY;
      var targetFov = PRESETS.hero.fov;

      var currentCamX = targetCamX;
      var currentCamY = targetCamY;
      var currentCamZ = targetCamZ;
      var currentLookAtY = targetLookAtY;
      var currentFov = targetFov;

      var celebrateActive = false;
      var celebrateElapsed = 0;
      var celebrateDuration = 1.25;
      var celebrateStartYaw = HERO_ROT_Y;
      var celebrateTargetYaw = HERO_ROT_Y;
      var celebratePulse = 0;
      var celebrateHopY = 0;

      var haloAngle = 0;
      var starWorldLookTarget = new THREE.Vector3();
      var animTime = 0;
      var lastTimestamp = 0;

      function computeResponsiveCamZ(baseZ, aspect) {
        return aspect < 1 ? clamp(baseZ / Math.pow(aspect, 0.56), baseZ, 9.2) : baseZ;
      }

      function shortestAngleDelta(from, to) {
        var diff = (to - from) % TAU;
        if (diff > Math.PI) diff -= TAU;
        if (diff < -Math.PI) diff += TAU;
        return diff;
      }

      function syncPresetCameraTargets() {
        targetCamX = activePreset.camX;
        targetCamY = activePreset.camY;
        targetCamZ = computeResponsiveCamZ(activePreset.camZ, currentAspect);
        targetLookAtY = activePreset.lookAtY;
        targetFov = activePreset.fov;
      }

      function isCameraInterpolating() {
        return Math.abs(targetCamX - currentCamX) > 0.002 ||
          Math.abs(targetCamY - currentCamY) > 0.002 ||
          Math.abs(targetCamZ - currentCamZ) > 0.002 ||
          Math.abs(targetLookAtY - currentLookAtY) > 0.002 ||
          Math.abs(targetFov - currentFov) > 0.02;
      }

      function updateCameraFraming(w, h) {
        currentAspect = Math.max(w / Math.max(h, 1), 0.35);
        camera.aspect = currentAspect;
        syncPresetCameraTargets();
        if (!readyMarked || !isCameraInterpolating()) {
          currentCamX = targetCamX;
          currentCamY = targetCamY;
          currentCamZ = targetCamZ;
          currentLookAtY = targetLookAtY;
          currentFov = targetFov;
        }
        camera.fov = currentFov;
        camera.position.set(currentCamX, currentCamY, currentCamZ);
        camera.lookAt(0, currentLookAtY, 0);
        camera.updateProjectionMatrix();
      }

      function updateScrollProgress() {
        var r = stage.getBoundingClientRect();
        var vh = global.innerHeight || document.documentElement.clientHeight || 800;
        var centerOffset = (r.top + r.height * 0.5 - vh * 0.5) / Math.max(vh, 1);
        targetScrollProgress = clamp(-centerOffset, -1, 1);
      }

      function applyTransforms(dt) {
        var ambientActive = !userPaused && !prefersReducedMotion;

        if (ambientActive) {
          animTime += dt;
        }

        // Smooth camera & FOV interpolation (~1.1s exponential ease-out)
        var camEase = dt > 0 ? 1 - Math.exp(-5.5 * dt) : 0;
        if (camEase > 0) {
          currentCamX = lerp(currentCamX, targetCamX, camEase);
          currentCamY = lerp(currentCamY, targetCamY, camEase);
          currentCamZ = lerp(currentCamZ, targetCamZ, camEase);
          currentLookAtY = lerp(currentLookAtY, targetLookAtY, camEase);
          var prevFov = currentFov;
          currentFov = lerp(currentFov, targetFov, camEase);
          if (Math.abs(currentFov - prevFov) > 0.001) {
            camera.fov = currentFov;
            camera.updateProjectionMatrix();
          }
        }

        // Celebrate 360-degree flourish spin + sparkle pulse
        if (celebrateActive && !isPointerDown && !prefersReducedMotion) {
          celebrateElapsed += dt;
          var p = clamp(celebrateElapsed / celebrateDuration, 0, 1);
          var easeQuint = p * p * p * (p * (p * 6 - 15) + 10);
          yaw = lerp(celebrateStartYaw, celebrateTargetYaw, easeQuint);
          pitch = lerp(pitch, targetPitch, camEase);
          celebratePulse = Math.sin(p * Math.PI);
          celebrateHopY = Math.sin(p * Math.PI) * 0.085;
          if (p >= 1) {
            celebrateActive = false;
            celebratePulse = 0;
            celebrateHopY = 0;
          }
        } else if (!isPointerDown) {
          celebratePulse = Math.max(0, celebratePulse - dt * 2.5);
          celebrateHopY = lerp(celebrateHopY, 0, dt > 0 ? 1 - Math.exp(-8 * dt) : 1);

          if (presetRotActive && dt > 0) {
            yaw = lerp(yaw, targetYaw, camEase);
            pitch = lerp(pitch, targetPitch, camEase);
            if (Math.abs(targetYaw - yaw) < 0.004 && Math.abs(targetPitch - pitch) < 0.004) {
              yaw = targetYaw;
              pitch = targetPitch;
              presetRotActive = false;
            }
          } else {
            // Smooth pointer inertia & idle spin
            yaw += velYaw * dt;
            pitch += velPitch * dt;

            var damp = Math.exp(-dt * 5.2);
            velYaw *= damp;
            velPitch *= damp;

            if (Math.abs(velYaw) < 0.0005) velYaw = 0;
            if (Math.abs(velPitch) < 0.0005) velPitch = 0;

            if (ambientActive && Math.abs(velYaw) < 0.08) {
              yaw += dt * activePreset.idleSpin;
              var pitchRelax = 1 - Math.exp(-dt * 0.65);
              pitch = lerp(pitch, activePreset.pitch, pitchRelax);
            }
          }
        }

        pitch = clamp(pitch, -0.95, 0.95);

        var smooth = 1 - Math.exp(-dt * 8.5);
        currentParallaxX = lerp(currentParallaxX, targetParallaxX, smooth);
        currentParallaxY = lerp(currentParallaxY, targetParallaxY, smooth);
        currentScrollProgress = lerp(currentScrollProgress, targetScrollProgress, smooth);

        // Sculptural vertical float & shadow breath (elevated at BASE_APPLE_Y = +0.06)
        var floatY = ambientActive ? Math.sin(animTime * 1.15) * 0.042 : 0;
        var scrollTiltX = prefersReducedMotion ? 0 : currentScrollProgress * 0.14;
        var scrollScale = prefersReducedMotion ? 1 : 1 - Math.max(0, currentScrollProgress) * 0.06;

        appleGroup.position.y = BASE_APPLE_Y + floatY + celebrateHopY;
        appleGroup.rotation.set(
          pitch + currentParallaxY * 0.09 + scrollTiltX,
          yaw + currentParallaxX * 0.12,
          HERO_ROT_Z - currentParallaxX * 0.03
        );
        rootGroup.scale.setScalar(scrollScale);

        // Shadow reacts gently to float + celebrate hop height
        var liftNorm = (floatY + celebrateHopY) / 0.042;
        var shadowScale = 1 + liftNorm * 0.025;
        shadowMesh.scale.set(shadowScale, shadowScale, 1);
        shadowMat.opacity = clamp(0.84 - liftNorm * 0.07, 0.68, 0.92);

        // Subtle camera parallax drift layered over active preset camera
        camera.position.x = currentCamX + currentParallaxX * 0.11;
        camera.position.y = currentCamY - currentParallaxY * 0.07;
        camera.position.z = currentCamZ;
        camera.lookAt(0, currentLookAtY, 0);

        // Counter-rotate champagne-gold Bethlehem halo ring & animate 8-point star
        if (ambientActive || celebrateActive) {
          haloAngle -= dt * (0.28 + celebratePulse * 1.15);
        }
        halo.tiltGroup.position.y = BASE_APPLE_Y + floatY * 0.45;
        halo.tiltGroup.rotation.set(
          halo.baseTiltX + (ambientActive ? Math.sin(animTime * 0.55) * 0.035 : 0) - currentParallaxY * 0.04,
          halo.baseTiltY + currentParallaxX * 0.05,
          halo.baseTiltZ + (ambientActive ? Math.cos(animTime * 0.45) * 0.03 : 0)
        );
        halo.spinGroup.rotation.y = haloAngle;
        halo.starMesh.scale.setScalar(1 + celebratePulse * 0.16);
        halo.starMaterial.emissiveIntensity =
          0.14 + celebratePulse * 0.42 + (ambientActive ? 0.05 * Math.sin(animTime * 2.2) : 0);

        // Floating glossy/frosted mini Christmas baubles with independent sinusoidal buoyancy
        baubles.group.position.y = BASE_APPLE_Y;
        for (var bi = 0; bi < baubles.items.length; bi++) {
          var b = baubles.items[bi];
          var bAng = b.baseAngle + (ambientActive ? animTime * b.orbitSpeed : 0);
          var bY = b.baseY + (ambientActive ? Math.sin(animTime * b.bobFreq + b.phase) * b.bobAmp : 0);
          b.group.position.set(
            Math.cos(bAng) * b.orbitRadius,
            bY,
            Math.sin(bAng) * b.orbitRadius
          );
          if (ambientActive) {
            b.group.rotation.y = animTime * b.spinSpeed;
            b.group.rotation.z = Math.sin(animTime * 1.1 + b.phase) * b.tiltAmp;
            b.group.rotation.x = Math.cos(animTime * 0.9 + b.phase) * b.tiltAmp * 0.65;
          }
        }

        // Update world matrices so Bethlehem star faces camera accurately on every frame
        rootGroup.updateMatrixWorld(true);
        starWorldLookTarget.copy(camera.position);
        halo.starPivot.lookAt(starWorldLookTarget);
        if (ambientActive) {
          halo.starMesh.rotation.set(
            Math.cos(animTime * 0.95) * 0.09,
            Math.sin(animTime * 1.25) * 0.22,
            Math.sin(animTime * 0.6) * 0.05
          );
        } else {
          halo.starMesh.rotation.set(0.06, -0.14, 0);
        }

        // Orbit winter gold starlight motes & crisp 3D snowfall sparkles
        if (ambientActive || celebrateActive) {
          animateParticleSet(particles.goldMotes, animTime, 1.0 + celebratePulse * 0.85);
          animateParticleSet(particles.snowMotes, animTime, 0.75);
          animateParticleSet(particles.snowCrystals, animTime, 0.85);

          var goldPulse = 0.86 + 0.14 * Math.sin(animTime * 1.4) + celebratePulse * 0.25;
          particles.goldMotes.points.material.opacity = clamp(
            particles.goldMotes.baseOpacity * goldPulse,
            0,
            1
          );
          particles.goldMotes.points.material.size =
            particles.goldMotes.baseSize * (1 + celebratePulse * 0.42);
          particles.snowCrystals.points.material.size =
            particles.snowCrystals.baseSize * (1 + celebratePulse * 0.30);
          particles.snowCrystals.points.material.opacity = clamp(
            particles.snowCrystals.baseOpacity * (0.9 + 0.1 * Math.sin(animTime * 1.8) + celebratePulse * 0.24),
            0,
            1
          );
        }
      }

      function animateParticleSet(setObj, t, speedScale) {
        var posAttr = setObj.points.geometry.attributes.position;
        var meta = setObj.meta;
        for (var i = 0; i < meta.length; i++) {
          var m = meta[i];
          if (m.fallSpeed > 0) {
            var halfSpan = m.ySpan * 0.5;
            var rawY = m.baseY - t * m.fallSpeed;
            var wrappedY = (((rawY + halfSpan) % m.ySpan) + m.ySpan) % m.ySpan - halfSpan;
            var swayAng = m.theta + t * m.speed * speedScale * 0.45 + Math.sin(t * m.bobFreq + m.phase) * m.swayAmp;
            posAttr.setXYZ(i, Math.cos(swayAng) * m.radius, wrappedY, Math.sin(swayAng) * m.radius);
          } else {
            var ang = m.theta + t * m.speed * speedScale;
            var y = m.baseY + Math.sin(t * m.bobFreq + m.phase) * m.bobAmp;
            posAttr.setXYZ(i, Math.cos(ang) * m.radius, y, Math.sin(ang) * m.radius);
          }
        }
        posAttr.needsUpdate = true;
      }

      function hasActiveMotion() {
        if (isPointerDown) return true;
        if (presetRotActive || celebrateActive || celebratePulse > 0.002) return true;
        if (Math.abs(velYaw) > 0.002 || Math.abs(velPitch) > 0.002) return true;
        if (isCameraInterpolating()) return true;
        if (Math.abs(targetParallaxX - currentParallaxX) > 0.001) return true;
        if (Math.abs(targetParallaxY - currentParallaxY) > 0.001) return true;
        if (Math.abs(targetScrollProgress - currentScrollProgress) > 0.001) return true;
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

      // -----------------------------------------------------------------------
      // Pointer Interaction (360° Drag-to-Spin + Hover Parallax, Touch-Scroll Safe)
      // -----------------------------------------------------------------------

      function yieldPresetsToManualDrag() {
        presetRotActive = false;
        celebrateActive = false;
        celebratePulse = 0;
        celebrateHopY = 0;
      }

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
          yieldPresetsToManualDrag();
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

          // Yield cleanly to vertical touch scrolling
          if (totalDy > totalDx * 1.15) {
            isPointerDown = false;
            activePointerId = null;
            return;
          }

          dragConfirmed = true;
          yieldPresetsToManualDrag();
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
        var dYaw = dx * scaleFactor * 3.4;
        var dPitch = dy * scaleFactor * 2.4;

        yaw += dYaw;
        pitch = clamp(pitch + dPitch, -0.95, 0.95);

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
        isPointerDown = false;
        dragConfirmed = false;
        canvas.style.cursor = 'grab';
        if (activePointerId !== null && typeof canvas.releasePointerCapture === 'function') {
          try { canvas.releasePointerCapture(activePointerId); } catch (_) {}
        }
        activePointerId = null;
        if (!prefersReducedMotion) {
          ensureLoop();
        }
      }

      function onPointerLeave() {
        targetParallaxX = 0;
        targetParallaxY = 0;
        if (!prefersReducedMotion) ensureLoop();
      }

      canvas.addEventListener('pointerdown', onPointerDown, { passive: true });
      global.addEventListener('pointermove', onPointerMove, { passive: true });
      global.addEventListener('pointerup', endPointerDrag, { passive: true });
      global.addEventListener('pointercancel', endPointerDrag, { passive: true });
      stage.addEventListener('pointerleave', onPointerLeave, { passive: true });

      // -----------------------------------------------------------------------
      // Resize, Scroll, Visibility, Reduced-Motion & Context-Loss Observers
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

      function onScroll() {
        updateScrollProgress();
        if (!prefersReducedMotion) ensureLoop();
      }
      global.addEventListener('scroll', onScroll, { passive: true });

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
          yieldPresetsToManualDrag();
          velYaw = 0;
          velPitch = 0;
          currentCamX = targetCamX;
          currentCamY = targetCamY;
          currentCamZ = targetCamZ;
          currentLookAtY = targetLookAtY;
          currentFov = targetFov;
          camera.fov = currentFov;
          camera.updateProjectionMatrix();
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

      // Attach canvas & render initial frame before marking .webgl-ready
      stage.appendChild(canvas);
      updateCameraFraming(initW, initH);
      updateScrollProgress();
      currentScrollProgress = targetScrollProgress;

      var firstFrameOk = renderOneFrame(0);
      if (!firstFrameOk) {
        throw new Error('Initial WebGL frame failed to render.');
      }

      if (!prefersReducedMotion && !userPaused) {
        ensureLoop();
      }

      function applyPreset(name) {
        if (isDestroyed || !name) return null;
        var key = String(name).trim().toLowerCase();
        var preset = PRESETS[key];
        if (!preset) return null;

        activePresetName = key;
        activePreset = preset;
        syncPresetCameraTargets();

        velYaw = 0;
        velPitch = 0;

        if (typeof global.CustomEvent === 'function') {
          try {
            stage.dispatchEvent(new global.CustomEvent('apple3d:presetchange', {
              detail: { preset: key }
            }));
          } catch (_) {}
        }

        if (prefersReducedMotion) {
          presetRotActive = false;
          celebrateActive = false;
          celebratePulse = 0;
          celebrateHopY = 0;
          currentCamX = targetCamX;
          currentCamY = targetCamY;
          currentCamZ = targetCamZ;
          currentLookAtY = targetLookAtY;
          currentFov = targetFov;
          camera.fov = currentFov;
          camera.updateProjectionMatrix();
          yaw = preset.yaw;
          pitch = preset.pitch;
          renderOneFrame(0);
          return key;
        }

        if (key === 'celebrate') {
          presetRotActive = false;
          celebrateActive = true;
          celebrateElapsed = 0;
          celebrateStartYaw = yaw;
          celebrateTargetYaw = yaw + TAU;
          targetPitch = preset.pitch;
        } else {
          celebrateActive = false;
          celebratePulse = 0;
          celebrateHopY = 0;
          presetRotActive = true;
          targetYaw = yaw + shortestAngleDelta(yaw, preset.yaw);
          targetPitch = preset.pitch;
        }

        ensureLoop();
        return key;
      }

      // Public control API
      var controller = {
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
        setPreset: function (name) {
          return applyPreset(name);
        },
        getPreset: function () {
          return activePresetName;
        },
        getPresets: function () {
          return PRESET_NAMES.slice();
        },
        resetView: function () {
          targetParallaxX = 0;
          targetParallaxY = 0;
          applyPreset('hero');
        },
        destroy: function () {
          if (isDestroyed) return;
          isDestroyed = true;
          stopLoop();
          stage.classList.remove(READY_CLASS);

          canvas.removeEventListener('pointerdown', onPointerDown);
          global.removeEventListener('pointermove', onPointerMove);
          global.removeEventListener('pointerup', endPointerDrag);
          global.removeEventListener('pointercancel', endPointerDrag);
          stage.removeEventListener('pointerleave', onPointerLeave);
          global.removeEventListener('scroll', onScroll);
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

          disposeSceneObjects(scene, [goldTex, snowTex, snowCrystalTex, shadowTex]);
          if (envRT) envRT.dispose();
          if (renderer) renderer.dispose();
          if (canvas.parentNode === stage) {
            stage.removeChild(canvas);
          }
          delete stage.__apple3dInstance;
        }
      };

      stage.__apple3dInstance = controller;
      return controller;
    } catch (_) {
      // Graceful fallback: leave high-res photo visible without adding .webgl-ready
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

  var api = {
    init: function (selectorOrEl) {
      var ctrl = initApple3DStage(selectorOrEl);
      if (ctrl) activeController = ctrl;
      return ctrl;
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
    setPreset: function (name) {
      return activeController ? activeController.setPreset(name) : null;
    },
    getPreset: function () {
      return activeController ? activeController.getPreset() : 'hero';
    },
    getPresets: function () {
      return activeController ? activeController.getPresets() : ['hero', 'crown', 'orbit', 'celebrate'];
    },
    resetView: function () {
      if (activeController) activeController.resetView();
    },
    destroy: function () {
      if (activeController) {
        activeController.destroy();
        activeController = null;
      }
    }
  };

  var activeController = null;
  global.Apple3DStage = api;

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
