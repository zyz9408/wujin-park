/* Kinematics and sound at the pool. All movement is evaluated against the decoded
   song's playback position, so pausing for the route book cannot desynchronise it. */
window.ParkPondChoir=function(T,group,score) {
  const tau=Math.PI*2,clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
  const smooth=(a,b,t)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q);};
  const dark=new T.MeshStandardMaterial({color:0x240f0f,roughness:1,side:T.DoubleSide});
  const cast=group.children.filter(a=>a.userData.characterKind==='pilgrim');
  const shared=new Map();
  function cached(g,build){if(!shared.has(g))shared.set(g,build());return shared.get(g);}
  // Split the carved mask precisely at its lip line. Upper rim and outer edge stay rigid.
  function lipJoint(front) {
    return cached(front,()=>{
      const P=Array.from(front.attributes.position.array),UV=Array.from(front.attributes.uv.array);
      const pos=front.attributes.position,lip=18,columns=41,row=lip*columns;
      const count=pos.count,faces=Array.from(front.index.array),jaw=[],slot=[],inside=[],move=[];
      const weight=x=>Math.max(0,1-(x/.032)**2);
      function addOffset(x,y,on){
        const flex=weight(x)*smooth(.044,.093,y)*on;
        jaw.push(0,-.022*flex,-.002*flex);
      }
      for(let j=0;j<count;j++)addOffset(pos.getX(j),pos.getY(j),Number(j<row));
      for(let i=0;i<columns;i++){
        const j=row+i,x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
        P.push(x,y,z);UV.push(UV[2*j],UV[2*j+1]);addOffset(x,y,1);
        slot.push(x,y+.001,z-.0008,x,y-.001,z-.0008);
        move.push(0,0,0,0,-.022*weight(x),-.002*weight(x));
        if(i>0){const e=i*2;inside.push(e-2,e-1,e,e-1,e+1,e);}
      }
      for(let i=0;i<lip*(columns-1)*6;i++)if(faces[i]>=row)faces[i]+=count-row;
      function geometry(p,indices,morph,uv) {
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(indices);g.computeVertexNormals();
        g.morphAttributes.position=[new T.Float32BufferAttribute(morph,3)];
        g.morphTargetsRelative=true;g.computeBoundingSphere();return g;
      }
      return [geometry(P,faces,jaw,UV),geometry(slot,inside,move)];
    });
  }
  function weighted(source,arm) {
    return cached(source,()=>{
      const g=source.clone(),p=g.attributes.position,n=p.count;
      const index=new Uint16Array(n*4),weight=new Float32Array(n*4);
      for(let j=0;j<n;j++){
        const x=Math.abs(p.getX(j)),y=p.getY(j);
        const wrist=arm?smooth(.28,.485,x):0;
        const spine=arm?1:smooth(.995,1.30,y);
        index.set([0,1,2,3],4*j);
        const elbow=arm?Math.sin(wrist*Math.PI)*.62:0;
        weight.set([(1-spine)*(1-wrist),spine*(1-wrist)*(1-elbow),wrist*(1-elbow),elbow],4*j);
      }
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(index,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4));
      return g;
    });
  }
  function install(actor,i){
    const head=actor.userData.head,root=head.parent;
    const upper=actor.getObjectByName('Top_tee'),arms=actor.getObjectByName('Skin_tee');
    const bones=Array.from({length:4},()=>new T.Bone());
    const [base,chest,palms,elbows]=bones;
    bones.forEach(b=>root.add(b));
    chest.add(head);
    const body=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));
    for(const old of [upper,arms]){
      const part=new T.SkinnedMesh(weighted(old.geometry,old===arms),old.material);
      part.name=old.name;part.bind(body,new T.Matrix4());part.frustumCulled=false;
      old.parent.add(part);old.removeFromParent();
    }
    const mask=head.getObjectByName('池畔金面');
    const [lips,opening]=lipJoint(mask.geometry);
    mask.geometry=lips;mask.updateMorphTargets();
    const mouth=new T.Mesh(opening,dark);mouth.name='面具唇隙';mask.add(mouth);
    // Dampen variation on the innermost six. Their fingertips share one motion.
    const offset=[.078,.040,.0,-.035,-.058,-.083][i]??(.31*Math.sin(i*1.79));
    return {actor,chest,palms,elbows,mask,mouth,offset};
  }
  const singers=cast.map(install);
  const pivot=new T.Vector3(0,1.01,-.018),delta=new T.Vector3();
  function envelope(t){
    const n=score.envelope.length,frame=((t*score.envelopeHz)%n+n)%n,i=Math.floor(frame);
    return T.MathUtils.lerp(score.envelope[i],score.envelope[(i+1)%n],frame-i)/255;
  }
  // Paper offering lamps in groups along the far side of the water. The same
  // emissive surfaces are seen by the normal and reflection cameras.
  const offerings=new T.Group();group.add(offerings);offerings.name='水灯';
  const timber=new T.MeshStandardMaterial({color:0x45281b,roughness:.83});
  const paper=new T.MeshBasicMaterial({color:new T.Color(4.3,1.74,.42),fog:false});
  const timberGeo=new T.BoxGeometry(1,1,1);
  const lamps=[];
  for(let i=0;i<28;i++){
    const k=i/27;
    const x=-15+29*k+Math.sin(3.1*i)*.39;
    const z=-5.6+5.7*Math.sin(k*4.9+.32)+Math.cos(i*1.49)*2.8;
    lamps.push({x,z,s:.76+.18*Math.sin(i*3.77)+.09*Math.cos(i*.32),a:i*2.102});
  }
  const caps=new T.InstancedMesh(timberGeo,timber,lamps.length*6);
  const shades=new T.InstancedMesh(timberGeo,paper,lamps.length);
  caps.name='浮灯木架';shades.name='透光灯纸';caps.frustumCulled=shades.frustumCulled=false;
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=96;
  const ctx=glowCanvas.getContext('2d'),fall=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [f,a]of [[0,.65],[.15,.34],[.33,.14],[.66,.036],[1,0]])fall.addColorStop(f,'rgba(255,150,60,'+a+')');
  ctx.fillStyle=fall;ctx.fillRect(0,0,96,96);
  const glowMap=new T.CanvasTexture(glowCanvas);glowMap.colorSpace=T.SRGBColorSpace;
  const halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:glowMap,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false
  }),lamps.length);
  halos.frustumCulled=false;halos.name='水灯薄雾';offerings.add(caps,shades,halos);
  const lamp=new T.Object3D(),piece=new T.Object3D(),matrix=new T.Matrix4(),tint=new T.Color();
  function lightWater(t){
    for(let i=0;i<lamps.length;i++){
      const {x,z,a,s}=lamps[i],ph=a+t*.88;
      lamp.position.set(x+.34*Math.sin(ph*.21),.039+.006*Math.sin(ph),z+.22*Math.cos(ph*.32));
      lamp.rotation.set(.037*Math.sin(ph),a+.22*Math.cos(ph*.51),.046*Math.sin(ph*.79));
      lamp.scale.setScalar(s);lamp.updateMatrix();
      function put(g,j,X,Y,Z,w,h,d){
        piece.position.set(X,Y,Z);piece.scale.set(w,h,d);piece.updateMatrix();
        g.setMatrixAt(j,matrix.multiplyMatrices(lamp.matrix,piece.matrix));
      }
      put(caps,6*i,0,.0,0,.47,.078,.47);put(caps,6*i+1,0,.48,0,.36,.034,.36);
      for(let n=0;n<4;n++)put(caps,6*i+2+n,n%2?.153:-.153,.25,n<2?.153:-.153,.021,.452,.021);
      put(shades,i,0,.25,0,.301,.43,.301);
      const lit=.83+.079*Math.sin(t*7.4+a)+.047*Math.sin(t*12.3-a*.85);
      shades.setColorAt(i,tint.setRGB(lit,lit*(.86+.12*Math.sin(a)),lit*.78));
      piece.position.set(lamp.position.x,lamp.position.y+.248*s,lamp.position.z+.03);
      piece.scale.setScalar(2.85*s);piece.updateMatrix();halos.setMatrixAt(i,piece.matrix);
    }
    for(const g of [caps,shades,halos])g.instanceMatrix.needsUpdate=true;
    shades.instanceColor.needsUpdate=true;
  }
  lightWater(0);
  function update(t,phase){
    if(!group.visible)return;
    lightWater(t);
    const sharedBeat=phase*tau/6.72;
    const lift=.043*(1.-Math.cos(sharedBeat-.86))+.028*Math.sin(sharedBeat*2.-.68);
    for(let i=0;i<singers.length;i++){
      const {actor,chest,palms,elbows,mask,mouth,offset}=singers[i];
      const u=(phase+score.duration+offset)%score.duration;
      const f=u%6.72;
      const chant=envelope(u),phrase=smooth(3.4,5.37,f)*(1.-smooth(5.37,6.68,f));
      const breath=.5+.5*Math.cos((f-.62)*tau/6.72);
      const bow=phrase*(Math.floor(u/6.72)===3?1.12:.83);
      const lean=.024*Math.sin(.47*t+i*.27)+.015*Math.sin(sharedBeat);
      chest.rotation.set(.226*bow-.047*breath,.024*Math.sin(.58*t+i),lean,'YXZ');
      chest.position.copy(pivot).sub(delta.copy(pivot).applyQuaternion(chest.quaternion));
      chest.position.y+=.014*breath+.007*chant;
      palms.position.set(.015*Math.sin(t*.48),lift,.056*bow+.026*breath);
      elbows.position.set(.012*Math.cos(i+t*.41),lift*.59,.112*bow+.057*breath);
      actor.userData.lookAtLocal(.088*Math.sin(sharedBeat*.5+offset*2.3)+.047*Math.sin(i*1.417),
        .33*bow-.155*breath-.050*chant+.025*Math.sin(i*1.87+t*2));
      mask.morphTargetInfluences[0]=mouth.morphTargetInfluences[0]=clamp(chant*1.20);
    }
  }
  const center=new T.Vector3(),other=new T.Vector3();
  function bearing(listener) {
    // Actual midpoint of the front row in listener space, including turns in the road.
    singers[2].actor.getWorldPosition(center);
    singers[3].actor.getWorldPosition(other);
    listener.worldToLocal(center.lerp(other,.5));
    return center.x/Math.max(.1,center.length());
  }
  return {update,singers,offerings,bearing};
};
