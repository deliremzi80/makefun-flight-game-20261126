/**
 * High-Performance WebGL 3D Flight Simulator Renderer
 * Renders atmospheric sky, procedural terrain with canyon relief,
 * naval airbase runway, 3D fighter jet mesh with cyan canopy, and neon target rings.
 */

// Embedded 4x4 Matrix Mathematics
export class Mat4 {
  constructor() {
    this.m = new Float32Array(16);
    this.identity();
  }

  identity() {
    const m = this.m;
    m.fill(0);
    m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
    return this;
  }

  static perspective(fovy, aspect, near, far) {
    const out = new Mat4();
    const f = 1.0 / Math.tan(fovy * 0.5);
    const nf = 1 / (near - far);
    const m = out.m;
    m[0] = f / aspect;
    m[5] = f;
    m[10] = (far + near) * nf;
    m[11] = -1;
    m[14] = (2 * far * near) * nf;
    m[15] = 0;
    return out;
  }

  static lookAt(eye, target, up) {
    const out = new Mat4();
    let zx = eye.x - target.x;
    let zy = eye.y - target.y;
    let zz = eye.z - target.z;
    let len = Math.hypot(zx, zy, zz);
    if (len > 1e-6) { zx /= len; zy /= len; zz /= len; }

    let xx = up.y * zz - up.z * zy;
    let xy = up.z * zx - up.x * zz;
    let xz = up.x * zy - up.y * zx;
    len = Math.hypot(xx, xy, xz);
    if (len > 1e-6) { xx /= len; xy /= len; xz /= len; }

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    const m = out.m;
    m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
    m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
    m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
    m[12] = -(xx * eye.x + xy * eye.y + xz * eye.z);
    m[13] = -(yx * eye.x + yy * eye.y + yz * eye.z);
    m[14] = -(zx * eye.x + zy * eye.y + zz * eye.z);
    m[15] = 1;
    return out;
  }

  multiply(b) {
    const a = this.m;
    const bm = b.m;
    const out = new Float32Array(16);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        out[r * 4 + c] =
          a[r * 4 + 0] * bm[0 * 4 + c] +
          a[r * 4 + 1] * bm[1 * 4 + c] +
          a[r * 4 + 2] * bm[2 * 4 + c] +
          a[r * 4 + 3] * bm[3 * 4 + c];
      }
    }
    this.m = out;
    return this;
  }

  static multiplyMatrices(a, b) {
    const res = new Mat4();
    res.m.set(a.m);
    res.multiply(b);
    return res;
  }

  static translation(x, y, z) {
    const out = new Mat4();
    out.m[12] = x;
    out.m[13] = y;
    out.m[14] = z;
    return out;
  }

  static fromRotationTranslation(q, p) {
    const out = new Mat4();
    const m = out.m;
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;

    m[0] = 1 - (yy + zz);
    m[1] = xy + wz;
    m[2] = xz - wy;
    m[3] = 0;

    m[4] = xy - wz;
    m[5] = 1 - (xx + zz);
    m[6] = yz + wx;
    m[7] = 0;

    m[8] = xz + wy;
    m[9] = yz - wx;
    m[10] = 1 - (xx + yy);
    m[11] = 0;

    m[12] = p.x;
    m[13] = p.y;
    m[14] = p.z;
    m[15] = 1;
    return out;
  }
}

// Shaders
const VS_SOURCE = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec4 aColor;

uniform mat4 uProjection;
uniform mat4 uView;
uniform mat4 uModel;
uniform vec3 uLightDir;

varying vec3 vNormal;
varying vec4 vColor;
varying vec3 vWorldPos;
varying float vDiffuse;

void main() {
  vec4 worldPos = uModel * vec4(aPosition, 1.0);
  vWorldPos = worldPos.xyz;
  gl_Position = uProjection * uView * worldPos;

  // Normal in world space
  mat3 normalMatrix = mat3(uModel);
  vNormal = normalize(normalMatrix * aNormal);

  // Directional lighting
  vDiffuse = max(dot(vNormal, normalize(uLightDir)), 0.0);
  vColor = aColor;
}
`;

const FS_SOURCE = `
precision mediump float;

varying vec3 vNormal;
varying vec4 vColor;
varying vec3 vWorldPos;
varying float vDiffuse;

uniform vec3 uCameraPos;
uniform vec3 uSunColor;
uniform vec3 uAmbientColor;
uniform float uFogDensity;
uniform vec3 uFogColor;
uniform float uEmission;

void main() {
  vec3 ambient = uAmbientColor;
  vec3 diffuse = vDiffuse * uSunColor;
  vec3 litColor = vColor.rgb * (ambient + diffuse) + (vColor.rgb * uEmission);

  // Distance fog for atmospheric depth
  float dist = length(vWorldPos - uCameraPos);
  float fogFactor = 1.0 - exp(-dist * uFogDensity);
  fogFactor = clamp(fogFactor, 0.0, 0.85);

  vec3 finalColor = mix(litColor, uFogColor, fogFactor);
  gl_FragColor = vec4(finalColor, vColor.a);
}
`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!this.gl) {
      throw new Error('WebGL context initialization failed');
    }

    this.initShaders();
    this.initMeshes();
    this.setupGL();

    this.sunDir = [0.45, 0.75, -0.48];
    this.sunColor = [1.0, 0.95, 0.82];
    this.ambientColor = [0.22, 0.28, 0.35];
    this.fogColor = [0.55, 0.72, 0.90];
    this.fogDensity = 0.00018;
  }

  setupGL() {
    const gl = this.gl;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.55, 0.72, 0.90, 1.0);
  }

  createShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compilation error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  initShaders() {
    const gl = this.gl;
    const vs = this.createShader(gl.VERTEX_SHADER, VS_SOURCE);
    const fs = this.createShader(gl.FRAGMENT_SHADER, FS_SOURCE);
    this.program = gl.createProgram();
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);

    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(this.program));
    }

    this.attribs = {
      position: gl.getAttribLocation(this.program, 'aPosition'),
      normal: gl.getAttribLocation(this.program, 'aNormal'),
      color: gl.getAttribLocation(this.program, 'aColor'),
    };

    this.uniforms = {
      projection: gl.getUniformLocation(this.program, 'uProjection'),
      view: gl.getUniformLocation(this.program, 'uView'),
      model: gl.getUniformLocation(this.program, 'uModel'),
      lightDir: gl.getUniformLocation(this.program, 'uLightDir'),
      cameraPos: gl.getUniformLocation(this.program, 'uCameraPos'),
      sunColor: gl.getUniformLocation(this.program, 'uSunColor'),
      ambientColor: gl.getUniformLocation(this.program, 'uAmbientColor'),
      fogDensity: gl.getUniformLocation(this.program, 'uFogDensity'),
      fogColor: gl.getUniformLocation(this.program, 'uFogColor'),
      emission: gl.getUniformLocation(this.program, 'uEmission'),
    };
  }

  createBufferMesh(vertices, normals, colors, indices) {
    const gl = this.gl;
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);

    const nbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

    const cbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { vbo, nbo, cbo, ibo, count: indices.length };
  }

  initMeshes() {
    this.jetMesh = this.buildFighterJetMesh();
    this.terrainMesh = this.buildTerrainMesh();
    this.runwayMesh = this.buildRunwayMesh();
    this.ringMesh = this.buildTargetRingMesh();
    this.skydomeMesh = this.buildSkydomeMesh();
  }

  buildFighterJetMesh() {
    // Detailed supersonic twin-engine stealth fighter (F-22 / SkyFalcon)
    const verts = [];
    const norms = [];
    const cols = [];
    const idxs = [];

    function addTri(p1, p2, p3, c, normal = null) {
      const i0 = verts.length / 3;
      verts.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
      if (!normal) {
        const u = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]];
        const v = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]];
        const nx = u[1] * v[2] - u[2] * v[1];
        const ny = u[2] * v[0] - u[0] * v[2];
        const nz = u[0] * v[1] - u[1] * v[0];
        const l = Math.hypot(nx, ny, nz) || 1;
        normal = [nx / l, ny / l, nz / l];
      }
      norms.push(...normal, ...normal, ...normal);
      cols.push(...c, ...c, ...c);
      idxs.push(i0, i0 + 1, i0 + 2);
    }

    const darkGrey = [0.22, 0.24, 0.26, 1.0];
    const lightGrey = [0.38, 0.40, 0.42, 1.0];
    const cyanCanopy = [0.15, 0.85, 0.95, 0.85];
    const engineDark = [0.12, 0.12, 0.14, 1.0];

    // Fuselage / Nose cone
    const nose = [0, 0.2, -6.8];
    const noseBaseTop = [0, 0.65, -3.2];
    const noseBaseBottom = [0, -0.45, -3.2];
    const noseBaseLeft = [-0.9, 0.1, -3.2];
    const noseBaseRight = [0.9, 0.1, -3.2];

    addTri(nose, noseBaseRight, noseBaseTop, darkGrey);
    addTri(nose, noseBaseTop, noseBaseLeft, darkGrey);
    addTri(nose, noseBaseLeft, noseBaseBottom, darkGrey);
    addTri(nose, noseBaseBottom, noseBaseRight, darkGrey);

    // Cyan Stealth Cockpit Canopy
    const canopyApex = [0, 1.15, -1.8];
    const canopyRear = [0, 0.82, -0.1];
    addTri(noseBaseTop, noseBaseRight, canopyApex, cyanCanopy);
    addTri(noseBaseTop, canopyApex, noseBaseLeft, cyanCanopy);
    addTri(canopyApex, noseBaseRight, canopyRear, cyanCanopy);
    addTri(canopyApex, canopyRear, noseBaseLeft, cyanCanopy);

    // Main Mid Body
    const bodyMidL = [-1.4, 0.1, 1.2];
    const bodyMidR = [1.4, 0.1, 1.2];
    const bodyMidTop = [0, 0.72, 1.5];
    const bodyMidBottom = [0, -0.5, 1.5];
    addTri(canopyRear, bodyMidR, bodyMidTop, lightGrey);
    addTri(canopyRear, bodyMidTop, bodyMidL, lightGrey);
    addTri(noseBaseBottom, bodyMidBottom, bodyMidR, darkGrey);
    addTri(noseBaseBottom, bodyMidL, bodyMidBottom, darkGrey);

    // Swept Delta Wings
    const wingTipL = [-7.6, 0.05, 2.4];
    const wingTipR = [7.6, 0.05, 2.4];
    const wingRootTrailingL = [-1.6, 0.1, 3.8];
    const wingRootTrailingR = [1.6, 0.1, 3.8];

    // Left Wing
    addTri(noseBaseLeft, wingTipL, bodyMidL, lightGrey);
    addTri(bodyMidL, wingTipL, wingRootTrailingL, darkGrey);
    addTri(wingTipL, noseBaseLeft, bodyMidL, darkGrey); // Under-wing

    // Right Wing
    addTri(noseBaseRight, bodyMidR, wingTipR, lightGrey);
    addTri(bodyMidR, wingRootTrailingR, wingTipR, darkGrey);
    addTri(noseBaseRight, wingTipR, bodyMidR, darkGrey); // Under-wing

    // Twin Canted Vertical Stabilizers (Tails)
    const tailTipL = [-1.85, 2.4, 4.4];
    const tailTipR = [1.85, 2.4, 4.4];
    const tailBaseFrontL = [-0.95, 0.5, 2.6];
    const tailBaseRearL = [-1.2, 0.45, 4.8];
    const tailBaseFrontR = [0.95, 0.5, 2.6];
    const tailBaseRearR = [1.2, 0.45, 4.8];

    addTri(tailBaseFrontL, tailTipL, tailBaseRearL, darkGrey);
    addTri(tailBaseFrontL, tailBaseRearL, tailTipL, darkGrey);
    addTri(tailBaseFrontR, tailBaseRearR, tailTipR, darkGrey);
    addTri(tailBaseFrontR, tailTipR, tailBaseRearR, darkGrey);

    // Twin Exhaust Nozzles
    const exhaustL = [-0.65, 0.1, 4.9];
    const exhaustR = [0.65, 0.1, 4.9];
    addTri(bodyMidTop, tailBaseRearL, exhaustL, engineDark);
    addTri(bodyMidTop, exhaustR, tailBaseRearR, engineDark);

    return this.createBufferMesh(verts, norms, cols, idxs);
  }

  buildTerrainMesh() {
    // Mountainous island and canyon terrain grid
    const size = 3200;
    const gridRes = 52;
    const verts = [];
    const norms = [];
    const cols = [];
    const idxs = [];

    const heightAt = (x, z) => {
      // Canyon river valley through center
      const canyonFactor = Math.min(1.0, Math.abs(x) / 380);
      const m1 = Math.sin(x * 0.0032) * Math.cos(z * 0.0028) * 160;
      const m2 = Math.sin(x * 0.0075 + 1.2) * Math.cos(z * 0.008 + 0.4) * 75;
      const h = Math.max(-2, (m1 + m2 + 80) * canyonFactor);
      return h;
    };

    const step = size / gridRes;
    const half = size * 0.5;

    for (let i = 0; i <= gridRes; i++) {
      const z = -half + i * step;
      for (let j = 0; j <= gridRes; j++) {
        const x = -half + j * step;
        const y = heightAt(x, z);
        verts.push(x, y, z);

        // Compute terrain normal
        const hL = heightAt(x - 5, z);
        const hR = heightAt(x + 5, z);
        const hD = heightAt(x, z - 5);
        const hU = heightAt(x, z + 5);
        const nx = hL - hR;
        const ny = 10.0;
        const nz = hD - hU;
        const len = Math.hypot(nx, ny, nz);
        norms.push(nx / len, ny / len, nz / len);

        // Biome coloring: water/sand at low altitude, forest/rock at high
        if (y < 4) {
          cols.push(0.18, 0.35, 0.52, 1.0); // Coastal water
        } else if (y < 28) {
          cols.push(0.55, 0.50, 0.38, 1.0); // Canyon valley sand/earth
        } else if (y < 120) {
          cols.push(0.25, 0.38, 0.22, 1.0); // Mountain forest green
        } else {
          cols.push(0.48, 0.46, 0.44, 1.0); // High rock / granite
        }
      }
    }

    for (let i = 0; i < gridRes; i++) {
      for (let j = 0; j < gridRes; j++) {
        const row1 = i * (gridRes + 1);
        const row2 = (i + 1) * (gridRes + 1);
        idxs.push(row1 + j, row2 + j, row1 + j + 1);
        idxs.push(row1 + j + 1, row2 + j, row2 + j + 1);
      }
    }

    return this.createBufferMesh(verts, norms, cols, idxs);
  }

  buildRunwayMesh() {
    // Naval Carrier / Island Airbase Runway Deck
    const length = 1200;
    const width = 64;
    const y = 1.2;
    const verts = [];
    const norms = [];
    const cols = [];
    const idxs = [];

    function addQuad(p1, p2, p3, p4, c) {
      const i0 = verts.length / 3;
      verts.push(...p1, ...p2, ...p3, ...p4);
      norms.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      cols.push(...c, ...c, ...c, ...c);
      idxs.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }

    const asphalt = [0.15, 0.16, 0.17, 1.0];
    const whiteStripe = [0.95, 0.95, 0.95, 1.0];
    const yellowStripe = [0.95, 0.82, 0.15, 1.0];

    // Main asphalt runway strip
    addQuad(
      [-width * 0.5, y, -length * 0.5],
      [-width * 0.5, y, length * 0.5],
      [width * 0.5, y, length * 0.5],
      [width * 0.5, y, -length * 0.5],
      asphalt
    );

    // Centerline markings
    const stripeCount = 28;
    const stripeLen = length / (stripeCount * 2);
    for (let k = 0; k < stripeCount; k++) {
      const sz = -length * 0.5 + k * (stripeLen * 2) + stripeLen * 0.5;
      addQuad(
        [-1.2, y + 0.05, sz],
        [-1.2, y + 0.05, sz + stripeLen],
        [1.2, y + 0.05, sz + stripeLen],
        [1.2, y + 0.05, sz],
        whiteStripe
      );
    }

    // Threshold piano keys
    for (let side = -1; side <= 1; side += 2) {
      const zPos = side * (length * 0.48);
      for (let b = -4; b <= 4; b++) {
        if (b === 0) continue;
        addQuad(
          [b * 6 - 1.8, y + 0.05, zPos - 12],
          [b * 6 - 1.8, y + 0.05, zPos + 12],
          [b * 6 + 1.8, y + 0.05, zPos + 12],
          [b * 6 + 1.8, y + 0.05, zPos - 12],
          yellowStripe
        );
      }
    }

    return this.createBufferMesh(verts, norms, cols, idxs);
  }

  buildTargetRingMesh() {
    // Torus / Glowing neon ring mesh
    const segments = 32;
    const tubeSegments = 8;
    const radius = 24.0;
    const tubeRadius = 1.1;

    const verts = [];
    const norms = [];
    const cols = [];
    const idxs = [];

    const ringColor = [0.0, 1.0, 0.85, 0.95]; // Glowing Cyan / Neon Green

    for (let i = 0; i <= segments; i++) {
      const u = (i / segments) * Math.PI * 2;
      const cu = Math.cos(u);
      const su = Math.sin(u);

      for (let j = 0; j <= tubeSegments; j++) {
        const v = (j / tubeSegments) * Math.PI * 2;
        const cv = Math.cos(v);
        const sv = Math.sin(v);

        const x = (radius + tubeRadius * cv) * cu;
        const y = (radius + tubeRadius * cv) * su;
        const z = tubeRadius * sv;

        verts.push(x, y, z);
        norms.push(cv * cu, cv * su, sv);
        cols.push(...ringColor);
      }
    }

    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < tubeSegments; j++) {
        const a = i * (tubeSegments + 1) + j;
        const b = (i + 1) * (tubeSegments + 1) + j;
        idxs.push(a, b, a + 1);
        idxs.push(b, b + 1, a + 1);
      }
    }

    return this.createBufferMesh(verts, norms, cols, idxs);
  }

  buildSkydomeMesh() {
    // Atmosphere skydome
    const latBands = 16;
    const lonBands = 24;
    const radius = 2400;

    const verts = [];
    const norms = [];
    const cols = [];
    const idxs = [];

    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI * 0.5) / latBands; // Hemisphere
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);

      // Sky gradient from deep zenith blue to warm horizon haze
      const t = lat / latBands;
      const r = 0.25 + t * 0.45;
      const g = 0.45 + t * 0.35;
      const b = 0.85 - t * 0.12;

      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon * 2 * Math.PI) / lonBands;
        const x = radius * cosTheta * Math.cos(phi);
        const y = radius * sinTheta;
        const z = radius * cosTheta * Math.sin(phi);

        verts.push(x, y, z);
        norms.push(-x / radius, -y / radius, -z / radius);
        cols.push(r, g, b, 1.0);
      }
    }

    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const first = lat * (lonBands + 1) + lon;
        const second = first + lonBands + 1;
        idxs.push(first, first + 1, second);
        idxs.push(second, first + 1, second + 1);
      }
    }

    return this.createBufferMesh(verts, norms, cols, idxs);
  }

  drawMesh(mesh, modelMat, emission = 0.0) {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.uniforms.model, false, modelMat.m);
    gl.uniform1f(this.uniforms.emission, emission);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.vertexAttribPointer(this.attribs.position, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(this.attribs.position);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nbo);
    gl.vertexAttribPointer(this.attribs.normal, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(this.attribs.normal);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.cbo);
    gl.vertexAttribPointer(this.attribs.color, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(this.attribs.color);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  /**
   * Main WebGL render frame
   */
  render(aircraft, rings = [], activeCamera = null) {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.program);

    // Camera view and projection setup
    const camera = activeCamera || aircraft.getCameraView();
    const aspect = w / h;
    const projMat = Mat4.perspective((62 * Math.PI) / 180, aspect, 1.0, 5000.0);
    const viewMat = Mat4.lookAt(camera.eye, camera.target, camera.up);

    gl.uniformMatrix4fv(this.uniforms.projection, false, projMat.m);
    gl.uniformMatrix4fv(this.uniforms.view, false, viewMat.m);
    gl.uniform3fv(this.uniforms.cameraPos, [camera.eye.x, camera.eye.y, camera.eye.z]);
    gl.uniform3fv(this.uniforms.lightDir, this.sunDir);
    gl.uniform3fv(this.uniforms.sunColor, this.sunColor);
    gl.uniform3fv(this.uniforms.ambientColor, this.ambientColor);
    gl.uniform3fv(this.uniforms.fogColor, this.fogColor);
    gl.uniform1f(this.uniforms.fogDensity, this.fogDensity);

    // 1. Skydome (centered at camera eye)
    const skyMat = Mat4.translation(camera.eye.x, camera.eye.y - 100, camera.eye.z);
    gl.disable(gl.CULL_FACE);
    this.drawMesh(this.skydomeMesh, skyMat, 0.35);
    gl.enable(gl.CULL_FACE);

    // 2. Terrain
    const terrainMat = new Mat4();
    this.drawMesh(this.terrainMesh, terrainMat, 0.0);

    // 3. Runway
    const runwayMat = Mat4.translation(0, 0, -200);
    this.drawMesh(this.runwayMesh, runwayMat, 0.05);

    // 4. Target Rings
    for (const ring of rings) {
      const ringMat = Mat4.translation(ring.position.x, ring.position.y, ring.position.z);
      this.drawMesh(this.ringMesh, ringMat, 0.85); // High emission glowing neon
    }

    // 5. Aircraft 3D Model (hide in cockpit view to prevent clipping)
    if (aircraft.cameraMode !== 'cockpit') {
      const jetMat = Mat4.fromRotationTranslation(aircraft.orientation, aircraft.position);
      this.drawMesh(this.jetMesh, jetMat, 0.1);
    }
  }
}

export default Renderer;
