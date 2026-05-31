/**
 * HeroScene — cinematic Three.js hero for the homepage.
 *
 * Workspace skill stack applied:
 *   - threejs-3d-engine: PMREM RoomEnvironment IBL, scroll-tied camera,
 *     mobile quality scaling, single shared rAF loop.
 *   - cinematic-extensions Module D: built-in iridescence on the core.
 *   - a11y-baseline: prefers-reduced-motion swaps the canvas for a poster.
 *   - web-perf-checklist: pixelRatio capped, particles reduced on mobile.
 *
 * Lazy-loaded by the homepage with `dynamic(..., { ssr: false })` so it
 * never runs on the server and does not block the LCP.
 */

'use client';

import { useEffect, useRef } from 'react';

export interface HeroSceneProps {
  className?: string;
  posterUrl?: string;
}

export default function HeroScene({ className, posterUrl }: HeroSceneProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | null = null;

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      const canvas = canvasRef.current;
      if (canvas && posterUrl) canvas.replaceWith(buildPosterImg(posterUrl));
      return;
    }

    void (async () => {
      const [THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, WebGLMod, { RoomEnvironment }, { default: Lenis }, gsapMod, scrollTriggerMod] = await Promise.all([
        import('three'),
        import('three/examples/jsm/postprocessing/EffectComposer.js'),
        import('three/examples/jsm/postprocessing/RenderPass.js'),
        import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
        import('three/examples/jsm/capabilities/WebGL.js'),
        import('three/examples/jsm/environments/RoomEnvironment.js'),
        import('lenis'),
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);

      const WebGL = (WebGLMod as unknown as { default: { isWebGLAvailable(): boolean } }).default;
      const gsap = (gsapMod as unknown as { gsap: typeof import('gsap').gsap }).gsap ?? gsapMod;
      const ScrollTrigger = (scrollTriggerMod as unknown as { ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger }).ScrollTrigger ?? scrollTriggerMod;

      if (disposed) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (!WebGL.isWebGLAvailable()) {
        if (posterUrl) canvas.replaceWith(buildPosterImg(posterUrl));
        return;
      }

      const isMobile = matchMedia('(max-width: 768px)').matches;
      const cores = navigator.hardwareConcurrency ?? 8;
      const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
      const lowQuality = isMobile || cores <= 4 || memory <= 4 || saveData;

      const PIXEL_CAP = lowQuality ? 1.5 : 2;
      const PARTICLE_COUNT = lowQuality ? 1800 : 5200;
      const USE_BLOOM = !lowQuality;

      // -------- Scene + renderer
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x0a0908, 0.06);

      const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
      camera.position.set(0, 0, 8);

      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !lowQuality,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(devicePixelRatio, PIXEL_CAP));
      renderer.setSize(innerWidth, innerHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;

      // PMREM environment for iridescence reflections
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
      pmrem.dispose();

      // Lights — saffron key + coral rim + cream fill
      const ambient = new THREE.AmbientLight(0x1a1612, 0.3);
      const key     = new THREE.DirectionalLight(0xf59e0b, 1.5);  // saffron
      const rim     = new THREE.DirectionalLight(0xf43f5e, 0.8);  // coral
      const fill    = new THREE.PointLight(0xfef3c7, 0.5, 14, 2); // cream
      key.position.set(3, 4, 5);
      rim.position.set(-4, 2, -3);
      fill.position.set(0, -2, 3);
      scene.add(ambient, key, rim, fill);

      // Hero core — iridescent torus knot (food luxury cue)
      const coreGroup = new THREE.Group();
      const coreGeo = new THREE.TorusKnotGeometry(0.95, 0.32, 220, 32);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.95,
        roughness: 0.18,
        iridescence: 1,
        iridescenceIOR: 1.4,
        iridescenceThicknessRange: [200, 800],
        envMapIntensity: 1.5,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      coreGroup.add(core);
      scene.add(coreGroup);

      // Particle field
      const positions = new Float32Array(PARTICLE_COUNT * 3);
      const colors    = new Float32Array(PARTICLE_COUNT * 3);
      const c1 = new THREE.Color(0xf59e0b);
      const c2 = new THREE.Color(0xf43f5e);
      const cTmp = new THREE.Color();
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const r = 6 + Math.random() * 18;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
        cTmp.copy(c1).lerp(c2, Math.random());
        colors[i * 3 + 0] = cTmp.r;
        colors[i * 3 + 1] = cTmp.g;
        colors[i * 3 + 2] = cTmp.b;
      }
      const pgeo = new THREE.BufferGeometry();
      pgeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      pgeo.setAttribute('color',    new THREE.BufferAttribute(colors, 3));
      const pmat = new THREE.PointsMaterial({
        size: 0.04, vertexColors: true, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
      });
      const particles = new THREE.Points(pgeo, pmat);
      scene.add(particles);

      // Camera path bound to scroll
      const cameraPath = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3( 0,  0,  8),
          new THREE.Vector3( 2,  1,  4.5),
          new THREE.Vector3(-2,  2,  5.5),
          new THREE.Vector3( 0,  0,  9),
        ],
        false, 'catmullrom', 0.4,
      );

      // Post-processing
      let composer: import('three/examples/jsm/postprocessing/EffectComposer.js').EffectComposer | null = null;
      if (USE_BLOOM) {
        composer = new EffectComposer(renderer);
        composer.setPixelRatio(Math.min(devicePixelRatio, PIXEL_CAP));
        composer.setSize(innerWidth, innerHeight);
        composer.addPass(new RenderPass(scene, camera));
        composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.7, 0.78));
      }

      // Scroll-driven state via GSAP timeline scrub
      // @ts-expect-error - registerPlugin type signature varies between bundle entrypoints
      gsap.registerPlugin(ScrollTrigger);
      const state = { progress: 0, coreScale: 1 };
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: 'body',
          start: 'top top',
          end: 'bottom top',
          scrub: 1.2,
          onUpdate: (self) => { state.progress = self.progress; },
        },
      });
      tl.to(state, { coreScale: 1.25, ease: 'power2.inOut' }, 0)
        .to(state, { coreScale: 0.9,  ease: 'power2.inOut' }, 1);

      // Lenis driving native scroll smoothing
      const lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        smoothTouch: false,
      });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.lagSmoothing(0);

      // Pointer parallax
      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const onPointer = (e: PointerEvent) => {
        pointer.tx = (e.clientX / innerWidth) * 2 - 1;
        pointer.ty = (e.clientY / innerHeight) * 2 - 1;
      };
      addEventListener('pointermove', onPointer, { passive: true });

      // Resize
      let resizeRaf = 0;
      const onResize = () => {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          camera.aspect = innerWidth / innerHeight;
          camera.updateProjectionMatrix();
          renderer.setPixelRatio(Math.min(devicePixelRatio, PIXEL_CAP));
          renderer.setSize(innerWidth, innerHeight);
          composer?.setSize(innerWidth, innerHeight);
          ScrollTrigger.refresh();
        });
      };
      addEventListener('resize', onResize, { passive: true });

      // Background tab pause
      let running = true;
      const onVis = () => {
        running = !document.hidden;
        if (running) requestAnimationFrame(loop);
      };
      document.addEventListener('visibilitychange', onVis);

      // Single shared rAF loop
      const lookTarget = new THREE.Vector3();
      const camPos = new THREE.Vector3();
      const clock = new THREE.Clock();

      function loop(time: number) {
        if (!running || disposed) return;
        lenis.raf(time);
        const dt = clock.getDelta();
        const t = state.progress;

        cameraPath.getPointAt(t, camPos);
        cameraPath.getPointAt(Math.min(t + 0.05, 1), lookTarget);

        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;
        camPos.x += pointer.x * 0.35;
        camPos.y += -pointer.y * 0.25;

        camera.position.copy(camPos);
        camera.lookAt(lookTarget);

        coreGroup.scale.setScalar(state.coreScale);
        coreGroup.rotation.y += dt * 0.20;
        coreGroup.rotation.x  = Math.sin(time * 0.0003) * 0.18;
        particles.rotation.y += dt * 0.025;
        particles.rotation.x += dt * 0.012;

        if (composer) composer.render();
        else renderer.render(scene, camera);

        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
      requestAnimationFrame(() => ScrollTrigger.refresh());

      cleanup = () => {
        disposed = true;
        removeEventListener('pointermove', onPointer);
        removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        ScrollTrigger.killAll();
        lenis.destroy();
        scene.traverse((obj) => {
          const o = obj as THREE.Mesh & { isMesh?: boolean };
          if (o.isMesh) {
            o.geometry?.dispose();
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => m && (m as THREE.Material).dispose());
          }
        });
        composer?.dispose();
        renderer.dispose();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [posterUrl]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Cinematic 3D scene: an iridescent metallic core in a saffron and coral particle field"
      role="img"
    />
  );
}

function buildPosterImg(src: string): HTMLImageElement {
  const img = document.createElement('img');
  img.src = src;
  img.alt = 'Cinematic preview of the Satija hero scene';
  img.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;opacity:1';
  return img;
}
