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
  const Rounded = api.lib.RoundedBoxGeometry; // missing in apps older than 0.4.1
  function soften(o) { // sharp boxes read as plastic; padded parts get rounded edges
    const { width: w, height: h, depth: d } = o.geometry.parameters, r = Math.min(0.035, Math.min(w, h, d) * 0.3);
    if (r < 0.004) return;
    o.geometry.dispose();
    o.geometry = new Rounded(w, h, d, 2, r);
  }
  api.onItem((g, it, ctx) => {
    if (!on(ctx) || it.t.startsWith('m:')) return;
    const c = api.catalog[it.t]; if (!c) return;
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
      if (m === main && m.userData.soft && Rounded && o.geometry.type === 'BoxGeometry') soften(o);
      if (m.map) uvMetres(o.geometry);
    });
    if (main) g.userData.m = main;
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
