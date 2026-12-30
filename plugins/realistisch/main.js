// Huisplanner plugin "Realistisch": photo textures for walls, floors and furniture, plus image-based lighting.
// Textures: Poly Haven, CC0 (see CREDITS.txt). Plugin API: see docs/PLUGINS.md in the Huisplanner repo.
export default function activate(api) {
  const { THREE } = api;

  // id: [Dutch name, English name, texture, tile size in metres, tint with the chosen colour?, roughness, relief, 'f' fabric / 'l' leather]
  const FLOOR = {
    eiken: ['Eiken parket', 'Oak parquet', 'wood_floor', 1.7, 0, 0.6],
    laminaat: ['Laminaat licht', 'Light laminate', 'laminate_floor_02', 1.7, 0, 0.55],
    laminaatdonker: ['Laminaat donker', 'Dark laminate', 'laminate_floor_03', 2.08, 0, 0.55],
    planken: ['Houten planken', 'Wooden planks', 'wood_planks', 1.5, 0, 0.7],
    grotetegels: ['Grote stenen tegels', 'Large stone tiles', 'large_floor_tiles_02', 3, 0, 0.5],
    tegels: ['Tegels diagonaal', 'Diagonal tiles', 'floor_tiles_06', 3, 0, 0.4],
    natuursteen: ['Natuursteen', 'Natural stone', 'marble_01', 1.5, 0, 0.45],
    beton: ['Betonvloer', 'Concrete floor', 'concrete_floor_02', 2, 0, 0.8],
    terrazzo: ['Terrazzo', 'Terrazzo', 'terrazzo_tiles', 2, 0, 0.4],
    tapijt: ['Tapijt (kamerkleur)', 'Carpet (room colour)', 'poly_wool_herringbone', 0.27, 1, 0.95],
  };
  const WALL = {
    verf: ['Geverfd', 'Painted', 'beige_wall_001', 3, 1, 0.85],
    stuc: ['Stucwerk', 'Plaster', 'white_plaster_02', 1, 1, 0.9],
    spachtel: ['Spachtelputz', 'Textured plaster', 'plastered_wall', 2, 1, 0.9],
    baksteen: ['Rode baksteen', 'Red brick', 'red_brick', 1.4, 0, 0.85],
    witbaksteen: ['Lichte baksteen', 'Light brick', 'plaster_brick_pattern', 2, 0, 0.85],
    betonwand: ['Beton', 'Concrete', 'concrete_wall_003', 3, 0, 0.85],
    lambrisering: ['Houten wand', 'Wood panelling', 'brown_planks_03', 1, 0, 0.7],
    wandtegels: ['Wandtegels', 'Wall tiles', 'interior_tiles', 1.9, 0, 0.3],
  };
  const FURN = {
    eik: ['Eikenhout', 'Oak', 'oak_veneer_01', 1.83, 0, 0.55],
    lichthout: ['Licht hout', 'Light wood', 'fine_grained_wood', 0.6, 0, 0.55],
    donkerhout: ['Donker hout', 'Dark wood', 'dark_wood', 2, 0, 0.5],
    noten: ['Notenhout', 'Walnut', 'rosewood_veneer1', 2.43, 0, 0.5],
    // fabrics: tile a bit larger than life and stronger relief, otherwise the weave is lost at furniture distance
    linnen: ['Linnen', 'Linen', 'rough_linen', 0.45, 1, 0.95, 1.8, 'f'],
    velours: ['Velours', 'Velvet', 'velour_velvet', 0.35, 1, 0.8, 1.2, 'f'],
    wol: ['Wol visgraat', 'Herringbone wool', 'poly_wool_herringbone', 0.45, 1, 0.95, 1.6, 'f'],
    teddy: ['Teddy (bouclé)', 'Teddy (bouclé)', 'curly_teddy_natural', 0.33, 1, 1, 1, 'f'],
    leer: ['Leer bruin', 'Brown leather', 'brown_leather', 0.4, 0, 0.45, 1.2, 'l'],
    leerkleur: ['Leer (eigen kleur)', 'Leather (own colour)', 'leather_white', 0.3, 1, 0.45, 1.5, 'l'],
    denim: ['Denim', 'Denim', 'denim_fabric', 0.35, 1, 0.9, 1, 'f'],
    steen: ['Composiet (grijs)', 'Composite (grey)', 'concrete_floor_02', 2, 0, 0.35],
    natuursteenblad: ['Natuursteen', 'Natural stone', 'marble_01', 1.5, 0, 0.35],
    lak: ['Gelakt (glad)', 'Lacquered (smooth)', null, 1, 1, 0.3],
    mat: ['Mat geverfd', 'Matt painted', null, 1, 1, 0.9],
  };
  const tr = {};
  for (const L of [FLOOR, WALL, FURN]) for (const v of Object.values(L)) tr[v[0]] = v[1];
  api.addTranslations({
    ...tr, Vloer: 'Floor', 'Muren in deze kamer': 'Walls in this room', Materiaal: 'Material', Automatisch: 'Automatic', 'Zoals overal': 'Same as everywhere',
    'Realistische weergave': 'Realistic rendering', Muren: 'Walls', Muurkleur: 'Wall colour', Belichting: 'Lighting',
    'Realistisch (met reflecties)': 'Realistic (with reflections)', Eenvoudig: 'Simple', 'Eigen kleur van het meubel': "Item's own colour",
  });
  const opts = L => Object.entries(L).map(([k, v]) => [k, v[0]]);

  // ---------- textures and materials ----------
  const loader = new THREE.TextureLoader(), texCache = {}, matCache = {};
  function tex(name, kind, size) {
    const k = name + kind;
    if (!texCache[k]) {
      const t = loader.load(api.asset(`tex/${name}_${kind}.jpg`));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / size, 1 / size); // UVs are in metres, so the texture shows at its real size
      t.anisotropy = 8;
      if (kind === 'diff') t.colorSpace = THREE.SRGBColorSpace;
      texCache[k] = t;
    }
    return texCache[k];
  }
  function make(def, color) {
    const [, , t, size, tint, rough, relief = 0.7, kind] = def;
    const base = { color: tint && color ? color : 0xffffff, roughness: rough, metalness: 0 };
    // sheen gives fabric its soft bright edges; white so the colour picker can keep changing only .color
    const m = kind === 'f' ? new THREE.MeshPhysicalMaterial({ ...base, sheen: t === 'velour_velvet' ? 0.6 : 0.3, sheenRoughness: 0.5, sheenColor: 0xffffff })
      : new THREE.MeshStandardMaterial(base);
    if (t) { m.map = tex(t, 'diff', size); m.normalMap = tex(t, 'nor', size); m.normalScale.set(relief, relief); }
    m.userData.soft = !!kind;
    return m;
  }
  const shared = (L, id, color) => (matCache[`${id}|${color}`] ||= make(L[id], color));

  // Box-projected UVs in metres: works for any shape and keeps textures continuous across rooms.
  function uvMetres(geo) {
    if (geo.userData.uvm) return;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const [u, v] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
      uv[i * 2] = u; uv[i * 2 + 1] = v;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.userData.uvm = true;
  }
  const inPoly = ([x, z], pts) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) r = !r; } return r; };
  const on = ctx => ctx.setting('on', true);
  const WET = /bad|toilet|wc|douche|bath|shower|wasruimte/i;

  // ---------- options shown in the app ----------
  api.projectOptions([
    { key: 'on', type: 'check', label: 'Realistische weergave', default: true },
    { key: 'wall', type: 'select', label: 'Muren', options: opts(WALL), default: 'verf' },
    { key: 'wallColor', type: 'color', label: 'Muurkleur', default: '#ebe7e0' },
    { key: 'light', type: 'select', label: 'Belichting', options: [['real', 'Realistisch (met reflecties)'], ['basic', 'Eenvoudig']], default: 'real' },
  ]);
  api.roomOptions(() => [
    { key: 'floor', label: 'Vloer', options: [['auto', 'Automatisch'], ...opts(FLOOR)], default: 'auto' },
    { key: 'walls', label: 'Muren in deze kamer', options: [['auto', 'Automatisch'], ['project', 'Zoals overal'], ...opts(WALL)], default: 'auto' },
  ]);
  api.itemOptions(it => (it.t.startsWith('m:') ? [] : [{ key: 'mat', label: 'Materiaal', options: [['auto', 'Automatisch'], ...opts(FURN)], default: 'auto' }]));

  // ---------- floors ----------
  function floorFor(room, ctx) {
    const o = ctx.get(room, 'floor', 'auto');
    if (o !== 'auto' && FLOOR[o]) return o;
    const n = room.name || '';
    return WET.test(n) ? 'tegels' : /keuken|kitchen/i.test(n) ? 'grotetegels' : /berging|storage|garage|schuur/i.test(n) ? 'beton' : /hal|gang|entree|hall/i.test(n) ? 'natuursteen' : 'eiken';
  }
  api.onRoom((mesh, room, ctx) => {
    if (!on(ctx)) return;
    const id = floorFor(room, ctx);
    mesh.material = shared(FLOOR, id, FLOOR[id][4] ? room.color : null);
    uvMetres(mesh.geometry);
  });

  // ---------- walls: each side gets the finish of the room it faces ----------
  function wallFor(room, ctx) {
    const o = room ? ctx.get(room, 'walls', 'auto') : 'project';
    if (WALL[o]) return o;
    if (o === 'auto' && room && WET.test(room.name || '')) return 'wandtegels';
    return WALL[ctx.setting('wall', 'verf')] ? ctx.setting('wall', 'verf') : 'verf';
  }
  api.onWall((g, w, ctx) => {
    if (!on(ctx)) return;
    const P = ctx.project, dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz) || 1;
    const nx = -dz / L, nz = dx / L, mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[1] + w.b[1]) / 2, off = w.th / 2 + 0.15;
    const roomAt = s => P.rooms.slice().reverse().find(r => inPoly([mx + nx * off * s, mz + nz * off * s], r.pts));
    const color = ctx.setting('wallColor', '#ebe7e0');
    const mat = id => shared(WALL, id, WALL[id][4] ? color : null);
    const fPlus = mat(wallFor(roomAt(1), ctx)), fMinus = mat(wallFor(roomAt(-1), ctx)), fEnd = mat(wallFor(null, ctx));
    g.traverse(o => {
      if (!o.isMesh) return;
      const one = !Array.isArray(o.material), mats = one ? Array(6).fill(o.material) : o.material, name = mats[0]?.name;
      if (one && name === 'frame') { o.material = shared(FURN, 'lak', '#f4f2ee'); return; }
      if (one && name === 'doorleaf') { o.material = shared(FURN, 'lak', '#efebe4'); return; }
      if (one && name === 'sill') { o.material = shared(FURN, 'steen'); uvMetres(o.geometry); return; }
      if (one && name === 'threshold') { o.material = shared(FURN, 'eik'); uvMetres(o.geometry); return; }
      if (o.geometry.type !== 'BoxGeometry' || !mats.some(m => m.name === 'wall')) return;
      o.material = mats.map((m, i) => (m.name !== 'wall' ? m : i === 4 ? fPlus : i === 5 ? fMinus : fEnd));
      uvMetres(o.geometry);
    });
  });

  // ---------- furniture ----------
  const SOFT = new Set(['Banken & fauteuils', 'Kleden & textiel']);
  const UPHOLSTERED = new Set(['stoelgest', 'armstoel', 'barkruk2', 'gamestoel', 'bureaustoel', 'eetbank', 'poefvk', 'voetenbank', 'kaptafel']);
  const BEDS = /^(bed|boxspring|futon|hemelbed|daybed|kinderbed|stapelbed|hoogslaper|ledikant)/;
  function autoMain(it, c) {
    const col = new THREE.Color(it.col || c.c), hsl = {}; col.getHSL(hsl);
    if (c.cat === 'Kleden & textiel') return /gordijn|plaid|kussen/.test(it.t) ? 'linnen' : 'wol';
    if (SOFT.has(c.cat) || UPHOLSTERED.has(it.t) || BEDS.test(it.t)) return it.t === 'chester' ? 'leer' : 'linnen';
    if (c.cat === 'Planten' || c.cat === 'Keukengerei' || c.cat === 'Tv & elektronica' || c.cat === 'Verlichting' || c.cat === 'Wanddecoratie') return null;
    const chroma = Math.max(col.r, col.g, col.b) - Math.min(col.r, col.g, col.b);
    const woody = chroma > 0.12 && hsl.h > 0.04 && hsl.h < 0.15 && hsl.l < 0.8; // cream/white = painted, not wood
    if (woody) return hsl.l > 0.58 ? 'lichthout' : hsl.l > 0.38 ? 'eik' : 'donkerhout';
    if (c.cat === 'Stoelen & krukken') return 'leerkleur'; // seats are upholstered or leather, rarely plain paint
    return hsl.l < 0.2 ? 'mat' : 'lak';
  }
  let mirrorM, metalM, glassM;
  const Rounded = api.lib.RoundedBoxGeometry; // missing in apps older than 0.4.1 (GLTFLoader: older than 0.4.2)
  // average normals of vertices that sit on the same spot, so puffed cushions shade smoothly across face seams
  function smoothNormals(geo) {
    geo.computeVertexNormals();
    const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); sum.set(k, v); }
    for (let i = 0; i < p.count; i++) {
      let v = sum.get(key(i)), l = Math.hypot(...v);
      if (l < 1e-3) { v = [p.getX(i), p.getY(i), p.getZ(i)]; l = Math.hypot(...v) || 1; } // pillow corners: front and back cancel out
      n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
    }
  }
  function soften(o, rMax = 0.05) { // sharp boxes read as plastic: padded parts get rounded edges, cushions also bulge in the middle
    const dims = [o.geometry.parameters.width, o.geometry.parameters.height, o.geometry.parameters.depth], t = Math.min(...dims), r = Math.min(rMax, t * 0.35);
    if (r < 0.004) return;
    const geo = new Rounded(...dims, 3, r), ax = dims.indexOf(t), a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, amt = Math.min(t * 0.2, 0.03);
    if (Math.max(...dims) < 1.3 && amt > 0.003) { // cushion-sized, not a whole sofa base
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getComponent(i, a1) / (dims[a1] / 2), v = p.getComponent(i, a2) / (dims[a2] / 2), c = p.getComponent(i, ax);
        p.setComponent(i, ax, c + Math.sign(c) * amt * Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v));
      }
      smoothNormals(geo);
    }
    o.geometry.dispose();
    o.geometry = geo;
  }

  // ---------- real 3D models (Poly Haven, CC0) ----------
  const GLTF = api.lib.GLTFLoader, loader3d = GLTF && new GLTF(), modelCache = {};
  const loadModel = name => (modelCache[name] ||= loader3d.loadAsync(api.asset(`models/${name}.glb`)).then(r => {
    r.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return r.scene;
  }));
  const B = new THREE.Box3(), V3 = new THREE.Vector3();
  const boxOf = o => { o.updateMatrix(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return o.geometry.boundingBox.clone().applyMatrix4(o.matrix); };
  // scale and move a model into a box (item space); uniform keeps proportions (plants), otherwise each axis is fitted
  function fit(o, box, uniform) {
    o.updateMatrixWorld(true); B.setFromObject(o);
    const s = B.getSize(new THREE.Vector3()), t = box.getSize(new THREE.Vector3());
    if (uniform) o.scale.multiplyScalar(Math.min(t.y / s.y, 1.5 * t.x / s.x, 1.5 * t.z / s.z)); // never much wider than the plant it replaces
    else o.scale.multiply(t.clone().divide(s));
    o.updateMatrixWorld(true); B.setFromObject(o);
    const c = box.getCenter(new THREE.Vector3());
    o.position.add(V3.set(c.x - (B.min.x + B.max.x) / 2, box.min.y - B.min.y, c.z - (B.min.z + B.max.z) / 2));
  }
  // swap the given procedural parts for a model once it has loaded (the procedural version shows meanwhile)
  function swap(g, old, name, box, uniform, prep) {
    if (!loader3d || !old.length) return;
    loadModel(name).then(src => {
      const o = src.clone(true);
      prep?.(o);
      fit(o, box, uniform);
      for (const m of old) m.parent?.remove(m);
      g.add(o);
    }).catch(e => console.warn('Realistisch: model', name, e));
  }
  // whole items replaced by a model: [model, keep proportions?, material name that becomes the item's own fabric]
  const WHOLE = {
    fau: ['modern_arm_chair_01', false, 'modern_arm_chair_01_pillow'],
    stoel: ['dining_chair_02', false], kruk: ['bar_chair_round_01', false],
    plantklein: ['potted_plant_04', true], plantgroot: ['potted_plant_01', true],
  };
  const LOWER = { tvset: ['modern_wooden_cabinet', 0.505, 0.5], tv: ['modern_wooden_cabinet', 9, 9] }; // [model, replace parts up to this height, cabinet height]
  const meshes = g => g.children.filter(o => o.isMesh);

  // throw pillows: a puffy 1×1×1 cushion (thin along z) with pulled-out corners, like a real stuffed pillow
  const pillowGeos = {};
  function pillowGeometry(full = 0.6) { // lower = fuller, boxier (back cushions)
    if (pillowGeos[full]) return pillowGeos[full];
    const N = 20, pos = [], uv = [], idx = [];
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const u = i / N * 2 - 1, v = j / N * 2 - 1;
        const x = u * (1 - 0.07 * (1 - v * v)), y = v * (1 - 0.07 * (1 - u * u)); // edges bow in, corners stick out
        pos.push(x / 2, y / 2, side * 0.5 * Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), full));
        uv.push(x * 0.22, y * 0.22);
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = base + j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
        if (side > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    geo.userData.uvm = true; smoothNormals(geo);
    return (pillowGeos[full] = geo);
  }
  function pillows(g, parts, ctx) {
    const geo = pillowGeometry();
    {
      for (const o of parts) {
        const b = boxOf(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
        const m = new THREE.Mesh(geo, shared(FURN, 'linnen', '#' + o.material.color.getHexString()));
        m.castShadow = m.receiveShadow = true; m.position.copy(c);
        const lean = new THREE.Quaternion();
        if (s.x < s.z) { // standing along the x axis (against a side back)
          m.quaternion.setFromAxisAngle(V3.set(0, 1, 0), Math.PI / 2); m.scale.set(s.z * 1.1, s.y * 1.05, s.x * 1.4);
          lean.setFromAxisAngle(V3.set(0, 0, 1), c.x < 0 ? 0.22 : -0.22);
          m.position.x += (c.x < 0 ? 1 : -1) * s.x * 2; // in front of the back cushions, not inside them
        } else {
          m.scale.set(s.x * 1.1, s.y * 1.05, s.z * 1.4);
          lean.setFromAxisAngle(V3.set(1, 0, 0), c.z < 0 ? -0.22 : 0.22);
          m.position.z += (c.z < 0 ? 1 : -1) * s.z * 2;
        }
        m.quaternion.premultiply(lean); m.position.y += 0.03;
        o.parent?.remove(o); g.add(m);
      }
    }
  }

  // books: one mesh per bookcase with real-looking spines drawn into a shared texture
  let bookMat = null;
  const SPINES = ['#1f2a44', '#6b1e23', '#2f4a3a', '#c9b48a', '#1b1b1b', '#8a5a2b', '#4a5560', '#e8e2d0', '#7a2e3a', '#2e5e6e', '#a33b2b', '#d8c27a', '#3b3f6b', '#5c4033', '#f2efe6', '#556b2f',
    '#0f3d3e', '#b5651d', '#2b2b38', '#9c8f7a', '#3e2723', '#c0392b', '#ece5d5', '#22313f', '#6d4c41', '#8e9e82', '#4b2e39', '#d4a373', '#264653', '#e9c46a', '#283618', '#bc6c25'];
  const CW = 64, CH = 448, COLS = 16;
  function bookMaterial() {
    if (bookMat) return bookMat;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const x = cv.getContext('2d');
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    SPINES.forEach((col, i) => {
      const X = (i % COLS) * CW, Y = Math.floor(i / COLS) * CH, light = parseInt(col.slice(1, 3), 16) > 170;
      x.fillStyle = col; x.fillRect(X, Y, CW, CH);
      const ink = light ? ['#2b2b2b', '#7a2e1f', '#1f2a44'][i % 3] : ['#d9b45a', '#f1ece0', '#c9a24a'][i % 3];
      x.fillStyle = ink;
      const style = i % 4;
      if (style !== 3) { x.fillRect(X + 6, Y + 22, CW - 12, 3); x.fillRect(X + 6, Y + CH - 28, CW - 12, 3); }
      if (style === 1) { x.fillRect(X + 6, Y + 30, CW - 12, 2); x.fillRect(X + 6, Y + CH - 36, CW - 12, 2); }
      if (style === 2) { x.globalAlpha = 0.85; x.fillRect(X + 4, Y + 60, CW - 8, 70); x.globalAlpha = 1; x.fillStyle = col; }
      // title and author as little letter blocks running up the spine
      let yy = Y + 80 + rnd() * 40;
      const letters = 6 + Math.floor(rnd() * 9);
      for (let k = 0; k < letters; k++) { const hgt = 8 + rnd() * 10; x.fillRect(X + CW / 2 - 7, yy, 14, hgt); yy += hgt + 4; }
      x.fillStyle = light ? '#555' : '#ddd';
      let ya = Y + CH - 120; for (let k = 0; k < 4; k++) { const hgt = 5 + rnd() * 6; x.fillRect(X + CW / 2 - 5, ya, 10, hgt); ya += hgt + 3; }
      // rounded spine: darker towards both edges
      const gr = x.createLinearGradient(X, 0, X + CW, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.18, 'rgba(0,0,0,0.05)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(0.82, 'rgba(0,0,0,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)');
      x.fillStyle = gr; x.fillRect(X, Y, CW, CH);
      x.fillStyle = col; x.fillRect(X, Y, 3, CH); // plain strip used for the covers
    });
    // pages: cream with fine lines (bottom strip)
    const PY = 2 * CH; x.fillStyle = '#efe8d6'; x.fillRect(0, PY, 1024, 1024 - PY);
    for (let k = 0; k < 40; k++) { x.fillStyle = k % 2 ? 'rgba(120,100,70,0.12)' : 'rgba(255,255,255,0.25)'; x.fillRect(0, PY + 4 + k * 3, 1024, 1); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    return (bookMat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7, metalness: 0, name: 'books' }));
  }
  function books(g, parts) {
    const pos = [], nor = [], uv = [], idx = [];
    const PV = (2 * CH + 20) / 1024, PV2 = (2 * CH + 120) / 1024;
    parts.forEach((o, n) => {
      const b = boxOf(o), [x0, y0, z0] = b.min.toArray(), [x1, y1, z1] = b.max.toArray();
      const k = (n * 7 + Math.floor(x0 * 97)) % SPINES.length, cu = (k % COLS) * CW / 1024, cv0 = 1 - (Math.floor(k / COLS) * CH + CH) / 1024, cv1 = 1 - Math.floor(k / COLS) * CH / 1024;
      const spine = [cu + 0.002, cv0, cu + CW / 1024 - 0.002, cv1], cover = [cu + 0.0005, cv0, cu + 0.002, cv1], pages = [0.1, 1 - PV2, 0.9, 1 - PV];
      const front = z1 > z0 ? 1 : 1; // spines face +z (the open side of the bookcase)
      const quad = (a, bq, c, d, nn, r) => {
        const i = pos.length / 3; pos.push(...a, ...bq, ...c, ...d);
        for (let q = 0; q < 4; q++) nor.push(...nn);
        uv.push(r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]);
        idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      };
      const inset = Math.min(0.004, (y1 - y0) * 0.02);
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, front], spine); // spine
      quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], cover);
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], cover);
      quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], cover);
      quad([x0, y1 - inset, z1], [x1, y1 - inset, z1], [x1, y1 - inset, z0], [x0, y1 - inset, z0], [0, 1, 0], pages); // page block on top
      quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], cover);
      o.parent?.remove(o);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, bookMaterial()); m.castShadow = m.receiveShadow = true; g.add(m);
  }
  // piping (welt) along the top and bottom seams of a seat cushion
  function piping(g, o, s, c, main) {
    const r = Math.min(0.06, Math.min(s.x, s.y, s.z) * 0.35), k = r * (1 - Math.SQRT1_2), hx = s.x / 2 - k, hz = s.z / 2 - k, q = Math.min(hx, hz, r);
    for (const y of [s.y / 2 - k, -s.y / 2 + k]) {
      const pts = [];
      for (const [cx, cz, a0] of [[hx - q, hz - q, 0], [-hx + q, hz - q, Math.PI / 2], [-hx + q, -hz + q, Math.PI], [hx - q, -hz + q, Math.PI * 1.5]])
        for (let i = 0; i <= 4; i++) { const a = a0 + i / 4 * Math.PI / 2; pts.push(new THREE.Vector3(c.x + cx + Math.cos(a) * q, c.y + y, c.z + cz + Math.sin(a) * q)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.006, 6, true), main);
      m.castShadow = true; g.add(m);
    }
  }
  // sofas: loose back cushions that lean against the frame, filled seat cushions, round arms (like a real sectional)
  function sofa(g, main) {
    const near = (a, v) => Math.abs(a - v) < 0.02;
    // the item's own fabric, or a texture imported in the Meubelmaker ('custom')
    for (const o of meshes(g).filter(o => (o.material === main || o.material.name === 'custom') && o.geometry.type === 'BoxGeometry')) {
      const mat = o.material;
      const b = boxOf(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      if (near(b.min.y, 0.5) && Math.min(s.x, s.z) < 0.25) { // back cushion -> big soft pillow resting on the seat
        const m = new THREE.Mesh(pillowGeometry(0.35), mat), H = s.y + 0.1, alongX = s.x < s.z;
        m.castShadow = m.receiveShadow = true;
        if (alongX) { m.quaternion.setFromAxisAngle(V3.set(0, 1, 0), Math.PI / 2); m.scale.set(s.z + 0.05, H, 0.24); }
        else m.scale.set(s.x + 0.05, H, 0.24);
        const back = alongX ? Math.sign(c.x) : Math.sign(c.z), lean = new THREE.Quaternion().setFromAxisAngle(alongX ? V3.set(0, 0, 1) : V3.set(1, 0, 0), alongX ? -back * 0.2 : back * 0.2);
        m.quaternion.premultiply(lean);
        m.position.set(c.x, 0.53 + H / 2, c.z);
        if (alongX) m.position.x -= back * 0.03; else m.position.z -= back * 0.03;
        o.parent?.remove(o); g.add(m);
      } else if (near(b.min.y, 0.38) && near(b.max.y, 0.5)) { soften(o, 0.06); piping(g, o, s, c, mat); } // seat cushion: crowned, with welts
      else soften(o, b.min.y < 0.2 ? 0.035 : 0.08); // base and frame / arms
      if (mat.name === 'custom') uvMetres(o.geometry); // rounded geometry: texture at its real size again
    }
  }
  const screenM = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.08, metalness: 0.3, name: 'screen' }); // a switched-off TV is glossy black

  function upgrade(g, it, c, main, ctx) {
    const w = it.w || c.w, d = it.d || c.d, h = it.h || c.h, all = meshes(g);
    const itemBox = new THREE.Box3(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, h, d / 2));
    for (const o of all) if (o.material?.name === 'screen') o.material = screenM;
    const deco = all.filter(o => o.material?.name === 'deco' && o.geometry.type === 'BoxGeometry');
    const bookParts = deco.filter(o => { const z = boxOf(o).getSize(V3); return z.x < 0.08 && z.y < 0.4; }); // storage boxes and frames stay
    if (/^Boekenkasten/.test(c.cat) && bookParts.length > 3) books(g, bookParts);
    else if ((SOFT.has(c.cat) || BEDS.test(it.t)) && deco.length) pillows(g, deco, ctx);
    const whole = WHOLE[it.t];
    if (c.cat === 'Banken & fauteuils' && !whole && main?.userData.soft && Rounded) sofa(g, main);
    if (whole) return swap(g, all, whole[0], itemBox, whole[1], o => {
      if (whole[2] && main) o.traverse(m => { if (m.isMesh && m.material.name === whole[2]) { m.material = main; uvMetres(m.geometry); } });
    });
    const lower = LOWER[it.t];
    if (lower) {
      const below = all.filter(o => o.material?.name !== 'screen' && boxOf(o).max.y <= lower[1]);
      const top = Math.min(h, lower[2]);
      swap(g, below, lower[0], new THREE.Box3(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, top, d / 2)), false);
    }
    // little plants on other furniture (leaf balls with a pot underneath)
    if (c.cat !== 'Planten') {
      const leaves = all.filter(o => /^leaf/.test(o.material?.name)), clusters = [];
      for (const o of leaves) { // one plant per group of leaves that touch; a cabinet can hold several
        const b = boxOf(o).expandByScalar(0.08), hit = clusters.find(cl => cl.box.intersectsBox(b));
        if (hit) { hit.parts.push(o); hit.box.union(b); } else clusters.push({ parts: [o], box: b });
      }
      for (const { parts } of clusters) {
        const lb = parts.reduce((b, o) => b.union(boxOf(o)), new THREE.Box3());
        const pots = all.filter(o => !leaves.includes(o) && o.geometry.type === 'CylinderGeometry' && (() => { const b = boxOf(o), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; return cx > lb.min.x && cx < lb.max.x && cz > lb.min.z && cz < lb.max.z && b.max.y <= lb.min.y + 0.06 && b.min.y > lb.min.y - 0.5; })());
        const box = pots.reduce((b, o) => b.union(boxOf(o)), lb.clone());
        swap(g, [...parts, ...pots], box.getSize(V3).y < 0.45 ? 'potted_plant_04' : 'potted_plant_02', box, true);
      }
    }
  }
  api.onItem((g, it, ctx) => {
    if (!on(ctx) || it.t.startsWith('m:')) return;
    const c0 = api.catalog[it.t]; if (!c0) return;
    const c = c0.like ? { ...c0, cat: c0.like } : c0; // own designs (Meubelmaker) are treated like the category they resemble
    const pick = ctx.get(it, 'mat', 'auto'), id = pick !== 'auto' && FURN[pick] ? pick : autoMain(it, c);
    const color = it.col || '#' + new THREE.Color(c.c).getHexString();
    const main = id ? make(FURN[id], color) : null; // own material per item, so the colour picker can change it live
    if (main) main.name = 'main';
    mirrorM ||= new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 1, roughness: 0.04, name: 'mirror' });
    metalM ||= new THREE.MeshStandardMaterial({ color: 0xb8bec4, metalness: 0.9, roughness: 0.3, name: 'metal' });
    glassM ||= new THREE.MeshStandardMaterial({ color: 0xcfe6f2, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.28, name: 'glass' });
    g.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      const n = o.material.name;
      let m = null;
      if (n === 'main' && main) m = main;
      else if (n === 'wood') m = shared(FURN, 'eik');
      else if (n === 'oak') m = shared(FURN, 'lichthout');
      else if (n === 'stone') m = shared(FURN, 'steen');
      else if (n === 'cream') m = shared(FURN, 'linnen', '#efe9df');
      else if (n === 'white') m = shared(FURN, 'linnen', '#fafafa');
      else if (n === 'mirror') m = mirrorM;
      else if (n === 'metal') m = metalM;
      else if (n === 'glass') m = glassM;
      if (!m) return;
      o.material = m;
      if (m === main && m.userData.soft && Rounded && o.geometry.type === 'BoxGeometry' && c.cat !== 'Banken & fauteuils') soften(o); // sofas: see sofa()
      if (m.map) uvMetres(o.geometry);
    });
    if (main) g.userData.m = main;
    upgrade(g, it, c, main, ctx);
  });

  // ---------- lighting: soft studio environment for reflections, filmic tone mapping ----------
  let env = null, envFor = null;
  api.onScene(({ scene, renderer, ...ctx }) => {
    const real = on(ctx) && ctx.setting('light', 'real') === 'real';
    if (real) {
      if (envFor !== renderer) { const pm = new THREE.PMREMGenerator(renderer); env = pm.fromScene(new api.lib.RoomEnvironment(), 0.04).texture; pm.dispose(); envFor = renderer; }
      scene.environment = env; scene.environmentIntensity = 0.4;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
    } else {
      scene.environment = null; renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1;
    }
  });
}
