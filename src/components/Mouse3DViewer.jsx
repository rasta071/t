import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Mouse3DViewer({ profile = 'ergonomic', zoom = 4.2, autoRotate = true }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / Math.max(el.clientHeight, 1), 0.1, 100);
    camera.position.set(0, 1.8, zoom);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0x94a3b8, 1.1);
    const dirLight = new THREE.DirectionalLight(0x38bdf8, 2.2);
    dirLight.position.set(3, 5, 4);
    scene.add(ambient, dirLight);

    const group = new THREE.Group();
    const bodyColor = profile === 'pro_light' ? 0x1e293b : 0x0f172a;
    const shellGeo = new THREE.BoxGeometry(1.4, 0.65, 2.5);
    const shellMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.35,
      metalness: 0.75,
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    group.add(shell);

    const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.25, 20);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.25 });
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.position.set(0, 0.36, -0.5);
    group.add(wheel);

    scene.add(group);

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onDown = (e) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onMove = (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      group.rotation.y += dx * 0.01;
      group.rotation.x = Math.max(-0.8, Math.min(0.8, group.rotation.x + dy * 0.01));
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onUp = () => {
      isDragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (autoRotate && !isDragging) {
        group.rotation.y += 0.006;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    };
  }, [profile, zoom, autoRotate]);

  return <div ref={containerRef} style={{ width: '100%', height: 320, cursor: 'grab' }} />;
}
