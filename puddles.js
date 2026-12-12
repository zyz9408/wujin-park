/* Shallow standing water in wheel ruts and forecourts. A fall, its splash and its waves use the same impact clock. */
window.ParkPuddles=function(T,renderer,scene,route,corridor,streetLife) {
  const group=new T.Group();group.name='Rain-filled depressions';scene.add(group);
  const blocks=new Map(),patches=[],pose=route.pose;
  let seed=219784;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const coarse=matchMedia('(pointer:coarse)').matches&&innerWidth<960;
  const hdr=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
  const mirrorTarget=new T.WebGLRenderTarget(8,8,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true});
  mirrorTarget.texture.generateMipmaps=true;mirrorTarget.texture.colorSpace=hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace;
  mirrorTarget.depthTexture=new T.DepthTexture(8,8,T.UnsignedIntType);
  const mirror=new T.PerspectiveCamera();mirror.userData.parkWaterReflection=true;
  const projection=new T.Matrix4(),unproject=new T.Matrix4(),bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const time={value:0},gain={value:0};
  const rainClock=`
    uniform float t;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    const float spacing=.62;
    void impactClock(vec2 id,float seed,out float epoch,out float age,out float period){
      vec2 k=id+vec2(seed,seed*.617);period=.88+hash(k+7.3)*1.32;
      float clock=(t+hash(k)*5.1)/period;epoch=floor(clock);age=fract(clock)*period;}
    vec2 impactPoint(vec2 id,float epoch,float seed){vec2 k=id+vec2(seed+epoch*3.17,seed*.43-epoch*5.21);
      return (id+.14+.72*vec2(hash(k+1.7),hash(k+15.8)))*spacing;}
  `;
  const material=new T.ShaderMaterial({
    uniforms:{t:time,reflected:{value:mirrorTarget.texture},mirrorDepth:{value:mirrorTarget.depthTexture},mirrorInverse:{value:unproject},captureVP:{value:projection},captureLevel:{value:0},reflectionGain:gain,
      pixel:{value:new T.Vector2(.001,.001)},sunDirection:{value:new T.Vector3(-115,84,90).normalize()}},
    transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:-2,
    vertexShader:`attribute vec2 metric;attribute vec4 poolInfo;attribute vec2 axes;
      varying vec3 wp;varying vec2 loc,angle;varying vec4 pool;
      void main(){wp=position;loc=metric;pool=poolInfo;angle=axes;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 wp;varying vec2 loc,angle;varying vec4 pool;
      uniform sampler2D reflected,mirrorDepth;uniform mat4 captureVP,mirrorInverse;uniform vec2 pixel;uniform vec3 sunDirection;
      uniform float captureLevel,reflectionGain;
      ${rainClock}
      void main(){
        float radial=pool.x,seed=pool.y;if(radial>1.){float a=.15*(1.-smoothstep(1.,1.085,radial));
          gl_FragColor=vec4(.017,.023,.023,a);
          #include <colorspace_fragment>
          return;}
        vec2 cell=floor(loc/spacing),slope=vec2(0.);float crests=0.,impactSheen=0.;
        float footprint=max(max(fwidth(loc.x),fwidth(loc.y)),.001);
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 id=cell+vec2(float(i),float(j));float age,period,epoch;impactClock(id,seed,epoch,age,period);
          if(age>.90)continue;
          vec2 diff=loc-impactPoint(id,epoch,seed);float r=length(diff),delta=r-age*.54;
          float width=.044+.030*age;float env=exp(-delta*delta/(width*width));
          float life=smoothstep(.008,.063,age)*(1.-smoothstep(.40,.90,age));
          float w=env*life*(1.-smoothstep(.035,.12,footprint));float phase=delta*115.;
          slope+=diff/max(r,.008)*(cos(phase)*.092*w);
          crests+=sin(phase)*w;
          float firstCrown=(r-(.014+.19*age))/.012;
          impactSheen+=exp(-firstCrown*firstCrown)*(1.-smoothstep(.025,.145,age))*(1.-smoothstep(.020,.080,footprint));
        }
        vec2 worldSlope=vec2(angle.x*slope.x+angle.y*slope.y,-angle.y*slope.x+angle.x*slope.y);
        vec3 n=normalize(vec3(-worldSlope.x,1.,-worldSlope.y)),eye=normalize(cameraPosition-wp);
        float cosV=clamp(dot(n,eye),.012,1.),f=.0204+.9796*pow(1.-cosV,5.);
        vec4 projected=captureVP*vec4(wp+vec3(0.,2.*(captureLevel-wp.y),0.),1.);
        vec2 uv=projected.xy/max(.001,projected.w);
        float sampleZ=texture2D(mirrorDepth,clamp(uv,.002,.998)).r;
        vec4 hit=mirrorInverse*vec4(uv*2.-1.,sampleZ*2.-1.,1.);
        vec3 flatRay=reflect(-eye,vec3(0.,1.,0.)),waterPoint=wp+vec3(0.,2.*(captureLevel-wp.y),0.);
        float reflectedPath=sampleZ>.9999?26.:clamp(length(hit.xyz/max(.00001,hit.w)-waterPoint),.25,26.);
        vec4 flatSample=captureVP*vec4(waterPoint+flatRay*reflectedPath,1.);
        vec4 bentSample=captureVP*vec4(waterPoint+reflect(-eye,n)*reflectedPath,1.);
        uv+=clamp(bentSample.xy/max(.001,bentSample.w)-flatSample.xy/max(.001,flatSample.w),vec2(-.026),vec2(.026));
        float frameEdge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
        vec3 fallback=mix(vec3(.075,.101,.114),vec3(.22,.265,.282),smoothstep(.0,.60,reflect(-eye,n).y));
        float rough=.085+.29*smoothstep(.68,.99,radial);vec2 blur=pixel*(.35+rough*3.);
        vec3 c=texture2D(reflected,clamp(uv,.002,.998)).rgb*.54;
        c+=(texture2D(reflected,clamp(uv+blur,.002,.998)).rgb+texture2D(reflected,clamp(uv-blur,.002,.998)).rgb)*.23;
        c=mix(fallback,c,reflectionGain*smoothstep(.0,.037,frameEdge));
        float H=max(dot(n,normalize(sunDirection+eye)),0.);
        c+=vec3(.94,.70,.44)*pow(H,105.)*(1.+.25*crests);
        c*=1.+1.1*dot(worldSlope,sunDirection.xz);
        c+=vec3(.023,.027,.027)*max(0.,crests)*(.27+.73*f);
        float depth=pool.z*(1.-smoothstep(.48,1.,radial));float pass=exp(-18.*depth/max(.19,cosV));
        float reflective=f+(1.-f)*(.165+.105*(1.-smoothstep(.39,.93,radial)));
        float a=reflective+(1.-reflective)*(1.-pass);
        vec3 scatter=vec3(.012,.019,.019);
        vec3 radiance=(reflective*c+(1.-reflective)*(1.-pass)*scatter+vec3(.083,.097,.103)*impactSheen)/max(.001,a);
        float edge=(1.-smoothstep(.966,1.,radial));
        gl_FragColor=vec4(radiance,edge*a);
        #include <colorspace_fragment>
      }`
  });
  const splashes=new T.ShaderMaterial({uniforms:{t:time},transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 basin,extent;attribute vec3 impactCell;varying float alpha;
      ${rainClock}
      void main(){
        vec2 id=impactCell.xy;float branch=impactCell.z,tip=position.x;float epoch,age,period;impactClock(id,basin.w,epoch,age,period);
        vec2 pos;float lift;
        if(branch<.0){
          float remain=period-age;pos=impactPoint(id,epoch+1.,basin.w);
          alpha=remain<.17?.20:0.;lift=remain*7.4+tip*.10;pos+=vec2(-.41,.17)*(remain+tip*.014);
        }else{
          pos=impactPoint(id,epoch,basin.w);float an=branch*2.10+hash(id+epoch)*6.2832;
          vec2 dir=vec2(cos(an),sin(an));float speed=.47+.28*hash(id+branch);
          alpha=(1.-smoothstep(.045,.125,age))*.62;
          lift=max(0.,(.96+.21*branch)*age-8.4*age*age)+tip*.009;
          pos+=dir*(speed*age+tip*.010);}
        alpha*=1.-smoothstep(.81,.94,length(pos/extent.xy));
        vec2 xz=basin.xz+vec2(extent.z*pos.x+extent.w*pos.y,-extent.w*pos.x+extent.z*pos.y);
        vec3 wp=vec3(xz.x,basin.y+lift+.005,xz.y);alpha*=1.-smoothstep(16.,40.,distance(cameraPosition,wp));
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:`varying float alpha;void main(){if(alpha<.005)discard;gl_FragColor=vec4(.65,.76,.76,alpha);
      #include <colorspace_fragment>
    }`});
  function block(d){
    const k=Math.floor(d/110);
    if(!blocks.has(k))blocks.set(k,{d:(k+.5)*110,p:[],metric:[],info:[],axes:[],idx:[],drop:[],basin:[],extent:[],id:[]});
    return blocks.get(k);
  }
  function add(d,side,offset,rx,rz,height,kind){
    const p=pose(d),x=p.x+p.rx*side*offset,z=p.z+p.rz*side*offset,phi=p.heading+(random()-.5)*.30,c=Math.cos(phi),s=Math.sin(phi);
    const b=block(d),salt=13+Math.floor(random()*1179),depth=(kind==='店前'?.038:.013)+random()*.028,phase=random()*6.283;
    patches.push({kind,d,x,y:height,z,rx,rz,area:Math.PI*rx*rz});
    const rings=[0,.48,.79,.944,1.,1.085],segments=42,start=b.p.length/3;
    for(const r of rings)for(let i=0;i<=segments;i++){
      const a=i/segments*Math.PI*2;
      const outline=1+.081*Math.sin(a*3+phase)+.091*Math.cos(a*5-phase)+.047*Math.sin(a*9+phase*.51)+.024*Math.sin(a*17);
      const mx=r*outline*rx*Math.cos(a),mz=r*outline*rz*Math.sin(a);
      b.p.push(x+c*mx+s*mz,height,z-s*mx+c*mz);b.metric.push(mx,mz);b.info.push(r,salt,depth,1);b.axes.push(c,s);
    }
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
      const a=start+j*(segments+1)+i;b.idx.push(a,a+1,a+segments+1,a+1,a+segments+2,a+segments+1);
    }
    for(let u=Math.floor(-rx/.62);u<=Math.ceil(rx/.62);u++)for(let w=Math.floor(-rz/.62);w<=Math.ceil(rz/.62);w++){
      if(Math.hypot((u+.5)*.62/rx,(w+.5)*.62/rz)>1.18)continue;
      for(let k=-1;k<3;k++)for(const tip of [0,1]){b.drop.push(tip,0,0);b.basin.push(x,height,z,salt);b.extent.push(rx,rz,c,s);b.id.push(u,w,k);}
    }
  }
  for(let d=17;d<route.length+115;d+=29+random()*39){
    const s=random()>.5?1:-1;
    add(d,s,2.45+random()*.82,.39+random()*.47,1.05+random()*2.15,.049,'车辙');
  }
  for(const q of corridor.yards){
    const d=q.d-5.3,l=6.75;
    const {rx,rz}=streetLife.basinShape(q);add(d,q.s,l,rx,rz,streetLife.puddleLevel(q),'店前');
  }
  for(const [i,lat] of [[0,3.35],[2,2.94],[4,3.06],[5,3.12],[7,3.23],[9,2.95]]) {
    const st=route.stops[i];add(st.distance-5.4,st.side||1,lat,.60,2.85,.050,'雨水口');
  }
  add(route.stops[0].distance-2.5,1,9.07,.93,2.75,.011,'河岸候车处');
  for(const b of blocks.values()){
    const geo=new T.BufferGeometry(),drops=new T.BufferGeometry();
    for(const [key,list,n] of [['position',b.p,3],['metric',b.metric,2],['poolInfo',b.info,4],['axes',b.axes,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(list,n));
    geo.setIndex(b.idx);geo.computeBoundingSphere();
    b.sheet=new T.Mesh(geo,material);b.sheet.renderOrder=3;b.sheet.name='Shallow surface';group.add(b.sheet);
    for(const [key,list,n] of [['position',b.drop,3],['basin',b.basin,4],['extent',b.extent,4],['impactCell',b.id,3]])
      drops.setAttribute(key,new T.Float32BufferAttribute(list,n));
    drops.boundingSphere=geo.boundingSphere.clone();drops.boundingSphere.radius+=2;
    b.fall=new T.LineSegments(drops,splashes);b.fall.renderOrder=4;group.add(b.fall);
    for(const key of ['p','metric','info','axes','idx','drop','basin','extent','id'])delete b[key];
  }
  const at=new T.Vector3(),screenPos=new T.Vector3(),eye=new T.Vector3(),ray=new T.Vector3(),up=new T.Vector3(),normal=new T.Vector3(0,1,0);
  const clipPlane=new T.Plane(),clipVec=new T.Vector4(),qclip=new T.Vector4(),sz=new T.Vector2();
  let previous=-1,activeHeight=-99;
  function capture(camera,t,d){
    camera.getWorldPosition(eye);let best=null,score=0;
    for(const p of patches){
      if(Math.abs(p.d-d)>98)continue;
      at.set(p.x,p.y,p.z);screenPos.copy(at).project(camera);
      if(screenPos.z<0||screenPos.z>1||Math.abs(screenPos.x)>1.48||Math.abs(screenPos.y)>1.48)continue;
      const value=p.area/Math.max(1,at.distanceToSquared(eye));if(value>score){score=value;best=p;}
    }
    // Wet asphalt can see the far side of the street even when the framed shot
    // contains no large puddle. Capture some overscan for rays that leave the view.
    let visible=!!best;
    if(!visible){
      const p=pose(d);
      for(const along of [-38,-14,-6,-2,2,6,14,38]){
        for(const lat of [-3.66,0,3.66]){
          screenPos.set(p.x+along*p.dx+lat*p.rx,.035,p.z+along*p.dz+lat*p.rz).project(camera);
          if(screenPos.z>0&&screenPos.z<1&&Math.abs(screenPos.x)<1.22&&Math.abs(screenPos.y)<1.16){visible=true;break;}
        }
        if(visible)break;
      }
    }
    if(!visible){gain.value=0;return;}
    // Where a forecourt is raised, use its own waterline. A clip below
    // the shop paving would mirror the underside of the slab into the pool.
    const plane=best?.y??.035;
    if(gain.value>0&&previous<=t&&t-previous<(coarse?.060:.030)&&Math.abs(plane-activeHeight)<.03)return;
    previous=t;activeHeight=plane;
    renderer.getDrawingBufferSize(sz);const ratio=Math.min(coarse?.56:.78,(coarse?740:1280)/sz.x);
    const w=Math.max(16,Math.round(sz.x*ratio)),h=Math.max(16,Math.round(sz.y*ratio));mirrorTarget.setSize(w,h);
    material.uniforms.pixel.value.set(1/w,1/h);material.uniforms.captureLevel.value=activeHeight;
    camera.getWorldDirection(ray);mirror.position.copy(eye);mirror.position.y=2*activeHeight-eye.y;
    up.set(0,1,0).transformDirection(camera.matrixWorld).reflect(normal);mirror.up.copy(up);
    mirror.lookAt(at.copy(mirror.position).add(ray.reflect(normal)));mirror.near=camera.near;mirror.far=camera.far;
    mirror.layers.mask=camera.layers.mask;mirror.updateMatrixWorld();mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrix.elements[0]*=.88;mirror.projectionMatrix.elements[5]*=.88;
    projection.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    clipPlane.set(normal,-activeHeight-.010).applyMatrix4(mirror.matrixWorldInverse);
    clipVec.set(clipPlane.normal.x,clipPlane.normal.y,clipPlane.normal.z,clipPlane.constant);
    const m=mirror.projectionMatrix.elements;
    qclip.set((Math.sign(clipVec.x)+m[8])/m[0],(Math.sign(clipVec.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    clipVec.multiplyScalar(2/clipVec.dot(qclip));m[2]=clipVec.x;m[6]=clipVec.y;m[10]=clipVec.z+1;m[14]=clipVec.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    unproject.multiplyMatrices(mirror.matrixWorld,mirror.projectionMatrixInverse);
    const saved=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    const xr=renderer.xr.enabled,shadow=renderer.shadowMap.needsUpdate;
    group.visible=false;renderer.xr.enabled=false;renderer.shadowMap.needsUpdate=false;
    try{renderer.setRenderTarget(mirrorTarget);renderer.clear();renderer.render(scene,mirror);gain.value=1;}
    finally{renderer.setRenderTarget(saved,face,level);renderer.xr.enabled=xr;renderer.shadowMap.needsUpdate=shadow;group.visible=true;}
  }
  return {group,patches,material,capture,
    attachMask(maskScene){
      const black=new T.MeshBasicMaterial({color:0x000000,depthTest:false,depthWrite:false,side:T.DoubleSide});
      for(const b of blocks.values()){b.mask=new T.Mesh(b.sheet.geometry,black);b.mask.renderOrder=3;maskScene.add(b.mask);}
    },
    update(t,d){time.value=t;for(const b of blocks.values()){const visible=Math.abs(b.d-d)<157;b.sheet.visible=b.fall.visible=visible;if(b.mask)b.mask.visible=visible;}}
  };
};
