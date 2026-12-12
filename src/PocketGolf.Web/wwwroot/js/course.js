import * as T from '../lib/three/three.module.js';
import { animatedWorld, courseMesh, looks } from './world.js';

export const skins = {
  classic: { label: 'Clubweiß', color: '#fffbdf', mark: '', effect: '' },
  comet: { label: 'Komet', color: '#ff9d67', mark: '☄', effect: 'glow' },
  ember: { label: 'Feuerball', color: '#ff783a', mark: '', effect: 'fire' },
  neon: { label: 'Neon', color: '#bafb57', mark: '', effect: 'glow' },
  star: { label: 'Sternchen', color: '#fad663', mark: '★', effect: '' },
  eightball: { label: 'Achter', color: '#373c48', mark: '8', effect: '' },
};
const ballGeometry = new T.SphereGeometry(0.31, 26, 18);
const diskGeometry = new T.CircleGeometry(1, 28);
const mats = new Map(),
  haloMats = new Map();
let fireMaterial;
function flames() {
  if (!fireMaterial) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 100;
    const ctx = c.getContext('2d'),
      gradient = ctx.createLinearGradient(0, 4, 0, 96);
    gradient.addColorStop(0, '#ff5531dc');
    gradient.addColorStop(0.55, '#ff962ee8');
    gradient.addColorStop(1, '#fff278eb');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(32, 97);
    ctx.bezierCurveTo(10, 94, 4, 78, 10, 57);
    ctx.bezierCurveTo(18, 65, 21, 66, 21, 70);
    ctx.bezierCurveTo(17, 44, 40, 26, 34, 2);
    ctx.bezierCurveTo(55, 23, 36, 47, 45, 57);
    ctx.quadraticCurveTo(53, 53, 54, 39);
    ctx.bezierCurveTo(65, 64, 59, 90, 32, 97);
    ctx.fill();
    fireMaterial = new T.SpriteMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    });
  }
  return new T.Sprite(fireMaterial);
}
function ballMaterial(id) {
  if (mats.has(id)) return mats.get(id);
  const s = skins[id] || skins.classic,
    c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = s.color;
  ctx.fillRect(0, 0, 512, 256);
  for (let row = 0; row < 14; row++)
    for (let i = 0; i < 31; i++) {
      const x = (i + (row % 2) / 2) * 17,
        y = row * 19;
      ctx.fillStyle = '#2126311c';
      ctx.beginPath();
      ctx.ellipse(x, y, 4.7, 3.8, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ffffff48';
      ctx.beginPath();
      ctx.ellipse(x + 0.5, y + 1.5, 3.7, 2.1, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
  if (s.mark)
    for (const x of [128, 384]) {
      ctx.fillStyle = id === 'eightball' ? '#f8f3e7' : '#ffffffae';
      ctx.beginPath();
      ctx.arc(x, 124, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 59px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#292d39';
      ctx.fillText(s.mark, x, 126);
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({
    map,
    roughness: 0.43,
    emissive: s.effect ? s.color : '#000000',
    emissiveIntensity: s.effect ? 0.22 : 0,
  });
  mats.set(id, material);
  return material;
}
function haloMaterial(id) {
  if (haloMats.has(id)) return haloMats.get(id);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const s = skins[id],
    ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, s.color + 'e6');
  g.addColorStop(0.38, s.color + '90');
  g.addColorStop(1, s.color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const m = new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthWrite: false, transparent: true });
  haloMats.set(id, m);
  return m;
}
const shadowMaterial = new T.MeshBasicMaterial({
  color: '#293e39',
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
});
const arrowMaterial = new T.MeshBasicMaterial({ color: '#fff6d0', depthTest: false });
function aimArrow() {
  const g = new T.Group();
  const stick = new T.Mesh(new T.BoxGeometry(0.09, 0.025, 1.3), arrowMaterial);
  stick.position.z = -1.05;
  g.add(stick);
  for (const s of [-1, 1]) {
    const wing = new T.Mesh(new T.BoxGeometry(0.09, 0.025, 0.55), arrowMaterial);
    wing.rotation.y = s * 0.67;
    wing.position.set(s * 0.15, 0, -1.62);
    g.add(wing);
  }
  g.renderOrder = 5;
  g.children.forEach((c) => (c.renderOrder = 5));
  return g;
}
function makeBall(id) {
  const root = new T.Group(),
    s = skins[id] || skins.classic;
  const mesh = new T.Mesh(ballGeometry, ballMaterial(id));
  mesh.castShadow = true;
  mesh.position.y = 0.32;
  root.add(mesh);
  const aura = new T.Sprite(haloMaterial('neon'));
  aura.scale.setScalar(1.55);
  aura.position.y = 0.32;
  aura.visible = false;
  root.add(aura);
  mesh.userData.phaseAura = aura;
  const shadow = new T.Mesh(diskGeometry, shadowMaterial);
  shadow.scale.set(0.4, 0.26, 1);
  shadow.position.set(0.085, 0.021, 0.075);
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow);
  const sparks = [];
  let flame;
  if (s.effect) {
    const glow = new T.Sprite(haloMaterial(id));
    glow.position.y = 0.32;
    glow.scale.setScalar(1.2);
    root.add(glow);
    if (s.effect === 'fire') {
      flame = flames();
      root.add(flame);
      for (let i = 0; i < 4; i++) {
        const spark = new T.Sprite(haloMaterial(id));
        root.add(spark);
        sparks.push(spark);
      }
    }
  }
  return { root, mesh, sparks, flame, id };
}

export class CourseView {
  constructor(canvas, preview = false) {
    this.canvas = canvas;
    this.preview = preview;
    this.balls = new Map();
    this.angle = -Math.PI / 2;
    this.overhead = false;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: preview,
      powerPreference: preview ? 'low-power' : 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preview ? 1.5 : 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene();
    this.sky = new T.Mesh(
      new T.SphereGeometry(160, 28, 12),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { zenith: { value: new T.Color() }, horizon: { value: new T.Color() }, day: { value: 1 } },
        vertexShader:
          'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 dir;uniform vec3 zenith;uniform vec3 horizon;uniform float day;
        void main(){vec3 n=normalize(dir);float h=smoothstep(-.05,.72,n.y);float sun=max(dot(n,normalize(vec3(-.6,.33,-.9))),0.);
          vec3 sky=mix(horizon,zenith,h)+day*vec3(.62,.35,.15)*(pow(sun,30.)*.35+smoothstep(.9982,.9991,sun));
          gl_FragColor=vec4(sky,1.);
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.sky.renderOrder = -2;
    this.scene.add(this.sky);
    this.camera = new T.PerspectiveCamera(42, 1, 0.1, 220);
    this.scene.add(new T.HemisphereLight('#fff8e3', '#a0aaa1', 2.45));
    const sun = new T.DirectionalLight('#fff1d2', 2.15);
    sun.position.set(-18, 29, 13);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -30, near: 1, far: 90 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    this.arrow = aimArrow();
    this.scene.add(this.arrow);
    this.arrow.visible = false;
    this.target = new T.Vector3();
    this.desired = new T.Vector3();
    this.lastTime = performance.now();
  }
  setCourse(theme, h) {
    if (this.actors) {
      this.scene.remove(this.actors.root);
      this.actors.dispose();
    }
    this.actors = animatedWorld(theme, h);
    this.scene.add(this.actors.root);
    if (this.terrain) {
      this.scene.remove(this.terrain);
      this.terrain.geometry.dispose();
      this.terrain.material.dispose();
    }
    this.terrain = courseMesh(theme, h);
    this.scene.add(this.terrain);
    this.h = h;
    const c = new T.Color((looks[theme] || looks.alpine).sky);
    this.sky.material.uniforms.zenith.value.copy(c).multiplyScalar(0.65);
    this.sky.material.uniforms.horizon.value
      .copy(c)
      .lerp(new T.Color(theme === 'lunar' ? '#56516c' : '#fff0c8'), theme === 'spooky' ? 0.12 : 0.35);
    this.sky.material.uniforms.day.value = ['lunar', 'spooky', 'kitchen'].includes(theme) ? 0 : 1;
    this.scene.background = c;
    this.scene.fog = new T.FogExp2(c, 0.01);
    for (const obj of this.balls.values()) this.scene.remove(obj.root);
    this.balls.clear();
    this.snapCamera = true;
  }
  frame(snapshot, id, angle, enabled) {
    this.state = snapshot;
    this.receivedAt = performance.now();
    this.id = id;
    this.angle = angle;
    this.enabled = enabled;
    const present = new Set();
    for (const p of snapshot.players) {
      present.add(p.id);
      let b = this.balls.get(p.id);
      if (!b || b.id !== p.skin) {
        if (b) this.scene.remove(b.root);
        b = makeBall(p.skin);
        b.root.position.set(p.x, 0, p.z);
        this.scene.add(b.root);
        this.balls.set(p.id, b);
      }
      b.player = p;
      if (p.holed && b.holedAt == null) b.holedAt = performance.now();
      if (!p.holed) b.holedAt = null;
    }
    for (const [key, b] of this.balls)
      if (!present.has(key)) {
        this.scene.remove(b.root);
        this.balls.delete(key);
      }
  }
  draw(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    if (!this.h || !w || !h) return;
    if (this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.snapCamera = true;
    }
    const now = performance.now(),
      dt = Math.min(0.09, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const trackTime = this.state?.trackTime;
    this.actors?.update(
      now / 1000,
      trackTime == null ? now / 1000 : trackTime + Math.min(0.1, (now - this.receivedAt) / 1000),
      this.overhead ? undefined : this.balls.get(this.id)?.player.z,
      this.balls.get(this.id)?.player,
    );
    const ease = 1 - Math.exp(-14 * dt);
    for (const b of this.balls.values()) {
      const { x, z, vx, vz } = b.player;
      b.mesh.userData.phaseAura.visible = Boolean(b.player.phased);
      const oldX = b.root.position.x,
        oldZ = b.root.position.z;
      b.root.position.x = T.MathUtils.lerp(oldX, x, ease);
      b.root.position.z = T.MathUtils.lerp(oldZ, z, ease);
      b.root.position.y = T.MathUtils.lerp(b.root.position.y, b.player.y || 0, ease);
      if (b.holedAt != null) {
        const f = Math.min(1, (now - b.holedAt) / 450);
        b.root.scale.setScalar(1 - f * f);
        b.root.position.y -= 0.14 * f;
        b.root.visible = f < 1;
      } else {
        b.root.visible = true;
        b.root.scale.setScalar(1);
      }
      b.mesh.rotation.x += (b.root.position.z - oldZ) / 0.31;
      b.mesh.rotation.z -= (b.root.position.x - oldX) / 0.31;
      if (b.flame) {
        b.flame.position.set(-vx * 0.013, 0.72, -vz * 0.013);
        b.flame.scale.set(0.5 + 0.045 * Math.sin(now * 0.012), 0.76 + 0.11 * Math.sin(now * 0.016), 1);
      }
      b.sparks.forEach((s, i) => {
        const a = (now * 0.0015 + i * 0.25) % 1;
        s.position.set(
          Math.sin(i + a * 4) * 0.11 - vx * 0.024 * a,
          0.3 + 0.8 * a,
          Math.cos(i) * 0.07 - vz * 0.024 * a,
        );
        s.scale.setScalar(0.41 * (1 - a));
      });
    }
    const own = this.balls.get(this.id);
    const subject = own?.root.visible ? own : [...this.balls.values()].find((b) => b.root.visible);
    const factor = this.snapCamera ? 1 : 1 - Math.exp(-7 * dt);
    if (this.preview || this.overhead || !subject) {
      const extent = Math.max(this.h.length * 1.04, this.h.width * 1.41);
      const scale = Math.max(0.88, 1.23 / this.camera.aspect);
      if (this.preview) {
        const orbit = this.tour ? Math.sin(now * 0.000095) * 0.34 : 0;
        const distance = this.tour ? Math.max(0.88, Math.min(1.16, scale)) : scale;
        this.desired.set(
          extent * (0.48 + orbit) * distance,
          extent * (this.tour ? 0.41 : 0.49) * distance,
          extent * (0.77 - orbit * 0.16) * distance,
        );
        this.target.set(0, 1.25, -this.h.length * 0.11);
      } else {
        this.desired.set(extent * 0.58 * scale, extent * 0.85 * scale, extent * 0.85 * scale);
        this.target.lerp(new T.Vector3(0, 0, -this.h.length * 0.03), factor);
      }
    } else {
      const pos = subject.root.position,
        dx = Math.cos(this.angle),
        dz = Math.sin(this.angle);
      const distance = this.camera.aspect < 1 ? 8.2 : 7.2;
      this.desired.set(pos.x - dx * distance, 3.8 + pos.y, pos.z - dz * distance);
      this.target.lerp(new T.Vector3(pos.x + dx * 3.4, 0.15 + pos.y, pos.z + dz * 3.4), factor);
    }
    this.camera.position.lerp(this.desired, factor);
    this.camera.lookAt(this.target);
    this.snapCamera = false;
    this.arrow.visible = Boolean(own?.root.visible && this.enabled);
    if (this.arrow.visible) {
      this.arrow.position.copy(own.root.position);
      this.arrow.position.y += 0.08;
      this.arrow.rotation.y = -Math.PI / 2 - this.angle;
      this.arrow.scale.set(1 + 0.15 * (this.charge || 0), 1, 1 + 1.6 * (this.charge || 0));
    }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.actors?.dispose();
    this.terrain?.geometry.dispose();
    this.terrain?.material.dispose();
    this.arrow.children.forEach((m) => m.geometry.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
