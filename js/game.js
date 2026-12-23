import { createRoom, joinRoom } from './net.js';
let T;
const $ = (s) => document.querySelector(s),
  ART = {
    maps: ['assets/maps/breakfast-table.jpg', 'assets/maps/bath-time.jpg', 'assets/maps/greenhouse.jpg'],
    who: [
      'assets/characters/dollop.webp',
      'assets/characters/brine.webp',
      'assets/characters/crumb.webp',
      'assets/characters/popsy.webp',
      'assets/characters/mossop.webp',
      'assets/characters/duke-scoop.webp',
    ],
    tools: [
      'assets/tools/squeezy.webp',
      'assets/tools/colander.webp',
      'assets/tools/baster.webp',
      'assets/tools/ladle.webp',
    ],
  };
const bar = (p, t) => {
  const b = $('#bar');
  if (b) b.style.width = p + '%';
  if (t) $('#loadt').textContent = t;
  return new Promise((r) => setTimeout(r, 30));
};
try {
  T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
} catch (e) {
  try {
    T = await import('https://unpkg.com/three@0.170.0/build/three.module.min.js');
  } catch (e2) {
    $('#loadt').textContent = 'The 3D library could not load. Check your connection and reload.';
    throw e2;
  }
}
await bar(35, 'Melting the jelly');

/* ---------- helpers and saved settings ---------- */
const { PI, sin, cos, min, max, abs, hypot, random: rnd, floor, sign, atan2, sqrt } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  rr = (a, b) => a + rnd() * (b - a),
  pick = (a) => a[floor(rnd() * a.length)];
const angd = (a, b) => {
  let d = (a - b) % (2 * PI);
  if (d > PI) d -= 2 * PI;
  if (d < -PI) d += 2 * PI;
  return d;
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const INK = '#2a0b2e',
  MILK = '#fffaf0',
  LIME = '#a6ec12',
  JAM = '#ff3f7f',
  CUST = '#ffcf2e';
const COLORS = [LIME, '#12c9a4', '#ff9416', '#ff78c4', '#9a6bff', '#ff3a48', '#1fb4f5', '#ffdc2b'],
  TEAM = [LIME, JAM];
/* the cast */
const CAST = [
  { n: 'Dollop', bio: 'Bold, bouncy and always first to the biscuits.', bg: '#ff3f7f', sp: '#ff6f9f' },
  { n: 'Brine', bio: 'Spent a year in a jar. Came out with goggles.', bg: '#ffcf2e', sp: '#ffe27a' },
  { n: 'Crumb', bio: 'Low, wide and very hard to tip over.', bg: '#5b36e8', sp: '#7e5df5', lite: 1 },
  { n: 'Popsy', bio: 'Ninety per cent sugar. Zero per cent calm.', bg: '#18b6e6', sp: '#54cdf2' },
  { n: 'Mossop', bio: 'Half asleep. Still hits everything.', bg: '#a6ec12', sp: '#c4f55c' },
  { n: 'Duke Scoop', bio: 'Terribly polite about ruining your day.', bg: '#17c3a0', sp: '#55dcc1' },
];
const MODES = [
  ['ffa', 'Free-for-all'],
  ['team', 'Teams'],
  ['hold', 'Hold the jam'],
];
const DIFFS = [
  ['0', 'Mild'],
  ['1', 'Tangy'],
  ['2', 'Spicy'],
];
const RANKS = ['Drip', 'Dribble', 'Puddle', 'Spill', 'Flood', 'Catastrophe'];
const S = {
  name: 'Wobbles',
  color: 0,
  who: 0,
  mode: 'ffa',
  map: 0,
  diff: '0',
  bots: true,
  sens: 1,
  fov: 78,
  vol: 0.7,
  mus: 0.35,
  glow: true,
  auto: true,
  ass: true,
  inv: false,
  pad: false,
  padKnown: false,
  xp: 0,
};
try {
  const o = JSON.parse(localStorage.getItem('splodgeball') || '{}');
  for (const k in S) if (typeof o[k] === typeof S[k]) S[k] = o[k];
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem('splodgeball', JSON.stringify(S));
  } catch (e) {}
};
const level = (x) => floor(sqrt(x / 80)),
  lvAt = (l) => 80 * l * l,
  rankName = (l) => RANKS[min(5, floor(l / 3))];
let touch = matchMedia('(pointer:coarse)').matches;

/* ---------- renderer, scenes, glow pass ---------- */
const R = new T.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
R.autoClear = false;
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
R.toneMapping = T.NeutralToneMapping;
R.toneMappingExposure = 1;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(78, 1, 0.08, 260);
cam.rotation.order = 'YXZ';
const vs = new T.Scene(),
  vcam = new T.PerspectiveCamera(60, 1, 0.02, 20);
const hs = new T.Scene(),
  hcam = new T.PerspectiveCamera(30, 1, 0.1, 60);
{
  const d = new T.DirectionalLight(0xfff0dd, 1.7);
  d.position.set(3, 5, 4);
  vs.add(d);
  const e = new T.DirectionalLight(0xffffff, 2.1);
  e.position.set(-3, 6, 7);
  hs.add(e);
}
const hemi = new T.HemisphereLight(),
  sun = new T.DirectionalLight();
sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 2048 : 3072);
Object.assign(sun.shadow.camera, { left: -43, right: 43, top: 43, bottom: -43, near: 1, far: 150 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.06;
sun.shadow.radius = 3;
sun.shadow.autoUpdate = false;
scene.add(hemi, sun, sun.target);
let W = 1,
  H = 1,
  ratio = min(devicePixelRatio || 1, touch ? 1.6 : 2);
const fsq = new T.Mesh(new T.PlaneGeometry(2, 2)),
  fcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
let rtA, rtB, rtC;
const FV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fxm = (f, un) =>
  new T.ShaderMaterial({
    vertexShader: FV,
    fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform sampler2D b;uniform vec2 d;' + f,
    uniforms: { a: { value: null }, b: { value: null }, d: { value: new T.Vector2() }, ...un },
    depthTest: false,
    depthWrite: false,
  });
const brightM = fxm(
  'void main(){vec3 c=texture2D(a,u).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c,vec3(6.))*smoothstep(1.35,2.3,l),1.);}',
);
const blurM = fxm(
  'void main(){vec3 c=texture2D(a,u).rgb*.227;c+=(texture2D(a,u+d*1.385).rgb+texture2D(a,u-d*1.385).rgb)*.316;c+=(texture2D(a,u+d*3.231).rgb+texture2D(a,u-d*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}',
);
const outM = fxm(
  'void main(){vec3 c=texture2D(a,u).rgb+texture2D(b,u).rgb*.75;vec2 v=u-.5;c*=1.-dot(v,v)*.34;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
);
const pass = (m, to) => {
  fsq.material = m;
  R.setRenderTarget(to);
  R.render(fsq, fcam);
};
function size() {
  W = innerWidth;
  H = innerHeight;
  R.setPixelRatio(ratio);
  R.setSize(W, H, false);
  for (const c of [cam, vcam, hcam]) {
    c.aspect = W / H;
    c.updateProjectionMatrix();
  }
  for (const t of [rtA, rtB, rtC]) t?.dispose();
  const w = floor(W * ratio),
    h = floor(H * ratio),
    o = { type: T.HalfFloatType };
  rtA = new T.WebGLRenderTarget(w, h, { ...o, samples: touch ? 2 : 4 });
  rtB = new T.WebGLRenderTarget(w >> 2, h >> 2, o);
  rtC = new T.WebGLRenderTarget(w >> 2, h >> 2, o);
}
addEventListener('resize', size);
size();
function present(a, ac, b, bc) {
  const g = S.glow && !lowfx;
  R.setRenderTarget(g ? rtA : null);
  R.clear();
  R.render(a, ac);
  if (b) {
    R.clearDepth();
    R.render(b, bc);
  }
  if (!g) return;
  brightM.uniforms.a.value = rtA.texture;
  pass(brightM, rtB);
  for (const k of [1, 2.2]) {
    blurM.uniforms.a.value = rtB.texture;
    blurM.uniforms.d.value.set((k * 4) / (W * ratio), 0);
    pass(blurM, rtC);
    blurM.uniforms.a.value = rtC.texture;
    blurM.uniforms.d.value.set(0, (k * 4) / (H * ratio));
    pass(blurM, rtB);
  }
  outM.uniforms.a.value = rtA.texture;
  outM.uniforms.b.value = rtB.texture;
  pass(outM, null);
}
let lowfx = false;

/* soft studio reflections, tinted for each place */
const pm = new T.PMREMGenerator(R);
function studio(top, floorC, panel, k = 1) {
  const s = new T.Scene(),
    add = (g, c, m, x, y, z, ry = 0, rx = 0) => {
      const o = new T.Mesh(
        g,
        new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(m), side: T.DoubleSide }),
      );
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, 0);
      s.add(o);
    };
  add(new T.SphereGeometry(20, 24, 16), top, 0.55 * k, 0, 0, 0);
  add(new T.CircleGeometry(19, 24), floorC, 0.42 * k, 0, -4, 0, 0, -PI / 2);
  add(new T.PlaneGeometry(7, 5), panel, 7 * k, -6, 8, 5, -PI * 0.75, 0);
  add(new T.PlaneGeometry(4, 7), panel, 3.5 * k, 9, 4, -4, -1.1);
  add(new T.PlaneGeometry(9, 3), panel, 3 * k, 0, 13, 0, 0, PI / 2);
  add(new T.PlaneGeometry(3, 5), panel, 2.2 * k, -10, 3, -6, 1.1);
  return pm.fromScene(s, 0.03).texture;
}
const envs = [
  studio('#ffd9a6', '#e8754f', '#fff0d2', 0.95),
  studio('#a8dff5', '#f27aa6', '#ffffff', 0.92),
  studio('#5a5fd8', '#6b3a86', '#cfe0ff', 1),
];
vs.environment = envs[0];
hs.environment = studio('#fff0f4', '#c98bff', '#ffffff', 1.1);

/* ---------- materials: each kind has its own surface pattern ---------- */
const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
varying vec3 vP;float hgt=0.;`;
const PAT = {
  bread: [
    'float a=n3(p*1.1),b=n3(p*6.5);c*=.84+.28*a;float q=smoothstep(.62,.8,b);c*=1.-.3*q;hgt=a*.09-q*.05;',
    0.82,
  ],
  wood: [
    'float a=n3(vec3(p.x*.5,p.y*6.,p.z*.5)),b=n3(vec3(p.x*1.3,p.y*2.,p.z*9.));float q=.5+.5*sin((a*1.6+b*1.2+p.y*2.)*6.);c*=.86+.17*q;hgt=q*.004;',
    0.55,
  ],
  clay: ['float a=n3(p*2.2),b=n3(p*11.);c*=.86+.2*a+.08*b;hgt=b*.02+.012*sin(p.y*16.);', 0.85],
  cloth: [
    'float w=sin(p.x*24.)*sin((p.y+p.z)*24.);c*=.93+.08*w+.08*n3(p*1.6);hgt=w*.012+n3(p*1.3)*.08;',
    0.95,
  ],
  sponge: [
    'float a=n3(p*3.2),b=n3(p*8.);float q=smoothstep(.6,.72,a)+.7*smoothstep(.64,.76,b);c*=1.-.42*min(q,1.);hgt=-q*.12;',
    0.95,
  ],
  sugar: ['float a=n3(p*13.);c*=.88+.14*a;hgt=a*.05;c+=step(.93,h3(floor(p*18.)))*.35;', 0.6],
  leaf: ['float a=n3(p*2.);c*=.8+.35*a;', 0.5],
  ceramic: ['float a=n3(p*.8);c*=.97+.05*a;', 0.16],
  gloss: ['', 0.22],
  plastic: ['float b=n3(p*20.);hgt=b*.004;', 0.38],
  paper: ['float a=n3(p*9.);c*=.96+.05*a;', 0.8],
  metal: ['float a=n3(vec3(p.x*2.,p.y*30.,p.z*2.));c*=.9+.12*a;', 0.24, 1],
  soil: ['float a=n3(p*3.),b=n3(p*9.);c*=.6+.5*a+.3*b;hgt=a*.1+b*.1;', 0.95],
  glow: ['', 1],
};
const cache = {};
function mat(kind, color, ao) {
  const k = kind + (color || '') + (ao ? 'a' : '');
  if (cache[k]) return cache[k];
  if (kind === 'glow') {
    const m = new T.MeshBasicMaterial({ vertexColors: !color });
    m.color.set(color || '#fff').multiplyScalar(1.7);
    return (cache[k] = m);
  }
  const [code, rough, metal] = PAT[kind],
    m = new T.MeshStandardMaterial({
      color: color || '#fff',
      vertexColors: !color,
      roughness: rough,
      metalness: metal || 0,
      envMapIntensity: kind === 'metal' ? 1.3 : 0.62,
    });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n{vec3 p=vP,c=diffuseColor.rgb;${code}${ao ? 'c*=mix(vec3(.56,.44,.52),vec3(1.),smoothstep(-.1,1.5,p.y));' : ''}diffuseColor.rgb=c;}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n{float fd=1.-smoothstep(10.,34.,length(vViewPosition));if(fd>0.&&hgt!=0.){float h=hgt*fd;vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition),r1=cross(q1,normal),r2=cross(normal,q0);float dt=dot(q0,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(h)*r1+dFdy(h)*r2));}}`,
      );
  };
  m.customProgramCacheKey = () => kind + (ao ? 'a' : '');
  return (cache[k] = m);
}
/* slime: deep in the middle, bright at the rim, always wet */
function slimeMat(c, o = {}) {
  const m = new T.MeshStandardMaterial({
    color: c,
    roughness: 0.13,
    metalness: 0,
    emissive: c,
    emissiveIntensity: 0.1,
    envMapIntensity: 0.95,
    ...o,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{float f=1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);vec3 b=diffuseColor.rgb;outgoingLight=outgoingLight*mix(.86,1.08,f)+b*b*.05+(b+.12)*pow(f,2.6)*.6;}\n#include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'slime' + (o.vertexColors ? 1 : 0);
  return m;
}

/* ---------- geometry kit ---------- */
function rbox(w, h, d, r = 0.25, n = 3) {
  if (touch) n = min(n, 2);
  r = min(r, w / 2, h / 2, d / 2);
  const s = n * 2 + 1,
    g = new T.BoxGeometry(1, 1, 1, s, s, s),
    p = g.attributes.position,
    q = g.attributes.normal,
    v = new T.Vector3(),
    hs = 0.5 / s,
    b = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)];
    v.set(a[0] - sign(a[0]) * hs, a[1] - sign(a[1]) * hs, a[2] - sign(a[2]) * hs).normalize();
    p.setXYZ(i, b[0] * sign(a[0]) + v.x * r, b[1] * sign(a[1]) + v.y * r, b[2] * sign(a[2]) + v.z * r);
    q.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
/* profiles may be written in either direction; this makes them face outward */
const ccw = (p) => {
  let a = 0;
  p.forEach((q, i) => {
    const n = p[(i + 1) % p.length];
    a += q[0] * n[1] - n[0] * q[1];
  });
  return a < 0 ? [...p].reverse() : p;
};
const sg = (n) => (touch ? max(6, floor(n * 0.72)) : n);
const v2 = (a) => new T.Vector2(max(0, a[0]), a[1]);
/* turned shape with flat sides and soft corners */
const turn = (pts, seg = 28) => {
  const o = [];
  pts = ccw(pts);
  pts.forEach((p, i) => {
    if (i) {
      const q = pts[i - 1],
        l = hypot(p[0] - q[0], p[1] - q[1]);
      if (l > 0.12) {
        const k = min(0.25, 0.05 / l);
        o.push([lerp(q[0], p[0], k), lerp(q[1], p[1], k)], [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]);
      }
    }
    o.push(p);
  });
  return new T.LatheGeometry(o.map(v2), sg(seg));
};
/* turned shape with a flowing profile */
const flow = (pts, seg = 28, n = 24) =>
  new T.LatheGeometry(
    new T.SplineCurve(ccw(pts).map(v2)).getPoints(sg(n)).map((p) => v2([p.x, p.y])),
    sg(seg),
  );
const ball = (r, w = 18, h = 12, ...a) => new T.SphereGeometry(r, sg(w), sg(h), ...a),
  rod = (a, b, h, s = 14) => new T.CylinderGeometry(a, b, h, s),
  ring = (r, t, s = 8, n = 24, a) => new T.TorusGeometry(r, t, s, n, a);
const tube = (pts, r, s = 8, n = 20) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n, r, s);
function warp(g, f) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
}
function leaf(l, w, bend = 0.5, fold = 0.25) {
  const g = new T.PlaneGeometry(1, 1, 6, 10);
  return warp(g, (x, y) => {
    const t = y + 0.5,
      q = w * sin(PI * min(1, t * 0.92 + 0.06)) ** 0.8;
    return [x * q, t * l * cos(bend * t * 0.8), abs(x) * q * fold - l * t * t * bend * 0.6];
  });
}
function slab(shape, d, b = 0.08, seg = 8) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: max(0.01, d - b * 2),
    bevelEnabled: true,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 3,
    curveSegments: seg,
  });
  g.translate(0, 0, -d / 2 + b);
  return g;
}
/* a pool of slime with lobes and dribbles over the edge */
const pool = (r, h, n = 9, w = 0.12, ph = 0) =>
  warp(
    new T.LatheGeometry(
      [
        [r, 0],
        [r * 0.96, h * 0.45],
        [r * 0.82, h * 0.9],
        [r * 0.5, h],
        [0, h],
      ].map(v2),
      48,
    ),
    (x, y, z) => {
      const a = atan2(z, x),
        k = 1 + w * sin(a * n + ph) + w * 0.6 * sin(a * ((n * 0.5) | 0) + ph * 2);
      return [x * k, y, z * k];
    },
  );
/* put() adds to the current model; everything of one kind becomes one mesh */
let bag = null;
const CC = new T.Color(),
  MM = new T.Matrix4(),
  NM = new T.Matrix3(),
  EU = new T.Euler(),
  QQ = new T.Quaternion(),
  VV = new T.Vector3(),
  VS = new T.Vector3();
function put(g, kind, color, x = 0, y = 0, z = 0, o = {}) {
  const b = (bag[kind] ??= { p: [], n: [], c: [], i: [] }),
    P = g.attributes.position,
    N = g.attributes.normal,
    base = b.p.length / 3,
    s = o.s ?? 1,
    fn = typeof color === 'function';
  MM.compose(
    VV.set(x, y, z),
    QQ.setFromEuler(EU.set(o.rx || 0, o.ry || 0, o.rz || 0, o.o || 'YXZ')),
    typeof s === 'number' ? VS.setScalar(s) : VS.set(...s),
  );
  NM.getNormalMatrix(MM);
  if (!fn) CC.set(color);
  for (let i = 0; i < P.count; i++) {
    if (fn) CC.set(color(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)));
    VV.fromBufferAttribute(P, i).applyMatrix4(MM);
    b.p.push(VV.x, VV.y, VV.z);
    VV.fromBufferAttribute(N, i).applyMatrix3(NM).normalize();
    b.n.push(VV.x, VV.y, VV.z);
    b.c.push(CC.r, CC.g, CC.b);
  }
  if (g.index) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i++) b.i.push(a[i] + base);
  } else for (let i = 0; i < P.count; i++) b.i.push(base + i);
  g.dispose();
}
function model(fn, { ao = false, sm = null, shadow = false } = {}) {
  const old = bag;
  bag = {};
  fn();
  const g = new T.Group();
  for (const k in bag) {
    const b = bag[k],
      q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    q.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
    q.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
    q.setIndex(b.i);
    const [kind, flag] = k.split(':');
    const m = new T.Mesh(
      q,
      kind === 'slime'
        ? sm || (cache.sl ??= slimeMat('#fff', { vertexColors: true, emissive: '#000000' }))
        : kind === 'sky'
          ? (cache.sky ??= new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }))
          : kind === 'glass'
            ? (cache.glass ??= new T.MeshStandardMaterial({
                color: '#eafcff',
                transparent: true,
                opacity: 0.26,
                roughness: 0.05,
                envMapIntensity: 1.6,
                depthWrite: false,
              }))
            : mat(kind, null, ao && !flag),
    );
    if (kind === 'leaf') m.material.side = T.DoubleSide;
    m.castShadow = m.receiveShadow = shadow && !flag && kind !== 'glow' && kind !== 'sky' && kind !== 'glass';
    if (kind === 'glass') m.renderOrder = 3;
    g.add(m);
  }
  bag = old;
  return g;
}
const mesh = (g, m, x = 0, y = 0, z = 0, p) => {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  if (p) p.add(o);
  return o;
};
function tex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  if (rx) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
  }
  return t;
}

/* ---------- maps ----------
   A hop clears about 2.3. Low things are about 1.2 (one hop) and each level above is about 1.2 more, so every
   surface can be used. Raised routes are 2.9, which leaves room to run underneath. Anything drawn at body
   height needs a solid, and nothing random may be solid: friends' browsers must agree on the layout. */
let solids = [],
  world = null,
  pads = [],
  picks = [],
  spots = [],
  nav = [],
  A = 30,
  fly = [],
  /* see "happenings": timed events, things that burst, and what they do to the floor */
  acts = [],
  breaks = [],
  funs = [],
  water = 0,
  wet = 0,
  wash = false,
  spill = null,
  floorM = null;
const SQ = Math.SQRT1_2,
  STEP = 0.62,
  HT = 1.7,
  RAD = 0.5;
const solidB = (x, y, z, w, h, d) =>
  solids.push({ t: 'b', x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2 });
const solidC = (x, y, z, r, h) => solids.push({ t: 'c', x, z, r, y0: y, y1: y + h });
const box = (x, y, z, w, h, d, kind, c, r = 0.25, n = 3) => {
  solidB(x, y, z, w, h, d);
  put(rbox(w, h, d, r, n), kind, c, x, y + h / 2, z);
};
/* dir: 0 rises toward +x, 1 toward -x, 2 toward +z, 3 toward -z */
const ramp = (x, z, w, d, h, dir, kind, c, y = 0, slats) => {
  solids.push({ t: 'r', x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, dir });
  const al = dir < 2 ? w : d,
    wd = dir < 2 ? d : w,
    s = new T.Shape([
      new T.Vector2(-al / 2, 0),
      new T.Vector2(al / 2, 0),
      new T.Vector2(al / 2, h),
      new T.Vector2(-al / 2, 0.03),
    ]),
    g = new T.ExtrudeGeometry(s, { depth: wd, bevelEnabled: false });
  g.translate(0, 0, -wd / 2);
  const ry = [0, PI, -PI / 2, PI / 2][dir];
  put(g, kind, c, x, y, z, { ry });
  const L = hypot(al, h),
    a = atan2(h, al);
  for (const e of [1, -1]) {
    const g2 = rbox(L, 0.22, 0.26, 0.1, 2);
    g2.rotateZ(a);
    g2.translate(0, h / 2 + 0.03, e * (wd / 2 - 0.05));
    put(g2, kind, slats || c, x, y, z, { ry });
  }
  if (slats)
    for (let i = 1; i < L; i += 1.1) {
      const t = i / L - 0.5,
        g2 = rbox(0.16, 0.05, wd - 0.4, 0.02, 1);
      g2.rotateZ(a);
      g2.translate(t * al, h / 2 + t * h + 0.012, 0);
      put(g2, kind, slats, x, y, z, { ry });
    }
};
const rot = (f) => {
  for (let k = 0; k < 4; k++)
    f(
      (x, z) =>
        [
          [x, z],
          [-z, x],
          [-x, -z],
          [z, -x],
        ][k],
      (w, d) => (k % 2 ? [d, w] : [w, d]),
      k,
      (dir) =>
        [
          [0, 1, 2, 3],
          [2, 3, 1, 0],
          [1, 0, 3, 2],
          [3, 2, 0, 1],
        ][k][dir],
      (-k * PI) / 2,
    );
};
const pad = (x, z, y = 0, v = 17, c = JAM) => pads.push({ x, y, z, r: 1.7, v, c });
const decal = (x, y, z, w, h, ry, draw, px = 384, rough = 0.5, ao = true) => {
  const m = mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({
      map: tex(px, floor((px * h) / w), draw),
      roughness: rough,
      envMapIntensity: 0.6,
    }),
    x,
    y,
    z,
    world,
  );
  m.rotation.y = ry;
  m.receiveShadow = true;
  return m;
};
const band = (x, y, z, r, h, draw, rt = r) => {
  const m = mesh(
    new T.CylinderGeometry(rt, r, h, 32, 1, true),
    new T.MeshStandardMaterial({
      map: tex(1024, floor((1024 * h) / (6.283 * r)), draw),
      roughness: 0.45,
      envMapIntensity: 0.6,
    }),
    x,
    y + h / 2,
    z,
    world,
  );
  m.receiveShadow = true;
  return m;
};
const F = (g, s) => (g.font = `800 ${s}px "Baloo 2","Trebuchet MS",sans-serif`);
/* printed jelly face used on packaging */
function face(g, x, y, r, c) {
  g.save();
  g.translate(x, y);
  g.lineWidth = r * 0.09;
  g.strokeStyle = INK;
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * 6.283,
      q = r * (1 + 0.09 * sin(a * 9));
    g.lineTo(cos(a) * q, sin(a) * q);
  }
  g.fill();
  g.stroke();
  for (const s of [-1, 1]) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(s * r * 0.33, -r * 0.2, r * 0.28, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(s * r * 0.28, -r * 0.17, r * 0.14, 0, 7);
    g.fill();
  }
  g.beginPath();
  g.moveTo(-r * 0.4, r * 0.24);
  g.quadraticCurveTo(0, r * 0.34, r * 0.4, r * 0.24);
  g.quadraticCurveTo(r * 0.32, r * 0.66, 0, r * 0.66);
  g.quadraticCurveTo(-r * 0.32, r * 0.66, -r * 0.4, r * 0.24);
  g.fill();
  g.restore();
}
function burstBg(g, w, h, a, b, cy = 0.6) {
  g.fillStyle = a;
  g.fillRect(0, 0, w, h);
  g.fillStyle = b;
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * 6.283;
    g.beginPath();
    g.moveTo(w / 2, h * cy);
    g.lineTo(w / 2 + cos(t) * h * 1.4, h * cy + sin(t) * h * 1.4);
    g.lineTo(w / 2 + cos(t + 0.2) * h * 1.4, h * cy + sin(t + 0.2) * h * 1.4);
    g.fill();
  }
}
function otext(g, t, x, y, s, f, sw = 0.2) {
  F(g, s);
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.lineWidth = s * sw;
  g.strokeStyle = INK;
  g.strokeText(t, x, y);
  g.fillStyle = f;
  g.fillText(t, x, y);
}
function ground(t, rough, edge, ec, env = 0.5) {
  const m = mesh(
    new T.PlaneGeometry(A * 2, A * 2),
    new T.MeshStandardMaterial({ map: t, roughness: rough, envMapIntensity: env }),
    0,
    0,
    0,
    world,
  );
  m.rotation.x = -PI / 2;
  m.receiveShadow = true;
  floorM = m.material;
  /* soft contact shading baked from the layout */
  const N = 1024,
    k = N / (A * 2),
    ao = mesh(
      new T.PlaneGeometry(A * 2, A * 2),
      new T.MeshBasicMaterial({
        color: '#3b0a35',
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        alphaMap: tex(N, N, (g) => {
          g.fillStyle = '#000';
          g.fillRect(0, 0, N, N);
          g.shadowColor = '#8a8a8a';
          g.fillStyle = '#8a8a8a';
          const off = 5000;
          g.shadowOffsetX = off;
          for (const bl of [60, 22]) {
            g.shadowBlur = bl;
            for (const s of solids) {
              if (s.y0 > 1 || s.edge) continue;
              g.beginPath();
              if (s.t === 'c') g.arc((s.x + A) * k - off, (s.z + A) * k, s.r * k, 0, 7);
              else g.rect((s.x0 + A) * k - off, (s.z0 + A) * k, (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
              g.fill();
            }
            g.lineWidth = 24;
            g.strokeStyle = '#8a8a8a';
            g.strokeRect(-12 - off, -12, N + 24, N + 24);
          }
        }),
      }),
      0,
      0.012,
      0,
      world,
    );
  ao.rotation.x = -PI / 2;
  for (const [x, z, w, d] of [
    [0, A + 0.75, A * 2 + 3, 1.5],
    [0, -A - 0.75, A * 2 + 3, 1.5],
    [A + 0.75, 0, 1.5, A * 2 + 3],
    [-A - 0.75, 0, 1.5, A * 2 + 3],
  ]) {
    put(rbox(w, 3.4, d, 0.65, 4), edge, ec, x, 1.7, z);
    put(rbox(w + 0.2, 0.5, d + 0.2, 0.22), edge, ec, x, 0.25, z);
  }
}
const walls = () => {
  for (const [x, z, w, d] of [
    [0, A + 0.75, A * 2 + 3, 1.5],
    [0, -A - 0.75, A * 2 + 3, 1.5],
    [A + 0.75, 0, 1.5, A * 2 + 3],
    [-A - 0.75, 0, 1.5, A * 2 + 3],
  ]) {
    solidB(x, 0, z, w, 60, d);
    solids.at(-1).edge = true;
  }
};
function sky(stops) {
  const a = stops.map((s) => [s[0], new T.Color(s[1])]);
  put(ball(210, 32, 24), 'sky', (x, y) => {
    const h = y / 210;
    for (let i = 1; i < a.length; i++)
      if (h < a[i][0])
        return CC.lerpColors(a[i - 1][1], a[i][1], clamp((h - a[i - 1][0]) / (a[i][0] - a[i - 1][0]), 0, 1));
    return a.at(-1)[1];
  });
}
const light = (sc, gc, i, dc, di, x, y, z, e) => {
  hemi.color.set(sc);
  hemi.groundColor.set(gc);
  hemi.intensity = i;
  sun.color.set(dc);
  sun.intensity = di;
  sun.position.set(x, y, z);
  scene.environment = vs.environment = envs[e];
};
const beam = (x, y, z, w, l, rx, rz, c, o) => {
  const m = mesh(
    new T.PlaneGeometry(w, l),
    new T.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: o,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
      alphaMap: tex(64, 128, (g) => {
        const q = g.createLinearGradient(0, 0, 64, 0);
        q.addColorStop(0, '#000');
        q.addColorStop(0.5, '#fff');
        q.addColorStop(1, '#000');
        g.fillStyle = q;
        g.fillRect(0, 0, 64, 128);
        const v = g.createLinearGradient(0, 0, 0, 128);
        v.addColorStop(0, '#0000');
        v.addColorStop(1, '#000');
        g.fillStyle = v;
        g.fillRect(0, 0, 64, 128);
      }),
    }),
    x,
    y,
    z,
    world,
  );
  m.rotation.set(rx, 0, rz);
};
const jar = (x, y, z, r, h, c, lid, f = '') => {
  put(
    turn(
      [
        [0, 0],
        [r - 0.6, 0],
        [r, 0.8],
        [r, h - 2],
        [r - 1.2, h - 0.6],
        [r - 1.2, h],
      ],
      26,
    ),
    'gloss' + f,
    c,
    x,
    y,
    z,
  );
  put(
    turn(
      [
        [0, 0],
        [r - 0.7, 0],
        [r - 0.5, 0.3],
        [r - 0.5, 2],
        [r - 0.8, 2.3],
        [0, 2.3],
      ],
      26,
    ),
    'metal' + f,
    lid,
    x,
    y + h,
    z,
  );
};
const pot = (x, z, r, h, rt, rim = 0.7, c = '#d9643c') =>
  put(
    turn(
      [
        [0, 0],
        [r, 0],
        [rt, h],
        [rt + rim * 0.45, h],
        [rt + rim * 0.45, h + rim],
        [rt - 0.1, h + rim],
        [rt - 0.25, h + rim - 0.08],
        [0, h + rim - 0.08],
      ],
      36,
    ),
    'clay',
    (px, py, pz, nx, ny) => (py > h + rim - 0.45 && ny > 0.8 && hypot(px, pz) < rt - 0.3 ? '#4a2a24' : c),
    x,
    0,
    z,
  );
/* clumps of leaves for pots and backdrops */
const plant = (x, y, z, n, l, w, cs, f = '', up = 0.7) => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + x,
      t = i / n;
    put(leaf(l * rr(0.75, 1.15), w, rr(0.7, 1.3)), 'leaf' + f, pick(cs), x, y, z, {
      ry: a,
      rx: -lerp(0.15, up + 0.4, t),
    });
  }
};
const shroom = (x, z, y0, h, r, c, spot = '#fffaf0', solid = true) => {
  put(
    flow(
      [
        [0, 0],
        [r * 0.34, 0.02],
        [r * 0.27, h * 0.3],
        [r * 0.2, h * 0.7],
        [r * 0.26, h],
      ],
      18,
      14,
    ),
    'plastic',
    '#ffeccb',
    x,
    y0,
    z,
  );
  put(
    flow(
      [
        [r * 0.24, 0.02],
        [r * 0.6, -0.06 * r],
        [r * 0.96, -0.1 * r],
        [r * 1.02, 0.02 * r],
        [r * 0.88, 0.24 * r],
        [r * 0.5, 0.42 * r],
        [0, 0.48 * r],
      ],
      34,
      26,
    ),
    'gloss',
    (px, py, pz, nx, ny) => (ny < -0.2 ? '#ffd9c2' : c),
    x,
    y0 + h,
    z,
  );
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      q = r * sqrt((i + 0.5) / 9.5) * 0.86,
      yy = 0.48 * r * (1 - (q / r) ** 2.4) * 0.96;
    put(ball(r * rr(0.07, 0.13), 12, 8), 'gloss', spot, x + cos(a) * q, y0 + h + yy, z + sin(a) * q, {
      s: [1, 0.4, 1],
    });
  }
  put(ring(r * 0.62, r * 0.05, 6, 30), 'glow', c, x, y0 + h - 0.05 * r, z, { rx: PI / 2 });
};

const MAPS = [
  {
    name: 'Breakfast table',
    shot: [24, 10, 25, -4, 0, -6],
    build() {
      A = 30;
      sky([
        [-0.2, '#ffe9c4'],
        [0.1, '#ffd9a0'],
        [0.7, '#ffbf86'],
      ]);
      scene.fog = new T.Fog('#ffc98f', 70, 330);
      light('#ffeacb', '#e8674a', 0.62, '#ffdba6', 2.7, 34, 46, 20, 0);
      walls();
      /* pancakes in the middle, on a striped plate */
      solidC(0, 0, 0, 9.4, 0.45);
      put(
        turn(
          [
            [0, 0.12],
            [5.5, 0.12],
            [6, 0],
            [6.3, 0.1],
            [9.2, 0.38],
            [9.4, 0.46],
            [9.2, 0.52],
            [6.6, 0.42],
            [0, 0.42],
          ],
          64,
        ),
        'ceramic',
        (x, y, z) => {
          const r = hypot(x, z);
          return r > 9.1 || (r > 7.7 && r < 8.05) || (r > 8.2 && r < 8.35) ? '#2f7bff' : '#ffffff';
        },
        0,
        0,
        0,
      );
      for (const [x, y, z, r] of [
        [0, 0.45, 0, 7],
        [0.3, 1, 0.1, 6],
        [-0.2, 1.55, -0.2, 5],
        [0, 2.1, 0, 4],
      ]) {
        solidC(x, y, z, r, 0.55);
        put(
          warp(
            turn(
              [
                [0, 0],
                [r - 0.3, 0],
                [r, 0.16],
                [r, 0.38],
                [r - 0.25, 0.55],
                [0, 0.55],
              ],
              48,
            ),
            (a, b, c) => {
              const t = atan2(c, a),
                k = 1 + 0.012 * sin(t * 5 + r);
              return [a * k, b, c * k];
            },
          ),
          'bread',
          (a, b, c, nx, ny) => {
            const q = hypot(a, c) / r;
            return ny > 0.6
              ? q > 0.93
                ? '#f3c078'
                : q < 0.8
                  ? '#cf8030'
                  : '#de9440'
              : ny < -0.5
                ? '#cf8030'
                : '#ffdb98';
          },
          x,
          y,
          z,
        );
      }
      put(pool(3.3, 0.09, 8, 0.13, 1), 'slime', '#b04a06', 0, 2.64, 0);
      for (const [a, l] of [
        [0.4, 1.5],
        [1.5, 0.9],
        [2.5, 1.9],
        [3.7, 1.1],
        [4.9, 1.6],
        [5.6, 0.7],
      ]) {
        const x = cos(a),
          z = sin(a);
        put(
          tube(
            [
              [x * 2.8, 2.7, z * 2.8],
              [x * 3.85, 2.7, z * 3.85],
              [x * 4.08, 2.5, z * 4.08],
              [x * 4.1, 2.65 - l * 0.45, z * 4.1],
            ],
            0.24,
            8,
            14,
          ),
          'slime',
          '#b04a06',
        );
        put(ball(0.29), 'slime', '#b04a06', x * 4.1, 2.62 - l * 0.45, z * 4.1);
      }
      box(0, 2.65, 0, 1.8, 0.55, 1.8, 'plastic', '#ffe67a', 0.14);
      put(rbox(1.5, 0.05, 1.5, 0.02), 'gloss', '#fff0a8', 0, 3.21, 0);
      for (const [x, z] of [
        [7.9, 2.2],
        [7.3, 3.6],
        [-7.8, -2.6],
        [-8, 2.9],
        [2.6, -7.9],
        [1.2, -8.2],
      ]) {
        solidC(x, 0.45, z, 0.5, 0.85);
        put(ball(0.55), 'plastic', '#4a4fc9', x, 0.8, z);
        put(ring(0.15, 0.06, 6, 10), 'plastic', '#2d2f8f', x, 1.32, z, { rx: PI / 2 });
      }
      const cereal = [
        ['OAT', 'CLOUDS', '#1597c4', '#2fb4de', '#ffdc2b'],
        ['CORN', 'COMETS', '#ff7a1f', '#ff9742', '#a6ec12'],
        ['RICE', 'BLIMPS', '#6a3fe0', '#835bf0', '#ff78c4'],
        ['BRAN', 'BOATS', '#16a866', '#2ec382', '#ff9416'],
      ];
      rot((p, q, k, d, r) => {
        let [x, z] = p(25.5, 2),
          [w, e] = q(2.4, 6);
        const [n1, n2, bg, b2, fc] = cereal[k];
        box(x, 0, z, w, 8, e, 'paper', bg, 0.08, 1);
        for (const s of [0, 1]) {
          const ry = r + PI / 2 + s * PI,
            o = 1.215;
          decal(x + sin(ry) * o, 4, z + cos(ry) * o, 5.9, 7.9, ry, (g, w, h) => {
            burstBg(g, w, h, bg, b2);
            otext(g, n1, w / 2, h * 0.2, 96, MILK);
            otext(g, n2, w / 2, h * 0.335, 72, CUST);
            g.fillStyle = MILK;
            g.strokeStyle = INK;
            g.lineWidth = 7;
            face(g, w * 0.5, h * 0.54, 74, fc);
            g.beginPath();
            g.moveTo(w * 0.12, h * 0.68);
            g.lineTo(w * 0.88, h * 0.68);
            g.quadraticCurveTo(w * 0.84, h * 0.88, w * 0.5, h * 0.88);
            g.quadraticCurveTo(w * 0.16, h * 0.88, w * 0.12, h * 0.68);
            g.fill();
            g.stroke();
            for (let i = 0; i < 22; i++) {
              g.fillStyle = pick(['#f5b04a', '#e08a26', '#ffcf7a']);
              g.beginPath();
              g.arc(rr(w * 0.17, w * 0.83), h * 0.68 + rr(-13, 7), 13, 0, 7);
              g.fill();
              g.lineWidth = 3;
              g.stroke();
              g.fillStyle = '#0003';
              g.beginPath();
              g.arc(rr(w * 0.17, w * 0.83), h * 0.68, 3, 0, 7);
              g.fill();
            }
            F(g, 22);
            g.fillStyle = MILK;
            g.fillText('Now with 20% more crumbs', w / 2, h * 0.95);
          });
          const sy = r + s * PI;
          decal(
            x + sin(sy) * 3.015,
            4,
            z + cos(sy) * 3.015,
            2.3,
            7.9,
            sy,
            (g, w, h) => {
              g.fillStyle = b2;
              g.fillRect(0, 0, w, h);
              g.fillStyle = MILK;
              g.fillRect(26, h * 0.36, w - 52, h * 0.56);
              g.fillStyle = INK;
              F(g, 38);
              g.textAlign = 'center';
              g.fillText('Inside', w / 2, h * 0.36 + 48);
              for (let i = 0; i < 11; i++) {
                g.fillRect(44, h * 0.36 + 72 + i * 32, i % 3 ? 120 : 200, 8);
                g.fillRect(w - 90, h * 0.36 + 72 + i * 32, 44, 8);
              }
              face(g, w / 2, h * 0.19, 72, fc);
            },
            256,
          );
        }
        for (const s of [1, -1]) {
          const g = rbox(5.8, 0.08, 1.2, 0.03, 1);
          g.translate(0, 0, 0.6 * s);
          g.rotateX(s * -0.75);
          g.translate(0, 8, s * 1.14);
          put(g, 'paper', b2, x, 0, z, { ry: r + PI / 2 });
        }
        /* butter blocks in foil */
        [x, z] = p(19, -14);
        [w, e] = q(6, 6);
        box(x, 0, z, w, 2.4, e, 'plastic', '#ffe071', 0.22);
        put(
          rbox(6.16, 1.3, 6.16, 0.2),
          'paper',
          (a, b) => (floor((a + b + 9) * 1.1) % 2 ? '#ffffff' : '#4aa3ff'),
          x,
          0.65,
          z,
        );
        /* cheese knife ramp */
        [x, z] = p(12.5, -13);
        [w, e] = q(7, 3.2);
        ramp(x, z, w, e, 2.4, d(0), 'metal', '#dfe7ef');
        /* a baguette bridge from the butter to a mug, propped on an egg cup */
        [x, z] = p(19, -0.65);
        [w, e] = q(2.6, 20.7);
        solidB(x, 1.95, z, w, 0.95, e);
        put(
          warp(rbox(20.8, 0.97, 2.7, 0.42, 6), (x, y, z) => [
            x,
            y,
            z * (1 - 0.12 * clamp((abs(x) - 8.6) / 1.8, 0, 1) ** 2),
          ]),
          'bread',
          (a, b) => (b > 0.1 ? '#c67726' : '#e9ad5e'),
          x,
          2.42,
          z,
          { ry: r + PI / 2 },
        );
        for (let i = -4; i < 5; i++) {
          [x, z] = p(19, -0.65 + i * 2.2);
          put(ball(1, 16, 8), 'bread', '#ffe3ab', x, 2.86, z, { s: [0.5, 0.08, 1.15], ry: r + PI / 2 + 0.5 });
        }
        [x, z] = p(19, -1);
        solidC(x, 0, z, 0.95, 1.95);
        put(
          flow(
            [
              [0, 0],
              [1.1, 0.02],
              [1.05, 0.2],
              [0.5, 0.45],
              [0.48, 0.75],
              [0.85, 1.15],
              [0.95, 1.6],
              [0.85, 1.98],
              [0, 1.98],
            ],
            26,
            30,
          ),
          'ceramic',
          (a, b) => (b > 1.4 && b < 1.6 ? '#2f7bff' : '#ffffff'),
          x,
          0,
          z,
        );
        /* mugs with tea */
        [x, z] = p(19, 12);
        const mc = [JAM, '#ffcf2e', '#1fb4f5', '#7ed957'][k];
        solidC(x, 0, z, 2.4, 2.88);
        put(
          turn(
            [
              [0, 0],
              [1.9, 0],
              [2.1, 0.15],
              [2.4, 0.6],
              [2.4, 2.78],
              [2.33, 2.9],
              [2.18, 2.9],
              [2.1, 2.8],
              [2.1, 2.5],
              [0, 2.5],
            ],
            40,
          ),
          'ceramic',
          (a, b) => ((b > 1.9 && b < 2.3) || (b > 0.7 && b < 0.85) ? MILK : mc),
          x,
          0,
          z,
        );
        put(
          new T.CircleGeometry(2.12, 30),
          'gloss',
          ['#a8521a', '#5a2c17', '#a8521a', '#d9924f'][k],
          x,
          2.82,
          z,
          { rx: -PI / 2 },
        );
        const g = ring(0.8, 0.28, 10, 22);
        g.translate(2.5, 1.4, 0);
        put(g, 'ceramic', mc, x, 0, z, { ry: r - PI / 4 });
        [x, z] = p(19 + 2.95 * SQ, 12 + 2.95 * SQ);
        solidC(x, 0, z, 0.55, 2.4);
        /* sugar lump steps up to the mug */
        for (const [u, h] of [
          [24.5, 1.25],
          [22.5, 2.5],
        ]) {
          [x, z] = p(u, 12);
          solidB(x, 0, z, 1.95, h, 1.95);
          for (let i = 0; i < h; i += 1.25)
            put(rbox(1.95, 1.25, 1.95, 0.11), 'sugar', i ? '#fff' : '#fff3e4', x, i + 0.625, z);
        }
        /* a slice of toast on its edge, jam side out */
        [x, z] = p(13, 3.5);
        [w, e] = q(1.2, 4);
        solidB(x, 0, z, w, 1.28, e);
        {
          const s = new T.Shape();
          s.moveTo(-2.3, 0);
          s.lineTo(2.3, 0);
          s.quadraticCurveTo(2.42, 0, 2.42, 0.2);
          s.lineTo(2.3, 1.2);
          s.quadraticCurveTo(2.75, 2.15, 1.6, 2.12);
          s.lineTo(-1.6, 2.12);
          s.quadraticCurveTo(-2.75, 2.15, -2.3, 1.2);
          s.lineTo(-2.42, 0.2);
          s.quadraticCurveTo(-2.42, 0, -2.3, 0);
          put(
            slab(s, 1.2, 0.1),
            'bread',
            (a, b, c, nx, ny, nz) => (abs(nz) > 0.8 ? '#f5c478' : '#a85d20'),
            x,
            0,
            z,
            { ry: r + PI / 2, s: [0.83, 0.605, 1] },
          );
          const g = pool(0.85, 0.1, 6, 0.16, k);
          g.rotateX(PI / 2);
          g.scale(1.9, 0.85, 1);
          g.translate(0, 1.05, 0.6);
          put(g, 'slime', [JAM, '#ff9416', JAM, '#8b3fd6'][k], x, 0, z, {
            ry: r - PI / 2,
            s: [0.83, 0.605, 1],
          });
        }
        /* biscuits */
        [x, z] = p(15.9, -4.5);
        solidB(x, 0, z, 3, 1.2, 3);
        for (let i = 0; i < 2; i++) {
          put(rbox(3 - i * 0.1, 0.5, 3 - i * 0.1, 0.14), 'bread', '#eab160', x, 0.25 + i * 0.7, z, {
            ry: i * 0.07,
          });
          for (let a = -1; a < 2; a++)
            for (let b = -1; b < 2; b++)
              if (i) put(rod(0.07, 0.07, 0.04, 8), 'bread', '#9c5f24', x + a * 0.8, 1.2, z + b * 0.8);
        }
        put(rbox(2.7, 0.22, 2.7, 0.1), 'gloss', '#fff3dc', x, 0.6, z);
        /* sauce bottles */
        [x, z] = p(26, 25);
        const sc = ['#f0203c', '#ffb400', '#f0203c', '#5c9e22'][k];
        const bottle = breakable(
          x,
          z,
          1.8,
          sc,
          () => {
            solidC(x, 0, z, 1.8, 6.5);
            solidC(x, 6.5, z, 0.9, 1.4);
          },
          () => {
            put(
              turn(
                [
                  [0, 0],
                  [1.55, 0],
                  [1.8, 0.25],
                  [1.8, 4.3],
                  [1.5, 5.5],
                  [0.75, 6.4],
                  [0.75, 6.6],
                ],
                32,
              ),
              'gloss',
              sc,
              0,
              0,
              0,
            );
            put(
              turn(
                [
                  [0, 0],
                  [0.95, 0],
                  [0.95, 0.55],
                  [0.6, 0.8],
                  [0.25, 1.5],
                  [0, 1.5],
                ],
                20,
              ),
              'plastic',
              MILK,
              0,
              6.45,
              0,
            );
          },
        );
        bottle.m.add(
          band(0, 1.1, 0, 1.82, 2.7, (g, w, h) => {
            g.fillStyle = MILK;
            g.fillRect(0, 0, w, h);
            for (let i = 0; i < 2; i++) {
              face(g, w * (0.13 + i * 0.5), h / 2, h * 0.34, sc);
              g.fillStyle = INK;
              F(g, h * 0.36);
              g.textAlign = 'center';
              g.fillText(['RED', 'MUSTY', 'RED', 'PICKLY'][k], w * (0.35 + i * 0.5), h * 0.5);
              F(g, h * 0.2);
              g.fillText('SAUCE', w * (0.35 + i * 0.5), h * 0.74);
            }
          }),
        );
        if (k % 2 === 0) {
          [x, z] = p(8.5, 25.5);
          toaster(x, z);
          [x, z] = p(12.35, 25.5);
          box(x, 0, z, 2.4, 1, 2.4, 'plastic', '#ffe071', 0.16);
          put(rbox(2.5, 0.5, 2.5, 0.12), 'paper', '#4aa3ff', x, 0.25, z);
        }
        [x, z] = p(24.5, 18.5);
        pad(x, z, 0, 16, [JAM, '#ff9416', '#8b5cf6', '#12c9a4'][k]);
        [x, z] = p(19, -14);
        picks.push({ x, z, y: 2.4, k: k % 2 ? 'fizz' : 'jam' });
        [x, z] = p(8, 11);
        picks.push({ x, z, y: 0, k: 'jam' });
      });
      /* spilt cereal, wherever there is clear table */
      for (let i = 0; i < 34; i++) {
        const x = rr(-27, 27),
          z = rr(-27, 27);
        if (hypot(x, z) < 11 || solids.some((s) => over(s, x, z, 0.6))) continue;
        put(ring(0.36, 0.16, 8, 16), 'bread', pick(['#f0b050', '#e79a35']), x, 0.17, z, {
          rx: PI / 2 + rr(-0.1, 0.1),
        });
      }
      picks.push({ x: 0, z: 0, y: 3.2, k: 'sugar' });
      spots = [
        [0, 0],
        [19, -14],
        [-19, 14],
        [0, 14],
      ];
      for (let i = 0; i < 170; i++) {
        const x = rr(-29, 29),
          z = rr(-29, 29);
        if (hypot(x, z) > 10 && !solids.some((s) => !s.edge && over(s, x, z, 0.2)))
          put(
            rbox(rr(0.08, 0.3), rr(0.06, 0.18), rr(0.08, 0.26), 0.05, 1),
            'bread',
            pick(['#d9963f', '#f0c070', '#b56c25']),
            x,
            0.05,
            z,
            { ry: rr(0, 6) },
          );
      }
      ground(
        tex(
          1024,
          1024,
          (g, w) => {
            g.fillStyle = '#fff4e4';
            g.fillRect(0, 0, w, w);
            const n = 8,
              c = w / n;
            for (let i = 0; i < n; i++)
              for (let j = 0; j < n; j++) {
                if (i % 2 && j % 2) continue;
                g.fillStyle = i % 2 || j % 2 ? '#ff8b8b' : '#ee3f55';
                g.fillRect(i * c, j * c, c, c);
              }
            g.globalAlpha = 0.09;
            for (let i = 0; i < w; i += 4) {
              g.fillStyle = i % 8 ? '#fff' : '#5a0020';
              g.fillRect(i, 0, 2, w);
              g.fillRect(0, i, w, 2);
            }
          },
          7.5,
          7.5,
        ),
        0.95,
        'wood',
        '#c2713a',
        0.35,
      );
      /* the kitchen beyond */
      const tile = mesh(
        new T.PlaneGeometry(260, 120),
        new T.MeshStandardMaterial({
          map: tex(
            256,
            256,
            (g) => {
              g.fillStyle = '#ffcf95';
              g.fillRect(0, 0, 256, 256);
              for (let i = 0; i < 2; i++)
                for (let j = 0; j < 2; j++) {
                  g.fillStyle = (i + j) % 2 ? '#ffb27a' : '#ffbd86';
                  g.fillRect(i * 128 + 4, j * 128 + 4, 120, 120);
                  g.fillStyle = '#ffffff33';
                  g.fillRect(i * 128 + 4, j * 128 + 4, 120, 12);
                }
            },
            13,
            6,
          ),
          roughness: 0.4,
        }),
        0,
        30,
        -108,
        world,
      );
      put(rbox(66, 58, 5, 1.5), 'wood:f', '#fff8ea', 8, 46, -106);
      put(new T.PlaneGeometry(58, 50), 'sky', (x, y) => (y > 0 ? '#8fdcff' : '#c9f1ff'), 8, 46, -103.2);
      for (const [x, y, r, c] of [
        [-8, 27, 16, '#8edb4a'],
        [24, 24, 18, '#6cc93c'],
      ])
        put(ball(r, 24, 16), 'sky', c, x, y - 3, -103.1, { s: [1, 0.8, 0.004] });
      for (const [x, y] of [
        [-4, 58],
        [22, 63],
      ])
        for (let i = 0; i < 4; i++)
          put(ball(3.5 + (i % 2) * 1.5, 16, 10), 'sky', '#ffffff', x + i * 4, y, -103, { s: [1, 0.8, 0.01] });
      put(rbox(2, 52, 2, 0.5), 'wood:f', '#fff8ea', 8, 46, -102.5);
      put(rbox(60, 2, 2, 0.5), 'wood:f', '#fff8ea', 8, 46, -102.5);
      put(rbox(74, 3, 9, 1), 'wood:f', '#fff8ea', 8, 17, -101);
      for (const s of [1, -1])
        put(
          warp(new T.PlaneGeometry(22, 62, 40, 1), (x, y) => [x * (y < 0 ? 0.8 : 1), y, sin(x * 1.6) * 1.3]),
          'cloth:f',
          (x) => (floor(x / 2.7 + 20) % 2 ? '#ff3f7f' : '#ff6f9f'),
          8 + s * 42,
          45,
          -99,
          { ry: 0 },
        );
      put(rod(1, 1, 112), 'metal:f', '#e8b64a', 8, 77, -99, { rz: PI / 2 });
      kettle(() => {
        put(ball(2.5, 18, 12), 'plastic:f', '#5a1a14', 23, 25.6, 6, { s: [1, 0.35, 1] });
        put(
          turn(
            [
              [0, 0],
              [14, 0],
              [17, 4],
              [17, 8],
              [12, 22],
              [6, 27],
              [0, 28],
            ],
            36,
          ),
          'metal:f',
          '#ff5a3c',
          0,
          0,
          0,
        );
        put(ball(2.4), 'plastic:f', INK, 0, 29, 0);
        put(
          tube(
            [
              [12, 14, 2],
              [20, 18, 4],
              [23, 26, 6],
            ],
            2.4,
            12,
          ),
          'metal:f',
          '#ff5a3c',
        );
        put(
          tube(
            [
              [-14, 20, -2],
              [-12, 40, -1],
              [12, 40, 1],
              [14, 20, 2],
            ],
            1.4,
            10,
          ),
          'plastic:f',
          INK,
        );
      });
      put(rbox(34, 30, 22, 6, 5), 'metal:f', '#7fd6c2', 66, 8, -58, { ry: -0.5 });
      for (const u of [-6, 6])
        put(rbox(24, 3, 4, 1), 'plastic:f', INK, 66 + u * 0.4, 22.5, -58 + u, { ry: -0.5 });
      put(
        slab(
          new T.Shape(
            [
              [-9, 0],
              [9, 0],
              [9, 10],
              [7, 14],
              [-7, 14],
              [-9, 10],
            ].map((a) => new T.Vector2(...a)),
          ),
          3,
          0.8,
        ),
        'bread:f',
        '#dc9440',
        68,
        18,
        -55,
        { ry: -0.5 },
      );
      jar(66, -6, 40, 11, 30, '#ff3f7f', '#ffcf2e', ':f');
      jar(74, -6, 12, 9, 24, '#ffb01f', '#fffaf0', ':f');
      put(
        turn(
          [
            [0, 0],
            [18, 0],
            [23, 16],
            [21, 16],
            [0, 5],
          ],
          36,
        ),
        'ceramic:f',
        (x, y) => (y > 11 && y < 13.5 ? '#2f7bff' : '#fff'),
        -62,
        -5,
        52,
      );
      for (let i = 0; i < 7; i++)
        put(
          ball(6),
          'plastic:f',
          pick(['#ff5a3c', '#ffb01f', '#8ed83c']),
          -62 + cos(i) * 9,
          11 + (i % 2) * 3,
          52 + sin(i) * 9,
        );
      pot(-74, 0, 8, 14, 11, 3);
      plant(-74, 14, 0, 16, 26, 7, ['#3fae49', '#58c94f', '#2f8f45'], ':f');
      beam(6, 24, -62, 30, 120, -0.95, 0.1, '#ffe3a8', 0.05);
      beam(-14, 24, -58, 16, 110, -0.95, 0.2, '#ffe3a8', 0.04);
    },
  },
  {
    name: 'Bath time',
    shot: [23, 11, -24, -3, 1, 4],
    build() {
      A = 29;
      sky([
        [-0.2, '#e4fbff'],
        [0.2, '#bfeefa'],
        [0.8, '#79d0ee'],
      ]);
      scene.fog = new T.Fog('#a9e3f3', 70, 330);
      light('#d8f3ff', '#ff7fb0', 0.6, '#fff0d2', 2.25, -26, 48, 28, 1);
      walls();
      const stripe =
        (a, b, k = 1.2) =>
        (x) =>
          floor((x + 40) / k) % 2 ? a : b;
      for (const [w, y, a, b] of [
        [16, 0, '#fff6e6', '#fff6e6'],
        [12, 0.55, '#29b7d6', '#4fcbe4'],
        [8, 1.1, '#fff6e6', '#fff6e6'],
      ]) {
        box(0, y, 0, w, 0.55, w, 'cloth', stripe(a, b), 0.24);
        if (!y)
          for (let i = 0; i < 30; i++)
            for (const s of [1, -1])
              put(rod(0.09, 0.13, 1.1, 6), 'cloth', '#ffe3c0', -7.6 + i * 0.525, 0.12, s * 8.4, {
                rx: PI / 2,
                s: [1, 1, 1],
              });
      }
      /* the captain: a very large bath duck */
      solidC(0, 1.65, 0, 2.5, 2.6);
      solidC(0, 4.2, -0.6, 1.6, 2.7);
      const Y = '#ffce1c';
      put(
        flow(
          [
            [0, 0],
            [1.7, 0.05],
            [2.55, 0.7],
            [2.65, 1.5],
            [2.1, 2.3],
            [1.2, 2.75],
            [0, 2.9],
          ],
          34,
        ),
        'gloss',
        Y,
        0,
        1.65,
        0.1,
        { s: [1, 1, 1.12] },
      );
      put(ball(1.72, 30, 22), 'gloss', Y, 0, 5.35, -0.6);
      put(new T.ConeGeometry(1, 1.9, 16), 'gloss', Y, 0, 3.6, 2.8, { rx: 0.9 });
      for (const s of [1, -1]) {
        put(ball(1.2), 'gloss', '#ffbd0a', s * 2.25, 3.1, 0.5, { s: [0.34, 0.75, 1.25], rx: 0.25 });
        put(ball(0.4), 'gloss', '#fff', s * 0.72, 5.75, -2, { s: [1, 1.15, 0.6] });
        put(ball(0.24), 'gloss', INK, s * 0.72, 5.73, -2.2, { s: [1, 1.1, 0.6] });
        put(ball(0.08), 'glow', '#fff', s * 0.72 + 0.1, 5.88, -2.35);
      }
      put(ball(0.72), 'gloss', '#ff7a1a', 0, 5.12, -2.25, { s: [1.2, 0.42, 1.1] });
      put(ball(0.5), 'gloss', '#e85f0a', 0, 4.94, -2.15, { s: [1.1, 0.35, 1.05] });
      put(
        ball(1.76, 28, 14, 0, 7, 0, 1.25),
        'gloss',
        (x, y, z) => (floor((x + 9) / 0.62) % 2 ? JAM : '#fff'),
        0,
        5.42,
        -0.55,
      );
      put(ring(1.68, 0.13, 8, 34), 'gloss', JAM, 0, 5.93, -0.55, { rx: PI / 2 });
      const gl = [
        ['SUDS', '& SONS', '#7b46dd', '#fff'],
        ['MINTY', 'MILES', '#16a866', '#fff'],
        ['ORANGE', 'YOU CLEAN', '#ff7a1f', '#fff'],
        ['OCEAN', 'NOTION', '#1597c4', '#fff'],
      ];
      rot((p, q, k, d, r) => {
        let x, z, w, e;
        const g4 = gl[k];
        [x, z] = p(13.5, 1);
        const bottle = breakable(
          x,
          z,
          2.3,
          g4[2],
          () => {
            solidC(x, 0, z, 2.3, 7);
            solidC(x, 7, z, 0.8, 1.5);
          },
          () => {
            put(
              turn(
                [
                  [0, 0],
                  [2, 0],
                  [2.3, 0.35],
                  [2.3, 5.2],
                  [2, 6.3],
                  [1, 6.9],
                  [0, 7],
                ],
                36,
              ),
              'gloss',
              g4[2],
              0,
              0,
              0,
            );
            put(
              turn(
                [
                  [0, 0],
                  [0.85, 0],
                  [0.85, 0.6],
                  [0.35, 0.7],
                  [0.3, 1.4],
                  [0, 1.4],
                ],
                20,
              ),
              'plastic',
              '#fff',
              0,
              6.9,
              0,
            );
            put(rbox(1.9, 0.35, 0.7, 0.16), 'plastic', '#fff', 0, 8.35, 0, { ry: r });
          },
        );
        bottle.m.add(
          band(0, 1, 0, 2.32, 3.9, (g, w, h) => {
            g.fillStyle = '#fff';
            g.fillRect(0, 0, w, h);
            g.fillStyle = g4[2];
            g.fillRect(0, h * 0.8, w, h * 0.09);
            for (let i = 0; i < 2; i++) {
              face(g, w * (0.25 + i * 0.5), h * 0.27, h * 0.19, COLORS[(k * 3 + 3) % 8]);
              g.fillStyle = INK;
              g.textAlign = 'center';
              F(g, h * 0.19);
              g.fillText(g4[0], w * (0.25 + i * 0.5), h * 0.64);
              F(g, h * 0.12);
              g.fillText(g4[1], w * (0.25 + i * 0.5), h * 0.76);
            }
          }),
        );
        [x, z] = p(-6, 16.5);
        bubble(x, z, k * 2.25);
        [x, z] = p(20, -12);
        [w, e] = q(8, 6);
        solidB(x, 0, z, w, 2.4, e);
        put(rbox(w, 1.85, e, 0.45, 4), 'sponge', '#ffc93c', x, 0.93, z);
        put(rbox(w + 0.04, 0.66, e + 0.04, 0.28, 3), 'cloth', k % 2 ? '#ff5c93' : '#2fc08a', x, 2.07, z);
        [x, z] = p(12.25, -12);
        [w, e] = q(7.5, 3.4);
        ramp(x, z, w, e, 2.4, d(0), 'cloth', (a) => (floor((a + 20) / 0.9) % 2 ? '#ff5c93' : '#ffb3cd'));
        /* soap, a step up to the back of the sponge */
        [x, z] = p(20, -16.55);
        [w, e] = q(5, 3);
        box(x, 0, z, w, 1.2, e, 'gloss', ['#b9f27c', '#ffd0e6', '#ffe38a', '#c9b8ff'][k], 0.6, 5);
        {
          const m = mesh(
            new T.PlaneGeometry(3, 1.2),
            new T.MeshStandardMaterial({
              transparent: true,
              roughness: 0.3,
              map: tex(384, 154, (g, w, h) => {
                F(g, 92);
                g.textAlign = 'center';
                g.fillStyle = '#0000002e';
                g.fillText('SCRUB', w / 2, h * 0.7);
              }),
            }),
            x,
            1.215,
            z,
            world,
          );
          m.rotation.set(-PI / 2, 0, r);
        }
        /* folded flannels */
        [x, z] = p(-2.35, 20.5);
        [w, e] = q(2.6, 3);
        solidB(x, 0, z, w, 1.28, e);
        for (let i = 0; i < 2; i++)
          put(
            rbox(w, 0.64, e, 0.28, 4),
            'cloth',
            ['#ffffff', k % 2 ? '#ff8fb5' : '#6fd3ea'][i],
            x + rr(-0.06, 0.06),
            0.33 + i * 0.645,
            z,
            { ry: rr(-0.03, 0.03) },
          );
        /* nail brush */
        [x, z] = p(25.5, -4);
        [w, e] = q(1.4, 6);
        solidB(x, 0, z, w, 1.25, e);
        put(rbox(w, 0.62, e, 0.28, 4), 'wood', '#d98e4a', x, 0.94, z);
        for (let i = 0; i < 11; i++)
          for (let j = 0; j < 3; j++) {
            const [a, b] = p(25.5 + (j - 1) * 0.4, -4 + (i - 5) * 0.5);
            put(rod(0.17, 0.14, 0.7, 7), 'cloth', i % 2 ? '#fffaf0' : '#8fe0f2', a, 0.35, b);
          }
        /* caddy shelf */
        [x, z] = p(4, 20.5);
        [w, e] = q(10, 3.6);
        box(x, 2.1, z, w, 0.8, e, 'ceramic', '#ffffff', 0.3, 4);
        put(rbox(w + 0.1, 0.18, e + 0.1, 0.09), 'gloss', '#29b7d6', x, 2.45, z);
        for (const s of [-1, 1]) {
          const [a, b] = p(4 + s * 3.8, 20.5);
          solidC(a, 0, b, 0.75, 2.1);
          put(
            turn(
              [
                [0, 0],
                [1, 0],
                [1, 0.2],
                [0.55, 0.45],
                [0.5, 1.6],
                [0.75, 1.9],
                [0.75, 2.15],
                [0, 2.15],
              ],
              22,
            ),
            'metal',
            '#e9f1f6',
            a,
            0,
            b,
          );
        }
        /* folded towels in the corner, with a loo roll to climb them */
        [x, z] = p(25, 24);
        solidB(x, 0, z, 4, 2.5, 4);
        for (let i = 0; i < 2; i++)
          put(
            rbox(4, 1.24, 4, 0.55, 4),
            'cloth',
            ['#7fd8ec', '#fff', '#ff8fb5', '#ffe38a'][(i + k) % 4],
            x,
            0.62 + i * 1.25,
            z,
            { ry: rr(-0.05, 0.05) },
          );
        for (const [u, v] of [
          [25, 20.4],
          [14, -5.5],
        ]) {
          [x, z] = p(u, v);
          solidC(x, 0, z, 1.5, 1.2);
          put(
            turn(
              [
                [0.45, 0.02],
                [1.42, 0],
                [1.5, 0.1],
                [1.5, 1.1],
                [1.42, 1.2],
                [0.45, 1.18],
                [0.45, 0.02],
              ],
              34,
            ),
            'paper',
            '#fff',
            x,
            0,
            z,
          );
          put(
            turn(
              [
                [0, 1.12],
                [0.4, 1.12],
                [0.4, 1.21],
                [0.46, 1.21],
                [0.46, 1.1],
              ],
              20,
            ),
            'paper',
            '#c99b68',
            x,
            0,
            z,
          );
        }
        [x, z] = p(26, 5);
        pad(x, z, 0, 17, ['#1fb4f5', '#ff78c4', '#a6ec12', '#ffb01f'][k]);
        [x, z] = p(4, 20.5);
        picks.push({ x, z, y: 2.9, k: k % 2 ? 'fizz' : 'jam' });
        [x, z] = p(10.4, -5.5);
        picks.push({ x, z, y: 0, k: k % 2 ? 'jam' : 'sugar' });
        /* foam drifts, firm enough to stand on */
        for (const [u, v] of [
          [27.6, -19],
          [27.6, 12],
          [7, 27.6],
        ]) {
          [x, z] = p(u, v);
          solidC(x, 0, z, 1.3, 0.95);
          put(ball(1.25, 20, 14), 'gloss', '#ffffff', x, 0.1, z, { s: [1, 0.7, 1] });
          for (let i = 0; i < 14; i++) {
            const a = i * 2.4,
              t = i / 14,
              q = 1.15 * sqrt(1 - t * 0.85),
              s = lerp(0.42, 0.3, t);
            put(ball(s, 12, 9), 'gloss', '#ffffff', x + cos(a) * q, lerp(0.25, 0.68, t), z + sin(a) * q);
          }
        }
      });
      for (let i = 0; i < 34; i++)
        put(ball(rr(0.25, 1.4), 18, 14), 'glass', '#fff', rr(-28, 28), rr(8, 26), rr(-28, 28));
      spots = [
        [0, 7],
        [20, -12],
        [-20, 12],
        [-6, -16],
      ];
      bathwater();
      ground(
        tex(
          512,
          512,
          (g) => {
            g.fillStyle = '#fff6fa';
            g.fillRect(0, 0, 512, 512);
            for (let i = 0; i < 4; i++)
              for (let j = 0; j < 4; j++) {
                const q = g.createLinearGradient(0, j * 128, 0, j * 128 + 128);
                const a = (i + j) % 2;
                q.addColorStop(0, a ? '#ff9fc0' : '#ffb9d1');
                q.addColorStop(1, a ? '#ff8fb4' : '#ffabc7');
                g.fillStyle = q;
                g.beginPath();
                g.roundRect(i * 128 + 5, j * 128 + 5, 118, 118, 12);
                g.fill();
                g.fillStyle = '#ffffff55';
                g.beginPath();
                g.roundRect(i * 128 + 14, j * 128 + 12, 100, 7, 4);
                g.fill();
              }
          },
          4,
          4,
        ),
        0.13,
        'ceramic',
        '#ffffff',
        0.8,
      );
      mesh(
        new T.PlaneGeometry(260, 110),
        new T.MeshStandardMaterial({
          map: tex(
            256,
            256,
            (g) => {
              g.fillStyle = '#fff';
              g.fillRect(0, 0, 256, 256);
              for (let i = 0; i < 4; i++)
                for (let j = 0; j < 4; j++) {
                  g.fillStyle = j === 1 ? '#29b7d6' : '#aee9f5';
                  g.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
                  g.fillStyle = '#ffffff66';
                  g.fillRect(i * 64 + 3, j * 64 + 3, 58, 8);
                }
            },
            9,
            4,
          ),
          roughness: 0.2,
        }),
        0,
        26,
        -104,
        world,
      );
      put(rbox(124, 50, 30, 12, 8), 'ceramic:f', '#ffffff', 0, 12, -74);
      put(rbox(130, 6, 35, 3, 4), 'ceramic:f', '#ffffff', 0, 38, -74);
      for (const u of [-46, 46]) {
        put(
          flow(
            [
              [0, 0],
              [5, 0.5],
              [4, 4],
              [7, 10],
              [0, 12],
            ],
            20,
          ),
          'metal:f',
          '#e8b64a',
          u,
          -16,
          -64,
        );
      }
      for (let i = 0; i < 30; i++)
        put(ball(rr(4, 9), 14, 10), 'gloss:f', '#ffffff', rr(-54, 54), rr(40, 46), rr(-82, -66));
      put(
        tube(
          [
            [20, 40, -88],
            [20, 58, -86],
            [14, 62, -78],
            [10, 54, -74],
          ],
          2.4,
          14,
          30,
        ),
        'metal:f',
        '#e6eef4',
      );
      for (const u of [10, 30]) {
        put(rod(1.5, 1.5, 8), 'metal:f', '#e6eef4', u, 45, -88);
        put(ring(3, 1, 8, 20), 'metal:f', u < 20 ? '#ff5c93' : '#29b7d6', u, 49, -88, { rx: PI / 2 });
      }
      put(ring(17, 2.4, 14, 48), 'ceramic:f', '#fff', -46, 66, -101);
      put(new T.CircleGeometry(16, 40), 'sky', (x, y) => (y > 0 ? '#8fdcff' : '#d8f6ff'), -46, 66, -101.4);
      for (let i = 0; i < 4; i++) put(ball(4), 'sky', '#fff', -54 + i * 5, 64, -101, { s: [1, 0.8, 0.02] });
      put(
        warp(new T.PlaneGeometry(50, 96, 70, 1), (x, y) => [x, y, sin(x * 1.1) * 2.2]),
        'cloth:f',
        (x) => (floor((x + 50) / 3.4) % 2 ? '#ffffff' : '#ff8fb5'),
        80,
        36,
        -38,
        { ry: -1.1 },
      );
      put(
        turn(
          [
            [0, 0],
            [13, 0],
            [14, 2],
            [13, 32],
            [11, 32],
            [0, 8],
          ],
          34,
        ),
        'ceramic:f',
        (x, y) => (y > 22 && y < 26 ? JAM : '#fff'),
        -70,
        -7,
        30,
      );
      for (const [u, c] of [
        [-4, '#a6ec12'],
        [4, '#ff9416'],
      ]) {
        put(rod(1.5, 1.7, 50), 'gloss:f', c, -70 + u, 24, 30 + u * 0.6, { rz: -u * 0.05 });
        put(rbox(4, 11, 5, 1.2), 'plastic:f', '#fff', -70 + u * 1.7 + 1, 50, 30 + u * 0.6, { rz: -u * 0.05 });
      }
      jar(66, -7, 48, 12, 28, '#9be4f4', '#ffcf2e', ':f');
      put(rbox(40, 18, 26, 8, 6), 'sponge:f', '#ffb21c', 4, 2, 78);
      beam(-34, 30, -60, 26, 110, -0.9, -0.3, '#ffffff', 0.04);
    },
  },
  {
    name: 'Greenhouse',
    shot: [-25, 9, 24, 3, 2, -3],
    build() {
      A = 31;
      sky([
        [-0.2, '#6a4bbd'],
        [0.12, '#5a48b8'],
        [0.45, '#2b2a80'],
        [1, '#151650'],
      ]);
      scene.fog = new T.Fog('#4e43a5', 42, 210);
      light('#a7b4ff', '#8a45a5', 1.5, '#c3d3ff', 2.3, -30, 44, -24, 2);
      walls();
      /* the big pot in the middle, with a ramp on two sides and mushroom steps on the others */
      solidC(0, 0, 0, 5.9, 2.2);
      solidC(0, 2.2, 0, 6.6, 0.8);
      solidC(0, 3, 0, 1.6, 6);
      put(
        turn(
          [
            [0, 0],
            [4.8, 0],
            [5, 0.2],
            [5.95, 2.2],
            [6.6, 2.2],
            [6.6, 2.9],
            [6.45, 3],
            [0, 3],
          ],
          52,
        ),
        'clay',
        (x, y, z, nx, ny) => (ny > 0.8 && hypot(x, z) < 5.9 ? '#4b2c2a' : '#dd6b42'),
        0,
        0,
        0,
      );
      put(
        new T.CylinderGeometry(5.74, 5.4, 0.7, 52, 1, true),
        'gloss',
        (x, y, z) => (floor(atan2(z, x) * 6) % 2 ? CUST : '#1fb4f5'),
        0,
        1.3,
        0,
      );
      /* its cap is a trampoline, and holds the best pickup */
      {
        const cap = part(() => shroom(0, 0, 0, 5.9, 6, '#ff3f8f'), 0, 2.9, 0);
        for (const [y, r, h] of [
          [8.6, 5.7, 1.1],
          [9.7, 4.4, 1],
          [10.7, 3, 0.6],
        ]) {
          solidC(0, y, 0, r, h);
          bouncy(10, cap);
        }
        picks.push({ x: 0, z: 0, y: 11.3, k: 'sugar' });
      }
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7,
          q = rr(2.4, 5.2);
        put(
          leaf(rr(0.5, 0.9), 0.25, 0.8),
          'leaf',
          pick(['#59c94f', '#8be04a']),
          cos(a) * q,
          2.98,
          sin(a) * q,
          {
            ry: a * 3,
            rx: -0.4,
          },
        );
      }
      for (const [z, dir] of [
        [10.7, 3],
        [-10.7, 2],
      ])
        ramp(0, z, 3.2, 9, 3, dir, 'wood', '#c88a54', 0, '#a2683a');
      /* seed trays: soil, then mushroom caps, then the pot */
      for (const s of [1, -1]) {
        const x = s * 10.6;
        solidB(x, 0, 0, 4.4, 1.15, 9);
        put(rbox(4.4, 1.1, 9, 0.18), 'plastic', '#1f8f7c', x, 0.55, 0);
        put(rbox(4.5, 0.24, 9.1, 0.1), 'plastic', '#29ad97', x, 1.03, 0);
        put(rbox(3.9, 0.1, 8.5, 0.04), 'soil', '#5b382f', x, 1.12, 0);
        for (let i = -1; i < 2; i++) {
          solidC(x - s * 0.7, 0, i * 2.8, 1.2, 2.25);
          /* the outer caps bounce you onto the pot, the yellow ones right up to the big cap */
          bouncy(
            i ? 11 : 21,
            part(
              () =>
                shroom(0, 0, 0, 0.6, 1.3, i ? (s > 0 ? '#23e0c0' : '#ff6fd0') : CUST, i ? undefined : JAM),
              x - s * 0.7,
              1.15,
              i * 2.8,
            ),
          );
        }
        for (let i = 0; i < 10; i++)
          put(leaf(rr(0.35, 0.6), 0.2, 0.7), 'leaf', '#8be04a', x + s * 1.6, 1.15, rr(-4, 4), {
            ry: rr(0, 6),
            rx: -0.3,
          });
      }
      rot((p, q, k, d, r) => {
        let x, z, w, e;
        [x, z] = p(13, 13);
        solidC(x, 0, z, 2.75, 1.8);
        solidC(x, 1.8, z, 3.1, 0.55);
        solidC(x, 2.35, z, 0.45, 3.4);
        pot(x, z, 2.3, 1.75, 2.85, 0.6, ['#dd6b42', '#2aa7a0', '#e8b13a', '#b45ad0'][k]);
        put(rod(0.18, 0.35, 3.4), 'leaf', '#4aa53f', x, 3.95, z);
        plant(x, 2.3, z, 8, 3.4, 1.5, ['#3fae49', '#59c94f', '#2f8f55'], '', 1);
        plant(x, 4.8, z, 9, 3.2, 1.4, ['#59c94f', '#8be04a'], '', 0.6);
        for (let i = 0; i < 4; i++) {
          const a = i * 1.7 + k;
          put(
            ball(0.34),
            'gloss',
            ['#ff3a48', '#ffcf2e', '#ff78c4', '#ff9416'][k],
            x + cos(a) * 1.3,
            4.5 + i * 0.4,
            z + sin(a) * 1.3,
          );
        }
        /* benches: a ramp at one end, a crate at the other, and room to run underneath */
        [x, z] = p(20, 10);
        [w, e] = q(4, 12);
        solidB(x, 2.1, z, w, 0.8, e);
        for (let i = -1; i < 2; i++) {
          const [a, b] = p(20 + i * 1.36, 10),
            [u, v] = q(1.28, 12);
          put(rbox(u, 0.7, v, 0.12), 'wood', ['#c98a52', '#bd7d47', '#d4965d'][i + 1], a, 2.55, b);
        }
        for (const s of [-1, 1]) {
          const [a, b] = p(20, 10 + s * 5);
          solidB(a, 0, b, 1.3, 2.1, 1.3);
          put(rbox(1.3, 2.2, 1.3, 0.12), 'wood', '#8d5237', a, 1.1, b);
          const [u, v] = q(3.8, 1.3);
          put(rbox(u, 0.3, v, 0.1), 'wood', '#8d5237', a, 2.08, b);
        }
        [x, z] = p(20, 0);
        [w, e] = q(3, 8);
        ramp(x, z, w, e, 2.9, d(2), 'wood', '#c88a54', 0, '#a2683a');
        /* crates */
        for (const [u, v, h] of [
          [20, 17.55, 1.3],
          [26.5, -22, 1.3],
          [26.5, -25.05, 2.5],
        ]) {
          [x, z] = p(u, v);
          solidB(x, 0, z, 3, h, 3);
          put(rbox(2.8, h - 0.06, 2.8, 0.05, 1), 'wood', '#5b3a86', x, h / 2, z);
          const n = h > 2 ? 3 : 2,
            sl = h / n;
          for (let i = 0; i < n; i++)
            put(rbox(3, sl - 0.14, 3, 0.07, 1), 'wood', i % 2 ? '#8b5fd0' : '#9d72e0', x, sl * (i + 0.5), z);
          for (const a of [1, -1])
            for (const b of [1, -1])
              put(rbox(0.35, h, 0.35, 0.07, 1), 'wood', '#754bb8', x + a * 1.36, h / 2, z + b * 1.36);
        }
        /* wedges of old cheese, forgotten: low cover */
        for (const [u, v, a, b] of [
          [14.6, -7.5, 5, 1.6],
          [26, 13, 1.6, 5],
        ]) {
          [x, z] = p(u, v);
          [w, e] = q(a, b);
          box(x, 0, z, w, 1.2, e, 'sponge', '#ffc83d', 0.18);
        }
        /* jars of glow */
        [x, z] = p(24, -12);
        const gc = ['#a6ec12', '#23e0c0', '#ff6fd0', '#ffcf2e'][k];
        breakable(
          x,
          z,
          1.35,
          gc,
          () => solidC(x, 0, z, 1.35, 2.1),
          () => {
            put(rod(1.15, 1.15, 1.35), 'slime', gc, 0, 0.8, 0);
            for (let i = 0; i < 6; i++)
              put(ball(0.13), 'glow', gc, cos(i * 2.4) * 1.12, 0.35 + i * 0.18, sin(i * 2.4) * 1.12);
            put(
              turn(
                [
                  [0, 0],
                  [1.3, 0],
                  [1.35, 0.12],
                  [1.35, 1.5],
                  [1.15, 1.75],
                  [1.15, 1.8],
                ],
                30,
              ),
              'glass',
              '#fff',
            );
            put(
              turn(
                [
                  [0, 0],
                  [1.25, 0],
                  [1.3, 0.08],
                  [1.3, 0.34],
                  [1.2, 0.4],
                  [0, 0.4],
                ],
                30,
              ),
              'metal',
              CUST,
              0,
              1.7,
              0,
            );
          },
        );
        [x, z] = p(26, 3.5);
        pad(x, z, 0, 17, ['#23e0c0', '#ff6fd0', '#ffc21c', '#a6ec12'][k]);
        [x, z] = p(20, 10);
        picks.push({ x, z, y: 2.9, k: ['jam', 'fizz', 'sugar', 'fizz'][k] });
        [x, z] = p(8.5, 8.5);
        picks.push({ x, z, y: 0, k: 'jam' });
        for (let i = 0; i < 4; i++) {
          [x, z] = p(rr(-28, 28), 29.6);
          const h = rr(0.25, 0.5);
          put(
            flow(
              [
                [0, 0],
                [0.16, 0],
                [0.12, h],
                [0, h],
              ],
              10,
              6,
            ),
            'plastic',
            '#ffeccb',
            x,
            0,
            z,
          );
          put(
            ball(h * 0.55, 14, 8, 0, 7, 0, 1.6),
            'glow',
            ['#23e0c0', '#ff6fd0', '#ffc21c', '#a6ec12'][k],
            x,
            h - 0.05,
            z,
            { s: [1, 0.7, 1] },
          );
        }
        /* string lights */
        const a0 = p(-29, 29),
          b0 = p(29, 29),
          ps = [];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          ps.push([lerp(a0[0], b0[0], t), 13 - 3.2 * abs(sin(t * PI * 3)), lerp(a0[1], b0[1], t)]);
        }
        put(tube(ps, 0.07, 5, 60), 'plastic:f', INK);
        ps.forEach((u, i) => {
          if (i % 2)
            put(
              ball(0.42, 12, 9),
              'glow',
              ['#ffcf5c', '#ff6fd0', '#5ce8ff', '#b8ff4a'][(i >> 1) % 4],
              u[0],
              u[1] - 0.5,
              u[2],
              { s: [1, 1.25, 1] },
            );
        });
        [x, z] = p(30.5, 30.5);
        solidB(x, 0, z, 1.2, 15, 1.2);
        put(rbox(1.2, 15, 1.2, 0.3), 'wood', '#6b3f92', x, 7.5, z);
        put(new T.ConeGeometry(0.9, 1.1, 18), 'metal', '#8fe0f2', x * 0.965, 10.6, z * 0.965);
        put(rod(0.16, 0.16, 1.6), 'metal', '#8fe0f2', x * 0.975, 11.2, z * 0.975);
      });
      spots = [
        [4.5, 11],
        [20, 10],
        [-20, -10],
        [20, -11],
      ];
      sprinklers();
      ground(
        tex(
          1024,
          1024,
          (g, w) => {
            for (let i = 0; i < 8; i++) {
              g.fillStyle = ['#8a4f3d', '#7d4638', '#95573f', '#844a3a'][i % 4];
              g.fillRect(0, i * 128, w, 128);
              g.save();
              g.beginPath();
              g.rect(0, i * 128, w, 128);
              g.clip();
              for (let j = 0; j < 16; j++) {
                g.strokeStyle = j % 2 ? '#5e302c55' : '#b8735055';
                g.lineWidth = rr(1, 4);
                g.beginPath();
                const y = i * 128 + rr(0, 128);
                g.moveTo(0, y);
                g.bezierCurveTo(w * 0.3, y + rr(-16, 16), w * 0.6, y + rr(-16, 16), w, y);
                g.stroke();
              }
              const kx = (i * 377) % w,
                ky = i * 128 + 64;
              for (let q = 0; q < 4; q++) {
                g.strokeStyle = '#4a242855';
                g.lineWidth = 3;
                g.beginPath();
                g.ellipse(kx, ky, 8 + q * 9, 5 + q * 6, 0, 0, 7);
                g.stroke();
              }
              g.restore();
              g.fillStyle = '#3a1a2a';
              g.fillRect(0, i * 128 + 123, w, 6);
              g.fillRect((i * 291) % w, i * 128, 6, 128);
              for (const o of [14, -14])
                for (const u of [26, 100]) {
                  g.beginPath();
                  g.arc(((i * 291) % w) + 3 + o, i * 128 + u, 4, 0, 7);
                  g.fill();
                }
            }
          },
          4,
          4,
        ),
        0.62,
        'wood',
        '#7b4a9c',
        0.5,
      );
      for (let i = 0; i < 260; i++) {
        const a = rr(0, 6.28),
          h = rr(20, 190),
          r = sqrt(205 * 205 - h * h);
        put(
          new T.OctahedronGeometry(rr(0.2, 0.75)),
          'sky',
          pick(['#fff4cf', '#ffffff', '#cfe0ff']),
          cos(a) * r,
          h,
          sin(a) * r,
        );
      }
      put(ball(15, 30, 22), 'sky', '#fff0c4', -74, 84, -140);
      for (const [a, b, c] of [
        [-4, 5, 3],
        [5, -3, 2.2],
        [3, 7, 1.5],
      ])
        put(ball(c, 14, 10), 'sky', '#ffdf9f', -74 + a, 84 + b, -126.5, { s: [1, 1, 0.2] });
      put(new T.RingGeometry(16, 22, 40), 'sky', '#4b4796', -74, 84, -141, { ry: 0.45 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + 0.2,
          x = cos(a) * 70,
          z = sin(a) * 70;
        put(
          tube(
            [
              [x, -4, z],
              [x, 46, z],
              [x * 0.72, 74, z * 0.72],
              [0, 92, 0],
            ],
            1.3,
            8,
            26,
          ),
          'metal:f',
          '#8d86e8',
        );
      }
      for (const [y, r] of [
        [24, 70],
        [46, 70],
        [70, 54],
      ])
        put(ring(r, 0.8, 6, 64), 'metal:f', '#8d86e8', 0, y, 0, { rx: PI / 2 });
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * 6.283,
          q = rr(54, 62),
          x = cos(a) * q,
          z = sin(a) * q;
        if (i % 2)
          plant(x, -4, z, 10, rr(16, 26), rr(4, 6), ['#2a7f78', '#2f9a7a', '#3a6fa8', '#4b56b8'], ':f', 0.5);
        else shroom(x, z, -6, rr(8, 20), rr(5, 9), pick(['#ff4fa0', '#23c8d8', '#8f5cff', '#ff9a3c']));
      }
      put(
        turn(
          [
            [0, 0],
            [12, 0],
            [13, 2],
            [11, 22],
            [9, 24],
            [0, 24],
          ],
          30,
        ),
        'metal:f',
        '#23c0b0',
        52,
        -5,
        50,
      );
      put(
        tube(
          [
            [60, 2, 44],
            [76, 12, 36],
            [82, 26, 32],
          ],
          2.6,
          12,
        ),
        'metal:f',
        '#23c0b0',
      );
      put(
        turn(
          [
            [0, 0],
            [2, 0],
            [6, 5],
            [0, 6],
          ],
          20,
        ),
        'metal:f',
        '#ffcf2e',
        82,
        25,
        32,
        { rz: -0.6 },
      );
      put(
        tube(
          [
            [42, 4, 56],
            [32, 14, 62],
            [42, 24, 54],
          ],
          1.6,
          10,
        ),
        'metal:f',
        '#23c0b0',
      );
      const fg = new T.BufferGeometry(),
        fp = [];
      for (let i = 0; i < 90; i++) fp.push(rr(-30, 30), rr(1, 12), rr(-30, 30));
      fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3));
      const ff = new T.Points(
        fg,
        new T.PointsMaterial({
          color: new T.Color('#e9ff8a').multiplyScalar(2),
          size: 0.22,
          transparent: true,
          depthWrite: false,
        }),
      );
      world.add(ff);
      fly.push(ff);
    },
  },
];
function buildMap(i) {
  world = new T.Group();
  scene.add(world);
  solids = [];
  pads = [];
  picks = [];
  fly = [];
  acts = [];
  breaks = [];
  funs = [];
  water = wet = 0;
  wash = false;
  spill = null;
  world.add(model(() => MAPS[i].build(), { ao: true, shadow: true }));
}

/* ---------- collision ---------- */
const topAt = (s, x, z) => {
  if (s.t !== 'r') return s.y1;
  const t =
    s.dir < 2 ? (clamp(x, s.x0, s.x1) - s.x0) / (s.x1 - s.x0) : (clamp(z, s.z0, s.z1) - s.z0) / (s.z1 - s.z0);
  return s.y0 + (s.y1 - s.y0) * (s.dir % 2 ? 1 - t : t);
};
const over = (s, x, z, r) => {
  if (s.t === 'c') {
    const a = x - s.x,
      b = z - s.z,
      q = s.r + r;
    return a * a + b * b < q * q;
  }
  const a = x - clamp(x, s.x0, s.x1),
    b = z - clamp(z, s.z0, s.z1);
  return r ? a * a + b * b < r * r : !a && !b;
};
function inside(x, y, z) {
  if (y < 0) return 1;
  for (const s of solids) if (y > s.y0 && y < s.y1 && over(s, x, z, 0) && y < topAt(s, x, z)) return s;
  return null;
}
function march(x, y, z, dx, dy, dz, far, st = 0.4) {
  for (let d = st; d < far; d += st)
    if (inside(x + dx * d, y + dy * d, z + dz * d)) {
      for (let i = 0; i < 5; i++) {
        st /= 2;
        d += inside(x + dx * d, y + dy * d, z + dz * d) ? -st : st;
      }
      return d;
    }
  return far;
}
const sees = (a, b) => {
  const y0 = a.y + 1.35,
    y1 = b.y + 1.1,
    dx = b.x - a.x,
    dy = y1 - y0,
    dz = b.z - a.z,
    d = hypot(dx, dy, dz) || 1;
  return march(a.x, y0, a.z, dx / d, dy / d, dz / d, d, 0.6) >= d;
};
/* which way the top of a solid faces: straight up, unless it is a ramp */
function topN(s) {
  if (s?.t !== 'r') return [0, 1, 0];
  const run = s.dir < 2 ? s.x1 - s.x0 : s.z1 - s.z0,
    g = ((s.y1 - s.y0) / run) * (s.dir % 2 ? 1 : -1),
    l = hypot(g, 1);
  return s.dir < 2 ? [g / l, 1 / l, 0] : [0, 1 / l, g / l];
}
function normal(s, x, y, z) {
  if (!s || s === 1) return [0, 1, 0];
  const t = topAt(s, x, z);
  if (s.t === 'c') {
    const a = hypot(x - s.x, z - s.z) || 1,
      e = s.r - a;
    return t - y < e ? [0, 1, 0] : y - s.y0 < e ? [0, -1, 0] : [(x - s.x) / a, 0, (z - s.z) / a];
  }
  const c = [
    [x - s.x0, [-1, 0, 0]],
    [s.x1 - x, [1, 0, 0]],
    [z - s.z0, [0, 0, -1]],
    [s.z1 - z, [0, 0, 1]],
  ];
  /* the foot of a ramp has no face of its own */
  if (s.t === 'r') c.splice([0, 1, 2, 3][s.dir], 1);
  const up = topN(s);
  c.push([(t - y) * up[1], up]);
  if (s.y0 > 0) c.push([y - s.y0, [0, -1, 0]]);
  return c.sort((a, b) => a[0] - b[0])[0][1];
}
function body(e, dt) {
  e.x += e.vx * dt;
  e.z += e.vz * dt;
  for (const s of solids) {
    if (!over(s, e.x, e.z, RAD) || e.y + HT <= s.y0 || e.y >= topAt(s, e.x, e.z) - STEP) continue;
    let nx, nz, p;
    if (s.t === 'c') {
      nx = e.x - s.x;
      nz = e.z - s.z;
      const l = hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      p = s.r + RAD - l;
    } else {
      nx = e.x - clamp(e.x, s.x0, s.x1);
      nz = e.z - clamp(e.z, s.z0, s.z1);
      const l = hypot(nx, nz);
      if (l) {
        nx /= l;
        nz /= l;
        p = RAD - l;
      } else {
        const c = [
          [e.x - s.x0, -1, 0],
          [s.x1 - e.x, 1, 0],
          [e.z - s.z0, 0, -1],
          [s.z1 - e.z, 0, 1],
        ].sort((a, b) => a[0] - b[0])[0];
        nx = c[1];
        nz = c[2];
        p = c[0] + RAD;
      }
    }
    e.x += nx * p;
    e.z += nz * p;
    const v = e.vx * nx + e.vz * nz;
    if (v < 0) {
      e.vx -= v * nx;
      e.vz -= v * nz;
      e.wall = 1;
    }
  }
  const o = e.y;
  e.y += e.vy * dt;
  let g = 0,
    on = null;
  for (const s of solids) {
    if (!over(s, e.x, e.z, RAD * 0.75)) continue;
    const t = topAt(s, e.x, e.z);
    if (o >= t - STEP) {
      if (t > g) {
        g = t;
        on = s;
      }
    } else if (e.vy > 0 && s.y0 >= o + HT - 0.15 && e.y + HT > s.y0) {
      e.y = s.y0 - HT;
      e.vy = 0;
    }
  }
  const was = e.ground;
  e.ground = false;
  if (e.y <= g || (was && e.vy <= 0 && e.y - g < 0.45)) {
    if (e.vy <= 0) {
      if (!was) {
        e.land = -e.vy;
        e.sq = clamp(-e.vy * 0.02, 0, 0.4);
      }
      e.ground = true;
      e.vy = 0;
    }
    e.y = g;
    if (e.ground && on?.bv) {
      e.vy = on.bv;
      e.ground = false;
      on.boing.sq = 1;
      if (dv(e.x, e.z) > 0.3) sfx.boing();
    }
  }
}

/* ---------- navigation ---------- */
const CELL = 1.5;
let grid, GN;
function buildNav() {
  nav = [];
  GN = floor((A * 2) / CELL);
  grid = Array.from({ length: GN * GN }, () => []);
  const clear = (x, y, z) => {
    for (const s of solids)
      if (s.y0 < y + HT && over(s, x, z, 0.42) && topAt(s, x, z) > y + 0.58) return false;
    return true;
  };
  for (let i = 0; i < GN; i++)
    for (let j = 0; j < GN; j++) {
      const x = -A + (i + 0.5) * CELL,
        z = -A + (j + 0.5) * CELL,
        hs = [0];
      for (const s of solids) if (over(s, x, z, 0) && s.y1 < 9) hs.push(topAt(s, x, z));
      for (const y of [...new Set(hs)])
        if (
          clear(x, y, z) &&
          !solids.some((s) => over(s, x, z, 0) && s.y0 <= y && topAt(s, x, z) > y + 0.05)
        ) {
          grid[i * GN + j].push(nav.length);
          nav.push({ x, y, z, i, j, n: [] });
        }
    }
  for (const a of nav)
    for (let u = -1; u < 2; u++)
      for (let v = -1; v < 2; v++) {
        if (!u && !v) continue;
        const i = a.i + u,
          j = a.j + v;
        if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
        for (const b of grid[i * GN + j]) {
          const B = nav[b],
            d = B.y - a.y;
          if (d > 1.35 || d < -9 || (u && v && abs(d) > 0.7)) continue;
          if (clear((a.x + B.x) / 2, max(a.y, B.y), (a.z + B.z) / 2)) {
            a.n.push(b);
          }
        }
      }
  const st = near(spots[0][0], 0, spots[0][1]),
    seen = new Set([st]),
    q = [st];
  while (q.length)
    for (const b of nav[q.pop()].n)
      if (!seen.has(b)) {
        seen.add(b);
        q.push(b);
      }
  nav.ok = [...seen];
  nav.hi = nav.ok.filter((n) => nav[n].y > 1.1 && nav[n].y < 5);
  nav.g = new Float32Array(nav.length);
  nav.from = new Int32Array(nav.length);
  nav.st = new Int32Array(nav.length);
  nav.run = 0;
}
function near(x, y, z) {
  let b = 0,
    bd = 1e9;
  const ci = floor((x + A) / CELL),
    cj = floor((z + A) / CELL);
  for (let r = 1; r < 8 && bd > 1e8; r += 2)
    for (let i = max(0, ci - r); i <= min(GN - 1, ci + r); i++)
      for (let j = max(0, cj - r); j <= min(GN - 1, cj + r); j++)
        for (const n of grid[i * GN + j]) {
          const p = nav[n],
            d = (p.x - x) ** 2 + (p.z - z) ** 2 + ((p.y - y) * 2) ** 2;
          if (d < bd) {
            bd = d;
            b = n;
          }
        }
  return b;
}
function path(a, b) {
  /* A* with a binary heap */
  const run = ++nav.run,
    G = nav.g,
    F = nav.from,
    ST = nav.st,
    t = nav[b],
    h = [],
    push = (f, n) => {
      let i = h.push([f, n]) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (h[p][0] <= h[i][0]) break;
        [h[p], h[i]] = [h[i], h[p]];
        i = p;
      }
    },
    pop = () => {
      const r = h[0],
        l = h.pop();
      if (h.length) {
        h[0] = l;
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= h.length) break;
          if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++;
          if (h[i][0] <= h[c][0]) break;
          [h[c], h[i]] = [h[i], h[c]];
          i = c;
        }
      }
      return r;
    };
  G[a] = 0;
  ST[a] = run;
  F[a] = -1;
  push(0, a);
  let it = 0;
  while (h.length && it++ < 4000) {
    const n = pop()[1];
    if (n === b) {
      const o = [];
      for (let c = b; c >= 0; c = F[c]) o.push(nav[c]);
      return o.reverse();
    }
    for (const m of nav[n].n) {
      const p = nav[n],
        q = nav[m],
        c = G[n] + hypot(p.x - q.x, p.z - q.z) + max(0, q.y - p.y) * 0.7;
      if (ST[m] !== run || c < G[m]) {
        ST[m] = run;
        G[m] = c;
        F[m] = n;
        push(c + hypot(t.x - q.x, t.z - q.z), m);
      }
    }
  }
  return [];
}

/* ---------- the cast ---------- */
/* body outline, then face: eye height, spread, size; mouth height, width */
const BODY = [
  {
    p: [
      [0, 0],
      [0.5, 0.0],
      [0.66, 0.1],
      [0.62, 0.3],
      [0.57, 0.6],
      [0.47, 0.95],
      [0.4, 1.22],
      [0.25, 1.46],
      [0, 1.54],
    ],
    ey: 1.08,
    eg: 0.19,
    er: 0.185,
    my: 0.78,
    mw: 0.17,
    top: 1.52,
  },
  {
    p: [
      [0, 0],
      [0.42, 0],
      [0.54, 0.1],
      [0.47, 0.35],
      [0.45, 0.8],
      [0.47, 1.2],
      [0.42, 1.52],
      [0.25, 1.7],
      [0, 1.76],
    ],
    ey: 1.3,
    eg: 0.2,
    er: 0.17,
    my: 0.96,
    mw: 0.12,
    top: 1.74,
  },
  {
    p: [
      [0, 0],
      [0.62, 0],
      [0.78, 0.12],
      [0.76, 0.4],
      [0.72, 0.75],
      [0.64, 1.02],
      [0.42, 1.18],
      [0, 1.23],
    ],
    ey: 0.84,
    eg: 0.27,
    er: 0.18,
    my: 0.52,
    mw: 0.27,
    top: 1.2,
  },
  {
    p: [
      [0, 0],
      [0.4, 0],
      [0.6, 0.12],
      [0.72, 0.45],
      [0.71, 0.8],
      [0.56, 1.14],
      [0.3, 1.33],
      [0, 1.38],
    ],
    ey: 0.92,
    eg: 0.21,
    er: 0.21,
    my: 0.56,
    mw: 0.2,
    top: 1.34,
  },
  {
    p: [
      [0, 0],
      [0.52, 0],
      [0.7, 0.1],
      [0.68, 0.35],
      [0.58, 0.7],
      [0.4, 1.08],
      [0.22, 1.4],
      [0.08, 1.62],
      [0, 1.68],
    ],
    ey: 0.86,
    eg: 0.2,
    er: 0.19,
    my: 0.55,
    mw: 0.11,
    top: 1.64,
  },
  {
    p: [
      [0, 0],
      [0.52, 0],
      [0.7, 0.12],
      [0.68, 0.38],
      [0.52, 0.56],
      [0.6, 0.76],
      [0.56, 0.98],
      [0.43, 1.12],
      [0.47, 1.28],
      [0.38, 1.5],
      [0.2, 1.62],
      [0, 1.65],
    ],
    ey: 0.92,
    eg: 0.2,
    er: 0.185,
    my: 0.62,
    mw: 0.12,
    top: 1.62,
  },
];
const BGEO = BODY.map((b, k) => {
  const c = new T.SplineCurve(b.p.map(v2)).getPoints(34).map((p) => v2([p.x, p.y]));
  b.c = c;
  const g = new T.LatheGeometry(c, 40);
  return warp(g, (x, y, z) => {
    const a = atan2(z, x),
      q = max(0, 1 - y / 0.34),
      s = 1 + (0.1 * sin(a * 7 + k) + 0.05 * sin(a * 4 + k * 2)) * q * q;
    return [x * s, y, z * s];
  });
});
const wide = (k, y) => {
  const c = BODY[k].c;
  for (let i = c.length - 1; i > 0; i--)
    if (c[i - 1].y <= y)
      return lerp(c[i - 1].x, c[i].x, clamp((y - c[i - 1].y) / (c[i].y - c[i - 1].y || 1), 0, 1));
  return 0;
};
const BLOB = new T.CircleGeometry(1, 24),
  BLOBM = new T.MeshBasicMaterial({
    color: '#2a0b2e',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    alphaMap: tex(64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      q.addColorStop(0, '#fff');
      q.addColorStop(0.6, '#999');
      q.addColorStop(1, '#000');
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    }),
  });
const mouthG = (w, h) => {
  const s = new T.Shape();
  s.moveTo(-w, 0);
  s.quadraticCurveTo(0, w * 0.28, w, 0);
  s.quadraticCurveTo(w * 0.8, -h, 0, -h);
  s.quadraticCurveTo(-w * 0.8, -h, -w, 0);
  const g = new T.ShapeGeometry(s, 14);
  g.rotateY(PI);
  return g;
};
function dress(k) {
  const b = BODY[k],
    t = b.top,
    m = 'gloss',
    Z = (y) => -wide(k, y);
  /* mouth, wrapped gently onto the body */
  const wr = (g, y) =>
    warp(g, (x, yy, z) => {
      const r = wide(k, y + yy);
      return [x, yy + y, -sqrt(max(0.01, r * r - x * x)) - 0.012 + z];
    });
  if (k === 4) {
    put(wr(rbox(0.2, 0.035, 0.03, 0.015, 3), b.my), m, INK);
  } else if (k === 5) {
    put(wr(mouthG(0.1, 0.08), b.my - 0.02), m, INK, 0, 0, 0);
  } else {
    const h = b.mw * (k === 2 ? 0.75 : 1);
    put(wr(mouthG(b.mw, h), b.my), m, INK);
    const tg = ball(b.mw * 0.45, 12, 8);
    tg.scale(1, 0.5, 0.12);
    put(wr(tg, b.my - h * 0.72), m, '#ff5c8a', 0, 0, -0.012);
    if (k === 2) put(wr(rbox(0.1, 0.09, 0.03, 0.02, 2), b.my + 0.0), m, '#fff', 0.08, 0, -0.012);
    if (k === 0 || k === 3)
      put(wr(rbox(b.mw * 1.1, 0.05, 0.02, 0.015, 3), b.my - 0.015), m, '#fff', 0, 0, -0.01);
  }
  if (k === 0) {
    /* teacup hat */
    put(
      turn(
        [
          [0, 0],
          [0.2, 0],
          [0.24, 0.05],
          [0.4, 0.36],
          [0.43, 0.4],
          [0.38, 0.4],
          [0.2, 0.08],
          [0, 0.07],
        ],
        30,
      ),
      'ceramic',
      (x, y) => (y > 0.24 && y < 0.31 ? JAM : '#fff'),
      0.04,
      t + 0.31,
      0,
      { rx: PI, rz: 0.12 },
    );
    put(ring(0.11, 0.035, 8, 18), 'ceramic', '#fff', 0.45, t + 0.14, 0, { rz: 0.1 });
    for (const s of [1, -1])
      put(ball(0.09, 12, 8), 'plastic', '#7bc400', s * 0.32, 0.86, Z(0.86) * 0.79, {
        s: [1, 0.6, 0.25],
        ry: -s * 0.6,
      });
  }
  if (k === 1) {
    /* swimming goggles and a dill sprig */
    put(ring(1, 0.09, 8, 34), 'plastic', '#ff7a1f', 0, b.ey, 0, {
      rx: PI / 2,
      s: [wide(1, b.ey) + 0.01, wide(1, b.ey) + 0.01, 0.9],
    });
    for (const s of [1, -1])
      put(ring(0.21, 0.055, 10, 26), 'plastic', '#ff7a1f', s * b.eg * 1.05, b.ey, Z(b.ey) * 0.93 - 0.05, {
        ry: -s * 0.3,
      });
    put(rbox(0.14, 0.06, 0.07, 0.03, 2), 'plastic', '#ff7a1f', 0, b.ey, Z(b.ey) - 0.05);
    put(
      tube(
        [
          [0, t - 0.05, 0],
          [0.03, t + 0.15, 0],
          [-0.02, t + 0.34, 0.03],
        ],
        0.025,
        6,
        8,
      ),
      'leaf',
      '#4f9a2c',
    );
    for (let i = 0; i < 6; i++)
      put(leaf(0.2, 0.05, 0.4), 'leaf', '#79c83d', 0, t + 0.1 + i * 0.04, 0, { ry: i * 2.4, rx: -0.5 });
    for (const [a, y] of [
      [0.9, 0.5],
      [2.4, 0.75],
      [4.2, 0.45],
      [5.2, 0.95],
      [3.3, 1.15],
      [1.7, 1.05],
    ])
      put(ball(0.055, 8, 6), 'plastic', '#0ea183', cos(a) * wide(1, y), y, sin(a) * wide(1, y), {
        s: [1, 0.7, 1],
      });
  }
  if (k === 2) {
    /* fried egg beret, freckles */
    put(
      warp(
        flow(
          [
            [0, 0.12],
            [0.3, 0.1],
            [0.46, 0.05],
            [0.52, 0],
            [0.4, -0.04],
          ],
          40,
          16,
        ),
        (x, y, z) => {
          const a = atan2(z, x),
            q = 1 + 0.13 * sin(a * 3 + 1) + 0.07 * sin(a * 5);
          return [x * q, y, z * q];
        },
      ),
      'gloss',
      '#fffdf5',
      0.06,
      t - 0.02,
      0,
      { rz: -0.1 },
    );
    put(ball(0.19, 20, 14), 'gloss', '#ffb800', 0.04, t + 0.08, 0, { s: [1, 0.65, 1] });
    for (const s of [1, -1])
      for (const [x, y] of [
        [0.44, 0.66],
        [0.52, 0.72],
        [0.5, 0.6],
      ])
        put(
          ball(0.028, 8, 6),
          'plastic',
          '#c25f00',
          s * x,
          y,
          -sqrt(max(0, wide(2, y) ** 2 - x * x)) - 0.004,
        );
  }
  if (k === 3) {
    /* whipped cream curl, cherry and sprinkles */
    for (const [r, y, x] of [
      [0.34, 0, 0],
      [0.26, 0.14, 0.02],
      [0.17, 0.27, 0.04],
    ])
      put(ring(r * 0.6, r * 0.42, 12, 26), 'gloss', '#fff6ee', x, t + y, 0, { rx: PI / 2 + 0.08 });
    put(ball(0.14, 16, 12), 'gloss', '#e8112d', 0.06, t + 0.46, 0);
    put(
      tube(
        [
          [0.06, t + 0.56, 0],
          [0.1, t + 0.7, 0],
          [0.2, t + 0.78, 0],
        ],
        0.015,
        5,
        8,
      ),
      'leaf',
      '#4f9a2c',
    );
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        y = 1.0 + (i % 4) * 0.075,
        r = wide(3, y);
      if (sin(a) < -0.55) continue;
      put(
        rbox(0.09, 0.03, 0.03, 0.014, 1),
        'plastic',
        ['#ffdc2b', '#1fb4f5', LIME, '#fff'][i % 4],
        cos(a) * r,
        y,
        sin(a) * r,
        { ry: -a + PI / 2, rz: i },
      );
    }
  }
  if (k === 4) {
    /* sprout and heavy eyelids */
    put(
      tube(
        [
          [0, t - 0.04, 0],
          [0.02, t + 0.12, 0],
          [-0.03, t + 0.26, 0],
        ],
        0.03,
        6,
        8,
      ),
      'leaf',
      '#4aa53f',
    );
    for (const s of [1, -1])
      put(leaf(0.42, 0.24, 0.9), 'leaf', s > 0 ? '#6fd64c' : '#8be04a', -0.03, t + 0.24, 0, {
        ry: (s * PI) / 2,
        rx: -1.0,
      });
    for (const [a, y, q] of [
      [2.6, 0.5, 0.12],
      [0.4, 0.4, 0.15],
      [1.6, 0.8, 0.1],
      [4.1, 0.3, 0.09],
    ])
      put(ball(q, 12, 8), 'plastic', '#7e4ce8', cos(a) * wide(4, y) * 0.96, y, sin(a) * wide(4, y) * 0.96, {
        s: [1, 1, 0.3],
        ry: PI / 2 - a,
      });
  }
  if (k === 5) {
    /* bottle-cap topper, monocle, moustache, bow tie */
    put(
      warp(
        turn(
          [
            [0, 0.2],
            [0.3, 0.2],
            [0.34, 0.16],
            [0.38, 0],
            [0.34, 0],
          ],
          44,
        ),
        (x, y, z) => {
          const a = atan2(z, x),
            q = y < 0.1 ? 1 + 0.06 * sin(a * 14) : 1;
          return [x * q, y, z * q];
        },
      ),
      'metal',
      '#ffcf2e',
      0.05,
      t - 0.03,
      0,
      { rz: -0.16 },
    );
    put(new T.CircleGeometry(0.2, 24), 'plastic', '#ff3a48', 0.082, t + 0.172, 0, { rx: -PI / 2, ry: 0 });
    put(ring(0.215, 0.028, 8, 30), 'metal', '#ffcf2e', b.eg * 1.05, b.ey, Z(b.ey) * 0.93 - 0.07, {
      ry: -0.3,
    });
    put(
      tube(
        [
          [0.36, b.ey - 0.1, -0.45],
          [0.5, b.ey - 0.3, -0.3],
          [0.55, b.ey - 0.42, -0.1],
        ],
        0.012,
        5,
        10,
      ),
      'metal',
      '#ffcf2e',
    );
    for (const s of [1, -1]) {
      put(
        tube(
          [
            [0, 0.72, Z(0.72) - 0.03],
            [s * 0.13, 0.7, Z(0.7) * 0.97 - 0.03],
            [s * 0.25, 0.75, Z(0.75) * 0.88],
            [s * 0.29, 0.84, Z(0.8) * 0.86],
          ],
          0.042,
          8,
          12,
        ),
        'plastic',
        '#5a1a1c',
      );
      const g = new T.ConeGeometry(0.12, 0.2, 4);
      g.rotateZ((s * PI) / 2);
      g.translate(s * 0.11, 0, 0);
      put(g, 'cloth', '#1fb4f5', 0, 0.5, Z(0.5) - 0.05);
    }
    put(ball(0.055, 10, 8), 'cloth', '#0f8fd0', 0, 0.5, Z(0.5) - 0.06);
  }
}
function eyes(k) {
  const b = BODY[k];
  return model(() => {
    for (const s of [1, -1]) {
      const x = s * b.eg,
        ry = -s * 0.3,
        z = -wide(k, b.ey) * 0.93,
        R1 = b.er,
        d = [-sin(ry), -cos(ry)];
      put(ball(R1, 20, 14), 'gloss', '#ffffff', x, 0, z, { ry, s: [1, 1.1, 0.55] });
      const f = R1 * 0.5;
      put(ball(R1 * 0.56, 16, 10), 'gloss', INK, x + d[0] * f - s * 0.02, -0.005, z + d[1] * f, {
        ry,
        s: [1, 1.12, 0.3],
      });
      put(
        ball(R1 * 0.18, 8, 6),
        'glow',
        '#ffffff',
        x + d[0] * (f + 0.045) - s * 0.02 + 0.04,
        R1 * 0.24,
        z + d[1] * (f + 0.045),
        { ry, s: [1, 1, 0.4] },
      );
    }
  });
}
/* tools point toward -z */
function tool(k, sm) {
  const X = -PI / 2,
    cy = (g, kind, c, z, y = 0, x = 0) => put(g, kind, c, x, y, z, { rx: X });
  const clear = (cache.clear ??= new T.MeshStandardMaterial({
    color: '#f2ffff',
    transparent: true,
    opacity: 0.28,
    roughness: 0.06,
    envMapIntensity: 1.7,
    depthWrite: false,
  }));
  const g = model(() => {
    if (k === 0) {
      cy(
        turn(
          [
            [0, 0],
            [0.13, 0],
            [0.15, 0.02],
            [0.15, 0.05],
            [0.1, 0.08],
            [0, 0.08],
          ],
          24,
        ),
        'plastic',
        JAM,
        0.27,
      );
      cy(
        turn(
          [
            [0, 0],
            [0.12, 0],
            [0.125, 0.03],
            [0.1, 0.1],
            [0.062, 0.15],
            [0.03, 0.33],
            [0.018, 0.36],
            [0, 0.36],
          ],
          24,
        ),
        'plastic',
        JAM,
        -0.25,
      );
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.28;
        cy(rbox(0.012, 0.07, 0.02, 0.005, 1), 'plastic', '#d61f5e', -0.29, sin(a) * 0.118, cos(a) * 0.118);
      }
      cy(
        turn(
          [
            [0.138, 0],
            [0.142, 0.01],
            [0.142, 0.17],
            [0.138, 0.18],
            [0.134, 0.1],
          ],
          28,
        ),
        'paper',
        MILK,
        0.1,
      );
      cy(
        turn(
          [
            [0.143, 0],
            [0.144, 0.005],
            [0.144, 0.03],
            [0.143, 0.035],
          ],
          28,
        ),
        'paper',
        LIME,
        0.08,
      );
    }
    if (k === 1) {
      cy(
        turn(
          [
            [0.05, 0],
            [0.17, 0.03],
            [0.26, 0.12],
            [0.31, 0.26],
            [0.35, 0.27],
            [0.35, 0.3],
            [0.3, 0.3],
            [0.245, 0.15],
            [0.16, 0.07],
            [0, 0.05],
          ],
          40,
        ),
        'metal',
        '#36b9e8',
        -0.1,
      );
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 7 + j * 4; i++) {
          const a = ((i + j * 0.5) / (7 + j * 4)) * 6.283,
            r = 0.12 + j * 0.068,
            z = -0.1 - [0.035, 0.09, 0.17][j];
          put(ball(0.016, 7, 5), 'plastic', INK, cos(a) * r, sin(a) * r, z + 0.0, { s: [1, 1, 1] });
        }
      cy(
        turn(
          [
            [0, 0],
            [0.045, 0],
            [0.055, 0.04],
            [0.04, 0.12],
            [0.05, 0.3],
            [0.035, 0.34],
            [0, 0.34],
          ],
          18,
        ),
        'wood',
        '#d98e4a',
        0.27,
      );
      cy(
        turn(
          [
            [0.0, 0],
            [0.06, 0],
            [0.06, 0.05],
            [0, 0.05],
          ],
          18,
        ),
        'metal',
        '#e9f1f6',
        -0.06,
      );
      for (const s of [1, -1])
        put(ring(0.07, 0.018, 8, 16), 'metal', '#36b9e8', s * 0.4, 0, -0.38, { rx: PI / 2 });
    }
    if (k === 2) {
      const q = flow(
        [
          [0, 0],
          [0.09, 0.02],
          [0.16, 0.1],
          [0.17, 0.2],
          [0.12, 0.3],
          [0.075, 0.36],
          [0.08, 0.4],
          [0, 0.4],
        ],
        28,
      );
      cy(q, 'plastic', '#ff7a1f', 0.42);
      cy(
        turn(
          [
            [0.0, 0],
            [0.1, 0],
            [0.1, 0.05],
            [0, 0.05],
          ],
          24,
        ),
        'metal',
        '#ffcf2e',
        0.06,
      );
      cy(
        turn(
          [
            [0, 0],
            [0.09, 0],
            [0.085, 0.03],
            [0.035, 0.1],
            [0.022, 0.28],
            [0.016, 0.3],
            [0, 0.3],
          ],
          20,
        ),
        'metal',
        '#ffcf2e',
        -0.62,
      );
      for (let i = 0; i < 6; i++)
        put(ring(0.082, 0.004, 5, 24, i % 2 ? 2 : 3.4), 'plastic', INK, 0, 0, -0.08 - i * 0.09);
    }
    if (k === 3) {
      put(
        tube(
          [
            [0, -0.03, 0.44],
            [0, -0.05, 0.3],
            [0, -0.04, 0.05],
            [0, 0.02, -0.2],
            [0, 0.1, -0.27],
          ],
          0.028,
          10,
          24,
        ),
        'metal',
        '#eef4f8',
      );
      put(
        tube(
          [
            [0, -0.03, 0.46],
            [0, -0.05, 0.3],
            [0, -0.045, 0.12],
          ],
          0.043,
          10,
          12,
        ),
        'plastic',
        JAM,
      );
      put(ring(0.035, 0.012, 6, 14), 'metal', '#eef4f8', 0, -0.02, 0.49, { ry: PI / 2 });
      const q = new T.LatheGeometry(
        [
          [0, -0.2],
          [0.1, -0.18],
          [0.18, -0.09],
          [0.21, 0],
          [0.225, 0.01],
          [0.21, 0.02],
          [0.17, -0.07],
          [0.09, -0.15],
          [0, -0.165],
        ].map((a) => new T.Vector2(...a)),
        32,
      );
      put(q, 'metal', '#eef4f8', 0, 0.08, -0.46);
    }
  });
  let f;
  if (k === 0) {
    f = mesh(new T.CylinderGeometry(0.118, 0.118, 0.5, 20), sm, 0, 0, 0);
    f.rotation.x = X;
    f.userData.ax = [0, 0.25];
    const c = mesh(new T.CylinderGeometry(0.134, 0.134, 0.5, 24, 1, true), clear, 0, 0, 0, g);
    c.rotation.x = X;
  }
  if (k === 1) {
    const q = pool(0.21, 0.08, 7, 0.05);
    f = mesh(q, sm, 0, 0, -0.2);
    f.rotation.x = X;
  }
  if (k === 2) {
    f = mesh(new T.CylinderGeometry(0.056, 0.056, 0.6, 16), sm, 0, 0, -0.3);
    f.rotation.x = X;
    f.userData.ax = [-0.3, 0.3];
    const c = mesh(new T.CylinderGeometry(0.074, 0.074, 0.62, 22, 1, true), clear, 0, 0, -0.3, g);
    c.rotation.x = X;
  }
  if (k === 3) {
    f = mesh(
      warp(ball(0.18, 24, 16), (x, y, z) => [
        x * (1 + 0.05 * sin(atan2(z, x) * 5)),
        y * 0.8,
        z * (1 + 0.05 * sin(atan2(z, x) * 5)),
      ]),
      sm,
      0,
      0.09,
      -0.46,
    );
  }
  g.add(f);
  g.userData.fill = f;
  f.castShadow = false;
  return g;
}
/* show how much slime is left in a tool */
function fillTool(t, k, q) {
  const f = t.userData.fill,
    a = f.userData.ax;
  q = max(0.02, q);
  if (a) {
    f.scale.y = q;
    f.position.z = a[0] - a[1] * (1 - q) * (k === 2 ? 1 : 1);
  } else f.scale.setScalar(0.25 + 0.75 * q);
}
function jelly(color, k, tk = 0) {
  const g = new T.Group(),
    sm = slimeMat(color),
    b = new T.Group(),
    c = BODY[k];
  g.add(b);
  const bd = mesh(BGEO[k], sm, 0, 0, 0, b);
  b.add(model(() => dress(k)));
  const ey = eyes(k);
  ey.position.y = c.ey;
  b.add(ey);
  if (k === 4)
    for (const s of [1, -1]) {
      const l = mesh(
        ball(c.er * 1.1, 18, 8, 0, 7, 0, 1.45),
        sm,
        s * c.eg,
        c.ey + 0.01,
        -wide(k, c.ey) * 0.93,
        b,
      );
      l.rotation.set(-0.1, -s * 0.3, 0);
      l.scale.set(1, 1.12, 0.62);
    }
  const hw = wide(k, 0.7) + 0.05;
  for (const s of [1, -1]) {
    const h = mesh(ball(0.135, 14, 10), sm, s * hw, 0.7, -0.26, b);
    h.scale.set(1, 1.1, 1);
  }
  const tools = [0, 1, 2, 3].map((i) => {
    const t = tool(i, sm);
    t.position.set(hw + 0.02, 0.8, -0.42);
    t.scale.setScalar(1.3);
    t.visible = i === tk;
    b.add(t);
    return t;
  });
  const sh = mesh(BLOB, BLOBM, 0, 0.03, 0);
  sh.rotation.x = -PI / 2;
  sh.scale.setScalar(wide(k, 0.12) * 1.6);
  g.add(sh);
  g.userData = { b, sm, tools, sh, ey, bl: rr(1, 4), k };
  return g;
}
const blink = (u, dt) => {
  u.bl -= dt;
  if (u.bl < 0) u.bl = rr(1.6, 5);
  u.ey.scale.y = u.bl < 0.13 ? max(0.08, abs(u.bl - 0.065) / 0.065) : 1;
};
function tagSprite(n, c) {
  const t = tex(384, 96, (g, w, h) => {
    otext(g, n, w / 2, 64, 48, c, 0.26);
  });
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false, toneMapped: false, fog: false }));
  s.scale.set(2.8, 0.7, 1);
  s.position.y = 2.6;
  return s;
}

/* ---------- slime pools: globs, bits, splats ---------- */
const M4 = new T.Matrix4(),
  Q = new T.Quaternion(),
  Q2 = new T.Quaternion(),
  V = new T.Vector3(),
  V2 = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0),
  FZ = new T.Vector3(0, 0, 1),
  C = new T.Color(),
  Z0 = new T.Matrix4().makeScale(0, 0, 0);
const wetMat = (o) => {
  const m = slimeMat('#fff', { emissive: '#000000', ...o });
  return m;
};
const IM = (g, n, o) => {
  const m = new T.InstancedMesh(g, wetMat(o), n);
  m.frustumCulled = false;
  for (let i = 0; i < n; i++) {
    m.setMatrixAt(i, Z0);
    m.setColorAt(i, C.set('#fff'));
  }
  scene.add(m);
  return m;
};
const NB = 220,
  NP = 320,
  NS = touch ? 90 : 140;
const globM = IM(ball(1, 14, 10), NB),
  bitM = IM(ball(1, 8, 6), NP);
/* four splat shapes: three starbursts of rounded fingers and one that runs down walls */
function splatG(seed, run, n = 60, m = 9) {
  let s = seed * 97.3;
  const R1 = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    },
    L = run ? 7 : 9,
    lobes = [];
  for (let i = 0; i < L; i++)
    lobes.push({
      a: run ? -PI / 2 + (i - 3) * 0.42 + R1() * 0.1 : (i / L) * 2 * PI + R1() * 0.4,
      w: 0.1 + R1() * 0.1,
      l: run ? 0.2 + R1() * 0.75 * (1 - abs(i - 3) * 0.12) : 0.15 + R1() * 0.55,
    });
  const rad = (a) => {
    let r = 0.5 + 0.05 * sin(a * 3 + seed);
    for (const l of lobes) {
      const d = abs(angd(a, l.a)) / l.w;
      if (d < 3) r += l.l * Math.exp(-(d ** 4) * 0.9);
    }
    return r;
  };
  const p = [0, 0, 0.13],
    ix = [],
    K = [
      [0.45, 0.125],
      [0.75, 0.105],
      [0.92, 0.065],
      [1, 0],
    ];
  K.forEach(([q, h], r) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI,
        w = rad(a);
      p.push(cos(a) * w * q, sin(a) * w * q, h * (0.7 + (0.3 / w) * 0.6));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        b = 1 + r * n;
      if (!r) ix.push(0, 1 + i, 1 + j);
      else ix.push(b - n + i, b + i, b - n + j, b - n + j, b + i, b + j);
    }
  });
  for (const l of lobes)
    if (R1() < 0.7) {
      const d = 0.62 + l.l + 0.12 + R1() * 0.2,
        x = cos(l.a) * d,
        y = sin(l.a) * d,
        r = 0.04 + R1() * 0.06,
        o = p.length / 3;
      p.push(x, y, r * 0.9);
      for (let i = 0; i < m; i++) {
        const a = (i / m) * 6.283;
        p.push(x + cos(a) * r, y + sin(a) * r, 0);
      }
      for (let i = 0; i < m; i++) ix.push(o, o + 1 + i, o + 1 + ((i + 1) % m));
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
const splMs = [0, 1, 2, 3].map((i) => {
  const m = IM(splatG(i + 1, i === 3), NS, { polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.08 });
  m.receiveShadow = true;
  return m;
});
let globs = [],
  bits = [],
  puds = [];
const spi = [0, 0, 0, 0],
  spls = [[], [], [], []];
function splat(x, y, z, n, s, c) {
  const wall = abs(n[1]) < 0.5,
    k = wall && s > 0.4 ? 3 : floor(rnd() * 3),
    i = spi[k]++ % NS,
    m = splMs[k];
  if (wall) Q.setFromAxisAngle(UP, atan2(n[0], n[2]));
  else Q.setFromUnitVectors(FZ, V.set(...n));
  Q.multiply(Q2.setFromAxisAngle(FZ, k === 3 ? rr(-0.15, 0.15) : rnd() * 6.28));
  spls[k][i] = {
    p: [x + n[0] * 0.01, y + n[1] * 0.01, z + n[2] * 0.01],
    q: Q.clone(),
    s,
    t: 0,
    run: k === 3,
  };
  m.count = min(NS, spi[k]);
  m.setColorAt(i, C.set(c));
  m.instanceColor.needsUpdate = true;
}
/* shrink a splat so it does not hang over the edge of what it landed on */
function fit(s, x, y, z, n, q) {
  if (!s || s === 1) return q;
  let m;
  if (n[1] > 0.5)
    m = s.t === 'c' ? s.r - hypot(x - s.x, z - s.z) : min(x - s.x0, s.x1 - x, z - s.z0, s.z1 - z);
  else {
    m = min(topAt(s, x, z) - y, s.edge ? 9 : y - s.y0 + 0.4);
    if (s.t === 'c') m = min(m, s.r * 0.35);
    else m = min(m, n[0] ? min(z - s.z0, s.z1 - z) : min(x - s.x0, s.x1 - x));
  }
  return min(q, max(0.16, m * 1.05));
}
/* the highest surface at x, z that is not above y (give or take a step) */
function under(x, y, z) {
  let h = 0,
    s = 1;
  for (const q of solids)
    if (over(q, x, z, 0)) {
      const t = topAt(q, x, z);
      if (t <= y + 0.6 && t > h) {
        h = t;
        s = q;
      }
    }
  return { y: h, s, n: topN(s) };
}
/* a splat on whatever is below, lying along it */
function splatDown(x, y, z, q, c) {
  const f = under(x, y, z);
  splat(x, f.y, z, f.n, fit(f.s, x, f.y, z, f.n, q), c);
}
function burst(x, y, z, c, n, sp, sz = 0.13, mark = true) {
  for (let i = 0; i < n && bits.length < NP; i++) {
    const a = rnd() * 6.28,
      u = rr(0.2, 1);
    bits.push({
      x,
      y,
      z,
      vx: cos(a) * sp * u,
      vy: rr(0.2, 1.1) * sp,
      vz: sin(a) * sp * u,
      c,
      s: sz * rr(0.4, 1.5),
      t: rr(0.4, 0.95),
      dry: !mark,
    });
  }
}
function clearPools() {
  globs = [];
  bits = [];
  puds = [];
  spls.forEach((l, k) => {
    l.length = 0;
    spi[k] = 0;
    for (let i = 0; i < NS; i++) splMs[k].setMatrixAt(i, Z0);
    splMs[k].count = 0;
    splMs[k].instanceMatrix.needsUpdate = true;
  });
}
function drawPools(dt) {
  let k = 0;
  for (const g of globs) {
    if (k >= NB) break;
    V.set(g.vx, g.vy, g.vz);
    const v = V.length();
    Q.setFromUnitVectors(FZ, V.normalize());
    const w = 1 + sin(g.t * 40) * 0.12;
    M4.compose(
      V2.set(g.x + g.ox, g.y + g.oy, g.z + g.oz),
      Q,
      V.set(g.s * w, g.s * (2 - w), g.s * (1 + v * 0.02)),
    );
    globM.setMatrixAt(k, M4);
    globM.setColorAt(k++, C.set(g.c));
    if ((g.k === 3 && rnd() < dt * 30) || rnd() < dt * 4)
      bits.push({
        x: g.x,
        y: g.y,
        z: g.z,
        vx: g.vx * 0.1,
        vy: 0,
        vz: g.vz * 0.1,
        c: g.c,
        s: g.s * 0.4,
        t: 0.5,
      });
  }
  globM.count = k;
  globM.instanceMatrix.needsUpdate = true;
  globM.instanceColor.needsUpdate = true;
  k = 0;
  bits = bits.filter((b) => {
    b.t -= dt;
    b.vy -= 20 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.t <= 0) return false;
    const hit = b.vy < 0 && inside(b.x, b.y, b.z);
    if (hit) {
      /* droplets mark whatever they land on; the ones that hit a side just go */
      if (!b.dry && rnd() < 0.4 && (hit === 1 || topAt(hit, b.x, b.z) - b.y < 0.4))
        splatDown(b.x, b.y, b.z, b.s * 2.6, b.c);
      return false;
    }
    if (k >= NP) return false;
    const s = b.s * min(1, b.t * 3);
    V.set(b.vx, b.vy, b.vz);
    const v = V.length();
    Q.setFromUnitVectors(FZ, V.normalize());
    M4.compose(V2.set(b.x, b.y, b.z), Q, V.set(s, s, s * (1 + v * 0.07)));
    bitM.setMatrixAt(k, M4);
    bitM.setColorAt(k++, C.set(b.c));
    return true;
  });
  bitM.count = k;
  bitM.instanceMatrix.needsUpdate = true;
  bitM.instanceColor.needsUpdate = true;
  spls.forEach((l, j) => {
    let ch = false;
    l.forEach((s, i) => {
      const e = s.run ? 3.5 : 0.35;
      if (wash && s.s) {
        s.w = max(0, (s.w ?? 1) - dt * (0.12 + (i % 7) * 0.03));
        if (!s.w) s.s = 0;
      }
      if (s.t < e || (wash && s.w !== undefined)) {
        s.t = min(e, s.t + dt);
        const q = min(1, s.t / 0.16),
          a = s.s * (s.w ?? 1) * (1 + 0.25 * sin(min(1, s.t / 0.35) * PI)) * (1 - (1 - q) ** 3),
          d = s.run ? 1 + 0.55 * (1 - (1 - s.t / e) ** 2) : 1;
        M4.compose(V2.set(...s.p), s.q, V.set(a, a * d, a));
        splMs[j].setMatrixAt(i, M4);
        ch = true;
      }
    });
    if (ch) splMs[j].instanceMatrix.needsUpdate = true;
  });
}

/* ---------- sound (all synthesised, original) ---------- */
let ac,
  master,
  mbus,
  noise,
  mstep = 0,
  mnext = 0;
function audio() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const lim = ac.createDynamicsCompressor();
    lim.connect(ac.destination);
    master = ac.createGain();
    mbus = ac.createGain();
    master.connect(lim);
    mbus.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    vols();
  } catch (e) {
    ac = null;
  }
}
const vols = () => {
  if (ac) {
    master.gain.value = S.vol * 0.6;
    mbus.gain.value = S.mus * 0.42;
  }
};
function tone(f0, f1, t, v, type = 'sine', when = 0, out = master) {
  if (!ac) return;
  const a = ac.currentTime + when,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, a);
  o.frequency.exponentialRampToValueAtTime(max(20, f1), a + t);
  g.gain.setValueAtTime(0.0001, a);
  g.gain.linearRampToValueAtTime(v, a + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, a + t);
  o.connect(g).connect(out);
  o.start(a);
  o.stop(a + t + 0.02);
}
function hiss(f0, f1, t, v, q = 2, when = 0, out = master, type = 'bandpass') {
  if (!ac) return;
  const a = ac.currentTime + when,
    s = ac.createBufferSource(),
    b = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = noise;
  b.type = type;
  b.Q.value = q;
  b.frequency.setValueAtTime(f0, a);
  b.frequency.exponentialRampToValueAtTime(f1, a + t);
  g.gain.setValueAtTime(v, a);
  g.gain.exponentialRampToValueAtTime(0.0001, a + t);
  s.connect(b).connect(g).connect(out);
  s.start(a, rnd() * 0.5, t + 0.02);
}
/* wet pluck: a note with a squelchy filter */
function gloop(f, t, v, when = 0, out = master, q = 9, type = 'sawtooth') {
  if (!ac) return;
  const a = ac.currentTime + when,
    o = ac.createOscillator(),
    b = ac.createBiquadFilter(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f * 0.94, a);
  o.frequency.exponentialRampToValueAtTime(f, a + 0.04);
  b.type = 'lowpass';
  b.Q.value = q;
  b.frequency.setValueAtTime(f * 1.5, a);
  b.frequency.exponentialRampToValueAtTime(f * 8, a + 0.05);
  b.frequency.exponentialRampToValueAtTime(f * 1.2, a + t);
  g.gain.setValueAtTime(0.0001, a);
  g.gain.linearRampToValueAtTime(v, a + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a + t);
  o.connect(b).connect(g).connect(out);
  o.start(a);
  o.stop(a + t + 0.02);
}
const dv = (x, z) => (P ? clamp(1 - hypot(x - P.x, z - P.z) / 38, 0, 1) ** 1.6 : 0);
const sfx = {
  shot: [
    (v) => {
      hiss(900, 2600, 0.07, 0.32 * v, 3);
      gloop(rr(170, 210), 0.09, 0.2 * v, 0, master, 14);
    },
    (v) => {
      hiss(500, 1500, 0.2, 0.9 * v, 1.2);
      gloop(92, 0.24, 0.6 * v, 0, master, 12);
    },
    (v) => {
      hiss(2600, 500, 0.28, 0.7 * v, 2);
      tone(900, 120, 0.25, 0.4 * v, 'triangle');
    },
    (v) => {
      gloop(120, 0.26, 0.6 * v, 0, master, 16);
      hiss(400, 900, 0.14, 0.4 * v);
    },
  ],
  splat: (v) => {
    if (v < 0.04) return;
    hiss(rr(500, 900), 220, 0.13, 0.55 * v, 1.6);
    tone(rr(170, 230), 70, 0.1, 0.3 * v);
  },
  boom: (v) => {
    hiss(900, 110, 0.4, 1.1 * v, 0.8);
    tone(150, 38, 0.4, 0.8 * v);
    gloop(70, 0.4, 0.4 * v);
  },
  hit: (c) => {
    tone(c ? 1250 : 860, c ? 1700 : 980, 0.07, 0.3, 'triangle');
    if (c) tone(2100, 2500, 0.06, 0.14, 'sine', 0.03);
  },
  pop: () => {
    tone(300, 1100, 0.13, 0.5);
    [660, 880, 1320].forEach((f, i) => tone(f, f * 1.02, 0.14, 0.2, 'triangle', 0.06 + i * 0.05));
  },
  hurt: () => gloop(120, 0.18, 0.6, 0, master, 14),
  jump: () => tone(210, 430, 0.1, 0.16),
  land: (v) => hiss(500, 160, 0.12, 0.3 * v, 1),
  slide: () => hiss(1500, 350, 0.35, 0.26, 1),
  boing: () => {
    tone(150, 620, 0.28, 0.5);
    tone(300, 900, 0.2, 0.15, 'triangle', 0.05);
  },
  get: () => [520, 660, 880, 1100].forEach((f, i) => tone(f, f, 0.14, 0.22, 'triangle', i * 0.06)),
  whistle: () => {
    tone(700, 1900, 1.6, 0.16, 'triangle');
    tone(1050, 2300, 1.6, 0.08, 'sine', 0.05);
  },
  rattle: (v) => {
    for (let i = 0; i < 7; i++) tone(rr(300, 420), 200, 0.05, 0.2 * v, 'square', i * 0.12);
  },
  ding: (v) => {
    tone(1560, 1540, 0.7, 0.35 * v, 'triangle');
    tone(150, 620, 0.28, 0.5 * v);
  },
  rush: (t) => {
    hiss(500, 900, t, 0.28, 0.7);
    hiss(2400, 1700, t, 0.1, 0.8);
  },
  blip: (v) => tone(500, 1300, 0.09, 0.3 * v),
  smash: (v) => {
    hiss(3200, 700, 0.25, 0.8 * v, 1);
    sfx.boom(v);
  },
  refill: () => {
    gloop(130, 0.16, 0.25);
    gloop(170, 0.16, 0.25, 0.18);
    gloop(220, 0.18, 0.25, 0.36);
  },
  beep: (h) => {
    tone(h ? 880 : 440, h ? 880 : 440, h ? 0.4 : 0.14, 0.3, 'triangle');
    if (h) tone(1320, 1320, 0.4, 0.18, 'triangle');
  },
  die: () => {
    tone(480, 60, 0.5, 0.5);
    hiss(900, 130, 0.45, 0.7, 1);
  },
  ui: () => {
    tone(420, 620, 0.07, 0.2);
    hiss(1200, 2200, 0.04, 0.1, 3);
  },
  wipe: () => {
    hiss(300, 1500, 0.45, 0.6, 1);
    gloop(80, 0.5, 0.4, 0.05);
  },
  /* the sound logo: three gloops and a splat */
  logo: () => {
    gloop(196, 0.24, 0.6, 0, master, 14);
    gloop(262, 0.24, 0.6, 0.17, master, 14);
    gloop(392, 0.4, 0.65, 0.34, master, 14);
    hiss(1100, 160, 0.4, 0.9, 1, 0.52);
    tone(140, 42, 0.35, 0.7, 'sine', 0.52);
  },
};
/* an original loop: squelchy bass, soft kit, marimba on top */
const SC = [0, 2, 4, 7, 9, 12, 14, 16],
  BS = [0, 9, 5, 7],
  HK = [
    4, -1, 2, 4, -1, 5, 4, -1, 2, -1, 1, 2, -1, 0, -1, -1, 5, -1, 4, 2, -1, 4, -1, -1, 1, -1, 2, 4, -1, 2, 0,
    -1,
  ],
  BL = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 2];
setInterval(() => {
  if (!ac || ac.state !== 'running' || !S.mus || state === 'pause' || document.hidden) {
    mnext = 0;
    return;
  }
  if (mnext < ac.currentTime) mnext = ac.currentTime + 0.05;
  const play = state === 'play' || state === 'count',
    st = 60 / (play ? 132 : 112) / 4;
  while (mnext < ac.currentTime + 0.25) {
    const w = max(0, mnext - ac.currentTime),
      i = mstep % 16,
      br = floor(mstep / 16),
      r = (98 * 2 ** (BS[br % 4] / 12)) / (BS[br % 4] > 6 ? 2 : 1),
      q = play && left < 30;
    if (BL[i]) gloop(r * BL[i], 0.2, 0.5, w, mbus, 8);
    if (i % 4 === 0 && (play || br % 2 === 0 || i === 0)) tone(130, 42, 0.16, 0.9, 'sine', w, mbus);
    if (i % 8 === 4) hiss(1900, 900, 0.12, play ? 0.5 : 0.3, 0.8, w, mbus);
    if (i % 2 === 0 || q) hiss(8000, 9000, 0.03, i % 4 === 2 ? 0.24 : 0.1, 0.7, w, mbus, 'highpass');
    const n = HK[(mstep + (br % 8 > 3 ? 7 : 0)) % 32];
    if (n >= 0 && (play ? br % 4 !== 3 || i < 8 : br % 8 > 1)) {
      const f = 392 * 2 ** (SC[n] / 12);
      tone(f, f, 0.22, 0.24, 'sine', w, mbus);
      tone(f * 4, f * 4, 0.05, 0.09, 'sine', w, mbus);
    }
    if (i === 0 && !play)
      for (const k of [0, 2, 4])
        tone(
          196 * 2 ** (SC[k] / 12) * (BS[br % 4] ? 1 : 1),
          196 * 2 ** (SC[k] / 12),
          1.6,
          0.07,
          'triangle',
          w,
          mbus,
        );
    mnext += st * (i % 2 ? 0.88 : 1.12);
    mstep++;
  }
}, 80);

/* ---------- game state ---------- */
const TOOLS = [
  {
    n: 'Squeezy',
    rate: 0.09,
    ammo: 42,
    re: 1.15,
    dmg: 9,
    spd: 72,
    grav: 5,
    spread: 0.014,
    s: 0.13,
    cnt: 1,
    rng: 38,
    sp: 0.55,
    kick: 0.02,
    g: 7,
  },
  {
    n: 'Colander',
    rate: 0.72,
    ammo: 7,
    re: 1.5,
    dmg: 10,
    spd: 58,
    grav: 9,
    spread: 0.075,
    s: 0.15,
    cnt: 9,
    rng: 12,
    sp: 0.6,
    kick: 0.1,
    g: 16,
  },
  {
    n: 'Baster',
    rate: 0.95,
    ammo: 5,
    re: 1.7,
    dmg: 78,
    spread: 0.001,
    cnt: 1,
    rng: 70,
    sp: 1,
    kick: 0.13,
    g: 4,
    ray: 1,
  },
  {
    n: 'Ladle',
    rate: 0.8,
    ammo: 5,
    re: 1.6,
    dmg: 86,
    spd: 27,
    grav: 20,
    spread: 0.005,
    s: 0.34,
    cnt: 1,
    rng: 20,
    sp: 2.1,
    kick: 0.08,
    g: 10,
    lob: 1,
  },
];
const NAMES = [
  'Crumpet',
  'Dribbles',
  'Pickle',
  'Mushy P',
  'Sir Spill',
  'Noodle',
  'Marmalade',
  'Blobert',
  'Custardo',
  'Turnip',
  'Squidge',
  'Gravy Dave',
  'Pudding',
  'Beans',
];
const BOTS = [
  { turn: 4, err: 0.13, react: 0.75, dmg: 0.45, rate: 2.1, spd: 0.8 },
  { turn: 6.5, err: 0.07, react: 0.42, dmg: 0.65, rate: 1.45, spd: 0.92 },
  { turn: 11, err: 0.035, react: 0.2, dmg: 0.9, rate: 1.1, spd: 1 },
];
let state = 'load',
  ents = [],
  P = null,
  time = 0,
  left = 0,
  now = 0,
  mode = 'ffa',
  team = [0, 0],
  zone = null,
  look = { yaw: 0, pitch: 0 },
  shake = 0,
  killer = null,
  vm = null,
  vmTools = [],
  kick = 0,
  bob = 0,
  eyeY = 0,
  zoom = 0,
  cdLast = 9,
  trails = [];
const keys = {},
  inp = { mx: 0, mz: 0, fire: 0, jump: 0, slide: 0, zoom: 0 };
/* in a match with friends: a bright pointer over real players, a faded name marked BOT over the rest */
function mixedTag(e) {
  const t = tex(512, 128, (g, w) => {
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const pill = (x, wide, y, h, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(x, y, wide, h, h / 2);
      g.fill();
    };
    if (e.human) {
      g.font = '800 60px "Baloo 2",sans-serif';
      const n = min(430, g.measureText(e.name).width),
        x = (w - n) / 2;
      const shape = (o, c) => {
        pill(x - 30 - o, n + 60 + o * 2, 10 - o, 78 + o * 2, c);
        g.beginPath();
        g.moveTo(w / 2 - 26 - o, 82);
        g.lineTo(w / 2 + 26 + o, 82);
        g.lineTo(w / 2, 114 + o);
        g.fill();
      };
      shape(8, INK);
      shape(0, LIME);
      g.fillStyle = INK;
      g.fillText(e.name, x, 54, 430);
    } else {
      g.font = '800 40px "Baloo 2",sans-serif';
      const n = g.measureText(e.name).width,
        x = (w - n - 100) / 2;
      pill(x, 88, 40, 46, INK);
      g.fillStyle = '#fff';
      g.fillText('BOT', x + 13, 66);
      g.lineWidth = 9;
      g.lineJoin = 'round';
      g.strokeStyle = INK;
      g.strokeText(e.name, x + 100, 66);
      g.fillStyle = '#d8ccd9';
      g.fillText(e.name, x + 100, 66);
    }
  });
  e.tag.material.map.dispose();
  e.tag.material.map = t;
  e.tag.scale.set(e.human ? 4 : 3.2, e.human ? 1 : 0.8, 1);
  e.tag.position.y = e.human ? 2.75 : 2.55;
}
/* true while real people share the match */
let mixed = false;
function ent(name, color, who, bot) {
  const m = jelly(color, who);
  scene.add(m);
  const e = {
    name,
    color,
    who,
    m,
    bot,
    human: !bot,
    team: 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    hp: 100,
    alive: false,
    resp: 0,
    w: 0,
    ammo: TOOLS.map((t) => t.ammo),
    re: 0,
    cd: 0,
    score: 0,
    pops: 0,
    outs: 0,
    streak: 0,
    last: -9,
    fizz: 0,
    sugar: 0,
    sq: 0,
    wob: 0,
    hop: 0,
    slideT: 0,
    slideCd: 0,
    sliding: false,
    acc: 0,
    guard: 0,
  };
  if (bot) {
    e.tag = tagSprite(name, '#fff');
    m.add(e.tag);
    e.ai = {
      path: [],
      i: 0,
      re: 0,
      see: null,
      seen: 0,
      look: 0,
      str: 1,
      strT: 0,
      stuck: 0,
      lx: 0,
      lz: 0,
      err: 0,
      ex: 0,
      ey: 0,
    };
  }
  return e;
}
/* pickups and bounce pads, one mesh per material */
const PM = {
  jam: () => {
    put(
      turn(
        [
          [0, 0],
          [0.27, 0],
          [0.32, 0.06],
          [0.32, 0.44],
          [0.26, 0.52],
          [0, 0.52],
        ],
        26,
      ),
      'gloss',
      JAM,
      0,
      -0.3,
      0,
    );
    put(
      turn(
        [
          [0.322, 0],
          [0.33, 0.01],
          [0.33, 0.2],
          [0.322, 0.21],
        ],
        26,
      ),
      'paper',
      MILK,
      0,
      -0.16,
      0,
    );
    put(ball(0.07, 10, 8), 'gloss', '#e8112d', 0, -0.06, -0.33, { s: [1, 1, 0.3] });
    put(
      warp(
        turn(
          [
            [0, 0.14],
            [0.24, 0.14],
            [0.31, 0.08],
            [0.4, -0.06],
          ],
          40,
        ),
        (x, y, z) => {
          const a = atan2(z, x);
          return [x, y + (y < 0 ? 0.03 * sin(a * 9) : 0), z];
        },
      ),
      'cloth',
      (x, y, z) => ((floor(x * 9 + 40) + floor(z * 9 + 40)) % 2 ? '#fff' : '#ff5c7a'),
      0,
      0.22,
      0,
    );
    put(ring(0.29, 0.025, 6, 26), 'gloss', LIME, 0, 0.26, 0, { rx: PI / 2 });
  },
  fizz: () => {
    put(
      turn(
        [
          [0, 0],
          [0.22, 0],
          [0.25, 0.05],
          [0.25, 0.62],
          [0.2, 0.7],
          [0, 0.7],
        ],
        26,
      ),
      'metal',
      '#1fb4f5',
      0,
      -0.36,
      0,
    );
    put(
      turn(
        [
          [0, 0],
          [0.21, 0],
          [0.22, 0.03],
          [0.19, 0.05],
          [0, 0.03],
        ],
        26,
      ),
      'metal',
      '#eef4f8',
      0,
      0.34,
      0,
    );
    put(
      turn(
        [
          [0.252, 0],
          [0.258, 0.01],
          [0.258, 0.3],
          [0.252, 0.31],
        ],
        26,
      ),
      'paper',
      CUST,
      0,
      -0.2,
      0,
    );
    for (const s of [1, -1])
      for (let i = 0; i < 3; i++)
        put(ball(0.045 + i * 0.012, 10, 8), 'gloss', '#fff', (i - 1) * 0.1, -0.12 + i * 0.08, s * 0.26, {
          s: [1, 1, 0.3],
        });
    put(rbox(0.12, 0.02, 0.07, 0.01, 1), 'metal', '#ff7a1f', 0.04, 0.385, 0);
  },
  sugar: () => {
    put(rbox(0.62, 0.62, 0.62, 0.07, 3), 'sugar', '#ffffff');
    for (const [x, y, z] of [
      [0.42, 0.36, 0.1],
      [-0.44, 0.1, 0.3],
      [0.1, 0.5, -0.4],
      [-0.3, -0.36, -0.42],
    ])
      put(new T.OctahedronGeometry(0.07), 'glow', '#fff2b0', x, y, z, { s: [0.5, 1.5, 0.5] });
  },
};
const PCOL = { jam: JAM, fizz: '#1fb4f5', sugar: '#ffe58a' },
  haloT = tex(128, 128, (g) => {
    const q = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    q.addColorStop(0, '#666');
    q.addColorStop(0.62, '#555');
    q.addColorStop(0.72, '#fff');
    q.addColorStop(0.82, '#555');
    q.addColorStop(1, '#000');
    g.fillStyle = q;
    g.fillRect(0, 0, 128, 128);
  });
function loadMap(i) {
  if (world) {
    scene.remove(world);
    world.traverse((o) => {
      o.geometry?.dispose();
      if (o.material?.map || (o.material?.alphaMap && o.material.alphaMap !== haloT)) {
        o.material.map?.dispose();
        o.material.alphaMap?.dispose();
        o.material.dispose();
      }
    });
  }
  buildMap(i);
  buildNav();
  happen(0, true);
  sun.shadow.needsUpdate = true;
  pads.forEach((p) => {
    const plate = model(
      () =>
        put(
          turn(
            [
              [0, 0.06],
              [1.3, 0.06],
              [1.75, 0.12],
              [1.9, 0.2],
              [1.86, 0.24],
              [1.3, 0.12],
              [0, 0.12],
            ],
            44,
          ),
          'ceramic',
          (x, y, z) => (hypot(x, z) > 1.7 ? p.c : '#fff'),
        ),
      { shadow: true },
    );
    plate.position.set(p.x, p.y, p.z);
    world.add(plate);
    p.m = mesh(
      warp(
        flow(
          [
            [1.5, 0.1],
            [1.52, 0.25],
            [1.3, 0.62],
            [1.22, 0.7],
            [1.12, 0.78],
            [0.86, 1.12],
            [0.78, 1.18],
            [0.5, 1.24],
            [0, 1.2],
          ],
          72,
          40,
        ),
        (x, y, z) => {
          const a = atan2(z, x),
            r = hypot(x, z),
            q = 1 + 0.055 * sin(a * 12) * clamp(r * 1.6 - 0.5, 0, 1);
          return [x * q, y * 0.62, z * q];
        },
      ),
      slimeMat(p.c, { emissiveIntensity: 0.16 }),
      p.x,
      p.y,
      p.z,
      world,
    );
    p.m.castShadow = true;
  });
  picks.forEach((p) => {
    const g = model(PM[p.k]);
    g.scale.setScalar(1.2);
    g.position.set(p.x, p.y + 0.9, p.z);
    world.add(g);
    p.m = g;
    p.t = 0;
    const h = mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({
        color: PCOL[p.k],
        alphaMap: haloT,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
      p.x,
      p.y + 0.04,
      p.z,
      world,
    );
    h.rotation.x = -PI / 2;
    p.gl = h;
  });
  clearPools();
}
function spawn(e) {
  let best = null,
    bs = -1;
  for (let i = 0; i < 14; i++) {
    const n = nav[pick(nav.ok)];
    let d = 60;
    for (const o of ents) if (o !== e && o.alive && !ally(e, o)) d = min(d, hypot(o.x - n.x, o.z - n.z));
    d += rnd() * 8 - (n.y > 1 ? 5 : 0);
    if (d > bs) {
      bs = d;
      best = n;
    }
  }
  let yaw = e.yaw;
  {
    let q = -1;
    const c = atan2(best.x, best.z);
    for (let k = 0; k < 12; k++) {
      const a = c + (k * PI) / 6,
        d =
          min(26, march(best.x, best.y + 1.4, best.z, -sin(a), 0, -cos(a), 26, 0.6)) + cos((k * PI) / 6) * 7;
      if (d > q) {
        q = d;
        yaw = a;
      }
    }
  }
  place(e, best, yaw, (e.ep || 0) + 1);
  if (state === 'play') tell({ t: 'spawn', i: ents.indexOf(e), ...spot(e) });
}
/* ep counts lives, so a position sent before a respawn can be told from one sent after */
function place(e, at, yaw, ep) {
  Object.assign(e, {
    x: at.x,
    y: at.y,
    z: at.z,
    yaw,
    ep,
    buf: [],
    vx: 0,
    vy: 0,
    vz: 0,
    hp: 100,
    alive: true,
    streak: 0,
    re: 0,
    cd: 0.3,
    fizz: 0,
    sugar: 0,
    ground: true,
    guard: 1.4,
    ammo: TOOLS.map((t) => t.ammo),
    hop: 0,
    sliding: false,
  });
  e.pitch = 0;
  e.m.visible = e !== P;
  if (e === P) {
    look.yaw = e.yaw;
    look.pitch = 0;
    eyeY = e.y + 1.4;
    killer = null;
  } else {
    e.ai.path = [];
    e.ai.see = null;
  }
}
const ally = (a, b) => mode === 'team' && a.team === b.team;
function start() {
  audio();
  mode = S.mode;
  dropEnts();
  loadMap(S.map);
  const my = mode === 'team' ? TEAM[0] : COLORS[S.color];
  P = ent(S.name || 'Wobbles', my, S.who, false);
  P.ci = S.color;
  ents.push(P);
  const names = [...NAMES].sort(() => rnd() - 0.5),
    n = noBots() ? net.guests.length : touch ? 7 : 8,
    used = [S.color],
    who = [0, 1, 2, 3, 4, 5].filter((k) => k !== S.who).sort(() => rnd() - 0.5);
  for (let i = 0; i < n; i++) {
    const tm = mode === 'team' ? (i < (n >> 1) - (n % 2 ? 0 : 1) ? 0 : 1) : i + 1,
      g = net.guests[i],
      k = g ? g.who : (who[i] ?? floor(rnd() * 6));
    let c = g ? g.color : k;
    if (used.includes(c)) {
      const fr = COLORS.map((_, j) => j).filter((j) => !used.includes(j));
      c = fr.length ? fr[0] : k;
    }
    used.push(c);
    const e = ent(g ? g.name : names[i], mode === 'team' ? TEAM[tm] : COLORS[c], k, true);
    e.team = tm;
    e.ci = c;
    e.w = g ? 0 : i % 4;
    if (g) {
      e.bot = false;
      e.human = true;
      e.net = g;
      g.e = e;
    }
    ents.push(e);
  }
  net.solo = noBots();
  buildVM(P.color);
  ents.forEach(spawn);
  begin();
  sendStart();
}
/* everything a match needs once the players are in place */
function begin() {
  mixed = ents.some((e) => e.human && e !== P);
  document.body.classList.toggle('mixed', mixed);
  if (mixed) for (const e of ents) if (e.tag) mixedTag(e);
  document.documentElement.style.setProperty('--me', P.color);
  $('#life img').src = ART.who[P.who] || '';
  overlay = false;
  lastY = look.yaw;
  time = mode === 'hold' ? 240 : 210;
  left = time;
  team = [0, 0];
  zone = null;
  if (mode === 'hold') newZone();
  state = 'count';
  left = 5.6;
  cdLast = 9;
  shT = 0;
  feedEl.replaceChildren();
  show();
  const cd = $('#card');
  cd.hidden = false;
  cd.children[0].textContent = MODES.find((m) => m[0] === mode)[1];
  cd.children[1].textContent = {
    ffa: 'Most splodges wins',
    team: 'You are on Team Lime',
    hold: 'Stand in the glowing ring on your own to score',
  }[mode];
  setW(0);
  board();
}
function buildVM(c) {
  if (vm) vs.remove(vm);
  vm = new T.Group();
  vs.add(vm);
  const sm = slimeMat(c);
  vmTools = [0, 1, 2, 3].map((k) => {
    const t = tool(k, sm);
    vm.add(t);
    return t;
  });
  /* a squishy mitten wrapped round the handle */
  const h = new T.Group();
  vm.add(h);
  h.position.set(0, -0.1, 0.16);
  vm.userData.hand = h;
  mesh(ball(0.115, 20, 14), sm, 0.02, -0.03, 0.02, h).scale.set(1, 0.95, 1.25);
  for (let i = 0; i < 3; i++) {
    const f = mesh(ball(0.052, 14, 10), sm, -0.09, 0.055, -0.07 + i * 0.085, h);
    f.scale.set(1.25, 1.5, 0.9);
    f.rotation.z = -0.5;
  }
  const th = mesh(ball(0.05, 14, 10), sm, 0.115, 0.06, -0.02, h);
  th.scale.set(1, 1.7, 1.1);
  th.rotation.z = 0.35;
  const a = mesh(
    flow(
      [
        [0, 0],
        [0.15, 0.02],
        [0.13, 0.25],
        [0.1, 0.5],
        [0.085, 0.62],
        [0, 0.66],
      ],
      22,
      16,
    ),
    sm,
    0.12,
    -0.56,
    0.6,
    h,
  );
  a.rotation.x = -0.75;
  a.rotation.z = 0.16;
}
let zi = 0;
const ringM = new T.Mesh(
  new T.CylinderGeometry(4, 4, 5, 56, 1, true),
  new T.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    alphaMap: tex(256, 128, (g) => {
      const q = g.createLinearGradient(0, 0, 0, 128);
      q.addColorStop(0, '#000');
      q.addColorStop(0.75, '#777');
      q.addColorStop(1, '#fff');
      g.fillStyle = q;
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#0008';
      for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 16, 122);
    }),
  }),
);
ringM.visible = false;
scene.add(ringM);
function newZone() {
  const s = spots[zi++ % spots.length],
    n = nav[near(s[0], spots.indexOf(s) ? 4 : 0, s[1])];
  zone = { x: n.x, y: n.y, z: n.z, t: 35, own: null, acc: 0 };
  ringM.position.set(n.x, n.y + 2.5, n.z);
}

/* ---------- flinging slime ---------- */
const fwd = (yaw, p) => [-sin(yaw) * cos(p), sin(p), -cos(yaw) * cos(p)];
function setW(k) {
  if (!P) return;
  P.w = (k + 4) % 4;
  P.re = 0;
  P.cd = max(P.cd, 0.18);
  vmTools.forEach((t, i) => (t.visible = i === P.w));
  kick = 0.4;
  hudW();
}
function fire(e) {
  const k = e.w,
    t = TOOLS[k];
  if (e.cd > 0 || e.re > 0 || !e.alive) return;
  if (e.ammo[k] <= 0) {
    refill(e);
    return;
  }
  e.ammo[k]--;
  e.cd = t.rate * (e.bot ? BOTS[+S.diff].rate : 1);
  const yaw = e === P ? look.yaw : e.yaw,
    pt = e === P ? look.pitch : e.pitch;
  const m = { t: 'fire', i: ents.indexOf(e), k, y: yaw, p: pt };
  if (net.role === 'guest') net.link.send(m);
  else tell(m);
  shoot(e, k, yaw, pt);
}
/* also replays shots made in someone else's browser; hurt() decides whose hits count */
function shoot(e, k, yaw, pt) {
  const t = TOOLS[k];
  e.guard = 0;
  e.wob = 0.25;
  const ey = e === P ? eyeY : e.y + (e.net ? 1.42 : 1.25),
    v = e === P ? 1 : dv(e.x, e.z) * 0.6;
  sfx.shot[k](v);
  const f = fwd(yaw, pt),
    rx = cos(yaw),
    rz = -sin(yaw);
  if (e === P) {
    kick = 1;
    const u = min(1.5, look.pitch + t.kick * 0.16) - look.pitch;
    look.pitch += u;
    recoil += u;
  }
  if (t.ray) {
    const sp = e !== P || zoom > 0.5 ? 0 : 0.02,
      d = fwd(yaw + rr(-sp, sp), pt + rr(-sp, sp));
    let D = march(e.x, ey, e.z, ...d, 110, 0.4),
      hit = null,
      best = D;
    for (const o of ents) {
      if (o === e || !o.alive || ally(e, o)) continue;
      const tx = o.x - e.x,
        ty = o.y + 0.85 - ey,
        tz = o.z - e.z,
        a = tx * d[0] + ty * d[1] + tz * d[2];
      if (a < 0 || a > best) continue;
      const px = e.x + d[0] * a,
        py = ey + d[1] * a,
        pz = e.z + d[2] * a;
      if (hypot(px - o.x, pz - o.z) < 0.72 && py > o.y - 0.15 && py < o.y + 1.8) {
        best = a;
        hit = o;
        hit.hy = py;
      }
    }
    const x = e.x + d[0] * best,
      y = ey + d[1] * best,
      z = e.z + d[2] * best;
    trail(e.x + rx * 0.3 + f[0] * 0.7, ey - 0.22 + f[1] * 0.7, e.z + rz * 0.3 + f[2] * 0.7, x, y, z, e.color);
    if (hit) {
      const cr = hit.hy > hit.y + 1;
      hurt(hit, t.dmg * (cr ? 1.5 : 1), e, cr);
      burst(x, y, z, e.color, 9, 5);
    } else if (best < 109) {
      const s = inside(x + d[0] * 0.05, y + d[1] * 0.05, z + d[2] * 0.05),
        n = normal(s, x + d[0] * 0.05, y + d[1] * 0.05, z + d[2] * 0.05);
      if (!s?.edge || y < 3.3) splat(x, y, z, n, fit(s, x, y, z, n, t.sp), e.color);
      burst(x, y, z, e.color, 6, 4);
      sfx.splat(dv(x, z));
      if (s?.br) dent(s.br, t.dmg, e);
    }
    return;
  }
  for (let i = 0; i < t.cnt && globs.length < NB; i++) {
    const a = rnd() * 6.28,
      r = sqrt(rnd()) * t.spread,
      d = fwd(yaw + cos(a) * r, pt + sin(a) * r + (t.lob ? 0.06 : 0));
    /* leaves the eye line for true aim; drawn from the nozzle and eased in */
    globs.push({
      x: e.x + d[0] * 0.5,
      y: ey + d[1] * 0.5,
      z: e.z + d[2] * 0.5,
      ox: rx * 0.3,
      oy: -0.24,
      oz: rz * 0.3,
      vx: d[0] * t.spd + (t.lob ? e.vx * 0.35 : 0),
      vy: d[1] * t.spd,
      vz: d[2] * t.spd + (t.lob ? e.vz * 0.35 : 0),
      e,
      k,
      c: e.color,
      s: t.s * rr(0.8, 1.2),
      t: 2.4,
    });
  }
}
function refill(e) {
  const t = TOOLS[e.w];
  if (e.re > 0 || e.ammo[e.w] === t.ammo) return;
  e.re = t.re;
  if (e === P) sfx.refill();
}
function trail(a, b, c, x, y, z, col) {
  V.set(x - a, y - b, z - c);
  const l = V.length();
  const m = new T.Mesh(
    new T.CylinderGeometry(0.06, 0.06, l, 8),
    new T.MeshBasicMaterial({ color: col, transparent: true }),
  );
  m.position.set((a + x) / 2, (b + y) / 2, (c + z) / 2);
  m.quaternion.setFromUnitVectors(UP, V.normalize());
  scene.add(m);
  trails.push({ m, t: 0.28 });
}
function blast(g, x, y, z, s) {
  const t = TOOLS[3],
    o = g.e;
  sfx.boom(dv(x, z));
  burst(x, y + 0.2, z, g.c, 22, 8, 0.2);
  for (const e of ents) {
    if (!e.alive || (ally(o, e) && e !== o)) continue;
    const dx = e.x - x,
      dy = e.y + 0.8 - y,
      dz = e.z - z,
      d = hypot(dx, dy, dz);
    if (d > 4.4) continue;
    const q = 1 - d / 4.4,
      kb = e === o ? 17 : 9;
    e.vx += (dx / (d || 1)) * q * kb;
    e.vz += (dz / (d || 1)) * q * kb;
    e.vy = max(e.vy, 0) + (e === o ? 14 : 7) * sqrt(q);
    e.ground = false;
    if (e === o) hurt(e, q * 16, o, false, true);
    else hurt(e, t.dmg * (0.35 + 0.65 * q), o, false);
  }
  const n = normal(s, x, y, z);
  splat(x, y, z, n, fit(s, x, y, z, n, t.sp), g.c);
  if (s && n[1] > 0.5) {
    puds.push({ x, y, z, t: 7 });
    for (let i = 0; i < 4; i++) {
      const a = x + rr(-1.8, 1.8),
        b = z + rr(-1.8, 1.8);
      splatDown(a, y, b, rr(0.3, 0.8), g.c);
    }
  }
  for (const b of breaks) if (hypot(b.x - x, b.z - z) < b.r + 2.2 && y < 8) dent(b, t.dmg, o);
}
function stepGlobs(dt) {
  globs = globs.filter((g) => {
    g.t -= dt;
    const T_ = TOOLS[g.k];
    g.vy -= T_.grav * dt;
    const k = max(0, 1 - dt * 9);
    g.ox *= k;
    g.oy *= k;
    g.oz *= k;
    const sp = hypot(g.vx, g.vy, g.vz),
      n = max(1, Math.ceil((sp * dt) / 0.4)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      g.x += g.vx * h;
      g.y += g.vy * h;
      g.z += g.vz * h;
      for (const e of ents) {
        if (e === g.e || !e.alive || ally(g.e, e)) continue;
        const dx = g.x - e.x,
          dz = g.z - e.z,
          q = 0.62 + g.s;
        if (dx * dx + dz * dz < q * q && g.y > e.y - 0.15 && g.y < e.y + 1.75 + g.s) {
          if (T_.lob) {
            blast(g, g.x, g.y, g.z, null);
          } else {
            const cr = g.y > e.y + 1.05;
            hurt(e, T_.dmg * (cr ? 1.35 : 1), g.e, cr);
            burst(g.x, g.y, g.z, g.c, 3, 3.5, 0.1);
          }
          return false;
        }
      }
      const s = inside(g.x, g.y, g.z);
      if (s) {
        const x = g.x,
          y = max(0, g.y),
          z = g.z,
          nn = normal(s, x, y, z);
        let px = x,
          py = y,
          pz = z;
        if (s !== 1) {
          if (nn[1] > 0) py = topAt(s, x, z);
          else if (s.t === 'c' && !nn[1]) {
            px = s.x + nn[0] * s.r;
            pz = s.z + nn[2] * s.r;
          } else {
            if (nn[0]) px = nn[0] > 0 ? s.x1 : s.x0;
            if (nn[2]) pz = nn[2] > 0 ? s.z1 : s.z0;
          }
        }
        if (s.edge && y > 3.3) {
          if (T_.lob) burst(x, y, z, g.c, 8, 4);
        } else if (T_.lob) {
          const o = nn[1] > 0 ? 0.02 : 0.1;
          blast(g, px + nn[0] * o, py + nn[1] * o, pz + nn[2] * o, s);
        } else {
          splat(px, py, pz, nn, fit(s, px, py, pz, nn, T_.sp * rr(0.6, 1.2)), g.c);
          burst(px + nn[0] * 0.1, py + nn[1] * 0.1, pz + nn[2] * 0.1, g.c, 2, 2.5, 0.08);
          if (rnd() < 0.5) sfx.splat(dv(x, z) * 0.45);
          if (s.br) dent(s.br, T_.dmg, g.e);
        }
        return false;
      }
    }
    return g.t > 0;
  });
}
/* each browser judges the hits of the players it controls; a guest reports them and the host applies them */
function hurt(e, d, by, crit, self, reported) {
  if (!e.alive || (e.guard > 0 && !self) || state !== 'play') return;
  if (net.role === 'guest') {
    e.wob = 0.35;
    if (by !== P) return;
    net.link.send({ t: 'hit', i: ents.indexOf(e), d, c: !!crit, s: !!self });
    if (!self) hitFx(e, by.sugar > 0 ? d * 2 : d, crit);
    return;
  }
  if (by.net && !reported) return;
  if (by.sugar > 0 && !self) d *= 2;
  if (by.bot) d *= !e.bot || mode !== 'team' ? BOTS[+S.diff].dmg : 0.6;
  e.hp -= d;
  e.last = now;
  e.wob = 0.35;
  if (by === P && !self) hitFx(e, d, crit);
  if (e === P) hurtFx(d, by, self);
  e.net?.link.send({ t: 'hurt', by: ents.indexOf(by), d, s: !!self });
  if (e.bot && by !== e && !e.ai.see && rnd() < 0.7) {
    e.ai.see = by;
    e.ai.seen = now;
  }
  if (e.hp <= 0) pop(e, by, self);
}
function hitFx(e, d, crit) {
  sfx.hit(crit);
  hitmark(crit);
  num(e, d, crit);
}
function hurtFx(d, by, self) {
  goo = min(1, goo + d * 0.018);
  if (self) return;
  sfx.hurt();
  dirFrom(by);
  shake = max(shake, 0.25);
  try {
    if (touch) navigator.vibrate?.(18);
  } catch (x) {}
}
const CHEER = {
  2: 'Double splodge!',
  3: 'Sticky streak!',
  5: 'Properly gloopy!',
  7: 'Unscrapeable!',
  10: 'Total marmalade!',
};
function pop(e, by, self) {
  tell({ t: 'pop', i: ents.indexOf(e), by: ents.indexOf(by), s: !!self });
  e.alive = false;
  e.outs++;
  e.resp = now + 2.6;
  e.m.visible = false;
  burst(e.x, e.y + 0.8, e.z, e.color, 34, 8, 0.22);
  for (let i = 0; i < 5; i++) splatDown(e.x + rr(-1.4, 1.4), e.y, e.z + rr(-1.4, 1.4), rr(0.4, 1.2), e.color);
  sfx.splat(dv(e.x, e.z));
  if (!self && by !== e) {
    by.pops++;
    by.streak++;
    if (mode === 'ffa') by.score++;
    if (mode === 'team') {
      by.score++;
      team[by.team]++;
    }
    if (by === P) {
      sfx.pop();
      shout(CHEER[by.streak] || 'Splodged!', e.name);
    } else if (CHEER[by.streak] && by.streak >= 5) feed(`${by.name} is on ${by.streak} in a row`);
  }
  if (e === P) {
    killer = by !== e ? by : null;
    sfx.die();
    shout(
      'Splat!',
      by !== e
        ? `${by.name}${mixed && !by.human ? ' (bot)' : ''} got you with a ${TOOLS[by.w].n}`
        : 'You did that to yourself',
    );
  }
  by === e ? feed(`${e.name} went splat`) : feed(by, e, by.w, by === P || e === P);
  board();
}
/* ---------- happenings ----------
   Things that change a map during a match. They are worked out from the match clock and where people are, so
   friends' browsers agree without sending anything. Bottles and jars are the exception: the host says when one
   bursts and when it comes back. Each browser moves only its own players (see mine). */
const mine = () =>
  state === 'play' ? ents.filter((e) => e.alive && (net.role === 'guest' ? e === P : !e.net)) : [];
/* something drawn on its own so that it can move */
const part = (draw, x = 0, y = 0, z = 0) => {
  const m = model(draw, { ao: true, shadow: true });
  m.position.set(x, y, z);
  world.add(m);
  return m;
};
const pourMat = (c, opacity) =>
  new T.MeshStandardMaterial({
    color: c,
    transparent: true,
    opacity,
    roughness: 0.05,
    envMapIntensity: 1.2,
    depthWrite: false,
  });
/* an event that first starts at `first` and then repeats: run gets the seconds since it last started (or -1),
   and start is called once each time */
function timed(first, every, start, run) {
  let n = -1;
  acts.push({
    first,
    every,
    run(t, dt) {
      const k = t < first ? -1 : floor((t - first) / every);
      if (k > n) {
        n = k;
        start();
      }
      run(k < 0 ? -1 : t - first - k * every, dt);
    },
  });
}
const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function happen(dt, rest = state !== 'play') {
  /* before the match starts everything rests */
  const t = rest ? 0 : max(0, time - left);
  for (const a of acts) a.run(t, dt);
  hopWas = !!(keys.Space || inp.jump);
  for (const b of breaks) {
    b.wob = max(0, b.wob - dt * 3);
    b.m.rotation.z = sin(now * 45) * 0.04 * b.wob;
    b.grow = min(1, b.grow + dt * 3);
    b.m.scale.setScalar(max(0.01, b.grow * (1 + 0.2 * sin(b.grow * PI))));
    if (!b.off || net.role === 'guest') continue;
    b.off = max(0.01, b.off - dt);
    if (b.off < 0.02 && !ents.some((e) => e.alive && hypot(e.x - b.x, e.z - b.z) < b.r + 1.2)) mend(b);
  }
}

/* breakfast: stand on the toaster and it throws you to the middle */
function toaster(x, z) {
  solidB(x, 0, z, 5, 2, 3);
  const body = part(
      () => {
        put(rbox(5, 1.8, 3, 0.4, 5), 'metal', '#ff8a5c', 0, 1.05, 0);
        put(rbox(5.1, 0.35, 3.1, 0.15), 'plastic', INK, 0, 0.18, 0);
        for (const u of [-0.65, 0.65]) put(rbox(3.9, 0.06, 0.62, 0.03, 1), 'plastic', INK, 0, 1.97, u);
        put(rbox(0.3, 0.3, 0.8, 0.12), 'plastic', INK, 2.6, 1.4, 0);
        face3(0, 1, z > 0 ? -1.52 : 1.52);
      },
      x,
      0,
      z,
    ),
    glow = part(
      () => {
        for (const u of [-0.65, 0.65]) put(rbox(3.8, 0.06, 0.56, 0.03, 1), 'glow', '#ff7a1f', 0, 1.985, u);
      },
      x,
      0,
      z,
    ),
    toast = part(
      () => {
        for (const u of [-0.65, 0.65])
          put(
            rbox(3.4, 1.5, 0.42, 0.18, 3),
            'bread',
            (a, b, c) => (abs(c - u) > 0.19 ? '#f5c478' : '#a85d20'),
            0,
            1.3,
            u,
          );
      },
      x,
      0,
      z,
    );
  let heat = 0,
    rest = 0,
    pop = 0;
  const onTop = (e) => abs(e.y - 2) < 0.5 && abs(e.x - x) < 2.8 && abs(e.z - z) < 1.8;
  funs.push({ x, y: 2, z });
  acts.push({
    run(t, dt) {
      rest -= dt;
      if (rest < 0 && ents.some((e) => e.alive && e.ground && onTop(e))) {
        if (!heat) sfx.rattle(dv(x, z));
        heat += dt;
      } else heat = max(0, heat - dt * 2);
      if (heat > 0.85) {
        heat = 0;
        rest = 1.2;
        pop = 1;
        sfx.ding(dv(x, z));
        burst(x, 2.2, z, '#a85d20', 10, 5, 0.1, false);
        for (const e of mine())
          if (onTop(e)) {
            e.vx = -x / 1.42;
            e.vz = -z / 1.42;
            e.vy = 17;
            e.y = 2.1;
            e.ground = e.sliding = false;
          }
      }
      pop = max(0, pop - dt * 1.3);
      toast.position.y = 2.4 * sin(pop * PI);
      glow.visible = heat > 0;
      body.position.x = x + sin(now * 80) * 0.05 * min(1, heat * 2);
    },
  });
}
/* two eyes and a smile, for things that should look alive */
function face3(x, y, z) {
  for (const s of [1, -1]) {
    put(ball(0.26), 'gloss', '#fff', x + s * 0.55, y + 0.2, z, { s: [1, 1.15, 0.4] });
    put(ball(0.14), 'gloss', INK, x + s * 0.5, y + 0.2, z + sign(z) * 0.09, { s: [1, 1.1, 0.4] });
  }
  put(ring(0.3, 0.07, 8, 16, PI), 'gloss', INK, x, y - 0.12, z, { rz: PI });
}

/* breakfast: the kettle leans in and pours, and the tea is slippery until it dries */
function kettle(draw) {
  const home = new T.Vector3(-58, -6, -62),
    tip = new T.Vector3(23, 26, 6),
    to = { x: -10, z: -13 },
    d = hypot(tip.x, tip.z),
    ax = new T.Vector3(tip.z / d, 0, -tip.x / d),
    tilt = 0.9,
    m = part(draw),
    q = (a) => m.quaternion.setFromAxisAngle(ax, a),
    end = tip.clone().applyQuaternion(q(tilt)),
    over = new T.Vector3(to.x - end.x, 16 - end.y, to.z - end.z),
    tea = mesh(new T.CylinderGeometry(0.55, 0.9, 1, 18, 1, true), pourMat('#8a3d12', 0.92), 0, 0, 0, world),
    pud = mesh(pool(1, 0.03, 7, 0.07, 1), pourMat('#7a3410', 0.78), to.x, 0.02, to.z, world);
  timed(
    22,
    46,
    () => {
      shout('Tea time!', 'Spilt tea is slippery');
      sfx.whistle();
      setTimeout(() => playing() && sfx.rush(4.5), 3200);
    },
    (s, dt) => {
      const k = s < 0 ? 0 : ease(0, 3.2, s) * (1 - ease(8.4, 11.5, s)),
        pour = s > 3.3 && s < 8.3,
        r = s < 0 ? 0 : 8.5 * ease(3.5, 7.5, s) * (1 - ease(24, 27, s));
      m.position.lerpVectors(home, over, k);
      m.position.y += sin(k * PI) * 8;
      q(tilt * ease(0.55, 1, k) + (s > 0 && s < 1 ? sin(now * 50) * 0.02 : 0));
      tea.visible = pour;
      if (pour) {
        const top = 16.4,
          low = top * ease(3.6, 3.3, s) + 0;
        tea.scale.set(1 + sin(now * 23) * 0.06, top - low, 1 + cos(now * 19) * 0.06);
        tea.position.set(to.x, (top + low) / 2, to.z);
        if (rnd() < dt * 30) burst(to.x, 0.3, to.z, '#a8521a', 2, 5, 0.16, false);
        for (const e of mine()) {
          const x = e.x - to.x,
            z = e.z - to.z,
            l = hypot(x, z) || 1;
          if (l < 1.6) {
            e.vx = (x / l) * 13;
            e.vz = (z / l) * 13;
            e.vy = max(e.vy, 6);
            e.ground = false;
          }
        }
      }
      pud.visible = r > 0.1;
      pud.scale.set(r || 1, 1, r || 1);
      spill = r > 1 ? { ...to, r: r * 0.97 } : null;
    },
  );
}

/* bath: the tap runs, and wading is slow until the water drains */
function bathwater() {
  const X = 1.5,
    ripple = tex(
      256,
      256,
      (g) => {
        g.fillStyle = '#c4f3ff';
        g.fillRect(0, 0, 256, 256);
        g.strokeStyle = '#ffffff';
        g.lineWidth = 5;
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++) {
            g.beginPath();
            g.ellipse(
              32 + i * 64,
              32 + j * 64,
              20 + ((i * 3 + j) % 3) * 4,
              13 + ((i + j * 2) % 3) * 4,
              i + j,
              0,
              5,
            );
            g.stroke();
          }
      },
      7,
      7,
    ),
    w = mesh(new T.PlaneGeometry(A * 2, A * 2), pourMat('#59cdf0', 0.62), 0, 0, 0, world),
    fall = mesh(
      new T.CylinderGeometry(0.5, 0.75, 1, 18, 1, true),
      pourMat('#b9f0ff', 0.8),
      X,
      0,
      -27.6,
      world,
    );
  w.material.map = ripple;
  w.rotation.x = -PI / 2;
  w.renderOrder = 2;
  part(() => {
    put(
      tube(
        [
          [X, 1, -31.6],
          [X, 8, -31.6],
          [X, 9.6, -30],
          [X, 9, -27.8],
          [X, 7.4, -27.6],
        ],
        0.7,
        14,
        30,
      ),
      'metal',
      '#e8b64a',
    );
    for (const s of [-1, 1]) {
      put(rod(0.35, 0.35, 2.2), 'metal', '#e8b64a', X + s * 2.4, 4.4, -31.2);
      put(ring(0.8, 0.26, 8, 20), 'metal', s < 0 ? '#ff5c93' : '#29b7d6', X + s * 2.4, 5.5, -31.2, {
        rx: PI / 2,
      });
    }
  });
  let step = 0;
  timed(
    20,
    48,
    () => {
      shout('Bath time!', 'The water is rising. Climb!');
      sfx.rush(4.5);
    },
    (s, dt) => {
      water = s < 0 ? 0 : 0.95 * ease(0.3, 4.5, s) * (1 - ease(15, 19, s));
      w.visible = water > 0.02;
      w.position.y = water + sin(now * 1.7) * 0.03 * min(1, water * 2);
      ripple.offset.set(now * 0.02, sin(now * 0.5) * 0.03);
      fall.visible = s > 0 && s < 4.6;
      if (fall.visible) {
        fall.scale.set(1 + sin(now * 23) * 0.06, 7.4 - water, 1);
        fall.position.y = (7.4 + water) / 2;
      }
      if (water > 0.3 && (step -= dt) < 0) {
        step = 0.14;
        for (const e of ents)
          if (e.alive && e.y < water - 0.3 && hypot(e.vx, e.vz) > 3)
            burst(e.x, water, e.z, '#e6fbff', 2, 3, 0.09, false);
      }
    },
  );
}
/* bath: float up inside a bubble. Walk or hop to get out, or ride until it pops */
let hopWas = false;
function bubble(x, z, off) {
  const R0 = 1.4,
    m = mesh(
      ball(R0, 28, 20),
      slimeMat('#ff8fdc', { transparent: true, opacity: 0.5, depthWrite: false }),
      x,
      0,
      z,
      world,
    ),
    lid = mesh(
      ball(0.28, 12, 8),
      new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.85 }),
      -0.55,
      0.75,
      0.6,
      m,
    );
  lid.scale.set(1, 0.6, 1);
  m.renderOrder = 4;
  /* a ring of suds marks where the next one comes up */
  for (let i = 0; i < 16; i++)
    put(
      ball(0.2 + (i % 3) * 0.05, 10, 7),
      'gloss',
      '#fff',
      x + cos(i * 0.3927) * 1.5,
      0.08,
      z + sin(i * 0.3927) * 1.5,
    );
  let up = false;
  acts.push({
    bubble: { x, z, r: R0 },
    run(t, dt) {
      const s = (t + off) % 9,
        y = 1.3 + max(0, s - 1.8) * 1.35,
        live = s < 7;
      if (up && !live) {
        burst(x, y, z, '#e6fbff', 14, 5, 0.1, false);
        sfx.blip(dv(x, z));
      }
      m.visible = live;
      if (live) {
        const k = ease(0, 1.8, s),
          w = sin(now * 5 + off) * 0.04;
        m.position.y = y - (1 - k) * 1;
        m.scale.set(k * (1 + w) + 0.01, k * (1 - w) + 0.01, k * (1 + w) + 0.01);
      }
      const hop = !!(keys.Space || inp.jump);
      for (const e of mine()) {
        const dx = e.x - x,
          dz = e.z - z,
          dy = y - 0.85 - e.y;
        if (s < 1.2 || (!live && !up) || hypot(dx, dz) > 1.5 || abs(dy) > 1.7 || now < (e.free || 0))
          continue;
        if (!live) e.vy = 7;
        else if (e === P && hop && !hopWas) {
          e.vy = 10;
          e.free = now + 0.8;
          sfx.jump();
        } else {
          e.vx += (-dx * 7 - e.vx * 4) * dt;
          e.vz += (-dz * 7 - e.vz * 4) * dt;
          e.vy = clamp(1.35 + dy * 5, -3, 6) + 24 * dt;
          e.ground = false;
        }
      }
      up = live;
    },
  });
}

/* greenhouse: the sprinklers wash the slime away and leave the floor slippery */
function sprinklers() {
  const H = 15,
    n = touch ? 380 : 800,
    p = [];
  for (let i = 0; i < n; i++) {
    const x = rr(-A, A),
      y = rr(0, H),
      z = rr(-A, A);
    for (const o of [0, H]) p.push(x, y + o, z, x + 0.04, y + o + 0.75, z);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  const rain = new T.LineSegments(
    g,
    new T.LineBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.6, depthWrite: false }),
  );
  world.add(rain);
  rain.frustumCulled = false;
  let dry = null;
  timed(
    18,
    46,
    () => {
      shout('Sprinklers!', 'The floor is slippery');
      sfx.rush(11);
    },
    (s) => {
      dry ??= [floorM.roughness, floorM.envMapIntensity];
      wet = s < 0 ? 0 : ease(0, 1.5, s) * (1 - ease(13, 17, s));
      wash = s > 1 && s < 12.5;
      const k = s < 0 ? 0 : ease(0, 0.8, s) * (1 - ease(11.5, 12.5, s));
      rain.visible = k > 0;
      rain.material.opacity = 0.6 * k;
      rain.position.y = -((now * 24) % H);
      floorM.roughness = lerp(dry[0], 0.1, wet);
      floorM.envMapIntensity = lerp(dry[1], 1.5, wet);
    },
  );
}
/* the solid made last throws people up; m is squashed when it does */
function bouncy(v, m) {
  const s = solids.at(-1);
  s.bv = v;
  s.boing = m.userData.boing ??= { sq: 0 };
  if (s.boing.on) return;
  s.boing.on = true;
  acts.push({
    run(t, dt) {
      const b = s.boing;
      b.sq = max(0, b.sq - dt * 1.9);
      const w = sin(b.sq * 24) * b.sq * 0.3;
      m.scale.set(1 - w * 0.4, 1 + w, 1 - w * 0.4);
    },
  });
}

/* bottles and jars: enough hits and they burst over everyone nearby */
function breakable(x, z, r, c, solid, draw) {
  const n = solids.length;
  solid();
  const b = { x, z, r, c, s: solids.slice(n), hp: 90, off: 0, wob: 0, grow: 1, m: part(draw, x, 0, z) };
  for (const s of b.s) s.br = b;
  breaks.push(b);
  return b;
}
function dent(b, d, by) {
  if (b.off || state !== 'play') return;
  b.wob = 1;
  if (net.role === 'guest') return;
  b.hp -= by.bot ? d * 0.35 : d;
  if (b.hp <= 0) smash(b, by);
}
function smash(b, by) {
  if (!b || b.off) return;
  tell({ t: 'smash', i: breaks.indexOf(b), by: ents.indexOf(by) });
  b.off = 25;
  b.m.visible = false;
  solids = solids.filter((s) => s.br !== b);
  sun.shadow.needsUpdate = true;
  sfx.smash(dv(b.x, b.z));
  /* slime that was on it goes with it */
  spls.forEach((l, k) =>
    l.forEach((s, i) => {
      if (s.p[1] < 0.05 || hypot(s.p[0] - b.x, s.p[2] - b.z) > b.r + 0.1) return;
      s.s = 0;
      splMs[k].setMatrixAt(i, Z0);
      splMs[k].instanceMatrix.needsUpdate = true;
    }),
  );
  burst(b.x, 1.5, b.z, b.c, 45, 10, 0.28);
  splat(b.x, 0, b.z, [0, 1, 0], 3, b.c);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      q = b.r + rr(0.3, 4.2);
    splatDown(b.x + cos(a) * q, 2.5, b.z + sin(a) * q, rr(0.7, 1.7), b.c);
  }
  const near = (e) => 1 - max(0, hypot(e.x - b.x, e.z - b.z) - b.r) / 5;
  for (const e of mine()) {
    const q = near(e),
      dx = e.x - b.x,
      dz = e.z - b.z,
      l = hypot(dx, dz) || 1;
    if (q <= 0 || e.y > 8) continue;
    e.vx += (dx / l) * q * 13;
    e.vz += (dz / l) * q * 13;
    e.vy = max(e.vy, 0) + 8 * sqrt(q);
    e.ground = false;
  }
  if (net.role === 'guest') return;
  for (const e of [...ents]) {
    const q = near(e);
    if (e.alive && q > 0 && e.y < 8 && (e === by || !ally(by, e)))
      hurt(e, (e === by ? 16 : 65) * q, by, false, e === by, true);
  }
}
function mend(b) {
  if (!b?.off) return;
  tell({ t: 'mend', i: breaks.indexOf(b) });
  b.off = b.grow = 0;
  b.hp = 90;
  b.m.visible = true;
  solids.push(...b.s);
  sun.shadow.needsUpdate = true;
  sfx.blip(dv(b.x, b.z));
}

/* ---------- movement ---------- */
function move(e, wx, wz, jump, slide, dt) {
  const l = hypot(wx, wz);
  if (l > 1) {
    wx /= l;
    wz /= l;
  }
  const wade = water > 0.3 && e.y < water - 0.35,
    slip = e.y < 0.4 && (wet > 0.25 || (spill && hypot(e.x - spill.x, e.z - spill.z) < spill.r)) ? 1 : 0,
    base = (e.bot ? 9.6 * BOTS[+S.diff].spd : 10.8) * (e.fizz > 0 ? 1.35 : 1) * (wade ? 0.55 : 1);
  if (wade) slide = e.sliding = false;
  let sp = hypot(e.vx, e.vz);
  e.slideCd -= dt;
  if (e.ground) {
    e.air = 0;
    if (jump) {
      /* landing a hop cleanly keeps speed and adds a little */
      if (e.gt < 0.13 && sp > base * 0.7) {
        e.hop = min(e.hop + 1, 12);
        const m = min(1.075, (base * 2.05) / max(sp, 0.1));
        if (m > 1) {
          e.vx *= m;
          e.vz *= m;
        }
      } else e.hop = 0;
      e.vy = 9.2;
      e.ground = false;
      e.sq = -0.25;
      e.sliding = false;
      if (e === P) sfx.jump();
    } else {
      e.gt += dt;
      if (e.gt > 0.25) e.hop = 0;
      if (slide && !e.sliding && sp > base * 0.55 && e.slideCd < 0) {
        e.sliding = true;
        e.slideT = 0.75;
        e.slideCd = 1.1;
        const b = max(sp, min(sp + 6, base * 1.75));
        e.vx *= b / sp;
        e.vz *= b / sp;
        if (e === P) sfx.slide();
      }
      if (e.sliding) {
        e.slideT -= dt;
        if (!slide || e.slideT < 0 || sp < 4) e.sliding = false;
      }
      const fr = e.sliding ? 0.9 : e.gt < 0.06 ? 0 : slip ? 1.1 : 9,
        k = max(0, 1 - fr * dt);
      e.vx *= k;
      e.vz *= k;
      const d = e.vx * wx + e.vz * wz,
        ad = min(base * min(1, l) - d, base * (e.sliding ? 1.2 : slip ? 2.2 : 11) * dt);
      if (ad > 0 && l > 0.05) {
        e.vx += wx * ad;
        e.vz += wz * ad;
      }
    }
  } else {
    e.gt = 0;
    e.vy -= 24 * dt;
    if (l > 0.05) {
      /* steer in the air without losing speed */
      const nx = wx / min(1, l || 1) || 0,
        nz = wz / min(1, l || 1) || 0,
        d = e.vx * nx + e.vz * nz,
        ad = min(max(0, base * 0.62 - d), 38 * dt);
      e.vx += nx * ad;
      e.vz += nz * ad;
      sp = hypot(e.vx, e.vz);
      if (sp > 1 && d > 0) {
        const t = min(1, dt * 3.2 * (e.bot ? 1.2 : 1));
        let ax = e.vx / sp + (nx - e.vx / sp) * t,
          az = e.vz / sp + (nz - e.vz / sp) * t;
        const q = hypot(ax, az) || 1;
        e.vx = (ax / q) * sp;
        e.vz = (az / q) * sp;
      }
    }
  }
  body(e, dt);
  for (const p of pads)
    if (e.vy <= 1 && abs(e.y - p.y) < 1 && hypot(e.x - p.x, e.z - p.z) < p.r) {
      e.vy = p.v;
      e.y = max(e.y, p.y + 0.3);
      e.ground = false;
      p.sq = 1;
      if (dv(e.x, e.z) > 0.3) sfx.boing();
    }
  for (const p of puds)
    if (e.ground && abs(e.y - p.y) < 0.6 && hypot(e.x - p.x, e.z - p.z) < 1.9) {
      e.vy = 13;
      e.ground = false;
      if (dv(e.x, e.z) > 0.3) sfx.boing();
    }
}
function timers(e, dt) {
  e.cd -= dt;
  e.guard -= dt;
  e.fizz -= dt;
  e.sugar -= dt;
  e.wob = max(0, e.wob - dt);
  if (e.re > 0 && (e.re -= dt) <= 0) {
    e.re = 0;
    e.ammo[e.w] = TOOLS[e.w].ammo;
  }
}
function common(e, dt) {
  timers(e, dt);
  if (now - e.last > 5 && e.hp < 100) e.hp = min(100, e.hp + 16 * dt);
  for (const p of picks)
    if (p.t <= 0 && abs(e.y - p.y) < 1.7 && hypot(e.x - p.x, e.z - p.z) < 1.25) {
      if (p.k === 'jam') {
        if (e.hp >= 99) continue;
        e.hp = min(100, e.hp + 60);
      } else e[p.k] = 9;
      p.t = p.k === 'sugar' ? 28 : 16;
      if (e === P) gotFx(p.k);
      e.net?.link.send({ t: 'get', k: p.k });
    }
}
function gotFx(k) {
  sfx.get();
  shout(
    { jam: 'Jam!', fizz: 'Fizz!', sugar: 'Sugar!' }[k],
    { jam: 'Wobble restored', fizz: 'Extra fast', sugar: 'Double mess' }[k],
  );
}

/* ---------- rivals ---------- */
function think(e, dt) {
  const a = e.ai,
    D = BOTS[+S.diff];
  if ((a.look -= dt) < 0) {
    a.look = 0.22 + rnd() * 0.1;
    let b = null,
      bd = 48;
    for (const o of ents) {
      if (o === e || !o.alive || ally(e, o) || o.guard > 0) continue;
      let d = hypot(o.x - e.x, o.z - e.z) + (o === a.see ? -5 : 0);
      if (d < bd && sees(e, o)) {
        bd = d;
        b = o;
      }
    }
    if (b) {
      if (a.see !== b || now - a.seen > 1.5) a.rt = D.react * rr(0.7, 1.4);
      a.see = b;
      a.seen = now;
    } else if (now - a.seen > 1.6) a.see = null;
    a.ex = rr(-1, 1) * D.err;
    a.ey = rr(-0.6, 0.6) * D.err;
    if (b) {
      const w = bd < 9 ? 1 : bd < 20 ? pick([0, 0, 3]) : pick([0, 2]);
      if ((e.re <= 0 && TOOLS[w].rng < bd * 0.6) || (rnd() < 0.08 && e.cd < 0)) {
        e.w = w;
      } else if (e.ammo[e.w] <= 0 && bd < 14) {
        e.w = pick([0, 1]);
      }
    }
  }
  a.rt -= dt;
  const t = a.see && a.see.alive ? a.see : null,
    vis = t && now - a.seen < 0.5;
  let wx = 0,
    wz = 0,
    jump = false,
    slide = false;
  if ((a.re -= dt) < 0 || a.i >= a.path.length) {
    a.re = rr(1.4, 2.6);
    let g = null;
    if (water > 0.2 && e.y < 1 && nav.hi.length && rnd() < 0.75)
      g = pick(nav.hi.filter((n) => hypot(nav[n].x - e.x, nav[n].z - e.z) < 18)) ?? null;
    else if (mode === 'hold' && zone && rnd() < 0.8)
      g = near(zone.x + rr(-2.5, 2.5), zone.y, zone.z + rr(-2.5, 2.5));
    else if (e.hp < 50) {
      const p = picks
        .filter((p) => p.k === 'jam' && p.t <= 0)
        .sort((p, q) => hypot(p.x - e.x, p.z - e.z) - hypot(q.x - e.x, q.z - e.z))[0];
      if (p) g = near(p.x, p.y, p.z);
    } else if (t) g = near(t.x, t.y, t.z);
    else if (rnd() < 0.3) {
      const p = pick([...picks.filter((p) => p.y < 9), ...funs]);
      g = near(p.x, p.y, p.z);
    } else {
      a.re = 6;
      const o = pick(ents);
      g = rnd() < 0.6 && o !== e && o.alive ? near(o.x, o.y, o.z) : pick(nav.ok);
    }
    if (g === null) g = pick(nav.ok);
    a.path = path(near(e.x, e.y, e.z), g);
    a.i = 1;
  }
  const n = a.path[a.i];
  if (n) {
    const dx = n.x - e.x,
      dz = n.z - e.z,
      d = hypot(dx, dz);
    if (d < 0.8) a.i++;
    else {
      wx = dx / d;
      wz = dz / d;
    }
    if (n.y > e.y + 0.63 && d < 1.9 && e.ground) jump = true;
  }
  const dist = t ? hypot(t.x - e.x, t.z - e.z) : 99,
    want = TOOLS[e.w].rng * 0.45;
  if (vis) {
    if ((a.strT -= dt) < 0) {
      a.strT = rr(0.4, 1.2);
      a.str = rnd() < 0.5 ? -1 : 1;
    }
    const dx = (t.x - e.x) / (dist || 1),
      dz = (t.z - e.z) / (dist || 1),
      c = dist > want + 4 ? 0.9 : dist < want - 2 ? -0.8 : 0;
    if (!(mode === 'hold' && zone && hypot(zone.x - e.x, zone.z - e.z) > 5) && dist < TOOLS[e.w].rng) {
      wx = dx * c - dz * a.str * 0.9;
      wz = dz * c + dx * a.str * 0.9;
      jump = jump || rnd() < dt * (+S.diff * 0.7 + 0.35) || (e.wall && rnd() < 0.1);
    }
  } else if (a.path.length - a.i > 7 && S.diff !== '0') {
    jump = jump || (e.gt < 0.05 && e.hop > 0) || rnd() < dt * 0.4;
  }
  if (+S.diff && vis && rnd() < dt * 0.6) slide = true;
  slide = slide || e.sliding;
  a.stuck += dt;
  if (a.stuck > 0.8) {
    if (hypot(e.x - a.lx, e.z - a.lz) < 0.5 && (wx || wz)) {
      jump = true;
      a.re = 0;
      a.str *= -1;
    }
    a.stuck = 0;
    a.lx = e.x;
    a.lz = e.z;
  }
  e.wall = 0;
  let ty = e.yaw,
    tp = 0;
  if (t) {
    const w = TOOLS[e.w],
      lead = w.ray ? 0 : (dist / w.spd) * 0.85,
      ax = t.x + t.vx * lead - e.x,
      az = t.z + t.vz * lead - e.z,
      d = hypot(ax, az) || 1,
      sway = sin(now * 2.3 + a.lx) * D.err * 0.6,
      drop = w.ray ? 0 : (w.grav * (d / w.spd) ** 2) / 2;
    ty = atan2(-ax, -az) + a.ex + sway;
    tp = atan2(t.y + (w.lob ? 0.2 : 0.85) + drop - (e.y + 1.25), d) + a.ey - (w.lob ? 0.06 : 0);
  } else if (wx || wz) ty = atan2(-wx, -wz);
  const dy = angd(ty, e.yaw);
  e.yaw += clamp(dy, -D.turn * dt, D.turn * dt);
  e.pitch += clamp(tp - e.pitch, -D.turn * dt, D.turn * dt);
  if (vis && a.rt < 0 && abs(dy) < 0.22 && dist < TOOLS[e.w].rng * 1.25) {
    fire(e);
    if (e.w === 0 && rnd() < dt * 1.5) e.cd = 0.45;
  } else if (!t && e.ammo[e.w] < TOOLS[e.w].ammo * 0.5) refill(e);
  move(e, wx, wz, jump, slide, dt);
}

/* ---------- you ---------- */
let autoOn = false,
  recoil = 0,
  /* trackpad: how much to slow the view near a target, and when it last moved */
  aimSlow = 1,
  padT = -9;
function me(dt) {
  let mx = inp.mx + ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)),
    mz = inp.mz + ((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0));
  look.yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * 2.6 * S.sens * dt;
  /* the view settles back after each shot */
  const back = recoil * min(1, dt * 9);
  look.pitch -= back;
  recoil -= back;
  const s = sin(look.yaw),
    c = cos(look.yaw);
  P.yaw = look.yaw;
  P.pitch = look.pitch;
  const jump = keys.Space || inp.jump,
    slide = keys.ShiftLeft || keys.ShiftRight || keys.KeyC || inp.slide;
  autoOn = false;
  aimSlow = 1;
  if (touch ? S.auto || S.ass : S.pad && S.ass) {
    let b = null,
      ba = 0.16;
    const T_ = TOOLS[P.w];
    for (const o of ents) {
      if (o === P || !o.alive || ally(P, o) || o.guard > 0) continue;
      const dx = o.x - P.x,
        dz = o.z - P.z,
        d = hypot(dx, dz),
        ay = angd(atan2(-dx, -dz), look.yaw),
        ap = atan2(o.y + 0.85 - eyeY, d) - look.pitch,
        q = hypot(ay, ap);
      if (q < ba && d < 50 && sees(P, o)) {
        ba = q;
        b = { ay, ap, d };
      }
    }
    if (b) {
      if (!touch) aimSlow = lerp(0.5, 1, ba / 0.16);
      if (S.ass && (looking || now - padT < 0.15 || hypot(mx, mz) > 0.2)) {
        const r = min(1, dt * (touch ? 3.2 : 2.4));
        look.yaw += b.ay * r;
        look.pitch += b.ap * r * 0.7;
      }
      const tol = 0.75 / b.d + (P.w === 1 ? 0.05 : 0.012);
      if (touch && S.auto && P.w !== 3 && b.d < T_.rng * 1.3 && abs(b.ay) < tol && abs(b.ap) < tol * 1.5)
        autoOn = true;
    }
  }
  if (keys.fire || keys.KeyF || inp.fire || (autoOn && !overlay)) fire(P);
  if (P.ammo[P.w] <= 0 && P.cd <= 0) refill(P);
  /* two smaller steps keep fast hops from clipping corners */
  for (let i = 0; i < 2; i++) move(P, c * mx - s * mz, -s * mx - c * mz, jump, slide, dt / 2);
}

/* ---------- HUD ---------- */
const feedEl = $('#feed'),
  shoutEl = $('#shout'),
  numEl = $('#nums'),
  nums = [];
let goo = 0,
  shT = 0,
  hmT = 0,
  dirT = 0,
  dirA = 0;
for (let i = 0; i < 14; i++) {
  const b = document.createElement('b');
  b.className = 'big ol';
  numEl.append(b);
  nums.push({ b, t: 0 });
}
let ni = 0;
function num(e, d, cr) {
  const n = nums[ni++ % 14];
  Object.assign(n, { t: 0.75, x: e.x + rr(-0.4, 0.4), y: e.y + 1.9, z: e.z, cr });
  n.b.textContent = Math.round(d);
  n.b.style.color = cr ? CUST : '#fff';
}
function hitmark(c) {
  hmT = 0.16;
  $('#x u').className = c ? 'crit' : '';
}
/* slime on the lens when you are hit */
const GOOP = (() => {
  const L = [
    [0, 0.5],
    [0.8, 0.95],
    [1.5, 0.4],
    [2.2, 0.8],
    [3, 0.55],
    [3.7, 1],
    [4.5, 0.45],
    [5.3, 0.85],
  ];
  let d = '';
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * 6.283;
    let r = 24;
    for (const [b, l] of L) {
      const q = abs(angd(a, b)) / 0.17;
      if (q < 3) r += l * 22 * Math.exp(-(q ** 4) * 0.9);
    }
    d += (i ? 'L' : 'M') + (50 + cos(a) * r).toFixed(1) + ' ' + (50 + sin(a) * r).toFixed(1);
  }
  return d + 'Z';
})();
$('#goo').innerHTML = Array.from(
  { length: 6 },
  () => `<svg viewBox="0 0 100 100"><path d="${GOOP}" stroke="#2a0b2e" stroke-width="2.500"/></svg>`,
).join('');
const goops = [...$('#goo').children].map((e) => ({ e, t: 0 }));
let gi = 0;
function dirFrom(e) {
  dirT = 1;
  dirA = e;
  if (rnd() < 0.55) {
    const g = goops[gi++ % 6];
    g.t = 1.5;
    const side = rnd() < 0.5,
      a = rr(-12, 75);
    g.e.style.left = (side ? rr(-22, 2) : rr(72, 90)) + '%';
    g.e.style.top = a + '%';
    g.e.style.rotate = rr(0, 360) + 'deg';
    g.e.firstChild.setAttribute('fill', e.color);
  }
}
function shout(a, b = '') {
  shoutEl.textContent = a;
  const s = document.createElement('small');
  s.textContent = b;
  shoutEl.append(s);
  shT = 1.7;
}
function feed(a, b, w, mine) {
  const d = document.createElement('div');
  if (mine) d.className = 'me';
  const name = (x) => {
    if (!mixed || !x.name) return x.name || x;
    const s = document.createElement('span');
    s.className = x.human ? 'real' : 'ai';
    s.textContent = x.name;
    return s;
  };
  d.append(name(a));
  if (b) {
    const i = document.createElement('img');
    i.src = ART.tools[w] || '';
    i.alt = 'splodged';
    d.append(i, name(b));
  }
  feedEl.append(d);
  while (feedEl.children.length > (touch ? 3 : 5)) feedEl.firstChild.remove();
  setTimeout(() => d.remove(), 4500);
}
const rank = () =>
  ents.filter((e) => !e.gone).sort((a, b) => b.score - a.score || b.pops - a.pops || a.outs - b.outs);
const botMark = () => {
  const m = document.createElement('em');
  m.className = 'bot';
  m.textContent = 'BOT';
  return m;
};
function row(c, who, n, s, mine, e) {
  const d = document.createElement('div');
  if (mine) d.className = 'me';
  else if (mixed && e) d.className = e.human ? 'real' : 'ai';
  d.style.setProperty('--c', c);
  const i = document.createElement(who === null ? 'i' : 'img'),
    t = document.createElement('span'),
    b = document.createElement('b');
  if (who !== null) {
    i.src = ART.who[who] || '';
    i.alt = '';
  }
  t.textContent = n;
  b.textContent = s;
  d.append(i, t, b);
  if (mixed && e && !e.human) b.before(botMark());
  return d;
}
function board() {
  if (!P) return;
  if (mode === 'team') {
    $('#board').replaceChildren(
      row(TEAM[0], null, 'Team Lime', team[0], 1),
      row(TEAM[1], null, 'Team Jam', team[1]),
    );
    return;
  }
  const r = rank();
  let l = r.slice(0, 4);
  if (mixed) {
    /* every real player, plus the best bots */
    const people = r.filter((e) => e.human),
      bots = r.filter((e) => !e.human).slice(0, max(1, 4 - people.length));
    l = r.filter((e) => people.includes(e) || bots.includes(e));
  } else if (!l.includes(P)) l[touch && H <= 420 ? 2 : 3] = P;
  $('#board').replaceChildren(
    ...l.map((e) => row(e.color, e.who, `${r.indexOf(e) + 1}  ${e.name}`, floor(e.score), e === P, e)),
  );
}
$('#tools').innerHTML = TOOLS.map(
  (t, i) => `<button data-w="${i}" aria-label="${t.n}"><img alt="" src="${ART.tools[i] || ''}"></button>`,
).join('');
$('#how4').innerHTML = TOOLS.map(
  (t, i) =>
    `<div><img alt="" src="${ART.tools[i] || ''}"><b>${t.n}</b><br>${['Fast stream, good at anything', 'Nine globs, best up close', 'One long shot, zoom in', 'Big lob, bouncy puddle'][i]}</div>`,
).join('');
function hudW() {
  document.querySelectorAll('#tools button').forEach((b, i) => b.classList.toggle('on', i === P.w));
  $('#x').style.setProperty('--g', TOOLS[P.w].g + 'px');
  $('#x').className = P.w === 3 ? 'ring' : '';
}
const set = (el, v) => {
    if (el.textContent !== v) el.textContent = v;
  },
  E = {
    hp: $('#life b'),
    fx: $('#life em'),
    bar: $('#life i'),
    am: $('#ammo b'),
    an: $('#ammo span'),
    clt: $('#clock span'),
    cls: $('#clock small'),
    hm: $('#x u'),
    hu: $('#hurt'),
    sp: $('#speed'),
    zv: $('#zoomv'),
    x: $('#x'),
  };
function hud(dt) {
  set(E.hp, String(max(0, Math.ceil(P.hp))));
  E.bar.style.width = max(0, P.hp) + '%';
  E.bar.style.background = P.hp < 35 ? JAM : '';
  set(
    E.fx,
    (P.sugar > 0 ? 'Sugar ' + Math.ceil(P.sugar) + '  ' : '') +
      (P.fizz > 0 ? 'Fizz ' + Math.ceil(P.fizz) : ''),
  );
  set(E.am, P.re > 0 ? '…' : String(P.ammo[P.w]));
  set(E.an, P.re > 0 ? 'Refilling' : TOOLS[P.w].n);
  const s = max(0, Math.ceil(state === 'count' ? time : left));
  set(E.clt, `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  E.clt.style.color = state === 'play' && left < 15 ? CUST : '';
  let sub = '';
  if (mode === 'hold' && zone && P.alive) {
    const d = hypot(zone.x - P.x, zone.z - P.z);
    sub =
      d < 4 && abs(P.y - zone.y) < 3
        ? zone.own === P
          ? 'Scoring!'
          : 'Someone else is in here'
        : `Ring ${Math.round(d)} away, ${arrow()}`;
  } else if (!P.alive && state === 'play') sub = `Back in ${max(0, P.resp - now).toFixed(1)}`;
  set(E.cls, sub);
  for (const g of goops)
    if (g.t > 0) {
      g.t -= dt;
      g.e.style.opacity = clamp(g.t, 0, 0.92);
      g.e.style.translate = `0 ${(1.5 - g.t) * 18}%`;
    }
  hmT -= dt;
  E.hm.style.opacity = hmT > 0 ? 1 : 0;
  E.hm.style.scale = 1 + max(0, hmT) * 2.5;
  dirT -= dt * 1.2;
  E.hu.style.opacity = max(0, dirT);
  if (dirT > 0 && dirA)
    E.hu.style.transform = `rotate(${angd(look.yaw, atan2(-(dirA.x - P.x), -(dirA.z - P.z)))}rad)`;
  shT -= dt;
  shoutEl.style.opacity = clamp(shT * 3, 0, 1);
  if (!calm) shoutEl.style.transform = `scale(${1 + max(0, shT - 1.52) * 2.4}) rotate(-2deg)`;
  if (!touch) set(E.sp, P.hop > 1 ? `Hop chain ${P.hop}` : '');
  const zv = zoom > 0.8 && P.w === 2;
  E.zv.hidden = !zv;
  E.x.style.opacity = P.alive ? 1 : 0;
  for (const n of nums) {
    if (n.t <= 0) {
      if (n.on) {
        n.b.style.opacity = 0;
        n.on = 0;
      }
      continue;
    }
    n.t -= dt;
    V.set(n.x, n.y + (0.75 - n.t) * 1.6, n.z).project(cam);
    n.on = 1;
    if (V.z > 1) {
      n.b.style.opacity = 0;
      continue;
    }
    n.b.style.opacity = min(1, n.t * 4);
    n.b.style.transform = `translate(${((V.x + 1) * W) / 2}px,${((1 - V.y) * H) / 2}px) translate(-50%,-50%) scale(${(n.cr ? 1.35 : 1) * (1 + max(0, n.t - 0.6) * 5)})`;
  }
}
function arrow() {
  const a = angd(atan2(-(zone.x - P.x), -(zone.z - P.z)), look.yaw);
  return abs(a) < 0.5 ? 'ahead' : abs(a) > 2.4 ? 'behind you' : a > 0 ? 'to the left' : 'to the right';
}

/* ---------- main loop ---------- */
function update(dt) {
  now += dt;
  if (state === 'count') {
    left -= dt;
    const c = Math.ceil(left - 0.4);
    if (c < cdLast) {
      cdLast = c;
      if (c > 0 && c <= 3) {
        sfx.beep(0);
        shout(String(c));
      }
      if (c === 3) $('#card').hidden = true;
    }
    if (left <= 0.4) {
      state = 'play';
      left = time;
      sfx.beep(1);
      shout('Splodge!');
    }
    look.pitch *= 0.9;
  } else if (net.role === 'guest') guestUpdate(dt);
  else {
    left -= dt;
    if (left < 30 && left + dt >= 30) shout('30 seconds left');
    for (const e of ents) {
      if (!e.alive) {
        if (now > e.resp) spawn(e);
        continue;
      }
      common(e, dt);
      if (e === P) me(dt);
      else if (e.net) glide(e, e.net);
      else think(e, dt);
    }
    if (mode === 'hold') {
      zone.t -= dt;
      const inn = ents.filter(
        (e) => e.alive && hypot(e.x - zone.x, e.z - zone.z) < 4 && e.y > zone.y - 1.5 && e.y < zone.y + 5,
      );
      zone.own = inn.length === 1 ? inn[0] : null;
      if (zone.own && (zone.acc += dt) > 0.5) {
        zone.acc = 0;
        zone.own.score += 1;
        if (zone.own === P) tone(700, 900, 0.05, 0.12);
        board();
      }
      ringM.material.color.set(zone.own ? zone.own.color : '#ffffff');
      if (zone.t < 0) {
        newZone();
        shout('The ring moved');
      }
    }
    if (left <= 0) finish();
  }
  if (net.role === 'host' && playing() && (net.wait -= dt) < 0) {
    net.wait = max(0, net.wait + 0.033);
    const m = snapshot();
    for (const g of net.guests) if (g.e) g.link.sendFast(m);
  }
  if (playing()) happen(dt);
  stepGlobs(dt);
  puds = puds.filter((p) => (p.t -= dt) > 0);
  trails = trails.filter((t) => {
    t.t -= dt;
    t.m.material.opacity = max(0, t.t / 0.28);
    const s = 1 + (0.28 - t.t) * 5;
    t.m.scale.set(s, 1, s);
    if (t.t <= 0) {
      scene.remove(t.m);
      t.m.geometry.dispose();
      t.m.material.dispose();
      return false;
    }
    return true;
  });
}
function props(dt) {
  for (const p of picks) {
    if (p.t > 0) p.t -= dt;
    const on = p.t <= 0;
    p.m.visible = on;
    p.gl.visible = on;
    p.m.rotation.y += dt * 1.6;
    p.m.position.y = p.y + 0.95 + sin(now * 2.4 + p.x) * 0.12;
  }
  for (const p of pads) {
    p.sq = max(0, (p.sq || 0) - dt * 1.9);
    const w = sin(p.sq * 24) * p.sq * 0.45 + sin(now * 3 + p.x) * 0.015;
    p.m.scale.set(1 - w * 0.4, 1 + w, 1 - w * 0.4);
  }
  for (const f of fly) {
    f.rotation.y += dt * 0.03;
    f.position.y = sin(now * 0.7) * 0.8;
  }
}
function visuals(dt) {
  ringM.visible = mode === 'hold' && !!zone;
  ringM.rotation.y += dt * 0.4;
  for (const e of ents) {
    if (e === P || !e.alive) continue;
    const m = e.m,
      u = m.userData,
      sp = hypot(e.vx, e.vz);
    m.position.set(e.x, e.y, e.z);
    m.rotation.y = e.yaw;
    e.sq = lerp(e.sq, 0, min(1, dt * 9));
    const w =
      sin(now * 13 + e.x) * (e.ground ? min(sp * 0.009, 0.09) : 0) +
      sin(now * 3 + e.z) * 0.012 +
      (e.wob > 0 ? (sin(now * 42) * 0.14 * e.wob) / 0.3 : 0) -
      e.sq * 0.7 -
      (e.sliding ? 0.3 : 0) +
      clamp(abs(e.vy) * 0.012, 0, 0.14);
    u.b.scale.set(1 - w * 0.5, 1 + w, 1 - w * 0.5);
    const s = sin(e.yaw),
      c = cos(e.yaw),
      fw = -(e.vx * s + e.vz * c),
      sd = e.vx * c - e.vz * s;
    u.b.rotation.x = lerp(u.b.rotation.x, e.sliding ? 0.35 : -clamp(fw * 0.016, -0.2, 0.2), min(1, dt * 8));
    u.b.rotation.z = lerp(
      u.b.rotation.z,
      -clamp(sd * 0.02, -0.22, 0.22) + sin(now * 9 + e.z) * min(sp * 0.006, 0.06),
      min(1, dt * 8),
    );
    u.tools.forEach((t, i) => {
      t.visible = i === e.w;
      if (t.visible) {
        t.rotation.x = e.pitch;
        t.position.z = -0.42 + max(0, e.wob) * 0.35;
        fillTool(t, i, e.ammo[i] / TOOLS[i].ammo);
      }
    });
    u.sm.emissiveIntensity = e.guard > 0 ? 0.7 + 0.3 * sin(now * 20) : e.wob > 0.2 ? 0.55 : 0.1;
    blink(u, dt);
    const f = under(e.x, e.y, e.z);
    u.sh.position.y = f.y - e.y + 0.04;
    u.sh.quaternion.setFromUnitVectors(UP, V.set(f.n[0] * c - f.n[2] * s, f.n[1], f.n[0] * s + f.n[2] * c));
  }
  props(dt);
  drawPools(dt);
}
function camera(dt) {
  const sp = hypot(P.vx, P.vz);
  if (P.land > 7) {
    dip = min(0.3, P.land * 0.018);
    sfx.land(min(1, P.land * 0.05));
  }
  P.land = 0;
  dip = max(0, dip - dt * 1.5);
  if (P.alive) {
    const ty = P.y + (P.sliding ? 0.85 : 1.42);
    eyeY = abs(ty - eyeY) > 3 ? ty : lerp(eyeY, ty, min(1, dt * (P.ground ? 18 : 40)));
    cam.position.set(P.x, eyeY - (calm ? 0 : dip * 0.5), P.z);
    cam.rotation.set(look.pitch, look.yaw, 0);
  } else {
    cam.position.y = lerp(cam.position.y, P.y + 4.5, min(1, dt * 2));
    if (killer && killer.alive) {
      look.yaw += angd(atan2(-(killer.x - P.x), -(killer.z - P.z)), look.yaw) * min(1, dt * 4);
      look.pitch = lerp(
        look.pitch,
        atan2(killer.y + 0.5 - cam.position.y, hypot(killer.x - P.x, killer.z - P.z)),
        min(1, dt * 4),
      );
    }
    cam.rotation.set(look.pitch, look.yaw, 0);
  }
  const sd = P.vx * cos(look.yaw) - P.vz * sin(look.yaw);
  roll = lerp(roll, calm ? 0 : (P.sliding ? 0.05 : 0) - clamp(sd * 0.0022, -0.03, 0.03), min(1, dt * 8));
  shake = max(0, shake - dt);
  cam.rotation.z = roll + (shake && !calm ? sin(now * 60) * shake * 0.04 : 0);
  const wz = P.alive && (keys.zoom || keys.KeyE || inp.zoom);
  zoom = lerp(zoom, wz ? 1 : 0, min(1, dt * 14));
  const port = H > W ? 14 : 0,
    f = lerp(S.fov + port + (calm ? 0 : clamp((sp - 11) * 0.8, 0, 11)), P.w === 2 ? 24 : S.fov * 0.72, zoom);
  if (abs(f - cam.fov) > 0.05) {
    cam.fov = f;
    cam.updateProjectionMatrix();
  }
  kick = max(0, kick - dt * 7);
  if (P.ground) bob += sp * dt * 0.9;
  vm.visible = P.alive && !(zoom > 0.8 && P.w === 2);
  /* the tool leans into a turn, but only a little: more makes aiming feel loose */
  const sw = 0.016 / max(dt, 0.004);
  swX = lerp(swX, clamp(angd(look.yaw, lastY) * sw, -0.06, 0.06), min(1, dt * 16));
  swY = lerp(swY, clamp((look.pitch - lastP) * sw, -0.045, 0.045), min(1, dt * 16));
  lastY = look.yaw;
  lastP = look.pitch;
  const pt = H > W,
    px = pt ? 0.17 : 0.4,
    re = P.re > 0 ? sin(min(1, P.re / TOOLS[P.w].re) * PI) : 0;
  vm.scale.setScalar(pt ? 0.56 : 0.74);
  vm.position.set(
    px * (1 - zoom * 0.9) + cos(bob) * 0.012 + swX,
    -0.3 +
      zoom * 0.06 +
      abs(sin(bob)) * 0.014 -
      re * 0.2 -
      swY +
      clamp(-P.vy * 0.004, -0.05, 0.05) -
      dip * 0.2,
    -0.84 + kick * 0.09,
  );
  vm.rotation.set(
    kick * 0.15 - re * 0.6 + swY,
    0.3 * (1 - zoom) + swX,
    (P.sliding ? 0.3 : 0) + re * 0.35 - swX,
  );
  const w = kick * 0.2 + sin(now * 2.4) * 0.008,
    t = vmTools[P.w];
  t.scale.set(1 + w, 1 + w, 1 - w);
  fillTool(t, P.w, P.re > 0 ? 1 - P.re / TOOLS[P.w].re : P.ammo[P.w] / TOOLS[P.w].ammo);
  vm.userData.hand.scale.set(1 + w, 1 - w, 1.15 + w);
}
let dip = 0,
  roll = 0,
  swX = 0,
  swY = 0,
  lastY = 0,
  lastP = 0;

/* ---------- the stage: title line-up, lobby, podium ---------- */
const stage = new T.Group();
hs.add(stage);
const bgSplat = new T.Mesh(
  splatG(1.7, false, 220, 36),
  new T.MeshBasicMaterial({ color: '#fff', toneMapped: false }),
);
bgSplat.geometry.computeBoundingSphere();
stage.add(bgSplat);
hs.background = new T.Color(JAM);
const bgT = new T.Color(JAM),
  spT = new T.Color('#ff6f9f');
bgSplat.material.color.copy(spT);
/* jam-jar lid podium with slime pooled on it */
const lid = (c, h) =>
  model(() => {
    const t = 0.34 * h;
    put(
      warp(
        turn(
          [
            [0, t],
            [1.0, t],
            [1.08, t - 0.04],
            [1.12, 0.05],
            [1.08, 0],
            [0, 0],
          ],
          110,
        ),
        (x, y, z) => {
          const a = atan2(z, x),
            r = hypot(x, z),
            q = r > 1 && y < t - 0.02 ? 1 + 0.016 * sin(a * 44) : 1;
          return [x * q, y, z * q];
        },
      ),
      'metal',
      '#ffcf2e',
    );
    put(
      turn(
        [
          [1.13, 0],
          [1.17, 0.03],
          [1.17, 0.08],
          [1.12, 0.11],
        ],
        80,
      ),
      'metal',
      '#ffe58a',
    );
    put(pool(1.02, 0.1, 11, 0.05), 'slime', c, 0, t, 0);
    [0.3, 0.75, 1.15, 1.6, 1.95, 2.4, 2.8, 3.6, 4.3, 5.2].forEach((a, i) => {
      const x = cos(a),
        z = -sin(a),
        l = [0.1, 0.2, 0.07, 0.24, 0.12, 0.17, 0.09, 0.2, 0.1, 0.15][i] * (1 + h * 0.35);
      put(
        tube(
          [
            [x * 0.95, t + 0.05, z * 0.95],
            [x * 1.07, t + 0.04, z * 1.07],
            [x * 1.125, t - 0.05, z * 1.125],
            [x * 1.13, t - l, z * 1.13],
          ],
          0.062,
          8,
          12,
        ),
        'slime',
        c,
      );
      put(ball(0.075, 12, 9), 'slime', c, x * 1.13, t - l, z * 1.13);
    });
  });
let cast = [],
  castKey = '',
  pod = null;
function setCast(key, make) {
  if (key === castKey) return;
  castKey = key;
  for (const c of cast) stage.remove(c.g);
  cast = make();
  for (const c of cast) {
    c.pop = 1;
    stage.add(c.g);
  }
}
const actor = (k, c, tk = 3, o = {}) => {
  const g = new T.Group(),
    j = jelly(c, k, tk);
  j.userData.sh.visible = !!o.sh;
  if (o.lid !== undefined) {
    g.add(lid(c, o.lid));
    j.position.y = 0.34 * o.lid + 0.06;
  }
  g.add(j);
  return { g, j, k, ...o };
};
function stageView(dt) {
  now += dt;
  const D = 9,
    vh = 2 * D * Math.tan((hcam.fov * PI) / 360),
    vw = (vh * W) / H,
    pt = H > W;
  hcam.position.set(0, 0.5, D);
  hcam.lookAt(0, 0, 0);
  bgT.lerp(CC.set(state === 'menu' ? CAST[S.who].bg : state === 'end' ? '#5b36e8' : JAM), 1);
  spT.set(state === 'menu' ? CAST[S.who].sp : state === 'end' ? '#7551f0' : '#ff6f9f');
  const q = min(1, dt * 7);
  hs.background.lerp(bgT, q);
  bgSplat.material.color.lerp(spT, q);
  bgSplat.position.set(0, pt ? 1.2 : 0, -7);
  bgSplat.rotation.z += calm ? 0 : dt * 0.06;
  bgSplat.scale.setScalar(max(vh * 1.05, min(vw * 0.72, vh * 1.35)));
  if (state === 'title') {
    setCast('title', () => CAST.map((c, k) => actor(k, COLORS[k], [3, 2, 1, 0, 2, 0][k], { sh: 1 })));
    cast.forEach((c, i) => {
      if (pt) {
        const r = i < 3 ? 0 : 1,
          s = min(0.66, vw / 3.9);
        c.g.position.set(((i % 3) - 1) * vw * 0.32, -vh * 0.03 - r * vh * 0.215, r * 0.8);
        c.g.scale.setScalar(s);
      } else {
        const s = min(1.05, vw / 9.6, vh * 0.175),
          x = (i - 2.5) * min(vw / 6.3, 1.7);
        c.g.position.set(x, -vh * (H < 480 ? 0.3 : 0.36) - abs(i - 2.5) * 0.03, abs(i - 2.5) * 0.25);
        c.g.scale.setScalar(s);
      }
      c.g.rotation.y = PI - c.g.position.x * 0.1 + (calm ? 0 : sin(now * 1.2 + i) * 0.14);
      c.j.position.y = calm ? 0 : max(0, sin(now * 3.4 + i * 1.1)) * 0.24;
      c.w = calm ? 0 : -max(0, -sin(now * 3.4 + i * 1.1)) * 0.13;
    });
  } else if (state === 'menu') {
    setCast(S.who + '/' + S.color, () => [
      actor(S.who, COLORS[S.color], [3, 2, 1, 0, 2, 0][S.who], { lid: 1 }),
    ]);
    const c = cast[0],
      s = pt ? min(0.72, vh * 0.15) : min(1.62, vh * 0.34);
    c.g.scale.setScalar(s);
    c.g.position.set(0, pt ? vh * 0.075 : -vh * 0.42, 0);
    c.g.rotation.y = PI - 0.32 + (calm ? 0 : sin(now * 0.7) * 0.4) + spinY;
    c.w = calm ? 0 : sin(now * 2.6) * 0.03;
  } else if (state === 'end' && pod) {
    setCast('end' + podN, () => pod.map((e, i) => actor(e.who, e.color, e.w, { lid: [2.6, 1.7, 1][i], i })));
    const s = pt ? min(0.6, vw / 5.2) : min(1, vw / 12.6, vh * 0.19),
      ox = pt ? 0 : -vw * 0.235;
    cast.forEach((c, i) => {
      c.g.scale.setScalar(s);
      c.g.position.set(ox + [0, -1, 1][i] * s * 2.05, pt ? vh * 0.17 : -vh * 0.34, [0, 0.5, 0.5][i]);
      c.g.rotation.y = PI - [0, -0.2, 0.2][i];
      const h = calm ? 0 : max(0, sin(now * (5 - i) + i)) * (i ? 0.12 : 0.42);
      c.j.position.y = 0.34 * c.lid + 0.06 + h;
      c.j.rotation.y = !i && !calm ? sin(now * 1.6) * 0.5 : 0;
      c.w = calm ? 0 : h ? 0.06 : -0.08;
    });
  }
  for (const c of cast) {
    c.pop = max(0, c.pop - dt * 1.7);
    const u = c.j.userData,
      w = (c.w || 0) + (calm ? 0 : sin(c.pop * 20) * c.pop * 0.3);
    u.b.scale.set(1 - w * 0.5, 1 + w, 1 - w * 0.5);
    blink(u, dt);
  }
  spinY *= 1 - min(1, dt * 1.2);
}
let spinY = 0,
  podN = 0;
let prev = 0,
  slow = 0,
  fc = 0;
function frame(t) {
  requestAnimationFrame(frame);
  let dt = min(0.05, (t - prev) / 1000);
  const raw = t - prev;
  prev = t;
  if (dt <= 0 || window.__stop) return;
  if (state === 'play' && raw < 200) {
    slow += raw;
    if (++fc === 90) {
      const a = slow / 90;
      if (a > 24 && !lowfx && S.glow) {
        lowfx = true;
      } else if (a > 24 && ratio > 0.75) {
        ratio = max(0.75, ratio * 0.82);
        size();
      }
      slow = fc = 0;
    }
  }
  tick(dt);
}
function tick(dt, draw = true) {
  if (state === 'play' || state === 'count') {
    update(dt);
    if (state === 'play' || state === 'count') {
      visuals(dt);
      camera(dt);
      hud(dt);
    }
  }
  if (state === 'title' || state === 'menu' || state === 'end') {
    stageView(dt);
    if (draw) present(hs, hcam);
  } else if (draw) present(scene, cam, vs, vcam);
}

/* ---------- screens ---------- */
const playing = () => state === 'play' || state === 'count';
function show() {
  $('#title').hidden = state !== 'title';
  $('#menu').hidden = state !== 'menu';
  $('#hud').hidden = !(playing() || state === 'pause');
  $('#pause').hidden = !(state === 'pause' || overlay);
  $('#pause h2').textContent = overlay ? 'The match goes on' : 'Paused';
  $('#end').hidden = state !== 'end';
  $('#tch').hidden = !touch;
  document.body.classList.toggle('touch', touch);
}
let before = 'play',
  overlay = false,
  wiping = false;
/* a curtain of slime between screens */
function wipe(text, cb, c = LIME) {
  if (wiping) return;
  wiping = true;
  const w = $('#wipe');
  w.style.color = c;
  w.querySelector('b').textContent = text;
  sfx.wipe();
  const done = () => {
      wiping = false;
    },
    run = async () => {
      try {
        if (calm) {
          cb();
          return done();
        }
        w.style.transition = 'transform .42s cubic-bezier(.5,0,.6,1)';
        w.style.transform = 'translateY(0)';
        await new Promise((r) => setTimeout(r, 470));
        cb();
        await new Promise((r) => setTimeout(r, text ? 650 : 120));
        w.style.transition = 'transform .5s cubic-bezier(.5,0,.8,.6)';
        w.style.transform = 'translateY(115%)';
        await new Promise((r) => setTimeout(r, 520));
      } finally {
        w.style.transition = 'none';
        w.style.transform = 'translateY(-110%)';
        done();
      }
    };
  run();
}
function pause() {
  if (!playing() || wiping) return;
  if (net.role) overlay = true;
  else {
    before = state;
    state = 'pause';
  }
  clearIn();
  show();
  document.exitPointerLock?.();
}
function clearIn() {
  for (const k in keys) delete keys[k];
  Object.assign(inp, { mx: 0, mz: 0, fire: 0, jump: 0, slide: 0, zoom: 0 });
  ptr.clear();
  looking = 0;
  stick(0, 0);
  document.querySelectorAll('.dn').forEach((b) => b.classList.remove('dn'));
}
function lock() {
  if (touch) return;
  try {
    const p = $('#c').requestPointerLock();
    p?.catch?.(() => {});
  } catch (e) {}
}
function xpBar(el, txt, x) {
  const l = level(x),
    a = lvAt(l),
    b = lvAt(l + 1);
  txt.textContent = `${rankName(l)}, level ${l + 1}`;
  el.style.width = ((x - a) / (b - a)) * 100 + '%';
}
function finish() {
  const r = rank();
  if (net.role === 'host') tell({ ...snapshot(), t: 'end' });
  state = 'end';
  overlay = false;
  if (net.role) roomUI();
  clearIn();
  document.exitPointerLock?.();
  const pl = r.indexOf(P) + 1,
    win = mode === 'team' ? team[0] > team[1] : pl === 1;
  pod = mode === 'team' ? r.filter((e) => e.team === (team[1] > team[0] ? 1 : 0)).slice(0, 3) : r.slice(0, 3);
  podN++;
  $('#endt').textContent =
    mode === 'team'
      ? team[0] === team[1]
        ? 'A sticky draw'
        : win
          ? 'Team Lime wins!'
          : 'Team Jam wins'
      : win
        ? 'You win!'
        : `You came ${pl}${['th', 'st', 'nd', 'rd'][pl % 10 > 3 || pl > 10 ? 0 : pl % 10]}`;
  $('#ends').textContent =
    (mode === 'team' ? `Lime ${team[0]}, Jam ${team[1]}. ` : '') +
    `You splodged ${P.pops} and went splat ${P.outs} ${P.outs === 1 ? 'time' : 'times'}.`;
  const tb = $('#endb');
  tb.replaceChildren();
  const line = (c, h, mine) => {
    const tr = tb.insertRow();
    if (mine) tr.className = 'me';
    for (const x of c) {
      const td = document.createElement(h ? 'th' : 'td');
      td.textContent = x;
      tr.append(td);
    }
  };
  line(['Jelly', ...(mode === 'hold' ? ['Points'] : []), 'Splodges', 'Splats'], 1);
  r.forEach((e) => {
    line([e.name, ...(mode === 'hold' ? [e.score] : []), e.pops, e.outs], 0, e === P);
    if (!mixed) return;
    const tr = tb.rows[tb.rows.length - 1];
    if (e !== P) tr.className = e.human ? 'real' : 'ai';
    if (!e.human) tr.cells[0].append(botMark());
  });
  const gain = 20 + P.pops * 10 + (mode === 'hold' ? P.score * 2 : 0) + (win ? 50 : pl < 4 ? 25 : 0),
    old = S.xp;
  S.xp += gain;
  save();
  const u = $('#xp u'),
    sp = $('#xp span');
  xpBar(u, sp, old);
  setTimeout(() => {
    xpBar(u, sp, S.xp);
    sp.textContent += `, +${gain}${level(S.xp) > level(old) ? '. Level up!' : ''}`;
  }, 80);
  for (const e of ents) e.m.visible = false;
  win
    ? [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.28, 0.3, 'triangle', i * 0.11))
    : sfx.get();
  show();
}
function dropEnts() {
  for (const e of ents) {
    scene.remove(e.m);
    e.m.traverse((o) => {
      if (o.geometry && o.geometry !== BLOB && !BGEO.includes(o.geometry)) o.geometry.dispose();
    });
  }
  ents = [];
  for (const g of net.guests) g.e = null;
}
function toMenu() {
  wipe(
    '',
    () => {
      state = 'menu';
      overlay = false;
      dropEnts();
      P = null;
      zone = null;
      ringM.visible = false;
      rankUI();
      show();
      if (net.role) roomUI();
    },
    JAM,
  );
}
const rankUI = () => {
  const l = level(S.xp);
  xpBar($('#rank u'), $('#rank span'), S.xp);
  $('#rank span').textContent = rankName(l);
  $('#rank b').textContent = l + 1;
};
const seg = (id, list, get, set) => {
  const el = $(id);
  el.replaceChildren(
    ...list.map(([v, n]) => {
      const b = document.createElement('button');
      b.textContent = n;
      b.setAttribute('aria-pressed', String(get() === v));
      b.onclick = () => {
        set(v);
        save();
        for (const c of el.children) c.setAttribute('aria-pressed', String(c === b));
        audio();
        sfx.ui();
      };
      return b;
    }),
  );
};
S.color = clamp(S.color | 0, 0, 7);
S.who = clamp(S.who | 0, 0, 5);
S.map = clamp(S.map | 0, 0, 2);
S.xp = max(0, +S.xp || 0);
if (!DIFFS.some((d) => d[0] === S.diff)) S.diff = '0';
if (!MODES.some((d) => d[0] === S.mode)) S.mode = 'ffa';
seg(
  '#modes',
  MODES,
  () => S.mode,
  (v) => (S.mode = v),
);
/* how good the bots are; the host of a room can also leave them out */
const diffUI = () => {
  const list = net.room ? [...DIFFS, ['none', 'No bots']] : DIFFS;
  if ($('#diffs').children.length === list.length) return;
  seg(
    '#diffs',
    list,
    () => (noBots() ? 'none' : S.diff),
    (v) => {
      S.bots = v !== 'none';
      if (S.bots) S.diff = v;
      if (net.room) roomUI();
    },
  );
};
$('#maps').innerHTML =
  '<img alt=""><button class="p" aria-label="Previous place"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l-8 8 8 8"/></svg></button><button class="n" aria-label="Next place"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4l8 8-8 8"/></svg></button><strong><u style="text-decoration:none"></u><span></span></strong>';
const mapUI = () => {
  $('#maps img').src = ART.maps[S.map] || '';
  $('#maps u').textContent = MAPS[S.map].name;
  $('#maps span').innerHTML = MAPS.map((m, i) => `<i class="${i === S.map ? 'on' : ''}"></i>`).join('');
};
mapUI();
for (const [c, d] of [
  ['.p', 2],
  ['.n', 1],
])
  $('#maps ' + c).onclick = () => {
    S.map = (S.map + d) % 3;
    save();
    mapUI();
    audio();
    sfx.ui();
  };
const press = (el, i) => [...el.children].forEach((x, j) => x.setAttribute('aria-pressed', String(i === j)));
const whoUI = () => {
  const c = CAST[S.who];
  $('#mwho h2').textContent = c.n;
  $('#mwho p').textContent = c.bio;
  $('#mwho').style.color = H > W ? INK : c.lite ? MILK : INK;
  press($('#who'), S.who);
  press($('#cols'), S.color);
};
$('#who').replaceChildren(
  ...CAST.map((c, i) => {
    const b = document.createElement('button'),
      m = document.createElement('img');
    m.src = ART.who[i] || '';
    m.alt = '';
    b.style.setProperty('--c', c.sp);
    b.setAttribute('aria-label', c.n);
    b.append(m);
    b.onclick = () => {
      S.who = S.color = i;
      save();
      whoUI();
      meChanged();
      audio();
      gloop([196, 247, 147, 330, 165, 220][i], 0.3, 0.5, 0, master, 14);
    };
    return b;
  }),
);
$('#cols').replaceChildren(
  ...COLORS.map((c, i) => {
    const b = document.createElement('button');
    b.style.setProperty('--c', c);
    b.setAttribute('aria-label', 'Slime colour ' + (i + 1));
    b.onclick = () => {
      S.color = i;
      save();
      whoUI();
      meChanged();
      audio();
      sfx.ui();
    };
    return b;
  }),
);
whoUI();
addEventListener('resize', whoUI);
$('#name').value = S.name;
$('#name').oninput = (e) => {
  S.name = e.target.value.trim();
  save();
  meChanged();
};
const go = () => {
  if (wiping || net.role === 'guest' || (noBots() && !net.guests.length)) return;
  audio();
  full(true);
  lock();
  wipe(MAPS[S.map].name, start);
};
$('#play').onclick = go;
$('#again').onclick = go;
$('#tomenu').onclick = toMenu;
$('#quit').onclick = () => {
  if (net.role === 'guest') leaveRoom();
  tell({ t: 'lobby' });
  toMenu();
};
$('#title').onclick = () => {
  if (wiping) return;
  audio();
  sfx.logo();
  setTimeout(
    () =>
      wipe('', () => {
        state = 'menu';
        rankUI();
        show();
        const code = new URLSearchParams(location.search).get('join');
        if (code && !net.role) join(code);
      }),
    calm ? 0 : 650,
  );
};
$('#resume').onclick = () => {
  if (overlay) overlay = false;
  else state = before;
  show();
  lock();
  audio();
};
$('#pauseb').onclick = pause;
$('#opt').onclick = $('#opt2').onclick = () => ($('#settings').hidden = false);
$('#how').onclick = $('#how2').onclick = () => {
  const k = touch
    ? [
        ['Left thumb', 'Move'],
        ['Right thumb', 'Look around, also while holding a button'],
        ['Arrow up', 'Hop. Hold it to keep hopping'],
        ['Bottom row', 'Swap tools'],
      ]
    : [
        ['W A S D', 'Move'],
        ['Mouse or trackpad', 'Look, left to slime, right to zoom'],
        ['F, E', 'Slime and zoom without clicking'],
        ['Space', 'Hop (hold to keep hopping)'],
        ['Shift or C', 'Slide'],
        ['1 to 4, wheel', 'Swap tools'],
        ['R, Esc', 'Refill, pause'],
      ];
  $('#helpk').replaceChildren(
    ...k.flatMap(([a, b]) => {
      const t = document.createElement('dt'),
        d = document.createElement('dd');
      t.textContent = a;
      d.textContent = b;
      return [t, d];
    }),
  );
  $('#help').hidden = false;
};
document
  .querySelectorAll('[data-close]')
  .forEach((b) => (b.onclick = () => (b.closest('.dlg').hidden = true)));
for (const k of ['sens', 'fov', 'vol', 'mus', 'glow', 'auto', 'ass', 'inv', 'pad']) {
  const e = $('#s-' + k),
    c = e.type === 'checkbox';
  c ? (e.checked = S[k]) : (e.value = S[k]);
  e.oninput = () => {
    S[k] = c ? e.checked : +e.value;
    if (k === 'glow') lowfx = false;
    if (k === 'pad') S.padKnown = true;
    save();
    vols();
  };
}
function full(on) {
  const d = document.documentElement;
  try {
    if (on && !touch) return;
    if (!document.fullscreenElement) {
      const p = (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d);
      p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {});
    } else if (!on) document.exitFullscreen();
  } catch (e) {}
}
$('#fs').onclick = () => full(false);
/* drag the jelly in the lobby to spin it */
$('#c').addEventListener('pointermove', (e) => {
  if (state === 'menu' && (e.buttons || e.pointerType === 'touch')) spinY += e.movementX * 0.012;
});

/* ---------- playing with friends ----------
   One browser hosts: it runs the bots and decides health, scores and pickups. Every player moves and aims
   in their own browser, so it feels instant. That trusts friends not to cheat. */
const net = {
  role: '',
  room: null,
  link: null,
  guests: [],
  wait: 0,
  live: false,
  queue: null,
  playing: false,
  players: [],
  match: 0,
  at: 0,
  /* host: this match has no bots */
  solo: false,
  /* guest: whether the host is using bots */
  bots: true,
};
const MAXG = 3;
/* real players only: nobody fills the empty places, or the place of someone who leaves */
const noBots = () => !!net.room && !S.bots;
diffUI();
const r3 = (n) => Math.round(n * 1000) / 1000;
const num3 = (a, n) => Array.isArray(a) && a.length >= n && a.every(Number.isFinite);
/* to every guest who is in the current match */
function tell(m) {
  for (const g of net.guests) if (g.e) g.link.send(m);
}
const spot = (e) => ({ x: e.x, y: e.y, z: e.z, yaw: e.yaw, ep: e.ep });
const pose = (e) => [e.x, e.y, e.z, e.vx, e.vy, e.vz, e.yaw, e.pitch].map(r3);
/* sender's clock to ours, using the quickest delivery seen so far, so uneven delivery does not show */
function stamp(src, sent) {
  const o = performance.now() - sent;
  src.off = src.off === undefined ? o : min(o, src.off + 0.05);
  src.late = max(o - src.off, (src.late || 0) * 0.98);
  return sent + src.off;
}
function track(e, t, p) {
  e.buf.push({ t, p });
  if (e.buf.length > 20) e.buf.shift();
}
/* show a remote player slightly in the past, between two known positions. The wait grows with uneven
   delivery (src.late), and a short gap is filled by carrying on at the same speed */
function glide(e, src) {
  const b = e.buf,
    t = performance.now() - 45 - min(120, src.late || 0);
  while (b.length > 2 && b[1].t <= t) b.shift();
  if (!b.length) return;
  const a = b[0].p,
    last = b[1] || b[0],
    c = last.p,
    k = b[1] ? clamp((t - b[0].t) / max(1, b[1].t - b[0].t), 0, 1) : 0,
    gap = clamp((t - last.t) / 1000, 0, 0.15);
  [e.x, e.y, e.z, e.vx, e.vy, e.vz] = a.slice(0, 6).map((v, i) => lerp(v, c[i], k));
  e.x += e.vx * gap;
  e.z += e.vz * gap;
  if (!e.ground) e.y = max(0, e.y + e.vy * gap);
  e.yaw = a[6] + angd(c[6], a[6]) * k;
  e.pitch = lerp(a[7], c[7], k);
}
function snapshot() {
  return {
    t: 'snap',
    at: performance.now(),
    n: net.match,
    st: state,
    left: r3(left),
    team,
    e: ents.map((e) => [
      ...pose(e),
      ...[e.hp, e.w, e.guard, e.fizz, e.sugar, e.score, e.pops, e.outs, +e.sliding, +e.ground, e.ep].map(r3),
    ]),
    p: picks.map((p) => r3(max(0, p.t))),
    z: zone && [zone.x, zone.y, zone.z, ents.indexOf(zone.own)],
  };
}
function sendStart() {
  net.match++;
  const list = ents.map((e) => ({
    name: e.name,
    who: e.who,
    ci: e.ci,
    team: e.team,
    w: e.w,
    h: e.human,
    ...spot(e),
  }));
  for (const g of net.guests)
    if (g.e)
      g.link.send({
        t: 'start',
        n: net.match,
        mode,
        map: S.map,
        time,
        z: zone && spotZ(),
        me: ents.indexOf(g.e),
        e: list,
      });
  roomUI();
}
const spotZ = () => [zone.x, zone.y, zone.z];

/* tell someone who is looking at another window or tab */
function nudge(text) {
  if (document.hasFocus()) return;
  document.title = `${text}! - Splodgeball`;
  try {
    const n = new Notification('Splodgeball', { body: text, icon: 'assets/apple-touch-icon.png' });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {}
}
addEventListener('focus', () => (document.title = 'Splodgeball'));

/* anything about a player that came from another browser is checked here */
const player = (m) => ({
  name: String(m.name || 'Friend').slice(0, 12),
  who: clamp(m.who | 0, 0, 5),
  color: clamp(m.color | 0, 0, 7),
});
function portrait(p) {
  const i = document.createElement('img');
  i.src = ART.who[p.who];
  i.alt = '';
  i.style.background = COLORS[p.color];
  return i;
}
let toastT = 0;
function toast(p, text) {
  const t = $('#toast');
  t.replaceChildren(...(p ? [portrait(p)] : []), text);
  t.style.paddingLeft = p ? '' : '28px';
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), 4000);
}
/* tell the room when someone changes their name or jelly */
function meChanged() {
  if (net.role === 'host') roomUI();
  else net.link?.send({ t: 'hi', name: S.name, who: S.who, color: S.color });
}

/* host: messages from guests */
function fromGuest(link, m) {
  let g = net.guests.find((g) => g.link === link);
  if (m.t === 'hi') {
    if (!g && net.guests.length >= MAXG) {
      link.send({ t: 'full' });
      return;
    }
    const isNew = !g;
    if (isNew) {
      g = { link, e: null, at: 0 };
      net.guests.push(g);
    }
    Object.assign(g, player(m));
    if (isNew) {
      sfx.get();
      nudge(`${g.name} joined`);
      toast(g, `${g.name} joined!`);
    }
    roomUI();
    return;
  }
  const e = g?.e;
  if (!e || !playing()) return;
  if (m.t === 'me') {
    if (m.ep !== e.ep || !e.alive || !num3(m.p, 8) || !(m.at > g.at)) return;
    g.at = m.at;
    track(e, stamp(g, m.at), m.p);
    e.w = clamp(m.w | 0, 0, 3);
    e.sliding = !!m.sl;
    e.ground = !!m.gr;
  } else if (m.t === 'fire') {
    if (!e.alive || !num3([m.y, m.p], 2)) return;
    const k = clamp(m.k | 0, 0, 3);
    shoot(e, k, m.y, m.p);
    for (const o of net.guests) if (o !== g && o.e) o.link.send({ ...m, k, i: ents.indexOf(e) });
  } else if (m.t === 'hit') {
    const o = ents[m.i];
    if (o && Number.isFinite(m.d)) hurt(o, clamp(m.d, 0, 130), e, !!m.c, !!m.s && o === e, true);
  }
}
function nowBot(e) {
  e.human = false;
  mixedTag(e);
  board();
}
function gone(e) {
  Object.assign(e, { gone: true, alive: false, resp: Infinity });
  e.m.visible = false;
  board();
}
function guestLeft(link) {
  const g = net.guests.find((g) => g.link === link);
  if (!g) return;
  net.guests = net.guests.filter((o) => o !== g);
  if (g.e) {
    /* a bot takes over the empty jelly, unless this match has none */
    const e = g.e,
      i = ents.indexOf(e);
    e.net = null;
    if (!net.solo) e.bot = true;
    if (playing()) {
      tell({ t: net.solo ? 'gone' : 'bot', i });
      net.solo ? gone(e) : nowBot(e);
      /* nobody left to play against */
      const l = rank();
      if (!l.some((a) => l.some((b) => a !== b && !ally(a, b)))) finish();
    }
  }
  if (net.role) toast(g, `${g.name} left`);
  roomUI();
}

/* guest: messages from the host */
function fromHost(_, m) {
  if (m.t === 'start') {
    net.queue = [];
    nudge('The match is starting');
    const run = () => {
      if (net.role !== 'guest') return;
      if (wiping) return setTimeout(run, 100);
      document.querySelectorAll('.dlg').forEach((d) => (d.hidden = true));
      wipe(MAPS[m.map].name, () => {
        guestStart(m);
        const q = net.queue;
        net.queue = null;
        q.forEach((x) => fromHost(_, x));
      });
    };
    run();
  } else if (m.t === 'room') {
    const seen = net.players,
      list = (m.players || []).slice(0, MAXG + 1).map(player);
    if (seen.length && list.length > seen.length) toast(list.at(-1), `${list.at(-1).name} joined!`);
    net.players = list;
    net.playing = m.playing;
    net.bots = m.bots !== false;
    roomUI();
  } else if (m.t === 'full') {
    leaveRoom('That room is full.');
  } else if (net.queue) m.t !== 'snap' && net.queue.push(m);
  else if (m.t === 'lobby') {
    if (net.live) toMenu();
    net.live = false;
  } else if (net.live && playing()) inMatch(m);
}
function inMatch(m) {
  const e = ents[m.i];
  if (m.t === 'snap') applySnap(m);
  else if (m.t === 'fire') e.alive && shoot(e, m.k, m.y, m.p);
  else if (m.t === 'spawn') place(e, m, m.yaw, m.ep);
  else if (m.t === 'pop') pop(e, ents[m.by], m.s);
  else if (m.t === 'hurt') hurtFx(m.d, ents[m.by], m.s);
  else if (m.t === 'get') gotFx(m.k);
  else if (m.t === 'bot') nowBot(e);
  else if (m.t === 'gone') {
    gone(e);
    feed(`${e.name} left`);
  } else if (m.t === 'smash') smash(breaks[m.i], ents[m.by]);
  else if (m.t === 'mend') mend(breaks[m.i]);
  else if (m.t === 'end') {
    applySnap(m);
    net.live = false;
    finish();
  }
}
function guestStart(m) {
  audio();
  mode = m.mode;
  dropEnts();
  loadMap(m.map);
  ents = m.e.map((r, i) => {
    const e = ent(r.name, mode === 'team' ? TEAM[r.team] : COLORS[r.ci], r.who, i !== m.me);
    e.team = r.team;
    e.w = r.w;
    e.human = !!r.h;
    return e;
  });
  P = ents[m.me];
  ents.forEach((e, i) => place(e, m.e[i], m.e[i].yaw, m.e[i].ep));
  buildVM(P.color);
  begin();
  time = m.time;
  if (m.z) moveZone(m.z);
  net.live = true;
  net.match = m.n;
  net.at = 0;
}
function moveZone([x, y, z]) {
  zone = { x, y, z, own: null };
  ringM.position.set(x, y + 2.5, z);
}
function applySnap(m) {
  if (m.n !== net.match || !(m.at > net.at)) return;
  net.at = m.at;
  const t = stamp(net, m.at);
  if (m.st === state) left = m.left;
  else if (state === 'count') left = 0;
  team = m.team;
  let changed = false;
  m.e.forEach((r, i) => {
    const e = ents[i],
      [hp, w, guard, fizz, sugar, score, pops, outs, sl, gr, ep] = r.slice(8);
    changed ||= e.score !== score;
    if (e === P && zone && score > e.score) tone(700, 900, 0.05, 0.12);
    Object.assign(e, { hp, guard, fizz, sugar, score, pops, outs });
    if (e === P) return;
    if (ep === e.ep) track(e, t, r);
    Object.assign(e, { w, sliding: !!sl, ground: !!gr });
  });
  m.p.forEach((v, i) => (picks[i].t = v));
  if (m.z) {
    if (m.z[0] !== zone.x || m.z[2] !== zone.z) {
      moveZone(m.z);
      shout('The ring moved');
    }
    zone.own = ents[m.z[3]] || null;
    ringM.material.color.set(zone.own ? zone.own.color : '#ffffff');
  }
  if (changed) board();
}
function guestUpdate(dt) {
  if (left >= 30 && left - dt < 30) shout('30 seconds left');
  left = max(0, left - dt);
  for (const e of ents) {
    if (!e.alive) continue;
    timers(e, dt);
    if (e === P) me(dt);
    else glide(e, net);
  }
  if ((net.wait -= dt) < 0 && P.alive) {
    net.wait = max(0, net.wait + 0.033);
    net.link.sendFast({
      t: 'me',
      at: performance.now(),
      ep: P.ep,
      p: pose(P),
      w: P.w,
      sl: P.sliding,
      gr: P.ground,
    });
  }
}

/* rooms */
async function host() {
  net.role = 'host';
  roomUI('Making a room…');
  try {
    const room = await createRoom({ onMsg: fromGuest, onLeave: guestLeft });
    if (net.role !== 'host') return room.close();
    net.room = room;
    $('#friends').hidden = true;
    roomUI();
  } catch (e) {
    leaveRoom('Could not make a room. Check your connection and try again.');
  }
}
async function join(code) {
  net.role = 'guest';
  $('#friends').hidden = false;
  roomUI('Joining…');
  try {
    const link = await joinRoom(code, { onMsg: fromHost, onLeave: hostLeft });
    if (net.role !== 'guest') return link.close();
    net.link = link;
    meChanged();
    $('#friends').hidden = true;
    roomUI();
  } catch (e) {
    leaveRoom('Could not join. The room may have closed, or a network is blocking the connection.');
  }
}
function hostLeft() {
  if (net.role !== 'guest') return;
  const back = net.live || net.queue || state === 'end';
  leaveRoom('The host left, so the room has closed.');
  if (back) toMenu();
  $('#friends').hidden = false;
}
function leaveRoom(why) {
  const { room, link } = net;
  for (const g of [...net.guests]) guestLeft(g.link);
  Object.assign(net, {
    role: '',
    room: null,
    link: null,
    live: false,
    queue: null,
    players: [],
    playing: false,
  });
  room?.close();
  link?.close();
  if (location.search) history.replaceState(null, '', location.pathname);
  if (why) $('#friends').hidden = false;
  roomUI(why);
}
function roomUI(msg) {
  const { role, room } = net,
    guest = role === 'guest',
    open = !!(room || net.link),
    players = guest
      ? net.players
      : [{ name: S.name || 'Wobbles', who: S.who, color: S.color }, ...net.guests],
    n = players.length,
    boss = players[0]?.name || 'the host',
    alone = noBots() && n < 2;
  diffUI();
  /* the pop-up, before there is a room */
  $('#roomt').textContent =
    msg ||
    `Open a room and send the link to up to ${MAXG} friends. Bots fill the empty places, or play without them.`;
  $('#roomgo').textContent = role ? 'Cancel' : 'Open a room';
  $('#roomlink').hidden = true;
  /* the room itself, always on show in the lobby */
  document.body.classList.toggle('inroom', open);
  document.body.classList.toggle('guest', guest);
  $('#room').hidden = !open;
  $('#mates').hidden = open;
  $('#roomh').textContent = guest
    ? "You're in!"
    : n > 1
      ? `${n} of ${MAXG + 1} players in`
      : 'Waiting for friends…';
  $('#roomp').textContent = guest
    ? net.playing
      ? 'A match is on. You will join the next one.'
      : `Waiting for ${boss} to start the match.${net.bots ? '' : ' No bots, just players.'}`
    : n > 1
      ? `Start when everyone is here.${S.bots ? '' : ' No bots, just players.'} Keep this tab open.`
      : 'Your room is open. Send the link, and keep this tab open.';
  const slots = $('#slots'),
    had = slots.querySelectorAll('.in').length;
  slots.replaceChildren(
    ...Array.from({ length: MAXG + 1 }, (_, i) => {
      const li = document.createElement('li'),
        p = players[i],
        name = document.createElement('span');
      if (p) {
        li.className = i >= had ? 'in new' : 'in';
        li.append(portrait(p));
      } else li.append(document.createElement('i'));
      name.textContent = p ? p.name : 'Waiting';
      li.append(name);
      return li;
    }),
  );
  $('#invite').hidden = guest;
  $('#invite').textContent = canShare() ? 'Send invite' : 'Copy link';
  $('#roomx').textContent = guest ? 'Leave' : 'Close room';
  if (room) $('#roomlink').value = new URL(`join/?room=${room.code}`, location.href).href;
  $('#play').textContent = guest
    ? 'Waiting for host'
    : n > 1
      ? `Start with ${n}`
      : alone
        ? 'Waiting for friends'
        : open
          ? 'Start'
          : 'Play solo';
  $('#play').style.fontSize = guest || alone ? '22px' : '';
  $('#play').disabled = guest || alone;
  $('#again').textContent = guest ? 'Waiting for host' : alone ? 'Waiting for friends' : 'Play again';
  $('#again').disabled = guest || alone;
  if (role === 'host') {
    const list = players.map(({ name, who, color }) => ({ name, who, color }));
    for (const g of net.guests)
      g.link.send({ t: 'room', bots: S.bots, players: list, playing: playing() && !g.e });
  }
}
const canShare = () => touch && !!navigator.share;
/* one press opens a room; the pop-up only shows while that happens, or if it fails */
$('#mates').onclick = () => {
  $('#friends').hidden = false;
  if (!net.role) openRoom();
};
$('#roomgo').onclick = () => {
  if (!net.role) return openRoom();
  $('#friends').hidden = true;
  leaveRoom();
};
function openRoom() {
  audio();
  try {
    Notification.requestPermission()?.catch(() => {});
  } catch (e) {}
  host();
}
$('#roomx').onclick = () => leaveRoom();
$('#invite').onclick = async () => {
  const l = $('#roomlink');
  try {
    if (canShare()) return await navigator.share({ url: l.value });
    await navigator.clipboard.writeText(l.value);
    $('#invite').textContent = 'Copied!';
    setTimeout(() => net.room && ($('#invite').textContent = 'Copy link'), 2000);
  } catch (e) {
    if (e.name === 'AbortError') return;
    /* no clipboard access: show the link to copy by hand */
    $('#roomt').textContent = 'Copy this link and send it to your friends.';
    $('#roomgo').textContent = 'Close room';
    l.hidden = false;
    $('#friends').hidden = false;
    l.select();
  }
};
/* browsers stop drawing hidden tabs; a worker's clock keeps the shared match running */
new Worker(
  URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' })),
).onmessage = () => {
  if (document.hidden && net.role && playing()) tick(0.033, false);
};

/* ---------- keyboard and mouse ---------- */
let wasLocked = false;
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !document.pointerLockElement && (state === 'play' || state === 'count')) {
    pause();
    return;
  }
  if (overlay || (state !== 'play' && state !== 'count')) return;
  if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault();
  keys[e.code] = 1;
  if (e.repeat) return;
  if (/^Digit[1-4]$/.test(e.code)) setW(+e.code[5] - 1);
  if (e.code === 'KeyR') refill(P);
  if (e.code === 'KeyQ') setW(P.w + 1);
  if (e.code === 'KeyP') pause();
});
addEventListener('keyup', (e) => delete keys[e.code]);
document.addEventListener('pointerlockchange', () => {
  const l = !!document.pointerLockElement;
  if (wasLocked && !l) pause();
  wasLocked = l;
});
const lookBy = (dx, dy, k) => {
  const z = lerp(1, P?.w === 2 ? 0.35 : 0.75, zoom);
  look.yaw -= dx * k * S.sens * z;
  look.pitch = clamp(look.pitch - dy * k * S.sens * z * (S.inv ? -1 : 1), -1.5, 1.5);
};
addEventListener('mousemove', (e) => {
  if (touch || overlay || (state !== 'play' && state !== 'count') || !P?.alive) return;
  const dx = clamp(e.movementX, -250, 250),
    dy = clamp(e.movementY, -250, 250);
  /* on a trackpad, small movements are finer and the view slows down near a target */
  if (S.pad) padT = now;
  lookBy(dx, dy, 0.0022 * (S.pad ? aimSlow * (0.65 + 0.35 * min(1, hypot(dx, dy) / 12)) : 1));
});
addEventListener('mousedown', (e) => {
  if (touch || overlay || (state !== 'play' && state !== 'count') || e.target.closest('button')) return;
  if (!document.pointerLockElement) lock();
  if (e.button === 0) keys.fire = 1;
  if (e.button === 2) keys.zoom = 1;
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) delete keys.fire;
  if (e.button === 2) delete keys.zoom;
});
addEventListener('contextmenu', (e) => {
  if (e.target.tagName !== 'INPUT') e.preventDefault();
});
/* Browsers do not say what is being used to point, so this is a guess: only a trackpad (or a touch mouse) scrolls
   sideways or in fine steps. It is made once; the setting always wins. */
function padGuess(e) {
  if (S.padKnown || touch || e.ctrlKey || e.shiftKey || e.deltaMode) return;
  const fine = e.deltaY && e.wheelDeltaY === e.deltaY * -3 && abs(e.deltaY) < 40;
  if (!fine && !(e.deltaX && e.deltaY)) return;
  S.pad = S.padKnown = $('#s-pad').checked = true;
  save();
  toast(null, 'Trackpad aiming is on');
}
let wh = 0,
  swipe = 0;
addEventListener(
  'wheel',
  (e) => {
    padGuess(e);
    if (state !== 'play' && state !== 'count') return;
    const t = performance.now(),
      gap = t - wh;
    if (!S.pad) {
      if (gap < 110) return;
      wh = t;
      setW(P.w + (e.deltaY > 0 ? 1 : -1));
      return;
    }
    /* one deliberate swipe, coasting included, is one swap */
    wh = t;
    if (gap > 180) swipe = 0;
    if (swipe === null || keys.fire || keys.KeyF) return;
    swipe += e.deltaY;
    if (abs(swipe) > 60) {
      setW(P.w + (swipe > 0 ? 1 : -1));
      swipe = null;
    }
  },
  { passive: true },
);
addEventListener('blur', () => {
  for (const k in keys) delete keys[k];
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
$('#tools').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-w]');
  if (b && P) {
    e.stopPropagation();
    setW(+b.dataset.w);
  }
});

/* ---------- touch ---------- */
const ptr = new Map();
let looking = 0;
const stk = $('#stick'),
  knob = $('#stick i');
function stick(x, y) {
  knob.style.transform = `translate(${x * 42}px,${y * 42}px)`;
}
const tch = $('#tch');
tch.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio();
  try {
    tch.setPointerCapture(e.pointerId);
  } catch (x) {}
  const b = e.target.closest('[data-b]'),
    p = { x: e.clientX, y: e.clientY, b: null, mv: false };
  if (b) {
    p.b = b;
    const k = b.dataset.b;
    if (k === 'refill') refill(P);
    else if (k === 'zoom') inp.zoom = !inp.zoom;
    else inp[k] = 1;
    b.classList.toggle('dn', k !== 'zoom' || !!inp.zoom);
    p.lk = true;
    looking++;
  } else if (e.clientX < W * 0.42 && ![...ptr.values()].some((q) => q.mv)) {
    p.mv = true;
    p.sx = e.clientX;
    p.sy = e.clientY;
    stk.style.left = p.sx + 'px';
    stk.style.bottom = H - p.sy + 'px';
    stk.style.marginBottom = '-60px';
  } else {
    p.lk = true;
    looking++;
  }
  ptr.set(e.pointerId, p);
});
tch.addEventListener('pointermove', (e) => {
  const p = ptr.get(e.pointerId);
  if (!p) return;
  if (p.mv) {
    let dx = (e.clientX - p.sx) / 48,
      dy = (e.clientY - p.sy) / 48;
    const l = hypot(dx, dy);
    if (l > 1) {
      dx /= l;
      dy /= l;
    }
    inp.mx = abs(dx) < 0.12 ? 0 : dx;
    inp.mz = abs(dy) < 0.12 ? 0 : -dy;
    stick(dx, dy);
  } else if (P?.alive) {
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y,
      q = 1 + min(1, hypot(dx, dy) / 22);
    lookBy(dx, dy, 0.0046 * q);
  }
  p.x = e.clientX;
  p.y = e.clientY;
});
const upf = (e) => {
  const p = ptr.get(e.pointerId);
  if (!p) return;
  ptr.delete(e.pointerId);
  if (p.mv) {
    inp.mx = inp.mz = 0;
    stick(0, 0);
    stk.style.left = stk.style.bottom = stk.style.marginBottom = '';
  } else looking = max(0, looking - 1);
  if (p.b) {
    const k = p.b.dataset.b;
    if (k !== 'zoom') {
      if (k in inp) inp[k] = 0;
      p.b.classList.remove('dn');
    }
  }
};
tch.addEventListener('pointerup', upf);
tch.addEventListener('pointercancel', upf);
tch.addEventListener('lostpointercapture', upf);
/* switch layouts if the first touch or mouse shows the guess was wrong */
addEventListener(
  'pointerdown',
  (e) => {
    const t = e.pointerType === 'touch';
    if (e.pointerType !== 'pen' && t !== touch && (state === 'menu' || state === 'title')) {
      touch = t;
      show();
    }
  },
  true,
);
for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault());

/* ---------- start ---------- */
await bar(60, 'Baking the pancakes');
await Promise.race([
  document.fonts?.load('800 40px "Baloo 2"').catch(() => {}),
  new Promise((r) => setTimeout(r, 1800)),
]);
await bar(80, 'Filling the ladles');
state = 'title';
stageView(0.01);
present(hs, hcam);
await bar(100, 'Ready');
show();
$('#load').remove();
requestAnimationFrame(frame);
/* handy for testing from the console */
window.splodge = {
  tick,
  look,
  get state() {
    return state;
  },
  set state(v) {
    state = v;
    show();
  },
  get ents() {
    return ents;
  },
  get nav() {
    return nav;
  },
  get left() {
    return left;
  },
  set left(v) {
    left = v;
  },
  get zone() {
    return zone;
  },
  S,
  keys,
  inp,
  setW,
  start,
  loadMap,
  path,
  near,
  TOOLS,
  MAPS,
  CAST,
  COLORS,
  T,
  R,
  scene,
  cam,
  vs,
  hs,
  hcam,
  jelly,
  tool,
  slimeMat,
  present,
  splMs,
  props,
  rankUI,
  net,
  get P() {
    return P;
  },
  get solids() {
    return solids;
  },
  get acts() {
    return acts;
  },
  get breaks() {
    return breaks;
  },
  get floor() {
    return { water, wet, spill };
  },
};
