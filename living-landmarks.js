/* Metre-scale local motion for the fossil mound, the votive tree and the inverted effigies.
   All deformations are ordinary Three.js morphs: the color, depth and reflection cameras agree. */
(() => {
  'use strict';
  const pi=Math.PI;
  const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
  function smooth(a,b,x){const k=clamp((x-a)/(b-a));return k*k*(3-2*k);}
  const bell=x=>Math.exp(-x*x);
  function basis(out,n,a,b,c,phase){
    const co=Math.cos(phase),si=Math.sin(phase);out[n][0]=a*co;out[n][1]=b*co;out[n][2]=c*co;
    out[n+1][0]=a*si;out[n+1][1]=b*si;out[n+1][2]=c*si;
  }

  // One pressure cycle drives the entire mass. Time is continuous during the
  // approach, the stop and departure. Both ends of each stroke have zero velocity.
  const breaths=[[15.0,.94],[15.6,1.0],[14.7,.91],[16.2,.97]];
  const breathPeriod=breaths.reduce((s,[seconds])=>s+seconds,0);
  function pressure(t){
    // The bus normally stops at ~19.45 s, just as the second inhalation begins.
    let phase=((t+11)%breathPeriod+breathPeriod)%breathPeriod;
    for(const [seconds,depth] of breaths){
      if(phase>=seconds){phase-=seconds;continue;}
      const f=phase/seconds;
      if(f<.34)return depth*smooth(0,.34,f);
      if(f<.39)return depth;
      // A slightly quicker initial release settles into a long, quiet exhale.
      const rest=1-clamp((f-.39)/.50);
      return depth*smooth(0,1,rest*(.78+.22*rest));
    }
    return 0;
  }
  function mound(out,x,y,z,tail=0){
    // A low, broad diaphragm and the lift of the upper ribs share one axis.
    // Positions are in units of the 88 m height. The lowest 18% stays planted.
    const bed=smooth(.18,.43,y),lateral=bell((x-.018)/.45);
    const outward=z/Math.sqrt(z*z+.032);
    const torso=bed*lateral*bell((y-.47)/.225);
    const ribs=bed*lateral*bell((y-.695)/.265);
    const lift=bed*smooth(.38,.70,y)*(.63+.37*lateral);
    out[0][0]=.010*x*torso;
    out[0][1]=.0032*torso;
    out[0][2]=.0145*outward*torso;
    out[1][0]=.026*x*ribs;
    out[1][1]=.0074*lift+.0062*ribs;
    out[1][2]=.0105*outward*ribs;
    if(out.length===3){
      // Only the middle of a draped strand has slack. Both roots follow the
      // underlying surface exactly, with no independent swinging motion.
      const slack=.22*Math.sin(pi*tail)**2;
      for(let axis=0;axis<3;axis++){
        out[2][axis]=out[1][axis]*slack;
        out[1][axis]-=out[2][axis];
      }
    }
  }
  function tree(out,x,y,z){
    const roots=smooth(.245,.50,y),l=roots*smooth(-.04,.52,-x),r=roots*smooth(-.05,.50,x);
    const crown=roots*smooth(.55,.94,y)*bell((x+.02)/.38),joint=roots*bell((x+.04)/.25)*bell((y-.56)/.18);
    // These are rotations about individual branch forks. The crown follows with a delay;
    // the lower third and the root flare are locked to their surveyed positions.
    basis(out,0,-(y-.44)*.24*l,(x+.12)*.21*l,(-x*.125+(y-.44)*.085)*l,-y*2.75-x*2.05);
    basis(out,2,(y-.43)*.25*r,-(x-.12)*.205*r,(x*.14+(y-.45)*.065)*r,y*3.15-x*1.70+.7);
    basis(out,4,.052*crown+.011*joint,-.015*crown,.043*crown-.017*joint,y*4.1+x*4.55);
  }
  function effigy(out,x,y,z,tail=0,id=0){
    const join=1-smooth(.82,.95,y),distance=.91-y,head=1-smooth(.095,.235,y);
    const arm=bell((y-.31)/.145)*smooth(.065,.27,Math.abs(x));
    const rag=smooth(.13,.32,y)*(1-smooth(.69,.86,y))*(.40+.60*smooth(.02,.14,Math.abs(x)));
    // The upper ankle binding stays on the crosspiece. A separate neck bend lags
    // the wind load on the suspended chest and arms.
    basis(out,0,.041*distance*join,-.016*x*join,.029*distance*join,-(1-y)*.87);
    basis(out,2,.022*head+.019*arm,.008*head+Math.sign(x)*.035*arm,-.032*head+.032*arm,1.75*x-2.90*y+.32);
    basis(out,4,.010*rag,.012*rag,.031*rag,y*14.0+x*18.4+.74*Math.sin(y*8.));
    if(out.length>6){const free=tail*tail;basis(out,6,.040*free,.021*free,.064*free,tail*4.5+id*1.57);}
  }

  function sculpt(T,geometry,fn,count,metadata){
    const p=geometry.attributes.position,targets=Array.from({length:count},()=>new Float32Array(p.count*3));
    const vectors=Array.from({length:count},()=>[0,0,0]);
    for(let i=0;i<p.count;i++){
      fn(vectors,p.getX(i),p.getY(i),p.getZ(i),metadata?.t?.[i]??0,metadata?.id?.[i]??0);
      for(let k=0;k<count;k++){const v=vectors[k],a=targets[k],j=i*3;a[j]=v[0];a[j+1]=v[1];a[j+2]=v[2];}
    }
    geometry.morphTargetsRelative=true;geometry.morphAttributes.position=targets.map(a=>new T.BufferAttribute(a,3));
    geometry.computeBoundingSphere();geometry.boundingSphere.radius+=.12;return geometry;
  }
  function skin(T,source,appendage=false){
    const mat=source.clone();mat.name=appendage?'风化表层 / 蜕离的纤维':'风化表层 / 局部形变';mat.extensions={...mat.extensions,derivatives:true};
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 livingRest;varying vec3 livingPoint;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nlivingRest=(modelMatrix*vec4(position,1.)).xyz;livingPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 livingRest;varying vec3 livingPoint;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`vec3 n0=cross(dFdx(livingRest),dFdy(livingRest));vec3 n1=cross(dFdx(livingPoint),dFdy(livingPoint));n0*=inversesqrt(max(.0000000001,dot(n0,n0)));n1*=inversesqrt(max(.0000000001,dot(n1,n1)));vec3 lifeSun=normalize(vec3(-115.,84.,90.));float bendLight=clamp(dot(n1-n0,lifeSun),-.54,.52);outgoingLight*=1.+.66*bendLight;${appendage?'outgoingLight*=.82+.20*max(0.,dot(n1,lifeSun));':''}\n#include <opaque_fragment>`);
    };mat.customProgramCacheKey=()=>appendage?'park-moving-fibers-v1':'park-moving-relief-v1';return mat;
  }
  function depthAt(form,source,u,y){
    const fx=clamp(u)*(form.c-1),fy=(1-clamp(y))*(form.r-1),a=Math.min(form.c-2,Math.floor(fx)),b=Math.min(form.r-2,Math.floor(fy)),kx=fx-a,ky=fy-b,p=source.attributes.position;
    const z0=p.getZ(b*form.c+a)*(1-kx)+p.getZ(b*form.c+a+1)*kx,z1=p.getZ((b+1)*form.c+a)*(1-kx)+p.getZ((b+1)*form.c+a+1)*kx;return z0*(1-ky)+z1*ky;
  }
  function finish(T,P,U,I){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g;}

  // Coordinates follow the large, identifiable strands of the original photograph.
  // Keep the relief attached to the moving surface at both ends.
  const tendrils=[
    [.011,[[.482,.093],[.461,.189],[.432,.317],[.468,.450],[.469,.548],[.426,.688],[.441,.761],[.495,.860],[.433,.965]]],
    [.0095,[[.557,.332],[.530,.438],[.507,.503],[.544,.636],[.542,.692],[.508,.773],[.528,.847],[.613,.937]]],
    [.008,[[.331,.248],[.300,.349],[.281,.446],[.265,.503],[.280,.596],[.236,.697],[.211,.816],[.157,.904]]],
    [.0077,[[.598,.222],[.642,.315],[.662,.432],[.684,.536],[.748,.600],[.760,.710],[.794,.798],[.873,.883]]],
    [.0068,[[.256,.426],[.218,.472],[.192,.550],[.148,.610],[.132,.675],[.132,.753],[.097,.832],[.047,.899]]],
    [.0069,[[.689,.363],[.727,.442],[.775,.499],[.811,.550],[.839,.620],[.850,.692],[.880,.737],[.900,.795]]],
    [.0060,[[.405,.183],[.370,.270],[.341,.355],[.328,.444],[.324,.525],[.340,.592],[.349,.682],[.343,.775]]]
  ];
  function rootFibers(T,form,source){
    const P=[],U=[],I=[],times=[],sideCount=9;
    tendrils.forEach(([radius,path],id)=>{
      const steps=path.length*6,curve=new T.CatmullRomCurve3(path.map(([u,v])=>new T.Vector3(u,1-v,0)),false,'centripetal'),knots=[];
      for(let i=0;i<=steps;i++){const f=i/steps,v=curve.getPointAt(f),leave=Math.sin(pi*f)**1.2;const z=depthAt(form,source,v.x,v.y)+radius*(.06+.56*leave);knots.push(new T.Vector3((v.x-.5)*form.w,v.y,z));}
      const line=new T.CatmullRomCurve3(knots,false,'centripetal'),frames=line.computeFrenetFrames(steps,false),base=P.length/3;
      for(let j=0;j<=steps;j++){const f=j/steps,C=line.getPointAt(f),uv=curve.getPointAt(f),D=curve.getTangentAt(f);const rad=radius*(.22+.78*(Math.sin(pi*f)**.42))*(.94+.10*Math.sin(f*26+id));
        for(let k=0;k<=sideCount;k++){const a=k/sideCount*pi*2,co=Math.cos(a),si=Math.sin(a),R=frames.normals[j].clone().multiplyScalar(co).addScaledVector(frames.binormals[j],si);P.push(C.x+R.x*rad,C.y+R.y*rad,C.z+R.z*rad);U.push(uv.x-D.y*co*rad/form.w,uv.y+D.x*co*rad);times.push(f);if(k<sideCount&&j<steps){const q=base+j*(sideCount+1)+k,h=q+sideCount+1;I.push(q,q+1,h,q+1,h+1,h);}}
      }
    });return sculpt(T,finish(T,P,U,I),mound,3,{t:times});
  }
  // Small strips sample actual worn cloth just inside the photograph's torn edge.
  // Each is attached at the upper stitch and has its own free tip, depth and lag.
  const scraps=[
    [.367,.366,-.051,.180,.026,.415,.335],[.620,.344,.040,.171,.023,.578,.349],
    [.327,.615,-.074,.210,.030,.406,.647],[.631,.605,.061,.188,.031,.598,.655],
    [.382,.709,-.021,.157,.023,.430,.709],[.561,.741,.060,.153,.019,.514,.717],
    [.438,.256,-.024,.161,.019,.433,.246]
  ];
  function hangingCloth(T,form,source){const P=[],U=[],I=[],times=[],ids=[];
    scraps.forEach(([u,v,dx,len,width,sampleU,sampleV],id)=>{const y0=1-v,z0=depthAt(form,source,u,y0),base=P.length/3,N=17,M=3;
      for(let j=0;j<=N;j++){const t=j/N,cy=y0-len*t,cx=(u-.5)*form.w+dx*t+Math.sin(t*5+id)*.012*t,cz=z0+.023*t+.009*Math.sin(t*6+id)*t;
        for(let k=0;k<=M;k++){const a=k/M-.5,r=width*(1-.67*t)*(1+.13*Math.sin(t*16+id));P.push(cx+a*r,cy-(j===N?.009*Math.sin(k*3+id):0),cz+Math.cos(a*5+id)*(.006+.009*t));U.push(sampleU+a*.038,sampleV>.5?1-sampleV-t*.087:1-sampleV-t*.069);times.push(t);ids.push(id);if(k<M&&j<N){const q=base+j*(M+1)+k,h=q+M+1;I.push(q,h,q+1,q+1,h,h+1);}}
      }
    });return sculpt(T,finish(T,P,U,I),effigy,8,{t:times,id:ids});}

  function build(T){
    const rigs=new Map(),figures=[];
    function put(id,parent,source,form,x,y,z,height,yaw,aspect){
      if(id!=='idol'&&id!=='tree'&&id!=='straw'&&id!=='straw-cross')return false;
      let rig=rigs.get(id);
      if(!rig){const shape=id==='idol'?mound:id==='tree'?tree:effigy;
        const body=sculpt(T,source.geometry.clone(),shape,id==='idol'?2:6),extra=id==='idol'?rootFibers(T,form,source.geometry):id==='straw'?hangingCloth(T,form,source.geometry):null;
        rig={body,extra,skin:skin(T,source.material),outer:extra?skin(T,source.material,true):null};rigs.set(id,rig);
      }
      const anchor=new T.Group();anchor.name=id==='idol'?'神体 · 缓慢呼吸':id==='tree'?'爱之树 · 活枝':'稻草遗迹 · 风中草偶';anchor.position.set(x,y,z);anchor.scale.set(height*aspect,height,height);anchor.rotation.y=yaw;parent.add(anchor);
      const body=new T.Mesh(rig.body,rig.skin);body.name=id==='idol'?'固定根床上的神体':id==='tree'?'扎根的树冠':'脚踝系着的草偶';anchor.add(body);const meshes=[body];
      if(rig.extra){const secondary=new T.Mesh(rig.extra,rig.outer);secondary.name=id==='idol'?'随呼吸起伏的表层根须':'从缝口垂下的布条';anchor.add(secondary);meshes.push(secondary);}
      // World placement supplies stable, different response delays to the nine effigies.
      const phase=id==='idol'?0:id==='tree'?(Math.abs(yaw)>.5?1.19:.16):x*.063-z*.047+yaw*.53;
      figures.push({id,meshes,phase,group:parent});return true;
    }
    function update(t){for(const f of figures){if(!f.group.visible)continue;const p=f.phase;let angles,level;
      if(f.id==='idol'){
        const belly=pressure(t),chest=pressure(t-.38);
        for(const mesh of f.meshes){
          const w=mesh.morphTargetInfluences;
          w[0]=belly;w[1]=chest;
          if(w.length===3)w[2]=pressure(t-.78);
        }
        continue;
      }else if(f.id==='tree'){
        angles=[t*.55+p,t*.76-p*.71,t*.60+p*.49];level=[.82+.18*Math.sin(t*.23),.77+.23*Math.cos(t*.25+p),.80+.20*Math.sin(t*.31)];
      }else{
        const wind=.53+.47*(.5+.5*Math.sin(t*.35+p*.36));angles=[t*.89+p,t*1.18+p*.73,t*2.10+p*1.24,t*2.72+p*1.11];level=[.60+.40*wind,.56+.44*wind,.43+.57*wind,.54+.46*wind];
      }
      for(const m of f.meshes){const w=m.morphTargetInfluences;for(let i=0;i<w.length/2;i++){w[2*i]=Math.sin(angles[i])*level[i];w[2*i+1]=Math.cos(angles[i])*level[i];}}
    }}return {put,update};
  }
  window.ParkLivingLandmarks={build};
})();
