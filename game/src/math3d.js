// SkyFalcon 3D - math3d.js
// High-performance 3D vector, matrix and quaternion mathematics

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }

  clone() {
    return new Vec3(this.x, this.y, this.z);
  }

  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }

  addScaled(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    return this;
  }

  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }

  scale(s) {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }

  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  cross(v) {
    const x = this.y * v.z - this.z * v.y;
    const y = this.z * v.x - this.x * v.z;
    const z = this.x * v.y - this.y * v.x;
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }

  length() {
    return Math.sqrt(this.lengthSq());
  }

  normalize() {
    const len = this.length();
    if (len > 0.000001) {
      const inv = 1 / len;
      this.x *= inv;
      this.y *= inv;
      this.z *= inv;
    }
    return this;
  }

  lerp(v, t) {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    this.z += (v.z - this.z) * t;
    return this;
  }
}

export class Mat4 {
  constructor() {
    this.elements = new Float32Array(16);
    this.identity();
  }

  identity() {
    const te = this.elements;
    te.fill(0);
    te[0] = 1; te[5] = 1; te[10] = 1; te[15] = 1;
    return this;
  }

  clone() {
    const m = new Mat4();
    m.elements.set(this.elements);
    return m;
  }

  copy(m) {
    this.elements.set(m.elements);
    return this;
  }

  multiply(b) {
    const ae = this.elements;
    const be = b.elements;
    const te = new Float32Array(16);

    for (let i = 0; i < 4; i++) {
      const ai0 = ae[i], ai1 = ae[i + 4], ai2 = ae[i + 8], ai3 = ae[i + 12];
      te[i] = ai0 * be[0] + ai1 * be[1] + ai2 * be[2] + ai3 * be[3];
      te[i + 4] = ai0 * be[4] + ai1 * be[5] + ai2 * be[6] + ai3 * be[7];
      te[i + 8] = ai0 * be[8] + ai1 * be[9] + ai2 * be[10] + ai3 * be[11];
      te[i + 12] = ai0 * be[12] + ai1 * be[13] + ai2 * be[14] + ai3 * be[15];
    }
    this.elements.set(te);
    return this;
  }

  perspective(fovyRad, aspect, near, far) {
    const te = this.elements;
    te.fill(0);
    const f = 1.0 / Math.tan(fovyRad / 2);
    const nf = 1 / (near - far);

    te[0] = f / aspect;
    te[5] = f;
    te[10] = (far + near) * nf;
    te[11] = -1;
    te[14] = 2 * far * near * nf;
    return this;
  }

  lookAt(eye, target, up) {
    const te = this.elements;
    const z = new Vec3(eye.x - target.x, eye.y - target.y, eye.z - target.z).normalize();
    const x = new Vec3().copy(up).cross(z).normalize();
    const y = new Vec3().copy(z).cross(x);

    te[0] = x.x;  te[4] = x.y;  te[8] = x.z;   te[12] = -x.dot(eye);
    te[1] = y.x;  te[5] = y.y;  te[9] = y.z;   te[13] = -y.dot(eye);
    te[2] = z.x;  te[6] = z.y;  te[10] = z.z;  te[14] = -z.dot(eye);
    te[3] = 0;    te[7] = 0;    te[11] = 0;    te[15] = 1;
    return this;
  }

  transformPoint(v, out = new Vec3()) {
    const e = this.elements;
    const x = v.x, y = v.y, z = v.z;
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    out.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    out.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    out.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    return out;
  }

  transformDirection(v, out = new Vec3()) {
    const e = this.elements;
    const x = v.x, y = v.y, z = v.z;
    out.x = e[0] * x + e[4] * y + e[8] * z;
    out.y = e[1] * x + e[5] * y + e[9] * z;
    out.z = e[2] * x + e[6] * y + e[10] * z;
    return out;
  }
}

export class Quat {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }

  set(x, y, z, w) {
    this.x = x; this.y = y; this.z = z; this.w = w;
    return this;
  }

  identity() {
    this.x = 0; this.y = 0; this.z = 0; this.w = 1;
    return this;
  }

  copy(q) {
    this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w;
    return this;
  }

  clone() {
    return new Quat(this.x, this.y, this.z, this.w);
  }

  fromEuler(pitch, yaw, roll) {
    const c1 = Math.cos(pitch / 2), s1 = Math.sin(pitch / 2);
    const c2 = Math.cos(yaw / 2), s2 = Math.sin(yaw / 2);
    const c3 = Math.cos(roll / 2), s3 = Math.sin(roll / 2);

    this.x = s1 * c2 * c3 + c1 * s2 * s3;
    this.y = c1 * s2 * c3 - s1 * c2 * s3;
    this.z = c1 * c2 * s3 - s1 * s2 * c3;
    this.w = c1 * c2 * c3 + s1 * s2 * s3;
    return this.normalize();
  }

  fromEulerDeg(pitchDeg, yawDeg, rollDeg) {
    const d2r = Math.PI / 180;
    return this.fromEuler(pitchDeg * d2r, yawDeg * d2r, rollDeg * d2r);
  }

  multiply(b) {
    const qax = this.x, qay = this.y, qaz = this.z, qaw = this.w;
    const qbx = b.x, qby = b.y, qbz = b.z, qbw = b.w;

    this.x = qax * qbw + qaw * qbx + qay * qbz - qaz * qby;
    this.y = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
    this.z = qaz * qbw + qaw * qbz + qax * qby - qay * qbx;
    this.w = qaw * qbw - qax * qbx - qay * qby - qaz * qbz;
    return this.normalize();
  }

  rotateVector(v, out = new Vec3()) {
    const qx = this.x, qy = this.y, qz = this.z, qw = this.w;
    const vx = v.x, vy = v.y, vz = v.z;

    const ix = qw * vx + qy * vz - qz * vy;
    const iy = qw * vy + qz * vx - qx * vz;
    const iz = qw * vz + qx * vy - qy * vx;
    const iw = -qx * vx - qy * vy - qz * vz;

    out.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    out.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    out.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    return out;
  }

  normalize() {
    let l = Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
    if (l < 0.000001) {
      this.x = 0; this.y = 0; this.z = 0; this.w = 1;
    } else {
      l = 1 / l;
      this.x *= l; this.y *= l; this.z *= l; this.w *= l;
    }
    return this;
  }

  toMat4(m = new Mat4()) {
    const te = m.elements;
    const x = this.x, y = this.y, z = this.z, w = this.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;

    te[0] = 1 - (yy + zz); te[4] = xy - wz;       te[8] = xz + wy;        te[12] = 0;
    te[1] = xy + wz;       te[5] = 1 - (xx + zz); te[9] = yz - wx;        te[13] = 0;
    te[2] = xz - wy;       te[6] = yz + wx;       te[10] = 1 - (xx + yy); te[14] = 0;
    te[3] = 0;             te[7] = 0;             te[11] = 0;             te[15] = 1;
    return m;
  }
}
