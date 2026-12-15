// Lightweight, code-built horror zombie. Bone hierarchy is deliberately compatible
// with zombieModel.js so the existing walk/chase/attack/death animation code still works.
import * as THREE from 'three';

const mat = (color, roughness=.9, emissive=0) => new THREE.MeshStandardMaterial({
  color, roughness, metalness:0, emissive, emissiveIntensity: emissive ? 1.4 : 0
});
const skin = mat(0x65745a), darkSkin = mat(0x303b31), cloth = mat(0x292d36),
  torn = mat(0x51403b), bone = mat(0xc9c4a5), eye = mat(0xff3020,.35,0x9b0800),
  black = mat(0x100e12), blood = mat(0x501719);
const sphere = (parent, name, pos, scale, material, seg=12) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1,seg,Math.max(8,seg>>1)),material);
  mesh.name=name; mesh.position.set(...pos); mesh.scale.set(...scale); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
};
const capsule = (parent, name, a, b, radius, material) => {
  const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), d=B.clone().sub(A);
  const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(radius,Math.max(.01,d.length()-radius*2),4,8),material);
  mesh.name=name; mesh.position.copy(A).add(B).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  mesh.castShadow=true; parent.add(mesh); return mesh;
};
const makeBone=(name,parent,pos)=>{const b=new THREE.Bone();b.name='mixamorig'+name;b.position.set(...pos);(parent||root).add(b);return b};
let root;

export function createScaryZombie() {
  root=new THREE.Group(); root.name='ProceduralHorrorZombie';
  const hips=makeBone('Hips',null,[0,.92,0]);
  const spine=makeBone('Spine',hips,[0,.04,0]);
  const head=makeBone('Head',spine,[0,.62,0]);
  sphere(hips,'tattered pelvis',[0,-.03,0],[.25,.24,.19],cloth);
  sphere(spine,'ragged torso',[0,.2,0],[.34,.48,.22],cloth);
  sphere(spine,'exposed chest',[0,.18,.205],[.18,.22,.035],darkSkin);
  // Torn shirt panels and ripped collar
  for(let s of [-1,1]){
    const flap=sphere(spine,'torn shirt',[s*.24,-.05,.04],[.12,.32,.16],s<0?torn:cloth);
    flap.rotation.z=s*.18;
  }
  sphere(spine,'neck',[0,.53,0],[.13,.2,.13],darkSkin);
  sphere(head,'decayed skull',[0,.12,.015],[.29,.34,.25],skin,16);
  sphere(head,'jaw',[0,-.12,.16],[.22,.13,.16],darkSkin,12);
  // Deep sockets and unmistakable glowing red eyes
  for(const s of [-1,1]){
    sphere(head,'eye socket',[s*.115,.19,.218],[.105,.09,.045],black,12);
    sphere(head,'glowing eye',[s*.115,.19,.257],[.058,.052,.025],eye,12);
    sphere(head,'eye glint',[s*.13,.21,.279],[.015,.014,.008],bone,8);
    sphere(head,'cheek wound',[s*.22,-.015,.19],[.055,.085,.035],blood,8);
  }
  sphere(head,'nose wound',[0,.075,.265],[.07,.1,.04],darkSkin,8);
  sphere(head,'open mouth',[0,-.105,.286],[.15,.07,.035],black,10);
  for(let i=-2;i<=2;i++) capsule(head,'broken teeth',[i*.045,-.09,.31],[i*.045+.006,-.14,.31],.018,bone);
  // Uneven, jagged hair tufts
  for(let i=0;i<7;i++){
    const x=(i-3)*.075;
    const tuft=new THREE.Mesh(new THREE.ConeGeometry(.075,.24,5),black);
    tuft.position.set(x,.43-Math.abs(i-3)*.025,-.015); tuft.rotation.z=(i-3)*-.12; tuft.castShadow=true; head.add(tuft);
  }
  for(const [side,x] of [['Left',-.29],['Right',.29]]){
    const arm=makeBone(side+'Arm',spine,[x,.38,0]);
    capsule(arm,'rotting upper arm',[0,-.02,0],[x*.22,-.36,.025],.105,skin);
    const fore=makeBone(side+'ForeArm',arm,[x*.22,-.36,.025]);
    capsule(fore,'exposed forearm',[0,0,0],[x*.2,-.38,.05],.075,darkSkin);
    sphere(fore,'claw hand',[x*.2,-.42,.08],[.105,.12,.09],skin);
    for(let k=-1;k<=1;k++) capsule(fore,'long claw',[x*.2+k*.045,-.45,.12],[x*.2+k*.065,-.59,.16],.018,bone);
    const leg=makeBone(side+'UpLeg',hips,[x*.42,-.13,0]);
    capsule(leg,'ragged thigh',[0,0,0],[0,-.39,0],.14,cloth);
    const shin=makeBone(side+'Leg',leg,[0,-.39,0]);
    capsule(shin,'rotting shin',[0,0,0],[0,-.39,.035],.09,skin);
    sphere(shin,'heavy boot',[0,-.42,.11],[.14,.09,.23],black);
  }
  root.updateMatrixWorld(true);
  return root;
}


export function addCuteHeroDetails(head) {
  if (!head || head.userData.cuteDetails) return;
  head.userData.cuteDetails = true;
  const face = new THREE.Group();
  face.name = 'CuteAnimeFaceDetails';
  face.position.set(0, .055, .16);
  const white = new THREE.MeshToonMaterial({color:0xffffff});
  const iris = new THREE.MeshToonMaterial({color:0x252d49});
  const shine = new THREE.MeshBasicMaterial({color:0xffffff});
  const blush = new THREE.MeshToonMaterial({color:0xf28c9b, transparent:true, opacity:.72});
  const hair = new THREE.MeshToonMaterial({color:0x26334d});
  const add = (geo, material, x,y,z,sx,sy,sz) => {
    const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;face.add(m);return m;
  };
  for (const x of [-.085,.085]) {
    add(new THREE.SphereGeometry(.052,14,10),white,x,0,.012,.82,1.18,.42);
    add(new THREE.SphereGeometry(.031,14,10),iris,x,.002,.035,.82,1.12,.38);
    add(new THREE.SphereGeometry(.012,10,8),shine,x-.008,.016,.047,1,1, .55);
    add(new THREE.SphereGeometry(.024,12,8),blush,x*1.9,-.075,.008,1.5,.55,.22);
  }
  // Small anime fringe tufts; subtle enough to sit over the imported hairstyle.
  for (let i=-1;i<=1;i++) {
    const tuft=new THREE.Mesh(new THREE.ConeGeometry(.045,.13,7),hair);
    tuft.position.set(i*.075,.12,.005);tuft.rotation.z=i*.32;tuft.castShadow=true;face.add(tuft);
  }
  head.add(face);
}


// Detailed lightweight procedural survivor hero.
export function createProceduralHero() {
  const root=new THREE.Group();root.name='ProceduralOrangeHoodieHero';const B={};
  const bone=(n,p,x,y,z)=>{const b=new THREE.Bone();b.name=n;b.position.set(x,y,z);(p||root).add(b);B[n]=b;return b};
  const hips=bone('Hips',null,0,.88,0),spine=bone('Spine',hips,0,.08,0),head=bone('Head',spine,0,.52,0);bone('HeadEnd',head,0,.34,0);
  const mat=(c,r=.85)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
  const orange=mat(0xff552e),orangeDark=mat(0xd83b24),black=mat(0x101116),pants=mat(0x17191f),skin=mat(0xc98e70),white=mat(0xf1f2f4,.55),sole=mat(0x343943),hair=mat(0x17151a),eye=mat(0xf8f8f5,.4);
  const mesh=(p,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;p.add(o);return o};
  const sph=(p,m,x,y,z,sx,sy,sz)=>mesh(p,new THREE.SphereGeometry(1,16,12),m,x,y,z,sx,sy,sz);
  const rod=(p,m,a,b,r)=>{const A=new THREE.Vector3(...a),C=new THREE.Vector3(...b),d=C.clone().sub(A),o=mesh(p,new THREE.CylinderGeometry(r,r,d.length(),9),m,...A.clone().add(C).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o};
  sph(spine,orange,0,.18,0,.29,.38,.19);sph(spine,orangeDark,0,.43,-.015,.245,.12,.19);
  mesh(spine,new THREE.BoxGeometry(.34,.12,.025),orangeDark,0,-.02,.19,.9,1,.5);
  sph(head,orange,0,.04,-.095,.285,.34,.25);sph(head,skin,0,.055,.105,.205,.245,.17);
  mesh(head,new THREE.BoxGeometry(.31,.17,.035),black,0,-.075,.255,.95,1,.55);
  sph(head,hair,0,.28,-.005,.22,.12,.18);
  for(const s of [-1,1]){sph(head,eye,s*.083,.105,.258,.055,.075,.025);sph(head,black,s*.083,.105,.282,.022,.05,.012);sph(head,white,s*.075,.13,.294,.012,.016,.006);sph(head,hair,s*.11,.29,.04,.09,.1,.1)}
  for(let i=-2;i<=2;i++){const t=mesh(head,new THREE.ConeGeometry(.055,.16,6),hair,i*.075,.32,.08);t.rotation.z=-i*.18}
  const rim=mesh(head,new THREE.TorusGeometry(.245,.035,8,24,Math.PI),orange,0,.06,.13);rim.rotation.z=Math.PI;
  for(const s of [-1,1])rod(spine,black,[s*.075,.34,.19],[s*.065,.06,.205],.009);
  for(const side of ['Left','Right']){const sign=side==='Left'?-1:1,arm=bone(side+'Arm',spine,sign*.29,.31,0),fore=bone(side+'ForeArm',arm,sign*.015,-.31,.015),hand=bone(side+'Hand',fore,sign*.01,-.28,.015);
    sph(arm,orange,sign*.015,-.14,0,.105,.2,.12);sph(fore,orange,sign*.005,-.13,0,.085,.19,.095);sph(hand,skin,0,-.025,.015,.075,.09,.065);
    for(let f=0;f<4;f++)sph(hand,skin,sign*(f-1.5)*.028,-.105,.035,.018,.055,.018)}
  for(const side of ['Left','Right']){const sign=side==='Left'?-1:1,x=sign*.14,upper=bone(side+'UpLeg',hips,x,-.08,0),lower=bone(side+'Leg',upper,0,-.39,0),foot=bone(side+'Foot',lower,0,-.35,.015),ball=bone(side+'Ball',foot,0,-.055,.11);
    sph(upper,pants,0,-.18,0,.13,.24,.13);sph(lower,pants,0,-.16,0,.105,.23,.11);
    mesh(foot,new THREE.BoxGeometry(.19,.105,.32),white,0,-.01,.075);mesh(foot,new THREE.BoxGeometry(.195,.035,.33),sole,0,-.06,.075);
    for(let k=0;k<3;k++)rod(foot,white,[-.06+k*.06,.035,.16],[-.04+k*.06,-.005,.02],.008);sph(ball,white,0,0,.015,.07,.04,.06)}
  root.updateMatrixWorld(true);return {root,bones:B};
}
