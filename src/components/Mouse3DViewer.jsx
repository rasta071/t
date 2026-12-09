import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function createShellGeometry() {
  const profile = [
    [-2.05, 0.16, 0.20, 0.24],
    [-1.78, 0.55, 0.38, 0.28],
    [-1.22, 0.82, 0.48, 0.30],
    [-0.45, 0.88, 0.52, 0.31],
    [0.40, 0.80, 0.50, 0.30],
    [1.12, 0.67, 0.44, 0.28],
    [1.70, 0.52, 0.37, 0.25],
    [2.02, 0.34, 0.26, 0.22],
  ];
  const radialSegments = 48;
  const positions = [];
  const indices = [];

  for (const [z, rx, ry, centerY] of profile) {
    for (let segment = 0; segment <= radialSegments; segment += 1) {
      const angle = (segment / radialSegments) * Math.PI * 2;
      positions.push(
        Math.cos(angle) * rx,
        centerY + Math.sin(angle) * ry,
        z,
      );
    }
  }

  for (let ring = 0; ring < profile.length - 1; ring += 1) {
    for (let segment = 0; segment < radialSegments; segment += 1) {
      const a = ring * (radialSegments + 1) + segment;
      const b = a + radialSegments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addPart(assembly, name, position, explodeOffset) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...position);
  group.userData.restPosition = group.position.clone();
  group.userData.explodeOffset = new THREE.Vector3(...explodeOffset);
  assembly.add(group);
  return group;
}

function createMouseAssembly(scene) {
  const assembly = new THREE.Group();
  assembly.rotation.x = -0.08;
  scene.add(assembly);

  const shell = addPart(assembly, 'Tampa superior', [0, 0, 0], [0, 1.25, 0]);
  const shellMesh = new THREE.Mesh(
    createShellGeometry(),
    new THREE.MeshStandardMaterial({
      color: 0x222a33,
      roughness: 0.32,
      metalness: 0.22,
      side: THREE.DoubleSide,
    }),
  );
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shell.add(shellMesh);

  const buttons = addPart(assembly, 'Botões principais', [0, 0, 0], [0, 1.75, 0.05]);
  const buttonMaterial = new THREE.MeshStandardMaterial({ color: 0x303a46, roughness: 0.28, metalness: 0.16 });
  for (const side of [-1, 1]) {
    const button = new THREE.Mesh(
      new RoundedBoxGeometry(0.70, 0.095, 1.08, 5, 0.10),
      buttonMaterial,
    );
    button.position.set(side * 0.36, 0.78, 1.02);
    button.rotation.x = -0.025;
    button.castShadow = true;
    buttons.add(button);
  }

  const wheel = addPart(assembly, 'Scroll wheel', [0, 0, 0], [0, 1.65, 0.15]);
  const wheelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.43, 32),
    new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.88 }),
  );
  wheelMesh.rotation.z = Math.PI / 2;
  wheelMesh.position.set(0, 0.88, 0.28);
  wheelMesh.castShadow = true;
  wheel.add(wheelMesh);
  for (let i = -3; i <= 3; i += 1) {
    const ridge = new THREE.Mesh(
      new THREE.TorusGeometry(0.174, 0.012, 5, 28),
      new THREE.MeshStandardMaterial({ color: 0x65717c, roughness: 0.9 }),
    );
    ridge.rotation.y = Math.PI / 2;
    ridge.position.set(0, 0.88, 0.28 + i * 0.045);
    wheel.add(ridge);
  }

  const sideButtons = addPart(assembly, 'Botões laterais', [-0.01, 0, 0], [-0.85, 0.55, 0.20]);
  for (const z of [0.74, 0.35]) {
    const sideButton = new THREE.Mesh(
      new RoundedBoxGeometry(0.13, 0.15, 0.31, 4, 0.045),
      new THREE.MeshStandardMaterial({ color: 0x546474, metalness: 0.2, roughness: 0.34 }),
    );
    sideButton.position.set(-0.84, 0.48, z);
    sideButton.castShadow = true;
    sideButtons.add(sideButton);
  }

  const pcb = addPart(assembly, 'Placa eletrônica', [0, 0.05, 0], [0, -0.72, 0]);
  const board = new THREE.Mesh(
    new RoundedBoxGeometry(1.22, 0.10, 2.38, 4, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x17684b, roughness: 0.68, metalness: 0.08 }),
  );
  board.position.y = 0.19;
  board.castShadow = true;
  pcb.add(board);
  const chip = new THREE.Mesh(
    new RoundedBoxGeometry(0.48, 0.10, 0.52, 3, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x131a20, roughness: 0.48 }),
  );
  chip.position.set(0.08, 0.31, -0.28);
  pcb.add(chip);

  const sensor = addPart(assembly, 'Sensor óptico', [0, 0, 0], [0, -1.0, -0.25]);
  const sensorFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.15, 32),
    new THREE.MeshStandardMaterial({ color: 0x151b22, metalness: 0.3, roughness: 0.4 }),
  );
  sensorFrame.position.set(0, -0.04, -0.70);
  sensor.add(sensorFrame);
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 24, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x3bb6d5, roughness: 0.12, metalness: 0.12, transmission: 0.15 }),
  );
  lens.position.set(0, -0.13, -0.70);
  sensor.add(lens);

  const base = addPart(assembly, 'Chassi inferior', [0, -0.04, 0], [0, -1.18, 0]);
  const baseMesh = new THREE.Mesh(
    new RoundedBoxGeometry(1.65, 0.16, 3.76, 6, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.52, metalness: 0.28 }),
  );
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  base.add(baseMesh);

  const feet = addPart(assembly, 'Skates de PTFE', [0, 0, 0], [0, -1.55, 0]);
  const footMaterial = new THREE.MeshStandardMaterial({ color: 0x9aa7b2, roughness: 0.82 });
  for (const [x, z, width, depth] of [
    [-0.48, 1.45, 0.58, 0.22],
    [0.48, 1.45, 0.58, 0.22],
    [0, -1.45, 0.78, 0.24],
  ]) {
    const foot = new THREE.Mesh(
      new RoundedBoxGeometry(width, 0.045, depth, 4, 0.06),
      footMaterial,
    );
    foot.position.set(x, -0.13, z);
    feet.add(foot);
  }

  const screws = addPart(assembly, 'Parafusos', [0, 0, 0], [0, -1.38, 0]);
  const screwMaterial = new THREE.MeshStandardMaterial({ color: 0x87939d, metalness: 0.8, roughness: 0.3 });
  for (const [x, z] of [[-0.58, 1.38], [0.58, 1.38], [-0.58, -1.34], [0.58, -1.34]]) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16), screwMaterial);
    screw.position.set(x, -0.15, z);
    screws.add(screw);
  }

  return { assembly, parts: assembly.children };
}

export default function Mouse3DViewer({ autoRotate = true, height = 410, compact = false }) {
  const hostRef = useRef(null);
  const [exploded, setExploded] = useState(false);
  const explodedRef = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => { explodedRef.current = exploded; }, [exploded]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer;
    let frameId = 0;
    let resizeObserver;
    let controls;
    let parts = [];

    try {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0d1218);
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
      camera.position.set(4.3, 3.2, 6.0);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.setAttribute('aria-label', 'Modelo tridimensional interativo de mouse');
      host.replaceChildren(renderer.domElement);

      scene.add(new THREE.HemisphereLight(0xdcecff, 0x18212a, 2.0));
      const keyLight = new THREE.DirectionalLight(0xffffff, 3.1);
      keyLight.position.set(4, 7, 5);
      keyLight.castShadow = true;
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x4c9fc2, 1.7);
      rimLight.position.set(-5, 3, -4);
      scene.add(rimLight);

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(5.5, 72),
        new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.95, metalness: 0.02 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -1.0;
      floor.receiveShadow = true;
      scene.add(floor);

      const grid = new THREE.GridHelper(8, 32, 0x243544, 0x1a2732);
      grid.position.y = -0.985;
      grid.material.transparent = true;
      grid.material.opacity = 0.28;
      scene.add(grid);

      const model = createMouseAssembly(scene);
      parts = model.parts;
      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0.20, 0);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.minDistance = 4.0;
      controls.maxDistance = 12;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 1.0;
      controls.update();

      const resize = () => {
        const width = Math.max(host.clientWidth, 1);
        const currentHeight = Math.max(host.clientHeight, 1);
        camera.aspect = width / currentHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(width, currentHeight, false);
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);
      resize();

      const animate = () => {
        frameId = window.requestAnimationFrame(animate);
        const amount = explodedRef.current ? 1 : 0;
        for (const part of parts) {
          const rest = part.userData.restPosition;
          const offset = part.userData.explodeOffset;
          const target = rest.clone().addScaledVector(offset, amount);
          part.position.lerp(target, 0.11);
        }
        controls.update();
        renderer.render(scene, camera);
      };
      animate();
      setError('');
    } catch (initializationError) {
      setError(initializationError?.message || 'Este computador não conseguiu iniciar o visualizador 3D.');
    }

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      controls?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
      host.replaceChildren();
    };
  }, [autoRotate]);

  const boxStyle = {
    width: '100%',
    height,
    minHeight: compact ? 210 : 300,
    borderRadius: 12,
    overflow: 'hidden',
    background: '#0d1218',
    border: '1px solid var(--border-subtle)',
  };

  return (
    <div className={compact ? 'j4n-mouse-3d compact' : 'j4n-mouse-3d'}>
      <div ref={hostRef} style={boxStyle} />
      {error && <p role="status" style={{ color: '#fda4af', fontSize: 12 }}>{error}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" onClick={() => setExploded((value) => !value)} aria-pressed={exploded}>
            {exploded ? 'Reagrupar peças' : 'Explodir peças'}
          </button>
          <button type="button" className="btn-secondary" onClick={() => setExploded(false)}>
            Montar mouse
          </button>
        </div>
        <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>
          Arraste para girar • scroll para aproximar
        </span>
      </div>
      {!compact && (
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 10 }}>
          {['Tampa superior', 'Botões', 'Scroll wheel', 'Placa eletrônica', 'Sensor', 'Chassi', 'Skates', 'Parafusos'].map((part) => (
            <span key={part} style={{ padding: '5px 8px', borderRadius: 6, background: 'var(--surface-elevated)', color: 'var(--text-secondary)', fontSize: 10 }}>
              {part}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
