/* Roadside incidents are positioned in metres on the same alignment as the bus. */
window.ParkRoadStories = (() => {
  function build(T,scene,route,people) {
    const loader=new T.TextureLoader(),pending=[],events=[],sites=[];
    const cube=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1);
    const tube=new T.CylinderGeometry(1,1,1,12),oval=new T.SphereGeometry(1,12,8);
    const pos=new T.Vector3(),quat=new T.Quaternion(),scale=new T.Vector3(),tmp=new T.Object3D();
    const up=new T.Vector3(0,1,0);
    function textured(name) {
      let resolve,reject;pending.push(new Promise((a,b)=>{resolve=a;reject=b;}));
      const map=loader.load('assets/road-stories/'+name+'.webp',resolve,undefined,reject);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      return new T.MeshBasicMaterial({map,color:0xc3c1b1,side:T.DoubleSide});
    }
    const photo={phone:textured('telephone'),wall:textured('siding'),notice:textured('notices'),ticket:textured('window')};
    const m=(v,rough=.8)=>new T.MeshStandardMaterial({color:v,roughness:rough,metalness:.12});
    const metal=m(0x515a56,.56),rust=m(0x6e5144),oxide=m(0x79392d,.66),wood=m(0x625447),black=m(0x252925),concrete=m(0x827e6e),cream=m(0xb3aa83);
    const light=new T.MeshBasicMaterial({color:0xdbad72}), cord=m(0x24231f),soil=m(0x403c32);
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=96;
    const sc=shadowCanvas.getContext('2d'),grad=sc.createRadialGradient(48,48,0,48,48,47);
    grad.addColorStop(0,'rgba(8,12,11,.7)');grad.addColorStop(.5,'rgba(12,16,13,.40)');grad.addColorStop(1,'rgba(12,16,13,0)');sc.fillStyle=grad;sc.fillRect(0,0,96,96);
    const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,side:T.DoubleSide,depthWrite:false});
    function lettering(words,foreground,background,w=768,h=192) {
      const c=document.createElement('canvas');c.width=w;c.height=h;const a=c.getContext('2d');
      a.fillStyle=background;a.fillRect(0,0,w,h);
      let seed=24511;const rnd=()=>((seed=(Math.imul(seed,1103515245)+12345)>>>0)/4294967296);
      for(let k=0;k<1400;k++){a.fillStyle=rnd()>.5?'rgba(18,22,16,.13)':'rgba(181,163,122,.12)';a.fillRect(rnd()*w,rnd()*h,1+rnd()*10,1+rnd()*3);}
      a.strokeStyle=foreground;a.lineWidth=2;a.strokeRect(6,6,w-12,h-12);a.fillStyle=foreground;a.textAlign='center';a.textBaseline='middle';
      const lines=words.split('|');a.font='600 '+Math.round(h/(lines.length===2?3.05:2.0))+'px "Noto Serif SC","SimSun",serif';
      lines.forEach((v,i)=>a.fillText(v,w/2,(i+.5)*h/lines.length,w*.92));
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
      return new T.MeshBasicMaterial({map,color:0xc5c3ae,side:T.DoubleSide});
    }
    const service=lettering('园区公用电话　017','#d3c49c','#3c4940');
    const timeBoard=lettering('末班　17:40|终点　雾津公园','#d2ccab','#34463c');
    const mile=lettering('雾 津|0 公里','#242d26','#c1b89d',256,384);
    const storeSign=lettering('失 物 招 领','#b6aa88','#455047');
    const boarded=lettering('值 班 室','#c2b89d','#4a4338');
    function makeSite(distance,side,offset,label) {
      const here=route.pose(distance),root=new T.Group();
      root.position.set(here.x+here.rx*side*offset,0,here.z+here.rz*side*offset);
      root.rotation.y=here.heading-side*Math.PI/2;root.name=label;scene.add(root);
      const batches=new Map(),actors=[];
      function insert(geom,mat,matrix) {
        const key=geom.uuid+mat.uuid;
        if(!batches.has(key))batches.set(key,{geom,mat,matrices:[]});
        batches.get(key).matrices.push(matrix.clone());
      }
      function part(geom,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
        tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(sx,sy,sz);tmp.updateMatrix();insert(geom,mat,tmp.matrix);
      }
      function wire(mat,a,b,r) {
        const v1=new T.Vector3(...a),v2=new T.Vector3(...b),d=v2.sub(v1);
        pos.copy(v1).addScaledVector(d,.5);scale.set(r,d.length(),r);quat.setFromUnitVectors(up,d.normalize());
        insert(tube,mat,new T.Matrix4().compose(pos,quat,scale));
      }
      const b={
        root,actors,distance,side,offset,
        box:(mat,x,y,z,w,h,d,ry=0)=>part(cube,mat,x,y,z,w,h,d,0,ry),
        face:(mat,x,y,z,w,h,ry=0)=>part(plane,mat,x,y,z,w,h,1,0,ry),
        oval:(mat,x,y,z,rx,ry,rz,angle=0)=>part(oval,mat,x,y,z,rx,ry,rz,0,angle),
        shadow:(x,z,w,h,y=-.078)=>part(plane,shade,x,y,z,w,h,1,-Math.PI/2),
        wire,part,
        person(kind,v,x,z,yaw){const p=people.make(kind,v);p.position.set(x,.026,z);p.rotation.y=yaw;root.add(p);actors.push(p);b.shadow(x,z,.87,.65,.032);return p;},
        finish(){for(const {geom,mat,matrices} of batches.values()){const inst=new T.InstancedMesh(geom,mat,matrices.length);matrices.forEach((a,i)=>inst.setMatrixAt(i,a));inst.computeBoundingSphere();root.add(inst);}}
      };
      sites.push(b);return b;
    }
    function footpad(b,w,d){b.box(concrete,0,-.046,0,w,.13,d);b.shadow(0,.1,w*1.24,d*1.37,-.101);}
    function milepost(b,x,z) {
      b.box(concrete,x,.40,z,.42,.84,.27,.035);b.box(rust,x,.78,z,.44,.05,.29,.035);
      b.face(mile,x,.42,z+.149,.35,.62,.035);b.shadow(x,z,.78,.64,.023);
    }
    function phone(b) {
      footpad(b,4.8,2.65);
      b.box(wood,-.26,1.37,-.43,1.86,2.79,.13);
      b.face(photo.wall,-.26,1.36,-.354,1.82,2.70);
      b.box(metal,-.26,2.76,.08,2.15,.14,1.25);b.face(service,-.26,2.65,.73,2.0,.22);
      for(const x of [-1.14,.64]){b.box(rust,x,1.28,.47,.065,2.57,.07);b.box(cream,x,1.34,-.01,.038,.82,.86);}
      b.box(oxide,-.25,1.39,-.17,.55,.82,.30);b.face(photo.phone,-.25,1.39,-.009,.525,.795);
      b.wire(cord,[-.46,1.28,.01],[-.62,.57,.10],.012);b.wire(cord,[-.62,.57,.10],[-.53,.36,.18],.012);
      b.wire(cord,[-.53,.36,.18],[-.35,.46,.22],.012);b.wire(black,[-.44,.50,.22],[-.27,.44,.22],.041);
      b.oval(black,-.46,.50,.23,.062,.058,.057);b.oval(black,-.26,.44,.22,.062,.058,.057);
      b.box(light,-.26,2.61,-.12,.51,.039,.12);
      b.face(photo.notice,.11,1.92,-.35,.51,.53);milepost(b,1.60,.33);
      b.person('stranger',0,.96,.46,-.17);
    }
    function shelter(b) {
      footpad(b,6.9,3.3);
      b.box(wood,0,1.38,-1.05,5.7,2.76,.14);b.face(photo.wall,0,1.40,-.97,5.61,2.68);
      b.box(metal,0,2.82,-.05,6.24,.16,2.8);
      for(const x of [-2.68,2.68]){b.box(metal,x,1.34,1.03,.11,2.68,.11);b.wire(rust,[x,2.12,1.04],[x,2.74,.46],.029);}
      b.box(wood,-1.20,.48,-.31,2.51,.10,.48);b.box(wood,-1.20,.84,-.62,2.51,.33,.06);
      for(const x of [-2.24,-.2])b.box(metal,x,.22,-.30,.105,.45,.43);
      b.face(photo.notice,.65,1.50,-.96,1.0,1.05);b.face(timeBoard,-1.29,1.65,-.96,1.52,.74);
      b.person('stranger',0,1.83,.06,.13);
    }
    function ticketWall(b,which) {
      footpad(b,7.3,3.4);
      b.box(wood,0,1.56,-.85,5.9,3.12,1.98);
      b.face(photo.wall,0,1.56,.152,5.83,3.08);
      b.face(photo.ticket,1.33,1.47,.177,2.73,2.73);b.face(photo.notice,-2.15,1.65,.172,.65,.81);
      b.face(which?boarded:storeSign,-.83,2.45,.179,1.50,.42);
      b.box(metal,0,3.16,-.55,6.5,.14,2.85);
      b.box(wood,-.80,1.01,.185,.85,2.02,.096);b.face(photo.wall,-.80,1.01,.242,.79,1.96);
      for(const y of [.60,1.45])b.box(wood,-.80,y,.27,1,.105,.072);
      for(let i=0;i<8;i++){
        const z=.70+i*.47,x=-.83+(i%2-.5)*.18;
        b.oval(soil,x,.026,z,.057,.008,.104,.08);b.oval(soil,x,.027,z+.114,.043,.006,.040,.08);
      }
      const curtain=new T.Mesh(cube,m(0x252c27));curtain.scale.set(.69,.81,.04);curtain.position.set(1.40,1.73,.197);
      b.root.add(curtain);b.shutter=curtain;
    }
    function lamps(b) {
      footpad(b,9.2,1.5);b.box(metal,0,.52,-.31,8.4,.08,.08);
      b.lights=[];
      for(let i=0;i<5;i++){
        const x=(i-2)*1.9;b.box(concrete,x,.32,-.28,.29,.66,.31);b.box(metal,x,1.75,-.28,.074,2.95,.074);
        b.box(metal,x,3.21,-.17,.22,.08,.42);
        const glow=new T.Mesh(oval,new T.MeshBasicMaterial({color:0xdcac70}));glow.scale.set(.125,.105,.15);glow.position.set(x,3.12,-.03);b.root.add(glow);b.lights.push(glow);
      }
      b.person('stranger',1,2.2,.35,Math.PI*.85);
    }
    const last=route.stops.at(-1).distance;
    const specs=[[197,1,7.1,'水边公话',phone],[482,-1,7.5,'候车的人',shelter],[793,1,8.0,'失物招领窗',b=>ticketWall(b,false)],
      [1062,-1,6.9,'里程桩',b=>{footpad(b,3,1.8);milepost(b,-.72,.42);b.person('stranger',1,.34,-.18,2.12);}],
      [1331,1,7.3,'第二部公话',phone],[1548,-1,8.1,'值班室',b=>ticketWall(b,true)],
      [1792,1,8.0,'相同的时刻表',shelter],[2027,-1,7.2,'熄灯路段',lamps],
      [last-104,1,7.2,'南门外的等车人',b=>{footpad(b,4.7,2.2);milepost(b,-1.30,.41);b.person('stranger',0,.10,.28,.04);b.face(timeBoard,1.48,1.43,-.17,.94,.45);b.box(rust,1.48,.85,-.20,.057,1.71,.06);}]];
    specs.forEach(([d,side,offset,label,paint])=>{const b=makeSite(d,side,offset,label);paint(b);b.finish();});
    events.push({d:184,side:1,type:'phone'},{d:801,side:1,type:'knock'},{d:1335,side:1,type:'phone'},
      {d:route.stops[5].distance,side:-1,type:'ferry',gain:.19},{d:1554,side:-1,type:'knock'},
      {d:route.stops[6].distance,side:1,type:'silk',gain:.19},{d:2040,side:-1,type:'relay'});
    const hints=[sites[0],sites[2],sites[6],sites[8]];
    function glimpse(d) {
      for(const b of hints){
        const a=b.distance-d;
        if(a<3||a>42)continue;
        const p=b.root.position,weight=T.MathUtils.smoothstep(a,3,11)*(1-T.MathUtils.smoothstep(a,25,42));
        return {x:p.x,y:1.54,z:p.z,weight:weight*.71};
      }
      return null;
    }
    function update(t,dt,d) {
      for(const b of sites){
        const delta=d-b.distance;b.root.visible=Math.abs(delta)<190;
        if(!b.root.visible)continue;
        if(b.shutter)b.shutter.position.x=1.21+.58*T.MathUtils.smoothstep(delta,1,11);
        if(b.lights)b.lights.forEach((o,i)=>{o.material.color.setHex(delta>i*1.8+1?0x4c4d40:0xe1ac68);});
        const look=T.MathUtils.clamp(-Math.atan(delta/9)*b.side,-.88,.88);
        for(const person of b.actors)person.userData.lookAtLocal?.(look,.03);
      }
    }
    return {groups:sites.map(b=>b.root),sites,ready:Promise.all(pending),events,glimpse,update};
  }
  return {build};
})();
