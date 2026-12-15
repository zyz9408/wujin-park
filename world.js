(() => {
  'use strict';
  const T = THREE;
  const coordinates = [[0,96],[0,25],[-4,-52],[-21,-117],[-65,-185],[-108,-248],[-113,-321],[-77,-387],[-14,-426],[44,-477],[67,-542],[57,-612],[22,-678],[-20,-754],[-13,-831],[27,-900],[34,-977],[32,-1043],
    [45,-1108],[90,-1162],[154,-1195],[206,-1251],[215,-1324],[187,-1396],[124,-1452],[86,-1514],[93,-1583],[133,-1648],[197,-1699],[228,-1767],[213,-1844],[176,-1915],[160,-1983],[168,-2020]];
  const curve = new T.CatmullRomCurve3(coordinates.map(([x,z]) => new T.Vector3(x,0,z)),false,'centripetal');
  curve.arcLengthDivisions = 4200;
  const length = curve.getLength();
  function pose(distance) {
    const onRoute = T.MathUtils.clamp(distance,0,length), u=onRoute/length;
    const p = curve.getPointAt(u), dir = curve.getTangentAt(u);
    let heading = Math.atan2(-dir.x,-dir.z);
    const extra=distance-onRoute;
    if(extra<0){p.x+=extra*dir.x;p.z+=extra*dir.z;}
    if(extra>0){
      const curvature=.0052, nextHeading=heading+curvature*extra;
      p.x+=(Math.cos(nextHeading)-Math.cos(heading))/curvature;
      p.z-=(Math.sin(nextHeading)-Math.sin(heading))/curvature;
      heading=nextHeading;
    }
    return {x:p.x,z:p.z,heading,dx:-Math.sin(heading),dz:-Math.cos(heading),rx:Math.cos(heading),rz:-Math.sin(heading)};
  }
  const descriptions = [
    ['神的尸体',1,140,34,38,1,94,26,18,50,'请看桥后的巨丘。岸边的根须纹丝不动，上方却在缓缓隆起。等一会儿，它才呼出这口气。'],
    ['爱之树',-1,28,8,345.63,2,66,16,19,32,'路边围墙后，枝干像手臂一样缠绕、分开，又在树冠深处交叠。靠左窗能看清最低的一簇枝条。'],
    ['祈祷之池',1,22,1.55,610.79,3,53,13,21,24,'白衣人牵手站在近岸。人声从水面传来，唱到同一句时，整排面具会一起低下去。'],
    ['稻草遗迹',-1,46,11.2,947.18,4,94,25,22,44,'一排排巨大的草偶倒悬在广场上。旧布、稻草与绳索垂向地面，远处的楼顶落在它们的双臂之下。'],
    ['合掌崖',1,42,14.3,1186,6,85,22,20,37,'山口的两只手快要合拢了。沿着腕上的草绳往上看，掌纹里挤着一张张闭眼的脸。指缝里还透着一线天光。'],
    ['浮面渡',-1,39,1.0,1423,7,79,21,20,38,'两列白面具从旧栈桥一直排进水里。再远些，几张仰面朝天的脸随着水面起伏，头发漂到了系船桩旁。'],
    ['人茧园',1,27,4.2,1654,8,64,17,20,36,'从前这里是晾蚕丝的桑场。白茧内侧印着手掌和五官，细长的黑发垂到泥地。风起时，留意临路的那一只。'],
    ['全家福',-1,30,3.65,1906,9,72,18,19,29,'合影台上站着几代人，身量、穿戴各不相同，却都戴着同一张笑脸。相机架在车窗前，取景框里还留了几个位置。'],
    ['送客岭',1,40,6.5,2152,10,83,24,21,36,'沿山道排开的送客人向每一班车鞠躬。衣领上方空空的。他们把自己的脸托在手里，始终朝着公路。'],
    ['公园出口',0,0,5.1,length-57,5,82,18,16,34,'湿路穿过褪色的混凝土门楼。绿色门房仍守在路旁，穿过“出口”二字，便驶出了园区。']
  ];
  const stops = descriptions.map(([name,side,gap,eye,distance,photoNumber,entry,exit,dwell,callAhead,note],i) => {
    const p=pose(distance),a=side===0 ? pose(distance+19) : p;
    const focus={x:a.x+a.rx*side*gap,y:0,z:a.z+a.rz*side*gap};
    const look={x:focus.x-a.rx*side*(i===2?13.8:0),y:i===2?1.31:eye,z:focus.z-a.rz*side*(i===2?13.8:0)};
    const plate='assets/plates/'+String(photoNumber).padStart(2,'0');
    let bay=[.08,-4.07];
    if(side>0)bay=[i===0?.74:i===4?.92:.69,1.10];
    if(side<0)bay=(i===5||i===7)?[-.97,2.55]:[-.72,2.34];
    return {name,side,distance,x:p.x,z:p.z,heading:a.heading,focus,look,note,gap,entry,exit,dwell,callAhead,bay,
      direction:side===0?'前挡风窗':side>0?'右侧车窗':'左侧车窗',photo:plate+'.webp',thumb:plate+'-sm.webp'};
  });
  function randomSeed(s) { return () => ((s = (Math.imul(1664525,s)+1013904223)>>>0)/4294967296); }
  function build(scene,renderer) {
    const rand = randomSeed(74195), loader=new T.TextureLoader();
    const maxAniso=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    function texture(name,wrapping,data=false) {
      const tex=loader.load('assets/world/'+name+'.webp');
      tex.colorSpace=data?T.NoColorSpace:T.SRGBColorSpace; tex.anisotropy=maxAniso;
      if(wrapping) tex.wrapS=tex.wrapT=T.RepeatWrapping;
      return tex;
    }
    scene.background=new T.Color(0x556166);
    scene.fog=new T.FogExp2(0x799198,.0041);
    const hemi=new T.HemisphereLight(0xbcd3eb,0x827056,.88);
    const sun=new T.DirectionalLight(0xffe0b9,2.14);
    const sunOffset=new T.Vector3(-115,84,90);
    const coarse=matchMedia('(pointer:coarse)').matches&&innerWidth<1000;
    const shadowSize=Math.min(renderer.capabilities.maxTextureSize,coarse?1024:2048);
    sun.position.copy(sunOffset);sun.castShadow=true;sun.shadow.mapSize.set(shadowSize,shadowSize);
    Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:18,far:330});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00014;sun.shadow.normalBias=.026;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
    scene.add(hemi,sun,sun.target);
    const allLit=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);allLit.needsUpdate=true;
    const shadowMap={value:allLit},shadowMatrix={value:sun.shadow.matrix};
    const land=new T.Group(); scene.add(land);
    // A panorama at optical infinity. Its camera-relative origin is independent of all metric geometry.
    const horizon=texture('storm-sphere',false);
    horizon.wrapS=T.RepeatWrapping;
    horizon.generateMipmaps=true;horizon.minFilter=T.LinearMipmapLinearFilter;horizon.anisotropy=4;
    const skyLight=ParkSkylight(T,horizon,sunOffset);
    // A second, independently anchored depth frustum reaches the landmark while
    // the near map stays on passengers, pavement and trees. It emits no extra light.
    const distant=new T.DirectionalLight(0xffffff,0),farSize=coarse?1024:2048;
    distant.castShadow=true;distant.shadow.mapSize.set(farSize,farSize);
    distant.shadow.autoUpdate=false;distant.shadow.needsUpdate=true;
    scene.add(distant,distant.target);
    const distantDepth={value:allLit},farEnabled={value:0},farTexel={value:1/farSize};
    Object.assign(skyLight.uniforms,{parkDistanceDepth:distantDepth,parkDistanceVP:{value:distant.shadow.matrix},parkDistanceGain:farEnabled,parkDistanceTexel:farTexel});
    let field=-1;
    function aimDistanceShadow(cameraWorld) {
      let gap=Infinity,index=-1;
      for(let j=0;j<stops.length;j++){
        const s=stops[j],d=Math.hypot(cameraWorld.x-s.x,cameraWorld.z-s.z);
        if(d<gap){index=j;gap=d;}
      }
      const stop=stops[index],gain=1-T.MathUtils.smoothstep(gap,stop.entry+4,stop.entry+26);
      farEnabled.value=gain;
      distantDepth.value=distant.shadow.map?.texture||allLit;
      if(gain<=0&&field>=0)return;
      if(index!==field){
        const extent=index===0?94:index===3?68:48;
        Object.assign(distant.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:80,far:480});
        distant.shadow.camera.updateProjectionMatrix();
        distant.target.position.set(stop.focus.x,index===0?32:stop.look.y,stop.focus.z);
        distant.position.copy(distant.target.position).addScaledVector(skyLight.sun,272);
        distant.target.updateMatrixWorld();distant.updateMatrixWorld();
        field=index;
      }
      // The shadow is also sampled by the moving skin itself. Even a few stale
      // frames make it cross its previous silhouette and pulse from dark to light.
      // Keep the frustum stationary, but redraw its depth for this pose, on both
      // mobile and desktop. Auxiliary cameras preserve the main render's dirty flag.
      distant.shadow.needsUpdate=true;
      renderer.shadowMap.needsUpdate=true;
    }
    const atmosphereGLSL=skyLight.sky;
    // Very distant foliage and terrain disappear into the actual mountain panorama in that direction.
    // A single pale fog colour leaves bright silhouettes against the shaded tree line.
    const treated=new WeakSet();
    function applyAtmosphere(group) {
      group.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
        for(const mat of materials){
          if(treated.has(mat)||mat.isShaderMaterial||mat.fog===false)continue;
          treated.add(mat);
          if(!renderer.capabilities.isWebGL2)mat.extensions={...mat.extensions,derivatives:true};
          const prior=mat.onBeforeCompile,priorKey=mat.customProgramCacheKey();
          mat.onBeforeCompile=function(shader,gl){
            prior.call(this,shader,gl);
            Object.assign(shader.uniforms,skyLight.uniforms);
            shader.uniforms.nearMist={value:scene.fog.color};
            const photoShade=mat.isMeshBasicMaterial&&!mat.transparent;
            if(photoShade){shader.uniforms.parkShadow=shadowMap;shader.uniforms.parkShadowMatrix=shadowMatrix;}
            shader.vertexShader='varying vec3 hazeWorld;\n'+shader.vertexShader;
            shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',[
              '#include <project_vertex>','vec4 hazePoint=vec4(transformed,1.);',
              '#ifdef USE_INSTANCING','hazePoint=instanceMatrix*hazePoint;','#endif','hazeWorld=(modelMatrix*hazePoint).xyz;'
            ].join('\n'));
            const shadowCode=photoShade?`
              uniform sampler2D parkShadow;uniform mat4 parkShadowMatrix;
              float parkDepth(vec2 u){return dot(texture2D(parkShadow,u),vec4(1./16777216.,1./65536.,1./256.,1.)*(255./256.));}
              float photoLight(vec3 wp){vec4 q=parkShadowMatrix*vec4(wp,1.);vec3 p=q.xyz/q.w;
                float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y));if(edge<=0.||p.z<=0.||p.z>=1.)return 1.;
                vec2 s=vec2(1.35/${shadowSize.toFixed(1)},0.);float z=p.z-.00043;
                float lit=step(z,parkDepth(p.xy+s.xx))+step(z,parkDepth(p.xy-s.xx))+step(z,parkDepth(p.xy+vec2(s.x,-s.x)))+step(z,parkDepth(p.xy+vec2(-s.x,s.x)));
                return 1.-.38*(1.-lit*.25)*smoothstep(0.,.092,edge);}`:'';
            shader.fragmentShader=atmosphereGLSL+'\nuniform vec3 nearMist;varying vec3 hazeWorld;\n'+shadowCode+'\n'+shader.fragmentShader;
            shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>','').replace('#include <tonemapping_fragment>',[
              photoShade?'gl_FragColor.rgb*=photoLight(hazeWorld);':'',
              mat.transparent?'':('gl_FragColor.rgb=parkLightSurface(gl_FragColor.rgb,hazeWorld,'+(photoShade?'1.':'0.')+');'),
              'vec3 hazeRay=hazeWorld-cameraPosition;float pathLength=length(hazeRay);',
              'float haze=1.-exp(-.00001065*pathLength*pathLength);',
              'vec3 mist=mix(nearMist,parkHorizonColor(normalize(hazeRay)),smoothstep(120.,310.,pathLength));',
              'gl_FragColor.rgb=mix(gl_FragColor.rgb,mist,haze);','#include <tonemapping_fragment>'
            ].join('\n'));
          };
          mat.customProgramCacheKey=()=>priorKey+'-park-horizon';
          mat.needsUpdate=true;
        }
      });
    }
    const skyMaterial=new T.ShaderMaterial({
      extensions:{derivatives:true},
      side:T.BackSide,depthWrite:false,uniforms:{...skyLight.uniforms},
      vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:[
        atmosphereGLSL,'varying vec3 ray;',
        'void main(){gl_FragColor=vec4(parkHorizonColor(normalize(ray)),1.);',
        '#include <colorspace_fragment>',
        '}'
      ].join('\n')
    });
    const sky=new T.Mesh(new T.SphereGeometry(1200,72,40),skyMaterial);
    sky.renderOrder=-20; sky.frustumCulled=false; scene.add(sky);
    const grass=texture('grass',true); grass.repeat.set(264,460);
    const ground=new T.Mesh(new T.PlaneGeometry(2100,3680),
      new T.MeshLambertMaterial({map:grass,color:0xa3ad9a,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:2}));
    ground.name='Outer valley ground';
    ground.rotation.x=-Math.PI/2; ground.position.set(0,-.225,-1010); land.add(ground);
    const asphalt=texture('rain-asphalt',true),edge=texture('asphalt',true),roadWetMap=texture('rain-retention',true,true);
    const dampRoad=ParkWetRoad.material(T,asphalt,texture('rain-asphalt-normal',true,true),roadWetMap);
    // The public road continues past both termini; all four wheels stay on pavement when the tour ends.
    const roadStart=-36,roadEnd=length+178;
    function ribbon(left,right,height,material,step=2.7,repeat=5.5,start=roadStart,end=roadEnd) {
      const n=Math.ceil((end-start)/step), pts=[], uv=[], inds=[];
      for(let i=0;i<=n;i++) {
        const d=T.MathUtils.lerp(start,end,i/n),p=pose(d);
        for(const [j,lateral] of [left,right].entries()) {
          pts.push(p.x+p.rx*lateral,height,p.z+p.rz*lateral); uv.push(j,d/repeat);
        }
        if(i<n) {const v=i*2;inds.push(v,v+1,v+2,v+1,v+3,v+2);}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(inds);g.computeVertexNormals();
      const mesh=new T.Mesh(g,material);land.add(mesh);return mesh;
    }
    const margin=new T.MeshStandardMaterial({map:edge,color:0x837e70,roughness:.84,side:T.DoubleSide});
    ribbon(-5.35,-4.08,-.026,margin,1.35,2.3).name='West verge';
    ribbon(4.08,5.35,-.026,margin,1.35,2.3).name='East verge';
    const road=ribbon(-4.12,4.12,.035,dampRoad);road.name='Continuous wet asphalt';road.userData.isPavement=true;
    const boxes=[], cylinders=[],lampCores=[],pools=[];
    const obj=new T.Object3D(), white=new T.Color();
    function stamp(list,x,y,z,w,h,deep,heading,color) {
      obj.position.set(x,y,z);obj.rotation.set(0,heading,0);obj.scale.set(w,h,deep);obj.updateMatrix();
      list.push([obj.matrix.clone(),white.set(color).clone()]);
    }
    function put(list,p,lat,y,w,h,deep,color,extra=0) {
      stamp(list,p.x+p.rx*lat,y,p.z+p.rz*lat,w,h,deep,p.heading+extra,color);
    }
    function instances(geometry,data,mat) {
      if(!data.length)return;
      const inst=new T.InstancedMesh(geometry,mat,data.length);
      data.forEach(([m,c],i)=>{inst.setMatrixAt(i,m); if(c)inst.setColorAt(i,c);});
      inst.computeBoundingSphere();land.add(inst);
    }
    const pmat=new T.MeshLambertMaterial({color:0xffffff});
    for(let d=2.4-8.4*4;d<roadEnd;d+=8.4) {
      const p=pose(d);
      put(boxes,p,-.10,.044,.075,.008,3.28,0xaba68e);
      if(d%25<9) for(const side of [-1,1])put(boxes,p,side*3.92,.041,.085,.009,7.7,0xbab9a9);
    }
    // Both ends of each cast stone use actual road cross-sections. Tangent-aligned
    // boxes overlap on the inside of bends and leave a wedge on the outside.
    const curbGeo=new T.BufferGeometry(),curbPosition=[],curbUV=[],curbColor=[],curbIndex=[];
    const curbSection=[[-.115,-.047],[-.115,.139],[-.093,.163],[.093,.163],[.115,.139],[.115,-.047]];
    function stoneEnd(distance,s){
      const frame=pose(distance);
      return curbSection.map(([width,y])=>{
        const offset=s*4.58+width;
        return [frame.x+frame.rx*offset,y,frame.z+frame.rz*offset];
      });
    }
    function stoneFace(a,b,c,d,value,length,width){
      const offset=curbPosition.length/3;
      curbPosition.push(...a,...b,...c,...d);
      curbUV.push(.0,.0,.0,width,length,width,length,.0);
      curbIndex.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
      for(let j=0;j<4;j++)curbColor.push(value,value*.986,value*.92);
    }
    for(let d=1.55-3.08*12;d<roadEnd;d+=3.08) {
      for(const s of [-1,1]) {
        if(window.ParkPlaceDetail?.curbOpening?.(window.ParkWorld,d,s))continue;
        const a=stoneEnd(d-1.53,s),b=stoneEnd(d+1.53,s),tone=.57+.33*rand();
        for(let k=0;k<5;k++)stoneFace(a[k],a[k+1],b[k+1],b[k],tone*(k===2?1:.8),1.6,k%2?.018:.11);
        for(const cap of [a,b]){
          stoneFace(cap[0],cap[1],cap[4],cap[5],tone*.57,.14,.1);
          stoneFace(cap[1],cap[2],cap[3],cap[4],tone*.75,.14,.018);
        }
      }
    }
    curbGeo.setAttribute('position',new T.Float32BufferAttribute(curbPosition,3));
    curbGeo.setAttribute('uv',new T.Float32BufferAttribute(curbUV,2));
    curbGeo.setAttribute('color',new T.Float32BufferAttribute(curbColor,3));curbGeo.setIndex(curbIndex);curbGeo.computeVertexNormals();
    const castStone=loader.load('assets/landmarks/concrete.webp');castStone.colorSpace=T.SRGBColorSpace;
    castStone.wrapS=castStone.wrapT=T.RepeatWrapping;castStone.anisotropy=maxAniso;
    const curb=new T.Mesh(curbGeo,new T.MeshStandardMaterial({map:castStone,vertexColors:true,roughness:.53,side:T.DoubleSide}));
    curb.name='Curved drainage stones';land.add(curb);
    // The low observation rail leaves the view across the first river bend open.
    const guardLine=[];
    for(let d=0;d<156;d+=3.15) {
      const p=pose(d);put(cylinders,p,5.28,.48,.075,1.11,.075,0x7d8074);
      guardLine.push(new T.Vector3(p.x+p.rx*5.28,0,p.z+p.rz*5.28));
    }
    const railTube=new T.TubeGeometry(new T.CatmullRomCurve3(guardLine),198,.034,10,false);
    const railFinish=new T.MeshStandardMaterial({color:0x95988f,metalness:.52,roughness:.37});
    for(const h of [.48,.94]){
      const rail=new T.Mesh(railTube,railFinish);rail.position.y=h;rail.name='Continuous river embankment rail';land.add(rail);
    }
    for(let d=72;d<roadEnd;d+=53+rand()*18) {
      const s=d<210?-1:(rand()>.5?1:-1),p=pose(d);
      put(cylinders,p,s*5.75,3.65,.145,7.3,.145,0x747e76);
      put(cylinders,p,s*5.75,.47,.27,.93,.27,0x6a7066);
      put(boxes,p,s*5.07,7.26,1.48,.09,.09,0x7c847b);
      put(boxes,p,s*4.43,7.21,.69,.13,.27,0x69726c);
      const works=Math.floor(d/64)%5!==2;
      put(works?lampCores:boxes,p,s*4.43,7.13,.55,.037,.24,works?0xf2c895:0x989c8f);
      if(works)pools.push([p.x+p.rx*s*3.13,p.z+p.rz*s*3.13,p.heading,p.x+p.rx*s*4.43,p.z+p.rz*s*4.43]);
    }
    instances(new T.BoxGeometry(1,1,1),boxes,pmat);
    instances(new T.CylinderGeometry(.5,.56,1,8),cylinders,pmat);
    instances(new T.BoxGeometry(1,1,1),lampCores,new T.MeshBasicMaterial({color:new T.Color(7.8,4.5,1.75),fog:false}));
    skyLight.setLamps(pools);
    const sodium=document.createElement('canvas');sodium.width=sodium.height=96;const sl=sodium.getContext('2d');
    const sg=sl.createRadialGradient(48,48,0,48,48,47);sg.addColorStop(0,'rgba(225,162,84,.27)');sg.addColorStop(.37,'rgba(211,150,82,.15)');sg.addColorStop(1,'rgba(189,138,77,0)');sl.fillStyle=sg;sl.fillRect(0,0,96,96);
    const pool=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(sodium),blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:-2}),pools.length);
    pools.forEach(([x,z,h],i)=>{obj.position.set(x,.050,z);obj.rotation.set(-Math.PI/2,0,h);obj.scale.set(5.4,8.8,1);obj.updateMatrix();pool.setMatrixAt(i,obj.matrix);});
    pool.renderOrder=1;land.add(pool);
    // Keep the entire view corridor open all the way to each landmark.
    function inViewCorridor(d,s,lateral) {
      return stops.some((stop,i)=>{
        const gap=stop.side?stop.gap+(i===0?40:26):12;
        const along=stop.side?stop.entry+14:48;
        return Math.abs(d-stop.distance)<along && (s===stop.side||stop.side===0) && lateral<gap;
      });
    }
    const plantMaps=['camphor','cypress','verge'].map(n=>texture(n,false));
    const dims=[1.14,.58,1.48];
    const plants=[[],[],[]],shadows=[];
    const plane=new T.PlaneGeometry(1,1).translate(0,.5,0);
    function plant(d,s,offset,type,h) {
      if(d>=0&&d<=length&&offset<44&&(type===2||rand()<.54))return;
      const p=pose(d),x=p.x+p.rx*s*offset,z=p.z+p.rz*s*offset;
      if(window.ParkPlaceDetail?.siteMask?.(window.ParkWorld,x,z)>.28)return;
      const c=.78+rand()*.22;
      const local=new T.Object3D();local.position.set(x,-.1,z);
      local.rotation.y=p.heading+s*Math.PI/2+(rand()-.5)*.35;
      local.scale.set(h*dims[type]*(.86+rand()*.22)*(rand()>.5?1:-1),h,1);
      local.updateMatrix();plants[type].push([local.matrix.clone(),new T.Color().setRGB(c,c*(.99+rand()*.02),c*.97)]);
      if(offset<60) shadows.push([x,z,h*(type===1?.27:.45)]);
    }
    for(let band=0;band<4;band++)for(const s of [-1,1]){
      for(let d=0;d<length;d+=5.6+rand()*10+band*1.4){
        const lateral=[6+rand()*8,16+rand()*19,40+rand()*33,85+rand()*81][band];
        if(inViewCorridor(d,s,lateral))continue;
        const type= rand()<(band===0?.65:.23)?2:rand()>.57?1:0;
        plant(d,s,lateral,type,type===2?1+rand()*2.2:6.8+rand()*9.6);
      }
    }
    for(let d=length+3;d<roadEnd+12;d+=5+rand()*6){
      for(const s of [-1,1]){
        plant(d,s,7+rand()*7,rand()>.48?1:0,6+rand()*8);
        plant(d,s,15+rand()*18,rand()>.55?0:2,3.5+rand()*6);
      }
    }
    for(let i=0;i<3;i++)instances(plane,plants[i],new T.MeshBasicMaterial({map:plantMaps[i],color:0xaeb6a6,alphaTest:.42,side:T.DoubleSide}));
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
    const ctx=shadowCanvas.getContext('2d'),rad=ctx.createRadialGradient(64,64,0,64,64,63);
    rad.addColorStop(0,'rgba(22,24,13,.53)');rad.addColorStop(.45,'rgba(27,31,19,.38)');rad.addColorStop(1,'rgba(25,32,20,0)');
    ctx.fillStyle=rad;ctx.fillRect(0,0,128,128);
    const shadowsInst=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}),shadows.length);
    shadows.forEach(([x,z,size],i)=>{obj.position.set(x,-.09,z);obj.rotation.set(-Math.PI/2,0,0);obj.scale.set(size*2.3,size*1.75,1);obj.updateMatrix();shadowsInst.setMatrixAt(i,obj.matrix);});
    shadowsInst.renderOrder=1;land.add(shadowsInst);
    applyAtmosphere(land);
    function prepareLighting(){
      const skyScene=new T.Scene(),dome=sky.clone();dome.position.set(0,0,0);skyScene.add(dome);
      const generator=new T.PMREMGenerator(renderer);
      const reflectedSky=generator.fromScene(skyScene,.033,.5,1600);scene.environment=reflectedSky.texture;
      generator.dispose();
      scene.traverse(o=>{
        if(!o.isMesh||o===sky||o.material?.isShaderMaterial)return;
        const mats=Array.isArray(o.material)?o.material:[o.material];
        if(mats.every(m=>!m.depthWrite||m.transparent&&m.opacity<.40))return;
        o.receiveShadow=true;
        o.castShadow=o!==road&&o!==ground&&!mats.every(m=>m.fog===false);
      });
    }
    let lastShadow=-1000;
    const lightZ=sunOffset.clone().normalize(),lightX=new T.Vector3().crossVectors(sun.up,lightZ).normalize();
    const lightY=new T.Vector3().crossVectors(lightZ,lightX);
    return {applyAtmosphere,road,roadWetMap,prepareLighting,sun,skyLight,distant,update(cameraWorld,t=0,heading=0){
      skyLight.update(t,cameraWorld);
      aimDistanceShadow(cameraWorld);
      sun.intensity=2.08+.18*Math.sin(t*.031)+.08*Math.sin(t*.117);
      sky.position.copy(cameraWorld);shadowMap.value=sun.shadow.map?.texture||allLit;
      if(t<lastShadow||t-lastShadow>=(coarse?.24:.106)){
        lastShadow=t;const x=cameraWorld.x-Math.sin(heading)*14,z=cameraWorld.z-Math.cos(heading)*14;
        const step=84/shadowSize;
        const anchor=sun.target.position.set(x,1.5,z);
        for(const axis of [lightX,lightY,lightZ]){
          const u=anchor.dot(axis);
          anchor.addScaledVector(axis,Math.round(u/step)*step-u);
        }
        sun.position.copy(sun.target.position).add(sunOffset);sun.target.updateMatrixWorld();
        renderer.shadowMap.needsUpdate=true;
      }
    }};
  }
  window.ParkWorld={pose,stops,length,build};
})();
