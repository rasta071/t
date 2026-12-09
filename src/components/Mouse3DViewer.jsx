import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Mouse3DViewer({ profile = 'ergonomic', zoom = 4.2, autoRotate = true }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const scene = new THREE.Scene();
    const width = Math.max(el.clientWidth, 1);
    const height = Math.max(el.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 1.55, zoom);
    camera.lookAt(0, 0.05, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    el.replaceChildren(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 2.15));
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x42cc82, 18, 12);
    rimLight.position.set(-3, 1.5, -2);
    scene.add(rimLight);

    const attackShark = profile === 'attack_shark_x3';
    const group = new THREE.Group();
    const shellMaterial = new THREE.MeshPhysicalMaterial({
      color: attackShark ? 0xe9edf0 : profile === 'pro_light' ? 0x475569 : 0x172033,
      roughness: 0.3, metalness: attackShark ? 0.08 : 0.28,
      clearcoat: 0.9, clearcoatRoughness: 0.2,
    });

    // Stylized X3-like low-profile symmetric shell; illustrative, not manufacturer CAD.
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), shellMaterial);
    shell.scale.set(attackShark ? 0.73 : 0.76, attackShark ? 0.38 : 0.48, attackShark ? 1.14 : 1.18);
    shell.position.y = 0.02;
    group.add(shell);

    const topMaterial = new THREE.MeshStandardMaterial({
      color: attackShark ? 0xf8fafc : 0x263449, roughness: 0.36, metalness: 0.18,
    });
    const leftButton = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), topMaterial);
    leftButton.scale.set(0.34, 0.12, 0.62);
    leftButton.position.set(-0.29, attackShark ? 0.31 : 0.39, -0.34);
    group.add(leftButton);
    const rightButton = leftButton.clone();
    rightButton.position.x = 0.29;
    group.add(rightButton);

    const seamMaterial = new THREE.MeshStandardMaterial({ color: 0x05080d, roughness: 0.6 });
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.025, 0.84), seamMaterial);
    seam.position.set(0, attackShark ? 0.39 : 0.48, -0.28);
    group.add(seam);

    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: attackShark ? 0x1f2937 : 0x38bdf8, metalness: 0.7, roughness: 0.25 }),
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, attackShark ? 0.37 : 0.46, 0.16);
    group.add(wheel);

    const sideButtonMaterial = new THREE.MeshStandardMaterial({
      color: attackShark ? 0xf8fafc : 0x64748b, metalness: 0.35, roughness: 0.28,
    });
    for (const z of [-0.28, 0.02]) {
      const sideButton = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), sideButtonMaterial);
      sideButton.scale.set(0.22, 0.10, 1.35);
      sideButton.position.set(-0.72, 0.12, z);
      group.add(sideButton);
    }

    const base = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.MeshStandardMaterial({ color: 0x080c13, roughness: 0.62, metalness: 0.18 }),
    );
    base.scale.set(0.72, 0.12, 1.12);
    base.position.y = -0.34;
    group.add(base);

    group.rotation.x = -0.12;
    scene.add(group);

    let dragging = false;
    let previousX = 0;
    let previousY = 0;
    const onDown = (event) => { dragging = true; previousX = event.clientX; previousY = event.clientY; renderer.domElement.setPointerCapture?.(event.pointerId); };
    const onMove = (event) => {
      if (!dragging) return;
      group.rotation.y += (event.clientX - previousX) * 0.009;
      group.rotation.x = THREE.MathUtils.clamp(group.rotation.x + (event.clientY - previousY) * 0.007, -0.8, 0.8);
      previousX = event.clientX; previousY = event.clientY;
    };
    const onUp = () => { dragging = false; };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(el.clientWidth, 1);
      const h = Math.max(el.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(el);

    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (autoRotate && !dragging) group.rotation.y += 0.004;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [profile, zoom, autoRotate]);

  return <div ref={containerRef} style={{
    width: '100%', height: 390, minHeight: 320, borderRadius: 12,
    overflow: 'hidden', cursor: 'grab', background: 'radial-gradient(ellipse at center, rgba(34,197,94,.12), transparent 68%)',
  }} />;
}
