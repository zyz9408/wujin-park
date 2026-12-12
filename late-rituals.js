/* Wujin field recording: two outdoor portrait rituals in fixed park coordinates. */
window.ParkRituals=(()=>{
  'use strict';
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)),tween=n=>{n=clamp(n,0,1);return n*n*(3-2*n);},PI=Math.PI,TAU=PI*2;
  function hill(x,z){const r=(x/42)**2+((z+3)/29)**2;if(r>=1)return -.10;const q=1-r;return -.10+q*q*(4.1+.47*Math.sin(x*.21+z*.09)+.37*Math.cos(z*.24-x*.12));}
  function build(T,scene,stops,helpers={}){
    const loader=new T.TextureLoader(helpers.loadingManager||T.DefaultLoadingManager);
    const pending=[],errors=[],textures=new Map(),base='assets/late-rituals/',groups=[];
    function tex(path,flip=true,repeat=false){
      const key=path+'|'+flip+'|'+repeat;if(textures.has(key))return textures.get(key);
      let done;pending.push(new Promise(r=>done=r));
      const v=loader.load(path,done,undefined,()=>{errors.push(path);done();});
      v.flipY=flip;v.colorSpace=T.SRGBColorSpace;v.anisotropy=Math.min(6,helpers.renderer?.capabilities.getMaxAnisotropy()||4);
      if(repeat)v.wrapS=v.wrapT=T.RepeatWrapping;textures.set(key,v);return v;
    }
    function photoMat(map,color=0xffffff,fill=.22,vertex=false){
      const m=new T.MeshStandardMaterial({map,color,roughness:.85,metalness:.012,side:T.DoubleSide,vertexColors:vertex});
      if(map){m.emissive.setScalar(fill);m.emissiveMap=map;}
      m.forceSinglePass=true;return m;
    }
    const clothMats=[],skullMats=[],masks={};
    for(const sex of ['m','f']){
      const m=photoMat(tex(base+'cloth-'+sex+'.webp',false),0xffffff,.24,true);
      // The atlas contains original skin/shoe vertices as well as dyeable textiles.
      m.emissive.setHex(0x000000);m.emissiveMap=null;
      m.onBeforeCompile=sh=>{
        sh.vertexShader=sh.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif((uv.x>.516&&uv.y>.68)||(uv.x>.713&&uv.y>.389&&uv.y<.66))vColor.xyz/=max(instanceColor,vec3(.02));\n#endif');
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.25;\n#include <opaque_fragment>');
      };
      clothMats.push(m);
    }
    const neighbourMat=photoMat(tex(base+'neighbours.webp',false),0xffffff,0,true);
    neighbourMat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.25;\n#include <opaque_fragment>');};
    for(const name of ['bo','mei'])skullMats.push(photoMat(tex('assets/people/portrait-'+name+'.webp',false),0xe7ddcf,.29,true));
    for(const name of ['family','bo','yun','lan','zhou']){
      const m=photoMat(tex(base+'mask-'+name+'.webp',false),0xf2eadd,.31,true);m.roughness=.71;m.side=T.FrontSide;masks[name]=m;
    }
    const backing=photoMat(tex(base+'dress.webp'),0x695442,.14,true),binding=photoMat(null,0x2e2622,0);
    const painted=photoMat(tex(base+'family-room.webp'),0xd6c4b1,.22);
    const banner=photoMat(tex(base+'portrait-banner.webp'),0xf2e4de,.27);
    const wood=photoMat(tex(base+'platform.webp',true,true),0xb0a49a,.19);
    const seat=photoMat(tex('assets/landmarks/timber.webp',true,true),0x8c7561,.20);
    const concrete=photoMat(tex('assets/landmarks/concrete.webp',true,true),0xb7b5a8,.23);
    const stone=photoMat(tex('assets/place-detail/revetment.webp',true,true),0xb0b0a2,.21);
    const turf=photoMat(tex('assets/corridor/moss.webp',true,true),0xadb799,.23,true);
    const slopeLitter=tex('assets/corridor/litter.webp',true,true),grassy=tex('assets/world/grass.webp',true,true);
    turf.onBeforeCompile=shader=>{
      shader.uniforms.ritualLitter={value:slopeLitter};shader.uniforms.ritualGrass={value:grassy};
      shader.fragmentShader='uniform sampler2D ritualLitter;uniform sampler2D ritualGrass;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
        'vec4 grass=texture2D(ritualGrass,vMapUv*.68);vec4 moss=texture2D(map,vMapUv);vec4 leaf=texture2D(ritualLitter,vMapUv*1.44);',
        'float islands=.55+.27*sin(vMapUv.x*.74+vMapUv.y*.38)+.20*sin(vMapUv.y*1.52-vMapUv.x*.54);',
        'diffuseColor*=mix(mix(grass,moss,.27+.45*islands),leaf,smoothstep(.72,1.,islands)*.76);'
      ].join('\n'));
    };
    const leafMat=new T.MeshBasicMaterial({map:tex('assets/corridor/understory.webp'),color:0x6d785e,side:T.DoubleSide,alphaTest:.37});
    const thicketMat=new T.MeshBasicMaterial({map:tex('assets/corridor/forest-edge.webp'),color:0x9ca999,side:T.DoubleSide,alphaTest:.35});
    const reedsMat=new T.MeshBasicMaterial({map:tex('assets/corridor/grass-bank.webp'),color:0x838b70,side:T.DoubleSide,alphaTest:.34});
    const under=Array.from({length:9},(_,k)=>{
      const g=new T.PlaneGeometry(1,1,4,2),p=g.attributes.position,uv=g.attributes.uv;
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,((k%3)+.014+.972*u)/3,(2-Math.floor(k/3)+.014+.972*v)/3);
        p.setZ(i,.18*Math.sin(u*PI)*(.29+.71*v)+.085*v*v);p.setY(i,p.getY(i)+.5);
      }
      return g;
    });
    const formRock=new T.IcosahedronGeometry(1,1),yardFloor=photoMat(tex('assets/landmarks/paving.webp',true,true),0xb4b0a3,.17);
    yardFloor.roughness=.53;
    yardFloor.userData.parkGroundOwner='family-court';
    wood.userData.parkGroundOwner='family-riser';
    const iron=photoMat(null,0x55594f,0),copper=photoMat(null,0x827257,0),black=photoMat(tex(base+'twill.webp'),0x555859,.17);
    const flashMetal=new T.MeshStandardMaterial({color:0xa4a8a0,metalness:.6,roughness:.32,side:T.DoubleSide});
    const frontCamera=photoMat(tex(base+'camera.webp'),0xd8cdb8,.28);
    const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=96;
    const cc=shadeCanvas.getContext('2d'),grad=cc.createRadialGradient(48,48,0,48,48,47);
    grad.addColorStop(0,'rgba(10,13,12,.67)');grad.addColorStop(.42,'rgba(10,13,12,.41)');grad.addColorStop(1,'rgba(10,13,12,0)');
    cc.fillStyle=grad;cc.fillRect(0,0,96,96);
    const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false,side:T.DoubleSide});
    const cube=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1),cylinder=new T.CylinderGeometry(1,1,1,9),disc=new T.CylinderGeometry(1,1,1,24);
    const dummy=new T.Object3D(),va=new T.Vector3(),vb=new T.Vector3(),up=new T.Vector3(0,1,0),mx=new T.Matrix4(),mv=new T.Vector3();
    function setup(index){
      const g=new T.Group(),s=stops[index];g.name='Ritual · '+s.name;g.userData.stationIndex=index;
      g.position.set(s.focus.x,s.focus.y||0,s.focus.z);g.rotation.y=s.heading-s.side*PI/2;scene.add(g);groups.push(g);return g;
    }
    function props(parent){
      const draws=new Map();
      function put(g,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
        dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
        insert(g,m,dummy.matrix);
      }
      function insert(g,m,matrix){const k=g.uuid+m.uuid;if(!draws.has(k))draws.set(k,{g,m,list:[]});draws.get(k).list.push(matrix.clone());}
      function rod(m,a,b,r,n=cylinder){
        va.set(...a);vb.set(...b).sub(va);dummy.position.copy(va).addScaledVector(vb,.5);dummy.scale.set(r,vb.length(),r);
        dummy.quaternion.setFromUnitVectors(up,vb.normalize());dummy.updateMatrix();insert(n,m,dummy.matrix);
      }
      function box(m,x,y,z,w,h,d,ry=0,rx=0,rz=0){put(cube,m,x,y,z,w,h,d,rx,ry,rz);}
      function sheet(m,x,y,z,w,h,ry=0,rx=0){put(plane,m,x,y,z,w,h,1,rx,ry);}
      function ground(x,y,z,w,d){put(plane,shade,x,y,z,w,d,1,-PI/2);}
      function done(){for(const {g,m,list} of draws.values()){
        const o=new T.InstancedMesh(g,m,list.length);list.forEach((mat,i)=>o.setMatrixAt(i,mat));o.computeBoundingSphere();o.receiveShadow=m!==shade;o.castShadow=m!==shade;
        parent.add(o);
      }}
      return {put,rod,box,sheet,ground,done};
    }
    function drape(parent,m,x,y,z,width,height,fold,sag,seed){
      const geo=new T.PlaneGeometry(width,height,72,18),a=geo.attributes.position;
      for(let i=0;i<a.count;i++){
        const X=a.getX(i),Y=a.getY(i),u=X/width+.5,v=Y/height+.5;
        const dz=fold*(Math.sin(X*2.07+seed)+.44*Math.sin(X*4.71+v*.81)+.20*Math.cos(X*8.03-v));
        a.setXYZ(i,X,Y-sag*(1-(2*u-1)**2)*(v*.48+.52)+.02*Math.sin(u*36+seed)*(1-v),dz);
      }
      geo.computeVertexNormals();const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
    }
    let rng=130771;function rand(){return((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);}
    function clump(b,x,y,z,size,k,angle=rand()*TAU){
      b.put(under[k],leafMat,x,y-.035,z,size*(k===0?1.32:1.1),size,size,0,angle);
      b.put(under[k],leafMat,x+.025,y-.044,z-.017,size*.87,size*.87,size*.83,0,angle+1.38);
    }
    function tree(b,x,y,z,h,k){
      const tilted=(rand()-.5)*h*.10;
      b.rod(seat,[x,y-.17,z],[x+tilted,y+h*.67,z+.15],h*.019);
      for(let j=0;j<6;j++){
        const a=(j*2.40+x*.12),y0=h*(.27+j*.073),r=h*(.31-.029*j),dx=Math.cos(a)*r,dz=Math.sin(a)*r;
        b.rod(seat,[x+tilted*.62,y+y0,z+.09],[x+dx,y+y0+h*.178,z+dz],h*.0105);
        clump(b,x+dx,y+y0+h*.12,z+dz,h*(.52-j*.026),k,a);
      }
      b.ground(x,y+.022,z,h*.67,h*.61);
    }
    function wildBanks(parent,patches,surface){
      const points=[],uv=[],indices=[];
      for(const [x,z,width,h,a,phase]of patches){
        const c=Math.cos(a),s=Math.sin(a),nx=-s,nz=c,base=points.length/3,flip=phase>PI;
        for(let j=0;j<=5;j++){
          const u=j/5,k=(u-.5)*width,bend=Math.sin(u*PI*1.3+phase)*.41;
          const X=x+k*c+bend*nx,Z=z+k*s+bend*nz,Y=surface(X,Z),taper=.39+.61*Math.min(1,Math.min(u,1-u)*6);
          points.push(X,Y-.12,Z,X+.14*nx,Y+h*taper,Z+.14*nz);uv.push(flip?1-u:u,0,flip?1-u:u,1);
          if(j<5){const i=base+j*2;indices.push(i,i+2,i+1,i+1,i+2,i+3);}
        }
      }
      if(!points.length)return;
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();
      const o=new T.Mesh(g,reedsMat);o.castShadow=true;o.receiveShadow=true;parent.add(o);
    }
    const family=setup(7),ridge=setup(8),photoDeck=new T.Group(),deckAdvance=3.05;
    photoDeck.position.z=deckAdvance;family.add(photoDeck);
    const familyStage=props(photoDeck),nearGround=props(family),slopeProps=props(ridge);
    const rowZ=[15.6,13.85,12.20,10.55],rowY=[.265,.61,1.08,1.55],rowCount=[13,14,15,14];
    const familyPeople=[];
    for(let j=0;j<4;j++){
      const b=familyStage,z=rowZ[j],h=rowY[j],w=14.0+j*.05;
      b.box(concrete,0,h/2-.055,z,w,h+.11,1.77);
      for(let n=0;n<7;n++)b.box(wood,0,h+.022,z+(n-3)*.246,w+.09,.052,.232);
      b.box(seat,0,h-.07,z+.886,w+.14,.16,.072);b.box(iron,0,h+.053,z+.857,w+.1,.027,.035);
      for(const side of [-1,1]){
        b.rod(iron,[side*w*.5,-.055,z-.81],[side*w*.5,h+.22,z-.81],.063);
        b.box(concrete,side*(w*.5+.202),h*.48,z,.31,h+.12,1.79);
      }
      for(let i=0;i<rowCount[j];i++){
        const pitch=.81*(j===0?.98:1),x=(i-(rowCount[j]-1)/2)*pitch+(j%2?.055:0);
        const seed=(i*7+j*5)%17,sex=(seed%5===1||seed%5===3)?'f':'m',s=.92+(seed%7)*.026;
        const member={x,y:h+.05,z:z+deckAdvance+(Math.sin(seed*2.7)*.045),s,sex,sit:j===0,i:familyPeople.length,seed,neighbour:-1};
        if(j>0&&(i+j)%3!==2)member.neighbour=sex==='f'?((i+j)%2?1:3):((i+j)%2?0:2);
        familyPeople.push(member);
        b.ground(x,h+.052,z+.04,.76,.69);
        if(j===0){
          b.box(seat,x,h+.05+.485*s,z-.04,.46*s,.063,.45*s);
          for(const dx of [-.185,.185])for(const dz of [-.16,.15])b.rod(iron,[x+dx*s,h+.052,z+dz*s],[x+dx*s,h+.05+.46*s,z+dz*s],.025);
          b.box(seat,x,h+.05+.73*s,z-.25*s,.42*s,.14,.055);
          for(const dx of [-.175,.175])b.rod(iron,[x+dx*s,h+.05+.47*s,z-.23*s],[x+dx*s,h+.05+.80*s,z-.24*s],.02);
        }
      }
    }
    // The giant stands on a separate load-bearing landing behind the last normal row.
    familyStage.box(concrete,0,.79,8.68,14.3,1.68,2.06);familyStage.box(wood,0,1.64,8.68,14.40,.095,2.11);
    const giant={x:0,y:1.692,z:8.85+deckAdvance,s:3.72,sex:'m',sit:false,i:familyPeople.length,seed:7,giant:true,neighbour:-1};familyPeople.push(giant);
    familyStage.ground(0,1.694,8.78,3.75,2);
    for(const X of [-8.35,8.35]){
      familyStage.box(concrete,X,.23,6.71,.82,.49,.83);familyStage.rod(iron,[X,.08,6.71],[X,10.48,6.71],.099);
      familyStage.rod(iron,[X,.20,3.15],[X,5.34,6.59],.061);
      familyStage.rod(iron,[X,7.22,6.64],[X,8.93,6.69],.041);
      for(let j=0;j<4;j++)familyStage.rod(seat,[X,1.38+j*1.73,6.84],[X*Math.abs((8.30-.32)/8.35),1.20+j*1.73,7.13],.022);
    }
    familyStage.rod(iron,[-8.53,8.24,6.84],[8.53,8.24,6.84],.070);
    familyStage.rod(iron,[-8.48,10.34,6.73],[8.48,10.34,6.73],.042);
    drape(photoDeck,painted,0,4.50,7.06,16.54,7.14,.075,.16,.37);
    drape(photoDeck,banner,0,9.77,6.94,16.48,1.23,.046,.24,.9);
    // A physical bellows camera, folding focusing cloth, flash reflector and wired shutter.
    const cameraRig=new T.Group(),portraitCameraX=4.05,portraitCameraZ=22.64;
    cameraRig.name='Wet plate camera';cameraRig.position.set(portraitCameraX,.031,portraitCameraZ);
    cameraRig.rotation.y=Math.atan2(-portraitCameraX,-8.5);family.add(cameraRig);const gear=props(cameraRig);
    for(const [x,z] of [[-.62,.52],[.64,.43],[.06,-.76]]){
      gear.rod(seat,[x,.035,z],[x*.14,1.54,z*.15],.051);gear.rod(iron,[x,.020,z],[x*.87,.31,z*.84],.034);
      gear.rod(copper,[x*.68,.47,z*.67],[x*.22,1.28,z*.19],.019);
    }
    gear.box(seat,0,1.52,0,.52,.12,.52);gear.box(iron,0,1.63,.01,.35,.11,.80);
    for(let j=0;j<14;j++){const z=-.175+j*.037,w=.41+j*.005;gear.box(j%2?black:seat,0,1.92,z,w,.36+j*.003,.028,0);}
    gear.box(seat,0,1.91,.38,.59,.54,.088);gear.box(black,0,1.93,-.25,.50,.46,.08);
    gear.sheet(frontCamera,0,1.91,.425,.55,.51);gear.rod(iron,[0,1.92,.42],[0,1.92,.585],.084,disc);
    gear.rod(flashMetal,[0,1.92,.578],[0,1.92,.594],.069,disc);gear.rod(black,[0,1.92,.595],[0,1.92,.600],.053,disc);
    gear.rod(copper,[.22,1.67,.30],[.42,2.48,.30],.019);
    const refl=new T.Mesh(new T.SphereGeometry(.202,32,14,0,TAU,0,PI*.46),flashMetal);
    refl.rotation.x=PI*.5;refl.position.set(.43,2.43,.32);cameraRig.add(refl);
    const flashMat=new T.MeshBasicMaterial({color:0xe6e0cf,toneMapped:false});
    const bulb=new T.Mesh(new T.SphereGeometry(.055,16,12),flashMat);bulb.position.set(.43,2.44,.366);cameraRig.add(bulb);
    const flashLight=new T.PointLight(0xffedd9,0,25,1.6);flashLight.position.copy(bulb.position);cameraRig.add(flashLight);
    const flashCanvas=document.createElement('canvas');flashCanvas.width=flashCanvas.height=96;const fl=flashCanvas.getContext('2d'),fg=fl.createRadialGradient(48,48,0,48,48,46);
    fg.addColorStop(0,'rgba(255,250,227,1)');fg.addColorStop(.17,'rgba(255,243,220,.70)');fg.addColorStop(.5,'rgba(255,242,211,.18)');fg.addColorStop(1,'rgba(255,240,225,0)');
    fl.fillStyle=fg;fl.fillRect(0,0,96,96);const flare=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(flashCanvas),opacity:0,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    flare.position.copy(bulb.position);flare.scale.setScalar(1.28);cameraRig.add(flare);
    // Keep the camera cable and its exposed plug on the pavement alongside the tripod.
    for(const p of [[[.22,1.68,-.15],[.63,.81,-.26]],[[.63,.81,-.26],[.85,.035,-.4]],[[.85,.035,-.4],[1.23,.038,-.12]],[[1.23,.038,-.12],[1.49,.039,.19]]])gear.rod(black,...p,.013);
    gear.ground(0,.026,0,1.44,1.53);gear.done();
    // A damp working forecourt joins the tripod to the pedestrian spur; irregular moss is
    // confined to the outside edge, away from chairs, the equipment aisle and the park sign.
    familyStage.done();
    for(let ix=0;ix<8;ix++)for(let j=0;j<4;j++){
      const x=-6.68+ix*1.91,z=16.47+j*1.92;
      nearGround.box(yardFloor,x,.009+(j%2)*.001,z,1.905,.08,1.909,(ix%3-1)*.002);
    }
    for(let j=0;j<8;j++)nearGround.box(iron,7.70,.051,16.2+j*.93,.13,.032,.87);
    for(const [x,z]of [[-6.10,20.8],[-5.46,21.10],[6.56,20.25]]){
      nearGround.box(seat,x,.273,z,.48,.47,.38,.12);nearGround.box(iron,x,.53,z,.46,.049,.39,.12);
    }
    for(const [x,z,h,k]of [[-14.3,2.85,5.8,6],[-11.2,-2.2,7.3,7],[-5.4,-5.3,8.0,6],[1.5,-6.3,7.7,7],[9.6,-4.3,8.9,6],[15.3,-.5,8.1,7],[17.6,6,5.7,6],[13,10.5,4.1,6]])tree(nearGround,x,-.10,z,h,k);
    const edgeBanks=[];
    for(let j=0;j<185;j++){
      const x=-17+rand()*36,z=-4+rand()*29;
      if(Math.abs(x)<8.7&&z>5&&z<23.5||x<-8&&x>-17&&z>6.8||Math.hypot(x-8.6,z-16.4)<2.4||x>7.5&&z>22)continue;
      clump(nearGround,x,-.085,z,.31+rand()*.88,[0,2,3,4,5][j%5]);
      if(j%2===0)edgeBanks.push([x,z,2+rand()*2.4,.38+rand()*.41,(rand()-.5)*1.4,rand()*TAU]);
    }
    for(let j=0;j<3;j++)nearGround.sheet(thicketMat,-25+j*25,3.5,-14.1-(j%2)*3.4,27,8.0,j%2?.13:-.16);
    wildBanks(family,edgeBanks,()=>-.1);nearGround.done();

    const headless=[
      {x:-23.5,z:-7.0,h:10.6,sex:'m',mask:'bo',yaw:.14},
      {x:-16.45,z:-1.8,h:11.72,sex:'f',mask:'yun',yaw:.13},
      {x:-8.55,z:3.6,h:12.66,sex:'m',mask:'zhou',yaw:.09},
      {x:.42,z:7.30,h:13.44,sex:'f',mask:'lan',yaw:-.04},
      {x:9.71,z:8.0,h:14.58,sex:'m',mask:'family',yaw:-.13},
      {x:19.5,z:2.14,h:12.23,sex:'m',mask:'bo',yaw:-.22}
    ];
    // The deformed turf and the pedestrian switchback share the same survey elevation.
    const terrain=new T.BufferGeometry(),vertices=[],uv=[],colors=[],index=[],nr=25,na=112;
    for(let j=0;j<=nr;j++)for(let i=0;i<=na;i++){
      const a=i/na*TAU,r=j/nr,X=42*r*Math.cos(a),Z=-3+29*r*Math.sin(a),H=hill(X,Z);
      vertices.push(X,H,Z);uv.push(X/4.31,Z/4.31);const v=.83+.064*Math.sin(X*.17+Z*.12)+.05*Math.cos(Z*.31-X*.11);colors.push(v*.93,v,v*.92);
      if(j<nr&&i<na){const n=j*(na+1)+i,t=n+na+1;index.push(n,t+1,t,n,n+1,t+1);}
    }
    terrain.setAttribute('position',new T.Float32BufferAttribute(vertices,3));terrain.setAttribute('uv',new T.Float32BufferAttribute(uv,2));terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.setIndex(index);terrain.computeVertexNormals();
    const hillside=new T.Mesh(terrain,turf);hillside.receiveShadow=true;ridge.add(hillside);
    for(const f of headless){
      f.s=f.h/1.607;const y=hill(f.x,f.z);f.y=y+.202;
      // Concrete pads run down into the uneven hill beneath both shoes.
      slopeProps.box(stone,f.x,y-.27,f.z,2.46*f.s/5,.91,2.67*f.s/5,f.yaw);
      slopeProps.box(stone,f.x,y+.13,f.z,2.53*f.s/5,.15,2.75*f.s/5,f.yaw);
      for(const side of [-1,1])slopeProps.ground(f.x+side*.1*f.s,y+.207,f.z-.007*f.s,.23*f.s,.43*f.s);
    }
    // Rain-softened stone curbs and intermittent rope mark out the procession, with openings
    // for the existing switchback. An inconspicuous metre stick gives the figures a scale.
    for(const [x,z] of [[-25.3,5.5],[-20.8,7.9],[-12.6,12.3],[7.3,17.2],[13.4,15.9],[22.4,10.0]]){
      const y=hill(x,z);slopeProps.rod(seat,[x,y-.09,z],[x,y+.68,z],.067);slopeProps.box(iron,x,y+.48,z,.16,.075,.12);
    }
    for(let j=0;j<12;j++)slopeProps.box(j%2?concrete:iron,15.7,hill(15.7,16.05)+.12+j*.155,16.05,.12,.151,.091);
    const switchback=[[-1.0,31],[-.85,29],[-.88,23],[-5,20.02],[-11.85,18.16],[-17.35,13.92],[-17.31,10.33],[-14.7,9.22],[-8.92,10.36],[-6.15,12.24]];
    function laneGap(x,z){
      for(let j=1;j<switchback.length;j++){const a=switchback[j-1],e=switchback[j],dx=e[0]-a[0],dz=e[1]-a[1],u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
        if(Math.hypot(x-a[0]-dx*u,z-a[1]-dz*u)<1.57)return true;}
      return Math.hypot(x+6,z-12.2)<2.5||Math.hypot(x-7.4,z-24.8)<2.0;
    }
    function baseGap(x,z){return headless.some(p=>Math.abs(x-p.x)<.26*p.s+.35&&Math.abs(z-p.z)<.28*p.s+.36);}
    for(let j=0;j<120;j++){
      const x=(rand()-.5)*73,z=-10.4+rand()*37,r=.34+rand()*.98;
      if((x/42)**2+((z+3)/29)**2>.98||laneGap(x,z)||baseGap(x,z))continue;
      const y=hill(x,z);slopeProps.put(formRock,stone,x,y+.025,z,r,r*(.28+rand()*.25),r*(.60+rand()*.53),rand()*.61,rand()*TAU,rand()*.38);
    }
    const hillBanks=[];
    for(let j=0;j<630;j++){
      const x=(rand()-.5)*79,z=-19.5+rand()*46;if((x/42)**2+((z+3)/29)**2>1.02||laneGap(x,z)||baseGap(x,z))continue;
      const y=hill(x,z);clump(slopeProps,x,y,z,.25+rand()*.89,[0,2,3,4,5][j%5]);
      if(j%3===0&&!laneGap(x-1.6,z)&&!laneGap(x+1.6,z))hillBanks.push([x,z,2.4+rand()*2.2,.44+rand()*.48,(rand()-.5)*1.3,rand()*TAU]);
    }
    for(let j=0;j<27;j++){
      const x=-39+j*3.0+rand()*2,z=-21.8+rand()*5.4,h=4.8+rand()*5.3;
      tree(slopeProps,x,hill(x,z),z,h,j%3?7:6);
    }
    for(const [x,z,h] of [[-32,2.2,5.9],[-35.6,6,7.7],[32.8,7.5,6.9],[36,10,4.8]])tree(slopeProps,x,hill(x,z),z,h,6);
    for(let j=0;j<4;j++)slopeProps.sheet(thicketMat,-39+j*26,3.8,-31.5-(j%2)*2.5,29,8.5,j%2?.15:-.13);
    wildBanks(ridge,hillBanks,hill);slopeProps.done();

    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer:coarse)').matches&&innerWidth<960;
    const dye=[[1.40,1.48,1.56],[1.65,1.38,1.21],[1.02,1.14,1.26],[2.2,2.0,1.63],[1.18,1.43,1.30],[.85,.93,1.11],[1.96,1.60,1.34],[1.16,1.13,1.20]];
    const mannequinSkins=[[.98,1.02,1.07],[1.12,.99,.94],[.94,.99,1.12],[1.13,1.08,.97],[1.27,1.25,1.21],[.96,1.06,1.05]];
    let loaded=false,asset={},groupBatches=[[],[]],lastBlend=0,camBurst=0;
    const tags={familyHeads:[],ridgeBows:[],ridgeMasks:[],shutterCount:0,shutterElapsed:null,stageY:3.7,hillY:6.2};
    function unpack(buffer){
      const dv=new DataView(buffer);if(dv.getUint32(0)!==0x574a5232)throw Error('合影服装网格格式不匹配');
      const size=dv.getUint32(4,true),off=8+size,schema=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,size)));
      Object.entries(schema.geometry).forEach(([id,p])=>{
        const g=new T.BufferGeometry();const v=new Int16Array(buffer,off+p.p,p.n*3),uv=new Uint16Array(buffer,off+p.u,p.n*2);
        g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(v,x=>x/12000),3));
        g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,off+p.v,p.n*3),3,true));
        g.setAttribute('uv',new T.BufferAttribute(uv,2,true));g.setAttribute('color',new T.BufferAttribute(new Uint8Array(buffer,off+p.c,p.n*3),3,true));
        g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,off+p.f,p.i),1));g.computeBoundingSphere();asset[id]=g;
      });
      asset.maskInfo=schema.masks;
    }
    function createSet(parent,g,m,list,color,role,level,site){
      if(!list.length)return;
      const im=new T.InstancedMesh(g,m,list.length);im.name='Ritual '+role;im.frustumCulled=false;im.castShadow=true;im.receiveShadow=true;
      im.instanceMatrix.setUsage(role==='body'||role==='legs'?T.StaticDrawUsage:T.DynamicDrawUsage);
      if(color)list.forEach((v,i)=>im.setColorAt(i,new T.Color().setRGB(...color(v))));
      parent.add(im);groupBatches[site].push({im,list,role,level});
    }
    function bindingGeometry(){
      const curves=[];
      for(const y of [.022,-.040]){
        const points=[[-.087,y+.003,-.020],[-.088,y+.003,-.083],[-.066,y-.004,-.145],[0,y-.014,-.176],[.066,y-.004,-.145],[.088,y+.003,-.083],[.087,y+.003,-.020]];
        curves.push(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),30,.0027,5,false));
      }
      return curves;
    }
    function populate(){
      for(const lod of [1,3]){
        for(const sx of ['m','f'])for(const sit of [false,true]){
          const all=familyPeople.filter(p=>p.sex===sx&&p.sit===sit&&p.neighbour<0&&(lod===1?!!p.giant:!p.giant));
          const m=clothMats[sx==='m'?0:1],label=sx+'-'+(sit?'sit':'stand')+'-';
          for(const limb of ['lower','upper'])createSet(family,asset[label+limb+'-'+lod],m,all,p=>p.giant?[1.32,1.46,1.54]:dye[(p.seed+(sit?2:0))%dye.length],'body',0,0);
        }
        for(const sx of ['m','f']){
          const list=familyPeople.filter(p=>p.sex===sx&&(lod===1?!!p.giant:!p.giant)),male=sx==='m';
          createSet(family,asset['skull-'+(male?'bo':'mei')+'-'+(lod===1?4:8)],skullMats[male?0:1],list,null,'skull',0,0);
        }
      }
      for(let i=0;i<4;i++)createSet(family,asset['neighbour-'+i],neighbourMat,familyPeople.filter(p=>p.neighbour===i),null,'body',0,0);
      for(const [low,list] of [['-low',familyPeople.filter(p=>!p.giant)],['',[giant]]]){
        createSet(family,asset['mask-family'+low],masks.family,list,null,'print',0,0);
        createSet(family,asset['reverse-family'+low],backing,list,null,'maskBack',0,0);
      }
      for(const g of bindingGeometry())createSet(family,g,binding,familyPeople,null,'binding',0,0);
      for(const f of headless)f.seed=headless.indexOf(f);
      for(const lod of [1,3])for(const sx of ['m','f']){
        const list=headless.filter(p=>p.sex===sx),m=clothMats[sx==='m'?0:1];
        createSet(ridge,asset[sx+'-held-lower-'+lod],m,list,p=>mannequinSkins[p.seed],'legs',lod,1);
        createSet(ridge,asset[sx+'-held-upper-'+lod],m,list,p=>mannequinSkins[p.seed],'bow',lod,1);
      }
      for(const k of Object.keys(masks)){
        const list=headless.filter(p=>p.mask===k);
        createSet(ridge,asset['mask-'+k],masks[k],list,null,'held',0,1);
        createSet(ridge,asset['reverse-'+k],backing,list,null,'heldBack',0,1);
      }
      for(const p of familyPeople){p.root=new T.Matrix4();p.head=new T.Matrix4();p.print=new T.Matrix4();p.skull=new T.Matrix4();p.binding=new T.Matrix4();}
      for(const p of headless){p.root=new T.Matrix4();p.upper=new T.Matrix4();p.held=new T.Matrix4();}
      loaded=true;refresh(0,0,0,0,0);
    }
    const compose=(x,y,z,rx,ry,rz,sx=1,sy=sx,sz=sx)=>{
      dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(sx,sy,sz);dummy.updateMatrix();return dummy.matrix;
    };
    function refresh(t,d,turn,ceremony,elapsed){
      const nearF=Math.abs(d-stops[7].distance)<(coarse?32:70),nearR=Math.abs(d-stops[8].distance)<(coarse?50:85);
      const fd=stops[7].distance,rd=stops[8].distance;
      const sightX=clamp(d-fd,-65,65),ridgeX=clamp(rd-d,-50,50);
      if(family.visible||t===0){
        for(const p of familyPeople){
          const turnBody=(Math.atan2(portraitCameraX-p.x,portraitCameraZ-p.z))*.38;
          const startYaw=clamp(Math.atan2(portraitCameraX-p.x,portraitCameraZ-p.z)-turnBody,-1.02,1.02);
          const parkYaw=clamp(Math.atan2(sightX-p.x,30-p.z)-turnBody,-1.03,1.03);
          const otherEye=p.neighbour===0?1.67:p.neighbour===1?1.61:p.neighbour===2?1.68:1.615;
          const yaw=startYaw+(parkYaw-startYaw)*turn,eye=((p.neighbour>=0?otherEye:p.giant?1.703:1.672)-(p.sit?.355:0)),cant=p.seed%6===0?.078:p.seed%5===0?-.049:.008;
          p.root.copy(compose(p.x,p.y,p.z,0,turnBody,0,p.s));p.head.multiplyMatrices(p.root,compose(0,eye,.013,p.giant?.025:.008,yaw,0));
          const headScale=p.giant?1.27:1.06;
          p.skull.multiplyMatrices(p.head,compose(0,-.002,-.024,0,0,0,headScale,headScale*.98,headScale*.91));p.binding.multiplyMatrices(p.head,compose(0,0,.006,0,0,cant*.40,headScale));
          const mx=p.giant?1.62:1.39;
          p.print.multiplyMatrices(p.head,compose(0,.003,.027,.010,p.seed%7===0?.030:0,cant,mx,mx*.99,.84));
          tags.familyHeads[p.i]=yaw;
        }
      }
      if(ridge.visible||t===0){
        for(const p of headless){
          const bow=(.02+ceremony*(.49+.037*Math.sin(p.seed*2.1)))*(reduced?.72:1);
          const target=clamp(Math.atan2(ridgeX-p.x,40-p.z)-p.yaw,-.14,.14);
          p.root.copy(compose(p.x,p.y,p.z,0,p.yaw,0,p.s));
          p.upper.multiplyMatrices(p.root,compose(0,.855,0,bow,0,0));p.upper.multiply(compose(0,-.855,0,0,0,0));
          const maskScale=.282/asset.maskInfo[p.mask].width;
          p.held.multiplyMatrices(p.upper,compose(0,.979,.333,-bow*.89,target,.010*Math.sin(p.seed*3)));
          p.held.multiply(compose(0,(p.sex==='f'?1.106:1.095)-.979,0,0,0,0,maskScale,maskScale*.98,maskScale*.84));
          tags.ridgeBows[p.seed]=bow;tags.ridgeMasks[p.seed]=target;
        }
      }
      for(let site=0;site<2;site++){
        const root=site===0?family:ridge;if(!root.visible&&t!==0)continue;
        const level=(site===0?nearF:nearR)?1:3;
        for(const batch of groupBatches[site]){
          const on=!batch.level||batch.level===level;batch.im.visible=on;if(!on)continue;
          if(batch.fixed&&['body','legs'].includes(batch.role))continue;
          batch.list.forEach((p,i)=>{
            const m=batch.role==='body'||batch.role==='legs'?p.root:batch.role==='skull'?p.skull:batch.role==='binding'?p.binding:
              batch.role==='print'||batch.role==='maskBack'?p.print:batch.role==='bow'?p.upper:p.held;
            batch.im.setMatrixAt(i,m);
          });batch.im.instanceMatrix.needsUpdate=true;batch.fixed=true;
        }
      }
      lastBlend=turn;
    }
    let stoppedAt=null,hillAt=null,fired=false,firedAt=-1e4,lastT=-1,lastD=-1;
    function update(time,dt,distance){
      if(!Number.isFinite(time)||!Number.isFinite(distance))return;
      const df=distance-stops[7].distance,dr=distance-stops[8].distance;
      if(time<lastT-.01||lastD>=0&&distance<lastD-75){stoppedAt=hillAt=null;fired=false;firedAt=-1e4;tags.shutterCount=0;tags.shutterElapsed=null;}
      lastT=time;lastD=distance;family.visible=Math.abs(df)<173;ridge.visible=Math.abs(dr)<208;
      if(Math.abs(df)<.025&&stoppedAt===null)stoppedAt=time;
      if(Math.abs(dr)<.025&&hillAt===null)hillAt=time;
      if(stoppedAt!==null&&!fired&&Math.abs(df)<.04&&time-stoppedAt>=7){
        fired=true;firedAt=time;tags.shutterCount++;tags.shutterElapsed=time-stoppedAt;helpers.onShutter?.();
      }
      const pulse=time-firedAt,bright=pulse>=0&&pulse<.26?Math.exp(-pulse*20):0;
      flashLight.intensity=bright*(reduced?16:95);flare.material.opacity=bright*(reduced?.38:.87);
      flashMat.color.setRGB(.60+bright*3.5,.60+bright*3.3,.56+bright*2.9);tags.flash=bright;
      const turn=tween((df+37)/27),stopTime=hillAt===null?0:Math.max(0,time-hillAt);
      let bow=.09+.32*tween((dr+56)/36);
      if(hillAt!==null){bow=.41+.59*tween((stopTime-1.0)/4.8);if(stopTime>12)bow-=.73*tween((stopTime-12)/6);}
      if(dr>1)bow*=1-.83*tween(dr/34);
      if(loaded)refresh(time,distance,turn,bow,stopTime);tags.turn=turn;tags.bow=bow;
    }
    const binary=new Promise((resolve,reject)=>new T.FileLoader().setResponseType('arraybuffer').load(base+'ritual.mesh',raw=>{
      try{unpack(raw);populate();resolve();}catch(e){reject(e);}
    },undefined,reject));
    const ready=Promise.all([binary,...pending]);
    family.userData.subjects=familyPeople.length;ridge.userData.subjects=headless.length;
    return {groups,ready,errors,update,effects:tags,dimensions:{familyGiant:6.7,greeters:headless.map(p=>p.h)}};
  }
  return {build,hill};
})();
