/* All intermediate lighting is scene-linear. Display conversion happens once, after the lens. */
window.ParkOptics = function(renderer,camera,environment) {
  const T=THREE;
  if(!renderer.capabilities.isWebGL2&&!renderer.extensions.has('WEBGL_depth_texture'))return null;
  const coarse=matchMedia('(pointer:coarse)').matches&&innerWidth<1000;
  const hdr=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
  const v=value=>({value});
  function surface(depth=false){
    const target=new T.WebGLRenderTarget(4,4,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:depth,generateMipmaps:false});
    target.texture.colorSpace=hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace;
    if(depth){
      target.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
      if(!coarse&&renderer.capabilities.isWebGL2){
        const gl=renderer.getContext(),s=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
        target.samples=Array.from(s||[]).filter(n=>n>1&&n<=4).sort((a,b)=>a-b)[0]||0;
      }
    }
    return target;
  }
  function dataTarget(w,h){return new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false});}
  const sceneColor=surface(true),lit=surface(),reflected=surface(),roadMask=dataTarget(4,4);
  const bloomHalf=surface(),bloomQuarter=surface(),bloomWide=surface();
  const meter=[dataTarget(1,1),dataTarget(1,1)];
  let meterIndex=0,lastTime=-1,tapUntil=-1;
  let acknowledge,fail;const ready=new Promise((r,j)=>{acknowledge=r;fail=j;});
  const glass=new T.TextureLoader().load('assets/world/rain-glass.webp',acknowledge,undefined,fail);
  const screen=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));
  quad.frustumCulled=false;screen.add(quad);
  const frame=v(new T.Vector2()),clip=v(new T.Vector2(camera.near,camera.far));
  const projection=v(camera.projectionMatrix),invProjection=v(camera.projectionMatrixInverse),viewRotation=v(new T.Matrix3());
  const seconds=v(0),cabinRotation=v(new T.Matrix3()),eye=v(camera.position),viewBasis=new T.Matrix4();
  const fullscreenVertex='varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const depthCode=`
    uniform sampler2D depthMap;uniform vec2 clip;
    float eyeDepth(float z){return clip.x/((1.-z)+z*(clip.x/clip.y));}
    float depthAt(vec2 p){return eyeDepth(texture2D(depthMap,p).r);}
  `;
  const reconstruct=`
    uniform mat4 invProjection;
    vec3 positionAt(vec2 uv){return vec3((uv*2.-1.)*vec2(invProjection[0][0],invProjection[1][1]),-1.)*depthAt(uv);}
  `;
  const pack=`
    vec2 encodePair(float x){x=clamp(x,0.,.99998);vec2 e=fract(x*vec2(1.,255.));e.x-=e.y/255.;return e;}
    float decodePair(vec2 p){return p.x+p.y/255.;}
  `;
  const lum='float luminance(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}';
  // Clip invalid half-float lighting samples before they can spread through the bloom pyramid.
  const hdrGuard=`
    vec3 cleanLight(vec3 c){
      if(!all(lessThan(abs(c),vec3(65000.))))return vec3(.025,.026,.024);
      return clamp(c,0.,36.);
    }`;
  function shader(uniforms,source,vertex=fullscreenVertex) {
    return new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,vertexShader:vertex,fragmentShader:source,toneMapped:false});
  }
  const metering=shader({depthMap:v(sceneColor.depthTexture),picture:v(sceneColor.texture),history:v(meter[0].texture),
    at:v(new T.Vector2(.5,.51)),clip,frame,settle:v(1),exposureSettle:v(1),guideDepth:v(-1),explicitTap:v(0),invProjection,cabinRotation,eye},`
    varying vec2 uv0;uniform sampler2D picture,history;uniform vec2 at,frame;uniform float settle,exposureSettle,guideDepth,explicitTap;
    uniform mat4 invProjection;uniform mat3 cabinRotation;uniform vec3 eye;
    ${depthCode} ${pack} ${lum} ${hdrGuard}
    float median3(float a,float b,float c){return max(min(a,b),min(max(a,b),c));}
    float paneDepth(vec2 u){
      vec3 viewRay=normalize((invProjection*vec4(u*2.-1.,1.,1.)).xyz),r=cabinRotation*viewRay;
      vec2 q=(vec2(mix(-1.226,1.226,step(0.,r.x)),mix(-5.13,5.14,step(0.,r.z)))-eye.xz)/(sign(r.xz+vec2(.000001))*max(abs(r.xz),vec2(.00001)));
      float t=min(q.x,q.y),y=eye.y+r.y*t;
      return y>.55&&y<2.12?t*(-viewRay.z):-10.;
    }
    void main(){
      vec2 px=vec2(1./frame.x,1./frame.y);
      float a=depthAt(at),h=median3(a,depthAt(at+px*vec2(13.,0.)),depthAt(at-px*vec2(13.,0.)));
      float k=median3(a,depthAt(at+px*vec2(0.,13.)),depthAt(at-px*vec2(0.,13.)));
      float zFocus=median3(h,k,a);
      if(explicitTap<.5&&guideDepth>0.){zFocus=guideDepth;}
      else if(explicitTap<.5&&abs(a-paneDepth(at))<.21){
        float reciprocal=0.,n=0.;
        for(int i=0;i<12;i++){float phi=float(i)*.523599;vec2 u=at+vec2(cos(phi)*.071,sin(phi)*.052);
          float z=depthAt(u),pd=paneDepth(u);
          if(pd>0.&&z>pd+.30){reciprocal+=1./clamp(z,2.,160.);n+=1.;}}
        if(n>0.)zFocus=n/reciprocal;
      }
      float focus=clamp(1./clamp(zFocus,.21,180.),1./180.,4.76);
      float wide=0.;
      for(int i=0;i<49;i++){float n=float(i);vec2 u=vec2(.5)+vec2(mod(n,7.)-3.,floor(n/7.)-3.)*vec2(.119,.105);
        wide+=log2(.014+min(2.2,luminance(cleanLight(texture2D(picture,u).rgb))));}
      float ev=clamp((log2(.128)-wide/49.)*.32,-.53,.52);
      vec4 old=texture2D(history,vec2(.5));
      focus=mix(decodePair(old.rg)*5.,focus,settle);ev=mix(decodePair(old.ba)*2.-1.,ev,exposureSettle);
      gl_FragColor=vec4(encodePair(focus/5.),encodePair((ev+1.)*.5));
    }`);
  const maskSize=v(new T.Vector2());
  const maskProgram=shader({depthMap:v(sceneColor.depthTexture),clip,size:maskSize,roadHydrology:v(environment.roadWetMap)},`
    uniform vec2 size;varying vec2 roadway;varying float roadZ;
    ${depthCode} ${ParkWetRoad.sampling}
    void main(){float front=depthAt(gl_FragCoord.xy/size);
      if(roadZ>front+clamp(roadZ*.005,.018,.48))discard;
      float w=roadWater(roadway);
      gl_FragColor=vec4(w,fract(roadway.x),0.,1.);}
  `,`varying vec2 roadway;varying float roadZ;void main(){roadway=uv;vec4 p=modelViewMatrix*vec4(position,1.);roadZ=-p.z;gl_Position=projectionMatrix*p;}`);
  maskProgram.side=T.DoubleSide;
  const roadScene=new T.Scene(),roadProxy=new T.Mesh(environment.road.geometry,maskProgram);
  roadScene.background=new T.Color(0);roadProxy.matrixAutoUpdate=false;
  environment.road.updateWorldMatrix(true,false);roadProxy.matrix.copy(environment.road.matrixWorld);roadScene.add(roadProxy);
  environment.puddles?.attachMask(roadScene);
  const rays=ParkRayLight(T,environment,{coarse,sceneColor,camera,frame,invProjection,projection,viewRotation,clip,depthCode,reconstruct,hdrGuard,surface,shader});
  const water=environment.puddles.material.uniforms;
  const ssr=shader({picture:v(sceneColor.texture),depthMap:v(sceneColor.depthTexture),mask:v(roadMask.texture),frame,
    reflectionVP:water.captureVP,offscreen:water.reflected,mirrorGain:water.reflectionGain,
    reflectionLevel:water.captureLevel,eyeMatrix:v(camera.matrixWorld),seconds,
    invProjection,projection,viewRotation,clip},`
    varying vec2 uv0;uniform sampler2D picture,mask;uniform vec2 frame;uniform mat4 projection;uniform mat3 viewRotation;
    uniform sampler2D offscreen;uniform mat4 reflectionVP,eyeMatrix;uniform float mirrorGain,reflectionLevel,seconds;
    ${depthCode}${reconstruct}
    vec2 ontoScreen(vec3 p){vec4 q=projection*vec4(p,1.);return q.xy/q.w*.5+.5;}
    void main(){
      float wet=texture2D(mask,uv0).r;if(wet<.075){gl_FragColor=vec4(0.);return;}
      vec3 p=positionAt(uv0);if(-p.z>105.){gl_FragColor=vec4(0.);return;}
      vec3 wp=(eyeMatrix*vec4(p,1.)).xyz;
      vec2 ripple=vec2(sin(wp.x*23.+wp.z*9.-seconds*2.),cos(wp.z*32.+seconds*1.7+wp.x*11.));
      ripple*=.006*(1.-smoothstep(5.,17.,-p.z));
      vec3 n=normalize(viewRotation*vec3(ripple.x,1.,ripple.y)),dir=reflect(normalize(p),n);
      float fresnel=.027+.973*pow(clamp(1.-dot(n,normalize(-p)),0.,1.),5.);
      vec3 begin=p+n*.030;float prev=0.,travel=.14,oldGap=-1.;
      vec4 result=vec4(0.);
      for(int i=0;i<${coarse?17:25};i++){
        float stepSize=.115+travel*${coarse?'.27':'.205'};travel+=stepSize;vec3 test=begin+dir*travel;
        if(test.z>-.12||travel>83.)break;
        vec2 uv=ontoScreen(test);if(min(uv.x,uv.y)<.007||max(uv.x,uv.y)>.993)break;
        float actual=depthAt(uv),gap=-test.z-actual;
        if(gap>=0.&&oldGap<.02&&actual>max(2.6,-p.z*.78)){
          float lo=prev,hi=travel;
          for(int j=0;j<4;j++){float mid=(lo+hi)*.5;vec3 mp=begin+dir*mid;vec2 mu=ontoScreen(mp);
            if(-mp.z>depthAt(mu))hi=mid;else lo=mid;}
          vec3 hit=begin+dir*hi;vec2 hu=ontoScreen(hit);float dz=abs(-hit.z-depthAt(hu));
          if(dz<.13+actual*.011+stepSize*.33){
            float border=min(min(hu.x,1.-hu.x),min(hu.y,1.-hu.y));
            float conf=smoothstep(.008,.073,border)*(1.-smoothstep(49.,85.,hi));
            vec2 blur=(.7+3.3*(1.-wet)+hi*.025)/frame;
            vec3 c=texture2D(picture,hu).rgb*.46;
            c+=(texture2D(picture,hu+blur*vec2(1.,.36)).rgb+texture2D(picture,hu-blur*vec2(1.,.36)).rgb)*.17;
            c+=(texture2D(picture,hu+blur*vec2(-.31,1.)).rgb+texture2D(picture,hu-blur*vec2(-.31,1.)).rgb)*.10;
            result=vec4(c,conf*wet*(.14+.80*fresnel));break;
          }
        }
        prev=travel;oldGap=gap;
      }
      vec4 q=reflectionVP*vec4(wp.x,2.*reflectionLevel-wp.y,wp.z,1.);
      vec2 planar=q.xy/max(.001,q.w)+ripple*.27;
      float edge=min(min(planar.x,1.-planar.x),min(planar.y,1.-planar.y));
      float fill=mirrorGain*smoothstep(.01,.11,edge)*(1.-smoothstep(48.,85.,-p.z));
      vec3 mirror=texture2D(offscreen,clamp(planar,.002,.998),1.3+2.35*(1.-wet)).rgb;
      vec3 color=mix(mirror,result.rgb,clamp(result.a*1.50,.0,.78));
      float energy=fill*wet*(.15+.72*fresnel);
      gl_FragColor=vec4(mix(result.rgb,color,fill),max(result.a,energy));
    }`);
  const windowLight=ParkWindowLight(T,renderer,camera,coarse,hdr);
  const compose=shader({...windowLight.uniforms,picture:v(sceneColor.texture),depthMap:v(sceneColor.depthTexture),rainGlass:v(glass),roadReflection:v(reflected.texture),
    roadMask:v(roadMask.texture),rayMap:v(rays.target.texture),raySize:rays.size,frame,clip,invProjection,cabinRotation,eye,seconds},`
    varying vec2 uv0;uniform sampler2D picture,rainGlass,roadReflection,roadMask;uniform vec2 frame;
    uniform vec3 eye;uniform mat3 cabinRotation;uniform float seconds;
    uniform sampler2D rayMap;uniform vec2 raySize;
    uniform mat4 paneVP;uniform sampler2D saloon;uniform float paneSide;uniform vec2 panePixel;
    ${depthCode}${reconstruct}${hdrGuard}
    float panelU(float z){
      if(z< -4.54)return (z+5.05)/.51;if(z< -3.11)return 1.-(z+4.54)/1.43;
      if(z< -1.43)return (z+3.11)/1.68;if(z<.22)return 1.-(z+1.43)/1.65;
      if(z<1.92)return (z-.22)/1.70;if(z<3.58)return 1.-(z-1.92)/1.66;return (z-3.58)/1.47;
    }
    float obstruction(vec3 p,vec3 n,vec2 delta,float range){
      vec3 to=positionAt(clamp(uv0+delta,.001,.999))-p;float l=length(to);
      return max(0.,dot(n,to)/max(l,.001)-.075)*max(0.,1.-l/range);
    }
    vec4 filteredLight(vec2 sampleUV,float depth){
      vec2 base=sampleUV*raySize-.5,b=floor(base),f=fract(base);
      vec4 acc=vec4(0.);float count=.0;
      for(int j=0;j<2;++j)for(int i=0;i<2;++i){
        vec2 corner=vec2(float(i),float(j));
        vec2 q=(b+corner+.5)/raySize;
        float delta=abs(depth-depthAt(q));
        vec2 coverage=mix(1.-f,f,corner);
        float w=coverage.x*coverage.y*(1.-smoothstep(.012,.05,delta/(.1+depth)));
        acc+=texture2D(rayMap,q)*w;count+=w;
      }
      return (acc+vec4(0.,0.,0.,.018))/(count+.018);
    }
    void main(){
      vec3 p=positionAt(uv0);float d=-p.z;vec2 px=1./frame;
      vec3 normal=normalize(cross(dFdx(p),dFdy(p))+vec3(0.,0.,.000001));
      normal=faceforward(normal,normalize(p),normal);
      float radius=clamp(.15+d*.026,.16,1.75);
      vec2 scale=clamp(radius*frame.y*.68/max(d,.1),1.,29.)*px;
      float ao=0.;
      if(d<70.){ao+=obstruction(p,normal,scale*vec2(.25,.05),radius);ao+=obstruction(p,normal,scale*vec2(-.23,.31),radius);
        ao+=obstruction(p,normal,scale*vec2(-.47,-.38),radius);ao+=obstruction(p,normal,scale*vec2(.53,-.37),radius);
        ao+=obstruction(p,normal,scale*vec2(.48,.75),radius);ao+=obstruction(p,normal,scale*vec2(-.88,.35),radius);
        ao+=obstruction(p,normal,scale*vec2(-.11,-.92),radius);ao+=obstruction(p,normal,scale*vec2(.95,.10),radius);}
      vec3 ray=cabinRotation*normalize(p);
      vec2 planeDistance=(vec2(mix(-1.226,1.226,step(0.,ray.x)),mix(-5.13,5.14,step(0.,ray.z)))-eye.xz)/
        (sign(ray.xz+vec2(.0000001))*max(abs(ray.xz),vec2(.00001)));
      float t=min(planeDistance.x,planeDistance.y);vec3 hit=eye+ray*t;
      bool side=planeDistance.x<=planeDistance.y;
      vec2 gu=side?vec2(panelU(hit.z),(hit.y-.72)/1.30):vec2(fract((hit.x+1.18)/1.18),(hit.y-.74)/1.29);
      float through=step(.0,t)*step(t*(-normalize(p).z)+.018,d)*step(.006,min(gu.x,gu.y))*step(max(gu.x,gu.y),.994);
      gu=clamp(gu,.002,.998);
      float film=texture2D(rainGlass,gu).r;
      vec2 slope=vec2(texture2D(rainGlass,gu+vec2(.0017,0.)).r-film,texture2D(rainGlass,gu+vec2(0.,.0025)).r-film);
      float lane=floor(gu.x*13.),seed=fract(sin(lane*16.31+4.)*1758.34);
      float y=1.-fract(seconds*(.020+seed*.035)+seed*6.51);
      vec2 drop=vec2((fract(gu.x*13.)-(.20+.58*seed))*2.85,(gu.y-y)*37.);
      float bead=(1.-smoothstep(.06,.23,dot(drop,drop)))*step(.59,seed);
      vec2 uv=clamp(uv0+through*(slope*.0027+drop*bead*.0011),.001,.999);
      vec3 col=texture2D(picture,uv).rgb;
      vec4 refl=texture2D(roadReflection,uv);
      col=mix(col,refl.rgb*.93,refl.a*smoothstep(.04,.33,texture2D(roadMask,uv).r));
      vec4 transfer=filteredLight(uv0,d);
      col=col*(1.-min(.17,ao*.062))*transfer.a+transfer.rgb;
      if(side&&through>.5&&paneSide*ray.x>.0){
        vec4 virtualImage=paneVP*vec4(hit,1.);
        vec2 g=virtualImage.xy/max(.001,virtualImage.w)*.5+.5+slope*.0017;
        float border=min(min(g.x,g.y),min(1.-g.x,1.-g.y));
        vec2 blur=panePixel*1.2;
        vec3 indoors=texture2D(saloon,g).rgb*.4;
        indoors+=(texture2D(saloon,g+blur).rgb+texture2D(saloon,g-blur).rgb+
          texture2D(saloon,g+vec2(blur.x,-blur.y)).rgb+texture2D(saloon,g-vec2(blur.x,-blur.y)).rgb)*.15;
        float fresnel=.038+.36*pow(1.-abs(ray.x),4.);
        float view=smoothstep(.0,.055,border)*smoothstep(.16,.34,abs(ray.x));
        col+=min(indoors,vec3(1.14))*view*fresnel*(1.+film*.2);
      }
      float veil=through*clamp((film-.035)*.22+bead*.033,0.,.20);
      col=mix(col,vec3(.28,.32,.32),veil);gl_FragColor=vec4(cleanLight(col),1.);
    }`);
  const down=shader({picture:v(lit.texture),texel:v(new T.Vector2()),threshold:v(0)},`
    varying vec2 uv0;uniform sampler2D picture;uniform vec2 texel;uniform float threshold;
    void main(){vec3 c=texture2D(picture,uv0).rgb*.32;
      c+=(texture2D(picture,uv0+texel*vec2(.87,1.26)).rgb+texture2D(picture,uv0-texel*vec2(.87,1.26)).rgb)*.17;
      c+=(texture2D(picture,uv0+texel*vec2(-1.33,.79)).rgb+texture2D(picture,uv0-texel*vec2(-1.33,.79)).rgb)*.17;
      if(threshold>.0){float peak=max(max(c.r,c.g),c.b);
        float knee=clamp(peak-threshold+.22,0.,.44);float excess=max(peak-threshold,knee*knee/.88);
        c*=max(0.,excess)/max(.001,peak);}
      gl_FragColor=vec4(c,1.);
    }`);
  const output=shader({picture:v(lit.texture),depthMap:v(sceneColor.depthTexture),meter:v(meter[0].texture),
    midBloom:v(bloomQuarter.texture),wideBloom:v(bloomWide.texture),clip,frame},`
    varying vec2 uv0;uniform sampler2D picture,meter,midBloom,wideBloom;uniform vec2 frame;
    ${depthCode}${pack}${lum}
    float circle(float z,float focus){float aperture=mix(.0058,.0092,smoothstep(.23,1.16,focus));return clamp((focus-1./max(z,.19))*min(frame.y*aperture,10.),-6.8,6.8);}
    vec3 filmic(vec3 c){
      mat3 inputMatrix=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
      mat3 outputMatrix=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      vec3 q=inputMatrix*c;
      return max(vec3(0.),outputMatrix*((q*(q+.0245786)-.000090537)/(q*(.983729*q+.4329510)+.238081)));
    }
    void main(){vec2 uv=uv0;vec4 settings=texture2D(meter,vec2(.5));
      float focus=decodePair(settings.rg)*5.,exposure=exp2(decodePair(settings.ba)*2.-1.);
      float centerDepth=depthAt(uv),coc=circle(centerDepth,focus),r=abs(coc);vec3 sample0=texture2D(picture,uv).rgb,col=sample0;
      if(r>.47){vec3 sum=sample0;float total=1.;
        for(int i=0;i<${coarse?8:15};i++){float j=float(i)+.5;
          float a=j*2.399963,disc=sqrt(j/${coarse?'8.':'15.'});
          vec2 dir=vec2(cos(a),sin(a));vec2 u=clamp(uv+dir*disc*r/frame,.001,.999);
          float z=depthAt(u),other=circle(z,focus);
          float similar=coc<0.?1.-smoothstep(.08,max(.20,centerDepth*.32),z-centerDepth):
                                  smoothstep(-.12,.06,(z-centerDepth)/max(centerDepth,.3));
          float w=similar*(.45+.55*smoothstep(.14,r,abs(other)));
          vec3 c=texture2D(picture,u).rgb;w*=1.+min(.45,max(luminance(c)-.5,0.)*.5);
          sum+=c*w;total+=w;}
        col=mix(sample0,sum/total,smoothstep(.47,1.22,r));}
      col+=texture2D(midBloom,uv).rgb*.092+texture2D(wideBloom,uv).rgb*.127;
      col=filmic(col*exposure*1.48);vec2 v=(uv-.5)*1.4;col*=1.-.091*dot(v,v);
      float light=luminance(col);col=mix(vec3(light),col,.91);
      col*=mix(vec3(.94,1.,1.035),vec3(1.024,1.,.963),smoothstep(.025,.52,light));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`);
  function draw(mat,to){quad.material=mat;renderer.setRenderTarget(to);renderer.render(screen,lens);}
  function downsample(from,to,threshold,spread){
    down.uniforms.picture.value=from.texture;down.uniforms.threshold.value=threshold;
    down.uniforms.texel.value.set(spread/from.width,spread/from.height);draw(down,to);
  }
  return {
    ready,hdr,
    guideFocus(metres){metering.uniforms.guideDepth.value=metres||-1;},
    focusAt(x,y){metering.uniforms.at.value.set(T.MathUtils.clamp(x,.03,.97),T.MathUtils.clamp(y,.03,.97));tapUntil=Math.max(0,lastTime)+3.2;},
    reset(){lastTime=-1;tapUntil=-1;metering.uniforms.at.value.set(.5,.51);},
    resize(){
      renderer.getDrawingBufferSize(frame.value);const w=frame.value.x,h=frame.value.y;
      sceneColor.setSize(w,h);lit.setSize(w,h);const divisor=coarse?3:2;
      const rw=Math.max(1,Math.ceil(w/divisor)),rh=Math.max(1,Math.ceil(h/divisor));
      reflected.setSize(rw,rh);roadMask.setSize(rw,rh);maskSize.value.set(rw,rh);rays.resize(rw,rh);
      for(const [target,d] of [[bloomHalf,3],[bloomQuarter,6],[bloomWide,13]])target.setSize(Math.max(1,Math.ceil(w/d)),Math.max(1,Math.ceil(h/d)));
    },
    render(scene,t){
      const now=Number.isFinite(t)?t:performance.now()*.001,delta=lastTime<0?5:now-lastTime;
      const fresh=lastTime<0||delta<0||delta>1.6;lastTime=now;
      seconds.value=now;viewRotation.value.setFromMatrix4(camera.matrixWorldInverse);
      cabinRotation.value.setFromMatrix4(viewBasis.makeRotationFromQuaternion(camera.quaternion));
      renderer.setRenderTarget(sceneColor);renderer.render(scene,camera);
      if(now>tapUntil)metering.uniforms.at.value.set(.5,.51);
      metering.uniforms.explicitTap.value=now<=tapUntil?1:0;
      metering.uniforms.settle.value=fresh?1:1-Math.exp(-Math.min(.22,Math.max(.001,delta))*4.8);
      metering.uniforms.exposureSettle.value=fresh?1:1-Math.exp(-Math.min(.22,Math.max(.001,delta))*1.60);
      metering.uniforms.history.value=meter[meterIndex].texture;meterIndex=1-meterIndex;draw(metering,meter[meterIndex]);
      output.uniforms.meter.value=meter[meterIndex].texture;
      windowLight.capture(scene,now);
      rays.render(draw);
      renderer.setRenderTarget(roadMask);renderer.render(roadScene,camera);draw(ssr,reflected);draw(compose,lit);
      downsample(lit,bloomHalf,hdr?.80:.64,1.5);downsample(bloomHalf,bloomQuarter,0,2.5);downsample(bloomQuarter,bloomWide,0,3.0);
      draw(output,null);
    }
  };
};
