/* Fixed, metre-scale public works. Pavement geometry and traffic use the same measured centreline. */
window.ParkPlaceDetail=(()=>{
  'use strict';
  const T=Math.PI*2, cached=new WeakMap(), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const conc=0,rock=1,tar=2,galv=3,deckWood=4,tile=5,coachFront=6,coachBack=7,bridgeSign=8,directionSign=9,dutyDoor=10,pump=11,earth=12,wood=13,green=14,paint=15;
  function stationFrame(stop){
    const angle=stop.heading-(stop.side<0?-1:1)*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle),x=stop.focus.x,z=stop.focus.z;
    return {angle,world(a){return {x:x+a[0]*c+a[2]*s,y:a[1],z:z-a[0]*s+a[2]*c};},
      local(p){const dx=p.x-x,dz=p.z-z;return [dx*c-dz*s,p.y||0,dx*s+dz*c];}};
  }
  function roadside(route,frame,d,side,lateral=3.98){
    const p=route.pose(d);
    return frame.local({x:p.x+p.rx*side*lateral,y:.044,z:p.z+p.rz*side*lateral});
  }
  function corridorSpline(TH,points,closed=false){
    const line=new TH.CatmullRomCurve3(points.map(p=>new TH.Vector3(p[0],0,p[1])),closed,'centripetal');
    line.arcLengthDivisions=closed?3000:Math.max(100,points.length*28);
    const length=line.getLength();
    function at(s,offset=0){
      const u=closed?((s%length+length)%length)/length:clamp(s/length,0,1);
      const p=line.getPointAt(u),v=line.getTangentAt(u);
      return {x:p.x-v.z*offset,z:p.z+v.x*offset,dx:v.x,dz:v.z,lx:-v.z,lz:v.x};
    }
    return {at,length};
  }
  function layout(route){
    const key=route.stops;if(cached.has(key))return cached.get(key);
    const TH=window.THREE||THREE,stops=route.stops,frame=stationFrame(stops[0]);
    // First 206 metres run west to east over the rectangular deck. Both graded approaches
    // curve onto a lower municipal street that goes around the far-bank neighbourhood.
    const loop=corridorSpline(TH,[[-106,64],[-65,64],[0,64],[58,64],[100,64],[128,64],[158,65],
      [188,68],[212,63],[232,45],[238,18],[231,-10],[212,-29],[181,-38],[148,-38],[124,-49],
      [78,-54],[24,-65],[-38,-68],[-87,-61],[-127,-49],[-166,-46],[-191,-30],[-212,-11],
      [-225,12],[-220,35],[-198,54],[-173,62],[-147,64],[-127,64]],true);
    const west=0,east=206;
    function roadY(s){
      s=(s%loop.length+loop.length)%loop.length;
      if(s<=east)return 5.085;
      const delta=Math.min(s-east,loop.length-s);
      return .205+(5.085-.205)*(1-smooth(delta/103));
    }
    function sample(s,offset=0){const p=loop.at(s,offset);p.y=roadY(s);return p;}
    function closest(local){
      let best=Infinity,measure=0;
      for(let i=0;i<loop.length;i+=1){const p=loop.at(i),d=(p.x-local[0])**2+(p.z-local[1])**2;if(d<best){best=d;measure=i;}}
      return measure;
    }
    const westJ=closest([-212,43]),eastJ=closest([213,-28]);
    const wp=loop.at(westJ),eastP=loop.at(eastJ),roadGate=roadside(route,frame,219,1,3.95);
    const link=corridorSpline(TH,[[wp.x,wp.z],[-213,59],[-210,80],[-204,106],[-193,131],[-186,148],[roadGate[0],roadGate[2]]]);
    const branch=corridorSpline(TH,[[eastP.x,eastP.z],[192,-21],[161,-14],[132,-11],[109,-6],[91,-1]]);
    const points=new Map(),grid=12;
    function mark(a,b,clear){
      const minX=Math.floor((Math.min(a.x,b.x)-clear-4)/grid),maxX=Math.floor((Math.max(a.x,b.x)+clear+4)/grid);
      const minZ=Math.floor((Math.min(a.z,b.z)-clear-4)/grid),maxZ=Math.floor((Math.max(a.z,b.z)+clear+4)/grid);
      for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
        const id=i+','+j;if(!points.has(id))points.set(id,[]);points.get(id).push([a.x,a.z,b.x,b.z,clear]);
      }
    }
    function registerCurve(curve,fr,width){let a=null;for(let i=0;i<=Math.ceil(curve.length/5);i++){const b=curve.at(Math.min(curve.length,i*5)),world=fr.world([b.x,0,b.z]);if(a)mark(a,world,width);a=world;}}
    registerCurve(loop,frame,10.8);registerCurve(link,frame,5.6);registerCurve(branch,frame,4.6);
    const entries=[[219,1,8.4]];
    const addEntry=(i,x,width)=>{const s=stops[i];if(s)entries.push([s.distance-s.side*x,s.side,width]);};
    addEntry(4,-2.2,1.8);addEntry(5,8.3,2.5);addEntry(6,-8.2,1.8);addEntry(6,16.0,2.8);addEntry(7,-14.0,3.0);addEntry(7,0,1.8);addEntry(8,-1.3,2.0);
    const fractions=[.57,.55,.51,.61,.49,.55,.56,.48,.52];
    for(let i=0;i<stops.length-1;i++)entries.push([stops[i].distance+(stops[i+1].distance-stops[i].distance)*fractions[i%9]+.72,i%2?1:-1,5.95]);
    const result={loop,sample,closest,west,east,link,branch,westJ,eastJ,frame,entries,maskAt(x,z){
      const list=points.get(Math.floor(x/grid)+','+Math.floor(z/grid));let mask=0;
      if(!list)return 0;
      for(const [ax,az,bx,bz,w] of list){
        const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);
        mask=Math.max(mask,1-smooth((Math.hypot(x-ax-dx*t,z-az-dz*t)-w)/3));
      }
      return mask;
    }};
    cached.set(key,result);return result;
  }
  function curbOpening(route,d,s){return layout(route).entries.some(e=>e[1]===s&&Math.abs(e[0]-d)<e[2]);}
  // One owner per patch of finished pavement. Polygon clipping happens once at construction,
  // in local metres; a branch inherits the adjoining crown height at the cut, with its own UVs.
  function groundPartition(cell=6) {
    const bins=new Map();
    function tileKeys(t,fn) {
      for(let x=Math.floor(t.x0/cell);x<=Math.floor(t.x1/cell);x++)
        for(let z=Math.floor(t.z0/cell);z<=Math.floor(t.z1/cell);z++)fn(x+','+z);
    }
    function add(t){tileKeys(t,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t);});}
    function nearby(t){const out=new Set();tileKeys(t,k=>{for(const other of bins.get(k)||[])if(other.x1>t.x0+1e-7&&other.x0<t.x1-1e-7&&other.z1>t.z0+1e-7&&other.z0<t.z1-1e-7)out.add(other);});return out;}
    function seed(a,b,c,maxGrade=1.0){const t=planar(a,b,c,maxGrade);if(t)add(t);}
    return {add,nearby,seed};
  }
  function planar(a,b,c,maxGrade,upward=false){
    const ux=b[0]-a[0],uz=b[2]-a[2],uy=b[1]-a[1],vx=c[0]-a[0],vz=c[2]-a[2],vy=c[1]-a[1],det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-7||upward&&det>=0)return null;
    const hx=(uy*vz-uz*vy)/det,hz=(ux*vy-uy*vx)/det;
    if(hx*hx+hz*hz>maxGrade*maxGrade)return null;
    return {a,b,c,edges:det>0?[[a,b],[b,c],[c,a]]:[[a,c],[c,b],[b,a]],hx,hz,x0:Math.min(a[0],b[0],c[0]),x1:Math.max(a[0],b[0],c[0]),z0:Math.min(a[2],b[2],c[2]),z1:Math.max(a[2],b[2],c[2])};
  }
  const atHeight=(t,x,z)=>t.a[1]+(x-t.a[0])*t.hx+(z-t.a[2])*t.hz;
  const edgeDist=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);
  function areaXZ(poly){
    if(poly.length<3)return 0;let sum=0;const o=poly[0];
    for(let i=1;i<poly.length-1;i++)sum+=Math.abs(edgeDist(o,poly[i],poly[i+1]));
    return sum*.5;
  }
  function cutSurfaces(buf,index,{tolerance=.04,maxGrade=.50,upward=false,own=true,snap=true}={}){
    if(!buf.i.length)return;
    const source=buf.i,out=[],uv=buf.u||buf.uv,extras=['bare','gravelCover'].filter(a=>buf[a]),position=id=>[buf.p[id*3],buf.p[id*3+1],buf.p[id*3+2]];
    const point=(id)=>[...position(id),id];
    function insert(p,q,t) {
      if(t<=1e-9)return p;if(t>=1-1e-9)return q;
      const id=buf.p.length/3,i=p[3],j=q[3],v=p.slice(0,3).map((n,k)=>n+(q[k]-n)*t);buf.p.push(...v);
      for(let k=0;k<2;k++)uv.push(uv[i*2+k]+(uv[j*2+k]-uv[i*2+k])*t);
      for(let k=0;k<3;k++)buf.c.push(buf.c[i*3+k]+(buf.c[j*3+k]-buf.c[i*3+k])*t);
      for(const name of extras)buf[name].push(buf[name][i]+(buf[name][j]-buf[name][i])*t);
      return [...v,id];
    }
    function copyAtY(p,y) {
      if(Math.abs(p[1]-y)<1e-7)return p;
      const i=p[3],j=buf.p.length/3;buf.p.push(p[0],y,p[2]);uv.push(uv[i*2],uv[i*2+1]);buf.c.push(buf.c[i*3],buf.c[i*3+1],buf.c[i*3+2]);
      for(const name of extras)buf[name].push(buf[name][i]);return [p[0],y,p[2],j];
    }
    function split(poly,a,b,attrs){
      const inside=[],outside=[];let p=poly.at(-1),prev=edgeDist(a,b,p);
      for(const q of poly){
        const val=edgeDist(a,b,q);
        if(prev>1e-8&&val< -1e-8||prev< -1e-8&&val>1e-8){
          const t=prev/(prev-val),v=attrs?insert(p,q,t):p.slice(0,3).map((n,k)=>n+(q[k]-n)*t);
          inside.push(v);outside.push(v);
        }
        if(val>=-1.e-8)inside.push(q);if(val<=1.e-8)outside.push(q);p=q;prev=val;
      }
      return [inside,outside];
    }
    function subtract(poly,cutter) {
      let hit=poly;
      for(const [a,b]of cutter.edges){hit=split(hit,a,b,false)[0];if(hit.length<3)return [poly];}
      if(areaXZ(hit)<2.e-7||hit.some(p=>Math.abs(p[1]-atHeight(cutter,p[0],p[2]))>tolerance))return [poly];
      const fragments=[];let inside=poly;
      for(const [a,b]of cutter.edges){
        const pieces=split(inside,a,b,true);
        if(areaXZ(pieces[1])>2.e-8){
          const piece=snap?pieces[1].map(p=>cutter.edges.every(e=>edgeDist(e[0],e[1],p)>-1.e-6)?copyAtY(p,atHeight(cutter,p[0],p[2])):p):pieces[1];
          fragments.push(piece);
        }
        inside=pieces[0];if(inside.length<3)break;
      }
      return fragments;
    }
    for(let i=0;i<source.length;i+=3){
      const ids=[source[i],source[i+1],source[i+2]],v=ids.map(point),raw=planar(...v,maxGrade,upward);
      if(!raw){out.push(...ids);continue;}
      let polygons=[v];
      for(const c of index.nearby(raw)){
        if(Math.abs(c.hx-raw.hx)+Math.abs(c.hz-raw.hz)>Math.max(.22,maxGrade*.6))continue;
        const nearY=atHeight(c,raw.a[0],raw.a[2])-raw.a[1];
        const drift=(raw.x1-raw.x0)*Math.abs(c.hx-raw.hx)+(raw.z1-raw.z0)*Math.abs(c.hz-raw.hz);
        if(Math.abs(nearY)>tolerance+drift)continue;
        const next=[];for(const poly of polygons)next.push(...subtract(poly,c));polygons=next;if(!polygons.length)break;
      }
      for(const poly of polygons)for(let j=1;j<poly.length-1;j++){
        const tri=[poly[0],poly[j],poly[j+1]];if(areaXZ(tri)<2.e-8||areaXZ(tri.map(p=>[Math.fround(p[0]),0,Math.fround(p[2])]))<1.e-9)continue;
        out.push(tri[0][3],tri[1][3],tri[2][3]);
        if(own){const piece=planar(...tri,maxGrade);if(piece)index.add(piece);}
      }
    }
    buf.i=out;
  }
  function seedBuffer(index,b,maxGrade=1,upward=false){
    for(let i=0;i<b.i.length;i+=3){
      const pos=k=>{const j=b.i[i+k]*3;return [b.p[j],b.p[j+1],b.p[j+2]];},t=planar(pos(0),pos(1),pos(2),maxGrade,upward);
      if(t)index.add(t);
    }
  }
  function makeBuffer(){return {p:[],u:[],c:[],i:[]};}
  function quad(b,v,slot=paint,col=.9,coords=null){
    const k=b.p.length/3,uv=coords||[[0,0],[1,0],[1,1],[0,1]],c=Array.isArray(col)?col:[col,col,col];
    for(let i=0;i<v.length;i++){
      b.p.push(...v[i]);b.c.push(...c);let [u,t]=uv[i];
      if(slot!==null){u=((slot%4)+.013+.974*u)/4;t=((3-Math.floor(slot/4))+.013+.974*t)/4;}
      b.u.push(u,t);
    }
    b.i.push(k,k+1,k+2);if(v.length===4)b.i.push(k,k+2,k+3);
  }
  function atlasFace(b,verts,id,cols,rows,shade=.9,uv=[[0,0],[1,0],[1,1],[0,1]]){
    quad(b,verts,null,shade,uv.map(([u,v])=>[((id%cols)+.014+u*.972)/cols,(rows-1-Math.floor(id/cols)+.014+v*.972)/rows]));
  }
  function box(b,x,y,z,wx,h,dep,slot=conc,col=.90,yaw=0){
    const a=wx/2,c=dep/2,k=h/2,cs=Math.cos(yaw),sn=Math.sin(yaw);
    const p=(i,j,l)=>[x+i*a*cs+l*c*sn,y+j*k,z-i*a*sn+l*c*cs];
    const f=(v)=>quad(b,v,slot,col);
    f([p(-1,-1,1),p(1,-1,1),p(1,1,1),p(-1,1,1)]);f([p(1,-1,-1),p(-1,-1,-1),p(-1,1,-1),p(1,1,-1)]);
    f([p(1,-1,1),p(1,-1,-1),p(1,1,-1),p(1,1,1)]);f([p(-1,-1,-1),p(-1,-1,1),p(-1,1,1),p(-1,1,-1)]);
    f([p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1)]);f([p(-1,-1,-1),p(1,-1,-1),p(1,-1,1),p(-1,-1,1)]);
  }
  function pipe(b,a,e,r,R=r,slot=galv,col=.85,n=7) {
    const ax=e[0]-a[0],ay=e[1]-a[1],az=e[2]-a[2],l=Math.hypot(ax,ay,az);if(l<.001)return;
    const dx=ax/l,dy=ay/l,dz=az/l,m=Math.hypot(dx,dz);
    const ux=m<.001?1:-dz/m,uz=m<.001?0:dx/m,vx=dy*uz,vy=dz*ux-dx*uz,vz=-dy*ux;
    const ring=(p,rr,i)=>{const c=Math.cos(i*T/n)*rr,s=Math.sin(i*T/n)*rr;return [p[0]+ux*c+vx*s,p[1]+vy*s,p[2]+uz*c+vz*s];};
    for(let i=0;i<n;i++)quad(b,[ring(a,r,i),ring(a,r,i+1),ring(e,R,i+1),ring(e,R,i)],slot,col,[[i/n,0],[(i+1)/n,0],[(i+1)/n,1],[i/n,1]]);
  }
  function rope(b,points,r,slot=wood,c=.67){for(let i=1;i<points.length;i++)pipe(b,points[i-1],points[i],r,r,slot,c,6);}
  function cable(b,a,e,sag,r,slot=paint,c=[.09,.10,.10]){
    let prev=a;for(let i=1;i<=9;i++){const t=i/9,p=a.map((n,j)=>n+(e[j]-n)*t-(j===1?4*sag*t*(1-t):0));pipe(b,prev,p,r,r,slot,c,5);prev=p;}
  }
  function board(b,x,y,z,w,h,id,angle=0){
    const cs=Math.cos(angle),sn=Math.sin(angle),p=(u,hh,v)=>[x+cs*u+sn*v,y+hh,z-sn*u+cs*v];
    box(b,x,y+h*.5,z,w+.08,h+.075,.11,galv,.7,angle);
    quad(b,[p(-w/2,0,.059),p(w/2,0,.059),p(w/2,h,.059),p(-w/2,h,.059)],id,.98);
    for(const k of [-1,1])pipe(b,p(k*w*.36,-y,-.08),p(k*w*.36,h-.06,-.08),.053,.047,galv,.7);
  }
  function toMesh(TH,b,mat,name,parent) {
    if(!b.i.length)return null;
    const geo=new TH.BufferGeometry();geo.setAttribute('position',new TH.Float32BufferAttribute(b.p,3));geo.setAttribute('uv',new TH.Float32BufferAttribute(b.u,2));
    geo.setAttribute('color',new TH.Float32BufferAttribute(b.c,3));geo.setIndex(b.i);if(!mat.isMeshBasicMaterial)geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new TH.Mesh(geo,mat);mesh.name=name;parent.add(mesh);return mesh;
  }
  function build(TH,scene,route,helpers={}){
    const stops=route.stops,scheme=layout(route),loader=new TH.TextureLoader(),pending=[],errors=[],groups=[],walkways=[],surfaceByStation=new Map();
    function load(path,repeat=false){
      let settle;pending.push(new Promise(done=>settle=done));
      const t=loader.load('assets/'+path+'.webp',settle,undefined,()=>{errors.push(path);settle();});t.colorSpace=TH.SRGBColorSpace;
      if(repeat)t.wrapS=t.wrapT=TH.MirroredRepeatWrapping;
      t.anisotropy=Math.min(6,helpers.renderer?.capabilities.getMaxAnisotropy()||4);return t;
    }
    const material=(texture,lit=true,color=0xffffff)=>lit?new TH.MeshLambertMaterial({map:texture,side:TH.DoubleSide,vertexColors:true,color}):new TH.MeshBasicMaterial({map:texture,side:TH.DoubleSide,vertexColors:true,color});
    const solids=material(load('place-detail/civil')),road=material(load('place-detail/bridge-road',true)),rip=material(load('place-detail/revetment',true)),
      lawn=material(load('corridor/moss',true)),paving=material(load('landmarks/paving',true)),coachPhoto=material(load('landmarks/bridge-coach'),false,0xd2d7d1),
      serviceFacades=material(load('place-detail/frontages')),boughs=material(load('corridor/understory'),false,0x99a58e),
      forest=material(load('corridor/forest-edge'),false,0xa5aea2);
    forest.alphaTest=.37;boughs.alphaTest=.36;
    for(const m of [solids,road,rip,lawn,paving,serviceFacades]){
      m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.29;\n#include <opaque_fragment>');};
    }
    function groupAt(index){
      const s=stops[index],f=stationFrame(s),g=new TH.Group();g.name='Civil works · '+s.name;g.userData.stationIndex=index;
      g.position.set(s.focus.x,s.focus.y||0,s.focus.z);g.rotation.y=f.angle;scene.add(g);groups.push(g);
      return {g,f,index,solid:makeBuffer(),road:makeBuffer(),rock:makeBuffer(),green:makeBuffer(),pave:makeBuffer(),
        faces:makeBuffer(),leaves:makeBuffer(),forest:makeBuffer()};
    }
    function commit(q){
      const finished=groundPartition(),external=[];
      q.g.updateWorldMatrix(true,false);
      const toLocal=new TH.Matrix4().copy(q.g.matrixWorld).invert(),inst=new TH.Matrix4(),xf=new TH.Matrix4(),p=new TH.Vector3();
      scene.traverse(o=>{
        if(!o.isMesh||!(o.userData.isPavement||q.index===7&&o.material?.userData?.parkGroundOwner))return;
        external.push(o);o.updateWorldMatrix(true,false);
        const g=o.geometry,v=g.attributes.position,idx=g.index?.array,base=new TH.Matrix4().multiplyMatrices(toLocal,o.matrixWorld);
        for(let n=0;n<(o.isInstancedMesh?o.count:1);n++){
          if(o.isInstancedMesh){o.getMatrixAt(n,inst);xf.multiplyMatrices(base,inst);}else xf.copy(base);
          for(let k=0;k<(idx?.length||v.count);k+=3){
            const pts=[0,1,2].map(j=>p.fromBufferAttribute(v,idx?idx[k+j]:k+j).applyMatrix4(xf).toArray());
            if(pts.every(a=>Math.abs(a[0])>(q.index===0?265:56)||Math.abs(a[2])>(q.index===0?244:82)))continue;
            const tr=planar(...pts,.40,true);if(tr)finished.add(tr);
          }
        }
      });
      // External park-road/court surfaces own their shared boundaries. The older return legs
      // of the ring then take precedence over side streets and footways. Aprons, flared kerbs
      // and transition wedges retain only the uncovered pieces, each at the adjoining elevation.
      if(q.index===7)cutSurfaces(q.solid,finished,{tolerance:.008,maxGrade:.38,upward:true,own:false});
      cutSurfaces(q.road,finished,{tolerance:.115,maxGrade:.52});
      const doorsteps=groundPartition();seedBuffer(doorsteps,q.solid,.28,true);
      cutSurfaces(q.pave,doorsteps,{tolerance:.026,maxGrade:.65,own:false});
      cutSurfaces(q.pave,finished,{tolerance:.095,maxGrade:.65});
      cutSurfaces(q.green,finished,{tolerance:.095,maxGrade:1.2});
      cutSurfaces(q.rock,finished,{tolerance:.095,maxGrade:1.65});
      // A clipped side slope can become nearly horizontal where two banks merge. Perform
      // the final trim against only the completed road/soil caps; never trim their top back.
      const cap=groundPartition();for(const b of [q.road,q.pave,q.green])seedBuffer(cap,b,1.65);
      cutSurfaces(q.rock,cap,{tolerance:.035,maxGrade:1.8,own:false,snap:false});
      const structural=toMesh(TH,q.solid,solids,'Structures and attached hardware',q.g);q.asphaltMesh=toMesh(TH,q.road,road,'Continuous wearing course',q.g);
      toMesh(TH,q.rock,rip,'Revetment and earthwork toes',q.g);toMesh(TH,q.green,lawn,'Graded roadside shoulders',q.g);
      q.pathMesh=toMesh(TH,q.pave,paving,'Walkway wearing course',q.g);
      toMesh(TH,q.faces,serviceFacades,'Doors, windows and roof details',q.g);
      toMesh(TH,q.leaves,boughs,'Bank planting',q.g);toMesh(TH,q.forest,forest,'Background copse',q.g);
      surfaceByStation.set(q.index,[q.pathMesh,q.asphaltMesh,structural,...external].filter(Boolean));
    }
    const P=(p,h=0)=>[p.x,p.y+h,p.z];
    const lateral=(p,l,h=0)=>[p.x+p.lx*l,p.y+h,p.z+p.lz*l];
    function strip(b,sampler,start,end,left,right,y0=0,y1=0,step=2,repeat=4,shade=.91){
      const count=Math.max(1,Math.ceil((end-start)/step));
      for(let i=0;i<count;i++){
        const a=start+(end-start)*i/count,k=start+(end-start)*(i+1)/count,pa=sampler(a),pk=sampler(k);
        quad(b,[lateral(pa,left,y0),lateral(pa,right,y1),lateral(pk,right,y1),lateral(pk,left,y0)],null,shade,[[0,a/repeat],[(right-left)/repeat,a/repeat],[(right-left)/repeat,k/repeat],[0,k/repeat]]);
      }
    }
    function walk(q,id,points,width,{material='pave',height=null,step=.75,register=true,gradeSides=true}={}){
      const curve=new TH.CatmullRomCurve3(points.map(p=>new TH.Vector3(...p)),false,'centripetal');
      curve.arcLengthDivisions=Math.max(110,points.length*22);const len=curve.getLength();
      function at(d){
        const u=clamp(d/len,0,1),pt=curve.getPointAt(u),t=curve.getTangentAt(u),k=Math.hypot(t.x,t.z)||1;
        return {x:pt.x,z:pt.z,y:height?height(pt.x,pt.z):pt.y,dx:t.x/k,dz:t.z/k,lx:-t.z/k,lz:t.x/k};
      }
      const count=Math.ceil(len/step),worldPts=[];let prev=null;
      for(let i=0;i<=count;i++){
        const d=len*i/count,c=at(d);worldPts.push(q.f.world(P(c)));
        if(prev)for(const side of [-1,1])if(gradeSides){
          const a=lateral(prev,side*width/2),b=lateral(c,side*width/2);
          const k=lateral(c,side*(width/2+.26)),j=lateral(prev,side*(width/2+.26));k[1]=Math.min(b[1]-.05,-.095);j[1]=Math.min(a[1]-.05,-.095);
          quad(q.solid,[a,b,k,j],earth,.75);
        }
        prev=c;
      }
      strip(q[material],at,0,len,-width/2,width/2,0,0,step,3.7,.92);
      // Overlap the receiving pavement/threshold by a hand's breadth at each end.
      for(const [s,sign] of [[0,-1],[len,1]]){
        const a=at(s),e={...a,x:a.x+a.dx*sign*.16,z:a.z+a.dz*sign*.16};
        quad(q[material],[lateral(a,-width/2),lateral(a,width/2),lateral(e,width/2),lateral(e,-width/2)],null,.92,[[0,s/3.7],[width/3.7,s/3.7],[width/3.7,(s+sign*.16)/3.7],[0,(s+sign*.16)/3.7]]);
      }
      if(register)walkways.push({id,stationIndex:q.index,width,points:worldPts});return {at,length:len,points:worldPts};
    }
    const harbor=groupAt(0),b=harbor.solid,B=scheme,loop=B.loop,L=loop.length,E=B.east;
    // Split the pavement at every deck/approach join so triangles on either side share the exact grade.
    for(const [a,e] of [[0,E],[E,E+103],[E+103,L-103],[L-103,L]])strip(harbor.road,B.sample,a,e,-3.14,3.14,0,0,2.2,4.7,.90);
    box(b,-3,4.718,64,206,.65,7.88,conc,.90);
    for(const z of [61.75,63.23,64.77,66.25])box(b,-3,4.201,z,205.70,.72,.42,conc,.77);
    for(let x=-89.5;x<94;x+=16.5){
      box(b,x,3.86,64,2.12,.75,6.98,conc,.88);
      for(const z of [62.20,65.80]){box(b,x,1.62,z,1.14,4.40,1.04,conc,.79);box(b,x,-.205,z,2.45,.60,2.02,rock,.72);}
    }
    for(const x of [-106,-65,-24,17,58,100]){
      box(b,x,5.086,64,.090,.009,6.24,paint,[.075,.081,.077]);
      for(const a of [-1,1])box(b,x+a*.052,5.087,64,.014,.01,6.2,galv,.61);
    }
    for(const sign of [-1,1]){
      const z=64+sign*3.55;
      box(b,-3,5.132,z,206,.21,.78,conc,.89);
      for(let x=-106;x<100;x+=3.55){
        const y=5.19;
        box(b,x,y+.46,64+sign*3.84,.095,.92,.10,galv,.79);
        for(const h of [.47,.93])pipe(b,[x,y+h,64+sign*3.84],[Math.min(100,x+3.55),y+h,64+sign*3.84],h>.8?.055:.041,h>.8?.055:.041,galv,.89,6);
      }
    }
    function embank(a,e){
      const count=Math.ceil((e-a)/2.0);
      for(let i=0;i<count;i++){
        const da=a+(e-a)*i/count,de=a+(e-a)*(i+1)/count,pa=B.sample(da),pe=B.sample(de);
        for(const s of [-1,1]){
          const u=lateral(pa,s*3.13,-.006),v=lateral(pe,s*3.13,-.006);
          const topA=lateral(pa,s*4.18,-.065),topB=lateral(pe,s*4.18,-.065);
          const toes=(d,p)=>4.53+((p.y+.45)*1.20-.23)*smooth(Math.min(d-E,L-d)/14);
          const toeA=lateral(pa,s*toes(da,pa)),toeB=lateral(pe,s*toes(de,pe));
          toeA[1]=toeB[1]=-.36;
          quad(harbor.green,[u,v,topB,topA],null,.74,[[0,da/2],[0,de/2],[.54,de/2],[.54,da/2]]);
          quad(harbor.rock,[topA,topB,toeB,toeA],null,.82,[[0,da/2.8],[0,de/2.8],[(pe.y+.45)/2.4,de/2.8],[(pa.y+.45)/2.4,da/2.8]]);
        }
      }
    }
    embank(E,L);
    for(const end of [{x:-106,s:-1},{x:100,s:1}]){
      const x=end.x,side=end.s;
      box(b,x+side*.29,2.20,64,1.80,5.52,8.02,conc,.94);
      box(b,x+.10*side,4.50,64,2.00,.74,8.35,conc,.84);
      box(b,x+side*.58,-.03,64,3.34,.90,9.45,rock,.80);
      for(const zside of [-1,1]){
        const wa=[x+side*.60,5.025,64+zside*3.99],wb=[x+side*12.7,3.90,64+zside*5.90],wc=[wb[0],-.22,wb[2]],wd=[wa[0],-.22,wa[2]];
        quad(b,[wa,wb,wc,wd],conc,.9);const off=[0,0,zside*.45],top=pt=>pt.map((v,i)=>v+off[i]);
        quad(b,[wa,top(wa),top(wb),wb],conc,.99);quad(b,[top(wa),top(wb),top(wc),top(wd)],conc,.85);
        const foot=[x+side*1.8,5.21,64+zside*3.6];
        box(b,...foot,.35,.36,.70,conc,.91);
      }
    }
    // Profiled W-beams follow the changing grade and flare down at the remote terminals.
    function crash(side,a,e){
      const span=e-a,N=Math.ceil(span/3.35);
      function point(s,dy,out=0){
        const p=B.sample(s),f=Math.min(s-a,e-s),terminal=1-smooth(f/10);
        return lateral(p,side*(3.82+.73*terminal+out),.77-.34*terminal+dy);
      }
      for(let i=0;i<N;i++){
        const s=a+span*i/N,k=a+span*(i+1)/N;
        const corr=[[-.16,0],[-.105,.056],[0,0],[.095,.060],[.16,0]];
        for(let j=1;j<corr.length;j++)quad(b,[point(s,...corr[j-1]),point(k,...corr[j-1]),point(k,...corr[j]),point(s,...corr[j])],galv,.89);
        const post=point(s,-.09,.06),ground=B.sample(s);pipe(b,[post[0],ground.y-.09,post[2]],post,.064,.060,galv,.75,6);
        if(i%3===0){const reflector=point(s,.16);box(b,reflector[0],reflector[1]+.04,reflector[2],.07,.08,.065,paint,[.94,.66,.26]);}
      }
    }
    for(const s of [-1,1]){crash(s,E+.35,E+91);crash(s,L-93,L-.35);}
    function secondary(curve,height,width){
      const f=s=>{const p=curve.at(s);p.y=height(s);return p;};
      strip(harbor.road,f,0,curve.length,-width/2,width/2,0,0,1.6,4,.84);
      for(const n of [-1,1])strip(harbor.rock,f,0,curve.length,n*(width/2),n*(width/2+.45),-.025,-.19,2.4,2.9,.78);
      return f;
    }
    const linkSample=secondary(B.link,s=>.210-.165*smooth(s/B.link.length),6.0);
    secondary(B.branch,s=>.21-.12*smooth(s/B.branch.length),5.4);
    // The park-road junction flares through two kerb returns rather than ending as a square strip.
    const gate=linkSample(B.link.length),begin=linkSample(B.link.length-6.3);
    const left=roadside(route,B.frame,227.15,1),right=roadside(route,B.frame,210.85,1);
    function dist2(a,z){return (a[0]-z[0])**2+(a[2]-z[2])**2;}
    for(const sign of [-1,1]){
      const a=lateral(begin,sign*3.0,.001),m=lateral(gate,sign*3.0,.002),k=dist2(m,left)<dist2(m,right)?left:right;
      let prev=a;
      for(let j=1;j<=8;j++){
        const u=j/8,p=a.map((n,i)=>(1-u)*(1-u)*n+2*u*(1-u)*m[i]+u*u*k[i]);
        quad(harbor.road,[P(gate,.002),prev,p],null,.88,[[0,0],[prev[0]/4,prev[2]/4],[p[0]/4,p[2]/4]]);prev=p;
      }
    }
    // Two municipal junctions have a flared turning apron, sight triangles and a give-way line.
    for(const [j,branch,width]of [[B.westJ,B.link,3],[B.eastJ,B.branch,2.7]]){
      const p=B.sample(j),v=branch.at(0),on=branch.at(5);
      for(const side of [-1,1]){
        const pa=B.sample(j+side*8.1),k=(v.dx*p.lx+v.dz*p.lz)>0?1:-1;
        const va=[on.x+on.lx*width*side,.213,on.z+on.lz*width*side];
        quad(harbor.road,[P(pa,.002),lateral(pa,k*3.16,.002),va,P(p,.002)],null,.87,[[0,0],[.7,0],[1.38,1.2],[0,1.2]]);
      }
      const q=branch.at(7.2),a=[q.x+q.lx*.34,.230,q.z+q.lz*.34],z=[q.x+q.lx*(width-.14),.230,q.z+q.lz*(width-.14)];
      pipe(b,a,z,.066,.066,paint,[.75,.74,.63],5);
      const sign=branch.at(11.2,-width-.65);board(b,sign.x,.71,sign.z,1.85,.83,directionSign,Math.atan2(q.dx,q.dz));
    }
    const q=B.link.at(B.link.length-7.0,-4.05);board(b,q.x,.76,q.z,1.82,.76,bridgeSign,Math.atan2(q.dx,q.dz));
    // Centre dashes and edge lines fade at real junction mouths and over the expansion gaps.
    for(let d=1.6;d<L;d+=8.45){
      if([B.westJ,B.eastJ].some(j=>Math.abs(d-j)<5))continue;
      const a=B.sample(d),e=B.sample(Math.min(d+3.2,L));
      quad(b,[lateral(a,-.047,.012),lateral(a,.047,.012),lateral(e,.047,.012),lateral(e,-.047,.012)],paint,[.68,.61,.37]);
    }
    for(let d=0;d<L;d+=3){
      if([B.westJ,B.eastJ].some(j=>Math.abs(d-j)<7))continue;
      const a=B.sample(d),e=B.sample(Math.min(d+3,L));
      for(const s of [-1,1])quad(b,[lateral(a,s*2.93-.045,.012),lateral(a,s*2.93+.045,.012),lateral(e,s*2.93+.045,.012),lateral(e,s*2.93-.045,.012)],paint,[.74,.73,.65]);
    }
    for(let d=-71;d<269;d+=23.4){
      const p=B.sample(d,-3.64),e=[p.x,p.y+4.93,p.z],k=[p.x+p.lx*.88,p.y+5.06,p.z+p.lz*.88];
      pipe(b,P(p,-.05),e,.073,.050,galv,.79);pipe(b,e,k,.043,.033,galv,.78);
      box(b,k[0],k[1],k[2],.55,.13,.28,galv,.70);box(b,k[0],k[1]-.075,k[2],.45,.025,.23,paint,[.94,.79,.54]);
    }
    board(b,-112.1,5.665,60.15,2.85,.78,bridgeSign,.043);
    board(b,105.7,5.57,59.97,2.33,.66,bridgeSign,-.10);
    // Bridge plaques attach to the approach fill; trim the long support legs with a masonry plinth.
    for(const x of [-112.1,105.7])box(b,x,4.59,60.1,3.30,1.10,.73,conc,.88);
    // At the residential end the spur widens into a turning head, with a footway to the building.
    for(let i=0;i<24;i++){
      const a=i*T/24,k=(i+1)*T/24;
      quad(harbor.road,[[96,.099,1],[96+7.85*Math.cos(a),.099,1+6.2*Math.sin(a)],[96+7.85*Math.cos(k),.099,1+6.2*Math.sin(k)]],null,.84,
        [[0,0],[2*Math.cos(a),1.5*Math.sin(a)],[2*Math.cos(k),1.5*Math.sin(k)]]);
    }
    const rand=(()=>{let n=7911;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);})();
    for(const sign of [-1,1]){
      for(let i=0;i<30;i++){
        const a=-1.06+i*.072,k=a+.075;
        const shore=(v,rr,h)=>[sign*Math.cos(v)*(144+rr),h,79.5+Math.sin(v)*(44.37+rr*.58)];
        const h0=.70+.31*Math.sin(a*7+sign*.5),h1=.70+.31*Math.sin(k*7+sign*.5);
        quad(harbor.rock,[shore(a,-.95,-.16),shore(k,-.95,-.16),shore(k,2.8,h1),shore(a,2.8,h0)],null,.83,[[0,i*.74],[0,(i+1)*.74],[1.3,(i+1)*.74],[1.3,i*.74]]);
        quad(harbor.green,[shore(a,2.8,h0),shore(k,2.8,h1),shore(k,7.1,-.115),shore(a,7.1,-.115)],null,.84,[[0,i*.61],[0,(i+1)*.61],[1.1,(i+1)*.61],[1.1,i*.61]]);
        if(i%3===0){const p=shore(a,1.35,.14),w=.51+rand()*.55;box(b,p[0],p[1],p[2],w,.28+rand()*.25,w*.73,rock,.78,rand()*2);}
      }
    }
    function busShelter(s){
      const f=B.sample(s,-5.36),angle=-Math.atan2(f.dz,f.dx),cs=Math.cos(angle),sn=Math.sin(angle);
      const pos=(x,y,z)=>[f.x+cs*x+sn*z,f.y+y,f.z-sn*x+cs*z];
      box(b,...pos(0,.012,0),7.85,.17,3.5,conc,.85,angle);
      for(const x of [-2.7,2.7])for(const z of [-1.05,.90])pipe(b,pos(x,0,z),pos(x,2.60,z),.065,.061,galv,.80);
      box(b,...pos(0,2.62,-.1),6.05,.19,2.53,galv,.76,angle);
      box(b,...pos(0,.63,.37),3.82,.13,.47,deckWood,.82,angle);
      for(const x of [-1.45,1.45])box(b,...pos(x,.30,.37),.20,.58,.33,conc,.79,angle);
      box(b,...pos(2.22,1.40,.95),.69,.76,.08,paint,[.74,.74,.64],angle);
      box(b,...pos(0,.96,.62),3.8,.25,.09,deckWood,.78,angle);
    }
    busShelter(B.eastJ-46);busShelter(B.westJ+37);
    // The two bridge approaches enter inhabited land: service buildings, shore streets
    // and local walks follow the actual apartment fronts instead of running through their lots.
    const eastRow=corridorSpline(TH,[[97,1],[106,6],[111,16],[108,27],[98,32],[82,32.5],[65,31.7],[48,32.1]]),
      westJ=B.loop.at((()=>{let best=Infinity,s=0;for(let i=0;i<L;i+=2){const p=B.loop.at(i),r=Math.hypot(p.x+131,p.z+49);if(r<best){s=i;best=r;}}return s;})()),
      westRow=corridorSpline(TH,[[westJ.x,westJ.z],[-120,-37],[-108,-25],[-104,-8],[-103,10],[-98,23],[-89,32],[-70,32.4],[-48,28.2]]);
    secondary(eastRow,s=>.10+.065*smooth(s/eastRow.length),3.8);
    secondary(westRow,s=>.205-.045*smooth(s/westRow.length),4.05);
    for(const [houseX,houseZ,orient,wx,dep,ww,street] of [
      [89,22,.18,27,11,0,[90.3,.16,32.1]],[76,3,-.19,24,12,1,[95.1,.102,1.9]],
      [-71,24,-.08,35,10,0,[-71.1,.16,32.15]],[-77,-2,-.14,30,13,-1,[-102.8,.18,-2.5]]]){
      const xx=ww?houseX+ww*(wx/2+.09)*Math.cos(orient):houseX+(dep/2+.10)*Math.sin(orient),
        zz=ww?houseZ-ww*(wx/2+.09)*Math.sin(orient):houseZ+(dep/2+.1)*Math.cos(orient);
      const a=orient+ww*Math.PI*.5,cs=Math.cos(a),sn=Math.sin(a),p=(u,y,v)=>[xx+cs*u+sn*v,y,zz-sn*u+cs*v];
      box(b,...p(0,1.37,.05),2.42,2.74,.17,conc,.84,a);
      atlasFace(harbor.faces,[p(-1.15,.08,.15),p(1.15,.08,.15),p(1.15,2.70,.15),p(-1.15,2.70,.15)],4,3,2,.94);
      box(b,...p(0,2.82,.43),2.86,.17,1.13,conc,.88,a);
      box(b,...p(0,.14,.65),2.88,.29,1.44,conc,.88,a);
      const lip=p(0,.29,1.30);walk(harbor,houseX===76?'河湾公寓人行入口':'河岸住宅门前步道 '+String(houseX),[street,[(street[0]+lip[0])/2,.18,(street[2]+lip[2])/2],lip],1.55);
      for(const y of [4.4,7.4])for(const u of [-4.5,4.2]){
        box(b,...p(u,y,.30),.90,.53,.47,galv,.76,a);
        for(const k of [-.18,-.11,-.04,.03,.10,.17])pipe(b,p(u-.32,y+k,.54),p(u+.30,y+k,.54),.015,.015,galv,.63,4);
        rope(b,[p(u+.40,y-.04,.28),p(u+.63,y-.35,.15),p(u+.63,y-1.91,.10)],.033,paint,[.64,.66,.62]);
      }
    }
    const eastWorks=shopHut(harbor,187,42.3,7.1,4.8,3.28,.18,'bridge');
    const westWorks=shopHut(harbor,-189,31.8,6.05,4.4,3.0,-.37,'bridge');
    for(const [pts,hut] of [[[ [184, .45,66.8],[183,.22,58],[184,.17,52.2],[187,.18,46.5] ],eastWorks],
                           [[[-195,.28,53.7],[-194,.20,45.1],[-191,.14,39.3],[-189,.17,35.8]],westWorks]]){
      const head=B.sample(B.closest([pts[0][0],pts[0][2]]),-3.13);
      pts[0]=P(head,.005);
      walk(harbor,'河桥养护工道 '+Math.round(hut.front[0]),[...pts,hut.front],2.3);
      const a=hut.feed,k=[a[0]+5.2,5.45,a[2]+4.7];pipe(b,[k[0],-.11,k[2]],k,.117,.078,conc,.79);cable(b,k,a,.30,.025);
    }
    for(const side of [-1,1]){
      for(let i=0;i<28;i++){
        const x=side*(148+rand()*80),z=rand()*137+1,wp=B.frame.world([x,0,z]);
        if(B.maskAt(wp.x,wp.z)>.2||Math.hypot(x-side*188,z-39)<11)continue;
        const h=4.8+rand()*5.3;
        pipe(b,[x,-.13,z],[x+.27,h*.63,z-.14],h*.021,h*.010,wood,.70,7);
        for(let j=0;j<6;j++){
          const a=j*2.4+i*.71,r=(.29-j*.019)*h,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,py=h*(.42+j*.077);
          pipe(b,[x+.16,py-h*.18,z-.08],[px,py+.36,pz],h*.012,.034,wood,.70,5);
          const width=h*.43;
          for(const turn of [a,a+1.59]){
            const dx=Math.cos(turn)*width/2,dz=Math.sin(turn)*width/2;
            atlasFace(harbor.leaves,[[px-dx,py-.42,pz-dz],[px+dx,py-.42,pz+dz],[px+dx,py+width*.74,pz+dz],[px-dx,py+width*.74,pz-dz]],
              i%4===0?7:6,3,3,[.72,.80,.68]);
          }
        }
      }
      for(let j=0;j<5;j++){
        const x=side*(253+rand()*5),z=-42+j*43,span=47+rand()*10,h=10+rand()*5;
        for(let n=0;n<5;n++){
          const a=n/5,k=(n+1)/5;
          const pt=(u,top)=>[x+1.2*Math.sin(u*5+j),top?h*(.9+.1*Math.sin(j+u*3)):-.25,z+u*span];
          quad(harbor.forest,[pt(a,0),pt(k,0),pt(k,1),pt(a,1)],null,[.76,.82,.74],[[a,0],[k,0],[k,1],[a,1]]);
        }
      }
    }
    commit(harbor);
    function movingCoach(){
      const g=new TH.Group();g.name='河湾市营巴士';harbor.g.add(g);
      const scale=.00852,chassis=makeBuffer(),side=makeBuffer(),wheelsets=[];
      const x=p=>(p-466)*scale,y=p=>(312-p)*scale,width=2.13;
      const sideP=(px,py,n)=>[x(px),y(py),n*(width*.5-.085*smooth((y(py)-1.73)/.83))];
      const uv=(px,py)=>[px/980,1-py/313];
      const lower=px=>{let b=270;for(const hub of [192,740]){const d=px-hub;if(Math.abs(d)<57)b=Math.min(b,259-Math.sqrt(57*57-d*d));}return b;};
      const cols=[7,15,30,53,100,130,136,145,155,171,189,207,225,238,248,254,270,360,454,540,600,669,682,693,711,728,742,760,779,790,798,806,838,910,945,960,972];
      const roofY=px=>px<30?51-(px-7)*1.2:px<53?24-(px-30)*.50:px>945?12+(px-945)*.84:10;
      for(let i=1;i<cols.length;i++){
        const a=cols[i-1],k=cols[i],ta=roofY(a),tk=roofY(k),la=lower(a),lk=lower(k);
        for(const n of [-1,1])quad(side,[sideP(a,la,n),sideP(k,lk,n),sideP(k,tk,n),sideP(a,ta,n)],null,.93,[uv(a,la),uv(k,lk),uv(k,tk),uv(a,ta)]);
        quad(chassis,[sideP(a,ta,1),sideP(k,tk,1),sideP(k,tk,-1),sideP(a,ta,-1)],paint,[.57,.58,.50]);
      }
      for(const [px,id]of [[7,coachFront],[972,coachBack]]){
        const n=id===coachFront?1:-1;
        quad(chassis,[sideP(px,270,-n),sideP(px,270,n),sideP(px,roofY(px),n),sideP(px,roofY(px),-n)],id,.96);
      }
      box(chassis,.06,.56,0,6.92,.27,1.70,paint,[.15,.17,.16]);
      for(const px of [155,480,826])box(chassis,x(px),2.59,0,.46,.105,.70,galv,.75);
      for(const z of [-1,1]){
        pipe(chassis,[-3.56,1.97,z*1.01],[-3.87,2.10,z*1.26],.022,.02,galv,.63);
        box(chassis,-3.88,1.99,z*1.27,.08,.23,.145,galv,.59);
      }
      toMesh(TH,chassis,solids,'Coach body and mirrors',g);toMesh(TH,side,coachPhoto,'Coach photographed side panels',g);
      for(const hub of [192,740])for(const n of [-1,1]){
        const wheel=new TH.Group(),rr=53*scale,caps=makeBuffer(),tread=makeBuffer(),axle=x(hub),lat=n*.97;
        wheel.name='Coach tyre';wheel.position.set(axle,rr,lat);g.add(wheel);
        pipe(tread,[0,0,-.105],[0,0,.105],rr,rr,paint,[.069,.076,.072],22);
        for(let j=0;j<24;j++){
          const a=T*j/24,k=T*(j+1)/24,yp=259,sideZ=n*.11;
          quad(caps,[[0,0,sideZ],[rr*Math.cos(a),rr*Math.sin(a),sideZ],[rr*Math.cos(k),rr*Math.sin(k),sideZ]],null,.82,
            [uv(hub,yp),uv(hub+53*Math.cos(a),yp-53*Math.sin(a)),uv(hub+53*Math.cos(k),yp-53*Math.sin(k))]);
        }
        toMesh(TH,tread,solids,'Coach tyre tread',wheel);toMesh(TH,caps,coachPhoto,'Coach wheel face',wheel);
        wheelsets.push({mesh:wheel,x:axle,z:lat,r:rr});
      }
      const basis=new TH.Matrix4(),axis=new TH.Vector3(),up=new TH.Vector3(),lateralAxis=new TH.Vector3();
      function setArc(s){
        const a=B.sample(s+x(192),1.46),r=B.sample(s+x(740),1.46);
        axis.set(r.x-a.x,r.y-a.y,r.z-a.z).normalize();lateralAxis.set(-axis.z,0,axis.x).normalize();up.crossVectors(lateralAxis,axis).normalize();
        basis.makeBasis(axis,up,lateralAxis);g.quaternion.setFromRotationMatrix(basis);
        g.position.set((a.x+r.x)/2,(a.y+r.y)/2,(a.z+r.z)/2);
        for(const wheel of wheelsets)wheel.mesh.rotation.z=-s/wheel.r;
        g.userData.arc=(s%L+L)%L;
      }
      setArc(235);
      return {group:g,wheels:wheelsets,setArc,update:t=>setArc(235-t*3.36)};
    }
    const coach=movingCoach();
    const bridge={group:harbor.g,roadMesh:harbor.asphaltMesh,roadLength:L,deckStart:0,deckEnd:E,sample:B.sample,linkSample,linkLength:B.link.length,coach};
    function accessStart(q,x){
      const s=stops[q.index];return roadside(route,q.f,s.distance-s.side*x,s.side,4.01);
    }
    function shopHut(q,x,z,w,d,h,angle,id='ferry'){
      const b=q.solid,cs=Math.cos(angle),sn=Math.sin(angle),p=(a,y,c)=>[x+a*cs+c*sn,y,z-a*sn+c*cs];
      box(b,...p(0,.05,0),w+.35,.37,d+.37,rock,.83,angle);
      box(b,...p(0,h*.5,0),w,h,d,tile,.86,angle);
      box(b,...p(0,h+.12,0),w+.56,.25,d+.69,conc,.91,angle);
      const zf=d*.5+.014;
      const face=[p(-w*.46,.17,zf),p(w*.46,.17,zf),p(w*.46,h-.1,zf),p(-w*.46,h-.1,zf)];
      if(id==='ferry')quad(b,face,dutyDoor,.96);
      else atlasFace(q.faces,face,{bridge:0,nursery:1,props:2}[id],3,2,.96);
      const wall=[p(-w*.5-.009,1.13,-.67),p(-w*.5-.009,1.13,.72),p(-w*.5-.009,2.20,.72),p(-w*.5-.009,2.20,-.67)];
      atlasFace(q.faces,wall,3,3,2,.84);
      box(b,...p(0,.145,d*.5+.49),w*.94,.29,1.16,conc,.94,angle);
      quad(b,[p(-w*.55,h-.29,d*.5+1.07),p(w*.55,h-.29,d*.5+1.07),p(w*.55,h-.07,d*.5),p(-w*.55,h-.07,d*.5)],galv,.73);
      for(const a of [-1,1])pipe(b,p(a*w*.44,h-.66,d*.5+.05),p(a*w*.44,h-.27,d*.5+.97),.035,.035,galv,.73);
      pipe(b,p(-w*.49,.21,d*.46),p(-w*.49,h+.05,d*.46),.075,.075,galv,.78);
      box(b,...p(w*.32,h*.68,d*.5+.12),.43,.59,.17,galv,.78,angle);
      return {front:p(0,.18,d*.5+.92),feed:p(w*.43,h+.04,d*.39)};
    }
    function bollard(b,x,y,z,r=.115){
      box(b,x,y+.046,z,r*3.6,.09,r*3.1,galv,.66);
      pipe(b,[x,y+.075,z],[x,y+.43,z],r,r*.85,paint,[.18,.18,.16],9);
      pipe(b,[x,y+.40,z],[x,y+.46,z],r*1.54,r*1.50,galv,.55,10);
    }
    function ferry(){
      const q=groupAt(5),b=q.solid,entrance=accessStart(q,8.3),quay=[10.3,.947,18.48];
      const ramp=walk(q,'渡口登船坡道',[entrance,[8.45,.114,31],[9.1,.288,27.0],[10.06,.675,22.6],quay],2.72);
      for(const s of [-1,1]){
        let prev=null;for(let d=3.0;d<ramp.length+.1;d+=2.36){
          const p=ramp.at(Math.min(d,ramp.length)),base=lateral(p,s*1.31);
          pipe(b,[base[0],-.14,base[2]],[base[0],base[1]+.89,base[2]],.057,.047,galv,.73);
          const top=[base[0],base[1]+.88,base[2]];if(prev)cable(b,prev,top,.11,.029,wood,.73);prev=top;
        }
      }
      const hut=shopHut(q,21.2,23.3,5.1,3.8,3.03,-.33);
      walk(q,'渡口工人通道',[[8.9,.238,27.9],[12.1,.23,28.8],[16.9,.18,28.6],hut.front],1.92);
      const post=[24.15,4.8,28.75];pipe(b,[24.15,-.12,28.75],post,.126,.076,conc,.82);cable(b,post,hut.feed,.24,.025);
      bollard(b,11.24,1.02,17.97);bollard(b,9.25,.79,14.75);bollard(b,11.47,.61,13.41);
      // The work skiff sits beside the piles and is held at opposite ends by two separate moorings.
      const stations=[[-3.04,.06],[-2.46,.52],[-1.2,.78],[1.30,.81],[2.47,.57],[2.76,.36]];
      const xc=12.94,zc=10.67,p=(u,y,z)=>[xc+u,y,zc+z];
      for(let j=1;j<stations.length;j++){
        const [a,w0]=stations[j-1],[k,w1]=stations[j],end=Math.max(Math.abs(a),Math.abs(k))>2.54;
        for(const s of [-1,1]){
          quad(b,[p(s*w0*.55,-.18,a),p(s*w1*.55,-.18,k),p(s*w1,.30+(end?.08:0),k),p(s*w0,.30+(end?.08:0),a)],deckWood,.75);
          pipe(b,p(s*w0,.32+(end?.08:0),a),p(s*w1,.32+(end?.08:0),k),.042,.042,wood,.68);
          quad(b,[p(s*w0*.66,.065,a),p(s*w1*.66,.065,k),p(s*w1,.30+(end?.08:0),k),p(s*w0,.30+(end?.08:0),a)],wood,.61);
        }
        quad(b,[p(-w0*.68,.06,a),p(w0*.68,.06,a),p(w1*.68,.06,k),p(-w1*.68,.06,k)],deckWood,.66);
      }
      for(const z of [-1.14,.78])box(b,xc,.275,zc+z,1.37,.11,.27,wood,.89);
      pipe(b,p(-.50,.29,-1.9),p(.47,.46,1.47),.036,.043,wood,.77);
      cable(b,p(-.14,.37,2.67),[11.45,.93,14.40],.27,.027,wood,.72);
      cable(b,p(-.10,.37,-2.96),[11.45,.60,8.1],.21,.029,wood,.68);
      for(const z of [12.02,15.13]){const h=.55+(z-12)*.043;box(b,11.80,h,z,.23,.75,.31,paint,[.14,.15,.15]);}
      commit(q);
    }
    function mulberryWorks(){
      const q=groupAt(6),b=q.solid,vx=-7.5;
      walk(q,'桑场前院小径',[accessStart(q,-8.2),[-8.61,.094,18.5],[-8.66,.097,14.30],[-8.7,.105,11.9]],2.27);
      walk(q,'桑场运料道',[accessStart(q,16),[16.2,.098,17.4],[18.50,.12,12],[18.66,.14,4.4],[18.40,.13,-6.6],[14.8,.14,-11.0],[9.75,.15,-10.30]],3.47,{material:'road'});
      const shed=shopHut(q,23.95,7.4,4.35,4.4,3.09,-1.30,'nursery');
      walk(q,'水泵房门前通道',[[18.48,.13,7.56],[20.1,.16,7.43],shed.front],1.67);
      for(const s of [-1,1]){
        const x=s*15.30;
        for(let n=0;n<14;n++){
          const z=-8.6+n*1.29;
          box(b,x-.18,.063,z,.079,.158,1.25,conc,.83);
          box(b,x+.18,.063,z,.079,.158,1.25,conc,.83);
          box(b,x,-.005,z,.31,.065,1.23,paint,[.18,.23,.18]);
        }
        for(const z of [-6.1,.35,6.68]){
          box(b,x,.121,z,.49,.064,.45,conc,.86);
          for(let n=-2;n<=2;n++)box(b,x+n*.062,.162,z,.035,.020,.32,galv,.66);
        }
      }
      // The low field drain joins the farm pump. Nothing hangs in the open drying yard.
      const line=[[15.8,.11,7.23],[16.1,.10,8.35],[18.95,.09,9.05],[21.25,.08,9.16]];
      for(let j=1;j<line.length;j++){
        const a=line[j-1],z=line[j];pipe(b,a,z,.135,.135,conc,.80,4);
        const av=[a[0],a[1]+.055,a[2]],ev=[z[0],z[1]+.055,z[2]];pipe(b,av,ev,.068,.068,paint,[.14,.19,.17],4);
      }
      const tankX=23.08,tankZ=13.0;pipe(b,[tankX,.05,tankZ],[tankX,2.28,tankZ],1.05,.98,conc,.84,18);
      pipe(b,[tankX,2.28,tankZ],[tankX,2.39,tankZ],1.04,1.03,galv,.83,18);
      box(b,tankX,2.42,tankZ,.77,.07,.69,galv,.68);
      rope(b,[[tankX-.88,.65,tankZ],[21.84,.65,tankZ],[21.84,.31,tankZ-.55],[21.84,.30,9.37]],.10,galv,.74);
      box(b,21.4,.68,11.68,.98,1.33,.39,galv,.78,-.24);
      quad(b,[[20.94,.13,11.92],[21.80,.13,12.13],[21.80,1.25,12.13],[20.94,1.25,11.92]],pump,.90);
      for(const [x,z]of [[-13.9,12.8],[-12.0,13.3]]){box(b,x,.70,z,1.35,.18,.68,wood,.83);for(const k of [-.51,.51])box(b,x+k,.35,z,.085,.69,.51,galv,.79);}
      commit(q);
    }
    function familyWorks(){
      const q=groupAt(7),b=q.solid;
      walk(q,'合影器材巷',[accessStart(q,-14),[-14.6,.104,21.4],[-14.61,.13,17.55],[-13.15,.14,14.20],[-11.34,.15,13.58],[-9.62,.17,13.60]],3.05,{material:'road'});
      walk(q,'合影台侧面步道',[accessStart(q,0),[-.62,.055,23.3],[-3.4,.056,22.55],[-6.74,.056,22.1],[-8.17,.096,20.65],[-9.54,.132,17.0],[-9.52,.17,13.7]],1.52,{gradeSides:false});
      const hut=shopHut(q,-20.44,1.34,5.15,4.05,3.18,1.44,'props');
      walk(q,'照相社器材间通道',[[-13.6,.13,15.10],[-15.4,.14,10.7],[-16.34,.15,4.53],hut.front],1.55);
      // Stage-left steps climb to the upper portrait tier at z=13.60 and its 1.60 m deck.
      for(let j=0;j<8;j++){
        const x=-9.79+j*.363,top=.165+(j+1)*.179;
        box(b,x,top*.5,13.60,.375,top,1.58,conc,.9);
      }
      for(const z of [12.80,14.40]){
        pipe(b,[-9.87,.32,z],[-9.87,1.19,z],.039,.039,galv,.73);
        pipe(b,[-7.19,1.58,z],[-7.19,2.45,z],.039,.039,galv,.75);
        pipe(b,[-9.87,1.19,z],[-7.19,2.45,z],.043,.043,galv,.74);
      }
      for(const [x,z] of [[-16.7,-3.1],[-16.0,-4.2]]){
        box(b,x,.63,z,1.42,.85,.83,wood,.76,.13);
        for(const k of [-.5,.50])box(b,x+k,.64,z, .066,.90,.875,galv,.74,.13);
        for(const k of [-.51,.51])pipe(b,[x+k,.15,z-.26],[x+k,.15,z+.30],.11,.11,paint,[.13,.14,.135],7);
      }
      const pole=[-17.8,5.10,13.9];pipe(b,[-17.8,-.12,13.9],pole,.135,.083,wood,.87);
      cable(b,pole,hut.feed,.31,.026);cable(b,pole,[-8.34,5.34,9.77],.45,.027);
      box(b,-8.34,1.44,9.89,.33,.49,.18,galv,.79);commit(q);
    }
    function stones(){
      const q=groupAt(8),b=q.solid;
      function hill(x,z){const r=(x/42)**2+((z+3)/29)**2;if(r>=1)return -.10;const f=1-r;return -.1+f*f*(4.1+.47*Math.sin(x*.21+z*.09)+.37*Math.cos(z*.24-x*.12));}
      const base=accessStart(q,-1.3),hs=(x,z)=>Math.max(.067,hill(x,z)+.078);
      const pts=[base,[-.85,.075,29],[-.88,.08,23],[-5.0,0,20.02],[-11.85,0,18.16],[-17.35,0,13.92],[-17.31,0,10.33],[-14.7,0,9.22],[-8.92,0,10.36],[-6.15,0,12.24]];
      const trail=walk(q,'送客岭折返观景道',pts,1.57,{height:hs,gradeSides:false,step:.60});
      for(let d=4;d<trail.length-.9;d+=2.7){
        const p=trail.at(d),n=trail.at(Math.min(trail.length,d+2.7)),s=d<trail.length*.56?-1:1;
        const a=lateral(p,s*.81),e=lateral(n,s*.81);pipe(b,[a[0],a[1]-.06,a[2]],[e[0],e[1]-.06,e[2]],.11,.10,wood,.71,6);
        if(d>trail.length*.53){
          const base=lateral(p,s*1.02);pipe(b,[base[0],base[1]-.20,base[2]],[base[0],base[1]+.64,base[2]],.066,.061,wood,.77);
          const other=lateral(n,s*1.02);
          cable(b,[base[0],base[1]+.61,base[2]],[other[0],other[1]+.61,other[2]],.09,.022,wood,.76);
        }
      }
      const x=-6.0,z=12.16,top=hs(x,z)+.034;
      box(b,x,top-.19,z,3.55,.38,2.19,rock,.86,-.21);box(b,x,top+.016,z,3.64,.078,2.21,conc,.88,-.21);
      for(const k of [-.72,.72])box(b,x+k,top+.25,z+.48,.21,.47,.48,rock,.83);
      box(b,x,top+.50,z+.48,1.96,.105,.53,wood,.83);
      commit(q);
    }
    ferry();mulberryWorks();familyWorks();stones();
    const down=new TH.Vector3(0,-1,0),ray=new TH.Raycaster(),origin=new TH.Vector3();
    for(const g of groups)g.updateWorldMatrix(true,true);
    for(const line of walkways)for(const p of line.points){
      ray.set(origin.set(p.x,p.y+.18,p.z),down);
      const hit=ray.intersectObjects(surfaceByStation.get(line.stationIndex),false)[0];
      if(hit&&Math.abs(hit.point.y-p.y)<.09)p.y=hit.point.y;
    }
    return {groups,walkways,errors,bridge,ready:Promise.all(pending),update(t){coach.update(t);}};
  }
  return {build,curbOpening,groundPartition,cutSurfaces,siteMask(route,x,z){return layout(route).maskAt(x,z);}};
})();
