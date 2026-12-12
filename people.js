/* Calibrated photographic portraits, articulated walking bodies and hand-posed park residents. */
(function () {
  "use strict";
  const path="assets/people/";
  const libraries=new WeakMap();
  function create(T) {
    if(libraries.has(T)) return libraries.get(T);
    const textureLoader=new T.TextureLoader(), textures=new Map(), surfaces=new Map(), geometry=new Map();
    const actors=[], waiting=[], imageJobs=[];
    const smallDisplay=window.matchMedia("(pointer:coarse)").matches&&window.innerWidth<960;
    function texture(file,color=true){
      const key=file+color;
      if(!textures.has(key)){
        let complete,failed;
        const ready=new Promise((resolve,reject)=>{complete=resolve;failed=reject;});
        imageJobs.push(ready);ready.catch(()=>{});
        const tex=textureLoader.load(path+file,loaded=>{
          const source=loaded.image,limit=color?1024:768,ratio=limit/Math.max(source.width,source.height);
          if(smallDisplay&&ratio<1){
            const canvas=document.createElement("canvas");canvas.width=Math.round(source.width*ratio);canvas.height=Math.round(source.height*ratio);
            const context=canvas.getContext("2d");context.imageSmoothingQuality="high";context.drawImage(source,0,0,canvas.width,canvas.height);
            loaded.image=canvas;loaded.needsUpdate=true;
          }
          complete();
        },undefined,failed);
        tex.flipY=false;tex.anisotropy=4;if(color)tex.colorSpace=T.SRGBColorSpace;
        textures.set(key,tex);
      }
      return textures.get(key);
    }
    function material(m){
      const key=JSON.stringify(m);
      if(!surfaces.has(key)){
        const v={color:m.tint||0xffffff,map:texture(m.color),roughness:m.skin?.67:.84,metalness:.005,vertexColors:true};
        if(m.balance)v.color=new T.Color(...m.balance);
        if(m.normal){v.normalMap=texture(m.normal,false);v.normalScale=new T.Vector2(m.skin?.84:.85,m.skin?.84:.85);}
        if(m.hair){v.side=T.DoubleSide;v.alphaTest=.24;v.alphaToCoverage=true;v.roughness=.59;}
        v.emissive=new T.Color(0x111111);v.emissiveMap=v.map;
        if(/^(Top_|Outfit_)/.test(m.name))v.side=T.DoubleSide;
        surfaces.set(key,new T.MeshStandardMaterial(v));
      }return surfaces.get(key);
    }
    const linenMap=texture("linen.webp"),oilMap=texture("oilcloth.webp"),giltMap=texture("gilt-icon.webp");
    linenMap.wrapS=oilMap.wrapS=oilMap.wrapT=T.RepeatWrapping;
    const linen=new T.MeshStandardMaterial({map:linenMap,color:0xf4f2ea,roughness:.91,side:T.DoubleSide});
    const linenBinding=new T.MeshStandardMaterial({color:0xaca899,roughness:.88});
    const wax=new T.MeshStandardMaterial({map:oilMap,color:0xc2c2b3,roughness:.56,side:T.DoubleSide});
    const darkFabric=new T.MeshStandardMaterial({color:0x272d30,roughness:.69,side:T.DoubleSide});
    const hatWool=new T.MeshStandardMaterial({map:oilMap,color:0x9daec3,roughness:.82,side:T.DoubleSide});
    const leather=new T.MeshStandardMaterial({color:0x26251f,roughness:.48});
    const brass=new T.MeshStandardMaterial({color:0xc5a258,metalness:.48,roughness:.42});
    const steel=new T.MeshStandardMaterial({color:0x8c928e,metalness:.58,roughness:.36});
    const gilt=new T.MeshStandardMaterial({map:giltMap,color:0xf0e7d6,metalness:.16,roughness:.55,alphaTest:.33,side:T.DoubleSide});
    const maskEdge=new T.MeshStandardMaterial({color:0x594732,roughness:.73,side:T.DoubleSide});
    const strap=new T.MeshStandardMaterial({color:0x302b25,roughness:.84});
    function cached(key,fn){if(!geometry.has(key))geometry.set(key,fn());return geometry.get(key);}
    function mesh(parent,g,m,x=0,y=0,z=0){
      const item=new T.Mesh(g,m);item.position.set(x,y,z);parent.add(item);return item;
    }
    function tube(points,r,closed=false){
      const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),closed,"centripetal");
      return new T.TubeGeometry(curve,Math.max(10,points.length*3),r,7,closed);
    }
    function line(parent,key,p,r,mat,x=0,y=0,z=0){
      return mesh(parent,cached(key,()=>tube(p,r)),mat,x,y,z);
    }
    function shell(rings,count,point){
      const pos=[],uv=[],idx=[];
      for(let j=0;j<=rings;j++){
        const t=j/rings;
        for(let i=0;i<=count;i++){
          const u=i/count;pos.push(...point(t,u*Math.PI*2));uv.push(u,1-t);
          if(j&&i){const k=j*(count+1)+i;idx.push(k-count-2,k-count-1,k,k-count-2,k,k-1);}
        }
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
    }
    function elliptical(x,y,z,rx,ry,rz,parent,m){
      const ball=mesh(parent,cached("ball",()=>new T.SphereGeometry(1,20,12)),m,x,y,z);
      ball.scale.set(rx,ry,rz);return ball;
    }
    function skirt(parent,num){
      const g=cached("skirt"+(num%2),()=>shell(20,80,(t,a)=>{
        const r=.262*(1-t)+.162*t+.010*Math.sin(t*Math.PI);
        const fold=(.014*Math.cos(a*13+.3*Math.sin(t*3.5)+num)+.008*Math.sin(a*21-t*1.3))*(1.1-.65*t);
        return [(r+fold)*Math.sin(a),.138+.895*t+.012*(1-t)*Math.sin(9*a+.25),-.014+(r*.76+fold)*Math.cos(a)];
      }));
      mesh(parent,g,linen);
      const band=cached("dress waist",()=>shell(3,50,(t,a)=>[(.166-.008*t)*Math.sin(a),1.011+.038*t,-.014+(.130-.005*t)*Math.cos(a)]));
      mesh(parent,band,linenBinding);
    }
    function raincoat(parent,variant){
      const measure=[[.45,.265,.195,-.006],[.75,.237,.174,.002],[.90,.212,.169,.005],[1.039,.191,.168,.008],[1.18,.190,.166,.014],[1.32,.227,.165,.021],[1.419,.243,.151,.024],[1.481,.143,.108,.035]];
      function outline(y) {
        let index=1;while(index<measure.length-1&&measure[index][0]<y)index++;
        const a=measure[index-1],b=measure[index],t=Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])));
        return a.map((n,k)=>n+(b[k]-n)*t);
      }
      function point(t,a,extra=0){
        const y=.45+1.031*t,[,rx,rz,cz]=outline(y);
        const gate=(.042+.48*Math.max(0,(y-1.19)/.291)**1.4+.10*(1-t)**4);
        const phi=gate+(Math.PI*2-gate*2)*a/(Math.PI*2);
        const fold=(.008*Math.cos(8*phi+t*.6)+.005*Math.cos(15*phi-.9))*(1-.68*t);
        return [(rx+fold+extra)*Math.sin(phi),y+(1-t)**3*.013*Math.cos(phi*5),(rz+fold+extra)*Math.cos(phi)+cz];
      }
      mesh(parent,cached("raincoat shell"+variant,()=>shell(41,72,(t,a)=>point(t,a))),wax);
      mesh(parent,cached("storm yoke"+variant,()=>shell(9,58,(t,a)=>point(.821+.179*t-.026*(1-t)*Math.max(0,Math.cos(a)),a,.005))),wax);
      const collar=cached("turned rain collar",()=>shell(5,38,(t,a)=>{
        const phi=.39+(Math.PI*2-.78)*a/(Math.PI*2),r=.110-.016*t+.012*Math.sin(t*Math.PI);
        return [r*Math.sin(phi),1.459+.093*t-.058*Math.max(0,Math.cos(phi))*t,.027+r*.85*Math.cos(phi)];
      }));mesh(parent,collar,wax);
      mesh(parent,cached("rain belt",()=>shell(3,55,(t,a)=>[.194*Math.sin(a),1.029+.033*t,.009+.174*Math.cos(a)])),wax);
      for(let j=0;j<6;j++){const y=1.32-j*.134,[,rx,rz,cz]=outline(y);elliptical(.044,y,cz+rz*.985+.003,.010,.010,.004,parent,leather);}
    }
    function umbrella(parent,data){
      const hand=data.joints.LeftHand,tip=data.joints.LeftHandMiddle3;
      const knuckle=data.joints.LeftHandMiddle1||hand.map((v,i)=>v+(tip[i]-v)*.55);
      const off=new T.Group();off.position.set(knuckle[0]-.015,knuckle[1]+.012,knuckle[2]+.018);off.rotation.z=-.045;off.rotation.x=.035;parent.add(off);
      const canopy=cached("umbrella canopy",()=>shell(14,96,(t,a)=>{
        const r=.55*(1-t),ribPhase=(1-Math.cos(8*a))*.5;
        return [r*Math.sin(a),.762+.225*(1-(1-t)**1.55)-.045*ribPhase*(1-t)**2,r*Math.cos(a)];
      }));mesh(off,canopy,darkFabric);
      line(off,"umbrella pole",[[0,-.013,0],[0,.35,0],[0,.97,0]],.005,steel);
      line(off,"umbrella hook",[[0,.01,0],[0,-.115,0],[-.018,-.148,0],[-.051,-.146,0],[-.067,-.112,0]],.009,leather);
      for(let j=0;j<8;j++){
        const points=[0,.07,.16,.25,.34,.43,.55].map(r=>[0,.758+.225*(1-(r/.55)**1.55),r]);
        const rib=line(off,"rain rib",points,.0026,steel);rib.rotation.y=j*Math.PI/4;
      }
      elliptical(0,.993,0,.009,.022,.009,off,leather);
      return off;
    }
    function serviceCap(head,data){
      const anatomy=portraits[data.photo],coords=anatomy.levels[0].attributes.position,anchor=new T.Group();
      anchor.position.set(...data.eye);anchor.quaternion.set(...data.headRotation);head.add(anchor);
      const centreZ=-.067;
      function rim(angle,extra=0){
        const u=((angle/(Math.PI*2)+.5)%1+1)%1,index=Math.round(u*anatomy.columns);
        const row=Math.round((.045-anatomy.bottom)/(anatomy.top-anatomy.bottom)*anatomy.rows),v=row*(anatomy.columns+1)+index;
        const x=coords.getX(v),z=coords.getZ(v),d=Math.hypot(x,z-centreZ);
        return [x+extra*x/d,.040+.0045*Math.cos(angle),z+extra*(z-centreZ)/d];
      }
      mesh(anchor,cached("fitted cap band",()=>shell(4,96,(t,a)=>{
        const [x,y,z]=rim(a,.006+t*.002);return [x,y+t*.025,z];
      })),leather);
      mesh(anchor,cached("fitted cap crown",()=>shell(21,96,(t,a)=>{
        const [x,y,z]=rim(a,.009);
        const radius=t<.66?1+.115*Math.sin(t/.66*Math.PI*.72):1.09*(1-((t-.66)/.34)**1.60);
        return [x*radius,y+.020+(anatomy.top+.013-(y+.020))*t-.005*Math.cos(a)*t*radius,centreZ+(z-centreZ)*radius];
      })),hatWool);
      const peak=cached("fitted cap visor",()=>{
        const P=[],index=[],steps=52;
        for(let j=0;j<2;j++)for(let row=0;row<2;row++)for(let i=0;i<=steps;i++){
          const a=(i/steps*2-1)*1.22,amount=row*Math.pow(Math.max(0,1-(a/1.22)**2),.70);
          const [x,y,z]=rim(a,.006);P.push(x+.016*amount*Math.sin(a),y+.002-.009*amount-.004*j,z+.056*amount*Math.cos(a));
        }
        const w=steps+1;
        for(let i=0;i<steps;i++){
          const a=i,b=w+i,c=2*w+i,d=3*w+i;
          index.push(a,b,a+1,b,b+1,a+1,c,c+1,d,d,c+1,d+1,b,d,b+1,d,d+1,b+1);
        }
        const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(P,3));g.setIndex(index);g.computeVertexNormals();return g;
      });
      mesh(anchor,peak,leather);
      const braid=[];
      for(let i=0;i<=12;i++){const a=(i/12*2-1)*1.16,[x,y,z]=rim(a,.010);braid.push([x,y+.015-.006*Math.cos(a),z]);}
      line(anchor,"braided hat binding",braid,.0026,leather);
      const [cx,cy,cz]=rim(0,.018);elliptical(cx,cy+.032,cz,.011,.012,.0035,anchor,brass);
      for(const side of [-1,1]){const [x,y,z]=rim(side*1.16,.011);elliptical(x,y+.013,z,.004,.0045,.004,anchor,brass);}
    }
    function accessories(name,head,body,data,variant){
      if(name==="driver"){
        serviceCap(head,data);
        const plate=mesh(body,cached("badge plate",()=>new T.BoxGeometry(.051,.014,.004)),brass,-.081,1.099,.092);
        plate.rotation.y=-.2;
      }
      if(name.startsWith("pilgrim")){
        skirt(body,variant);
        const part=maskGeometry();
        const eye=data.joints.LeftEye,origin=[-data.head[0],eye[1]-.167-data.head[1],eye[2]+.036-data.head[2]];
        const volume=new T.Group();volume.position.set(...origin);head.add(volume);
        mesh(volume,part.front,gilt).name='池畔金面';mesh(volume,part.back,maskEdge);
        const cuff=cached("mask strap",()=>tube([[-.079,.146,-.020],[-.091,.16,-.059],[-.087,.166,-.124],[0,.16,-.155],[.087,.166,-.124],[.091,.16,-.059],[.079,.146,-.020]],.0036));
        mesh(volume,cuff,strap);
      }
      if(name.startsWith("stranger")){
        raincoat(body,variant%2);
        if(variant%2)return umbrella(body,data);
      }
    }
    function maskGeometry(){
      return cached("carved gilt prop",()=>{
        const position=[],uv=[],indices=[],rim=[];
        const W=40,H=52;
        const widthCurve=[.04,.33,.49,.59,.70,.79,.86,.91,.95,.98,.99,1,.99,.96,.91,.80,.19];
        function half(t){
          const scaled=t*(widthCurve.length-1),k=Math.min(widthCurve.length-2,Math.floor(scaled));
          return widthCurve[k]+(widthCurve[k+1]-widthCurve[k])*(scaled-k);
        }
        function depth(x,y){
          const g=(cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));
          return -.049*x*x-.018*(y-.58)**2+.030*g(0,.57,.115,.26)+.027*g(0,.46,.16,.054)
            +.009*(g(-.39,.48,.24,.16)+g(.39,.48,.24,.16))-.010*(g(-.43,.67,.22,.055)+g(.43,.67,.22,.055))
            +.008*(g(-.41,.73,.27,.050)+g(.41,.73,.27,.050))+.007*g(0,.30,.29,.047)+.012*g(0,.11,.47,.093);
        }
        for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
          const t=j/H,u=i/W,x=(u*2-1)*half(t);
          position.push(x*.091,t*.271,depth(x,t));uv.push((x+1)*.5,1-t);
          if(j&&i){const k=j*(W+1)+i;indices.push(k-W-2,k-W-1,k,k-W-2,k,k-1);}
        }
        for(let j=0;j<=H;j++)rim.push(j*(W+1));for(let i=1;i<=W;i++)rim.push(H*(W+1)+i);
        for(let j=H-1;j>=0;j--)rim.push(j*(W+1)+W);for(let i=W-1;i>=1;i--)rim.push(i);
        const p=[],face=[];for(const idx of rim){const k=idx*3;p.push(position[k],position[k+1],position[k+2],position[k]*.993,position[k+1],position[k+2]-.006);}
        for(let i=0;i<rim.length;i++){const a=i*2,b=((i+1)%rim.length)*2;face.push(a,b,b+1,a,b+1,a+1);}
        const build=(pos,idx,tex)=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));if(tex)g.setAttribute("uv",new T.Float32BufferAttribute(tex,2));g.setIndex(idx);g.computeVertexNormals();return g;};
        return {front:build(position,indices,uv),back:build(p,face)};
      });
    }
    let catalog,portraits;
    const localIdentities=["walker0","walker1","walker2","walker3","walker4","walker5","walker6","walker7"];
    function typedView(buffer,offset,Type,count){return new Type(buffer,offset,count);}
    function photoSource(data,name){
      // Every visible skin texel has one immutable anatomical address. Camera position and
      // viewing angle never select a face image, facial feature, or source photograph.
      const uniforms=T.UniformsUtils.merge([T.UniformsLib.fog,{
        rearPhoto:{value:null},chin:{value:data.chin},eyeSpan:{value:data.eyeSpan},
        eyeA:{value:new T.Vector2(data.eyes[0][0],data.eyes[0][1])},
        eyeB:{value:new T.Vector2(data.eyes[1][0],data.eyes[1][1])},
        blink:{value:0},collarDelta:{value:new T.Matrix4()}
      }]);
      uniforms.rearPhoto.value=texture("portrait-"+name+".webp");
      return new T.ShaderMaterial({uniforms,fog:true,side:T.DoubleSide,
        vertexShader:[
          "#include <common>","#include <fog_pars_vertex>",
          "attribute float collarPin;uniform mat4 collarDelta;",
          "varying vec2 fixedUV;varying vec3 humanP;varying vec3 lightNormal;",
          "void main(){",
          "vec4 p=vec4(position,1.);",
          "vec4 mvPosition=modelViewMatrix*mix(p,collarDelta*p,collarPin);",
          "vec3 n=mix(normal,mat3(collarDelta)*normal,collarPin);",
          "fixedUV=uv;humanP=position;lightNormal=normalize(mat3(modelMatrix)*n);",
          "gl_Position=projectionMatrix*mvPosition;",
          "#include <fog_vertex>","}"
        ].join("\n"),
        fragmentShader:[
          "#include <common>","#include <fog_pars_fragment>",
          "uniform sampler2D rearPhoto;uniform vec2 eyeA,eyeB;uniform float chin,eyeSpan,blink;varying vec2 fixedUV;varying vec3 humanP;varying vec3 lightNormal;",
          "void main(){vec2 center=abs(humanP.x-eyeA.x)<abs(humanP.x-eyeB.x)?eyeA:eyeB;vec2 eye=(humanP.xy-center)/vec2(eyeSpan*.25,.0059);",
          "float inLid=(1.-smoothstep(.72,1.22,dot(eye,eye)))*smoothstep(-.024,-.005,humanP.z)*blink;",
          "vec3 color=texture2D(rearPhoto,fixedUV+vec2(0.,-.029*inLid)).rgb;",
          "float light=.82+.12*max(dot(normalize(lightNormal),normalize(vec3(-.42,.83,.34))),0.)+.038*lightNormal.y;",
          // The last skin rings unfold into the collar. Suppress stretched stubble there,
          // using the local diffuse colour of this same portrait and a soft jaw shadow.
          "float below=chin-humanP.y;",
          "float throat=smoothstep(.002,.024,below);",
          "float a=6.2831853*(fixedUV.x-.5);",
          "vec2 neckUV=vec2(.50+.17*sin(a),.89+.055*smoothstep(.012,.113,below));",
          "#if __VERSION__ >= 300",
          "vec3 neckBase=textureLod(rearPhoto,neckUV,5.).rgb;",
          "#else",
          "vec3 neckBase=texture2D(rearPhoto,neckUV,3.5).rgb;",
          "#endif",
          "color=mix(color,neckBase,.75*throat);",
          "float tendon=abs(sin(a))-(.73-2.5*min(max(below,0.),.13));",
          "float muscle=exp(-65.*tendon*tendon)*max(0.,cos(a));",
          "float cover=1.-smoothstep(.018,.087,below);",
          "float jawShade=(1.-smoothstep(-.014,.008,-below))*(1.-smoothstep(.002,.046,below));",
          "light*=1.+throat*(.125*muscle-.195*cover-.095*smoothstep(.081,.146,below))-.18*jawShade;",
          "gl_FragColor=vec4(color*light*(1.-.15*inLid*exp(-eye.y*eye.y*22.)),1.);",
          "#include <tonemapping_fragment>","#include <colorspace_fragment>","#include <fog_fragment>","}"
        ].join("\n")
      });
    }
    function unpackHeads(buf){
      const dv=new DataView(buf);if(dv.getUint32(0,false)!==0x574a5048)throw new Error("摄影头部格式错误");
      const size=dv.getUint32(4,true),start=8+size,schema=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,size)));
      for(const [name,d] of Object.entries(schema)){
        const w=d.columns,h=d.rows,n=(w+1)*(h+1),uv=new Float32Array(n*2);
        for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const k=j*(w+1)+i;uv[k*2]=i/w;uv[k*2+1]=1-j/h;}
        const pos=new T.Float32BufferAttribute(Float32Array.from(typedView(buf,start+d.p,Int16Array,n*3),v=>v/40000),3);
        const normal=new T.BufferAttribute(typedView(buf,start+d.n,Int8Array,n*3),3,true),wrap=new T.BufferAttribute(uv,2);
        d.levels=[1,2,4].map(step=>{
          const g=new T.BufferGeometry(),f=[];
          for(let i=step;i<=w;i+=step)for(let j=step;j<=h;j+=step){const k=j*(w+1)+i,s=(w+1)*step;f.push(k-s-step,k-s,k);if(j<h)f.push(k-s-step,k,k-step);}
          g.setAttribute("position",pos);g.setAttribute("normal",normal);g.setAttribute("uv",wrap);g.setIndex(f);g.computeBoundingSphere();return g;
        });d.mat=photoSource(d,name);
        if(d.hairHem){
          const h=d.hairHem,g=new T.BufferGeometry(),a=new Uint8Array(buf,start+h.alpha,h.count),colour=new Uint8Array(h.count*4).fill(255);
          for(let i=0;i<h.count;i++)colour[i*4+3]=a[i];
          g.setAttribute("position",new T.Float32BufferAttribute(Float32Array.from(new Int16Array(buf,start+h.positions,h.count*3),n=>n/40000),3));
          g.setAttribute("normal",new T.BufferAttribute(new Int8Array(buf,start+h.normals,h.count*3),3,true));
          g.setAttribute("uv",new T.BufferAttribute(new Uint16Array(buf,start+h.uv,h.count*2),2,true));
          g.setAttribute("color",new T.BufferAttribute(colour,4,true));
          g.setIndex(new T.BufferAttribute(new Uint16Array(buf,start+h.indices,h.indexCount),1));g.computeBoundingSphere();
          d.hemLevels=[g];
          // Stagger the sampling of the same continuous haircut instead of making it
          // disappear when a walker passes the medium-distance threshold.
          if((h.columns+1)*(h.rows+1)===h.count){
            for(const step of [3,8]){
              const shell=new T.BufferGeometry(),faces=[],width=h.columns+1;
              for(const [attr,value] of Object.entries(g.attributes))shell.setAttribute(attr,value);
              for(let j=0;j<h.rows;j+=step)for(let i=0;i<h.columns;i+=step){
                const end=Math.min(i+step,h.columns),next=Math.min(j+step,h.rows);
                const a=j*width+i,b=j*width+end,c=next*width+end,d=next*width+i;
                faces.push(a,b,c,a,c,d);
              }
              shell.setIndex(faces);shell.boundingSphere=g.boundingSphere;d.hemLevels.push(shell);
            }
          }
          d.hemMaterial=new T.MeshBasicMaterial({color:new T.Color(.87,.87,.87),map:texture(h.map),side:T.DoubleSide,vertexColors:true,alphaTest:.19,alphaToCoverage:true});
        }
      }
      portraits=schema;flushCast();
    }
    function photoHead(actor,head,data){
      const d=portraits[data.photo],lod=new T.LOD();
      // The close, middle and distant meshes all share the same measured and baked portrait UV.
      const mat=d.mat.clone();
      mat.uniforms.rearPhoto.value=d.mat.uniforms.rearPhoto.value;
      actor.photo=mat;lod.name="实景摄影头部";
      lod.position.set(...data.eye);lod.quaternion.set(...data.headRotation);
      for(let n=0;n<d.levels.length;n++){const face=new T.Mesh(d.levels[n],mat);face.name="实景脸部";lod.addLevel(face,[0,11,29][n]);}
      if(d.hemLevels){
        const tips=new T.LOD();
        d.hemLevels.forEach((g,i)=>{
          const hem=new T.Mesh(g,d.hemMaterial);hem.name="摄影短发发梢";
          tips.addLevel(hem,[0,9,27][i],.10);
        });
        lod.add(tips);
      }
      head.add(lod);actor.group.userData.identity=data.photo;
    }
    function walkingRig(data,body){
      const rig=data.gait,bones=rig.names.map((name,i)=>{
        const b=new T.Bone();b.name=name;
        const p=rig.pivots[i],parent=rig.parents[i],q=parent<0?[0,0,0]:rig.pivots[parent];
        b.position.set(p[0]-q[0],p[1]-q[1],p[2]-q[2]);b.rotation.order="YXZ";return b;
      });
      bones.forEach((b,i)=>{const parent=rig.parents[i];(parent<0?body:bones[parent]).add(b);});
      const inv=rig.pivots.map(p=>new T.Matrix4().makeTranslation(-p[0],-p[1],-p[2]));
      return {bones,rig,skeleton:new T.Skeleton(bones,inv),hipBase:bones[0].position.clone()};
    }
    function umbrellaGrip(walk,data){
      const p=walk.rig.pivots,shoulder=new T.Vector3(...p[2]),elbow=new T.Vector3(...p[4]),wrist=new T.Vector3(...p[6]);
      const target=new T.Vector3(.147,shoulder.y-.213,.253),hint=new T.Vector3(.25,shoulder.y-.32,-.083);
      const arm=elbow.clone().sub(shoulder),fore=wrist.clone().sub(elbow),axis=target.clone().sub(shoulder);
      const d=axis.length(),lengthA=arm.length(),lengthB=fore.length();axis.normalize();
      const plane=hint.sub(shoulder);plane.addScaledVector(axis,-plane.dot(axis)).normalize();
      const k=(lengthA*lengthA-lengthB*lengthB+d*d)/(2*d);
      const newElbow=shoulder.clone().addScaledVector(axis,k).addScaledVector(plane,Math.sqrt(Math.max(0,lengthA*lengthA-k*k)));
      const upper=new T.Quaternion().setFromUnitVectors(arm.normalize(),newElbow.clone().sub(shoulder).normalize());
      const lowerWorld=new T.Quaternion().setFromUnitVectors(fore.normalize().applyQuaternion(upper),target.clone().sub(newElbow).normalize()).multiply(upper);
      const lower=upper.clone().invert().multiply(lowerWorld);
      const handVector=new T.Vector3(...data.joints.LeftHandMiddle1).sub(wrist);
      const handWorld=new T.Quaternion().setFromUnitVectors(handVector.clone().normalize(),new T.Vector3(-.74,.24,.62).normalize());
      const hand=lowerWorld.clone().invert().multiply(handWorld);
      return {upper,lower,hand,palm:target.add(handVector.applyQuaternion(handWorld)).toArray()};
    }
    function stepPose(a){
      if(!a.walk)return;
      const {bones:b,rig,hipBase}=a.walk,h=a.phase,k=a.intensity,l=a.id==="walker2"||a.id==="walker5"?.82:1;
      const leg=[],swing=Math.cos(h);
      for(let i=0;i<2;i++){
        const q=h+(i?Math.PI:0),C=Math.cos(q),S=Math.sin(q),passing=Math.max(0,-S);
        const hip=(-.465*C+.035*S)*k*l,knee=(.075+.82*passing**1.5+.12*Math.max(S,0)**2)*k*l;
        const toe=(.17*Math.max(0,-C)-.18*Math.max(0,C))*k*l,foot=toe-hip-knee;
        b[8+i].rotation.x=hip;b[10+i].rotation.x=knee;b[12+i].rotation.x=foot;b[14+i].rotation.x=-.17*k*Math.max(0,-C)*Math.max(0,S);
        b[2+i].rotation.set(.345*C*k*l,0,(i?1:-1)*.021*k*(.3+Math.abs(S)),"YXZ");
        b[4+i].rotation.set(-(.09+.14*(1-C))*k*l,0,0,"YXZ");
        b[6+i].rotation.set(0,0,(i?1:-1)*Math.sin(q+.68)*k*.055,"YXZ");
        const p=rig.pivots,p0=p[8+i],p1=p[10+i],p2=p[12+i],p3=p[14+i];
        const height=p0[1]+(p1[1]-p0[1])*Math.cos(hip)-(p1[2]-p0[2])*Math.sin(hip)
          +(p2[1]-p1[1])*Math.cos(hip+knee)-(p2[2]-p1[2])*Math.sin(hip+knee)
          +(p3[1]-p2[1])*Math.cos(toe)-(p3[2]-p2[2])*Math.sin(toe);
        leg.push(height-p3[1]);
      }
      const floor=T.MathUtils.clamp(-Math.min(...leg),-.075,.075),side=Math.sin(h)*k*.010;
      b[0].position.copy(hipBase);b[0].position.y+=floor;b[0].position.x+=side;b[0].rotation.y=.067*swing*k;b[0].rotation.z=.018*Math.sin(h)*k;
      b[1].rotation.y=-.115*swing*k;b[1].rotation.x=.022*k;b[1].rotation.z=-.020*Math.sin(h)*k;
      if(a.grip&&a.showUmbrella){
        b[2].quaternion.copy(a.grip.upper);b[4].quaternion.copy(a.grip.lower);b[6].quaternion.copy(a.grip.hand);
        if(a.umbrella){a.umbrella.position.x=a.grip.palm[0]-.015+side;a.umbrella.position.y=a.grip.palm[1]+.012+floor;}
      }
      a.head.position.set(a.restHead[0]+side,a.restHead[1]+floor,a.restHead[2]+.011*k);
    }
    function unpack(buf){
      const dv=new DataView(buf);
      if(dv.getUint32(0,false)!==0x574a5033)throw new Error("人物模型格式错误");
      const size=dv.getUint32(4,true),start=8+size;
      const schema=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,size)));
      for(const data of Object.values(schema)){
        // The integrated portrait now extends to the clavicle on every body and outfit.
        data.parts=data.parts.filter(part=>part.mat.name!=="Throat");
        for(const part of data.parts){
          const g=new T.BufferGeometry();
          const P=new Int16Array(buf,start+part.p,part.n*3),N=new Int8Array(buf,start+part.v,part.n*3),UV=new Int16Array(buf,start+part.uv,part.n*2);
          g.setAttribute("position",new T.Float32BufferAttribute(Float32Array.from(P,n=>n/8192),3));
          g.setAttribute("normal",new T.BufferAttribute(N,3,true));
          g.setAttribute("uv",new T.Float32BufferAttribute(Float32Array.from(UV,n=>n/16384),2));
          if(part.skinIndex!==undefined){
            g.setAttribute("skinIndex",new T.BufferAttribute(new Uint8Array(buf,start+part.skinIndex,part.n*4),4));
            g.setAttribute("skinWeight",new T.BufferAttribute(new Uint8Array(buf,start+part.skinWeight,part.n*4),4,true));
          }
          const shadow=part.ao===undefined?new Uint8Array(part.n).fill(255):new Uint8Array(buf,start+part.ao,part.n);
          const rgb=new Uint8Array(part.n*3);for(let i=0;i<part.n;i++)rgb.fill(shadow[i],i*3,i*3+3);
          g.setAttribute("color",new T.BufferAttribute(rgb,3,true));
          g.setIndex(new T.BufferAttribute(new Uint16Array(buf,start+part.f,part.i),1));
          if(part.blink!==undefined){
            const B=new Int8Array(buf,start+part.blink,part.n*3);
            g.morphAttributes.position=[new T.Float32BufferAttribute(Float32Array.from(B,n=>n/4000),3)];g.morphTargetsRelative=true;
          }
          g.computeBoundingSphere();part.geom=g;part.surface=material(part.mat);
        }
      }
      catalog=schema;flushCast();
    }
    function flushCast(){if(catalog&&portraits){for(const a of waiting)assemble(a);waiting.length=0;}}
    function assemble(a){
      const data=catalog[a.id];if(!data)throw new Error("未知人物 "+a.id);
      const inner=new T.Group(),body=new T.Group(),head=new T.Group();inner.add(body,head);inner.scale.set(...(data.scale||[1,1,1]));a.group.add(inner);
      head.position.set(...data.head);a.head=head;a.restHead=data.head;
      if(data.gait)a.walk=walkingRig(data,body);
      for(const part of data.parts){
        let obj;
        if(a.walk&&part.skinIndex!==undefined){
          obj=new T.SkinnedMesh(part.geom,part.surface);obj.bind(a.walk.skeleton,new T.Matrix4());obj.boundingSphere=part.geom.boundingSphere.clone();obj.boundingSphere.radius+=.44;body.add(obj);
        }else obj=mesh(part.group==="head"?head:body,part.geom,part.surface);
        obj.name=part.mat.name;
        if(part.blink!==undefined)a.blinkers.push(obj);
      }
      photoHead(a,head,data);
      a.umbrella=accessories(a.id,head,body,data,a.variant);
      if(a.walk&&a.carry){a.grip=umbrellaGrip(a.walk,data);a.umbrella=umbrella(body,{joints:{LeftHandMiddle1:a.grip.palm}});}
      if(a.umbrella)a.umbrella.visible=a.showUmbrella;
      if(a.walk)stepPose(a);
      a.group.userData.head=head;a.group.userData.joints=data.joints;a.group.userData.modelReady=true;
      ParkNeckFit.attach(T,a.group,head,data,portraits[data.photo],a.walk?.skeleton);
    }
    function loadGeometry(file,parse){return new Promise((resolve,reject)=>new T.FileLoader().setResponseType("arraybuffer").load(path+file,b=>{try{parse(b);resolve();}catch(e){reject(e);}},undefined,reject));}
    const geometryLoaded=Promise.all([loadGeometry("cast.mesh",unpack),loadGeometry("portrait-heads.mesh",unpackHeads)]);
    const ready=geometryLoaded.then(()=>Promise.all(imageJobs)).then(()=>undefined);
    ready.catch(e=>console.error("人物资源加载失败",e));
    function make(kind,variant=0,options={}){
      const sequence=Math.abs(Math.trunc(Number(variant)||0));
      const id=kind==="local"||kind==="walker"?localIdentities[sequence%localIdentities.length]:kind==="pilgrim"||kind==="stranger"?kind+(sequence%2):kind;
      const group=new T.Group();group.name=kind;
      const a={id,variant:sequence,group,head:null,blinkers:[],yaw:0,pitch:0,phase:0,intensity:0,drift:(actors.length*1.71)%6.28,turnSet:false,carry:(kind==="local"||kind==="walker")&&options.umbrella===true,showUmbrella:options.umbrella!==false};
      group.userData.lookAtLocal=(yaw,pitch=0)=>{a.yaw=Math.max(-1.05,Math.min(1.05,Number(yaw)||0));a.pitch=Math.max(-.39,Math.min(.39,Number(pitch)||0));a.turnSet=true;};
      group.userData.setUmbrellaVisible=value=>{a.showUmbrella=!!value;if(a.umbrella)a.umbrella.visible=a.showUmbrella;if(a.walk)stepPose(a);};
      group.userData.setGait=(phase,intensity=1)=>{a.phase=Number(phase)||0;a.intensity=T.MathUtils.clamp(Number(intensity)||0,0,1.25);stepPose(a);};
      group.userData.strideLength=(id==="walker2"||id==="walker5")?1.08:1.27;
      group.userData.characterKind=kind;actors.push(a);if(catalog&&portraits)assemble(a);else waiting.push(a);return group;
    }
    function update(t,dt){
      const ease=1-Math.exp(-Math.min(dt||.016,.16)*5.3);
      for(const a of actors){
        if(!a.head)continue;
        const isOutside=a.id.startsWith("pilgrim")||a.id.startsWith("stranger")||a.id.startsWith("walker");
        const time=t+a.drift*1.42,interval=4.25+(a.drift*.23);
        const u=(time%interval)/.15,blink=u<1?Math.sin(u*Math.PI)**2:0;
        for(const eye of a.blinkers)eye.morphTargetInfluences[0]=blink;
        if(a.photo)a.photo.uniforms.blink.value=blink;
        const yaw=a.yaw+(a.turnSet?0:(isOutside?.011:.075)*Math.sin(t*.24+a.drift));
        const pitch=a.pitch+(isOutside?.006:.015)*Math.sin(t*.33+a.drift);
        a.head.rotation.order="YXZ";a.head.rotation.y+=(yaw-a.head.rotation.y)*ease;a.head.rotation.x+=(pitch-a.head.rotation.x)*ease;
        a.group.userData.syncNeck?.();
      }
    }
    const library={make,ready,update};libraries.set(T,library);return library;
  }
  window.ParkPeople={create};
})();
