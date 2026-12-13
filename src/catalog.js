import * as THREE from 'three';
// Furniture catalogue. Sizes in metres (w × d × h); the front of every item faces +z; origin = centre on the floor.
export const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
export const white = M(0xfafafa);
export const glassM = new THREE.MeshStandardMaterial({ color: 0x9fd3ef, transparent: true, opacity: 0.35, roughness: 0.1 });
export function box(x1, z1, x2, z2, y1, y2, mat, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2 - x1) || 0.001, (y2 - y1) || 0.001, Math.abs(z2 - z1) || 0.001), mat);
  m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  parent.add(m);
  return m;
}
export const wood=M(0x9a7550),oak=M(0xc8a77a),dark=M(0x2a2a2a),grey=M(0x7d8287),cream=M(0xefe9df);
export const metal=new THREE.MeshStandardMaterial({color:0xa3a9ae,metalness:0.6,roughness:0.35});
export const mirror=new THREE.MeshStandardMaterial({color:0xc9d6df,metalness:0.25,roughness:0.12}); // no env map, so a 'real' metal mirror renders black
export const screen=new THREE.MeshStandardMaterial({color:0x0d1118,emissive:0x2a5d8f,emissiveIntensity:0.55,roughness:0.3});
export const glow=new THREE.MeshStandardMaterial({color:0xfff4d6,emissive:0xffd9a0,emissiveIntensity:0.9});
export const leaf=M(0x3f7d3a),leaf2=M(0x5c9a4c);
for(const [k,m] of Object.entries({wood,oak,dark,grey,cream,metal,mirror,screen,glow,leaf,leaf2}))m.name=k; // names let plugins recognise materials
white.name='white';glassM.name='glass';
export const deco=[0xc4826a,0x5d7a8c,0xe0b84a,0x8c6a5d,0x6f8f5f,0xd9d2c5,0x3e4a5c,0xb33b3b].map(M);for(const m of deco)m.name='deco'; // books, cushions, vases
export const legs=(p,i,y2,r,mat)=>{for(const a of[-1,1])for(const e of[-1,1])p.cy(a*(p.x-i),e*(p.z-i),r,0,y2,mat);};
export const groove=(p,a,y1,y2)=>p.b(a-0.004,p.z,a+0.004,p.z+0.004,y1,y2,dark);
export const knob=(p,a,y)=>p.b(a-0.04,p.z,a+0.04,p.z+0.02,y-0.01,y+0.01,metal);
export function sofa(p,armL,armR){
  const {b,x,z,h,m}=p;
  legs(p,0.08,0.1,0.02,dark);
  b(-x,-z,x,z,0.1,0.38,m);b(-x,-z,x,-z+0.22,0.38,h,m);
  if(armL)b(-x,-z,-x+0.18,z,0.38,0.62,m);
  if(armR)b(x-0.18,-z,x,z,0.38,0.62,m);
  const L=-x+(armL?0.18:0),R=x-(armR?0.18:0),n=Math.max(1,Math.round((R-L)/0.65)),s=(R-L)/n;
  for(let i=0;i<n;i++){const a=L+i*s;b(a+0.01,-z+0.22,a+s-0.01,z-0.02,0.38,0.5,m);b(a+0.03,-z+0.22,a+s-0.03,-z+0.4,0.5,h-0.03,m);}
}
export function books(p,x1,x2,y,zb,zf){
  for(let a=x1,i=0;a<x2-0.05;i++){const w=0.025+(i*7%5)*0.006,hh=0.18+(i*5%4)*0.03;
    if(i%9===6){a+=0.12;continue;}
    p.b(a,zb,a+w,zf,y,y+hh,deco[i*3%deco.length]);a+=w+0.004;}
}
const C=(n,cat,w,d,h,c,f,rs)=>({n,cat,w,d,h,c,f,rs});
export const CAT={
  bank:C('Bank 3-zits','Woonkamer',2.2,0.95,0.82,0x5d7a8c,p=>{sofa(p,1,1);p.b(-p.x+0.25,-p.z+0.24,-p.x+0.65,-p.z+0.36,0.5,0.88,deco[0]);}),
  hoek:C('Hoekbank','Woonkamer',2.8,1.7,0.82,0x6d7b6a,p=>{
    const {b,x,z,h,m}=p;legs(p,0.08,0.1,0.02,dark);
    b(-x,-z,x,-z+0.95,0.1,0.38,m);b(x-0.95,-z+0.95,x,z,0.1,0.38,m);
    b(-x,-z,x,-z+0.22,0.38,h,m);b(-x,-z,-x+0.18,-z+0.95,0.38,0.62,m);
    const s=(2*x-0.18-0.95)/2;
    for(let i=0;i<2;i++){const a=-x+0.18+i*s;b(a+0.01,-z+0.22,a+s-0.01,-z+0.93,0.38,0.5,m);}
    b(x-0.94,-z+0.22,x-0.01,z-0.02,0.38,0.5,m);
    for(let i=0;i<4;i++){const a=-x+0.18+i*(2*x-0.18)/4;b(a+0.03,-z+0.22,a+(2*x-0.18)/4-0.03,-z+0.4,0.5,h-0.03,m);}
    b(-x+0.3,-z+0.26,-x+0.72,-z+0.38,0.5,0.9,deco[2]);b(x-0.7,-z+0.26,x-0.28,-z+0.38,0.5,0.9,deco[0]);}),
  ubank:C('U-bank','Woonkamer',3.4,1.8,0.82,0x6d7b6a,p=>{
    // base along -z, left leg with its own back, right leg is an open chaise
    const {b,x,z,h,m}=p,D=0.95;legs(p,0.08,0.1,0.02,dark);
    b(-x,-z,x,-z+D,0.1,0.38,m);b(-x,-z+D,-x+D,z,0.1,0.38,m);b(x-D,-z+D,x,z,0.1,0.38,m);
    b(-x,-z,x,-z+0.22,0.38,h,m);b(-x,-z,-x+0.22,z,0.38,h,m);
    b(-x+0.22,-z+0.22,-x+D,-z+D,0.38,0.5,m);b(-x+0.22,-z+D,-x+D-0.01,z-0.02,0.38,0.5,m);b(x-D+0.01,-z+0.22,x-0.01,z-0.02,0.38,0.5,m);
    const s=(2*x-2*D)/2;for(let i=0;i<2;i++)b(-x+D+i*s+0.01,-z+0.22,-x+D+(i+1)*s-0.01,-z+D,0.38,0.5,m);
    const t=(2*x-0.22)/5;for(let i=0;i<5;i++)b(-x+0.22+i*t+0.03,-z+0.22,-x+0.22+(i+1)*t-0.03,-z+0.4,0.5,h-0.03,m);
    const u=(2*z-0.22)/2;for(let i=0;i<2;i++)b(-x+0.22,-z+0.22+i*u+0.03,-x+0.4,-z+0.22+(i+1)*u-0.03,0.5,h-0.03,m);
    b(-x+0.45,-z+0.26,-x+0.87,-z+0.38,0.5,0.9,deco[2]);b(x-1.4,-z+0.26,x-0.98,-z+0.38,0.5,0.9,deco[0]);b(-x+0.26,0.2,-x+0.38,0.62,0.5,0.9,deco[6]);}),
  fau:C('Fauteuil','Woonkamer',0.85,0.85,0.85,0x8c6a5d,p=>{
    const {b,x,z,h,m}=p;legs(p,0.08,0.15,0.02,oak);
    b(-x,-z,x,z,0.15,0.4,m);b(-x,-z,x,-z+0.18,0.4,h,m);b(-x,-z,-x+0.14,z,0.4,0.62,m);b(x-0.14,-z,x,z,0.4,0.62,m);
    b(-x+0.15,-z+0.18,x-0.15,z-0.03,0.4,0.48,m);}),
  poef:C('Poef','Woonkamer',0.5,0.5,0.42,0xc4826a,p=>p.cy(0,0,p.x,0,p.h,p.m)),
  salon:C('Salontafel','Woonkamer',1.1,0.6,0.42,0x7a5a3c,p=>{
    const {b,x,z,h,m}=p;legs(p,0.06,h-0.03,0.02,dark);b(-x,-z,x,z,h-0.03,h,m);b(-x+0.06,-z+0.06,x-0.06,z-0.06,0.12,0.14,m);
    books(p,-x+0.15,-x+0.4,h,-0.1,0.12);}),
  salonrond:C('Salontafel rond','Woonkamer',0.8,0.8,0.42,0xc8a77a,p=>{
    const {cy,b,x,h,m}=p;cy(0,0,x,h-0.04,h,m);cy(0,0,0.06,0.02,h-0.04,dark);cy(0,0,0.25,0,0.02,dark);
    cy(0.15,0.1,0.06,h,h+0.18,deco[5],0.04);p.sp(0.15,h+0.24,0.1,0.08,leaf2);b(-0.25,-0.15,0.0,0.05,h,h+0.03,deco[6]);}),
  tvset:C('Tv-meubel met tv','Woonkamer',1.8,0.45,0.5,0x3a3a3a,p=>{
    const {b,x,z,m}=p;legs(p,0.05,0.08,0.015,dark);b(-x,-z,x,z,0.08,0.5,m);
    for(const i of[1,2])groove(p,-x+i*2*x/3,0.1,0.48);
    b(-0.15,-0.12,0.15,0.08,0.5,0.52,dark);b(-0.03,-0.08,0.03,-0.04,0.52,0.62,dark);
    b(-0.72,-0.08,0.72,-0.04,0.58,1.41,dark);b(-0.7,-0.04,0.7,-0.035,0.6,1.39,screen);
    p.cy(x-0.2,0,0.07,0.5,0.75,deco[5],0.05);p.sp(x-0.2,0.85,0,0.12,leaf);}),
  tv:C('Tv-meubel','Woonkamer',1.6,0.4,0.5,0x3a3a3a,p=>{
    const {b,x,z,h,m}=p;legs(p,0.05,0.08,0.015,dark);b(-x,-z,x,z,0.08,h,m);for(const i of[1,2])groove(p,-x+i*2*x/3,0.1,h-0.02);}),
  dressoir:C('Dressoir','Woonkamer',1.6,0.45,0.8,0xc8a77a,p=>{
    const {b,x,z,h,m}=p;legs(p,0.06,0.15,0.02,dark);b(-x,-z,x,z,0.15,h,m);
    for(const i of[1,2])groove(p,-x+i*2*x/3,0.17,h-0.02);for(const i of[0,1,2])knob(p,-x+(i+0.5)*2*x/3,h-0.12);
    p.cy(-x+0.25,0,0.08,h,h+0.3,deco[1],0.05);books(p,0.2,0.6,h,-0.12,0.1);}),
  boek:C('Boekenkast','Woonkamer',0.8,0.3,1.9,0xc9a77c,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,-x+0.02,z,0,h,m);b(x-0.02,-z,x,z,0,h,m);b(-x,-z,x,-z+0.01,0,h,m);
    for(let i=0;i<=5;i++){const y=i*(h-0.02)/5;b(-x,-z,x,z,y,y+0.02,m);if(i<5)books(p,-x+0.03,x-0.03,y+0.02,-z+0.02,z-0.03);}}),
  kleed:C('Vloerkleed','Woonkamer',2.0,1.4,0.01,0xc4826a,p=>p.b(-p.x,-p.z,p.x,p.z,0,p.h,p.m)),
  kleedgroot:C('Vloerkleed groot','Woonkamer',2.4,1.7,0.01,0xd9d2c5,p=>p.b(-p.x,-p.z,p.x,p.z,0,p.h,p.m)),
  kleedrond:C('Vloerkleed rond','Woonkamer',1.6,1.6,0.01,0x6f8f5f,p=>p.cy(0,0,p.x,0,p.h,p.m)),

  eettafel:C('Eettafel groot','Eten & keuken',1.6,0.9,0.75,0xc8a77a,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,h-0.04,h,m);legs(p,0.08,h-0.04,0.03,dark);
    p.cy(0,0,0.06,h,h+0.2,deco[5],0.04);p.sp(0.02,h+0.24,0,0.07,leaf2);}),
  tafel:C('Eettafel','Eten & keuken',1.4,0.8,0.75,0x9a7550,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,h-0.04,h,m);legs(p,0.07,h-0.04,0.025,m);}),
  rondtafel:C('Eettafel rond','Eten & keuken',1.1,1.1,0.75,0xefe9df,p=>{
    const {cy,x,h,m}=p;cy(0,0,x,h-0.03,h,m);cy(0,0,0.07,0.03,h-0.03,dark);cy(0,0,0.3,0,0.03,dark);}),
  stoel:C('Stoel','Eten & keuken',0.45,0.48,0.88,0x444444,p=>{
    const {b,x,z,h,m}=p;legs(p,0.04,0.44,0.015,oak);b(-x,-z,x,z,0.44,0.48,m);b(-x+0.02,-z,x-0.02,-z+0.04,0.48,h,m);
    for(const a of[-1,1])p.cy(a*(x-0.04),-z+0.02,0.015,0.44,0.5,oak);}),
  kruk:C('Barkruk','Eten & keuken',0.4,0.4,0.78,0x2a2a2a,p=>{
    const {cy,b,x,z,m}=p;cy(0,0,0.19,0.72,0.78,m);legs(p,0.07,0.72,0.012,metal);b(-x+0.07,-z+0.06,x-0.07,-z+0.08,0.3,0.32,metal);}),
  hanglamp:C('Hanglamp','Eten & keuken',0.5,0.5,2.6,0x2a2a2a,p=>{
    const {cy,m}=p;cy(0,0,0.006,1.75,2.6,dark);cy(0,0,0.06,1.55,1.75,m,0.25);p.sp(0,1.57,0,0.05,glow);cy(0,0,0.06,2.57,2.6,dark);}),

  bed2:C('Bed 140','Slapen & kleding',1.4,2.05,0.55,0x9fb3c8,p=>bed(p,2)),
  bed160:C('Bed 160','Slapen & kleding',1.6,2.05,0.55,0xd9d2c5,p=>bed(p,2)),
  bed1:C('Bed 90','Slapen & kleding',0.9,2.05,0.55,0x9fb3c8,p=>bed(p,1)),
  nacht:C('Nachtkastje','Slapen & kleding',0.45,0.4,0.5,0xc8a77a,p=>{
    const {b,cy,x,z,h,m}=p;legs(p,0.04,0.08,0.012,dark);b(-x,-z,x,z,0.08,h,m);groove(p,0,0.08,h);
    b(-x,0.0,x,z+0.002,0.3,0.306,dark);knob(p,0,0.4);
    cy(0.08,-0.05,0.06,h,h+0.02,dark);cy(0.08,-0.05,0.01,h+0.02,h+0.25,dark);cy(0.08,-0.05,0.07,h+0.2,h+0.36,glow,0.1);}),
  kast:C('Kledingkast','Slapen & kleding',1.0,0.6,2.0,0xefe9df,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,0.06,h,m);b(-x+0.01,-z,x-0.01,z-0.01,0,0.06,dark);groove(p,0,0.06,h);
    for(const a of[-0.04,0.04])b(a-0.008,z,a+0.008,z+0.03,1.0,1.3,metal);}),
  schuifkast:C('Schuifdeurkast','Slapen & kleding',2.0,0.65,2.2,0xefe9df,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z-0.04,0,h,m);b(-x+0.02,z-0.04,0.02,z-0.02,0.05,h-0.05,m);b(-0.02,z-0.02,x-0.02,z,0.05,h-0.05,m);
    b(0.35,z,0.75,z+0.004,0.25,1.95,mirror);b(-x,-z,x,z,h-0.05,h,dark);}),
  rek:C('Kledingrek','Slapen & kleding',1.2,0.45,1.6,0x2a2a2a,p=>{
    const {b,cy,x,z,h,m}=p;for(const s of[-1,1]){cy(s*x,0,0.015,0,h,m);b(s*x-0.02,-z,s*x+0.02,z,0,0.03,m);}
    b(-x,-0.015,x,0.015,h-0.03,h,m);b(-x+0.05,-z+0.05,x-0.05,z-0.05,0.18,0.2,m);
    for(let i=0;i<10;i++){const a=-x+0.1+i*0.105;b(a,-0.2,a+0.08,0.2,h-0.8+(i%3)*0.12,h-0.06,deco[i*5%deco.length]);}
    for(let i=0;i<3;i++)b(-x+0.15+i*0.35,-0.15,-x+0.4+i*0.35,0.15,0.2,0.32,deco[(i+4)%deco.length]);}),
  ladekast:C('Ladekast','Slapen & kleding',0.8,0.45,0.9,0xc8a77a,p=>{
    const {b,x,z,h,m}=p;legs(p,0.04,0.08,0.015,dark);b(-x,-z,x,z,0.08,h,m);
    for(let i=1;i<4;i++)b(-x,z,x,z+0.003,0.08+i*(h-0.08)/4-0.003,0.08+i*(h-0.08)/4+0.003,dark);
    for(let i=0;i<4;i++)knob(p,0,0.08+(i+0.5)*(h-0.08)/4);}),
  spiegel:C('Staande spiegel','Slapen & kleding',0.5,0.04,1.7,0x2a2a2a,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,0,h,m);b(-x+0.03,z,x-0.03,z+0.004,0.03,h-0.03,mirror);}),

  werkplek:C('Werkplek 3 schermen','Werken & studio',2.0,0.8,0.75,0xe8e2d6,p=>{
    const {b,cy,g,x,z,h,m}=p;b(-x,-z,x,z,h-0.03,h,m);
    for(const s of[-1,1]){b(s*(x-0.12)-0.03,-z+0.06,s*(x-0.12)+0.03,z-0.06,0,0.03,metal);b(s*(x-0.12)-0.025,-0.03,s*(x-0.12)+0.025,0.03,0.03,h-0.03,metal);}
    b(-x+0.12,-0.02,x-0.12,0.02,h-0.12,h-0.06,metal);
    for(const [cx,a] of [[0,0],[-0.66,0.42],[0.66,-0.42]]){
      const s=new THREE.Group();s.position.set(cx,0,-z+0.22-(cx?0.04:0));s.rotation.y=a;g.add(s);const q=(...v)=>box(...v,s);
      q(-0.12,-0.12,0.12,0.06,h,h+0.012,dark);q(-0.025,-0.08,0.025,-0.05,h,h+0.3,dark);
      q(-0.31,-0.05,0.31,-0.02,h+0.12,h+0.49,dark);q(-0.3,-0.02,0.3,-0.017,h+0.13,h+0.48,screen);}
    b(-0.45,-0.02,0.45,0.32,h,h+0.004,grey);b(-0.22,0.05,0.22,0.2,h,h+0.025,dark);b(0.3,0.1,0.36,0.2,h,h+0.025,dark);
    cy(-x+0.15,-z+0.12,0.07,h,h+0.02,dark);cy(-x+0.15,-z+0.12,0.01,h,h+0.5,dark);cy(-x+0.15,-z+0.2,0.05,h+0.42,h+0.52,glow,0.08);
    cy(x-0.15,-z+0.12,0.06,h,h+0.12,deco[5],0.05);p.sp(x-0.15,h+0.2,-z+0.12,0.1,leaf);
    b(x-0.32,-z+0.12,x-0.1,-z+0.6,0,0.48,dark);b(x-0.3,-z+0.6,x-0.29,-z+0.602,0.05,0.45,screen);}),
  bureau:C('Bureau','Werken & studio',1.2,0.6,0.75,0xe8e2d6,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,h-0.03,h,m);legs(p,0.05,h-0.03,0.02,metal);}),
  hoekbureau:C('Hoekbureau','Werken & studio',1.8,1.5,0.75,0xc8a77a,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,-z+0.7,h-0.03,h,m);b(x-0.7,-z+0.7,x,z,h-0.03,h,m);
    for(const [a,e] of [[-x+0.05,-z+0.05],[-x+0.05,-z+0.65],[x-0.05,-z+0.05],[x-0.05,z-0.05],[x-0.65,z-0.05]])p.cy(a,e,0.02,0,h-0.03,metal);}),
  bureaustoel:C('Bureaustoel','Werken & studio',0.65,0.65,1.2,0x2a2a2a,p=>{
    const {b,cy,m}=p;cy(0,0,0.32,0.04,0.07,dark,0.32,5);cy(0,0,0.03,0.07,0.46,metal);
    b(-0.25,-0.22,0.25,0.25,0.46,0.54,m);b(-0.23,-0.3,0.23,-0.22,0.6,1.2,m);b(-0.23,-0.27,0.23,-0.22,0.5,0.6,dark);
    for(const s of[-1,1]){b(s*0.27-0.02,-0.05,s*0.27+0.02,0.0,0.54,0.7,dark);b(s*0.27-0.03,-0.1,s*0.27+0.03,0.15,0.7,0.72,dark);}}),
  studio:C('Studiomonitoren op standaard','Werken & studio',2.4,0.32,1.33,0x2a2a2a,p=>{
    const {b,cy,m}=p;for(const s of[-1,1]){const a=s*1.05;cy(a,0,0.15,0,0.02,dark);cy(a,0,0.02,0.02,1.0,dark);
      b(a-0.11,-0.15,a+0.11,0.15,1.0,1.33,m);p.cy(a,0.155,0.07,1.06,1.07,dark);b(a-0.07,0.15,a+0.07,0.152,1.08,1.22,grey);b(a-0.03,0.15,a+0.03,0.153,1.25,1.29,grey);}}),
  keys:C('Keyboard 88 toetsen','Werken & studio',1.35,0.35,0.95,0x2a2a2a,p=>{
    const {b,x,z,m}=p;for(const s of[-1,1]){b(s*0.45-0.02,-0.15,s*0.45+0.02,0.15,0,0.03,metal);b(s*0.45-0.015,-0.015,s*0.45+0.015,0.015,0.03,0.8,metal);}
    b(-0.45,-0.015,0.45,0.015,0.5,0.53,metal);b(-x,-z,x,z,0.8,0.9,m);b(-x+0.06,-0.02,x-0.06,z-0.01,0.9,0.912,cream);
    for(let i=0;i<36;i++)b(-x+0.08+i*0.034,-0.02,-x+0.095+i*0.034,0.07,0.912,0.92,dark);}),
  panelen:C('Akoestische panelen (3)','Werken & studio',1.9,0.05,2.15,0x5d7a8c,p=>{
    for(const a of[-0.95,-0.3,0.35])p.b(a,-p.z,a+0.6,p.z,1.55,2.15,p.m);}),

  vakken:C('Vakkenkast','Opslag',1.47,0.39,1.47,0xefe9df,p=>{
    const {b,x,z,h,m}=p,cw=(2*x-0.04)/4,ch=(h-0.04)/4;
    for(let i=0;i<5;i++){b(-x+i*cw,-z,-x+i*cw+0.04,z,0,h,m);b(-x,-z,x,z,i*ch,i*ch+0.04,m);}
    const fill=[1,2,0,3,2,1,3,0,0,3,1,2,1,0,2,1];
    fill.forEach((k,j)=>{const cx=-x+0.04+(j%4)*cw,y=0.04+Math.floor(j/4)*ch,w=cw-0.04;
      if(k===1)b(cx+0.02,-z+0.03,cx+w-0.02,z-0.01,y,y+ch-0.08,deco[j%deco.length]);
      if(k===2)books(p,cx+0.02,cx+w-0.02,y,-z+0.03,z-0.04);
      if(k===3){p.cy(cx+w/2,0,0.07,y,y+0.2,deco[(j+2)%deco.length],0.05);p.sp(cx+w/2,y+0.25,0,0.08,leaf2);}});}),
  vitrine:C('Vitrinekast','Opslag',0.9,0.4,1.9,0x2a2a2a,p=>{
    const {b,x,z,h,m}=p;for(const a of[-1,1])for(const e of[-1,1])b(a*x-(a>0?0.03:0),e*z-(e>0?0.03:0),a*x+(a<0?0.03:0),e*z+(e<0?0.03:0),0,h,m);
    b(-x,-z,x,z,0,0.08,m);b(-x,-z,x,z,h-0.04,h,m);b(-x,-z,x,-z+0.01,0.08,h-0.04,m);
    b(-x+0.03,z-0.01,x-0.03,z,0.08,h-0.04,glassM);for(const s of[-1,1])b(s>0?x-0.01:-x,-z+0.03,s>0?x:-x+0.01,z-0.03,0.08,h-0.04,glassM);
    b(-x+0.05,-z+0.02,x-0.05,-z+0.04,h-0.06,h-0.05,glow);
    for(let i=1;i<=4;i++){const y=0.08+i*(h-0.12)/5;b(-x+0.03,-z+0.01,x-0.03,z-0.02,y,y+0.01,glassM);}
    for(let i=0;i<5;i++){const y=0.09+i*(h-0.12)/5;
      p.cy(-0.22,0,0.05,y,y+0.14+(i%2)*0.08,deco[i%deco.length],0.04);p.sp(0.05,y+0.07,-0.02,0.06,deco[(i+3)%deco.length]);
      b(0.18,-0.08,0.32,0.06,y,y+0.18,deco[(i+5)%deco.length]);}}),
  inbouwkast:C('Open inbouwkast','Opslag',1.0,0.4,2.6,0xf3f0e8,p=>{
    // open floor-to-ceiling shelving in the wall colour, so it reads as part of the wall
    const {b,cy,sp,x,z,h,m}=p,T=0.03;
    b(-x,-z,x,-z+T,0,h,m);b(-x,-z,-x+T,z,0,h,m);b(x-T,-z,x,z,0,h,m);b(-x,-z,x,z,0,0.08,m);b(-x,-z,x,z,h-T,h,m);
    const n=Math.max(3,Math.round((h-0.1)/0.38)),gap=(h-0.08-T)/n;
    for(let i=1;i<n;i++){const y=0.08+i*gap;b(-x+T,-z+T,x-T,z,y-T,y,m);}
    const w=2*x-2*T;
    for(let i=0;i<n;i++){const y=0.08+i*gap,k=i%4,c=-x+T;
      if(k===0)books(p,c+0.02,c+w*0.6,y,-z+0.05,z-0.05);
      if(k===1){cy(c+w*0.3,0,0.07,y,y+0.22,deco[(i+1)%deco.length],0.05);sp(c+w*0.7,y+0.08,0,0.08,deco[(i+4)%deco.length]);}
      if(k===2){b(c+0.05,-z+0.06,c+w*0.45,z-0.04,y,y+0.2,deco[(i+2)%deco.length]);cy(c+w*0.75,0,0.08,y,y+0.14,deco[5],0.06);sp(c+w*0.75,y+0.22,0,0.1,leaf2);}
      if(k===3){books(p,c+w*0.35,c+w-0.02,y,-z+0.05,z-0.05);b(c+0.06,-0.04,c+0.2,-0.02,y,y+0.2,dark);b(c+0.07,-0.02,c+0.19,-0.015,y+0.01,y+0.19,deco[2]);}}},1),
  opberg:C('Opbergkast','Opslag',0.8,0.42,1.8,0xefe9df,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,0.06,h,m);b(-x+0.01,-z,x-0.01,z-0.01,0,0.06,dark);groove(p,0,0.06,h);
    for(const a of[-0.05,0.05])b(a-0.006,z,a+0.006,z+0.025,0.9,1.15,metal);}),
  ladeblok:C('Ladeblok','Opslag',0.4,0.55,0.6,0xe8e2d6,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,0.05,h,m);for(let i=1;i<3;i++)b(-x,z,x,z+0.003,0.05+i*0.18-0.003,0.05+i*0.18+0.003,dark);
    for(let i=0;i<3;i++)knob(p,0,0.05+(i+0.6)*0.18);legs(p,0.04,0.05,0.025,dark);}),

  plantgroot:C('Plant groot','Decoratie & licht',0.5,0.5,1.6,0xd9cfc0,p=>{
    const {cy,sp,m}=p;cy(0,0,0.2,0,0.4,m,0.16);cy(0,0,0.03,0.4,1.0,wood);
    [[0,1.3,0,0.32,leaf],[0.15,1.05,0.1,0.25,leaf2],[-0.15,1.15,-0.08,0.26,leaf2],[0.05,1.5,0.1,0.2,leaf]].forEach(a=>sp(...a));}),
  plantklein:C('Plant klein','Decoratie & licht',0.3,0.3,0.6,0xc4826a,p=>{
    const {cy,sp,m}=p;cy(0,0,0.13,0,0.25,m,0.1);sp(0,0.4,0,0.17,leaf);sp(0.07,0.5,0.05,0.12,leaf2);}),
  vloerlamp:C('Vloerlamp','Decoratie & licht',0.4,0.4,1.65,0xefe9df,p=>{
    const {cy,m}=p;m.emissive.setHex(0x3a2a14);cy(0,0,0.16,0,0.03,dark);cy(0,0,0.012,0.03,1.4,dark);cy(0,0,0.16,1.35,1.65,m,0.2);}),
  wandplank:C('Wandplank','Decoratie & licht',1.0,0.25,1.53,0xc8a77a,p=>{
    const {b,x,z,m}=p;b(-x,-z,x,z,1.5,1.53,m);for(const s of[-1,1])b(s*(x-0.15)-0.01,-z,s*(x-0.15)+0.01,-z+0.15,1.38,1.5,dark);
    books(p,-x+0.05,-x+0.35,1.53,-z+0.02,z-0.03);p.cy(0.1,0,0.06,1.53,1.68,deco[5],0.05);p.sp(0.1,1.74,0,0.08,leaf2);
    b(0.3,-0.06,0.45,-0.04,1.53,1.73,dark);b(0.31,-0.04,0.44,-0.035,1.54,1.72,deco[2]);}),
  schilderij:C('Schilderij','Decoratie & licht',0.9,0.04,1.85,0xc4826a,p=>{
    const {b,x,z,m}=p;b(-x,-z,x,z,1.2,1.85,dark);b(-x+0.04,z,x-0.04,z+0.004,1.24,1.81,cream);
    b(-x+0.1,z+0.004,0.05,z+0.008,1.3,1.62,m);b(-0.05,z+0.004,x-0.12,z+0.009,1.45,1.75,deco[6]);b(0.1,z+0.004,0.3,z+0.01,1.3,1.42,deco[2]);}),
};
export function bed(p,n){
  const {b,x,z,h,m}=p;legs(p,0.05,0.1,0.025,oak);
  b(-x,-z,x,z,0.1,0.3,oak);b(-x+0.03,-z+0.08,x-0.03,z-0.03,0.3,0.5,cream);
  b(-x-0.01,-z+0.62,x+0.01,z+0.01,0.33,0.56,m);b(-x-0.02,-z,x+0.02,-z+0.08,0.1,1.05,grey);
  for(let i=0;i<n;i++){const a=-x+0.08+i*(2*x-0.16)/n;b(a+0.02,-z+0.12,a+(2*x-0.16)/n-0.02,-z+0.5,0.5,0.62,white);}
  b(-x-0.01,z-0.5,x+0.01,z-0.2,0.56,0.58,deco[6]);
}

export const stone=M(0x8f8f8f);stone.name='stone';
export function counter(p,kind){
  const {b,cy,x,z,h,m}=p;
  b(-x+0.02,-z,x-0.02,z-0.06,0,0.1,dark);b(-x,-z,x,z-0.02,0.1,h-0.04,m);b(-x,-z,x,z,h-0.04,h,stone);
  for(let a=-x+0.6;a<x-0.05;a+=0.6)groove(p,a,0.12,h-0.06);
  if(kind==='sink'){b(-0.25,-z+0.08,0.25,z-0.1,h,h+0.005,metal);b(-0.22,-z+0.11,0.22,z-0.13,h+0.005,h+0.006,dark);cy(0,-z+0.07,0.015,h,h+0.3,metal);}
  if(kind==='hob'){b(-0.3,-z+0.05,0.3,z-0.05,h,h+0.008,dark);for(const [a,e] of [[-0.14,-0.12],[0.14,-0.12],[-0.14,0.12],[0.14,0.12]])cy(a,e,0.08,h+0.008,h+0.01,grey);}
}
Object.assign(CAT,{
  aanrecht:C('Aanrecht','Keuken & sanitair',1.2,0.6,0.9,0xefe9df,p=>counter(p),1),
  spoel:C('Aanrecht met spoelbak','Keuken & sanitair',1.2,0.6,0.9,0xefe9df,p=>counter(p,'sink'),1),
  kook:C('Aanrecht met kookplaat','Keuken & sanitair',1.2,0.6,0.9,0xefe9df,p=>counter(p,'hob'),1),
  koelkast:C('Koelkast','Keuken & sanitair',0.6,0.65,1.85,0xe8e8e8,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,0,h,m);b(-x,z,x,z+0.004,1.15,1.156,dark);b(x-0.06,z,x-0.04,z+0.03,0.8,1.1,metal);b(x-0.06,z,x-0.04,z+0.03,1.2,1.5,metal);}),
  wasmachine:C('Wasmachine','Keuken & sanitair',0.6,0.6,0.85,0xf5f5f5,p=>{
    const {b,cy,x,z,h,m}=p;b(-x,-z,x,z,0,h,m);b(-x+0.04,z,-x+0.25,z+0.004,h-0.1,h-0.04,grey);
    const r=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.2,0.02,32),dark);r.rotation.x=Math.PI/2;r.position.set(0,0.42,z);p.g.add(r);}),
  wc:C('Toilet','Keuken & sanitair',0.38,0.65,0.8,0xfafafa,p=>{
    const {b,cy,x,z,m}=p;b(-0.19,-z,0.19,-z+0.18,0.4,0.8,m);cy(0,0.05,0.17,0,0.4,m,0.13);cy(0,0.05,0.19,0.4,0.43,m);}),
  wastafel:C('Wastafel met kastje','Keuken & sanitair',0.6,0.45,0.9,0xc8a77a,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,0.3,h-0.12,m);groove(p,0,0.3,h-0.12);b(-x,-z,x,z,h-0.12,h,white);b(-x+0.08,-z+0.08,x-0.08,z-0.06,h,h+0.002,M(0xdfe6ea));
    p.cy(0,-z+0.05,0.015,h,h+0.18,metal);b(-x+0.05,-z,x-0.05,-z+0.02,h+0.3,h+0.9,mirror);}),
  douche:C('Douche','Keuken & sanitair',0.9,0.9,2.0,0xfafafa,p=>{
    const {b,cy,x,z,h,m}=p;b(-x,-z,x,z,0,0.05,m);b(-x,z-0.02,x,z,0.05,h,glassM);b(x-0.02,-z,x,z,0.05,h,glassM);
    cy(-x+0.1,-z+0.1,0.012,0.05,h-0.05,metal);cy(-x+0.15,-z+0.15,0.1,h-0.08,h-0.06,metal);},1),
  bad:C('Ligbad','Keuken & sanitair',1.7,0.75,0.58,0xfafafa,p=>{
    const {b,x,z,h,m}=p;b(-x,-z,x,z,0,h,m);b(-x+0.08,-z+0.08,x-0.08,z-0.08,h,h+0.002,M(0xbfd8e6));p.cy(-x+0.04,0,0.015,h,h+0.2,metal);}),
  blok:C('Vrij blok (eigen maat)','Keuken & sanitair',1.0,0.5,1.0,0xbdbdbd,p=>p.b(-p.x,-p.z,p.x,p.z,0,p.h,p.m),1),
});
// Build an item. dims (optional) overrides w/d/h for resizable items.
export function build(t,col,dims){
  const it=CAT[t],g=new THREE.Group(),m=M(col||it.c);m.name='main';
  const w=dims?.w||it.w,d=dims?.d||it.d,h=dims?.h||it.h;
  const p={g,m,x:w/2,z:d/2,h,
    b:(x1,z1,x2,z2,y1,y2,mat=m)=>box(x1,z1,x2,z2,y1,y2,mat,g),
    cy:(cx,cz,r,y1,y2,mat=m,r2=r,seg=24)=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(r,r2,Math.max(y2-y1,0.001),seg),mat);c.position.set(cx,(y1+y2)/2,cz);g.add(c);return c;},
    sp:(cx,y,cz,r,mat)=>{const s=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),mat);s.position.set(cx,y,cz);g.add(s);}};
  it.f(p);g.userData.m=m;return g;
}
export const CATS=[...new Set(Object.values(CAT).map(c=>c.cat))]; // reordered/extended by catalog-more.js
