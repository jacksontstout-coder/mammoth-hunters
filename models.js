const LowPoly = {
  mat(color, flat = true, emissive = 0x000000) {
    return new THREE.MeshLambertMaterial({ color, flatShading: flat, emissive });
  },

  box(w, h, d, color, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  },

  cone(r, h, seg, color, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), this.mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  },

  sphere(r, color, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), this.mat(color));
    m.position.set(x, y, z);
    return m;
  },

  buildHunter() {
    const g = new THREE.Group();
    const skin = 0xf4c430;
    const loin = 0x6d4c41;
    g.add(this.box(0.55, 0.75, 0.35, skin, 0, 1.05, 0));
    g.add(this.box(0.58, 0.25, 0.38, loin, 0, 0.72, 0));
    g.add(this.box(0.45, 0.45, 0.45, skin, 0, 1.72, 0));
    g.add(this.box(0.48, 0.16, 0.48, 0x3e2723, 0, 1.94, 0));
    g.add(this.box(0.18, 0.55, 0.18, skin, -0.16, 0.32, 0));
    g.add(this.box(0.18, 0.55, 0.18, skin, 0.16, 0.32, 0));
    const armR = this.box(0.16, 0.58, 0.16, skin, 0.4, 1.2, 0.15);
    armR.rotation.x = -0.6;
    g.add(armR);
    g.add(this.box(0.16, 0.55, 0.16, skin, -0.4, 1.05, 0));
    return g;
  },

  buildCampfire() {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const log = this.box(0.18, 0.18, 1.1, 0x4e342e, Math.cos(a) * 0.25, 0.12, Math.sin(a) * 0.25);
      log.rotation.y = a;
      log.rotation.z = 0.25;
      g.add(log);
    }
    const f1 = this.cone(0.38, 0.9, 6, 0xff5722, 0, 0.55, 0);
    const f2 = this.cone(0.24, 0.65, 5, 0xffeb3b, 0.05, 0.5, 0.05);
    g.add(f1, f2);
    g.userData.flames = [f1, f2];
    return g;
  },

  buildWeaponMesh(weaponId) {
    const g = new THREE.Group();
    if (weaponId === 'spear' || weaponId === 'poison' || weaponId === 'ice') {
      const shaftCol = weaponId === 'poison' ? 0x2e7d32 : weaponId === 'ice' ? 0x4fc3f7 : 0x8d6e63;
      const tipCol = weaponId === 'poison' ? 0x76ff03 : weaponId === 'ice' ? 0xe1f5fe : 0xd7ccc8;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.2, 6), this.mat(shaftCol));
      shaft.rotation.x = Math.PI / 2;
      const tip = this.cone(0.12, 0.45, 4, tipCol, 0, 0, -1.25);
      tip.rotation.x = -Math.PI / 2;
      g.add(shaft, tip);
    } else if (weaponId === 'bomb') {
      g.add(this.sphere(0.35, 0x212121));
      g.add(this.box(0.08, 0.2, 0.08, 0xff9800, 0, 0.4, 0));
    } else if (weaponId === 'fireball') {
      g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), this.mat(0xff3d00, true, 0xff6d00)));
    } else if (weaponId === 'hammer') {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), this.mat(0x6d4c41));
      h.rotation.x = Math.PI / 2;
      const head = this.box(0.65, 0.36, 0.36, 0x78909c, 0, 0, -0.75);
      g.add(h, head);
    } else if (weaponId === 'broadsword' || weaponId === 'holysword') {
      const bladeCol = weaponId === 'holysword' ? 0xfff59d : 0xb0bec5;
      const em = weaponId === 'holysword' ? 0xffd54f : 0x000000;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 1.8), this.mat(bladeCol, true, em));
      blade.position.z = -0.5;
      const guard = this.box(0.55, 0.1, 0.12, 0xffb300, 0, 0, 0.35);
      const hilt = this.box(0.08, 0.08, 0.4, 0x4e342e, 0, 0, 0.6);
      g.add(blade, guard, hilt);
    } else if (weaponId === 'water') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.1, 6, 12), this.mat(0x00e5ff, true, 0x0091ea));
      g.add(ring);
    } else if (weaponId === 'blackhole') {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), this.mat(0x000000));
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 16), this.mat(0xd500f9, true, 0xaa00ff));
      g.add(core, halo);
    }
    return g;
  },
  buildAnimal(spec) {
    const group = new THREE.Group();
    const s = spec.scale;
    const c = spec.color;
    let headMesh;

    if (spec.body === 'quad' || spec.body === 'mammoth') {
      const torso = this.box(1.1 * s, 0.9 * s, 1.8 * s, c, 0, 1.0 * s, 0);
      headMesh = this.box(0.75 * s, 0.75 * s, 0.8 * s, c, 0, 1.25 * s, 1.15 * s);
      group.add(torso, headMesh);
      [[-0.35, -0.55], [0.35, -0.55], [-0.35, 0.55], [0.35, 0.55]].forEach(([lx, lz]) => {
        group.add(this.box(0.26 * s, 0.7 * s, 0.26 * s, c, lx * s, 0.35 * s, lz * s));
      });
      if (spec.body === 'mammoth') {
        const trunk = this.box(0.25 * s, 1.1 * s, 0.25 * s, c, 0, 0.8 * s, 1.65 * s);
        trunk.rotation.x = -0.35;
        const tuskL = this.cone(0.1 * s, 1.2 * s, 5, 0xfff8e1, -0.32 * s, 0.95 * s, 1.75 * s);
        const tuskR = this.cone(0.1 * s, 1.2 * s, 5, 0xfff8e1, 0.32 * s, 0.95 * s, 1.75 * s);
        tuskL.rotation.x = 1.1;
        tuskR.rotation.x = 1.1;
        group.add(trunk, tuskL, tuskR);
      }
    } else if (spec.body === 'ape') {
      const torso = this.box(1.2 * s, 1.3 * s, 0.9 * s, c, 0, 1.2 * s, 0);
      headMesh = this.box(0.7 * s, 0.7 * s, 0.7 * s, c, 0, 2.1 * s, 0.2 * s);
      const armL = this.box(0.32 * s, 1.3 * s, 0.32 * s, c, -0.8 * s, 1.0 * s, 0.2 * s);
      const armR = this.box(0.32 * s, 1.3 * s, 0.32 * s, c, 0.8 * s, 1.0 * s, 0.2 * s);
      group.add(torso, headMesh, armL, armR);
      group.add(this.box(0.35 * s, 0.7 * s, 0.35 * s, c, -0.35 * s, 0.35 * s, 0));
      group.add(this.box(0.35 * s, 0.7 * s, 0.35 * s, c, 0.35 * s, 0.35 * s, 0));
    } else if (spec.body === 'fish' || spec.body === 'shark' || spec.body === 'whale') {
      const len = spec.body === 'whale' ? 3.2 : 2.3;
      const body = this.box(0.85 * s, 0.85 * s, len * s, c, 0, 1.2 * s, 0);
      headMesh = this.cone(0.55 * s, 0.9 * s, 5, c, 0, 1.2 * s, (len * 0.5 + 0.4) * s);
      headMesh.rotation.x = Math.PI / 2;
      const tail = this.cone(0.5 * s, 0.7 * s, 4, c, 0, 1.2 * s, -(len * 0.5 + 0.3) * s);
      tail.rotation.x = -Math.PI / 2;
      group.add(body, headMesh, tail);
      if (spec.body === 'shark') {
        group.add(this.cone(0.25 * s, 0.75 * s, 4, c, 0, 1.85 * s, 0));
      }
    } else if (spec.body === 'theropod' || spec.body === 'sauropod' || spec.body === 'dragon') {
      const torso = this.box(1.1 * s, 1.0 * s, 1.8 * s, c, 0, 1.3 * s, 0);
      const tail = this.cone(0.45 * s, 1.8 * s, 5, c, 0, 1.3 * s, -1.6 * s);
      tail.rotation.x = -Math.PI / 2;
      const neckY = spec.body === 'sauropod' ? 2.5 : 1.95;
      const neckZ = spec.body === 'sauropod' ? 1.0 : 1.1;
      headMesh = this.box(0.65 * s, 0.6 * s, 0.95 * s, c, 0, neckY * s, neckZ * s);
      group.add(torso, tail, headMesh);
      group.add(this.box(0.32 * s, 0.9 * s, 0.32 * s, c, -0.35 * s, 0.45 * s, 0));
      group.add(this.box(0.32 * s, 0.9 * s, 0.32 * s, c, 0.35 * s, 0.45 * s, 0));
      if (spec.body === 'dragon') {
        group.add(this.box(2.6 * s, 0.12 * s, 1.1 * s, 0xff6d00, -1.7 * s, 1.8 * s, 0));
        group.add(this.box(2.6 * s, 0.12 * s, 1.1 * s, 0xff6d00, 1.7 * s, 1.8 * s, 0));
      }
    } else {
      const body = this.box(1.0 * s, 0.65 * s, 1.4 * s, c, 0, 0.9 * s, 0);
      headMesh = this.sphere(0.45 * s, c, 0, 1.1 * s, 0.85 * s);
      group.add(body, headMesh);
      if (spec.body === 'bird' || spec.body === 'ray') {
        group.add(this.box(2.2 * s, 0.1 * s, 0.7 * s, c, 0, 1.0 * s, 0));
      }
    }

    headMesh.userData.isHead = true;
    group.userData.headMesh = headMesh;
    return group;
  },
  buildWorld(envGroup, mapData) {
    while (envGroup.children.length) envGroup.remove(envGroup.children[0]);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      this.mat(mapData.groundColor)
    );
    ground.rotation.x = -Math.PI / 2;
    envGroup.add(ground);

    const t = mapData.theme;

    if (t === 'plains') {
      for (let i = 0; i < 38; i++) {
        const x = (Math.random() - 0.5) * 160;
        const z = -15 - Math.random() * 110;
        if (Math.abs(x) < 12 && z > -35) continue;
        const trunk = this.box(0.7, 2.6, 0.7, 0x6d4c41, x, 1.3, z);
        const leaves = this.cone(2.2, 4.2, 6, 0x2e7d32, x, 4.2, z);
        envGroup.add(trunk, leaves);
      }
      for (let i = 0; i < 20; i++) {
        envGroup.add(this.sphere(1.2 + Math.random() * 1.5, 0x90a4ae, (Math.random() - 0.5) * 140, 0.6, -20 - Math.random() * 100));
      }
    } else if (t === 'city') {
      const road = this.box(26, 0.1, 200, 0x263238, 0, 0.05, -70);
      envGroup.add(road);
      for (let z = -10; z > -140; z -= 12) {
        envGroup.add(this.box(0.5, 0.14, 5, 0xffeb3b, 0, 0.08, z));
      }
      const bColors = [0x546e7a, 0x78909c, 0x455a64, 0x8d6e63, 0x5c6bc0];
      for (let side of [-1, 1]) {
        for (let z = -18; z > -130; z -= 22) {
          const h = 16 + Math.random() * 24;
          const col = bColors[Math.floor(Math.random() * bColors.length)];
          envGroup.add(this.box(14, h, 14, col, side * 24, h / 2, z));
        }
      }
    } else if (t === 'ocean') {
      for (let i = 0; i < 4; i++) {
        const ship = new THREE.Group();
        const sx = (i % 2 === 0 ? -1 : 1) * (18 + i * 9);
        const sz = -35 - i * 22;
        const hull = this.box(7, 4.5, 18, 0x5d4037, 0, 2, 0);
        const mast = this.box(0.6, 12, 0.6, 0x4e342e, 0, 7, 1);
        const sail = this.box(5.5, 4, 0.2, 0xd7ccc8, 0, 8.5, 1.2);
        ship.add(hull, mast, sail);
        ship.position.set(sx, 0, sz);
        ship.rotation.set(0.18, 0.6 + i, 0.28);
        envGroup.add(ship);
      }
      for (let i = 0; i < 30; i++) {
        envGroup.add(this.cone(1.4, 3.5, 5, 0xff7043, (Math.random() - 0.5) * 140, 1.5, -18 - Math.random() * 105));
      }
    } else if (t === 'dinosaurs') {
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI - Math.PI;
        const dist = 105 + Math.random() * 25;
        const mh = 22 + Math.random() * 18;
        envGroup.add(this.cone(22, mh, 5, 0xbcaaa4, Math.cos(angle) * dist, mh / 2, Math.sin(angle) * dist - 15));
      }
      for (let i = 0; i < 22; i++) {
        const rx = (Math.random() - 0.5) * 140;
        const rz = -22 - Math.random() * 95;
        envGroup.add(this.sphere(1.8 + Math.random() * 2.2, 0xa1887f, rx, 1.0, rz));
        if (i % 2 === 0) {
          envGroup.add(this.box(0.8, 4.5, 0.8, 0x6d4c41, rx + 4, 2.2, rz + 2));
          envGroup.add(this.cone(2.6, 2.5, 6, 0x558b2f, rx + 4, 5.2, rz + 2));
        }
      }
    } else if (t === 'ancient_ocean') {
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const mh = 24 + Math.random() * 18;
        envGroup.add(this.cone(18, mh, 5, 0x1b263b, side * (45 + Math.random() * 35), mh / 2, -20 - i * 8));
      }
      for (let r = 0; r < 7; r++) {
        const rz = -32 - r * 9;
        const ribL = new THREE.Mesh(new THREE.TorusGeometry(14, 0.85, 5, 10, Math.PI * 0.85), this.mat(0xe0e0e0));
        ribL.position.set(0, 1.5, rz);
        ribL.rotation.z = 0.22;
        envGroup.add(ribL);
      }
    } else if (t === 'fantasy') {
      const plateau = this.box(95, 30, 120, 0x16161d, 0, -15, -55);
      const lavaGlow = this.box(240, 1, 240, 0xaa00ff, 0, -32, -60);
      envGroup.add(plateau, lavaGlow);
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const mh = 26 + Math.random() * 20;
        envGroup.add(this.cone(16, mh, 5, 0x241638, side * 56, mh / 2 - 8, -15 - i * 8));
      }
    }
  }
};
