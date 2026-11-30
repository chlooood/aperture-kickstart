const TAU = Math.PI * 2;
const brass = [0.68, 0.43, 0.19];
const darkMetal = [0.17, 0.17, 0.15];
const polar = (radius, angle, z) => [radius * Math.cos(angle), radius * Math.sin(angle), z];
const mix = (a, b, t) => a + (b - a) * t;

function normal(a, b, c) {
  const [ux, uy, uz] = b.map((value, index) => value - a[index]);
  const [vx, vy, vz] = c.map((value, index) => value - a[index]);
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

function makeMesh() {
  const vertices = [];
  function triangle(a, b, c, color) {
    const fromNormal = normal(a[0], b[0], c[0]);
    const toNormal = normal(a[1], b[1], c[1]);
    for (const [from, to] of [a, b, c]) {
      vertices.push(...from, ...to, ...fromNormal, ...toNormal, ...color);
    }
  }
  function quad(a, b, c, d, color) {
    triangle(a, b, c, color);
    triangle(a, c, d, color);
  }
  function ring(profile, shift, color, segments = 112, center = [0, 0]) {
    function point(index, angle) {
      const [radius, z] = profile[index];
      const [x, y] = polar(radius, angle, z);
      return [[x + center[0], y + center[1], z], [x + center[0], y + center[1], z + shift]];
    }
    for (let band = 1; band < profile.length; band++) {
      for (let segment = 0; segment < segments; segment++) {
        const a = TAU * segment / segments;
        const b = TAU * (segment + 1) / segments;
        quad(point(band - 1, a), point(band - 1, b), point(band, b), point(band, a), color);
      }
    }
  }
  ring([[1.13,-.36],[1.23,-.36],[1.31,-.29],[1.32,-.24],[1.32,-.07],[1.29,-.02],[1.12,-.02]], -.51, darkMetal);
  ring([[1.08,-.015],[1.10,.025],[1.27,.025],[1.32,.07],[1.30,.13],[1.26,.165],[1.13,.165],[1.08,.125],[1.08,-.015]], .46, brass);
  ring([[.985,-.12],[1.025,-.135],[1.115,-.135],[1.14,-.075],[1.105,-.045],[1.02,-.065],[.985,-.12]], -.18, [.43,.31,.18]);
  ring([[.015,-.415],[.55,-.385],[.90,-.34],[1.06,-.30]], -.59, [.095,.13,.112]);

  for (let index = 0; index < 6; index++) {
    const angle = TAU * index / 6 + .12;
    const center = [1.21 * Math.cos(angle), 1.21 * Math.sin(angle)];
    ring([[.003,.162],[.042,.162],[.051,.169],[.039,.177],[.003,.177]], .46, [.23,.19,.145], 14, center);
  }

  // Each blade keeps the same surface grid in both poses. The open pose changes
  // its inner radius and curvature as well as its position in the assembly.
  for (let blade = 0; blade < 6; blade++) {
    const sector = TAU * blade / 6;
    function bladePoint(u, across, underside = false) {
      return [0, 1].map(open => {
        const corner = Math.sin(Math.PI * u);
        const inner = mix(.28, .49, open) + .13 * (1 - corner);
        const outer = 1.055 - .070 * (1 - corner);
        const radius = mix(inner, outer, across);
        const curl = mix(.50, .68, open) * (1 - across) ** 1.4;
        const angle = sector + u * 1.11 + curl - .36 * open;
        const step = .013 * blade;
        const z = -.13 + step + .040 * (across - .5) * corner
          + open * (.07 + .14 * (blade % 3) / 2) - (underside ? .028 : 0);
        const [x, y] = polar(radius, angle, z);
        const offset = open * .08;
        return [x + Math.cos(sector + .55) * offset, y + Math.sin(sector + .55) * offset, z];
      });
    }
    const surface = blade % 2 ? [.24, .23, .19] : [.30, .275, .22];
    const edge = [.47, .34, .19];
    for (let i = 0; i < 22; i++) {
      const a = i / 22;
      const b = (i + 1) / 22;
      for (let width = 0; width < 5; width++) {
        const inner = width / 5;
        const outer = (width + 1) / 5;
        quad(bladePoint(a, inner), bladePoint(a, outer), bladePoint(b, outer), bladePoint(b, inner), surface);
        quad(bladePoint(b, inner, true), bladePoint(b, outer, true), bladePoint(a, outer, true), bladePoint(a, inner, true), darkMetal);
      }
      for (const side of [0, 1]) {
        quad(bladePoint(a, side), bladePoint(b, side), bladePoint(b, side, true), bladePoint(a, side, true), edge);
      }
    }
    for (const end of [0, 1]) {
      quad(bladePoint(end, 0), bladePoint(end, 1), bladePoint(end, 1, true), bladePoint(end, 0, true), edge);
    }
  }
  return new Float32Array(vertices);
}

const vertexShader = `
attribute vec3 aFrom, aTo, aNormalFrom, aNormalTo, aMetal;
uniform vec2 uViewport;
uniform vec3 uAngle;
uniform float uMorph, uSpread;
varying vec3 vNormal, vPoint, vMetal, vLocal;
vec3 orient(vec3 p) {
  float c = cos(uAngle.z), s = sin(uAngle.z);
  p.xy = mat2(c, s, -s, c) * p.xy;
  c = cos(uAngle.y); s = sin(uAngle.y);
  p.xz = mat2(c, -s, s, c) * p.xz;
  c = cos(uAngle.x); s = sin(uAngle.x);
  p.yz = mat2(c, s, -s, c) * p.yz;
  return p;
}
void main() {
  vLocal = mix(aFrom, aTo, uMorph);
  vPoint = orient(vLocal + vec3(0., 0., .16 * uMorph + .06));
  vNormal = orient(mix(normalize(aNormalFrom), normalize(aNormalTo), uMorph));
  vMetal = aMetal;
  float depth = 5.0 - vPoint.z;
  gl_Position = vec4(vPoint.xy * uViewport * uSpread, depth * 1.04 - .82, depth);
}
`;

const fragmentShader = `
precision mediump float;
uniform float uScan;
varying vec3 vNormal, vPoint, vMetal, vLocal;
void main() {
  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 view = normalize(vec3(0., 0., 5.) - vPoint);
  vec3 reflection = reflect(-view, n);
  float key = max(dot(n, normalize(vec3(-.55,.8,1.))), 0.);
  float rim = pow(max(dot(reflection, normalize(vec3(.95,.25,.45))), 0.), 13.);
  float strip = pow(max(dot(reflection, normalize(vec3(-.5,.42,.85))), 0.), 5.);
  float brush = .985 + .015 * sin(length(vLocal.xy) * 590.);
  float sweep = 1. - smoothstep(.015,.075,abs(vLocal.x + .35 * vLocal.y - uScan));
  vec3 specular = vec3(1., .78, .49) * (.33 * rim + .32 * strip);
  vec3 linear = (vMetal * (.19 + .62 * key) + specular) * brush;
  linear += vec3(.38, .23, .095) * sweep * .62;
  gl_FragColor = vec4(pow(max(linear, vec3(0.)), vec3(.82)), 1.);
}
`;

function compileProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

export function createIris(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return null;
  const program = compileProgram(gl);
  const mesh = makeMesh();
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  const attributes = ['aFrom', 'aTo', 'aNormalFrom', 'aNormalTo', 'aMetal'];
  attributes.forEach((name, index) => {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 60, index * 12);
  });
  const uniforms = Object.fromEntries(['uViewport', 'uAngle', 'uMorph', 'uSpread', 'uScan'].map(name => [name, gl.getUniformLocation(program, name)]));
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.DEPTH_TEST);

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    const span = Math.min(canvas.width, canvas.height);
    gl.uniform2f(uniforms.uViewport, span / canvas.width, span / canvas.height);
  }
  function draw(progress, scan, x, y) {
    if (gl.isContextLost()) return false;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uniforms.uMorph, progress);
    gl.uniform1f(uniforms.uScan, scan);
    gl.uniform1f(uniforms.uSpread, mix(2.96, 2.68, progress));
    gl.uniform3f(uniforms.uAngle, mix(.51, .32, progress) - y * .12, mix(-.47, -.72, progress) + x * .13, mix(-.27, .20, progress));
    gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 15);
    return true;
  }
  return { resize, draw };
}
