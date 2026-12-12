/* The roof, wheel wells, running gear and outward-facing glass are visible to the street cameras and reflections. */
window.ParkCoachExterior=function(T,cabin){
  const g=new T.Group();g.name='Tour coach exterior';cabin.add(g);
  const paint=new T.MeshStandardMaterial({color:0x7a9284,roughness:.44,metalness:.29});
  const pale=new T.MeshStandardMaterial({color:0xb7b3a1,roughness:.51,metalness:.28});
  const steel=new T.MeshStandardMaterial({color:0x818a83,roughness:.31,metalness:.76});
  const iron=new T.MeshStandardMaterial({color:0x383d38,roughness:.69,metalness:.36});
  const tyre=new T.MeshStandardMaterial({color:0x252723,roughness:.87});
  const glass=new T.MeshPhysicalMaterial({color:0xadc3be,transparent:true,opacity:.048,roughness:.12,metalness:.04,depthWrite:false,side:T.FrontSide});
  const bulb=new T.MeshBasicMaterial({color:new T.Color(2.15,1.51,.78)}),rearBulb=new T.MeshBasicMaterial({color:new T.Color(.91,.078,.018)});
  const unit=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,24),plane=new T.PlaneGeometry(1,1);
  const helper=new T.Object3D(),parts=new Map(),wheels=[];
  function stamp(geom,m,x,y,z,a,b,c,rx=0,ry=0,rz=0){
    const k=geom.uuid+m.uuid;if(!parts.has(k))parts.set(k,{geom,m,items:[]});
    helper.position.set(x,y,z);helper.scale.set(a,b,c);helper.rotation.set(rx,ry,rz);helper.updateMatrix();parts.get(k).items.push(helper.matrix.clone());
  }
  const box=(m,x,y,z,w,h,d)=>stamp(unit,m,x,y,z,w,h,d);
  box(iron,0,-.57,0,1.85,.27,9.82);box(pale,0,2.237,0,2.48,.065,10.24);
  for(const z of [-2.77,.51,3.51]){box(pale,0,2.34,z,.76,.16,1.17);for(let j=-3;j<=3;j++)box(iron,0,2.427,z+j*.091,.58,.014,.024);}
  for(const side of [-1,1]){
    const xyz=[],idx=[],slices=120;
    for(let i=0;i<=slices;i++){
      const z=-5.13+10.26*i/slices,dist=Math.min(Math.abs(z+3.39),Math.abs(z-3.29));
      const low=dist<.556?-.56+Math.sqrt(.556**2-dist**2):-.66;
      xyz.push(side*1.248,low,z,side*1.248,.69,z);
      if(i<slices){const k=i*2;if(side>0)idx.push(k,k+1,k+2,k+1,k+3,k+2);else idx.push(k,k+2,k+1,k+1,k+2,k+3);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(idx);geo.computeVertexNormals();g.add(new T.Mesh(geo,paint));
    box(pale,side*1.255,.53,0,.026,.105,10.17);box(steel,side*1.256,.70,0,.034,.051,10.25);
    box(pale,side*1.253,2.124,0,.045,.151,10.20);
    for(const [a,b] of [[-5.03,-4.55],[-4.54,-3.12],[-3.11,-1.43],[-1.43,.22],[.22,1.92],[1.92,3.58],[3.58,5.05]]){
      stamp(plane,glass,side*1.252,1.368,(a+b)/2,b-a-.062,1.233,1,0,side*Math.PI/2);
      box(pale,side*1.253,1.37,a,.048,1.36,.047);
    }
    for(const z of [-3.39,3.29]){
      stamp(cylinder,tyre,side*1.097,-.528,z,.497,.261,.497,0,0,Math.PI/2);
      stamp(cylinder,steel,side*1.232,-.528,z,.252,.072,.252,0,0,Math.PI/2);
      const wheelGroup=new T.Group();wheelGroup.position.set(side*1.276,-.528,z);g.add(wheelGroup);wheels.push(wheelGroup);
      for(let j=0;j<8;j++){const angle=j*Math.PI/4,bolt=new T.Mesh(cylinder,iron);bolt.scale.set(.021,.016,.021);bolt.rotation.z=Math.PI/2;bolt.position.set(0,.165*Math.cos(angle),.165*Math.sin(angle));wheelGroup.add(bolt);}
    }
  }
  for(const s of [-1,1]){
    box(paint,0,-.015,s*5.165,2.44,1.29,.10);box(steel,0,-.49,s*5.24,2.48,.15,.16);
    box(pale,0,2.078,s*5.13,2.45,.18,.10);
    for(const x of [-.90,.90]){box(iron,x,.06,s*5.226,.39,.18,.055);box(s<0?bulb:rearBulb,x,.065,s*5.264,.275,.106,.024);}
    for(let j=0;j<7;j++)box(iron,0,-.095+j*.040,s*5.222,1.02,.013,.026);
  }
  for(const {geom,m,items} of parts.values()){
    const inst=new T.InstancedMesh(geom,m,items.length);items.forEach((a,i)=>inst.setMatrixAt(i,a));inst.computeBoundingSphere();g.add(inst);
  }
  return {group:g,update(d){for(const wheel of wheels)wheel.rotation.x=-d/.497;}};
};
