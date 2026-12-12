/* Roadside earthworks, service yards and temperate understory, all fixed to the route's metre coordinates. */
window.ParkCorridor=(()=>{
  'use strict';
  const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function smooth(lo,hi,n){const t=clamp((n-lo)/(hi-lo),0,1);return t*t*(3-2*t);}
  function seeded(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
  const stone=0,earth=1,leaves=2,roofTin=3,wood=4,brick=5,repair=6,shutter=7,shop=8,house=9,flats=10,hut=11,
    forestPlate=12,firePlate=13,chevron=14,posters=15,cabinet=16,windowPane=17,cement=18,metal=19,paint=20,bark=21,heartwood=22,rock=23;
  function build(T, scene, route, helpers={}) {
    const {pose,stops,length}=route, group=new T.Group();
    group.name='Road shoulders, villages and layered woodland';
    scene.add(group);
    const loader=new T.TextureLoader(),pending=[],errors=[];
    function texture(name,repeat=false) {
      let finish;
      pending.push(new Promise(done=>{finish=done;}));
      const tx=loader.load('assets/corridor/'+name+'.webp',finish,undefined,()=>{errors.push(name);finish();});
      tx.colorSpace=T.SRGBColorSpace;
      if(repeat)tx.wrapS=tx.wrapT=T.MirroredRepeatWrapping;
      tx.anisotropy=Math.min(6,helpers.renderer?.capabilities.getMaxAnisotropy()||4);
      return tx;
    }
    const atlas=texture('wayside'),folAtlas=texture('understory'),edgePhoto=texture('forest-edge'),
      dirt=texture('cutbank',true),floor=texture('litter',true),moss=texture('moss',true),
      gravel=texture('gravel',true),turf=texture('grass-bank'),vehiclePhoto=texture('vehicles');
    const solid=new T.MeshLambertMaterial({map:atlas,vertexColors:true,side:T.DoubleSide});
    // Weathered building images already carry overcast occlusion. Keep their shadow-side detail
    // legible alongside canopy photographs while still receiving directional light.
    const retainPhotoLight=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.36;\n#include <opaque_fragment>');};
    solid.onBeforeCompile=retainPhotoLight;
    const foliage=new T.MeshBasicMaterial({map:folAtlas,color:0x939f87,vertexColors:true,alphaTest:.36,side:T.DoubleSide});
    const edgeMat=new T.MeshBasicMaterial({map:edgePhoto,color:0x9eac9d,vertexColors:true,alphaTest:.30,side:T.DoubleSide});
    const bankMat=new T.MeshBasicMaterial({map:turf,vertexColors:true,color:0xa6b19a,alphaTest:.34,side:T.DoubleSide});
    const hedgeMat=new T.MeshBasicMaterial({map:texture('hedgerow'),vertexColors:true,color:0xb2b9a8,alphaTest:.39,side:T.DoubleSide});
    const gravelMat=new T.MeshLambertMaterial({map:gravel,vertexColors:true,side:T.DoubleSide});
    gravelMat.onBeforeCompile=shader=>{
      retainPhotoLight(shader);
      shader.vertexShader='attribute float gravelCover;varying float vGravel;varying vec2 gravelWorld;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGravel=gravelCover;gravelWorld=position.xz;');
      shader.fragmentShader='varying float vGravel;varying vec2 gravelWorld;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nfloat looseStone=fract(sin(dot(floor(gravelWorld*23.),vec2(12.9898,78.233)))*4375.854); if(vGravel<looseStone) discard;');
    };
    const carsMat=new T.MeshLambertMaterial({map:vehiclePhoto,vertexColors:true,side:T.DoubleSide});
    carsMat.onBeforeCompile=retainPhotoLight;
    const groundMat=new T.MeshLambertMaterial({map:floor,vertexColors:true,side:T.DoubleSide});
    groundMat.onBeforeCompile=shader=>{
      shader.uniforms.roadsideSoil={value:dirt};shader.uniforms.roadsideMoss={value:moss};
      shader.vertexShader='attribute float bareFraction;varying float vBare;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBare=bareFraction;');
      shader.fragmentShader='uniform sampler2D roadsideSoil;uniform sampler2D roadsideMoss;varying float vBare;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
        'vec4 bed=texture2D(map,vMapUv*1.14);',
        'vec4 cut=texture2D(roadsideSoil,vMapUv*.62+vec2(.17,.36));',
        'float breakup=(cut.g-cut.b+bed.r-bed.g)*1.3;',
        'vec4 mossy=texture2D(roadsideMoss,vMapUv*.93+vec2(.42,.23));',
        'float islands=sin(vMapUv.x*1.32+sin(vMapUv.y*.69))*.18+sin(vMapUv.x*.28-vMapUv.y*.74)*.24;',
        'bed=mix(bed,mossy,smoothstep(-.37,.35,islands-(vBare*.42)+.25));',
        'diffuseColor*=mix(bed,cut,smoothstep(.29,.96,vBare+breakup));'
      ].join('\n'));
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.33;\n#include <opaque_fragment>');
    };
    const shadowCanvas=document.createElement('canvas');
    shadowCanvas.width=shadowCanvas.height=96;
    const sc=shadowCanvas.getContext('2d'),gradient=sc.createRadialGradient(48,48,1,48,48,46);
    gradient.addColorStop(0,'rgba(23,23,16,.56)');gradient.addColorStop(.45,'rgba(23,23,16,.29)');gradient.addColorStop(1,'rgba(23,23,16,0)');
    sc.fillStyle=gradient;sc.fillRect(0,0,96,96);
    const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,side:T.DoubleSide});
    const cellSize=104,quarters=new Map(),rand=seeded(882036),stats={yards:0,buildings:0,trees:0,plants:0,grassBanks:0,forestEdges:0,servicePoles:0,vehicles:0};
    const serviceHeads=[],serviceDrops=[];
    const reserved=[[197,1],[482,-1],[793,1],[1062,-1],[1331,1],[1548,-1],[1792,1],[2027,-1],[stops.at(-1).distance-104,1]];
    function egg(d,side,l,extra=0){return l<12.2+extra&&reserved.some(([x,s])=>s===side&&Math.abs(x-d)<10+extra);}
    function clearance(d,side,l) {
      let clear=0;
      if(side===1&&d<375&&window.ParkPlaceDetail){
        const road=pose(d);
        clear=ParkPlaceDetail.siteMask(route,road.x+road.rx*l,road.z+road.rz*l);
      }
      for(let i=0;i<stops.length;i++){
        const s=stops[i],gate=s.side===0;
        if(!gate&&s.side!==side)continue;
        const gap=gate?20:Math.hypot(s.focus.x-s.x,s.focus.z-s.z);
        const along=gate?37:i===0?141:clamp(gap*1.4+13,50,96);
        const depth=gate?17:gap+(i===0?74:21);
        const a=1-smooth(along*.75,along,Math.abs(s.distance-d));
        clear=Math.max(clear,a*(1-smooth(depth,depth+8,l)));
      }
      if(egg(d,side,l))return 1;
      return clear;
    }
    const yardKinds=['pump','timber','row','shed','pump','row','timber','yard','hamlet'];
    const yardSides=[-1,1,-1,1,-1,1,-1,1,-1];
    const yards=[];
    for(let i=0;i<stops.length-1;i++){
      const a=stops[i].distance,b=stops[i+1].distance;
      yards.push({d:a+(b-a)*([.57,.55,.51,.61,.49,.55,.56,.48,.52][i%9]),
        s:yardSides[i%9],kind:yardKinds[i%9],span:Math.min(36,(b-a)*.14)});
    }
    function nearYard(d,s,l) {
      let v=0;
      for(const q of yards)if(q.s===s)v=Math.max(v,(1-smooth(q.span,q.span+11,Math.abs(d-q.d)))*(1-smooth(38,56,l)));
      return v;
    }
    function wet(d){
      let v=1-smooth(105,231,d);
      for(const i of [2,5])if(stops[i])v=Math.max(v,(1-smooth(45,140,Math.abs(stops[i].distance-d)))*.9);
      return v;
    }
    function sidewalkClear(d,s,l){return l>5.05&&l<9.6&&yards.some(q=>q.s===s&&Math.abs(d-q.d)<Math.min(21.5,q.span*.78)+1.3);}
    function entrance(d,s,l){return sidewalkClear(d,s,l)||(l<15&&yards.some(q=>q.s===s&&Math.abs(d-q.d-.72)<5.8));}
    function height(d,s,l) {
      const sight=clearance(d,s,l),flatten=nearYard(d,s,l),river=wet(d);
      const roll=.72+.19*Math.sin(d*.041+s*1.7)+.23*Math.sin(d*.095+l*.13+s*3);
      const ridge=(.85+.81*Math.sin(d*.014+s*2.4)**2)*(1-river*.72);
      const inner=smooth(6.3,13,l)*(.79+1.7*Math.sin(d*.021+s*.8)**2);
      const outer=smooth(12,41,l)*(3.1+2.1*Math.sin(d*.026+s*2.15+l*.043));
      const y=(inner+outer)*roll*ridge*(1-flatten)+.11*flatten;
      return -.127+(1-sight)*(.045+y);
    }
    function earthBed(d,s,l) {
      let compress=0;
      for(const q of yards)if(q.s===s){
        const along=1-smooth(q.span*.88+5,q.span*.88+12,Math.abs(d-q.d));
        const across=smooth(4.85,5.9,l)*(1-smooth(36.6,46,l));
        compress=Math.max(compress,along*across);
      }
      const top=height(d,s,l);
      // Gravel sits on a compacted bed. Restore the undisturbed slope outside each yard,
      // including on the long earthen triangles that span the feathered gravel edge.
      return top+(Math.min(top-.070,-.094)-top)*compress;
    }
    function heightAt(d,s,l){
      if(l<=4.12)return .035;
      if(l<=5.35)return -.026;
      if(l<6.15)return -.026+(earthBed(d,s,6.15)+.026)*(l-5.35)/.80;
      let y=Math.max(-.12,height(d,s,l));
      for(const q of yards){
        if(q.s!==s||Math.abs(q.d-d)>=q.span*.88-.35)continue;
        const drive=1-smooth(4.4,9.2,Math.abs(d-q.d-.72));
        const front=9.8+(1+Math.sin(d*.76))*.71-drive*5.22;
        if(l>front+.38&&l<31.85)y=Math.max(.012,y+.047);
      }
      return y;
    }
    function frame(d,s,l,y=null,angle=0){
      const p=pose(d),sn=Math.sin(angle),cs=Math.cos(angle),fx=-p.rx*s,fz=-p.rz*s,ux=fz,uz=-fx;
      return {x:p.x+p.rx*l*s,y:y===null?height(d,s,l):y,z:p.z+p.rz*l*s,
        ux:ux*cs+fx*sn,uz:uz*cs+fz*sn,fx:fx*cs-ux*sn,fz:fz*cs-uz*sn};
    }
    function w(f,x,y,z){return [f.x+f.ux*x+f.fx*z,f.y+y,f.z+f.uz*x+f.fz*z];}
    function newBuffer(){return {p:[],c:[],uv:[],i:[]};}
    function chunk(d){
      const id=Math.floor(d/cellSize);
      if(!quarters.has(id)){
        const container=new T.Group();container.name='Roadside '+id;
        group.add(container);quarters.set(id,{center:(id+.5)*cellSize,group:container,props:newBuffer(),trees:newBuffer(),edge:newBuffer(),
          ground:newBuffer(),shade:newBuffer(),apron:newBuffer(),turf:newBuffer(),cars:newBuffer()});
        quarters.get(id).ground.bare=[];quarters.get(id).apron.gravelCover=[];
      }
      return quarters.get(id);
    }
    function uvTile(x,y,n,cols,rows){
      if(cols===1&&rows===1)return [x,y];
      const margin=5.8/448,scale=1-margin*2;
      return [((n%cols)+margin+x*scale)/cols,((rows-1-Math.floor(n/cols))+margin+y*scale)/rows];
    }
    function face(buf,pts,tile,v,uv=null,grid=[4,6],corner=null){
      const off=buf.p.length/3,coords=uv||[[0,0],[1,0],[1,1],[0,1]];
      const rgb=Array.isArray(v)?v:[v,v,v];
      for(let i=0;i<pts.length;i++){
        buf.p.push(...pts[i]);const mul=corner?corner[i]:1;buf.c.push(rgb[0]*mul,rgb[1]*mul,rgb[2]*mul);
        const u=coords[i];buf.uv.push(...uvTile(u[0],u[1],tile,grid[0],grid[1]));
      }
      buf.i.push(off,off+1,off+2);if(pts.length===4)buf.i.push(off,off+2,off+3);
    }
    function rect(b,f,x,y,z,dx,dy,dz,tile,v=.86){
      const X=dx/2,Z=dz/2,Y=dy/2;
      const q=(a,bb,c)=>w(f,x+a,y+bb,z+c);
      const front=[q(-X,-Y,Z),q(X,-Y,Z),q(X,Y,Z),q(-X,Y,Z)];
      face(b,front,tile,v);face(b,[q(X,-Y,-Z),q(-X,-Y,-Z),q(-X,Y,-Z),q(X,Y,-Z)],tile,v);
      face(b,[q(X,-Y,Z),q(X,-Y,-Z),q(X,Y,-Z),q(X,Y,Z)],tile,v);
      face(b,[q(-X,-Y,-Z),q(-X,-Y,Z),q(-X,Y,Z),q(-X,Y,-Z)],tile,v);
      face(b,[q(-X,Y,Z),q(X,Y,Z),q(X,Y,-Z),q(-X,Y,-Z)],tile,v);
      if(y-Y>.3)face(b,[q(-X,-Y,-Z),q(X,-Y,-Z),q(X,-Y,Z),q(-X,-Y,Z)],tile,v);
    }
    function front(b,f,x,y,z,width,h,tile,v=.92){
      face(b,[w(f,x-width/2,y,z),w(f,x+width/2,y,z),w(f,x+width/2,y+h,z),w(f,x-width/2,y+h,z)],tile,v);
    }
    function rod(b,a,e,r1,r2,tile,v=.77,seg=6){
      const ax=e[0]-a[0],ay=e[1]-a[1],az=e[2]-a[2],len=Math.hypot(ax,ay,az);if(len<.002)return;
      const dx=ax/len,dy=ay/len,dz=az/len;
      let ux=-dz,uy=0,uz=dx,n=Math.hypot(ux,uz);
      if(n<.001){ux=1;uz=0;n=1;}
      ux/=n;uz/=n;
      const vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux;
      function ring(p,r,i){const k=TAU*i/seg,m=Math.cos(k)*r,h=Math.sin(k)*r;return [p[0]+ux*m+vx*h,p[1]+uy*m+vy*h,p[2]+uz*m+vz*h];}
      for(let i=0;i<seg;i++)face(b,[ring(a,r1,i),ring(a,r1,i+1),ring(e,r2,i+1),ring(e,r2,i)],tile,v,[[i/seg,0],[(i+1)/seg,0],[(i+1)/seg,1],[i/seg,1]]);
    }
    function pipe(b,f,a,e,r1,r2,tex,v=.77,seg=6){rod(b,w(f,...a),w(f,...e),r1,r2,tex,v,seg);}
    function wire(b,start,end,sag,r=.021){
      let last=start;
      for(let j=1;j<=6;j++){
        const t=j/6,cur=start.map((x,i)=>x+(end[i]-x)*t-(i===1?4*sag*t*(1-t):0));
        rod(b,last,cur,r,r,paint,[.047,.054,.052],4);last=cur;
      }
    }
    function shadow(c,f,x,z,width,depth,y=.018){
      const u=width/2,v=depth/2;
      face(c.shade,[w(f,x-u,y,z+v),w(f,x+u,y,z+v),w(f,x+u,y,z-v),w(f,x-u,y,z-v)],0,1,null,[1,1]);
    }
    function mesh(b,mat){
      if(!b.i.length)return null;
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      geom.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      geom.setAttribute('color',new T.Float32BufferAttribute(b.c,3));geom.setIndex(b.i);
      if(b.bare)geom.setAttribute('bareFraction',new T.Float32BufferAttribute(b.bare,1));
      if(b.gravelCover)geom.setAttribute('gravelCover',new T.Float32BufferAttribute(b.gravelCover,1));
      if(mat.isMeshLambertMaterial)geom.computeVertexNormals();
      geom.computeBoundingSphere();return new T.Mesh(geom,mat);
    }
    const start=-31,finish=length+153;
    const section=[6.15,7.75,10.1,13.9,19.6,29.5,43,67,89],soilEdges=new Map([[-1,new Map()],[1,new Map()]]);
    for(let d=start;d<finish;d+=3.45){
      const e=Math.min(finish,d+3.45),c=chunk(d),b=c.ground;
      for(const s of [-1,1]) {
        const base=b.p.length/3;
        for(const along of [d,e]){
          const p=pose(along);
          for(const lateral of section){
            const wiggled=lateral+smooth(6.2,15,lateral)*(.68*Math.sin(along*.068+lateral*.11)+.4*Math.sin(along*.18+s*.34));
            const h=earthBed(along,s,wiggled),shade=.75+.06*Math.sin(along*.079+wiggled*.23)+.12*smooth(9,38,wiggled);
            const vertex=[p.x+p.rx*wiggled*s,h,p.z+p.rz*wiggled*s],uv=[along/2.75,wiggled/2.75+h*.22],color=[shade*.91,shade,shade*.85];
            b.p.push(...vertex);b.uv.push(...uv);b.c.push(...color);
            const bare=(1-smooth(8.4,15.6,wiggled))*.65+.61*Math.sin(along*.038+wiggled*.22+s)+nearYard(along,s,wiggled)*.65;
            b.bare.push(clamp(bare,.05,.97));
            if(lateral===6.15)soilEdges.get(s).set(Math.round(along*1.e5),{d:along,vertex,uv,color,bare:clamp(bare,.05,.97)});
          }
        }
        const n=section.length;
        for(let j=0;j<n-1;j++){
          const a=base+j,k=a+n;
          if(s===1)b.i.push(a,a+1,k,a+1,k+1,k);else b.i.push(a,k,a+1,a+1,k,k+1);
        }
      }
    }
    function joinRoadShoulder(side){
      const earth=Array.from(soilEdges.get(side).values()).sort((a,b)=>a.d-b.d),asphalt=[];
      const verge=scene.getObjectByName(side===1?'East verge':'West verge');
      const sample=(d,vertex)=>({d,vertex,uv:[d/2.75,5.35/2.75+vertex[1]*.22],color:[.70,.76,.65],bare:.81});
      if(verge){
        const pos=verge.geometry.attributes.position,texcoords=verge.geometry.attributes.uv,outer=side===1?1:0,v=new T.Vector3(),p0=pose(0);
        verge.updateWorldMatrix(true,false);v.fromBufferAttribute(pos,outer).applyMatrix4(verge.matrixWorld);
        const first=(v.x-p0.x)*p0.dx+(v.z-p0.z)*p0.dz,metresPerUv=first/texcoords.getY(outer),rows=[];
        for(let i=outer;i<pos.count;i+=2){v.fromBufferAttribute(pos,i).applyMatrix4(verge.matrixWorld);rows.push(sample(texcoords.getY(i)*metresPerUv,v.toArray()));}
        function endAt(d){
          let i=1;while(i<rows.length-1&&rows[i].d<d)i++;
          const a=rows[i-1],b=rows[i],t=clamp((d-a.d)/(b.d-a.d),0,1);return sample(d,a.vertex.map((v,k)=>v+(b.vertex[k]-v)*t));
        }
        asphalt.push(endAt(earth[0].d),...rows.filter(p=>p.d>earth[0].d&&p.d<earth.at(-1).d),endAt(earth.at(-1).d));
      }else{
        for(const e of earth){const p=pose(e.d);asphalt.push(sample(e.d,[p.x+p.rx*5.35*side,-.026,p.z+p.rz*5.35*side]));}
      }
      // The outer soil grid is intentionally coarser than the road. Stitch the actual two
      // polylines so neither an overlap nor a slit appears on the inside of a curve.
      let a=0,b=0;
      function add(x,y,z){
        const dst=chunk((x.d+y.d+z.d)/3).ground,off=dst.p.length/3;
        for(const v of [x,y,z]){dst.p.push(...v.vertex);dst.uv.push(...v.uv);dst.c.push(...v.color);dst.bare.push(v.bare);}
        const ax=y.vertex[0]-x.vertex[0],az=y.vertex[2]-x.vertex[2],dx=z.vertex[0]-x.vertex[0],dz=z.vertex[2]-x.vertex[2];
        if(az*dx-ax*dz>0)dst.i.push(off,off+1,off+2);else dst.i.push(off,off+2,off+1);
      }
      while(a+1<asphalt.length||b+1<earth.length){
        if(b+1>=earth.length||a+1<asphalt.length&&asphalt[a+1].d<=earth[b+1].d){add(asphalt[a],earth[b],asphalt[a+1]);a++;}
        else{add(asphalt[a],earth[b],earth[b+1]);b++;}
      }
    }
    joinRoadShoulder(-1);joinRoadShoulder(1);
    // Double-curved photographic fronds are set at intersecting angles. A real branched stem and
    // tilted crown clusters give large trees a different silhouette as the bus goes by.
    function frond(c,center,width,h,angle,kind,tint,bend=.12,lean=0){
      const x=Math.cos(angle),z=Math.sin(angle),nx=-z,nz=x;
      function p(u,v){
        const bow=(1-4*(u-.5)*(u-.5))*(.28+.72*v)*width*bend+lean*v;
        return [center[0]+x*(u-.5)*width+nx*bow,center[1]+v*h,center[2]+z*(u-.5)*width+nz*bow];
      }
      for(let i=0;i<2;i++){
        const a=i/2,b=(i+1)/2;
        face(c.trees,[p(a,0),p(b,0),p(b,1),p(a,1)],kind,tint,[[a,0],[b,0],[b,1],[a,1]],[3,3],[.73,.73,1.,1.]);
      }
    }
    const weedRatios=[1.25,.9,1.05,1.5,1.16,1.17];
    function weeds(d,s,l,k,h,full){
      if(clearance(d,s,l)>.35&&l>6.15)return;
      if(egg(d,s,l)||entrance(d,s,l))return;
      const c=chunk(d),f=frame(d,s,l),pt=w(f,0,-.015,0),w0=weedRatios[k]*h*(.85+rand()*.37);
      const sun=.71+rand()*.24,ang=Math.atan2(f.uz,f.ux)+(rand()-.5)*1.18;
      frond(c,pt,w0,h,ang,k,[sun*.93,sun,sun*.83],.13,(rand()-.5)*.21);
      if(full)frond(c,pt,w0*.81,h*.88,ang+1.51,k,[sun*.88,sun*.95,sun*.76],.17);
      if(full&&h>1)shadow(c,f,0,0,w0*1.1,w0*.9,.022);
      stats.plants++;
    }
    for(const s of [-1,1]){
      for(let d=start;d<finish;d+=2.6+rand()*5.3){
        const cnt=3+Math.floor(rand()*5),l0=6+rand()*8;
        const k=wet(d)>.51?(rand()>.38?1:4):[0,2,3,4,5][Math.floor(rand()*5)];
        for(let j=0;j<cnt;j++){
          const at=d+(rand()-.5)*4.4,lat=Math.max(5.33,l0+(rand()-.5)*4.5);
          if(nearYard(at,s,lat)>.62&&lat>9)continue;
          weeds(at,s,lat,k,(k===1?1.05:k===2?.78:k===3?.67:.48)*(.57+rand()*1.07),lat<15);
        }
      }
      for(let d=start;d<finish;d+=8+rand()*9){
        const l=15+rand()*18;if(nearYard(d,s,l)>.6)continue;
        for(let j=0;j<5;j++)weeds(d+rand()*4,s,l+rand()*3,j%3===0?0:2,.85+rand()*1.14,false);
      }
    }
    function grassBank(d,s,l,width,h){
      if(egg(d,s,l,2.8)||entrance(d,s,l))return;
      const sight=clearance(d,s,l);
      if(sight>.36&&l>6.7)return;
      if(sight>.36)h=Math.min(h,.3);
      const c=chunk(d),b=c.turf,n=5,seed=rand()*TAU,flip=rand()>.5;
      const angle=(rand()-.5)*.38,texStart=rand()*.30,texEnd=.75+rand()*.25;
      function pt(t,top){
        const along=d+(t-.5)*width;
        const lat=l+angle*(t-.5)*width+Math.sin(t*TAU+seed)*.32;
        const p=pose(along),y=height(along,s,lat)-.13;
        // Taper the ends into the earth; adjacent strips overlap at different distances.
        const taper=.48+.52*Math.min(1,Math.min(t,1-t)*6);
        return [p.x+p.rx*lat*s,y+(top?h*taper:0),p.z+p.rz*lat*s];
      }
      const hue=.79+rand()*.19;
      for(let i=0;i<n;i++){
        const a=i/n,k=(i+1)/n;
        const u=t=>texStart+(texEnd-texStart)*(flip?1-t:t);
        face(b,[pt(a,0),pt(k,0),pt(k,1),pt(a,1)],0,[hue*.91,hue,hue*.87],[[u(a),0],[u(k),0],[u(k),1],[u(a),1]],[1,1],[.66,.66,1,1]);
      }
      stats.grassBanks++;
    }
    for(const s of [-1,1])for(const band of [0,1,2]){
      for(let d=start+rand()*4;d<finish;d+=2.6+rand()*4+band){
        const l=band===0?6.1+rand()*1.20:band===1?8.8+rand()*3.6:14+rand()*7;
        if(nearYard(d,s,l)>.52&&band>0)continue;
        grassBank(d,s,l,4.2+rand()*4+band,(.43+rand()*.46+band*.23));
      }
    }
    function livingTree(d,s,l,kind,h){
      if(clearance(d,s,l)>.33||nearYard(d,s,l)>.55||egg(d,s,l,2))return;
      const c=chunk(d),f=frame(d,s,l),b=c.props,twist=rand()*TAU;
      const kink=[(rand()-.5)*.8,h*.42,(rand()-.5)*.8],crown=[kink[0]+.22,h*.9,kink[2]-.3];
      pipe(b,f,[0,-.12,0],kink,h*.024,h*.018,bark,.82,7);
      pipe(b,f,kink,crown,h*.018,.046,bark,.80,6);
      const count=kind===7?8:7;
      for(let j=0;j<count;j++){
        const a=twist+j*2.4,low=.29+.45*j/count;
        const run=(.34-.14*j/count)*h, end=[kink[0]*low+Math.cos(a)*run,h*(low+.21+(rand()-.5)*.12),kink[2]*low+Math.sin(a)*run];
        const joint=[end[0]*.56,h*(low+.055),end[2]*.56];
        pipe(b,f,[kink[0]*low,h*low,kink[2]*low],joint,h*.011,.048,bark,.79);
        pipe(b,f,joint,end,.05,.013,bark,.78,5);
        if(j%2===0)pipe(b,f,joint,[end[0]+.5,end[1]-.35,end[2]+.62],.037,.012,bark,.75,4);
        const point=w(f,end[0]*.78,end[1]-.56,end[2]*.78),sun=.75+rand()*.19;
        const span=h*(kind===7?.45:.49)*(1-j*.042);
        frond(c,point,span,span*(kind===7?.68:.86),a+Math.atan2(f.uz,f.ux),kind,[sun*.94,sun,sun*.94],.2);
        frond(c,point,span*.92,span*(kind===7?.62:.76),a+1.35+Math.atan2(f.uz,f.ux),kind,[sun*.87,sun*.98,sun*.89],.15);
      }
      const p=w(f,crown[0],h*.76,crown[2]);frond(c,p,h*.34,h*.27,twist,kind,[.84,.89,.80],.17);
      shadow(c,f,0,0,h*.87,h*.74,.025);stats.trees++;
    }
    for(const s of [-1,1])for(let d=start+5;d<finish;d+=9+rand()*11){
      const close=rand()>.35;
      const l=close?10+rand()*9:20+rand()*18;
      livingTree(d,s,l,rand()>.67?7:6,6.1+rand()*5.7);
      if(!close)livingTree(d+rand()*4,s,l+8,6,7+rand()*6);
    }
    function forestEdge(d,s,l,w0,h,flip) {
      if(clearance(d,s,l)>.28||nearYard(d,s,l)>.58)return;
      const c=chunk(d),b=c.edge,n=7,phase=rand()*TAU;
      for(let i=0;i<n;i++){
        const a=i/n,k=(i+1)/n;
        function side(u,top){
          const along=d+(u-.5)*w0,lat=l+2.3*Math.sin(u*TAU+phase),p=pose(along);
          return [p.x+p.rx*lat*s,height(along,s,lat)-.58+(top?h*(1+.06*Math.sin(u*4+phase)):0),p.z+p.rz*lat*s];
        }
        const ua=flip?1-a:a,ub=flip?1-k:k;
        const tint=.75+rand()*.015;
        face(b,[side(a,0),side(k,0),side(k,1),side(a,1)],0,[tint*.96,tint,tint*.97],[[ua,0],[ub,0],[ub,1],[ua,1]],[1,1]);
      }
      stats.forestEdges++;
    }
    for(const s of [-1,1])for(let band=0;band<2;band++){
      for(let d=start+12;d<finish;d+=29+rand()*16){
        const l=(band?69:39)+rand()*(band?21:15),h=(band?15:10)+rand()*6;
        forestEdge(d,s,l,38+rand()*21,h,rand()>.5);
      }
    }
    function boulder(d,s,l,size) {
      if(clearance(d,s,l)>.4||nearYard(d,s,l)>.62||egg(d,s,l,1))return;
      const c=chunk(d),f=frame(d,s,l),b=c.props,n=7,phase=rand()*TAU;
      const ring=Array.from({length:n},(_,i)=>{const a=i*TAU/n+phase,scale=.68+rand()*.38;return [Math.cos(a)*size*scale,Math.sin(a)*size*scale*.73];});
      const high=ring.map(([x,z])=>w(f,x*.71+size*.12,size*(.28+rand()*.31),z*.8));
      const lo=ring.map(([x,z])=>w(f,x,-.15,z));
      const top=w(f,size*.11,size*.57,-size*.06);
      for(let i=0;i<n;i++){
        const j=(i+1)%n,v=.74+rand()*.22;
        face(b,[lo[i],lo[j],high[j],high[i]],rock,v);
        face(b,[high[i],high[j],top],rock,v,[[0,0],[1,0],[.55,1]]);
      }
      if(size>.6)shadow(c,f,0,0,size*2.1,size*1.8,.025);
    }
    for(const s of [-1,1])for(let d=start;d<finish;d+=16+rand()*25){
      const l=7.3+rand()*16;
      for(let j=0;j<5+rand()*4;j++)boulder(d+(rand()-.5)*9,s,l+rand()*4,.23+rand()*1.31);
    }
    function log(c,f,x,z,y,length,r,a=0) {
      const dx=Math.cos(a)*length/2,dz=Math.sin(a)*length/2;
      const left=w(f,x-dx,y,z-dz),right=w(f,x+dx,y+.055,z+dz);
      rod(c.props,left,right,r,r*.84,bark,.92,9);
      const n=9;
      for(const [sign,pos,rr] of [[1,right,r*.84],[-1,left,r]]){
        for(let i=0;i<n;i++){
          const u=i*TAU/n,v=(i+1)*TAU/n;
          function p(k){
            const cx=-Math.sin(a)*Math.cos(k)*rr+.004*sign*Math.cos(a),cz=Math.cos(a)*Math.cos(k)*rr+.004*sign*Math.sin(a);
            return [pos[0]+f.ux*cx+f.fx*cz,pos[1]+Math.sin(k)*rr,pos[2]+f.uz*cx+f.fz*cz];
          }
          face(c.props,[p(u),p(v),pos],heartwood,.82,[[.5+.485*Math.cos(u),.5+.485*Math.sin(u)],[.5+.485*Math.cos(v),.5+.485*Math.sin(v)],[.5,.5]]);
        }
      }
    }
    for(const s of [-1,1])for(let d=20+rand()*34;d<length;d+=54+rand()*50){
      const l=8.4+rand()*10;
      if(clearance(d,s,l)>.25||nearYard(d,s,l)>.55||egg(d,s,l,3))continue;
      const f=frame(d,s,l),c=chunk(d),r=.14+rand()*.12,L=3.4+rand()*3.5;
      log(c,f,0,0,r*.72,L,r,(rand()-.5)*.85);
      pipe(c.props,f,[-.65,r,0],[-1.18,r*3,-.4],r*.42,.035,bark,.79);
      shadow(c,f,0,0,L*1.2,r*5,.026);
    }
    function plaque(c,f,x,y,z,width,h,tex,poles=2){
      const b=c.props;
      for(let i=0;i<poles;i++){const xp=x+(poles===1?0:(i-.5)*width*.72);pipe(b,f,[xp,-.10,z-.085],[xp,y+h-.07,z-.085],.047,.042,metal,.79);}
      rect(b,f,x,y+h/2,z-.026,width+.05,h+.05,.072,metal,.63);
      front(b,f,x,y,z+.013,width,h,tex,.96);
    }
    function culvert(d,s) {
      if(egg(d,s,6.1)||sidewalkClear(d,s,5.7)||window.ParkPlaceDetail?.curbOpening(route,d,s))return;
      const f=frame(d,s,5.67,.062),c=chunk(d),b=c.props;
      rect(b,f,0,-.046,0,1.37,.09,.76,cement,.85);
      rect(b,f,0,.017,0,1.12,.04,.56,paint,[.046,.052,.049]);
      for(let i=-5;i<=5;i++)rect(b,f,i*.098,.044,0,.039,.035,.54,metal,.52);
      for(const e of [-1,1])rect(b,f,0,.047,e*.25,1.1,.035,.044,metal,.58);
      for(let i=0;i<6;i++){
        const x=(rand()-.5)*2.6,z=(rand()-.5)*.73;
        const v=.4+rand()*.34;
        face(b,[w(f,x,.026,z-.035),w(f,x+.085,.03,z),w(f,x+.018,.025,z+.047)],leaves,[v,v*.81,v*.61],[[.13,.23],[.47,.28],[.25,.46]]);
      }
    }
    for(const s of [-1,1])for(let d=13+rand()*17;d<finish;d+=24+rand()*24)culvert(d,s);
    // Heavily wetted masonry along the river and lower end of the old dock. Creeping weeds can
    // break the silhouette, yet the cap remains well below the seated sight line across the water.
    function wall(d,s,l,span,h,tile,cap,low=false) {
      const step=2.35,n=Math.ceil(span/step);
      for(let i=0;i<n;i++){
        const at=d-span*.5+(i+.5)*(span/n);
        if(egg(at,s,l,1.4)||(!low&&clearance(at,s,l)>.38))continue;
        const from=d-span*.5+i*span/n,to=d-span*.5+(i+1)*span/n;
        const f=frame(from,s,l),g=frame(to,s,l),b=chunk(at).props,v=.78+rand()*.15;
        // Adjacent segments share the surveyed cross-section at each end of a bend.
        // A centre-aligned straight box would overlap its neighbour on the inside radius.
        for(const [a,z,half,material,light] of [[-.375,h-.0275,.235,tile,v],[h-.0275,h+.0775,.305,cap,v*.94]]){
          for(const sign of [-1,1])face(b,[w(f,0,a,sign*half),w(g,0,a,sign*half),w(g,0,z,sign*half),w(f,0,z,sign*half)],material,light);
          if(material===cap)face(b,[w(f,0,z,-half),w(f,0,z,half),w(g,0,z,half),w(g,0,z,-half)],material,light);
          if(i===0||egg(from-.4,s,l,1.4)||(!low&&clearance(from-.4,s,l)>.38))face(b,[w(f,0,a,-half),w(f,0,a,half),w(f,0,z,half),w(f,0,z,-half)],material,light);
          if(i===n-1||egg(to+.4,s,l,1.4)||(!low&&clearance(to+.4,s,l)>.38))face(b,[w(g,0,a,half),w(g,0,a,-half),w(g,0,z,-half),w(g,0,z,half)],material,light);
        }
      }
    }
    wall(57,1,8.45,114,.36,stone,rock,true);
    if(stops.length>7)wall(stops[5].distance-34,stops[5].side,9.3,50,.32,stone,rock,true);
    for(const s of [-1,1])for(let d=109;d<length-60;d+=140+rand()*82){
      if(wet(d)>.73||nearYard(d,s,9)>.25||clearance(d,s,10)>.25)continue;
      const span=19+rand()*28;wall(d,s,9+rand()*2.5,span,.71+rand()*.64,stone,cement);
    }
    function drums(c,f,x,z,n){
      for(let i=0;i<n;i++){
        const xx=x+i*.68,zz=z+(i%2)*.21;
        pipe(c.props,f,[xx,.02,zz],[xx,.84,zz],.295,.293,metal,i%2?[.51,.44,.34]:[.36,.52,.46],12);
        for(const yy of [.09,.31,.63,.83])pipe(c.props,f,[xx,yy,zz],[xx,yy+.032,zz],.304,.304,metal,.61,12);
        const b=c.props;
        for(let j=0;j<12;j++){
          const a=j*TAU/12,k=(j+1)*TAU/12;
          face(b,[w(f,xx,.855,zz),w(f,xx+.29*Math.cos(a),.855,zz+.29*Math.sin(a)),w(f,xx+.29*Math.cos(k),.855,zz+.29*Math.sin(k))],metal,.71,[[.5,.5],[.5+.47*Math.cos(a),.5+.47*Math.sin(a)],[.5+.47*Math.cos(k),.5+.47*Math.sin(k)]]);
        }
        shadow(c,f,xx,zz,.91,.91,.02);
      }
    }
    function tyre(c,f,x,y,z,r) {
      for(let j=0;j<14;j++){
        const a=j*TAU/14,k=(j+1)*TAU/14;
        pipe(c.props,f,[x+r*Math.cos(a),y+r*Math.sin(a),z],[x+r*Math.cos(k),y+r*Math.sin(k),z],r*.27,r*.27,paint,[.055,.059,.052],5);
      }
    }
    function chainFence(c,f,x1,x2,z,h){
      const b=c.props,mid=(x1+x2)*.5;
      for(let x=x1;x<=x2+.08;x+=2.41){
        pipe(b,f,[x,-.05,z],[x,h+.09,z],.049,.045,metal,.70);
        rect(b,f,x,.12,z,.18,.27,.19,cement,.85);
      }
      for(const yy of [.11,h])pipe(b,f,[x1,yy,z],[x2,yy,z],.035,.035,metal,.67);
      const diag=.68;
      for(let x=x1-h;x<x2;x+=diag){
        const a=Math.max(x1,x),e=Math.min(x2,x+h);
        if(e-a<.02)continue;
        for(const dir of [-1,1]){
          const y0=dir===1?a-x:h-a+x,y1=dir===1?e-x:h-e+x;
          pipe(b,f,[a,y0+.05,z],[e,y1+.05,z],.009,.009,metal,.79,4);
        }
      }
      shadow(c,f,mid,z,x2-x1,.7,.014);
    }
    function building(d,s,l,width,depth,h,facade,angle=0) {
      if(egg(d,s,l-depth*.5,2))return;
      const f=frame(d,s,l,.13,angle),c=chunk(d),b=c.props,F=depth/2,X=width/2;
      const wallTex=facade===shutter||facade===repair?brick:cement;
      rect(b,f,0,-.11,0,width+.32,.66,depth+.38,stone,.82);
      rect(b,f,0,h/2,0,width,h,depth,wallTex,.87);
      front(b,f,0,.08,F+.018,width-.04,h-.105,facade,1);
      const ext=.47,rise=Math.max(.64,depth*.23),eave=h+.06;
      const left=-X-ext,right=X+ext,frontZ=F+ext,back=-F-ext;
      for(const [z1,z2,y1,y2] of [[frontZ,0,eave,eave+rise],[0,back,eave+rise,eave]]){
        const pieces=Math.ceil(width/2.65);
        for(let j=0;j<pieces;j++){
          const a=left+(right-left)*j/pieces,k=left+(right-left)*(j+1)/pieces;
          face(b,[w(f,a,y1,z1),w(f,k,y1,z1),w(f,k,y2,z2),w(f,a,y2,z2)],roofTin,facade===shutter?.97:.72+(j%3)*.04);
        }
      }
      for(const x of [-X,X]){
        face(b,[w(f,x,h,-F),w(f,x,h,F),w(f,x,h+rise,0)],wallTex,.83,[[0,0],[1,0],[.5,.95]]);
        const doorX=x+(x>0?.018:-.018),z=F*.13;
        face(b,[w(f,doorX,1.0,z-.72),w(f,doorX,1.0,z+.72),w(f,doorX,2.09,z+.72),w(f,doorX,2.09,z-.72)],windowPane,.87);
        pipe(b,f,[x,-.02,F+.11],[x,h+.06,F+.11],.076,.074,metal,.73);
      }
      pipe(b,f,[left,eave,frontZ],[right,eave,frontZ],.083,.083,metal,.78);
      pipe(b,f,[left,eave+rise+.012,0],[right,eave+rise+.012,0],.09,.09,metal,.72);
      // A projecting service canopy, electric meter, threshold and sill cast local shadows on the facade.
      rect(b,f,0,.075,F+.35,width+.1,.15,.76,cement,.9);
      rect(b,f,-X+.55,1.56,F+.125,.42,.61,.22,metal,.77);front(b,f,-X+.55,1.26,F+.249,.36,.53,cabinet,.87);
      const head=[-X+.54,Math.min(h-.20,4.60),F+.24];
      pipe(b,f,[head[0],1.81,F+.19],head,.029,.029,metal,.77,5);
      pipe(b,f,[head[0]-.17,head[1],head[2]], [head[0]+.16,head[1],head[2]],.046,.046,metal,.81);
      for(const a of [-.105,.105])pipe(b,f,[head[0]+a,head[1],head[2]],[head[0]+a,head[1]+.09,head[2]],.045,.04,paint,[.70,.75,.67],6);
      serviceHeads.push({d,s,point:w(f,head[0],head[1]+.078,head[2])});
      for(const k of [-1,1]){
        const x=k*X;
        pipe(b,f,[x,.23,F+.11],[x,.17,F+.33],.08,.08,metal,.73);
        rect(b,f,x,.017,F+.40,.31,.035,.32,cement,.82);
      }
      for(const x of [-X+.67,X-.64]){
        pipe(b,f,[x,2.31,F+.08],[x,2.55,F+1.06],.031,.031,metal,.63,5);
        pipe(b,f,[x,2.76,F+.07],[x,2.55,F+1.06],.029,.029,metal,.60,5);
      }
      if(facade===repair||facade===shop||facade===hut){
        const y=clamp(h-.39,2.72,3.25);
        face(b,[w(f,-X-.05,y-.18,F+1.27),w(f,X+.05,y-.18,F+1.27),w(f,X+.05,y+.15,F+.03),w(f,-X-.05,y+.15,F+.03)],roofTin,.79);
        rect(b,f,0,y-.22,F+1.28,width+.13,.11,.09,wood,.79);
      }
      if(facade===flats||facade===house){
        const yy=h*.48;
        rect(b,f,0,yy,F+.37,width*.82,.17,.76,cement,.93);
        for(let x=-X*.78;x<X*.79;x+=.48)pipe(b,f,[x,yy+.06,F+.71],[x,yy+.78,F+.71],.018,.018,metal,.64,4);
        pipe(b,f,[-X*.8,yy+.78,F+.71],[X*.8,yy+.78,F+.71],.035,.035,metal,.7);
        rect(b,f,X*.75,h*.69,F+.23,.84,.47,.39,cement,.89);
        front(b,f,X*.75,h*.69-.19,F+.437,.74,.33,cabinet,.84);
        pipe(b,f,[X*.75+.35,h*.69,F+.20],[X*.75+.56,h*.69-.21,F+.13],.031,.03,paint,[.70,.72,.62],5);
        pipe(b,f,[X*.75+.56,h*.69-.21,F+.13],[X*.75+.55,.18,F+.15],.025,.025,paint,[.68,.70,.63],5);
        for(const k of [-.28,.28]){
          pipe(b,f,[X*.75+k,h*.69-.21,F+.025],[X*.75+k,h*.69-.21,F+.37],.023,.023,metal,.76,5);
          pipe(b,f,[X*.75+k,h*.69-.37,F+.025],[X*.75+k,h*.69-.21,F+.33],.022,.022,metal,.75,5);
        }
      }
      for(const nearX of [-X*.65,X*.62])wire(b,w(f,nearX,h-.07,F+.07),w(f,nearX*.7,1.65,F+.19),.17,.014);
      shadow(c,f,0,0,width*1.19,depth*1.22,.027);
      stats.buildings++;
    }
    function openLean(c,f,x,z,ww,dd,h){
      const b=c.props,X=ww/2,Z=dd/2;
      for(const a of [-1,1])for(const k of [-1,1]){
        const y=h+(k===-1?.49:0);
        rect(b,f,x+a*X,y/2,z+k*Z,.13,y,.16,wood,.77);
        pipe(b,f,[x+a*X,y-.7,z+k*Z],[x+a*(X-.66),y-.03,z+k*Z],.045,.045,wood,.81);
      }
      face(b,[w(f,x-X-.32,h,z+Z+.37),w(f,x+X+.32,h,z+Z+.37),w(f,x+X+.32,h+.54,z-Z-.38),w(f,x-X-.32,h+.54,z-Z-.38)],roofTin,.84);
      rect(b,f,x,h-.04,z+Z,ww+.4,.18,.15,wood,.80);
      front(b,f,x,.05,z-Z,ww-.05,h-.02,wood,.63);
      shadow(c,f,x,z,ww*1.35,dd*1.3,.021);
    }
    // Vehicle shells follow the side silhouette. Wheels, flatbed, glass slope and the opposite
    // body side each have their own surfaces, so a passing passenger sees the parked vehicle turn.
    function parked(d,s,l,van,angle) {
      const c=chunk(d),b=c.cars,f=frame(d,s,l,Math.max(.012,height(d,s,l)+.047)+.002,angle);
      const a=van?19:34,z=van?622:616,ground=van?955:454,top=van?629:124;
      const length0=van?4.38:3.92,H=van?1.99:2.07,W=van?1.67:1.64;
      const side=van?[[25,849,882],[42,762,887],[76,705,889],[111,655,850],[137,635,832],[173,629,840],[203,630,862],[222,630,895],[409,630,899],[436,630,867],[465,631,842],[495,631,838],[526,633,856],[551,637,887],[587,644,896],[611,757,894],[617,830,888]]:
        [[39,335,377],[52,250,373],[78,193,376],[109,143,372],[130,133,342],[162,126,324],[189,124,333],[215,124,353],[227,123,373],[259,124,374],[265,250,371],[396,247,358],[432,247,344],[460,245,327],[490,246,325],[521,247,335],[543,247,351],[600,251,348],[614,268,341]];
      const frontX=van?[672,1024]:[678,1019],backX=van?[1128,1466]:[1112,1479];
      const frontRoof=van?605:99,frontFloor=van?976:471,backRoof=van?600:99,backFloor=van?973:467;
      const x=px=>(px-a)/(z-a)*length0-length0/2, y=py=>(ground-py)/(ground-top)*H;
      const depth=(px,py)=>W/2*(1-.075*smooth(.52*H,H,y(py))-.045*smooth(.78,1,Math.abs(x(px))/(length0/2)));
      const v=(px,py,k)=>w(f,x(px),y(py),k*depth(px,py));
      const pix=(xx,yy)=>[xx/1536,1-yy/1024];
      const pixels=(ar)=>ar.map(([xx,yy])=>pix(xx,yy));
      const photoFace=(p,tex)=>face(b,p,0,.95,pixels(tex),[1,1]);
      const frontY=py=>frontFloor-(ground-py)/(ground-top)*(frontFloor-frontRoof);
      const rearY=py=>backFloor-(ground-py)/(ground-top)*(backFloor-backRoof);
      for(let j=0;j<side.length-1;j++){
        const [x0,t0,b0]=side[j],[x1,t1,b1]=side[j+1];
        for(const k of [-1,1])photoFace([v(x0,b0,k),v(x1,b1,k),v(x1,t1,k),v(x0,t0,k)],[[x0,b0],[x1,b1],[x1,t1],[x0,t0]]);
        if(Math.abs(t0-t1)>6&&x0<(van?111:130)){
          photoFace([v(x0,t0,-1),v(x0,t0,1),v(x1,t1,1),v(x1,t1,-1)],[[frontX[0],frontY(t0)],[frontX[1],frontY(t0)],[frontX[1],frontY(t1)],[frontX[0],frontY(t1)]]);
        } else if(van&&x0>585&&Math.abs(t0-t1)>8){
          photoFace([v(x0,t0,1),v(x0,t0,-1),v(x1,t1,-1),v(x1,t1,1)],[[backX[0],rearY(t0)],[backX[1],rearY(t0)],[backX[1],rearY(t1)],[backX[0],rearY(t1)]]);
        } else if(van||x0<265){
          face(c.props,[v(x0,t0,1),v(x1,t1,1),v(x1,t1,-1),v(x0,t0,-1)],metal,van?[.68,.66,.53]:[.37,.46,.47]);
        }
      }
      const fore=side[0],rear=side[side.length-1];
      photoFace([v(fore[0],fore[2],-1),v(fore[0],fore[2],1),v(fore[0],fore[1],1),v(fore[0],fore[1],-1)],[[frontX[0],frontY(fore[2])],[frontX[1],frontY(fore[2])],[frontX[1],frontY(fore[1])],[frontX[0],frontY(fore[1])]]);
      photoFace([v(rear[0],rear[2],1),v(rear[0],rear[2],-1),v(rear[0],rear[1],-1),v(rear[0],rear[1],1)],[[backX[0],rearY(rear[2])],[backX[1],rearY(rear[2])],[backX[1],rearY(rear[1])],[backX[0],rearY(rear[1])]]);
      if(!van){
        const beginning=x(268),end=x(611),floorY=y(330);
        rect(c.props,f,(beginning+end)/2,floorY,0,end-beginning,.10,W*.98,wood,.64);
        for(const k of [-1,1])rect(c.props,f,(beginning+end)/2,(floorY+y(248))/2,k*(W*.5-.029),end-beginning,y(248)-floorY,.045,metal,[.48,.55,.54]);
        rect(c.props,f,end-.016,(floorY+y(257))/2,0,.07,y(257)-floorY,W-.105,metal,[.47,.54,.53]);
      }
      const hubs=van?[[155,903],[489,903]]:[[166,400],[488,401]];
      const rx=van?48:51,ry=van?49:52,radius=ry/(ground-top)*H;
      for(const [xx,yy] of hubs)for(const k of [-1,1]){
        const lz=k*(W*.5-.085),p=w(f,x(xx),radius+.003,lz);
        const wheelFace=w(f,x(xx),radius+.003,lz+k*.013);
        const far=w(f,x(xx),radius+.003,lz-k*.19);
        rod(c.props,far,p,radius,radius,paint,[.052,.056,.054],14);
        for(let j=0;j<16;j++){
          const n=j*TAU/16,m=(j+1)*TAU/16;
          const wheel=t=>[wheelFace[0]+f.ux*radius*Math.cos(t),wheelFace[1]+radius*Math.sin(t),wheelFace[2]+f.uz*radius*Math.cos(t)];
          photoFace([wheelFace,wheel(n),wheel(m)],[[xx,yy],[xx+rx*Math.cos(n),yy-ry*Math.sin(n)],[xx+rx*Math.cos(m),yy-ry*Math.sin(m)]]);
        }
      }
      for(const k of [-1,1]){
        pipe(c.props,f,[-length0*.395,H*.62,W*.5*k],[-length0*.415,H*.68,(W*.5+.13)*k],.019,.019,metal,.69,4);
        rect(c.props,f,-length0*.415,H*.71,(W*.5+.13)*k,.12,.18,.075,metal,.53);
      }
      shadow(c,f,0,0,length0*1.27,W*1.47,.013);stats.vehicles++;
    }
    function apron(q) {
      const start=q.d-q.span*.88,end=q.d+q.span*.88,step=1.85;
      for(let d=start;d<end;d+=step){
        const next=Math.min(end,d+step),b=chunk(d).apron;
        function cur(at){
          const driveway=1-smooth(4.4,9.2,Math.abs(at-q.d-.72));
          return 9.8+(1.0+Math.sin(at*.76))*.71-driveway*5.22;
        }
        function vertex(at,lateral){
          const z=pose(at),y=height(at,q.s,lateral);
          return [z.x+z.rx*q.s*lateral,Math.max(.012,y+.047),z.z+z.rz*q.s*lateral];
        }
        const q0=cur(d),q1=cur(next),back=32.1;
        const rows0=[q0,q0+1.65,back-1.3,back],rows1=[q1,q1+1.65,back-1.3,back],coverage=[0,1,1,0];
        const head=smooth(start,start+2,d)*(1-smooth(end-2,end,d)),tail=smooth(start,start+2,next)*(1-smooth(end-2,end,next));
        for(let i=0;i<3;i++){
          const a=rows0[i],k=rows1[i],n=rows1[i+1],m=rows0[i+1];
          face(b,[vertex(d,a),vertex(next,k),vertex(next,n),vertex(d,m)],0,[.86,.86,.81],
            [[d/2.95,a/2.95],[next/2.95,k/2.95],[next/2.95,n/2.95],[d/2.95,m/2.95]],[1,1]);
          b.gravelCover.push(coverage[i]*head,coverage[i]*tail,coverage[i+1]*tail,coverage[i+1]*head);
        }
      }
    }
    function crate(c,f,x,z,y,width){
      const b=c.props,D=width*.71,h=width*.65;
      for(const j of [-1,1])for(const k of [-1,1])rect(b,f,x+j*(width/2-.052),y+h*.5,z+k*(D*.5-.048),.078,h,.08,wood,.84);
      for(let row=0;row<3;row++){
        for(const j of [-1,1]){
          rect(b,f,x,y+(row+.47)*h/3,z+j*D*.5,width,h*.24,.041,wood,.9-row*.035);
          rect(b,f,x+j*width*.5,y+(row+.47)*h/3,z,.041,h*.24,D,wood,.83+row*.04);
        }
      }
    }
    function yard(q) {
      const {d,s,kind}=q,c=chunk(d),f=frame(d,s,15,.11),b=c.props;
      const facing=(rand()-.5)*.12;
      if(kind==='row'||kind==='hamlet'){
        // Measure the shop frontage on its actual offset curve, not on the bus centreline.
        // The inside bank of a bend is shorter and the old metre marks intersected footings.
        const anchor=frame(d,s,20.5);
        for(const [j,material] of [repair,shop,house].entries()){
          const side=j-1;let along=0;
          if(side){
            let a=0,e=27;
            for(let it=0;it<13;it++){const mid=(a+e)*.5,p=frame(d+side*mid,s,20.5);if(Math.hypot(p.x-anchor.x,p.z-anchor.z)<11.65)a=mid;else e=mid;}
            along=side*(a+e)*.5;
          }
          building(d+along,s,20.5+(j%2)*1.2,8.6+j*.48,6.9,j===2?5.62:3.7,material,facing+side*.06);
        }
        building(d+9,s,34.5,11.2,7.7,7.56,flats,facing-.13);
        building(d-13,s,36,8.1,6.5,4.05,shutter,facing+.13);
        tyre(c,f,-4,.45,.4,.37);tyre(c,f,-3.23,.44,.23,.365);
        drums(c,f,6,.1,2);
        rect(b,f,2,.66,-.15,2.15,.15,.62,wood,.84);
        for(const a of [-.83,.83])rect(b,f,2+a,.31,-.13,.13,.63,.37,metal,.68);
        wall(d-24,s,14,10,.8,brick,cement);
      } else if(kind==='timber'){
        building(d+9,s,23,8.9,6.8,3.62,shutter,facing);
        building(d-15,s,29,7.5,6.5,3.55,hut,facing+.1);
        openLean(c,f,-3,-5.3,7.5,4.75,3.29);
        for(let j=0;j<11;j++){const row=j<5?0:j<9?1:2,k=j-(row===0?0:row===1?5:9);log(c,f,-2+(rand()-.5)*.6,-5.25+(k-2)*.58+row*.29,.35+row*.49,5.6+rand(),.29+rand()*.075,.1);}
        plaque(c,f,5,.79,.86,1.96,.79,forestPlate);
        chainFence(c,f,9,16,-.7,1.5);
      } else if(kind==='pump'){
        building(d-2,s,20,6.42,5.52,3.22,hut,facing);
        building(d+11,s,28,8.74,6.6,3.51,shutter,facing+.12);
        rect(b,f,6,1.02,-.6,1.45,1.94,1.06,metal,.79);
        front(b,f,6,.12,-.05,1.31,1.77,cabinet,.95);
        for(let i=0;i<2;i++){
          const x=-7+i*.8;
          pipe(b,f,[x,.08,-4],[x,.96,-4],.17,.17,metal,[.52,.62,.54],10);
          pipe(b,f,[x,.96,-4],[x,.96,-.45],.17,.17,metal,[.56,.68,.57],10);
          for(const z of [-3.67,-1.14])pipe(b,f,[x,.96,z],[x,.96,z+.09],.222,.222,metal,.72,10);
        }
        chainFence(c,f,-11,-3,1.95,1.37);
        wall(d+17,s,12,9,1.02,stone,cement);
      } else {
        building(d-6,s,22,10.4,7.1,4,repair,facing-.07);
        building(d+9,s,24.8,8.5,6.2,3.25,shutter,facing+.12);
        openLean(c,f,-9,-1.4,5.6,3.3,2.8);
        drums(c,f,1,-1.3,4);
        for(let j=0;j<4;j++)tyre(c,f,6+j*.64,.45,-.7-(j%2)*.24,.36);
        plaque(c,f,-2,.84,1.37,1.20,.74,firePlate);
      }
      apron(q);
      if(kind==='shed'||kind==='row'||kind==='hamlet')parked(d+(kind==='row'?5.5:-3.8),s,12.7,kind==='row'||kind==='hamlet',kind==='row'?.17:-.30);
      if(kind==='pump'&&d>550)parked(d-8.4,s,14.4,false,.48);
      if(kind==='shed'||kind==='row'||kind==='hamlet'){
        const ff=frame(d+.5,s,15.7,.10,.04),bb=chunk(d).props;
        rect(bb,ff,-4,1.05,-1.34,2.4,1.34,.2,wood,.83);front(bb,ff,-4,.44,-1.221,2.25,1.20,posters,.99);
        crate(c,f,4.3,-.83,0,1.03);crate(c,f,4.4,-.83,.69,.82);crate(c,f,3.4,-.54,0,.79);
        const a=-9,h=2.60;
        for(const side of [-1,1])pipe(c.props,f,[a+side*.25,.0,-1.9],[a+side*.25,h,-2.60],.035,.035,wood,.83);
        for(let rung=1;rung<9;rung++){const t=rung/9;pipe(c.props,f,[a-.25,h*t,-1.9-.7*t],[a+.25,h*t,-1.9-.7*t],.026,.026,metal,.74,5);}
      }
      stats.yards++;
    }
    for(const q of yards)yard(q);
    function pole(d,s,l,transformer){
      if(egg(d,s,l,1))return null;
      const f=frame(d,s,l),c=chunk(d),b=c.props,h=8.6+rand()*.78;
      pipe(b,f,[0,-.28,0],[.045,h,.025],.17,.096,cement,.86,9);
      rect(b,f,0,h-.42,0,2.52,.14,.12,wood,.76);
      rect(b,f,0,h-1.90,-.06,1.50,.12,.13,metal,.77);
      for(const sign of [-1,1])pipe(b,f,[0,h-1.3,.025],[sign*.95,h-.44,.025],.026,.026,metal,.66,5);
      const points=[];
      for(const x of [-1.0,0,1.0]){
        pipe(b,f,[x,h-.35,0],[x,h+.05,0],.04,.039,metal,.81);
        for(let j=0;j<3;j++)pipe(b,f,[x,h-.29+j*.09,0],[x,h-.24+j*.09,0],.116,.09,paint,[.67,.73,.62],7);
        points.push(w(f,x,h+.05,0));
      }
      if(transformer){
        pipe(b,f,[.13,h-3.66,.14],[.13,h-2.01,.14],.39,.38,metal,[.65,.73,.65],12);
        for(let j=0;j<8;j++)pipe(b,f,[.13,h-3.51+j*.17,.14],[.13,h-3.47+j*.17,.14],.429,.43,metal,.70,10);
        pipe(b,f,[.13,h-2.04,.14],[.13,h-1.94,.14],.44,.44,metal,.83,12);
        wire(b,points[0],w(f,-.10,h-1.92,.13),.38,.023);
        wire(b,points[2],w(f,.40,h-1.92,.14),.39,.024);
        rect(b,f,.02,1.62,.17,.48,.69,.31,metal,.83);front(b,f,.02,1.31,.335,.42,.60,cabinet,.86);
        for(let j=0;j<2;j++)pipe(b,f,[-.06+j*.11,1.30,.15],[-.06+j*.11,-.1,.15],.028,.028,metal,.71,5);
      }
      stats.servicePoles++;
      serviceDrops.push({d,s,point:w(f,.61,h-1.74,-.06)});
      return points;
    }
    // Utility lines follow coherent runs through the service compounds. Some stretches of woodland have no poles.
    for(let i=0;i<yards.length;i++){
      const q=yards[i],run=i%3===1?4:5,span=32+rand()*7;
      let previous=null;
      for(let j=0;j<run;j++){
        const d=q.d+(j-(run-1)*.5)*span;
        const points=pole(d,q.s,13.3+(j%2)*.47,j===Math.floor(run/2));
        if(points&&previous){
          const b=chunk(d-span*.5).props;
          for(let k=0;k<3;k++)wire(b,previous[k],points[k],.73+k*.06,.021);
        }
        previous=points;
      }
    }
    for(const head of serviceHeads){
      let target=null,best=Infinity;
      for(const drop of serviceDrops){
        if(drop.s!==head.s||Math.abs(drop.d-head.d)>44)continue;
        const gap=Math.hypot(drop.point[0]-head.point[0],drop.point[2]-head.point[2]);
        if(gap<best){target=drop;best=gap;}
      }
      if(target&&best<44){
        const b=chunk((target.d+head.d)*.5).props;
        for(const k of [-1,1])wire(b,[target.point[0]+k*.075,target.point[1],target.point[2]],[head.point[0]+k*.071,head.point[1],head.point[2]],Math.min(.74,best*.028),.015);
      }
    }
    for(let d=36;d<length-35;d+=69+rand()*56){
      const s=rand()>.5?1:-1,l=6.35+rand()*.62;
      if(egg(d,s,l,2)||clearance(d,s,l)>.66)continue;
      const p0=pose(d-14),p1=pose(d+13),curve=Math.sin(p1.heading-p0.heading);
      const c=chunk(d);
      if(Math.abs(curve)>.13){
        const f=frame(d,s,l,null,s*(1.12+rand()*.16));
        plaque(c,f,0,.94,0,1.15,.50,chevron,1);
      } else if(rand()>.5){
        const f=frame(d,s,l,null,(rand()-.5)*.38);
        plaque(c,f,0,.58,0,1.22,.55,firePlate);
      }
    }
    function finishBuffer(c,key,material){
      if(key==='props'&&window.ParkPlaceDetail)ParkPlaceDetail.cutSurfaces(c[key],joinedStone,{tolerance:.00018,maxGrade:.13,upward:true,snap:false});
      if(key==='ground'&&window.ParkPlaceDetail)ParkPlaceDetail.cutSurfaces(c[key],outerEarth,{tolerance:.14,maxGrade:1.35});
      const m=mesh(c[key],material);
      if(m){m.name='Wayside '+key; if(key==='shade')m.renderOrder=1;c.group.add(m);}
      if(key==='apron'&&m){c.gravelSource=c[key];c.gravelMesh=m;}
      delete c[key];
    }
    // Long coppice patches bend around the road and sit down into the slope.
    // Each patch has multiple depth folds and two separate foliage planes.
    function coppice(d,s,l,width,h) {
      if(clearance(d,s,l)>.25||nearYard(d,s,l)>.40||egg(d,s,l,width*.52)||entrance(d,s,l))return;
      const c=chunk(d),buf=c.hedge||(c.hedge=newBuffer()),phase=rand()*TAU,flip=rand()>.5;
      for(let layer=0;layer<2;layer++){
        const w0=width*(layer?.83:1),h0=h*(layer?.78:1),shift=layer?(rand()-.5)*w0*.46:0;
        const point=(u,top)=>{
          const longitudinal=d+(u-.5)*w0+shift;
          const lat=l+layer*1.33+Math.sin(u*TAU+phase)*.69+Math.sin(u*TAU*.46+phase)*1.02;
          const p=pose(longitudinal),taper=.35+.65*Math.min(1,Math.min(u,1-u)*5);
          return [p.x+p.rx*s*lat,height(longitudinal,s,lat)-.17+(top?h0*taper*(.92+.12*Math.sin(u*TAU+phase)):0),p.z+p.rz*s*lat];
        };
        for(let i=0;i<7;i++){const a=i/7,b=(i+1)/7,ua=flip?1-a:a,ub=flip?1-b:b;
          face(buf,[point(a,false),point(b,false),point(b,true),point(a,true)],0,[.88,.89,.82],[[ua,0],[ub,0],[ub,1],[ua,1]],[1,1],[.61,.62,1,1]);}
      }
    }
    for(const s of [-1,1])for(let d=start+8;d<finish;d+=6.4+rand()*9.4) {
      const wave=Math.sin(d*.023+s*1.35)+.55*Math.sin(d*.049+.8);
      const l=wave>-.32?8+rand()*6:16+rand()*11;
      coppice(d,s,l,6.5+rand()*8.5,wave>.4?1.55+rand()*1.20:1.03+rand()*.74);
      if(wave>.1)coppice(d+5+rand()*5,s,20+rand()*14,9+rand()*8,2.1+rand()*1.1);
    }
    const joinedStone=window.ParkPlaceDetail?.groundPartition(),outerEarth=window.ParkPlaceDetail?.groundPartition(9);
    for(const c of quarters.values()){
      finishBuffer(c,'props',solid);finishBuffer(c,'trees',foliage);finishBuffer(c,'edge',edgeMat);
      finishBuffer(c,'ground',groundMat);finishBuffer(c,'shade',shadowMat);
      finishBuffer(c,'apron',gravelMat);finishBuffer(c,'turf',bankMat);finishBuffer(c,'cars',carsMat);
      if(c.hedge)finishBuffer(c,'hedge',hedgeMat);
    }
    function claimFootway(q,footway){
      if(!window.ParkPlaceDetail)return;
      const index=ParkPlaceDetail.groundPartition(),p=footway.geometry.attributes.position,ii=footway.geometry.index?.array,v=new T.Vector3();
      footway.updateWorldMatrix(true,false);
      for(let i=0;i<(ii?.length||p.count);i+=3){
        const a=[0,1,2].map(k=>v.fromBufferAttribute(p,ii?ii[i+k]:i+k).applyMatrix4(footway.matrixWorld).toArray());
        index.seed(...a,1.0);
      }
      for(const c of quarters.values()){
        if(!c.gravelSource||Math.abs(c.center-q.d)>cellSize*.50+q.span+2)continue;
        ParkPlaceDetail.cutSurfaces(c.gravelSource,index,{tolerance:.48,maxGrade:.68,own:false});
        const newMesh=mesh(c.gravelSource,gravelMat);
        if(newMesh){const old=c.gravelMesh.geometry;c.gravelMesh.geometry=newMesh.geometry;old.dispose();}
        else c.gravelMesh.visible=false;
      }
    }
    let lastDistance=-1e4;
    function update(t,dt,distance){
      if(!Number.isFinite(distance)||Math.abs(distance-lastDistance)<4)return;
      lastDistance=distance;
      for(const c of quarters.values())c.group.visible=Math.abs(c.center-distance)<330;
    }
    update(0,0,0);
    return {group,ready:Promise.all(pending),errors,stats,update,yards:yards.map(({d,s,span,kind})=>({d,s,span,kind})),heightAt,terrainHeightAt:height,claimFootway};
  }
  return {build};
})();
