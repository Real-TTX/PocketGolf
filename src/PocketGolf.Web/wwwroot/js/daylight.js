import * as T from '../lib/three/three.module.js';

// Horizon, zenith, key light, sky fill, ground bounce and haze by environment.
const palettes = {
  harbor: ['#ffefcc', '#349cd4', '#fff0cf', '#e7faff', '#96bbb0', '#a4dfec'],
  alpine: ['#fff8df', '#4c9fdb', '#fff0ca', '#d6eeff', '#a2c998', '#c3e4ed'],
  lunar: ['#786796', '#121333', '#fff0fb', '#cfdaff', '#887db1', '#544977'],
  comic: ['#ffe2a3', '#48abe3', '#ffefcc', '#ecf6ff', '#bdbf83', '#f9dcad'],
  arcade: ['#ff997b', '#422387', '#ffddba', '#e3dcff', '#f998ae', '#fb9c9b'],
  expedition: ['#3b8499', '#140f31', '#fff4f3', '#d2deff', '#9d83aa', '#395485'],
  oasis: ['#ffda9d', '#cf7e83', '#ffdfae', '#ffe7ca', '#d18e67', '#efb78e'],
  castle: ['#ffd6a9', '#7899bf', '#ffdbb0', '#d3e6fb', '#ac9b8e', '#ebc6ae'],
  spooky: ['#9397bc', '#231e4b', '#b6c8ff', '#b6b8f5', '#9d769d', '#706695'],
  kitchen: ['#ffe8b7', '#e8af85', '#fff1d2', '#faead7', '#e6b492', '#f2cea1'],
};

export function daylight(scene, renderer, preview) {
  const hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1.66);
  const sun = new T.DirectionalLight(0xffffff, 2.38);
  sun.position.set(-18, 26, 12);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -30, near: 1, far: 90 });
  sun.shadow.camera.updateProjectionMatrix();
  const mapSize = preview || matchMedia('(pointer:coarse)').matches ? 1024 : 2048;
  sun.shadow.mapSize.set(mapSize, mapSize);
  sun.shadow.normalBias = 0.023;
  sun.shadow.bias = -0.00022;
  sun.shadow.radius = 2;
  const uniforms = {
    zenith: { value: new T.Color() },
    horizon: { value: new T.Color() },
    night: { value: 0 },
    clouds: { value: 1 },
    time: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(142, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;
    void main() {
      ray=position;
      gl_Position=projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      // Draw the sky at the far plane even above a 128 m course in overview.
      gl_Position.z = gl_Position.w;
    }`,
      fragmentShader: `varying vec3 ray;
    uniform vec3 zenith,horizon;
    uniform float night,clouds,time;
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
    }
    void main(){
      vec3 n=normalize(ray);
      float y=max(n.y,0.);
      vec3 sky=mix(horizon,zenith,smoothstep(-.012,.48,pow(y,.7)));
      float sun=max(0.,dot(n,normalize(vec3(-.44,.163,-1.))));
      vec3 glow=mix(vec3(1.,.72,.38),vec3(.56,.77,1.),night);
      sky+=glow*(.17*pow(sun,15.)+.38*pow(sun,184.)+.91*smoothstep(.9982,.99865,sun));
      if(night>.1 && y>.015) {
        vec2 st=n.xy*145.+n.z*vec2(61.,22.);
        float seed=hash(floor(st));
        float star=1.-smoothstep(.012,.065+.042*seed,length(fract(st)-.5));
        sky+=star*step(.91,seed)*(.68+.3*sin(time+seed*270.))*night;
      }
      if(clouds>.0 && y>.005){
        vec2 uv=n.xz*(1.9/(y+.18))+vec2(time*.013,0.);
        float puff=.58*noise(uv)+.29*noise(uv*2.35)+.13*noise(uv*5.);
        float cover=smoothstep(.535,.663,puff)*smoothstep(.02,.13,y);
        vec3 cloud=mix(horizon,vec3(1.,.989,.94),.7*smoothstep(.56,.73,puff));
        sky=mix(sky,cloud,cover*clouds);
      }
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  sky.frustumCulled = false;
  // Run the procedural sky shader only where no opaque object was drawn.
  sky.renderOrder = 10;
  scene.add(sky, sun, hemi);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  return {
    set(theme, hole) {
      const [horizon, zenith, key, ambient, bounce, fog] = palettes[hole?.style] || palettes[theme] || palettes.alpine;
      uniforms.horizon.value.set(horizon);
      uniforms.zenith.value.set(zenith);
      const night = theme === 'lunar' || theme === 'spooky';
      uniforms.night.value = night ? 1 : 0;
      uniforms.clouds.value = theme === 'lunar' || theme === 'kitchen' ? 0 : night ? 0.24 : 0.74;
      hemi.color.set(ambient);
      hemi.groundColor.set(bounce);
      hemi.intensity = night ? 1.87 : 1.75;
      sun.color.set(key);
      sun.intensity = night ? 1.92 : 2.33;
      sun.position.set(-22, night ? 17 : theme === 'castle' || theme === 'oasis' ? 18 : 28, 6);
      // Reuse the same shadow map. Widen its projection only when the tee and
      // the green extend beyond the normal 52 m shadow footprint.
      const long = hole?.length > 52;
      const extent = long ? Math.hypot(hole.length, hole.width) / 2 + 3 : 26;
      const rise = long ? 42 : 30;
      if (long) sun.position.multiplyScalar(2);
      Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: rise, bottom: -rise, far: long ? 130 : 90 });
      sun.shadow.camera.updateProjectionMatrix();
      scene.background = new T.Color(horizon);
      scene.fog = new T.FogExp2(fog, theme === 'spooky' ? 0.024 : theme === 'lunar' ? 0.009 : 0.014);
    },
    update(t) {
      uniforms.time.value = t;
    },
    dispose() {
      sky.geometry.dispose();
      sky.material.dispose();
      sun.shadow.dispose();
    },
  };
}
