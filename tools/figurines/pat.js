/* Pat, le robot guide : modèle 3D à facettes, comme les champions (choix de l'utilisateur).
   Filmé par film.html ; le jeu n'affiche que les images obtenues. */
const T=THREE,P2=Math.PI*2;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const C=h=>new T.Color(h).convertSRGBToLinear();
const COL={cu:"#cf6a33",cuD:"#7a3820",wo:"#7d4c28",woD:"#4a2b17",ac:"#8fa2af",mo:"#6a9a2c",le:"#8fc03e",noir:"#0d1c27",cad:"#fbeed3",enc:"#4a2c19"};
const noise=(x,y,z)=>(Math.sin(x*2.3+y*1.7)+Math.sin(y*3.1-z*2.2+1.3)+Math.sin(z*2.7+x*1.1+4))/3;
const MAT={};
for(const k in COL){const metal=/^(cu|ac)/.test(k);MAT[k]=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:metal?.5:.85,metalness:metal?.25:0});MAT[k].envMapIntensity=.5;}
/* couleur : vert-de-gris dans les creux du cuivre, petites nuances partout */
function put(par,geo,k,o={}){const g=geo.index?geo.toNonIndexed():geo;g.computeVertexNormals();
 const p=g.attributes.position,a=new Float32Array(p.count*3),c=C(COL[k]),pa=C("#5fae98"),t=new T.Color();const per=3;
 const j0=o.j===undefined?0:o.j;
 for(let i=0;i<p.count;i+=per){let x=0,y=0,z=0;for(let q=0;q<per;q++){x+=p.getX(i+q)/per;y+=p.getY(i+q)/per;z+=p.getZ(i+q)/per;}
  t.copy(c);if(k==="cu"&&o.pat){const v=T.MathUtils.smoothstep(noise(x*1.5,y*1.5,z*1.5)+(y-o.pat)*.55,.05,.6);t.lerp(pa,v*.8);}
  const s=1+j0+(rnd()-.5)*.2;for(let q=0;q<per;q++){a[(i+q)*3]=t.r*s;a[(i+q)*3+1]=t.g*s;a[(i+q)*3+2]=t.b*s;}}
 g.setAttribute("color",new T.BufferAttribute(a,3));const m=new T.Mesh(g,MAT[k]);m.castShadow=m.receiveShadow=true;if(k==="noir")m.castShadow=false;
 if(o.p)m.position.set(...o.p);if(o.r)m.rotation.set(...o.r);if(o.s)m.scale.set(...o.s);par.add(m);
 return m;}
const grp=(par,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);par.add(g);return g;};
const lathe=(pts,n,a,b)=>new T.LatheGeometry(pts.map(q=>new T.Vector2(...q)),n,a,b);
const rrect=(w,h,r)=>{const s=new T.Shape(),x=w/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);return s;};
const ext=(s,d,b=.05,cs)=>new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:1,curveSegments:cs||3});
const ball=(par,r,k,p,o={})=>put(par,new T.IcosahedronGeometry(r,1),k,Object.assign({p},o));
function moustache(par,y,z,k=1,droop=0){for(const s of[-1,1]){const q=new T.Shape(),f=(x,v)=>[s*x/46*k,(-v-(droop*x*x/60))/46*k];
 q.moveTo(...f(0,0));q.bezierCurveTo(...f(10,-9),...f(28,-8),...f(36,3));q.bezierCurveTo(...f(41,10),...f(50,12),...f(58,7));q.bezierCurveTo(...f(53,21),...f(34,27),...f(18,21));q.bezierCurveTo(...f(10,18),...f(4,13),...f(0,8));
 put(par,ext(q,.13,.07,3),"ac",{p:[0,y,z],r:[-.08,s*.3,0]});}}
function leaf(par,p,r,s=1){const g=grp(par,...p);g.rotation.set(...r);g.scale.setScalar(s);for(const d of[-1,1]){const q=new T.Shape();q.moveTo(0,0);q.quadraticCurveTo(d*.24,.28,0,.66);q.lineTo(0,0);put(g,ext(q,.02,.012,3),"le",{r:[0,d*.45,0],j:d*.09});}}
function moss(par,p,r=.3,n=9){const g=grp(par,...p);for(let i=0;i<n;i++){const a=i*2.4,d=r*Math.sqrt(i/n);ball(g,r*(.42+rnd()*.22),"mo",[Math.cos(a)*d*1.35,Math.sin(i*1.7)*r*.12,Math.sin(a)*d],{s:[1,.72,1],j:(rnd()-.5)*.35});}return g;}
function helice(par,y){put(par,new T.CylinderGeometry(.075,.11,.5,6),"cuD",{p:[0,y,0]});const h=grp(par,0,y+.28,0);ball(h,.17,"cu",[0,0,0]);for(const s of[0,1]){const b=grp(h);b.rotation.y=s*Math.PI;const q=new T.Shape();q.moveTo(.08,-.08);q.bezierCurveTo(.5,-.24,1.2,-.24,1.32,-.04);q.bezierCurveTo(1.36,.14,.6,.2,.08,.08);put(b,ext(q,.05,.025),"wo",{r:[Math.PI/2-.28,0,0],p:[0,.02,0],j:s?.1:-.05});}return h;}
/* écran et yeux */
const GLOW=new T.MeshBasicMaterial({color:C("#9ff6ff"),toneMapped:false}),HAL=new T.MeshBasicMaterial({color:C("#39b9d6"),transparent:true,opacity:.34,toneMapped:false});
function face(par,y,z,e,shape,rim){put(par,ext(shape(rim),.42,.07,6),"cuD",{p:[0,y,z-.42]});put(par,ext(shape(0),.06,.02,6),"noir",{p:[0,y,z+.045]});
 const g=grp(par,0,y,z+.135),E={};
 const S={calme(){const s=new T.Shape();s.moveTo(-.24,.1);s.quadraticCurveTo(0,.19,.24,.1);s.lineTo(.24,-.05);s.absarc(0,-.05,.24,0,-Math.PI,true);return s;},montre(){const s=new T.Shape();s.absellipse(0,0,.24,.3,0,P2);return s;},content(){const s=new T.Shape();s.absarc(0,-.15,.31,.25,Math.PI-.25,false);s.absarc(0,-.15,.17,Math.PI-.3,.3,true);return s;}};
 for(const m of["calme","montre","content","pense"]){const q=grp(g);E[m]=q;for(const s of[-1,1]){const k=m==="pense"?"calme":m,ge=new T.ShapeGeometry(S[k](),20);const o=grp(q,s*e,0,0);if(m==="pense"){o.scale.set(1,s>0?.55:1.05,1);o.position.y=s>0?-.02:.06;}o.add(new T.Mesh(ge,GLOW));const h=new T.Mesh(ge,HAL);h.scale.set(1.3,1.3,1);h.position.z=-.006;o.add(h);}}
 return{g,E};}
/* bras : épaule, coude, main ; le doigt ne sort que pour montrer */
function arm(par,s,x,y,l=.62){const a=grp(par,s*x,y,0);ball(a,.17,"cu",[0,0,0]);const cap=(g)=>put(g,new T.CapsuleGeometry(.105,l-.1,2,7),"wo",{p:[0,-l/2,0]});cap(a);const b=grp(a,0,-l,0);ball(b,.15,"cuD",[0,0,0]);cap(b);const h=grp(b,0,-l-.1,0);ball(h,.27,"cu",[0,0,0],{pat:.35});put(h,new T.CylinderGeometry(.2,.16,.14,8),"cuD",{p:[0,.2,0]});
 const f=put(h,new T.CapsuleGeometry(.09,.3,2,7),"cu",{p:[0,-.35,0]});put(h,new T.CapsuleGeometry(.08,.1,2,7),"cu",{p:[s*-.2,-.08,.13],r:[0,0,s*-.9]});return{a,b,f,s};}
const riv=(par,n,r,y,k="cuD",a0=0)=>{for(let i=0;i<n;i++){const a=a0+i/n*P2;ball(par,.055,k,[Math.sin(a)*r,y,Math.cos(a)*r]);}};
const BUILD={
tonneau(R){const H=grp(R,0,2.35,0);put(H,new T.IcosahedronGeometry(1.22,3),"cu",{s:[1.04,.98,.98],pat:.65});
 put(H,lathe([[1.255,-.05],[1.3,-.05],[1.3,.05],[1.255,.05]],20,.5,P2-1),"cuD",{r:[0,0,Math.PI/2],s:[.955,1,.97]});
 const Y=face(H,.02,1.12,.42,r=>rrect(1.72+r*2,1.06+r*2,.32+r),.12);moustache(H,-.66,1.12);
 moss(H,[.72,.93,.35],.3,10).rotation.z=-.62;leaf(H,[.62,1.05,.42],[.2,.3,-.2],.95);leaf(H,[.86,.94,.4],[.1,0,-1],.75);leaf(H,[.7,1.05,.15],[-.5,0,-.5],.7);
 const h=helice(H,1.38);
 const pr=[[.62,-.95],[.8,-.6],[.88,-.1],[.8,.42],[.68,.72]];put(R,lathe(pr.map(([r,y])=>[r*.95,y]).concat([[0,.72]]),24),"enc",{p:[0,.35,0]});put(R,new T.CylinderGeometry(.6,.6,.05,24),"woD",{p:[0,-.6,0]});
 const N=12;for(let i=0;i<N;i++)put(R,lathe(pr,1,i/N*P2+.025,P2/N-.05),"wo",{p:[0,.35,0],j:(rnd()-.5)*.3});
 for(const[y,r0,r1]of[[-.28,.86,.94],[.66,.9,.82]]){const b=[[r0-.05,-.1],[r0+.05,-.1],[(r0+r1)/2+.07,0],[r1+.05,.1],[r1-.05,.1]];put(R,lathe(b,16),"cu",{p:[0,y,0],pat:.5});riv(R,8,(r0+r1)/2+.07,y,"cuD",.39);}
 put(R,new T.CylinderGeometry(.34,.18,.3,8),"cu",{p:[0,-.76,0]});ball(R,.14,"cuD",[0,-.95,0]);put(R,new T.CylinderGeometry(.42,.5,.24,10),"cuD",{p:[0,1.14,0]});
 return{H,Y,h,L:[arm(R,-1,.92,.72),arm(R,1,.92,.72)]};}
};
const POSE={calme:[[.5,-.3,0],[.5,-.3,0]],montre:[[.5,-.3,0],[1.2,.42,-.25]],content:[[1.05,1.3,-.1],[1.05,1.3,-.1]],pense:[[.5,-.3,0],[.62,2.72,-.62]]};
