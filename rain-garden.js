/* Small-scale geometry in metres. The reeds take their root positions from the
   actual boundary of each water mesh, including the irregular prayer pool. */
window.ParkRainGarden=function(T,scene,route,monuments,extra,corridor,sky){
  let state=95419;
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const group=new T.Group();group.name='Wet road margins';scene.add(group);
  const temp=new T.Object3D(),tint=new T.Color(),bands=[],tau=Math.PI*2;
  const smooth=T.MathUtils.smoothstep;
  const reeds=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const reedDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  function wind(shader){
    shader.uniforms.gust=sky.clock;
    shader.vertexShader='uniform float gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 anchor=(modelMatrix*instanceMatrix)[3].xyz;
      float pulse=gust*1.38+anchor.x*.79+anchor.z*.37;
      float bend=max(0.,position.y);
      vec2 unitWind=vec2(1.,-.38);
      float phase=.053+.044*sin(pulse)+.018*sin(pulse*1.74+position.x*5.3);
      transformed.xz+=unitWind*phase*bend*bend;
      #endif
    `);
  }
  reeds.onBeforeCompile=reedDepth.onBeforeCompile=wind;
  function clump(spikes){
    const p=[],c=[],i=[];
    function blade(root,angle,rise,lean,w,shade,stalk=false){
      const ax=Math.cos(angle),az=Math.sin(angle),s0=p.length/3;
      for(let j=0;j<=3;j++){
        const t=j/3,f=lean*(t*.44+t*t*.56),l=stalk?w:w*(1-t**1.82);
        const py=root[1]+rise*(t+.125*Math.sin(t*Math.PI));
        const tw=.48*t,rx=az*Math.cos(tw)+ax*Math.sin(tw),rz=-ax*Math.cos(tw)+az*Math.sin(tw);
        for(const side of [-1,1]){
          p.push(root[0]+ax*f+side*rx*l,py,root[2]+az*f+side*rz*l);
          const lit=(.32+.72*smooth(py,.0,.59))*(side===1?.85:1);
          c.push(shade.r*lit,shade.g*lit,shade.b*lit);
        }
        if(j){const a=s0+2*j;i.push(a-2,a-1,a,a,a-1,a+1);}
      }
    }
    for(let j=0;j<(spikes?19:13);j++){
      const a=j*2.39996,r=.15*Math.sqrt(rand()),h=(.44+rand()*.56)*(1-.36*r/.15);
      const dry=rand()<.18,shade=new T.Color(dry?0x8e7441:rand()<.45?0x536028:0x73783d);
      const root=[r*Math.cos(a),-.070,r*Math.sin(a)];
      blade(root,a,h,.12+.52*r/.15,.012+.009*rand(),shade);
      if(spikes&&j<3){
        const sway=.11+rand()*.12,stem=.74+.40*rand();
        blade(root,a,stem,sway,.006,new T.Color(0x897641),true);
        blade([root[0]+Math.cos(a)*sway,stem-.070,root[2]+Math.sin(a)*sway],a,.13,.052,.019,new T.Color(0x9b754b),true);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(i);geo.computeVertexNormals();
    return geo;
  }
  const rush=clump(true),weed=clump(false);
  function instance(parent,name,geo,mat,points){
    if(!points.length)return;
    const obj=new T.InstancedMesh(geo,mat,points.length);obj.name=name;
    if(mat===reeds)obj.customDepthMaterial=reedDepth;
    for(const [i,[x,y,z,w,h,d,yaw,color]] of points.entries()){
      temp.position.set(x,y,z);temp.rotation.set(0,yaw,0);temp.scale.set(w,h,d);temp.updateMatrix();
      obj.setMatrixAt(i,temp.matrix);
      if(color!==undefined)obj.setColorAt(i,tint.set(color));
    }
    obj.computeBoundingSphere();obj.boundingSphere.radius+=.48;
    parent.add(obj);
  }
  for(const root of [monuments[0],monuments[2],extra[1]]){
    let water;root.traverse(o=>{if(o.userData.parkWater)water=o;});
    if(!water)continue;
    const pos=water.geometry.attributes.position,bank=water.geometry.attributes.bankDistance;
    let start=pos.count-1;
    while(start>0&&Math.abs(bank.getX(start-1))<.0001)--start;
    const list=[],sedges=[],centre=new T.Vector3().fromBufferAttribute(pos,0);
    const river=root===monuments[0],pond=root===monuments[2];
    for(let j=start;j<pos.count-1;j++){
      const x=pos.getX(j),z=pos.getZ(j),dist=Math.hypot(x-centre.x,z-centre.z);
      if(!dist||river&&Math.abs(x)>98||(!pond&&!river&&x<-4&&z>0))continue;
      const dx=(x-centre.x)/dist,dz=(z-centre.z)/dist;
      const patch=Math.sin(j*.32)+.58*Math.sin(j*1.9);
      const n=Math.ceil((river?12:6)*Math.max(.1,patch+.6));
      for(let r=0;r<n;r++){
        const b=rand()*(river?1.3:1.18)-.22,a=(rand()-.5)*(river?3:1.15),h=(.36+.73*rand())*(pond&&dz>.4?.62:1);
        const scale=.47+.48*rand();
        const y=b>.4?-.110:pos.getY(j)-.040;
        const point=[x+dx*b+dz*a,y,z+dz*b-dx*a,scale,h,scale,tau*rand(),rand()<.20?0xd2be9c:0xe0e7cb];
        (rand()<.25?list:sedges).push(point);
      }
    }
    instance(water.parent,'Cattails',rush,reeds,list);instance(water.parent,'Water sedge',weed,reeds,sedges);
  }
  const leaf=new T.BufferGeometry();
  leaf.setAttribute('position',new T.Float32BufferAttribute([0,.002,-.080,-.039,.005,-.012,.0,.013,-.009,.039,.006,-.012,0,.006,.077],3));
  leaf.setIndex([0,1,2,0,2,3,2,1,4,3,2,4]);leaf.computeVertexNormals();
  const wetLeaves=new T.MeshStandardMaterial({roughness:.39,side:T.DoubleSide});
  const iron=new T.MeshStandardMaterial({color:0x484644,roughness:.38,metalness:.52});
  const drain=new T.BoxGeometry(1,1,1);
  for(let begin=0;begin<route.length+80;begin+=88){
    const band=new T.Group();group.add(band);band.name='Margin '+begin;
    bands.push({o:band,at:begin+44});
    const tufts=[],leaves=[],ironwork=[];
    for(const side of [-1,1]){
      for(let j=0;j<165;j++){
        const s=begin+88*rand(),p=route.pose(s),gap=5.61+2.75*rand();
        if(corridor.yards.some(q=>q.s===side&&Math.abs(q.d-s)<34))continue;
        if(route.stops.some(st=>(st.side===side||st.side===0)&&Math.abs(st.distance-s)<(st.side?48:77)))continue;
        const x=p.x+p.rx*side*gap,z=p.z+p.rz*side*gap;
        const y=corridor.terrainHeightAt(s,side,gap)-.018;
        const w=.35+rand()*.64,h=.33+rand()*.41;
        tufts.push([x,y,z,w,h,w,rand()*tau]);
      }
      for(let j=0;j<14;j++){
        const centre=begin+rand()*88;
        if(window.ParkPlaceDetail.curbOpening?.(route,centre,side))continue;
        const pile=4+Math.floor(rand()*12);
        for(let n=0;n<pile;n++){
          const s=centre+(rand()-.5)*1.35,p=route.pose(s),gap=side*(4.22+.168*rand());
          const w=.44+rand()*.61;
          leaves.push([p.x+p.rx*gap,-.024+rand()*.004,p.z+p.rz*gap,w,w,w,tau*rand(),[0x90502e,0x67452b,0x927445,0x5d572a][n%4]]);
        }
      }
      for(let j=0;j<3;j++){
        const s=begin+11+j*29+side*4.2,p=route.pose(s),gap=4.297*side;
        if(window.ParkPlaceDetail.curbOpening?.(route,s,side))continue;
        const x=p.x+p.rx*gap,z=p.z+p.rz*gap;
        ironwork.push([x,-.026,z,.30,.032,.75,p.heading,0x393631]);
        for(let n=0;n<12;n++){
          const along=n*.058-.32;
          ironwork.push([x+p.dx*along,-.002,z+p.dz*along,.284,.019,.029,p.heading,0xb9b6ab]);
        }
      }
    }
    instance(band,'Wet margin stalks',weed,reeds,tufts);
    instance(band,'Leaves by the gutter',leaf,wetLeaves,leaves);
    instance(band,'Rain grates',drain,iron,ironwork);
  }
  return {group,update(d){for(const b of bands)b.o.visible=Math.abs(b.at-d)<116;}};
};
