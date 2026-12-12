/* Three outdoor exhibits. Their measured surfaces, hair and silk are fixed in the park's metre coordinate system. */
(() => {
  'use strict';
  const pi=Math.PI,tau=2*pi;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  function smooth(a,b,v){const x=clamp((v-a)/(b-a));return x*x*(3-2*x);}
  function random(seed){let s=seed>>>0;return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
  function frame(T,scene,stop){const g=new T.Group();g.name='异象 · '+stop.name;g.position.set(stop.focus.x,stop.focus.y||0,stop.focus.z);g.rotation.y=stop.heading-(stop.side<0?-1:1)*pi/2;scene.add(g);return g;}
  function unpack(T,file){
    const view=new DataView(file);if(view.getUint32(0)!==0x574a4f47)throw Error('景观模型文件头无效');const size=view.getUint32(4,true),base=8+size;
    const descriptions=JSON.parse(new TextDecoder().decode(new Uint8Array(file,8,size))),mesh={};
    for(const [name,d] of Object.entries(descriptions)){
      const geo=new T.BufferGeometry(),p=new Int16Array(file,base+d.p,d.n*3),uv=new Uint16Array(file,base+d.u,d.n*2);
      const packed=d.wide?new Uint32Array(file,base+d.f,d.i):new Uint16Array(file,base+d.f,d.i);let faces=packed;
      if(name!=='hand'){const width=name.startsWith('float')?142:119,last=d.n-width;faces=new Uint16Array(packed.length+(width-3)*6);faces.set(packed);let k=packed.length;for(let j=1;j<width-2;j++){faces[k++]=0;faces[k++]=j;faces[k++]=j+1;faces[k++]=last;faces[k++]=last+j+1;faces[k++]=last+j;}}
      geo.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(p,v=>v/26000),3));geo.setAttribute('uv',new T.BufferAttribute(uv,2,true));geo.setIndex(new T.BufferAttribute(faces,1));geo.computeVertexNormals();geo.computeBoundingSphere();mesh[name]=geo;
    }return mesh;
  }
  function reducedLoft(T,source,wide,rows,across,down){const p=source.attributes.position,uv=source.attributes.uv,P=[],U=[],I=[];
    for(let y=0;y<down;y++)for(let x=0;x<across;x++){const k=Math.round(y/(down-1)*(rows-1))*wide+Math.round(x/(across-1)*(wide-1));P.push(p.getX(k),p.getY(k),p.getZ(k));U.push(uv.getX(k),uv.getY(k));if(x<across-1&&y<down-1){const j=y*across+x,l=j+across;I.push(j,l,j+1,j+1,l,l+1);}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();return g;}
  function smallPhalanx(T,source,minU,maxU,baseV){const p=source.attributes.position,uv=source.attributes.uv,faces=source.index,P=[],U=[],I=[],mapped=new Map();
    for(let j=0;j<faces.count;j+=3){const triangle=[faces.getX(j),faces.getX(j+1),faces.getX(j+2)];if(!triangle.every(i=>uv.getX(i)>=minU&&uv.getX(i)<=maxU&&uv.getY(i)>baseV))continue;for(const i of triangle){if(!mapped.has(i)){mapped.set(i,P.length/3);P.push(p.getX(i),p.getY(i),p.getZ(i));U.push(uv.getX(i),uv.getY(i));}I.push(mapped.get(i));}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)*.5,-b.min.y,-(b.min.z+b.max.z)*.5);g.computeVertexNormals();g.computeBoundingBox();return g;}
  function contactRing(T,group,actor,m){
    actor.updateMatrix();const pos=m.geometry.attributes.position,indices=m.geometry.index,world=new T.Vector3(),baseH=new Float32Array(pos.count),slot=[];
    for(let i=0;i<pos.count;i++)baseH[i]=world.fromBufferAttribute(pos,i).applyMatrix4(actor.matrix).y;
    for(let i=0;i<indices.count;i+=3){const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);if(Math.min(baseH[a],baseH[b],baseH[c])<.36&&Math.max(baseH[a],baseH[b],baseH[c])>-.36)slot.push(a,b,c);}
    const g=new T.BufferGeometry(),P=new T.BufferAttribute(new Float32Array(slot.length*6),3).setUsage(T.DynamicDrawUsage),F=new T.BufferAttribute(new Float32Array(slot.length*2),1).setUsage(T.DynamicDrawUsage);g.setAttribute('position',P);g.setAttribute('band',F);
    const mat=new T.ShaderMaterial({uniforms:{t:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:'attribute float band;varying float b;varying vec2 p;void main(){b=band;p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float t;varying float b;varying vec2 p;void main(){float patchy=.5+.5*sin(p.x*4.+p.y*3.4+sin(p.y*6.3)-t*.54);float a=(1.-smoothstep(.08,1.,b))*(.029+.13*smoothstep(.49,.91,patchy));gl_FragColor=vec4(.36,.39,.34,a);\n#include <colorspace_fragment>\n}'});
    const mesh=new T.Mesh(g,mat);mesh.name='随呼吸变化的真实吃水线';mesh.userData.parkWaterPart=true;mesh.frustumCulled=false;mesh.renderOrder=.54;group.add(mesh);const points=[new T.Vector3(),new T.Vector3(),new T.Vector3()],cross=[new T.Vector3(),new T.Vector3()],v1=new T.Vector3(),v2=new T.Vector3(),n=new T.Vector3();let last=-999;
    return t=>{mat.uniforms.t.value=t;if(Math.abs(t-last)<.095)return;last=t;actor.updateMatrix();let emitted=0;const h=.003;
      for(let j=0;j<slot.length;j+=3){for(let q=0;q<3;q++)m.getVertexPosition(slot[j+q],points[q]).applyMatrix4(actor.matrix);let count=0;for(let q=0;q<3&&count<2;q++){const a=points[q],b=points[(q+1)%3];if((a.y<h)===(b.y<h))continue;cross[count++].copy(a).lerp(b,(h-a.y)/(b.y-a.y));}if(count!==2)continue;
        n.copy(v1.subVectors(points[1],points[0])).cross(v2.subVectors(points[2],points[0])).normalize();const len=Math.hypot(n.x,n.z);if(len<.15)continue;const dx=n.x/len*.15,dz=n.z/len*.15,A=cross[0],B=cross[1];
        for(const code of [0,1,2,2,1,3]){const pt=code%2?B:A,outer=code>=2?1:0;P.setXYZ(emitted,pt.x+dx*outer,h+.014,pt.z+dz*outer);F.setX(emitted,outer);emitted++;}}
      P.needsUpdate=F.needsUpdate=true;g.setDrawRange(0,emitted);mesh.userData.waterlineSegments=emitted/6;};
  }

  // Continuous tapered curved surfaces share buffers by material. Each strand has
  // a real cross section and a parallel-transported frame, including its ends.
  class Tubes{
    constructor(T,root){this.T=T;this.root=root;this.batches=new Map();}
    add(material,knots,radii,steps=12,sides=7){
      const T=this.T,points=knots.map(p=>new T.Vector3(...p));const curve=new T.CatmullRomCurve3(points,false,'centripetal');const frames=curve.computeFrenetFrames(steps,false),tan=frames.normals,bin=frames.binormals;let b=this.batches.get(material);if(!b){b={p:[],n:[],u:[],i:[]};this.batches.set(material,b);}const base=b.p.length/3,axis=new T.Vector3(),normal=new T.Vector3(),length=curve.getLength();
      for(let j=0;j<=steps;j++){
        const f=j/steps,at=f*(radii.length-1),index=Math.min(radii.length-2,Math.floor(at)),r=radii[index]+(radii[index+1]-radii[index])*(at-index);curve.getPointAt(f,axis);
        for(let k=0;k<=sides;k++){const a=tau*k/sides;normal.copy(tan[j]).multiplyScalar(Math.cos(a)).addScaledVector(bin[j],Math.sin(a));b.p.push(axis.x+r*normal.x,axis.y+r*normal.y,axis.z+r*normal.z);b.n.push(normal.x,normal.y,normal.z);b.u.push(k/sides,f*Math.max(1,length/Math.max(.0001,radii[0]*12)));if(k<sides&&j<steps){const q=base+j*(sides+1)+k,o=q+sides+1;b.i.push(q,q+1,o,q+1,o+1,o);}}
      }return curve;
    }
    done(){const T=this.T;for(const [material,b] of this.batches){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));g.setIndex(b.i);g.computeBoundingSphere();const m=new T.Mesh(g,material);this.root.add(m);}this.batches.clear();}
  }
  function build(T,scene,stops,helpers={}){
    const rootPath='assets/late-organic/',manager=helpers.loadingManager||helpers.manager||T.DefaultLoadingManager,loader=new T.TextureLoader(manager);const pending=[],errors=[],maps=new Map();
    const groups=stops.slice(4,7).map(s=>frame(T,scene,s));const hands=[],floating=[],cocoons=[],water=[],ripples=[];
    function texture(name,data=false,repeat=false){const key=[name,data,repeat].join('|');if(maps.has(key))return maps.get(key);const url=(name[0]==='@'?'assets/landmarks/'+name.slice(1):rootPath+name)+'.webp';let completed;pending.push(new Promise(r=>completed=r));const t=loader.load(url,completed,undefined,()=>{errors.push(url);completed();});t.colorSpace=data?T.NoColorSpace:T.SRGBColorSpace;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(6,helpers.renderer?.capabilities.getMaxAnisotropy()||4);maps.set(key,t);return t;}
    function surface(map,color,fill=.11,rough=.78,metal=0){const m=new T.MeshStandardMaterial({map,color,roughness:rough,metalness:metal,side:T.DoubleSide});if(map&&fill){m.emissive.set(color);m.emissiveMap=map;m.emissiveIntensity=fill;}return m;}
    const photo=texture('hand-back'),palmar=texture('hand-palm'),micro=texture('micro',false,true),norm=texture('micro-normal',true,true),silk=texture('silk',false,true),silkN=texture('silk-normal',true,true),woodMap=texture('mulberry',false,true);
    const handSkin=surface(photo,0xe7e6df,.29,.67);handSkin.normalMap=norm;handSkin.normalScale.set(.19,.19);
    handSkin.onBeforeCompile=shader=>{shader.uniforms.organicPalm={value:palmar};shader.uniforms.organicPores={value:micro};shader.vertexShader='varying float palmSide;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\npalmSide=normal.z;');shader.fragmentShader='uniform sampler2D organicPalm,organicPores;varying float palmSide;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`vec3 frontSkin=texture2D(map,vMapUv).rgb,backSkin=texture2D(organicPalm,vMapUv).rgb;float front=smoothstep(-.42,.42,palmSide);vec3 side=texture2D(organicPores,vec2(vMapUv.x*2.4,vMapUv.y*4.1)).rgb;vec3 org=mix(backSkin,frontSkin,front);org=mix(org,side*.83,.14*(1.-smoothstep(.02,.40,abs(palmSide))));diffuseColor.rgb*=org;`);};handSkin.customProgramCacheKey=()=> 'organic-hand-both-surfaces-v1';
    const tendon=surface(woodMap,0xaea99a,.23,.77),rope=surface(woodMap,0xb6ae9e,.26,.90),fiber=surface(woodMap,0x8a8779,.17,.94);
    const wood=surface(woodMap,0xc4c2ac,.28,.82),wetWood=surface(woodMap,0x8a8879,.18,.67),steel=surface(null,0x696b60,0,.73,.36),stain=surface(texture('@stone'),0x777369,.18,.91),concrete=surface(texture('@concrete'),0xb3b5a6,.20,.84);
    const strandMat=surface(silk,0xb8b6a5,.16,.47),looseHair=surface(null,0x302e2a,0,.44),wetHair=surface(null,0x282a29,0,.32,.05);
    const maskSurface=surface(texture('buoy-mask'),0xe5e5d5,.31,.44);
    const faceMat=[],silkMat=[];
    for(let i=0;i<4;i++){
      const map=texture('float'+i),m=new T.MeshPhysicalMaterial({map,color:0xcdd6cf,roughness:.55,clearcoat:.22,clearcoatRoughness:.38,ior:1.40,emissive:0xc4cec9,emissiveMap:map,emissiveIntensity:.22,side:T.DoubleSide});m.normalMap=norm;m.normalScale.set(.083,.083);
      m.onBeforeCompile=s=>{s.vertexShader='varying vec3 oWorld;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\noWorld=(modelMatrix*vec4(transformed,1.)).xyz;');s.fragmentShader='varying vec3 oWorld;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat wick=1.-smoothstep(.01,.21,oWorld.y);roughnessFactor=mix(roughnessFactor,.22,wick*.79);');s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.67,1.,smoothstep(-.045,.19,oWorld.y));');};m.customProgramCacheKey=()=> 'silt-face-waterline-v1';faceMat.push(m);
    }
    for(let i=0;i<3;i++){const m=surface(texture('cocoon'+i),0xd5d4c8,.21,.52);m.normalMap=silkN;m.normalScale.set(.26,.26);silkMat.push(m);}
    const hairImage=texture('hair');const hairMat=new T.MeshStandardMaterial({map:hairImage,color:0x9a9e94,roughness:.46,transparent:true,opacity:.94,depthWrite:false,alphaTest:.09,side:T.DoubleSide});hairMat.forceSinglePass=true;
    const foliage={};for(const k of ['blackpine','hackberry','azalea','rushes'])foliage[k]=new T.MeshBasicMaterial({map:texture('@'+k),transparent:false,alphaTest:.32,color:0xb3b8a9,side:T.DoubleSide,toneMapped:false});
    const unitBox=new T.BoxGeometry(1,1,1),unitRound=new T.CylinderGeometry(1,1,1,14),unitBall=new T.SphereGeometry(1,16,10),unitPlane=new T.PlaneGeometry(1,1),rock=new T.IcosahedronGeometry(1,1);
    function staticProps(group){const list=new Map(),obj=new T.Object3D();function put(g,m,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(sx,sy,sz);obj.updateMatrix();add(g,m,obj.matrix);}
      function add(g,m,matrix){const key=g.uuid+m.uuid;let a=list.get(key);if(!a){a={g,m,matrices:[]};list.set(key,a);}a.matrices.push(matrix.clone());}
      function beam(m,a,b,w,h=w,square=false){const A=new T.Vector3(...a),v=new T.Vector3(...b).sub(A),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());add(square?unitBox:unitRound,m,new T.Matrix4().compose(A.addScaledVector(v,.5),q,new T.Vector3(w,v.length(),h)));}
      function box(m,x,y,z,w,h,dep,ry=0,rx=0,rz=0){put(unitBox,m,x,y,z,w,h,dep,ry,rx,rz);}
      function plant(k,x,z,h,ry,y=-.055){const w={blackpine:.68,hackberry:.82,azalea:1.62,rushes:1.33}[k]*h;put(unitPlane,foliage[k],x,y+h*.5,z,w,h,1,ry);put(unitPlane,foliage[k],x+.05,y+h*.48,z-.07,w*.73,h*.96,1,ry+1.39);}
      function done(){for(const b of list.values()){const inst=new T.InstancedMesh(b.g,b.m,b.matrices.length);b.matrices.forEach((v,i)=>inst.setMatrixAt(i,v));inst.computeBoundingSphere();group.add(inst);}list.clear();}return {put,add,beam,box,plant,done};}
    function braid(b,points,radius,n=35){const line=b.add(fiber,points,[radius*.80,radius*.86],n,8),frames=line.computeFrenetFrames(n,false);for(let k=0;k<3;k++){const p=[];for(let j=0;j<=n;j++){const f=j/n,a=f*pi*n*.19+k*tau/3,P=line.getPointAt(f).addScaledVector(frames.normals[j],Math.cos(a)*radius*.58).addScaledVector(frames.binormals[j],Math.sin(a)*radius*.58);p.push(P.toArray());}b.add(rope,p,[radius*.45,radius*.44],n,5);}}
    function fingerShape(ge,props,anchor,direction,length,rand){const v=new T.Vector3(...direction).normalize(),p=new T.Vector3(...anchor).addScaledVector(v,-.0055);const axis=new T.Vector3(0,1,0),q=new T.Quaternion().setFromUnitVectors(axis,v);q.multiply(new T.Quaternion().setFromAxisAngle(axis,(rand()-.5)*1.8));const k=length/ge.boundingBox.max.y;props.add(ge,handSkin,new T.Matrix4().compose(p,q,new T.Vector3(k*.96,k,k)));}
    function surfacePoint(g,x,y,reverse=false){const attr=g.attributes.position;let score=Infinity,out;for(let i=0;i<attr.count;i++){const dx=attr.getX(i)-x,dy=attr.getY(i)-y,z=attr.getZ(i),s=dx*dx+dy*dy+(reverse?z:-z)*.00008;if(s<score){score=s;out=[attr.getX(i),attr.getY(i),z];}}return out;}
    function skinSections(g){const P=g.attributes.position,rows=Array.from({length:100},()=>[]);for(let i=0;i<P.count;i++)rows[Math.max(0,Math.min(99,Math.round(P.getY(i)*100)))].push([P.getX(i),P.getY(i),P.getZ(i)]);
      return (y,a,raise=.0016)=>{const j=clamp(Math.round(y*100),1,98),row=rows[j].length?rows[j]:rows[j-1],D=[Math.cos(a),Math.sin(a)];let xmin=9,xmax=-9,zmin=9,zmax=-9;for(const w of row){xmin=Math.min(xmin,w[0]);xmax=Math.max(xmax,w[0]);zmin=Math.min(zmin,w[2]);zmax=Math.max(zmax,w[2]);}const cx=(xmin+xmax)*.5,cz=(zmin+zmax)*.5;let best=-100,p=row[0];for(const w of row){const dx=w[0]-cx,dz=w[2]-cz,l=Math.hypot(dx,dz)||.001,q=(dx*D[0]+dz*D[1])/l+l*.07;if(q>best){best=q;p=w;}}return [p[0]+D[0]*raise,y,p[2]+D[1]*raise];};}
    function prepareHand(g){const P=g.attributes.position;const target=P.clone();for(let i=0;i<P.count;i++){
      let x=P.getX(i),y=P.getY(i),z=P.getZ(i);const thumb=smooth(.085,.22,x)*smooth(.24,.42,y)*(1.-smooth(.61,.73,y));z+=(x-.075)*.61*thumb;x-=(x-.075)*.28*thumb;P.setXYZ(i,x,y,z);
      const k=smooth(.46,.94,y),wave=.79+.26*Math.sin(x*46);target.setXYZ(i,x-.013*k*wave,y-.012*k*(1.+.32*Math.sin(x*47)),z+.035*k*wave);
    }g.morphAttributes.position=[target];g.computeVertexNormals();g.computeBoundingSphere();}
    function worship(g,geo){const rand=random(78231),props=staticProps(g),tubes=new Tubes(T,g);prepareHand(geo);const skin=skinSections(geo),littleFingers=[smallPhalanx(T,geo,.515,.689,.631),smallPhalanx(T,geo,.218,.378,.638)];
      for(let i=0;i<2;i++){
        const mirror=i===1,scale=mirror?31.64:32.24,side=mirror?-1:1,wrapper=new T.Group(),arm=new T.Group();wrapper.name=mirror?'右手 · 合掌崖':'左手 · 合掌崖';wrapper.scale.set(side,1,1);g.add(wrapper);wrapper.add(arm);arm.rotation.order='ZXY';arm.rotation.set(mirror?-.057:-.021,mirror?-.345:-.455,mirror?-.227:-.231,'ZXY');arm.scale.setScalar(scale);arm.updateMatrix();
        let furthest=-Infinity;const p=geo.attributes.position,V=new T.Vector3();for(let j=0;j<p.count;j++){if(p.getY(j)<.46)continue;V.fromBufferAttribute(p,j).applyMatrix4(arm.matrix);furthest=Math.max(furthest,V.x);}
        wrapper.position.set(side*(-furthest-(mirror?.06:.13)),-.30,mirror?-.42:.12);const mesh=new T.Mesh(geo,handSkin);mesh.name='近闭的手指与五张指节人面';arm.add(mesh);hands.push({mesh,arm,base:arm.rotation.z,phase:i*.76});
        const root=new Tubes(T,arm),m=staticProps(arm);
        // Small jointed fingers push through the real knuckle and wrist surface.
        for(let k=0;k<24;k++){
          const alt=k%2?-1:1,y=.24+rand()*.43,x=alt*(.070+rand()*.102),buried=surfacePoint(geo,x,y);const dir=[alt*(.15+rand()*.52),.31+rand()*.60,.39+rand()*.46];fingerShape(littleFingers[k%2],m,buried,dir,.034+rand()*.051,rand);
        }
        for(let k=0;k<16;k++){
          const a=k/16*tau+rand()*.29,y=.25+rand()*.17;const p0=skin(y,a+.54),q=skin(y*.71,a+.33),u=skin(y*.41,a+.12),foot=skin(.037,a);const end=[foot[0]+Math.cos(a)*(.045+rand()*.11),-.008,foot[2]+Math.sin(a)*(.04+rand()*.08)];
          root.add(k%4===0?fiber:tendon,[p0,q,u,foot,end],[.0012,.0036+rand()*.002,.005+rand()*.004,.007,.0008],16,7);
          if(k%4===0)root.add(tendon,[q,skin(.103,a+.55),skin(.038,a+.72),[end[0]-.015,-.008,end[2]+.017]],[.0027,.0035,.0028,.0007],10,6);
        }
        const tie=[];for(let j=0;j<=73;j++){const f=j/73,a=f*tau*2.15-.6;tie.push(skin(.167+f*.071+.008*Math.sin(a),a,.0044));}braid(root,tie,.0067,88);
        for(let k=0;k<7;k++){const a=.10+rand()*tau,p=skin(.185,a,.006);root.add(fiber,[p,skin(.113,a+.12,.005),skin(.063,a+.21,.004)],[.0024,.0018,.00045],7,5);}
        root.done();m.done();const wx=wrapper.position.x;props.put(rock,stain,wx,-.17,wrapper.position.z,6.65,.52,5.58,.15*i);for(let k=0;k<17;k++){const a=rand()*tau,r=3.1+rand()*4.4;props.put(rock,stain,wx+Math.cos(a)*r,-.012,wrapper.position.z+Math.sin(a)*r*.76,.31+rand()*.75,.11+rand()*.22,.30+rand()*.65,rand()*tau);}
      }
      for(let i=0;i<4;i++){props.box(concrete,0,.075+i*.089,12.03-i*.425,4.1-i*.10,.16+i*.11,1.06);}
      props.box(wood,0,.43,10.83,3.61,.18,1.61);props.box(wetWood,-.76,.63,10.34,1.15,.34,.44);props.box(wetWood,.72,.63,10.34,1.12,.34,.44);
      for(const sg of [-1,1]){for(let j=0;j<6;j++){const x=sg*(2.55+j*2.46);props.beam(steel,[x,0,12.45],[x,.97,12.45],.046);props.put(unitBall,steel,x,.995,12.45,.074,.071,.074);if(j<5){const xx=x+sg*2.46;tubes.add(steel,[[x,.83,12.45],[(x+xx)*.5,.64,12.45],[xx,.83,12.45]],[.020,.020],7,5);}}}
      for(let i=0;i<32;i++){const x=(rand()-.5)*48,z=-10-rand()*11.5;if(Math.abs(x)>12||rand()>.44)props.plant(i%4?'hackberry':'blackpine',x,z,6+rand()*7,rand()*pi);}
      for(let i=0;i<48;i++){const x=(rand()-.5)*35,z=(rand()-.52)*17;if(Math.abs(x)<2.65&&z>6)continue;props.plant(i%9?'rushes':'azalea',x,z,.26+rand()*(i%9?.51:1.16),rand()*pi);}
      tubes.done();props.done();
    }

    function faceFerry(g,meshes){const rand=random(318931),props=staticProps(g),tubes=new Tubes(T,g),roots=[];
      const coords=[[-5.10,11.75,14.35,-.29,-.72],[20.55,-4.75,12.15,-.23,-.83],[-21.55,-3.15,11.35,.27,-.82],[6.25,-13.60,11.13,.16,-.78]];
      coords.forEach(([x,z,size,yaw,tilt],i)=>{
        const actor=new T.Group();actor.name='闭眼浮面 '+(i+1);g.add(actor);actor.position.set(x,size*(i===0?.022:i===3?.062:.033),z);actor.rotation.set(tilt,yaw,(i%2?1:-1)*.055,'YXZ');actor.scale.setScalar(size);actor.userData.parkWaterDynamic=true;roots.push(actor);
        const geo=meshes['float'+i],p=geo.attributes.position,breath=p.clone();for(let n=0;n<p.count;n++){const xx=p.getX(n),yy=p.getY(n),zz=p.getZ(n);const mask=smooth(.025,.25,zz);const cheek=Math.exp(-(((Math.abs(xx)-.19)/.118)**2+((yy+.025)/.19)**2));const lip=Math.exp(-((xx/.15)**2+((yy+.221)/.043)**2));breath.setXYZ(n,xx*(1+cheek*.006),yy+.0035*lip*mask,zz+(.016*cheek+.009*lip)*mask);}geo.morphAttributes.position=[breath];const m=new T.Mesh(geo,faceMat[i]);m.name='眼睑、鼻梁与嘴唇';actor.add(m);
        // Hair grows from the submerged temples and spreads along the physical water plane.
        const hair=new T.Group();hair.name='漂散的湿发';hair.position.set(x,.034,z);hair.rotation.y=yaw;g.add(hair);
        const hg=new T.PlaneGeometry(size*1.46,size*1.56,16,18);hg.rotateX(-pi/2);const hv=hg.attributes.position;for(let k=0;k<hv.count;k++){const xx=hv.getX(k),zz=hv.getZ(k);hv.setY(k,.017*Math.sin(xx*1.5+zz*.91)+.012*Math.cos(zz*1.81));}const mat=hairMat.clone();mat.opacity=i===0?.80:.72;const sheet=new T.Mesh(hg,mat);sheet.renderOrder=.31;hair.add(sheet);
        const strands=new Tubes(T,hair);for(let k=0;k<103;k++){const a=rand()*tau;const rr=size*(.27+.08*rand()),span=size*(.14+.34*rand());const sx=Math.sin(a),sz=Math.cos(a);const curve=[];for(let j=0;j<5;j++){const t=j/4,rad=rr+span*t,d=a+.18*Math.sin(t*4+k)*t+.16*t;curve.push([Math.sin(d)*rad,.024+.016*Math.sin(t*6+k*.72),Math.cos(d)*rad*(.94+rand()*.018)]);}const width=k%7===0?.028:.010+rand()*.009;strands.add(k%3?wetHair:looseHair,curve,[width,width*.87,width*.55,.0014],9,4);}
        // Individual saturated locks travel continuously from the measured temples
        // to the lake. Their raised shoulders remain legible at the bus's low eye line.
        const localYaw=new T.Matrix4().makeRotationY(-yaw);actor.updateMatrix();for(let k=0;k<73;k++){
          const sg=k%2?1:-1,angle=sg*(1.25+rand()*.93),col=Math.round((angle/tau+.5)*141),row=Math.round((.15+rand()*.32)*117);
          const a=new T.Vector3().fromBufferAttribute(p,row*142+col).applyMatrix4(actor.matrix);a.x-=x;a.z-=z;a.applyMatrix4(localYaw);const h0=Math.max(.11,a.y),length=size*(.19+rand()*.32),bend=(rand()-.5)*size*.27;
          const path=[[a.x,h0-.10,a.z],[a.x+sg*size*.055,h0*.78+.045,a.z-.16],[a.x+sg*size*.11,h0*.30+.105,a.z+bend*.19],[a.x+sg*length*.57,.09+rand()*.11,a.z+bend*.57-.38],[a.x+sg*length,.037,a.z+bend-.44]];const w=k%6===0?.09+rand()*.04:.017+rand()*.022;strands.add(k%3?wetHair:looseHair,path,[w*.30,w,w*.83,w*.51,.0017],10,5);
        }strands.done();
        floating.push({actor,mesh:m,hair,tilt,baseY:actor.position.y,phase:i*2.03,size,waterline:contactRing(T,g,actor,m)});
      });
      const masks=[];for(const lane of [-1,1])for(let i=0;i<16;i++){
        const progress=i/15,x=.68+4.97*smooth(.02,.74,progress)+lane*(1.43+.18*(1-progress))+Math.sin(i*.36)*.23,z=27.75-i*1.94;
        const mask=new T.Mesh(meshes['mask'+(i+(lane<0?1:0))%4],maskSurface);mask.name='渡口白面具';mask.position.set(x,.032+rand()*.02,z);mask.rotation.set(-.49+rand()*.12,-.13+rand()*.29,(rand()-.5)*.13,'YXZ');mask.scale.set(.34,.40,.29);g.add(mask);masks.push(mask);
      }
      const rz=20.9,rx=31.6,cz=-1.8;const outline=a=>{const s=1+.055*Math.sin(a*3+.4)+.033*Math.sin(a*6),sa=Math.sin(a),bx=rx*Math.cos(a)*s;const mouth=smooth(.54,.88,sa)*(1-smooth(3.65,8.0,Math.abs(bx-.20)));const stretch=1+mouth*(11.38+.22*Math.sin(bx*.59))/(rz*s*Math.max(.62,sa));return [bx*stretch,cz+rz*sa*s*stretch];};
      const wm=ParkWater.create(T,scene,g,{profile:'ferry',rx,rz,x:0,z:cz,y:.002,outline,maxNorth:30.9,floaters:roots});water.push(wm.material);
      for(let i=0;i<87;i++){const a=(i+rand()*.36)/87*tau,[x,z]=outline(a);props.put(rock,stain,x,-.025,z,.36+rand()*.66,.12+rand()*.22,.40+rand()*.43,rand()*pi);if(i%3!==1)props.plant('rushes',x+.26,z,.44+rand()*.75,rand()*pi);}
      const X=10.30;for(let i=0;i<31;i++){const z=18.2-i*.62,y=.88-i*.038;if(i!==20&&i!==26)props.box(wood,X+.055*Math.sin(i),y,z,2.88+rand()*.12,.14,.56,.02*Math.sin(i),.010*Math.sin(i),.015*Math.cos(i));}
      for(const sg of [-1,1]){const x=X+sg*1.14;props.beam(wetWood,[x,.73,18.47],[x,-.16,-.51],.19,.20,true);for(let j=0;j<6;j++){const z=18-j*3.31,h=2.05-j*.17;props.beam(wetWood,[x,-.55,z],[x+.054,h,z+.04],.146);if(j<5)tubes.add(rope,[[x,h-.19,z],[x+.06,h-.52,z-1.68],[x,h-.35,z-3.31]],[.029,.032,.027],9,7);}}
      for(let i=0;i<23;i++){const x=(i/22-.5)*72+(rand()-.5)*2,z=-23-rand()*7;props.plant(i%4?'hackberry':'blackpine',x,z,7.4+rand()*7.4,rand()*pi);}for(let i=0;i<47;i++){const x=(rand()-.5)*51,z=19.7+rand()*4.7;if((x>7.4&&x<12)||Math.abs(x)<8.8)continue;props.plant(i%7?'rushes':'azalea',x,z,.33+rand()*(i%7?.68:1.08),rand()*pi);}
      const reeds=new T.MeshBasicMaterial({map:texture('@reedy-bank'),alphaTest:.33,color:0x929e86,side:T.DoubleSide});for(let i=0;i<49;i++){const a=rand()*tau,[x,z]=outline(a),h=.37+rand()*.72;if(x>7.6&&x<12.1&&z>4)continue;props.put(unitPlane,reeds,x,h*.5,z,h*(2.5+rand()),h,1,rand()*2.7);}
      tubes.done();props.done();ripples.push(...masks);
    }

    function orchard(g,meshes){const rand=random(775128),props=staticProps(g),pole=new Tubes(T,g);const rows=[{z:8.6,h:8.15},{z:-.15,h:7.54},{z:-8.12,h:6.95}];
      rows.forEach(({z,h},r)=>{
        for(const x of [-13.45,-3.35,5.11,13.18]){props.put(rock,concrete,x,.075,z,.48,.21,.45,rand());const change=(rand()-.5)*.25;pole.add(wood,[[x,.12,z],[x+change*.65,h*.54,z-.055],[x+change,h+.19,z+.02]],[.187,.149,.119],10,11);
          props.beam(wood,[x,h-1.15,z],[x+(x<0?1.28:-1.28),h-.05,z],.084);if(r<2)props.beam(wood,[x,h-1.10,z],[x,h-.22,z-1.48],.079);for(let k=0;k<4;k++){const a=[];for(let j=0;j<13;j++){const t=j/12*tau;a.push([x+.18*Math.cos(t),h-.11+k*.046+.015*Math.sin(t),z+.19*Math.sin(t)]);}pole.add(rope,a,[.027,.024],15,5);}}
        const beam=[[-14.13,h+.02,z],[-7.6,h-.064,z-.055],[0,h+.04,z+.015],[6.9,h-.072,z-.055],[13.85,h+.08,z]];pole.add(wood,beam,[.155,.169,.158,.134],42,12);
      });
      for(const x of [-13.45,-3.35,5.11,13.18])for(let i=0;i<2;i++){const a=rows[i],b=rows[i+1];props.beam(wood,[x,a.h-.06,a.z+.19],[x,b.h+.01,b.z-.18],.104,.105);}
      const nearX=-2.31,nearZ=11.17;props.beam(wood,[nearX,7.93,7.41],[nearX,8.11,11.49],.119,.125);props.beam(wood,[nearX,7.20,8.47],[nearX,8.00,10.79],.067);
      const hung=[[nearX,nearZ,8.03,7.33,0,0,.13],[-8.94,8.61,8.13,6.60,1,1,-.19],[4.04,8.60,8.09,6.73,2,2,.25],[10.16,8.60,8.05,6.19,0,3,-.31],[-10.36,-.19,7.49,5.96,2,4,.53],[-4.99,-.15,7.49,6.24,0,5,-.62],[2.66,-.13,7.50,5.79,1,6,.57],[8.05,-.18,7.48,6.15,2,7,-.48],[-7.01,-8.13,6.91,5.45,0,8,.72],[.61,-8.1,6.91,5.78,2,9,-.36],[9.67,-8.1,6.91,5.6,1,10,.36]];
      hung.forEach(([x,z,hook,H,variant,id,yaw])=>{
        const anchor=new T.Group();anchor.name=id===0?'反向摇动的近路人茧':'晾架人茧 '+(id+1);g.add(anchor);anchor.position.set(x,hook-.13,z);const mesh=new T.Mesh(meshes[(id>=4?'distantCocoon':'cocoon')+variant],silkMat[variant]);mesh.position.y=-H;mesh.scale.setScalar(H);mesh.rotation.y=yaw;anchor.add(mesh);
        props.put(unitRound,steel,x,hook-.016,z,.10,.118,.10);const tie=[];for(let i=0;i<=20;i++){const t=i/20;tie.push([x+.080*Math.cos(t*tau),hook+.098-t*.26,z+.079*Math.sin(t*tau)]);}pole.add(rope,tie,[.031,.032],18,6);
        const hairs=new Tubes(T,anchor),drop=Math.max(.23,hook-.13-H);
        for(let k=0;k<(id<4?37:17);k++){const a=rand()*tau,r=H*(.021+rand()*.037),sx=Math.sin(a)*r,sz=Math.cos(a)*r;const extra=rand()*.38,L=drop*(.61+rand()*.70);const strand=[[sx,-H+.17+rand()*.2,sz],[sx*.95+.033*Math.sin(k),-H-.06,sz*.86],[sx*.75+.062,-H-L*.53,sz*.64+.053*Math.sin(k*.6)],[sx*.55+.08+extra*.48,-H-L*.97,sz*.46+.05]];hairs.add(k%5===0?strandMat:looseHair,strand,[k%3?.0069:.012,.007,.004,.0009],8,4);}
        for(let k=0;k<6;k++){const a=rand()*tau,r=.07+rand()*.17;const start=[Math.sin(a)*r,-.06,Math.cos(a)*r],end=[Math.sin(a)*(r+.18),-H*(.26+rand()*.48),Math.cos(a)*(r+.26)];hairs.add(strandMat,[start,[start[0]*1.5,-H*.19,start[2]*1.6],end],[.007,.003,.0008],8,4);}
        hairs.done();cocoons.push({anchor,id,phase:id*.096,yaw,mesh});
      });
      const silkWrap=surface(silk,0xa6a391,.18,.55);for(let i=0;i<5;i++){const x=9.5+i*.65;props.put(unitBall,silkWrap,x,.64,-5.65,1.00,.38,.42,.12*i);}
      for(let n=0;n<3;n++){props.box(wetWood,-11.6+.15*n,.17+n*.33,-5.9,2.02,.30,1.22,.055*n);}
      for(const sg of [-1,1])for(let n=0;n<5;n++){const x=sg*(2.65+n*2.25);props.beam(wetWood,[x,.03,13.05],[x,.72,13.05],.056);if(n<4&&!(x<-7&&x>-11))pole.add(rope,[[x,.62,13.05],[x+sg*1.10,.50,13.05],[x+sg*2.26,.62,13.05]],[.022,.019],7,5);}
      for(let i=0;i<53;i++){const x=(rand()-.50)*32,z=-9.8+rand()*21;if(x>-10&&x<-7&&z>7)continue;props.plant(i%7?'rushes':'azalea',x,z,.31+rand()*(i%7?.61:1.11),rand()*pi);}for(let i=0;i<24;i++)props.plant(i%6?'hackberry':'blackpine',-24+i*2.12+(rand()-.5)*1.8,-14-rand()*6.7,6.6+rand()*7.2,rand()*pi);
      pole.done();props.done();
    }

    const geometryPromise=new Promise((res,rej)=>new T.FileLoader(manager).setResponseType('arraybuffer').load(rootPath+'organic.mesh',data=>{try{res(unpack(T,data));}catch(e){errors.push('organic.mesh');rej(e);}},undefined,e=>{errors.push('organic.mesh');rej(e);}));
    const ready=Promise.all([geometryPromise,...pending]).then(([meshes])=>{for(let i=0;i<4;i++)meshes['mask'+i]=reducedLoft(T,meshes['float'+i],142,118,31,30);for(let i=0;i<3;i++)meshes['distantCocoon'+i]=reducedLoft(T,meshes['cocoon'+i],119,111,66,64);worship(groups[0],meshes.hand);faceFerry(groups[1],meshes);orchard(groups[2],meshes);return Promise.all(pending);});
    return {groups,ready,errors,update(t,dt,distance){
      for(const h of hands){const wave=.5+.5*Math.sin(t*.48+h.phase);h.mesh.morphTargetInfluences[0]=wave;h.arm.rotation.z=h.base-.017*wave+.003*Math.sin(t*.39+h.phase);}
      for(const f of floating){const inhale=.5+.5*Math.sin(t*.76+f.phase),current=Math.sin(t*.47+f.phase);f.mesh.morphTargetInfluences[0]=inhale;f.actor.position.y=f.baseY+.052*current+.037*inhale;f.actor.rotation.x=f.tilt+.010*Math.sin(t*.43+f.phase);f.actor.rotation.z=.054*Math.sin(f.phase+.8)+.007*Math.sin(t*.69+f.phase);f.hair.rotation.z=.0012*current;if(!Number.isFinite(distance)||Math.abs(distance-stops[5].distance)<260)f.waterline(t);}
      for(const c of cocoons){const phase=t*.77-.21+c.phase,wave=c.id===0?-Math.sin(t*.77-.51):Math.sin(phase);c.anchor.rotation.z=(c.id===0?.094:.062)*wave;c.anchor.rotation.x=.021*Math.sin(t*.46+c.phase)*(c.id===0?-1:1);c.anchor.rotation.y=.033*Math.sin(t*.43+c.phase);c.mesh.scale.x=c.mesh.scale.y*(1+.009*Math.sin(t*.89+c.id*.64));}
      for(let j=0;j<ripples.length;j++)ripples[j].position.y=.022+.013*Math.sin(t*.77+j*.58);for(const mat of water)mat.uniforms.t.value=t;
    }};
  }
  window.ParkOrganic={build};
})();
