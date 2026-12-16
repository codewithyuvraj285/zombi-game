// Lightweight, code-built horror zombie. Bone hierarchy is deliberately compatible
// with zombieModel.js so the existing walk/chase/attack/death animation code still works.
import * as THREE from 'three';

const mat = (color, roughness=.9, emissive=0) => new THREE.MeshToonMaterial({
  color, emissive, emissiveIntensity: emissive ? 1.4 : 0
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
// High-detail, reference-shaped survivor. Dense smooth geometry is concentrated on
// the face, hands, hoodie folds and footwear; the rig names stay compatible with animation.js.
export function createProceduralHero() {
  const root=new THREE.Group(); root.name='ProceduralOrangeHoodieHero';
  const B={};
  const bone=(n,p,x,y,z)=>{const b=new THREE.Bone();b.name=n;b.position.set(x,y,z);(p||root).add(b);B[n]=b;return b};
  const hips=bone('Hips',null,0,.88,0), spine=bone('Spine',hips,0,.08,0), head=bone('Head',spine,0,.52,0);
  bone('HeadEnd',head,0,.34,0);

  const material=(color,roughness=.82,metalness=0)=>new THREE.MeshToonMaterial({color});
  const hoodie=material(0xff5836,.92), hoodShade=material(0xe94b2d,.95), seam=material(0xc83f28), fabricLight=material(0xff7658,.96), fabricShade=material(0xe84a30,.98),
    cord=material(0x17191d,.72), black=material(0x111318,.9), pants=material(0x17191e,.94),
    pantsLight=material(0x24272d,.9), skin=material(0xb77b61,.82), skinLight=material(0xc98e73,.8),
    mask=material(0x080a0e,.98), hair=material(0x171417,.9), hairHi=material(0x292329,.85),
    white=material(0xf4f4f1,.48), rubber=material(0x303238,.9), eyeWhite=material(0xe9e7df,.5),
    iris=material(0x4c5d69,.35), pupil=material(0x101419,.25), metal=material(0x777d83,.38,.55);
  const mesh=(p,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;p.add(o);return o};
  const sphere=(p,m,x,y,z,sx,sy,sz,seg=28)=>{const n=Math.min(seg,18);return mesh(p,new THREE.SphereGeometry(1,n,Math.max(10,Math.floor(n*.7))),m,x,y,z,sx,sy,sz)};
  const tube=(p,points,r,m,segments=24)=>{const curve=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)));return mesh(p,new THREE.TubeGeometry(curve,Math.min(segments,16),r,5,false),m)};
  const rod=(p,m,a,b,r1,r2=r1,radial=16)=>{const A=new THREE.Vector3(...a),C=new THREE.Vector3(...b),d=C.clone().sub(A);const o=mesh(p,new THREE.CylinderGeometry(r2,r1,d.length(),Math.min(radial,12),1),m,...A.clone().add(C).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o};
  const rounded=(p,m,x,y,z,w,h,d,r=.035)=>{const g=new THREE.BoxGeometry(w,h,d,3,3,2);const o=mesh(p,g,m,x,y,z);o.geometry.computeVertexNormals();return o};

  // Waist, natural torso taper and a softly shaped sweatshirt rather than a cube.
  sphere(hips,pants,0,-.015,0,.255,.16,.19,28);
  const torso=mesh(spine,new THREE.CylinderGeometry(.255,.29,.64,24,8,true),hoodie,0,.19,0);
  torso.geometry.computeVertexNormals();
  sphere(spine,hoodie,0,.49,0,.285,.16,.205,32);
  sphere(spine,hoodie,0,-.105,0,.292,.105,.205,32);
  // Fine fabric grain/fold channels: closely spaced edge loops keep the sweatshirt surface smooth.
  for(let i=0;i<7;i++){
    const y=.30-i*.052, w=.19+Math.sin(i*.8)*.025;
    tube(spine,[[-w,y+.018,.177],[-w*.55,y-.008,.198],[0,y-.018,.205],[w*.55,y-.006,.198],[w,y+.016,.177]],.0032,i%2?fabricLight:fabricShade,40);
  }
  // Shoulder gathers and natural folds radiating from the armpits.
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const x=side*(.19+j*.018);
      tube(spine,[[side*.27,.40,.035],[x,.33,.11],[side*(.24-j*.018),.25,.16],[side*.20,.19,.17]],.0035,j%2?fabricShade:fabricLight,22);
    }
  }
  // Hem ribbing and fine parallel stitching.
  rounded(spine,hoodie,0,-.13,.004,.55,.085,.39,.04);
  for(let y of [-.165,-.145,-.125]) tube(spine,[[-.265,y,.13],[-.19,y,.183],[0,y,.198],[.19,y,.183],[.265,y,.13]],.0028,seam,32);
  // Kangaroo pocket, curved top opening and double-stitched outline.
  const pocket=rounded(spine,hoodie,0,.005,.195,.34,.17,.035,.035);
  pocket.rotation.x=-.08;
  tube(spine,[[-.17,.07,.216],[-.13,.105,.222],[0,.11,.225],[.13,.105,.222],[.17,.07,.216]],.004,seam,24);
  tube(spine,[[-.17,.07,.215],[-.14,-.055,.215],[0,-.075,.216],[.14,-.055,.215],[.17,.07,.215]],.0028,hoodShade,28);
  // Fine raised seam piping around the shoulder and collar joins.
  tube(spine,[[-.27,.43,.02],[-.22,.49,.12],[0,.52,.19],[.22,.49,.12],[.27,.43,.02]],.004,fabricLight,36);
  // Hood volume behind the head, inner lining, seams and gathered folds.
  sphere(spine,hoodie,0,.59,-.105,.30,.34,.19,36);
  sphere(spine,hoodShade,0,.60,-.055,.255,.295,.155,32);
  tube(spine,[[-.22,.48,-.01],[-.25,.62,.005],[-.19,.82,.0],[0,.91,-.01],[.19,.82,0],[.25,.62,.005],[.22,.48,-.01]],.012,seam,48);
  for(let s of [-1,1]){
    tube(spine,[[s*.23,.48,.01],[s*.26,.59,.02],[s*.22,.72,.015],[s*.16,.82,0]],.006,hoodShade,24);
    tube(spine,[[s*.25,.54,-.02],[s*.28,.66,-.06],[s*.22,.78,-.08]],.008,hoodie,20);
  }
  // Neck and realistic head silhouette.
  sphere(spine,skin,0,.53,.005,.105,.14,.105,24);
  sphere(head,skin,0,.045,.012,.205,.265,.178,36);
  sphere(head,skinLight,0,-.045,.11,.155,.12,.09,28);
  for(const s of [-1,1]){
    sphere(head,skin,s*.198,.025,0,.045,.075,.035,20);
    sphere(head,skinLight,s*.21,.025,.022,.022,.038,.018,16);
    // Eye sockets, eyelids, sclera, iris, pupils and catchlights.
    sphere(head,hoodShade,s*.083,.095,.16,.073,.067,.026,24);
    sphere(head,eyeWhite,s*.083,.095,.18,.055,.047,.018,24);
    sphere(head,iris,s*.083,.094,.196,.027,.035,.012,20);
    sphere(head,pupil,s*.083,.094,.206,.014,.025,.008,16);
    sphere(head,white,s*.074,.111,.214,.008,.01,.005,12);
    tube(head,[[s*.145,.13,.17],[s*.11,.151,.18],[s*.075,.154,.18],[s*.035,.135,.17]],.006,hairHi,16);
    tube(head,[[s*.14,.06,.172],[s*.09,.045,.18],[s*.04,.055,.18]],.004,skin,12);
  }
  // Mask with curved profile, nose bridge and subtle fabric seams.
  sphere(head,mask,0,-.075,.151,.158,.12,.048,32);
  tube(head,[[-.15,-.045,.17],[-.1,-.145,.18],[0,-.17,.19],[.1,-.145,.18],[.15,-.045,.17]],.003,black,28);
  tube(head,[[-.13,-.11,.188],[-.07,-.13,.197],[0,-.135,.2],[.07,-.13,.197],[.13,-.11,.188]],.002,hoodShade,24);
  // Dense layered wavy hair fringe and curls visible inside the hood.
  sphere(head,hair,0,.235,-.015,.205,.105,.17,32);
  for(let i=0;i<13;i++){
    const x=(i-6)*.028, y=.205+Math.sin(i*1.7)*.022, z=.11+Math.cos(i*.8)*.025;
    const curl=sphere(head,i%3===0?hairHi:hair,x,y,z,.034,.052,.035,16);
    curl.rotation.z=(i-6)*-.055;
  }
  for(let s of [-1,1]) for(let i=0;i<4;i++){
    const x=s*(.17+i*.006),y=.18-i*.045;
    sphere(head,hair,x,y,.005,.035,.045,.055,16);
  }
  // Hoodie drawstrings, metal eyelets and end caps.
  for(let s of [-1,1]){
    const x=s*.065;
    const eyelet=mesh(spine,new THREE.TorusGeometry(.012,.003,8,18),metal,x,.43,.207);eyelet.rotation.x=Math.PI/2;
    tube(spine,[[x,.42,.212],[x+s*.004,.30,.225],[x+s*.006,.12,.226],[x+s*.004,-.005,.224]],.008,cord,28);
    sphere(spine,black,x+s*.004,-.012,.224,.011,.018,.011,12);
  }
  // Sleeves are rigged in upper/lower sections, with tapered shapes and cuff ribbing.
  const arms={};
  for(const side of ['Left','Right']){
    const s=side==='Left'?-1:1;
    const arm=bone(side+'Arm',spine,s*.285,.34,0), fore=bone(side+'ForeArm',arm,s*.015,-.31,.012), hand=bone(side+'Hand',fore,s*.005,-.285,.018);
    arms[side]={arm,fore,hand};
    const upper=sphere(arm,hoodie,s*.005,-.145,-.005,.112,.205,.115,28);
    upper.rotation.z=-s*.12;
    rod(arm,hoodie,[s*.005,-.08,0],[s*.018,-.32,.012],.105,.079,40);
    for(let j=0;j<5;j++){
      const yy=-.13-j*.035,rr=.075-j*.004;
      tube(arm,[[s*-.055,yy,.045],[0,yy-.012,.092],[s*.055,yy,.045]],.0028,j%2?fabricLight:fabricShade,18);
    }
    rod(fore,hoodie,[0,-.045,0],[s*.005,-.235,.012],.079,.061,40);
    for(let j=0;j<4;j++){
      const yy=-.09-j*.036;
      tube(fore,[[-.045,yy,.03],[0,yy-.009,.065],[.045,yy,.03]],.0026,j%2?fabricLight:fabricShade,16);
    }
    // Cuff with several close rib lines.
    rod(fore,hoodie,[s*.005,-.245,.012],[s*.005,-.315,.012],.064,.064,20);
    for(let j=0;j<3;j++) tube(fore,[[s*-.047,-.26-j*.018,.025],[0,-.26-j*.018,.065],[s*.047,-.26-j*.018,.025]],.0025,hoodShade,12);
    // Anatomical wrist, palm, thumb and five individually modelled fingers.
    sphere(hand,skin,0,-.035,.02,.065,.075,.047,24);
    for(let f=0;f<4;f++){
      const fx=(f-1.5)*.027, len=[.073,.088,.083,.067][f];
      rod(hand,skin,[fx,-.075,.027],[fx+s*.004,-.075-len,.03],.012,.009,12);
      sphere(hand,skin,fx+s*.004,-.075-len,.03,.010,.012,.01,12);
      // Fingernail inset.
      sphere(hand,skinLight,fx+s*.004,-.075-len*.72,.039,.005,.012,.003,10);
    }
    rod(hand,skin,[s*-.055,-.02,.02],[s*-.085,-.075,.045],.016,.012,12);
    sphere(hand,skin,s*-.085,-.075,.045,.012,.014,.012,12);
  }
  // Tailored black trousers: separate thighs, knees, calves, ankle cuffs and seam piping.
  const legs={};
  for(const side of ['Left','Right']){
    const s=side==='Left'?-1:1,x=s*.14;
    const upper=bone(side+'UpLeg',hips,x,-.08,0),lower=bone(side+'Leg',upper,0,-.39,0),foot=bone(side+'Foot',lower,0,-.35,.015),ball=bone(side+'Ball',foot,0,-.055,.11);
    legs[side]={upper,lower,foot,ball};
    sphere(upper,pants,0,-.16,0,.132,.225,.13,28);
    rod(upper,pants,[0,-.08,0],[0,-.39,0],.125,.102,40);
    for(let j=0;j<5;j++){
      const yy=-.12-j*.048;
      tube(upper,[[-.085,yy,.045],[-.035,yy-.014,.105],[.035,yy-.01,.105],[.085,yy+.008,.045]],.0025,pantsLight,20);
    }
    sphere(lower,pants,0,-.07,0,.105,.13,.108,24);
    rod(lower,pants,[0,-.07,0],[0,-.34,.005],.102,.079,40);
    for(let j=0;j<4;j++){
      const yy=-.12-j*.05;
      tube(lower,[[-.065,yy,.05],[0,yy-.012,.09],[.065,yy,.05]],.0024,pantsLight,18);
    }
    // Knee shaping and stitched side seam.
    sphere(lower,pantsLight,0,-.105,.075,.072,.065,.018,20);
    tube(upper,[[s*.105,-.04,.055],[s*.112,-.2,.06],[s*.095,-.34,.055]],.0025,pantsLight,20);
    tube(lower,[[s*.075,-.03,.045],[s*.078,-.18,.045],[s*.07,-.31,.04]],.002,pantsLight,18);
    sphere(lower,pants,0,-.34,.005,.085,.065,.09,20);
    // Shoe silhouette, rubber outsole, midsole, toe cap, tongue and lace eyelets.
    rounded(foot,rubber,0,-.052,.085,.205,.075,.36,.035);
    rounded(foot,white,0,-.018,.09,.205,.075,.35,.035);
    sphere(foot,white,0,.002,.205,.099,.055,.13,24);
    rounded(foot,white,0,.028,-.015,.12,.085,.19,.025);
    rounded(foot,rubber,0,-.073,.085,.212,.028,.37,.012);
    rounded(foot,white,0,.035,.045,.09,.018,.16,.01);
    // tongue and lace rows.
    rounded(foot,white,0,.045,.035,.075,.025,.18,.012);
    for(let l=0;l<5;l++){
      const z=.13-l*.047;
      tube(foot,[[-.043,.05,z-.018],[0,.063,z],[.043,.05,z+.018]],.004,white,10);
      sphere(foot,metal,-.047,.05,z,.005,.005,.005,8);sphere(foot,metal,.047,.05,z,.005,.005,.005,8);
    }
    // Side stripe details on each shoe.
    tube(foot,[[-.095,.012,.16],[-.105,.018,.08],[-.09,.02,.005],[-.07,.018,-.06]],.009,rubber,20);
    tube(foot,[[.095,.012,.16],[.105,.018,.08],[.09,.02,.005],[.07,.018,-.06]],.009,rubber,20);
  }
  root.updateMatrixWorld(true);
  return {root,bones:B};
}
