/* Metric bathymetry, clipped scene reflection and transmitted light for the three park waters. */
(() => {
  'use strict';
  const profiles={
    river:{depth:5.8,shelf:6.4,long:.036,slope:.124,rough:.125,rain:.64,tint:0x475b58,absorb:[.53,.34,.31],wet:1.30,extent:228},
    pond:{depth:2.85,shelf:3.45,long:.010,slope:.057,rough:.068,rain:.80,tint:0x344d40,absorb:[.79,.45,.57],wet:.48,extent:86},
    ferry:{depth:4.6,shelf:4.5,long:.023,slope:.092,rough:.098,rain:.72,tint:0x3e554b,absorb:[.63,.38,.42],wet:.68,extent:115}
  };
  const imageSets=new WeakMap(), targetSets=new WeakMap(), bodies=new WeakMap();
  const tau=Math.PI*2;

  function textures(T){
    if(imageSets.has(T))return imageSets.get(T);
    const loader=new T.TextureLoader();
    function load(url,srgb){const t=loader.load('assets/water/'+url);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=6;t.minFilter=T.LinearMipmapLinearFilter;return t;}
    const maps={slope:load('spectrum.png',false),soil:load('bed.webp',true)};
    imageSets.set(T,maps);return maps;
  }

  const waveFunctions=`
    uniform float t,amplitude;
    float waveLift(vec2 p,float k){
      return amplitude*k*(.67*sin(dot(p,vec2(.57,.32))-t*.93+.58*sin(dot(p,vec2(.10,-.115))))+.34*sin(dot(p,vec2(-.26,.86))-t*1.18+.43*sin(dot(p,vec2(.092,.145)))));
    }
    vec2 longGradient(vec2 p,float k){
      float a=dot(p,vec2(.57,.32))-t*.93+.58*sin(dot(p,vec2(.10,-.115)));
      float b=dot(p,vec2(-.26,.86))-t*1.18+.43*sin(dot(p,vec2(.092,.145)));
      return amplitude*k*(.67*cos(a)*(vec2(.57,.32)+.58*cos(dot(p,vec2(.10,-.115)))*vec2(.10,-.115))+.34*cos(b)*(vec2(-.26,.86)+.43*cos(dot(p,vec2(.092,.145)))*vec2(.092,.145)));
    }`;
  const vertex=`
    attribute float bankDistance;attribute float waterDepth;
    uniform mat4 mirrorVP,throughVP;varying vec3 wp,localP;varying float bank,depth;
    ${waveFunctions}
    #include <fog_pars_vertex>
    void main(){vec3 world=(modelMatrix*vec4(position,1.)).xyz;bank=bankDistance;depth=waterDepth;localP=position;
      world.y+=waveLift(world.xz,smoothstep(.10,1.7,bank));wp=world;
      vec4 mvPosition=viewMatrix*vec4(world,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`;
  const fragment=`
    varying vec3 wp,localP;varying float bank,depth;
    uniform sampler2D slopes,soil,mirrorColor,mirrorDepth,throughColor,throughDepth;
    uniform mat4 mirrorVP,throughVP,mirrorInverse,throughInverse,bellInverse,worldToWater;
    uniform vec3 absorption,waterTint,horizon,sunDir,sunEnergy;uniform vec2 mirrorTexel;
    uniform float opticalReady,depthMaps,reflectionGain,transmissionGain,slopeGain,roughness,rain,profile,level,hasBell;
    ${waveFunctions}
    #include <fog_pars_fragment>
    float sat(float x){return clamp(x,0.,1.);}
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    vec2 screenAt(mat4 vp,vec3 point){vec4 h=vp*vec4(point,1.);return .5+.5*h.xy/max(.0001,h.w);}
    vec3 positionAt(mat4 inverseVP,vec2 uv,float z){vec4 h=inverseVP*vec4(uv*2.-1.,z*2.-1.,1.);return h.xyz/(abs(h.w)>.000001?h.w:.000001);}
    float inFrame(vec2 uv){return smoothstep(0.,.027,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));}
    vec3 drops(vec2 p,float footprint){
      if(footprint>.19)return vec3(0.);vec2 grid=p*1.32,cell=floor(grid),slope=vec2(0.);float glints=0.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 tile=cell+vec2(float(i),float(j));float seed=hash(tile+72.13);float clock=t*(.54+.50*seed)+hash(tile-7.28);float age=fract(clock);vec2 ev=tile+vec2(floor(clock)*19.39,7.73);
        vec2 delta=(grid-tile-vec2(.12+.76*hash(ev+.17),.12+.76*hash(ev+23.3)))/1.32;
        float heavy=smoothstep(.72,.98,hash(ev+vec2(63.7,51.8)));float dist=length(delta)+.0001,rad=.017+age*(.27+.16*seed+.29*heavy);float behind=rad-dist;
        float packet=smoothstep(-.023-.012*heavy,.007,behind)*(1.-smoothstep(.015,.094+.075*heavy,behind));float life=(1.-smoothstep(.47,.97,age))*smoothstep(0.,.072,age);
        float filterWidth=1.-smoothstep(.032+.032*heavy,.099+.088*heavy,footprint);float wave=cos(behind*mix(161.,83.,heavy)+.2)*packet*life*filterWidth*(1.+.44*heavy);slope+=delta/dist*wave;
        glints+=max(0.,wave)*life+exp(-dist*dist*3900.-age*16.)*filterWidth;
      }
      return vec3(slope,glints)*rain;
    }
    float bellLine(vec3 world){if(hasBell<.5)return 20.;vec3 b=(bellInverse*vec4(world,1.)).xyz;
      float radius=mix(5.87,6.05,smoothstep(0.,.42,b.y))-smoothstep(.42,1.5,b.y)*.57-smoothstep(1.5,3.25,b.y)*.26;
      return length(vec2(abs(length(b.xz)-radius),max(0.,-b.y-.015)))*1.34;}
    void main(){
      vec2 p=wp.xz;vec3 eye=normalize(cameraPosition-wp);vec2 fw=dFdx(p),fh=dFdy(p);
      float fp=max(length(fw),length(fh)),rainFootprint=sqrt(abs(fw.x*fh.y-fw.y*fh.x));float near=smoothstep(.11,1.5,bank);float gust=.73+.37*noise(p*.080+vec2(t*.027,-t*.011));
      mat2 turn=mat2(.798,.603,-.603,.798),twist=mat2(.47,-.883,.883,.47);vec2 phase=vec2(t*.021,-t*.014);
      vec2 g1=(texture2D(slopes,p/12.4+phase*.70).rg*2.-1.);
      vec2 g2=(texture2D(slopes,turn*p/6.2-phase).ba*2.-1.);g2=vec2(.798*g2.x+.603*g2.y,-.603*g2.x+.798*g2.y);
      vec2 fine=(texture2D(slopes,twist*p/2.28+phase*1.42).rg*2.-1.);fine=vec2(.47*fine.x-.883*fine.y,.883*fine.x+.47*fine.y);
      float capillary=1.-smoothstep(.05,.49,fp);vec3 impact=drops(p+vec2(12.1,-5.5),rainFootprint);
      vec2 grad=longGradient(p,near)+slopeGain*gust*(g1+g2*.61+fine*.43*capillary)*mix(.51,1.,near)+impact.xy*.064;
      float contact=bellLine(wp);float lee=exp(-contact*.53);grad+=hasBell*lee*.024*vec2(sin(30.*contact-2.5*t),cos(15.*contact-t));
      // Unresolved grazing facets contribute to the lobe's roughness; clamping
      // their normal variance also avoids folding a reflected ray under the horizon.
      float visibleSlope=.023+.57*max(0.,eye.y);grad*=min(1.,visibleSlope/max(.0001,length(grad)));
      vec3 N=normalize(vec3(-grad.x,1.,-grad.y));float nv=max(.025,dot(N,eye));float fresnel=.02037+.97963*pow(1.-nv,5.);
      vec2 mi=screenAt(mirrorVP,wp),tu=screenAt(throughVP,wp);float have=opticalReady;
      float mDepth=texture2D(mirrorDepth,clamp(mi,0.,1.)).r;float mValid=depthMaps*step(mDepth,.99996)*inFrame(mi);
      float hitDist=mix(130.,clamp(distance(wp,positionAt(mirrorInverse,mi,mDepth)),.9,170.),mValid);
      vec3 reflectedRay=reflect(-eye,N);reflectedRay.y=max(.010,reflectedRay.y);vec2 shifted=screenAt(mirrorVP,wp+reflectedRay*hitDist);
      vec2 mirrored=mix(mi,shifted,inFrame(shifted));mirrored=clamp(mirrored,mirrorTexel,1.-mirrorTexel);
      float blur=clamp(.48+roughness*8.7+length(grad)*4.+min(fp,1.)*.85+(1.-smoothstep(.03,.24,eye.y))*1.15,.5,4.1);vec2 px=mirrorTexel*blur;
      vec3 spec=texture2D(mirrorColor,mirrored).rgb*.42;
      spec+=(texture2D(mirrorColor,mirrored+px*vec2(.89,.46)).rgb+texture2D(mirrorColor,mirrored+px*vec2(-.46,.89)).rgb+texture2D(mirrorColor,mirrored+px*vec2(-.89,-.46)).rgb+texture2D(mirrorColor,mirrored+px*vec2(.46,-.89)).rgb)*.145;
      spec=mix(horizon,spec,have*reflectionGain);
      vec3 refracted=refract(-eye,N,1./1.333);float rcos=max(.33,-refracted.y);float bentLength=depth/rcos;
      vec3 bedHit=wp+refracted*bentLength;vec2 bent=screenAt(throughVP,bedHit);float inside=inFrame(bent);
      float zTex=texture2D(throughDepth,clamp(bent,0.,1.)).r;float covered=texture2D(throughColor,clamp(bent,0.,1.)).a;float got=have*depthMaps*inside*step(zTex,.99996)*covered;
      vec3 under=positionAt(throughInverse,bent,zTex);float realDepth=clamp(wp.y-under.y,.014,depth+min(.26,.15*depth));float correction=got*smoothstep(-.015,.045,wp.y-under.y);
      bentLength=mix(bentLength,realDepth/rcos,correction);bedHit=wp+refracted*bentLength;bent=screenAt(throughVP,bedHit);
      vec2 bentGround=(worldToWater*vec4(bedHit,1.)).xz;vec3 substrate=texture2D(soil,bentGround*.66).rgb*vec3(.54,.58,.50);
      vec4 captured=texture2D(throughColor,clamp(bent,.0002,.9998));vec3 visibleBed=mix(substrate,captured.rgb,have*transmissionGain*inFrame(bent)*captured.a);
      float sediment=.88+.19*noise(localP.xz*.15);vec3 trans=exp(-absorption*bentLength*sediment);
      vec3 volume=visibleBed*trans+waterTint*(1.-trans)*(.87+.13*max(0.,dot(N,sunDir)));
      vec3 H=normalize(eye+sunDir);float nh=max(.001,dot(N,H)),nl=max(.001,dot(N,sunDir)),vh=max(.001,dot(eye,H));float alpha=.115+roughness+min(.09,fp*.055);float a2=alpha*alpha;
      float den=nh*nh*(a2-1.)+1.;float D=a2/(3.14159*den*den+.00001);float k=.5*alpha;float V=1./(4.*(nv*(1.-k)+k)*(nl*(1.-k)+k));float F=.02037+.97963*pow(1.-vh,5.);
      vec3 sun=sunEnergy*min(.33,D*V*F*nl)*(.58+.19*gust);vec3 c=mix(volume,spec,fresnel)+sun;
      float wetline=exp(-max(0.,bank)*3.3);float bubbles=noise(p*3.9+vec2(t*.043,0.))*noise(p*16.-t*.028);float foam=smoothstep(.31,.62,bubbles)*(wetline*.24+exp(-contact*3.8)*.23);
      c=mix(c,vec3(.32,.35,.29),foam);c+=impact.z*.0016*capillary;
      gl_FragColor=vec4(max(vec3(0),c),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  function triangleMesh(T,positions,uvs,indices,extras={}){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);
    for(const [name,[values,size]] of Object.entries(extras))g.setAttribute(name,new T.Float32BufferAttribute(values,size));g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  function basins(T,opt,cfg,maps){
    const n=opt.profile==='river'?208:144,m=opt.profile==='river'?59:37;
    const edge=[];for(let i=0;i<n;i++){const a=tau*i/n;const e=opt.outline(a);edge.push({x:e[0],z:e[1]});}
    const p=[],b=[],uv=[],idx=[],banks=[],depths=[];const ringP=[],ringUV=[],ringIdx=[],wet=[];
    for(let i=0;i<n;i++){
      const e=edge[i],prev=edge[(i+n-1)%n],next=edge[(i+1)%n];let nx=next.z-prev.z,nz=prev.x-next.x;const l=Math.hypot(nx,nz);nx/=l;nz/=l;e.nx=nx;e.nz=nz;e.across=Math.max(1,(e.x-opt.x)*nx+(e.z-opt.z)*nz);
    }
    for(let j=0;j<=m;j++){const r=1-(1-j/m)**1.38;
      for(let i=0;i<=n;i++){const e=edge[i%n],x=opt.x+(e.x-opt.x)*r,z=opt.z+(e.z-opt.z)*r,bank=(1-r)*e.across;
        const variation=.88+.13*Math.sin(x*.15+z*.12)+.065*Math.cos(x*.37-z*.14),dep=.022+cfg.depth*(1-Math.exp(-bank/cfg.shelf))*variation;
        p.push(x,opt.y,z);b.push(x,opt.y-dep,z);uv.push(x*.66,z*.66);banks.push(bank);depths.push(dep);
        if(j<m&&i<n){const k=j*(n+1)+i,q=k+n+1;idx.push(k,k+1,q,k+1,q+1,q);}
      }
    }
    for(let j=0;j<6;j++)for(let i=0;i<=n;i++){const e=edge[i%n],angle=i/n*tau;const width=cfg.wet*(.86+.19*Math.sin(7*angle+1.2)+.08*Math.cos(23*angle));const offsets=[-.40,-.10,.008,.25,.67,1.0],heights=[-.071,-.023,.009,.027,.005,-.119-opt.y];const radial=width*offsets[j];const x=e.x+e.nx*radial,z=e.z+e.nz*radial;ringP.push(x,opt.y+heights[j],z);ringUV.push(x*.69,z*.69);wet.push(j/5);if(i<n&&j<5){const k=j*(n+1)+i,q=k+n+1;ringIdx.push(k,k+1,q,k+1,q+1,q);}}
    const surface=triangleMesh(T,p,uv,idx,{bankDistance:[banks,1],waterDepth:[depths,1]});const bedGeometry=triangleMesh(T,b,uv,idx);
    // Irradiance at the sediment is attenuated in the water shader, once. Both
    // the captured bottom and an off-screen bent ray sample this same material.
    const bed=new T.Mesh(bedGeometry,new T.MeshBasicMaterial({map:maps.soil,color:new T.Color().setRGB(.54,.58,.50),fog:false,side:T.DoubleSide}));bed.visible=false;bed.userData.parkWaterPart=true;
    const bankGeometry=triangleMesh(T,ringP,ringUV,ringIdx,{shoreMix:[wet,1]});const bankMaterial=new T.ShaderMaterial({uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{soil:{value:null}}]),fog:true,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`attribute float shoreMix;varying float edgeMix;varying vec2 tuv;
        #include <fog_pars_vertex>
        void main(){edgeMix=shoreMix;tuv=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader:`uniform sampler2D soil;varying float edgeMix;varying vec2 tuv;
        #include <fog_pars_fragment>
        void main(){vec3 gravel=texture2D(soil,tuv).rgb;float dry=smoothstep(.44,.95,edgeMix);vec3 damp=gravel*vec3(.51,.57,.53)+vec3(.011,.016,.014);vec3 col=mix(damp,gravel*.86,dry);float alpha=(1.-smoothstep(.65,1.,edgeMix))*.98;gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        }`});bankMaterial.uniforms.soil.value=maps.soil;const shore=new T.Mesh(bankGeometry,bankMaterial);shore.renderOrder=.44;shore.userData.parkWaterPart=true;
    return {surface,bed,shore,edge};
  }

  function renderTargets(T,renderer,width,height){
    let bundle=targetSets.get(renderer);
    if(!bundle){const hdr=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');const hasDepth=renderer.capabilities.isWebGL2||renderer.extensions.has('WEBGL_depth_texture');
      function target(){const rt=new T.WebGLRenderTarget(4,4,{type:hdr?T.HalfFloatType:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});rt.texture.colorSpace=T.LinearSRGBColorSpace;if(hasDepth)rt.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);return rt;}
      bundle={mirror:target(),through:target(),hasDepth,hdr,owner:null};targetSets.set(renderer,bundle);
    }
    const guard=1.085,f=Math.min(guard,1920/Math.max(width,height),Math.sqrt(2160000/(width*height)));const w=Math.max(4,Math.round(width*f)),h=Math.max(4,Math.round(height*f));
    if(bundle.mirror.width!==w||bundle.mirror.height!==h){bundle.mirror.setSize(w,h);bundle.through.setSize(Math.max(4,Math.round(w*.68)),Math.max(4,Math.round(h*.68)));bundle.owner=null;}
    return bundle;
  }
  function clippedCamera(T,main,result,level,reflect){
    result.near=main.near;result.far=main.far;result.fov=main.fov;result.aspect=main.aspect;result.zoom=main.zoom;result.layers.mask=main.layers.mask;
    const pos=result.position.setFromMatrixPosition(main.matrixWorld);if(reflect){pos.y=level*2-pos.y;const view=main.getWorldDirection(new T.Vector3());view.y*=-1;const up=new T.Vector3(0,1,0).transformDirection(main.matrixWorld);up.y*=-1;result.up.copy(up);result.lookAt(view.add(pos));}else{main.getWorldQuaternion(result.quaternion);}
    result.updateMatrixWorld(true);result.projectionMatrix.copy(main.projectionMatrix);
    // A guard band extends the film gate and target by the same factor. The
    // visible image retains the main camera's focal length in actual pixels.
    const guard=1.085,pm=result.projectionMatrix.elements;for(const i of [0,1,4,5,8,9,12,13])pm[i]/=guard;
    const normal=new T.Vector3(0,reflect?1:-1,0),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,new T.Vector3(0,level+(reflect?-.011:.012),0)).applyMatrix4(result.matrixWorldInverse);const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant),p=result.projectionMatrix.elements;
    const q=new T.Vector4((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);clip.multiplyScalar(2/clip.dot(q));p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1.;p[14]=clip.w;result.projectionMatrixInverse.copy(result.projectionMatrix).invert();
  }
  function matrices(u,cam,reflected){const vp=reflected?u.mirrorVP:u.throughVP,inv=reflected?u.mirrorInverse:u.throughInverse;vp.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);inv.value.copy(vp.value).invert();}

  function insideOutline(x,z,opt){const a=Math.atan2((z-opt.z)/opt.rz,(x-opt.x)/opt.rx),e=opt.outline(a);return Math.hypot(x-opt.x,z-opt.z)<Math.hypot(e[0]-opt.x,e[1]-opt.z)-.14;}

  // Projecting a complete district below an oblique plane would also capture
  // the underside of dry pavements between the eye and the shore. Keep only
  // physical triangles that occupy this basin; their own UVs/materials survive.
  function submergedScene(T,scene,parent,opt,capture,maps){
    const station={river:0,pond:2,ferry:5}[opt.profile];
    const roots=[parent,...scene.children.filter(o=>o!==parent&&o.userData.stationIndex===station)];
    const inverse=parent.matrixWorld.clone().invert(),im=new T.Matrix4(),matrix=new T.Matrix4(),toNormal=new T.Matrix3();
    const liveFloaters=[],materials=new Map(),points=[new T.Vector3(),new T.Vector3(),new T.Vector3()],tmp=new T.Vector3(),va=new T.Vector3(),vb=new T.Vector3(),normal=new T.Vector3();let triangles=0,civilSegments=0,bellSegments=0,shoreSegments=0;
    const wetP=[],wetUV=[],wetI=[],film=[],foamP=[],foamUV=[],foamI=[],foamMix=[];
    function wetSegment(a,b,n,isBell,isRock){
      const len=a.distanceTo(b),side=Math.hypot(n.x,n.z);if(len<.012||side<.45||len>20)return;
      const midx=(a.x+b.x)*.5,midz=(a.z+b.z)*.5;if(!insideOutline(midx,midz,opt))return;
      const band=(isRock?.072:isBell?.21:.22)*(.87+.13*Math.sin(midx*.77+midz*.91)),sx=n.x/side,sz=n.z/side,ux=-n.x*n.y/(side*side),uz=-n.z*n.y/(side*side);
      const k=wetP.length/3;for(const h of [-.10,0,band])for(const [i,c] of [a,b].entries()){
        wetP.push(c.x+ux*h+sx*.008,opt.y+h,c.z+uz*h+sz*.008);wetUV.push((c.x*.72+c.z*.79)*1.43,h*2.1);film.push(h<0?0:h===0?.43:1);}
      for(let j=0;j<2;j++){const q=k+j*2;wetI.push(q,q+1,q+2,q+1,q+3,q+2);}
      const k2=foamP.length/3,spread=isRock?.059:isBell?.19:.24;for(const d of [0,spread])for(const c of [a,b]){const x=c.x+sx*d,z=c.z+sz*d;foamP.push(x,opt.y+.017,z);foamUV.push(x,z);foamMix.push(d===0?(isRock?.46:0):1);}foamI.push(k2,k2+1,k2+2,k2+1,k2+3,k2+2);
      if(isRock)shoreSegments++;else if(isBell)bellSegments++;else civilSegments++;
    }
    for(const [rootIndex,root] of roots.entries())root.traverse(obj=>{
      if(!obj.isMesh||obj.userData.parkWaterPart||!obj.visible||obj.isSkinnedMesh)return;
      const geo=obj.geometry,P=geo?.attributes.position;if(!P)return;const U=geo.attributes.uv,N=geo.attributes.normal,C=geo.attributes.color,index=geo.index,sz=index?index.count:P.count;
      if(!geo.boundingBox)geo.computeBoundingBox();const bounds=new T.Box3(),num=obj.isInstancedMesh?obj.count:1;
      let item=obj,onBell=false,onFloat=false;while(item){if(item===opt.bell){onBell=true;break;}if(opt.floaters&&opt.floaters.includes(item)){onFloat=true;break;}if(item===root)break;item=item.parent;}
      // Moving exhibits have to remain intact until the transmitted camera's
      // oblique plane clips them. Their surface pose is shared with the main view.
      if(onFloat&&!obj.isInstancedMesh){const copy=new T.Mesh(geo,obj.material);copy.userData.parkWaterPart=true;copy.matrixAutoUpdate=false;if(obj.morphTargetInfluences)copy.morphTargetInfluences=obj.morphTargetInfluences;capture.add(copy);liveFloaters.push([obj,copy]);return;}
      for(let i=0;i<num;i++){
        matrix.multiplyMatrices(inverse,obj.matrixWorld);if(obj.isInstancedMesh){obj.getMatrixAt(i,im);matrix.multiply(im);}bounds.copy(geo.boundingBox).applyMatrix4(matrix);
        if(bounds.min.y>opt.y+.048||bounds.max.y<opt.y-8.5||bounds.max.x<opt.x-opt.rx*1.09||bounds.min.x>opt.x+opt.rx*1.09||bounds.max.z<opt.z-opt.rz*1.09||bounds.min.z>(opt.maxNorth??opt.z+opt.rz*1.09))continue;
        toNormal.getNormalMatrix(matrix);
        const ranges=Array.isArray(obj.material)?geo.groups:[{start:0,count:sz,materialIndex:0}];
        for(const range of ranges){const m=Array.isArray(obj.material)?obj.material[range.materialIndex]:obj.material;
          if(!m||!m.visible||m.transparent||m.isShaderMaterial)continue;let group=materials.get(m);if(!group){group={p:[],n:[],uv:[],c:[]};materials.set(m,group);}
          const end=Math.min(sz,range.start+range.count);
          for(let j=range.start;j<end;j+=3){const keys=[index?index.getX(j):j,index?index.getX(j+1):j+1,index?index.getX(j+2):j+2];
            for(let q=0;q<3;q++)points[q].fromBufferAttribute(P,keys[q]).applyMatrix4(matrix);
            if(Math.min(points[0].y,points[1].y,points[2].y)>opt.y+.038)continue;
            const xx=(points[0].x+points[1].x+points[2].x)/3,zz=(points[0].z+points[1].z+points[2].z)/3;
            if(!insideOutline(xx,zz,opt)&&!points.some(q=>insideOutline(q.x,q.z,opt)))continue;
            normal.copy(va.subVectors(points[1],points[0])).cross(vb.subVectors(points[2],points[0])).normalize();
            for(let q=0;q<3;q++){const pt=points[q],k=keys[q];group.p.push(pt.x,pt.y,pt.z);if(N)tmp.fromBufferAttribute(N,k).applyMatrix3(toNormal).normalize();else tmp.copy(normal);group.n.push(tmp.x,tmp.y,tmp.z);group.uv.push(U?U.getX(k):0,U?U.getY(k):0);group.c.push(C?C.getX(k):1,C?C.getY(k):1,C?C.getZ(k):1);}
            triangles++;
            const isRock=geo.type==='IcosahedronGeometry';if((rootIndex>0||onBell||isRock)&&Math.max(points[0].y,points[1].y,points[2].y)>opt.y+.001){
              const crossing=[];for(let q=0;q<3;q++){const a=points[q],b=points[(q+1)%3];if((a.y<opt.y)===(b.y<opt.y))continue;crossing.push(a.clone().lerp(b,(opt.y-a.y)/(b.y-a.y)));}
              if(crossing.length===2)wetSegment(crossing[0],crossing[1],normal,onBell,isRock);
            }
          }
        }
      }
    });
    for(const [material,data]of materials){if(!data.p.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(data.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(data.c,3));g.computeBoundingSphere();const clone=new T.Mesh(g,material);clone.userData.parkWaterPart=true;capture.add(clone);}
    let foam=null;if(wetI.length){
      const wet=new T.Mesh(triangleMesh(T,wetP,wetUV,wetI,{film:[film,1]}),new T.ShaderMaterial({uniforms:{soil:{value:maps.soil}},side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:`attribute float film;varying float f;varying vec2 p;void main(){f=film;p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform sampler2D soil;varying float f;varying vec2 p;void main(){vec3 c=texture2D(soil,p).rgb*.31;gl_FragColor=vec4(c+vec3(.010,.016,.013),.58*(1.-smoothstep(.27,1.,f)));
          #include <colorspace_fragment>
          }`}));wet.userData.parkWaterPart=true;wet.renderOrder=.52;parent.add(wet);
      foam=new T.Mesh(triangleMesh(T,foamP,foamUV,foamI,{rim:[foamMix,1]}),new T.ShaderMaterial({uniforms:{t:{value:0},slopes:{value:maps.slope}},side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:`attribute float rim;varying float r;varying vec2 p;void main(){r=rim;p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform sampler2D slopes;uniform float t;varying float r;varying vec2 p;void main(){float a=texture2D(slopes,p*.62+vec2(t*.025,-t*.009)).b;float b=texture2D(slopes,p*2.9-vec2(t*.067,0.)).r;gl_FragColor=vec4(.30,.33,.29,(1.-r)*smoothstep(.43,.68,a)*smoothstep(.46,.68,b)*.63);
          #include <colorspace_fragment>
          }`}));foam.userData.parkWaterPart=true;foam.renderOrder=.58;parent.add(foam);
    }
    return {triangles,civilSegments,bellSegments,shoreSegments,foam,liveFloaters,
      syncFloaters(){for(const [source,copy]of liveFloaters){copy.matrix.multiplyMatrices(inverse,source.matrixWorld);copy.matrixWorldNeedsUpdate=true;}}};
  }

  // Collect the actual existing posts after the district's instanced meshes are committed.
  // Closed lower skirts join supports ending at grade to their submerged foundations.
  function contacts(T,parent,opt,scene,maps){
    const rootInv=parent.matrixWorld.clone().invert(),local=new T.Matrix4(),instance=new T.Matrix4(),result=[],v=new T.Vector3();
    parent.traverse(obj=>{if(!obj.isMesh||obj.userData.parkWaterPart)return;const g=obj.geometry;if(!g||!['BoxGeometry','CylinderGeometry'].includes(g.type))return;if(!g.boundingBox)g.computeBoundingBox();const bb=g.boundingBox,sz=bb.getSize(new T.Vector3());const count=obj.isInstancedMesh?obj.count:1;
      for(let i=0;i<count;i++){local.multiplyMatrices(rootInv,obj.matrixWorld);if(obj.isInstancedMesh){obj.getMatrixAt(i,instance);local.multiply(instance);}const d=local.elements,hh=Math.abs(d[5])*sz.y,wx=Math.hypot(d[0],d[2])*sz.x,wz=Math.hypot(d[8],d[10])*sz.z;if(hh<.40||wx<.09||wz<.09||wx>4.4||wz>5||wx>hh*1.7||wz>hh*2.1)continue;
        bb.getCenter(v).applyMatrix4(local);if(v.y-hh*.5>opt.y+.19||v.y+hh*.5<opt.y+.22||!insideOutline(v.x,v.z,opt))continue;if(result.some(k=>Math.hypot(k.x-v.x,k.z-v.z)<Math.min(wx,wz)*.48))continue;
        result.push({x:v.x,z:v.z,w:wx*.5,h:wz*.5,angle:Math.atan2(-d[2],d[0]),cyl:g.type==='CylinderGeometry',bottom:v.y-hh*.5});}
    });
    const wallPos=[],wallUV=[],wallIX=[],wet=[],foamPos=[],foamUV=[],foamIX=[],strip=[];
    function buildLoops(post){const N=post.cyl?24:24,c=Math.cos(post.angle),s=Math.sin(post.angle),curve=[];
      for(let i=0;i<=N;i++){const a=i/N*tau,xx=Math.cos(a),zz=Math.sin(a);const k=post.cyl?1:1/Math.max(Math.abs(xx),Math.abs(zz));const x=xx*post.w*k,z=zz*post.h*k;curve.push([x*c+z*s,-x*s+z*c]);}
      const WI=wallPos.length/3,FI=foamPos.length/3,band=Math.min(.37,.13+.16*Math.min(post.w,post.h));
      for(let j=0;j<3;j++)for(let i=0;i<=N;i++){const offset=curve[i],u=i/N,height=[Math.min(-.75,post.bottom-opt.y-.18),.008,band*(.81+.15*Math.sin(u*tau*3+post.x))][j];wallPos.push(post.x+offset[0]*1.008,opt.y+height,post.z+offset[1]*1.008);wallUV.push(u*(post.w+post.h)*2.7,height*1.7);wet.push(j*.5);if(j<2&&i<N){const k=WI+j*(N+1)+i,m=k+N+1;wallIX.push(k,m,k+1,k+1,m,m+1);}}
      for(let j=0;j<2;j++)for(let i=0;i<=N;i++){const o=curve[i],m=Math.hypot(o[0],o[1])||1,offset=j*(.09+.18*Math.min(post.w+post.h,1.2));const x=post.x+o[0]+o[0]/m*offset,z=post.z+o[1]+o[1]/m*offset;foamPos.push(x,opt.y+.021,z);foamUV.push(x,z);strip.push(j);if(j===0&&i<N){const k=FI+i,q=k+N+1;foamIX.push(k,q,k+1,k+1,q,q+1);}}
    }
    result.forEach(buildLoops);if(!result.length)return {count:0};
    const wall=new T.Mesh(triangleMesh(T,wallPos,wallUV,wallIX,{film:[wet,1]}),new T.ShaderMaterial({uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{soil:{value:null}}]),fog:true,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`attribute float film;varying float f;varying vec2 p;
        #include <fog_pars_vertex>
        void main(){f=film;p=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,fragmentShader:`uniform sampler2D soil;varying float f;varying vec2 p;
        #include <fog_pars_fragment>
        void main(){vec3 tex=texture2D(soil,p*.85).rgb;float alpha=mix(.94,.0,smoothstep(.46,1.,f));gl_FragColor=vec4(tex*vec3(.45,.53,.41)+.008,alpha);
        #include <colorspace_fragment>
        #include <fog_fragment>
        }`}));wall.material.uniforms.soil.value=maps.soil;wall.userData.parkWaterPart=true;wall.renderOrder=.52;parent.add(wall);
    const foam=new T.Mesh(triangleMesh(T,foamPos,foamUV,foamIX,{rim:[strip,1]}),new T.ShaderMaterial({uniforms:{t:{value:0},slopes:{value:maps.slope}},transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`attribute float rim;varying float r;varying vec2 p;void main(){r=rim;p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D slopes;uniform float t;varying float r;varying vec2 p;void main(){float g=texture2D(slopes,p*.39+vec2(t*.018,-t*.006)).g;float f=texture2D(slopes,p*2.14+vec2(-t*.043,t*.016)).b;float foamCluster=smoothstep(.39,.70,g)*smoothstep(.42,.65,f);float a=foamCluster*(1.-smoothstep(.10,1.,r))*.53;gl_FragColor=vec4(.340,.358,.302,a);
        #include <colorspace_fragment>
        }`}));foam.renderOrder=.58;foam.userData.parkWaterPart=true;parent.add(foam);return {count:result.length,foam};
  }

  function create(T,scene,parent,opt){
    const cfg=profiles[opt.profile],maps=textures(T),parts=basins(T,opt,cfg,maps);
    if(!bodies.has(scene))bodies.set(scene,[]);const all=bodies.get(scene);
    const uniforms=T.UniformsUtils.merge([T.UniformsLib.fog,{
      t:{value:0},amplitude:{value:cfg.long},slopes:{value:null},soil:{value:null},mirrorColor:{value:null},mirrorDepth:{value:null},throughColor:{value:null},throughDepth:{value:null},
      mirrorVP:{value:new T.Matrix4()},throughVP:{value:new T.Matrix4()},mirrorInverse:{value:new T.Matrix4()},throughInverse:{value:new T.Matrix4()},bellInverse:{value:new T.Matrix4()},worldToWater:{value:new T.Matrix4()},
      opticalReady:{value:0},depthMaps:{value:0},reflectionGain:{value:1},transmissionGain:{value:1},hasBell:{value:opt.bell?1:0},level:{value:opt.y},profile:{value:opt.profile==='river'?0:opt.profile==='pond'?1:2},
      absorption:{value:new T.Vector3(...cfg.absorb)},waterTint:{value:new T.Color(cfg.tint)},horizon:{value:new T.Color(0x748284)},sunEnergy:{value:new T.Color(0xe1d4bb)},sunDir:{value:new T.Vector3(-115,84,90).normalize()},
      mirrorTexel:{value:new T.Vector2(1/1024,1/768)},slopeGain:{value:cfg.slope},roughness:{value:cfg.rough},rain:{value:cfg.rain}
    }]);uniforms.slopes.value=maps.slope;uniforms.soil.value=maps.soil;
    const mat=new T.ShaderMaterial({uniforms,fog:true,side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,extensions:{derivatives:true}});
    const capture=new T.Group();capture.name='Submerged geometry · '+opt.profile;capture.visible=false;capture.matrixAutoUpdate=false;parts.bed.visible=true;capture.add(parts.bed);scene.add(capture);
    const surface=new T.Mesh(parts.surface,mat);surface.name='Water surface · '+opt.profile;surface.renderOrder=.20;surface.userData.parkWaterPart=true;parent.add(parts.shore,surface);all.push(surface);
    const mirror=new T.PerspectiveCamera(),through=new T.PerspectiveCamera();mirror.userData.parkWaterReflection=through.userData.parkWaterReflection=true;
    const stats={profile:opt.profile,reflectionFrames:0,transmissionFrames:0,contacts:0,reflect:true,refract:true,mirrorSize:[0,0],throughSize:[0,0],hdr:false};surface.userData.parkWater=stats;
    let lastMirror=-1e6,lastThrough=-1e6,lastClock=-1000,reflectWasOn=false,transmitWasOn=false,foundation=null,submerged=null,mainSun=null;const lastPoint=new T.Vector3(1e5,1e5,1e5),previousDir=new T.Vector3(),center=new T.Vector3(),eye=new T.Vector3(),ray=new T.Vector3(),activeVP=new T.Vector4(),savedScissor=new T.Vector4(),savedClear=new T.Color();
    surface.onBeforeRender=(renderer,_,camera)=>{
      if(!camera.isPerspectiveCamera||camera.userData.parkWaterReflection||renderer.xr.isPresenting)return;
      const u=uniforms,clock=u.t.value,now=performance.now();u.reflectionGain.value=stats.reflect?1:0;u.transmissionGain.value=stats.refract?1:0;
      if(!foundation){foundation=contacts(T,parent,opt,scene,maps);submerged=submergedScene(T,scene,parent,opt,capture,maps);stats.contacts=foundation.count;stats.civilWaterlineSegments=submerged.civilSegments;stats.bellWaterlineSegments=submerged.bellSegments;stats.shoreRockSegments=submerged.shoreSegments;stats.submergedTriangles=submerged.triangles;stats.liveSubmergedMeshes=submerged.liveFloaters.length;scene.traverse(o=>{if(!mainSun&&o.isDirectionalLight)mainSun=o;});}
      if(foundation.foam)foundation.foam.material.uniforms.t.value=clock;
      if(submerged.foam)submerged.foam.material.uniforms.t.value=clock;
      center.set(opt.x,opt.y,opt.z).applyMatrix4(parent.matrixWorld);camera.getWorldPosition(eye);
      if(eye.y<=center.y+.02||eye.distanceTo(center)>cfg.extent){u.opticalReady.value=0;return;}
      if(mainSun){mainSun.getWorldPosition(u.sunDir.value);const target=mainSun.target.getWorldPosition(ray);u.sunDir.value.sub(target).normalize();u.sunEnergy.value.copy(mainSun.color).multiplyScalar(mainSun.intensity*.56);}
      if(scene.fog)u.horizon.value.copy(scene.fog.color);if(opt.bell)u.bellInverse.value.copy(opt.bell.matrixWorld).invert();u.level.value=center.y;u.worldToWater.value.copy(parent.matrixWorld).invert();
      renderer.getCurrentViewport(activeVP);const targets=renderTargets(T,renderer,Math.max(4,activeVP.z),Math.max(4,activeVP.w)),replacement=targets.owner!==surface;const elapsed=Math.abs(clock-lastClock);camera.getWorldDirection(ray);
      const moving=eye.distanceToSquared(lastPoint)>.0015||previousDir.dot(ray)<.99994;
      const wantMirror=replacement||(stats.reflect&&!reflectWasOn)||now-lastMirror>(moving?38:87)||elapsed>.42;
      const wantThrough=replacement||(stats.refract&&!transmitWasOn)||now-lastThrough>(moving?66:224)||elapsed>.45;reflectWasOn=stats.reflect;transmitWasOn=stats.refract;
      u.mirrorColor.value=targets.mirror.texture;u.throughColor.value=targets.through.texture;u.mirrorDepth.value=targets.hasDepth?targets.mirror.depthTexture:maps.slope;u.throughDepth.value=targets.hasDepth?targets.through.depthTexture:maps.slope;u.depthMaps.value=targets.hasDepth?1:0;u.opticalReady.value=1;u.mirrorTexel.value.set(1/targets.mirror.width,1/targets.mirror.height);stats.mirrorSize=[targets.mirror.width,targets.mirror.height];stats.throughSize=[targets.through.width,targets.through.height];stats.hdr=targets.hdr;
      if(!wantMirror&&!wantThrough)return;
      const previousTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();const oldAutoclear=renderer.autoClear,oldXR=renderer.xr.enabled,oldShadow=renderer.shadowMap.autoUpdate,shadowNeeds=renderer.shadowMap.needsUpdate,background=scene.background,oldAlpha=renderer.getClearAlpha(),clips=renderer.clippingPlanes,localClip=renderer.localClippingEnabled;
      renderer.getClearColor(savedClear);const gl=renderer.getContext(),physicalScissor=gl.getParameter(gl.SCISSOR_BOX),wasScissor=gl.isEnabled(gl.SCISSOR_TEST),depthMask=gl.getParameter(gl.DEPTH_WRITEMASK);savedScissor.set(physicalScissor[0],physicalScissor[1],physicalScissor[2],physicalScissor[3]);
      const visibility=[],hidden=[];for(const item of all){visibility.push(item.visible);item.visible=false;}
      try{
        renderer.autoClear=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
        if(wantMirror&&stats.reflect){clippedCamera(T,camera,mirror,center.y,true);matrices(u,mirror,true);renderer.setRenderTarget(targets.mirror);renderer.state.buffers.depth.setMask(true);renderer.clear(true,true,true);renderer.render(scene,mirror);stats.reflectionFrames++;lastMirror=now;}
        if(wantThrough&&stats.refract){
          // Only this basin and its submerged local geometry belong in the transmitted view.
          // The common terrain underneath all roads sits above the actual underwater bed.
          for(const o of scene.children){if(o===capture||o.isLight||!o.visible)continue;hidden.push(o);o.visible=false;}
          submerged.syncFloaters();capture.matrix.copy(parent.matrixWorld);capture.matrixWorldNeedsUpdate=true;capture.visible=true;scene.background=null;renderer.setClearColor(0x000000,0);clippedCamera(T,camera,through,center.y,false);matrices(u,through,false);renderer.setRenderTarget(targets.through);renderer.state.buffers.depth.setMask(true);renderer.clear(true,true,true);renderer.render(scene,through);stats.transmissionFrames++;lastThrough=now;
        }
      }finally{
        capture.visible=false;hidden.forEach(o=>{o.visible=true;});all.forEach((o,i)=>{o.visible=visibility[i];});scene.background=background;renderer.setClearColor(savedClear,oldAlpha);renderer.xr.enabled=oldXR;renderer.shadowMap.autoUpdate=oldShadow;renderer.shadowMap.needsUpdate=shadowNeeds;renderer.autoClear=oldAutoclear;renderer.clippingPlanes=clips;renderer.localClippingEnabled=localClip;
        const pv=previousTarget?.viewport.clone(),ps=previousTarget?.scissor.clone(),pt=previousTarget?.scissorTest;
        if(previousTarget){previousTarget.viewport.copy(activeVP);previousTarget.scissor.copy(savedScissor);previousTarget.scissorTest=wasScissor;}
        renderer.setRenderTarget(previousTarget,face,mip);
        if(previousTarget){previousTarget.viewport.copy(pv);previousTarget.scissor.copy(ps);previousTarget.scissorTest=pt;}
        renderer.state.viewport(activeVP);renderer.state.scissor(savedScissor);renderer.state.setScissorTest(wasScissor);renderer.state.buffers.depth.setMask(depthMask);
      }
      previousDir.copy(ray);lastPoint.copy(eye);lastClock=clock;targets.owner=surface;
    };
    return surface;
  }
  window.ParkWater={create};
})();
