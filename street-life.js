/* Shops face the existing forecourts. Walking routes follow their finished pavement or the surveyed site footpaths. */
window.ParkStreetLife=(()=>{
  function build(T,renderer,scene,route,corridor,works,people){
    const group=new T.Group();group.name='Park streets and pedestrians';scene.add(group);
    const pending=[],loader=new T.TextureLoader(),hubs=[],walkers=[],standing=[],clockHands=[],lockDoors=[],vapour=[],screens=[];
    let seed=31727;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    function photo(file,repeat=false){
      let ok,no;pending.push(new Promise((a,b)=>{ok=a;no=b;}));
      const t=loader.load(file,ok,undefined,no);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;
    }
    const m=(color,roughness=.76,metalness=.06,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map,side:T.DoubleSide});
    const images=Object.fromEntries(['noodles','clockshop','produce','steamer','bus-stop','canvas','television','lockers'].map(n=>[n,photo('assets/street-life/'+n+'.webp')]));
    const panels={};for(const k of Object.keys(images))panels[k]=m(0xf0e9d9,k==='television'?.34:.70,.06,images[k]);
    const pave=m(0xb2b3a5,.72,.03,photo('assets/landmarks/paving.webp',true));
    const steel=m(0x9faaa3,.29,.72),galv=m(0x718780,.44,.56),iron=m(0x393e3b,.61,.44),wood=m(0x866b4c,.82,.02);
    const canvas=m(0xb3b0a1,.74,.04,images.canvas),timber=m(0xbbad89,.78,.04,photo('assets/landmarks/timber.webp',true));
    const ochre=m(0x9e7752),rubber=m(0x242723,.93),cream=m(0xe7d9b3),rust=m(0x825b48),blue=m(0x536f78,.51,.32),gilt=m(0xb39868,.42,.56);
    const lamp=new T.MeshBasicMaterial({color:new T.Color(2.2,1.21,.50)});
    const box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,16),ball=new T.SphereGeometry(1,16,10),face=new T.PlaneGeometry(1,1);
    const ring=new T.TorusGeometry(1,.074,6,32),disk=new T.CircleGeometry(1,40);
    const helper=new T.Object3D(),up=new T.Vector3(0,1,0),vec=new T.Vector3(),along=new T.Vector3(),mat4=new T.Matrix4();
    function streetPosition(d,s,l,y){const p=route.pose(d);return new T.Vector3(p.x+p.rx*s*l,y,p.z+p.rz*s*l);}
    function lower(q){return Math.max(.088,corridor.heightAt(q.d-5.3,q.s,6.75)+.03);}
    function basinShape(q){const wide=['row','yard','hamlet'].includes(q.kind);return {rx:wide?1.36:1.08,rz:wide?4.02:3.12};}
    function height(q,d,l){
      const b=basinShape(q),r=Math.hypot((d-q.d+5.3)/(b.rz*1.06),(l-6.75)/(b.rx*1.06)),level=lower(q);
      const outer=Math.max(.104+.011*(l-5.3),corridor.heightAt(d,q.s,l)+.053);
      return T.MathUtils.lerp(level-.025+.016*Math.min(1,r*r),outer,T.MathUtils.smoothstep(r,.85,1.39));
    }
    function sidewalk(q,parent){
      const pos=[],uv=[],idx=[],h=Math.min(21.5,q.span*.78),n=Math.ceil(2*h/.82),m=9;
      for(let i=0;i<=n;i++){
        const d=q.d-h+2*h*i/n;
        for(let j=0;j<=m;j++){
          const l=5.23+3.95*j/m,pt=streetPosition(d,q.s,l,height(q,d,l));pos.push(pt.x,pt.y,pt.z);uv.push((d-q.d)/3.3,l/3.3);
          if(i<n&&j<m){const k=i*(m+1)+j;
            if(q.s===1)idx.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1);
            else idx.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();const o=new T.Mesh(g,pave);o.name='Drained forecourt footway';o.receiveShadow=true;parent.add(o);
      corridor.claimFootway?.(q,o);
    }
    function workshop(parent,d,s,l,h,angle=0){
      const root=new T.Group(),p=route.pose(d);root.position.copy(streetPosition(d,s,l,h));root.rotation.y=p.heading-s*Math.PI/2+angle;parent.add(root);
      const jobs=new Map();
      function batch(g,material,matrix){
        const k=g.uuid+material.uuid;if(!jobs.has(k))jobs.set(k,{g,material,items:[]});jobs.get(k).items.push(matrix.clone());
      }
      function solid(g,material,x,y,z,w,h,depth,rx=0,ry=0,rz=0){
        helper.position.set(x,y,z);helper.rotation.set(rx,ry,rz,'YXZ');helper.scale.set(w,h,depth);helper.updateMatrix();batch(g,material,helper.matrix);
      }
      function beam(material,a,b,r){
        const start=new T.Vector3(...a),dif=new T.Vector3(...b).sub(start);
        mat4.compose(start.addScaledVector(dif,.5),new T.Quaternion().setFromUnitVectors(up,dif.clone().normalize()),new T.Vector3(r,dif.length(),r));batch(cyl,material,mat4);
      }
      const paint={
        root,solid,beam,box:(material,x,y,z,w,h,d)=>solid(box,material,x,y,z,w,h,d),
        front:(material,x,y,z,w,h,yaw=0)=>solid(face,material,x,y,z,w,h,1,0,yaw),
        top:(material,x,y,z,w,h)=>solid(face,material,x,y,z,w,h,1,-Math.PI/2),
        tube:(material,x,y,z,r,h)=>solid(cyl,material,x,y,z,r,h,r),
        sphere:(material,x,y,z,r,hh,rr)=>solid(ball,material,x,y,z,r,hh,rr),
        rim:(material,x,y,z,r,ry=0,rx=0)=>solid(ring,material,x,y,z,r,r,r,rx,ry),
        finish(){for(const {g,material,items} of jobs.values()){
          const mesh=new T.InstancedMesh(g,material,items.length);items.forEach((ma,i)=>mesh.setMatrixAt(i,ma));mesh.computeBoundingSphere();root.add(mesh);
        }}
      };return paint;
    }
    function produceCrate(w,x,y,z,n){
      w.box(timber,x,y+.168,z,.79,.33,.54);w.top(panels.produce,x,y+.342,z,.755,.51);
      for(const a of [-.38,.38])w.box(wood,x+a,y+.29,z,.04,.17,.56);
      for(const a of [-.256,.256])w.box(wood,x,y+.29,z+a,.78,.17,.027);
      for(let i=0;i<11;i++){
        const xx=x+.04+rnd()*.31,zz=z+(rnd()-.5)*.41;
        w.sphere(i%3?mTangerine:mLeaf,xx,y+.34+rnd()*.035,zz,.044+rnd()*.012,.044,.052);
      }
      if(n)w.box(cream,x-.22,y+.46,z+.26,.18,.12,.015);
    }
    const mTangerine=m(0x9d9c3c,.57),mLeaf=m(0x66713e,.75);
    const steamCanvas=document.createElement('canvas');steamCanvas.width=steamCanvas.height=64;
    const sc=steamCanvas.getContext('2d'),sg=sc.createRadialGradient(32,32,1,32,32,31);
    sg.addColorStop(0,'rgba(226,230,219,.56)');sg.addColorStop(.44,'rgba(222,228,221,.26)');sg.addColorStop(1,'rgba(218,224,216,0)');sc.fillStyle=sg;sc.fillRect(0,0,64,64);
    const steam=new T.CanvasTexture(steamCanvas);
    const contactCanvas=document.createElement('canvas');contactCanvas.width=contactCanvas.height=96;
    const cc=contactCanvas.getContext('2d'),cg=cc.createRadialGradient(48,48,0,48,48,47);
    cg.addColorStop(0,'rgba(14,16,14,.62)');cg.addColorStop(.33,'rgba(14,16,14,.43)');cg.addColorStop(1,'rgba(14,16,14,0)');
    cc.fillStyle=cg;cc.fillRect(0,0,96,96);
    const footContact=new T.MeshBasicMaterial({map:new T.CanvasTexture(contactCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    function cart(w,hq){
      for(const z of [-.44,.44])for(const x of [-.80,.73]){
        w.rim(rubber,x,.294,z,.278);w.rim(galv,x,.294,z,.212);
        for(let i=0;i<12;i++){const a=i*Math.PI/6;w.beam(steel,[x,.294,z],[x+Math.cos(a)*.217,.294+Math.sin(a)*.217,z],.004);}
      }
      w.box(blue,0,.84,0,2.04,.90,.86);w.front(panels.noodles,0,.84,.44,1.98,.90);
      w.box(steel,0,1.305,0,2.14,.077,.98);
      for(const x of [-.96,.96])for(const z of [-.39,.39])w.beam(galv,[x,1.3,z],[x,2.30,z],.027);
      w.solid(box,canvas,0,2.34,-.01,2.49,.085,1.44,-.063);w.front(canvas,0,2.24,.72,2.48,.19);
      for(const x of [-.65,-.54]){w.tube(steel,x,1.46,-.25,.079,.31);for(let i=0;i<5;i++)w.beam(wood,[x+(i-2)*.012,1.57,-.25],[x+(i-2)*.021,1.82,-.26],.005);}
      w.tube(steel,.56,1.49,-.10,.245,.36);w.rim(steel,.56,1.665,-.10,.246,0,-Math.PI/2);
      w.tube(timber,-.17,1.44,.09,.305,.18);w.top(panels.steamer,-.17,1.547,.09,.58,.58);
      for(const x of [-.93,.95])w.sphere(lamp,x,2.17,-.305,.036,.058,.036);
      for(let i=0;i<6;i++){
        const mat=new T.SpriteMaterial({map:steam,transparent:true,depthWrite:false,color:0xb9c7bb,opacity:.13});
        const vap=new T.Sprite(mat);w.root.add(vap);vapour.push({vap,i,d:hq.d});
      }
    }
    function bicycle(w,x,z){
      const y=.36;
      for(const xx of [-.55,.55]){
        w.rim(rubber,x+xx,y,z,.34);w.rim(steel,x+xx,y,z,.292);
        for(let n=0;n<14;n++){const a=n*Math.PI/7;w.beam(steel,[x+xx,y,z],[x+xx+Math.cos(a)*.29,y+Math.sin(a)*.29,z],.0038);}
      }
      const edge=(a,b,r=.019)=>w.beam(blue,[x+a[0],a[1],z],[x+b[0],b[1],z],r);
      edge([-.55,.36],[-.13,.84]);edge([-.13,.84],[.37,.83]);edge([.37,.83],[-.03,.34]);edge([-.03,.34],[-.55,.36]);edge([-.03,.34],[-.13,.84]);edge([.37,.86],[.55,.36]);edge([.37,.83],[.36,1.02],.016);
      w.box(rubber,x-.15,.91,z,.21,.056,.14);w.beam(steel,[x+.35,1.03,z-.16],[x+.35,1.03,z+.16],.014);
      w.box(wood,x+.57,.74,z,.33,.24,.31);w.top(panels.produce,x+.57,.866,z,.30,.28);
    }
    function oldClock(){
      const c=document.createElement('canvas');c.width=c.height=256;const a=c.getContext('2d');a.fillStyle='#bdb8a6';a.fillRect(0,0,256,256);
      a.translate(128,128);a.textAlign='center';a.textBaseline='middle';a.fillStyle='#332f27';a.font='bold 26px Georgia,serif';
      for(let i=0;i<60;i++){const angle=i*Math.PI/30;a.save();a.rotate(angle);a.fillRect(-1.2,-119,i%5===0?3:1.4,i%5===0?13:7);a.restore();}
      for(let i=1;i<=12;i++){const an=i*Math.PI/6;a.fillText(String(i),Math.sin(an)*91,-Math.cos(an)*91);}
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return m(0xffffff,.66,.03,map);
    }
    const clockFace=oldClock();
    function clockshop(w,hq){
      w.box(wood,0,1.28,-.28,3.82,2.56,.76);w.front(panels.clockshop,0,1.29,.109,3.73,2.48);
      w.box(galv,0,2.61,-.13,4.20,.12,1.31);
      for(let i=0;i<4;i++){
        const x=-1.38+i*.91,r=i%2?.235:.27,y=1.62+Math.sin(i*1.8)*.25;
        w.solid(cyl,iron,x,y,.186,r,.12,r,Math.PI/2);
        w.solid(disk,clockFace,x,y,.25,r*.95,r*.95,1);w.rim(gilt,x,y,.254,r*.97);
        const pivot=new T.Group();pivot.position.set(x,y,.267);w.root.add(pivot);
        const hand=new T.Mesh(box,iron);hand.scale.set(.015,r*.73,.009);hand.position.y=r*.31;pivot.add(hand);
        const minutes=new T.Mesh(box,rust);minutes.scale.set(.012,r*.54,.012);minutes.position.set(x-.047,y+.023,.264);minutes.rotation.z=1.32;w.root.add(minutes);
        clockHands.push({pivot,d:hq.d,i});
      }
      w.box(wood,-.23,.77,.56,2.92,.067,.83);for(const x of [-1.48,1.07])w.box(iron,x,.37,.55,.07,.74,.64);
      w.tube(lamp,.0,2.29,.37,.044,.103);
    }
    const monitorTarget=new T.WebGLRenderTarget(352,256,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
    monitorTarget.texture.colorSpace=T.SRGBColorSpace;
    const feed=new T.ShaderMaterial({uniforms:{capture:{value:monitorTarget.texture}},
      vertexShader:'varying vec2 pos;void main(){pos=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform sampler2D capture;varying vec2 pos;void main(){vec2 p=pos-.5;vec2 q=.5+p*(1.+.074*dot(p,p));vec3 c=texture2D(capture,q).rgb;
        float y=dot(c,vec3(.22,.70,.08));gl_FragColor=vec4(vec3(.015,.026,.022)+vec3(.69,.91,.78)*pow(max(y,0.),.75),1.);
        #include <colorspace_fragment>
      }`});
    let monitorYard,watchCamera;
    function monitors(w,hq){
      monitorYard=hq;w.box(timber,0,.42,0,2.76,.10,.85);
      for(const x of [-1.22,1.22])w.box(iron,x,.20,0,.063,.4,.61);
      for(const [x,y,s] of [[-.88,.89,.81],[.03,.82,.67],[.93,.85,.71],[-.83,1.56,.50],[.01,1.39,.46]]){
        w.box(iron,x,y,0,s,s*.76,s*.77);w.front(panels.television,x,y,s*.386+.008,s*.99,s*.74);
        const screen=new T.Mesh(face,feed);screen.position.set(x-.076*s,y+.015*s,s*.386+.016);screen.scale.set(s*.67,s*.50,1);w.root.add(screen);screens.push(screen);
      }
      w.solid(box,canvas,0,2.09,-.17,3.24,.10,1.53,-.09);for(const x of [-1.44,1.44])w.box(galv,x,1.02,-.68,.06,2.04,.06);
      const anchor=streetPosition(hq.d+13,hq.s,14.4,3.83),look=streetPosition(hq.d-1,hq.s,7.50,1.13);
      watchCamera=new T.PerspectiveCamera(59,352/256,.15,100);watchCamera.position.copy(anchor);watchCamera.lookAt(look);watchCamera.updateMatrixWorld();
      watchCamera.userData.parkWaterReflection=true;
    }
    function parcel(w,hq){
      w.box(iron,0,.97,-.21,2.67,1.91,.65);w.box(steel,0,1.97,-.15,2.80,.11,.82);
      for(let i=0;i<3;i++)for(let j=0;j<2;j++){
        const x=(i-1)*.83,y=.52+j*.88;
        if(i===1&&j===1){
          w.box(rubber,x,y,.129,.75,.78,.025);
          const pivot=new T.Group();pivot.position.set(x-.39,y,.139);w.root.add(pivot);
          const door=new T.Mesh(box,ochre);door.scale.set(.78,.80,.035);door.position.x=.39;pivot.add(door);
          const label=new T.Mesh(face,panels.lockers);label.scale.set(.77,.79,1);label.position.set(.39,0,.023);pivot.add(label);lockDoors.push({pivot,d:hq.d});
        }else w.front(panels.lockers,x,y,.134,.78,.8);
      }
    }
    function stopBench(w){
      for(const x of [-.87,.87]){w.box(iron,x,.23,0,.087,.46,.46);w.beam(steel,[x,.42,-.21],[x,.94,-.27],.027);}
      for(let i=0;i<3;i++)w.box(timber,0,.48,-.17+i*.153,2.18,.074,.13);
      for(const y of [.74,.91])w.box(timber,0,y,-.27,2.15,.127,.044);
      w.box(galv,1.47,1.17,0,.064,2.36,.064);w.front(panels['bus-stop'],1.47,1.61,.045,.72,1.06);
    }
    function actor(parent,kind,variant,x,y,z,yaw,options={}){
      const o=people.make(kind,variant,options);o.position.set(x,y,z);o.rotation.y=yaw;parent.add(o);
      const contact=new T.Mesh(face,footContact);contact.rotation.x=-Math.PI/2;contact.scale.set(.70,.86,1);contact.position.y=.003;contact.renderOrder=2;o.add(contact);
      return o;
    }
    function registerWalker(parent,pts,variant,offset,speed,roadD,options={}){
      const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p.x,p.y+.010,p.z)),false,'centripetal');
      curve.arcLengthDivisions=Math.max(80,pts.length*5);const length=curve.getLength();if(length<2)return;
      const o=actor(parent,'walker',variant,0,0,0,0,options);
      walkers.push({o,curve,length,offset,speed,d:roadD,hold:1.55+rnd()*1.65,phase:rnd()*6.28});
    }
    function streetPositioned(q,delta,l){return streetPosition(q.d+delta,q.s,l,height(q,q.d+delta,l));}
    function stall(q,parent,d,l,make){
      const h=height(q,d,T.MathUtils.clamp(l,5.35,9.05));
      const w=workshop(parent,d,q.s,l,h+.005);make(w,q);w.finish();
    }
    const busy=new Set([2,4,5,7,8]);
    corridor.yards.forEach((q,i)=>{
      const parent=new T.Group();parent.name='Street activity · '+q.kind;group.add(parent);hubs.push({d:q.d,root:parent});sidewalk(q,parent);
      if(i===2||i===7)stall(q,parent,q.d+3.3,9.28,cart);
      else if(i===5)stall(q,parent,q.d+3,9.22,clockshop);
      else if(i===8)stall(q,parent,q.d-.85,9.44,monitors);
      else if(i===1||i===6)stall(q,parent,q.d+3.8,9.22,parcel);
      else if(i===4)stall(q,parent,q.d+5.1,9.47,(w)=>{for(let k=0;k<5;k++)produceCrate(w,(k%3-.9)*.85,Math.floor(k/3)*.37,(k%2)*.14,k%3===0);});
      else stall(q,parent,q.d+4.3,9.21,stopBench);
      stall(q,parent,q.d-10.7,9.25,w=>{bicycle(w,0,0);if(i%3===0)bicycle(w,1.55,-.38);});
      const count=busy.has(i)?3:2;
      for(let n=0;n<count;n++){
        const lane=[5.79,7.62,6.88][n],begin=-16.7+(n===2?3:0),end=17.4-(n===1?2.2:0),pts=[];
        for(let j=0;j<=14;j++){const off=T.MathUtils.lerp(begin,end,j/14);
          const avoid=Math.exp(-Math.pow((off+5.3)/3.2,2))*(n===0?-.24:n===2?.80:.28);
          const l=lane+Math.sin(j*.57+n+i)*.11+avoid;pts.push(streetPositioned(q,off,l));}
        if(n===1)pts.reverse();
        registerWalker(parent,pts,i*3+n,6+n*13+rnd()*18,.63+rnd()*.55,q.d);
      }
      const stations=busy.has(i)?[[4.1,8.58,.12],[5.75,8.45,-.31],[-8,8.73,-1.1]]:[[5.3,8.50,.36],[-8.0,8.0,-.46]];
      if(i===8)stations.push([8.1,8.52,.06],[9.35,8.49,.05]);
      for(const [j,[off,l,angle]] of stations.entries()){
        const at=streetPositioned(q,off,l),p=route.pose(q.d+off),yaw=p.heading+q.s*Math.PI/2+angle;
        const o=actor(parent,'local',i*4+j,at.x,at.y+.006,at.z,yaw,{umbrella:i%4===0&&j===1});
        standing.push({o,d:q.d,i:i*4+j,queue:i===8&&j!==2});
      }
    });
    for(const [i,path] of works.walkways.entries()){
      if(path.width<1.43||path.points.length<12)continue;
      const index=path.stationIndex,d=route.stops[index]?.distance;if(!Number.isFinite(d))continue;
      const trim=Math.min(4,Math.floor(path.points.length*.12)),p=path.points.slice(trim,path.points.length-trim);
      const point=p[Math.floor(p.length/2)];if(!point||!Number.isFinite(point.y))continue;
      const parent=new T.Group();parent.name='Pedestrians · '+path.id;group.add(parent);hubs.push({d,root:parent});
      registerWalker(parent,p,i+1,7+i*3.7,.58+(i%3)*.17,d);
      if(i%3===1&&path.width>2.1)registerWalker(parent,p.slice().reverse(),i+4,17.3+i,.69,d);
    }
    let lastFeed=-10,backwardAt=null,lastD=-1;
    function update(t,dt,d){
      if(d<lastD-30||t<lastFeed){backwardAt=null;lastFeed=-10;}lastD=d;
      for(const h of hubs)h.root.visible=Math.abs(d-h.d)<126;
      for(const w of walkers){
        if(!w.o.parent.visible)continue;
        const ramp=.44,travel=w.length/w.speed+ramp,period=2*(travel+w.hold),clock=t+w.offset,cycle=clock%period;
        const forward=cycle<travel,back=cycle>=travel+w.hold&&cycle<2*travel+w.hold;
        const leg=forward?cycle:back?cycle-travel-w.hold:0;
        const travelled=leg<ramp?.5*w.speed*leg*leg/ramp:leg>travel-ramp?w.length-.5*w.speed*(travel-leg)**2/ramp:w.speed*(leg-.5*ramp);
        const distance=forward?travelled:cycle<travel+w.hold?w.length:back?w.length-travelled:0;
        const u=T.MathUtils.clamp(distance/w.length,0,1);w.curve.getPointAt(u,vec);w.o.position.copy(vec);w.curve.getTangentAt(u,along);
        let turn=0;
        if(!forward){if(cycle<travel+w.hold)turn=Math.PI*T.MathUtils.smoothstep(cycle,travel+.1,travel+w.hold-.1);
          else if(back)turn=Math.PI;else turn=Math.PI*(1.+T.MathUtils.smoothstep(cycle,2*travel+w.hold+.1,2*(travel+w.hold)-.1));}
        w.o.rotation.y=Math.atan2(along.x,along.z)+turn;
        const stride=forward||back?Math.min(1,leg/ramp,(travel-leg)/ramp):0;
        const steps=Math.floor(clock/period)*2*w.length+(forward?distance:cycle<travel+w.hold?w.length:back?2*w.length-distance:2*w.length);
        w.o.userData.setGait(w.phase+steps*2*Math.PI/(w.o.userData.strideLength||1.27),stride);
      }
      for(const a of standing)if(a.o.parent.visible){
        const yaw=a.queue?.02:.23*Math.sin(t*.47+a.i*1.75);
        a.o.userData.lookAtLocal?.(yaw,a.queue?.21:Math.sin(t*.23+a.i)*.06);
      }
      if(clockHands.length&&d>=clockHands[0].d-9&&backwardAt===null)backwardAt=t;
      const time=backwardAt===null?t:backwardAt-(t-backwardAt)*2.7;
      for(const h of clockHands)h.pivot.rotation.z=-Math.floor(time)*Math.PI/30;
      for(const entry of lockDoors)entry.pivot.rotation.y=-.89*T.MathUtils.smoothstep(d-entry.d,2,12);
      for(const s of vapour){if(Math.abs(d-s.d)>100)continue;
        const q=(t*.36+s.i/6)%1;s.vap.position.set(.55+.18*q*Math.sin(t*.71+s.i),1.68+q*.92,-.10+q*.11);
        s.vap.scale.setScalar(.15+.50*q);s.vap.material.opacity=Math.sin(q*Math.PI)*.17;}
    }
    function capture(t,d){
      if(!watchCamera||Math.abs(d-monitorYard.d)>49||t-lastFeed<.10)return;
      lastFeed=t;const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate,seen=[];
      renderer.shadowMap.needsUpdate=false;screens.forEach(s=>s.visible=false);
      if(Math.abs(d-monitorYard.d)<13)for(const a of standing)if(a.queue){seen.push(a.o);a.o.visible=false;}
      try{renderer.setRenderTarget(monitorTarget);renderer.clear();renderer.render(scene,watchCamera);}
      finally{renderer.setRenderTarget(previous);renderer.shadowMap.needsUpdate=shadow;seen.forEach(o=>o.visible=true);screens.forEach(s=>s.visible=true);}
    }
    function glimpse(d){
      for(const idx of [1,3,5,7,8]){
        const q=corridor.yards[idx],a=q.d-d;if(a< -9||a>43)continue;
        const w=T.MathUtils.smoothstep(a,-9,1)*(1-T.MathUtils.smoothstep(a,25,43));
        const detail=a<12,point=streetPosition(q.d+(detail?-4.2:2.1),q.s,detail?7.26:9.15,detail?.55:1.48);
        return {x:point.x,y:point.y,z:point.z,weight:w*.88};
      }return null;
    }
    return {group,ready:Promise.all(pending),walkers,standing,hubs,clockHands,screens,puddleLevel:lower,basinShape,glimpse,update,capture};
  }
  return {build};
})();
