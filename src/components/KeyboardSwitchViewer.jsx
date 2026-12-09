import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function KeyboardSwitchViewer({ magnetic = true }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(2.65, 2.35, 3.5);
    camera.lookAt(0, 0.3, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    mount.replaceChildren(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x17202a, 2.1));
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);
    const rim = new THREE.PointLight(magnetic ? 0x38bdf8 : 0x22c55e, 18, 9);
    rim.position.set(-2, 2, -2);
    scene.add(rim);

    const group = new THREE.Group();
    const housing = new THREE.MeshPhysicalMaterial({
      color: 0xdce4eb, roughness: 0.25, metalness: 0.18,
      transparent: true, opacity: 0.72, clearcoat: 0.8,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x17212d, roughness: 0.42, metalness: 0.22 });
    const accent = new THREE.MeshStandardMaterial({
      color: magnetic ? 0x38bdf8 : 0x22c55e, roughness: 0.25, metalness: 0.25,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: magnetic ? 0x7dd3fc : 0xcbd5e1, roughness: 0.3 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.2, 1.18), dark);
    base.position.y = -0.12;
    group.add(base);

    const lowerHousing = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.46, 0.96), housing);
    lowerHousing.position.y = 0.18;
    group.add(lowerHousing);

    const upperHousing = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.8), housing);
    upperHousing.position.y = 0.5;
    group.add(upperHousing);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.55, 0.34), stemMat);
    stem.position.y = 0.74;
    group.add(stem);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.18), accent);
    cross.position.y = 1.0;
    group.add(cross);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.62), accent);
    crossBar.position.y = 1.0;
    group.add(crossBar);

    const keycap = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.26, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.05 }),
    );
    keycap.position.y = 1.34;
    group.add(keycap);

    const springPoints = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const angle = t * Math.PI * 10;
      const radius = 0.13 + t * 0.04;
      springPoints.push(new THREE.Vector3(
        Math.cos(angle) * radius,
        0.28 + t * 0.48,
        Math.sin(angle) * radius,
      ));
    }
    const springCurve = new THREE.CatmullRomCurve3(springPoints);
    const spring = new THREE.Mesh(
      new THREE.TubeGeometry(springCurve, 100, 0.018, 6, false),
      new THREE.MeshStandardMaterial({ color: 0xaeb9c5, metalness: 0.82, roughness: 0.28 }),
    );
    group.add(spring);

    group.rotation.x = -0.12;
    scene.add(group);

    let dragging = false;
    let previousX = 0;
    const down = (event) => {
      dragging = true;
      previousX = event.clientX;
      renderer.domElement.setPointerCapture?.(event.pointerId);
    };
    const move = (event) => {
      if (!dragging) return;
      group.rotation.y += (event.clientX - previousX) * 0.008;
      previousX = event.clientX;
    };
    const up = () => { dragging = false; };
    renderer.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);

    const resize = () => {
      const width = Math.max(mount.clientWidth, 1);
      const height = Math.max(mount.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      if (!dragging) group.rotation.y += 0.003;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const mats = Array.isArray(object.material) ? object.material : [object.material];
          mats.forEach((mat) => mat.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [magnetic]);

  return <div className="keyboard-switch-viewer" ref={mountRef} aria-label="Pré-visualização 3D ilustrativa de um switch de teclado" />;
}
