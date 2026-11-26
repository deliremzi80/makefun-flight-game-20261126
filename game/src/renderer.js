// SkyFalcon 3D - renderer.js
// High-performance WebGL 3D Graphics Engine

import { Mat4, Vec3 } from './math3d.js';

export class WebGLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true });
    if (!this.gl) {
      throw new Error('WebGL not supported');
    }

    this.initGL();
    this.initShaders();
    this.initMeshes();

    this.projMat = new Mat4();
    this.viewMat = new Mat4();
    this.modelMat = new Mat4();
    this.mvpMat = new Mat4();
  }

  initGL() {
    const gl = this.gl;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0.35, 0.65, 0.95, 1.0); // Sky blue
  }

  initShaders() {
    const gl = this.gl;

    // 1. World & Aircraft Shading Program
    const vsSource = `
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec4 aColor;

      uniform mat4 uMVP;
      uniform mat4 uModel;
      uniform vec3 uSunDir;

      varying vec4 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vFog;

      void main() {
        vec4 worldPos = uModel * vec4(aPosition, 1.0);
        gl_Position = uMVP * vec4(aPosition, 1.0);

        vWorldPos = worldPos.xyz;
        vNormal = mat3(uModel) * aNormal;
        vColor = aColor;

        // Depth fog calculation
        float dist = length(worldPos.xyz);
        vFog = clamp((dist - 600.0) / 4500.0, 0.0, 0.85);
      }
    `;

    const fsSource = `
      precision mediump float;

      varying vec4 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vFog;

      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uGlow;

      void main() {
        vec3 norm = normalize(vNormal);
        float diff = max(dot(norm, uSunDir), 0.0);
        vec3 ambient = uSkyColor * 0.45;
        vec3 light = ambient + uSunColor * diff * 0.85;

        vec3 col = vColor.rgb * light;
        if (uGlow > 0.0) {
          col += vColor.rgb * uGlow;
        }

        // Apply atmospheric distance haze
        gl_FragColor = vec4(mix(col, uFogColor, vFog), vColor.a);
      }
    `;

    this.program = this.createProgram(vsSource, fsSource);
    this.attribs = {
      position: gl.getAttribLocation(this.program, 'aPosition'),
      normal: gl.getAttribLocation(this.program, 'aNormal'),
      color: gl.getAttribLocation(this.program, 'aColor')
    };
    this.uniforms = {
      mvp: gl.getUniformLocation(this.program, 'uMVP'),
      model: gl.getUniformLocation(this.program, 'uModel'),
      sunDir: gl.getUniformLocation(this.program, 'uSunDir'),
      sunColor: gl.getUniformLocation(this.program, 'uSunColor'),
      skyColor: gl.getUniformLocation(this.program, 'uSkyColor'),
      fogColor: gl.getUniformLocation(this.program, 'uFogColor'),
      glow: gl.getUniformLocation(this.program, 'uGlow')
    };
  }

  createShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  createProgram(vs, fs) {
    const gl = this.gl;
    const p = gl.createProgram();
    gl.attachShader(p, this.createShader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this.createShader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    return p;
  }

  initMeshes() {
    this.buildTerrainMesh();
    this.buildAircraftMesh();
    this.buildRingMesh();
    this.buildRunwayMesh();
  }

  buildTerrainMesh() {
    const gl = this.gl;
    const size = 6000;
    const steps = 80;
    const stepSize = size / steps;
    const half = size / 2;

    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];

    // Height function
    const getH = (x, z) => {
      const r = Math.sqrt(x * x + z * z);
      if (r > 3800) return 0;
      const mask = Math.max(0, 1.0 - r / 3800);
      const corridor = Math.min(1.0, Math.abs(x) / 360);
      const n = Math.sin(x * 0.0022) * Math.cos(z * 0.0022) * 280 + Math.sin(x * 0.005) * 90;
      if (Math.abs(x) < 180 && z > 1000 && z < 3700) return 4.0;
      return Math.max(0, n * corridor * mask);
    };

    for (let iz = 0; iz <= steps; iz++) {
      const z = -half + iz * stepSize;
      for (let ix = 0; ix <= steps; ix++) {
        const x = -half + ix * stepSize;
        const y = getH(x, z);

        positions.push(x, y, z);

        // Approximate normal
        const hL = getH(x - 20, z), hR = getH(x + 20, z);
        const hD = getH(x, z - 20), hU = getH(x, z + 20);
        const norm = new Vec3(hL - hR, 40, hD - hU).normalize();
        normals.push(norm.x, norm.y, norm.z);

        // Color based on height and slope
        if (y < 2.0) {
          // Ocean Water (Azure blue with wave highlights)
          colors.push(0.12, 0.42, 0.72, 1.0);
        } else if (y < 15.0) {
          // Sand Shore
          colors.push(0.78, 0.72, 0.52, 1.0);
        } else if (y < 120.0) {
          // Forest Green Valley
          colors.push(0.24, 0.56, 0.28, 1.0);
        } else if (y < 260.0) {
          // Mountain Slate Rock
          colors.push(0.48, 0.45, 0.42, 1.0);
        } else {
          // Mountain Snow Peak
          colors.push(0.92, 0.94, 0.98, 1.0);
        }
      }
    }

    // Grid triangles
    for (let iz = 0; iz < steps; iz++) {
      for (let ix = 0; ix < steps; ix++) {
        const i0 = iz * (steps + 1) + ix;
        const i1 = i0 + 1;
        const i2 = (iz + 1) * (steps + 1) + ix;
        const i3 = i2 + 1;

        indices.push(i0, i2, i1);
        indices.push(i1, i2, i3);
      }
    }

    this.terrainMesh = this.createMeshBuffer(positions, normals, colors, indices);
  }

  buildAircraftMesh() {
    // 3D Supersonic Fighter Jet Model (F-22 / SF-27 Ghost)
    const positions = [
      // Fuselage Nose & Body
      0, 0, 7.5,   // 0: Nose tip
      -1.2, 0, 2.0,  1.2, 0, 2.0,   // 1, 2: Mid fuselage
      0, 1.2, 2.2,   0, -0.7, 2.0,  // 3: Canopy top, 4: Belly
      -1.4, 0, -5.0,  1.4, 0, -5.0,  // 5, 6: Engine body
      0, 0.8, -5.5,  0, -0.6, -5.5, // 7, 8: Tail body

      // Delta Wings
      -7.5, 0, -4.5, // 9: Left wingtip
       7.5, 0, -4.5, // 10: Right wingtip
      -1.4, 0, -1.0,  1.4, 0, -1.0, // 11, 12: Wing roots

      // Twin Canted Vertical Stabilizers (Tails)
      -1.8, 2.4, -5.8, // 13: Left tail top
       1.8, 2.4, -5.8, // 14: Right tail top

      // Cockpit Canopy Glass
      0, 0.9, 4.0,   // 15: Canopy front
      0, 1.3, 1.8,   // 16: Canopy peak
      0, 0.7, 0.2    // 17: Canopy rear
    ];

    // Build faceted colors & normals
    const normals = [];
    const colors = [];
    const posFinal = [];
    const indices = [];

    // Triangle faces helper
    const addTri = (p1, p2, p3, r, g, b, isCanopy = false) => {
      const idx = posFinal.length / 3;
      const v1 = new Vec3(positions[p1*3], positions[p1*3+1], positions[p1*3+2]);
      const v2 = new Vec3(positions[p2*3], positions[p2*3+1], positions[p2*3+2]);
      const v3 = new Vec3(positions[p3*3], positions[p3*3+1], positions[p3*3+2]);

      const n = new Vec3().copy(v2).sub(v1).cross(new Vec3().copy(v3).sub(v1)).normalize();

      [v1, v2, v3].forEach(v => {
        posFinal.push(v.x, v.y, v.z);
        normals.push(n.x, n.y, n.z);
        if (isCanopy) {
          colors.push(0.15, 0.85, 0.95, 0.85); // Glowing Cyan Cockpit Glass
        } else {
          colors.push(r, g, b, 1.0);
        }
      });
      indices.push(idx, idx + 1, idx + 2);
    };

    // Charcoal stealth paint
    const cr = 0.22, cg = 0.25, cb = 0.28;
    const wr = 0.28, wg = 0.31, wb = 0.35; // Wing highlights

    // Nose cone
    addTri(0, 3, 1, cr, cg, cb);
    addTri(0, 2, 3, cr, cg, cb);
    addTri(0, 1, 4, cr*0.8, cg*0.8, cb*0.8);
    addTri(0, 4, 2, cr*0.8, cg*0.8, cb*0.8);

    // Mid to aft fuselage
    addTri(3, 7, 5, cr, cg, cb);
    addTri(3, 5, 1, cr, cg, cb);
    addTri(3, 2, 6, cr, cg, cb);
    addTri(3, 6, 7, cr, cg, cb);
    addTri(4, 1, 5, cr*0.7, cg*0.7, cb*0.7);
    addTri(4, 5, 8, cr*0.7, cg*0.7, cb*0.7);
    addTri(4, 8, 6, cr*0.7, cg*0.7, cb*0.7);
    addTri(4, 6, 2, cr*0.7, cg*0.7, cb*0.7);

    // Delta Wings (Top & Bottom)
    addTri(11, 5, 9, wr, wg, wb);
    addTri(11, 9, 1, wr, wg, wb);
    addTri(12, 10, 6, wr, wg, wb);
    addTri(12, 2, 10, wr, wg, wb);

    // Bottom wings
    addTri(11, 9, 5, wr*0.7, wg*0.7, wb*0.7);
    addTri(12, 6, 10, wr*0.7, wg*0.7, wb*0.7);

    // Twin Vertical Fins
    addTri(5, 7, 13, cr*1.1, cg*1.1, cb*1.1);
    addTri(6, 14, 7, cr*1.1, cg*1.1, cb*1.1);

    // Canopy Glass
    addTri(15, 16, 2, 0, 0, 0, true);
    addTri(15, 1, 16, 0, 0, 0, true);
    addTri(16, 17, 2, 0, 0, 0, true);
    addTri(16, 1, 17, 0, 0, 0, true);

    this.aircraftMesh = this.createMeshBuffer(posFinal, normals, colors, indices);
  }

  buildRingMesh() {
    // 3D Neon Target Ring (Torus)
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];

    const radialSegments = 24;
    const tubularSegments = 8;
    const radius = 32.0;
    const tubeRadius = 1.4;

    for (let j = 0; j <= radialSegments; j++) {
      const u = (j / radialSegments) * Math.PI * 2;
      for (let i = 0; i <= tubularSegments; i++) {
        const v = (i / tubularSegments) * Math.PI * 2;

        const x = (radius + tubeRadius * Math.cos(v)) * Math.cos(u);
        const y = (radius + tubeRadius * Math.cos(v)) * Math.sin(u);
        const z = tubeRadius * Math.sin(v);

        positions.push(x, y, z);

        const nx = Math.cos(v) * Math.cos(u);
        const ny = Math.cos(v) * Math.sin(u);
        const nz = Math.sin(v);
        normals.push(nx, ny, nz);

        // Glowing Gold/Cyan Neon
        colors.push(0.0, 0.95, 1.0, 1.0);
      }
    }

    for (let j = 0; j < radialSegments; j++) {
      for (let i = 0; i < tubularSegments; i++) {
        const a = (tubularSegments + 1) * j + i;
        const b = (tubularSegments + 1) * (j + 1) + i;
        const c = (tubularSegments + 1) * (j + 1) + i + 1;
        const d = (tubularSegments + 1) * j + i + 1;

        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    this.ringMesh = this.createMeshBuffer(positions, normals, colors, indices);
  }

  buildRunwayMesh() {
    // Airbase runway asphalt strip with stripes
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];

    const w = 40;
    const z1 = 1200, z2 = 3600;
    const y = 4.2;

    // Asphalt surface (Dark Slate)
    positions.push(-w, y, z1,   w, y, z1,   w, y, z2,  -w, y, z2);
    for (let i = 0; i < 4; i++) {
      normals.push(0, 1, 0);
      colors.push(0.18, 0.19, 0.22, 1.0);
    }
    indices.push(0, 1, 2,  0, 2, 3);

    // Centerline Stripes (Bright White)
    let idx = 4;
    for (let z = z1 + 40; z < z2 - 40; z += 50) {
      positions.push(-1.2, y + 0.05, z,   1.2, y + 0.05, z,   1.2, y + 0.05, z + 28,  -1.2, y + 0.05, z + 28);
      for (let j = 0; j < 4; j++) {
        normals.push(0, 1, 0);
        colors.push(0.95, 0.95, 0.98, 1.0);
      }
      indices.push(idx, idx + 1, idx + 2,  idx, idx + 2, idx + 3);
      idx += 4;
    }

    this.runwayMesh = this.createMeshBuffer(positions, normals, colors, indices);
  }

  createMeshBuffer(positions, normals, colors, indices) {
    const gl = this.gl;
    const pBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    const nBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

    const cBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

    const iBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { pBuf, nBuf, cBuf, iBuf, count: indices.length };
  }

  render(world, aircraft, timeSeconds) {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.program);

    // Camera setup
    const eye = aircraft.getCameraPosition(new Vec3());
    const target = aircraft.getCameraTarget(new Vec3());
    const up = aircraft.cameraMode === 'cockpit' ? aircraft.up : new Vec3(0, 1, 0);

    const fov = aircraft.throttle > 1.0 ? 68 * (Math.PI / 180) : 60 * (Math.PI / 180);
    this.projMat.perspective(fov, w / h, 1.0, 8000.0);
    this.viewMat.lookAt(eye, target, up);

    // Environmental Lighting uniforms
    const sunDir = new Vec3(0.5, 0.8, 0.35).normalize();
    gl.uniform3f(this.uniforms.sunDir, sunDir.x, sunDir.y, sunDir.z);
    gl.uniform3f(this.uniforms.sunColor, 1.0, 0.98, 0.92);
    gl.uniform3f(this.uniforms.skyColor, 0.45, 0.70, 0.98);
    gl.uniform3f(this.uniforms.fogColor, 0.55, 0.75, 0.95);
    gl.uniform1f(this.uniforms.glow, 0.0);

    // 1. Draw Terrain
    this.modelMat.identity();
    this.drawMesh(this.terrainMesh);

    // 2. Draw Runway
    this.modelMat.identity();
    this.drawMesh(this.runwayMesh);

    // 3. Draw Target Rings
    for (const r of world.rings) {
      this.modelMat.identity();
      const te = this.modelMat.elements;
      te[12] = r.pos.x;
      te[13] = r.pos.y;
      te[14] = r.pos.z;

      // Glow setting
      gl.uniform1f(this.uniforms.glow, r.cleared ? 0.2 : (r.active ? 1.0 : 0.6));
      this.drawMesh(this.ringMesh);
    }
    gl.uniform1f(this.uniforms.glow, 0.0);

    // 4. Draw Aircraft (only in Chase mode)
    if (aircraft.cameraMode === 'chase') {
      this.modelMat = aircraft.rot.toMat4(new Mat4());
      const me = this.modelMat.elements;
      me[12] = aircraft.pos.x;
      me[13] = aircraft.pos.y;
      me[14] = aircraft.pos.z;
      this.drawMesh(this.aircraftMesh);
    }
  }

  drawMesh(mesh) {
    const gl = this.gl;

    // MVP = Proj * View * Model
    this.mvpMat.copy(this.projMat).multiply(this.viewMat).multiply(this.modelMat);
    gl.uniformMatrix4fv(this.uniforms.mvp, false, this.mvpMat.elements);
    gl.uniformMatrix4fv(this.uniforms.model, false, this.modelMat.elements);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pBuf);
    gl.enableVertexAttribArray(this.attribs.position);
    gl.vertexAttribPointer(this.attribs.position, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nBuf);
    gl.enableVertexAttribArray(this.attribs.normal);
    gl.vertexAttribPointer(this.attribs.normal, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.cBuf);
    gl.enableVertexAttribArray(this.attribs.color);
    gl.vertexAttribPointer(this.attribs.color, 4, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.iBuf);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
}
