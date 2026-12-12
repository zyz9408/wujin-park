/* The eye ray integrates light through the cloud field and light-space depth.
   The first diffuse hit and small contact shadows use the camera depth buffer.
   Geometry beyond the view is available to the fog through the sun's shadow map. */
window.ParkRayLight=function(T,environment,inputs){
  const {coarse,sceneColor,camera,frame,invProjection,projection,viewRotation,clip,depthCode,reconstruct,hdrGuard,surface,shader}=inputs;
  const sky=environment.skyLight;
  const target=surface(),size={value:new T.Vector2()};
  const controls={value:new T.Vector3(1,1,1)};
  const pass=shader({
    ...sky.uniforms,depthMap:{value:sceneColor.depthTexture},picture:{value:sceneColor.texture},
    lightDepth:{value:null},lightSpace:{value:environment.sun.shadow.matrix},
    eyeMatrix:{value:camera.matrixWorld},viewRotation,invProjection,projection,clip,frame,effect:controls
  },`
    varying vec2 uv0;
    uniform mat4 lightSpace,eyeMatrix,projection;
    uniform mat3 viewRotation;
    uniform vec2 frame;
    uniform vec3 effect;
    uniform sampler2D picture,lightDepth;
    ${sky.weather}
    ${depthCode}
    ${reconstruct}
    ${hdrGuard}
    float shadowAt(vec3 coord){
      float edge=min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y));
      if(edge<0.||coord.z<=0.||coord.z>=1.)return 1.;
      float h=dot(texture2D(lightDepth,coord.xy),vec4(1./16777216.,1./65536.,1./256.,1.)*(255./256.));
      return 1.-smoothstep(.00042,.0015,coord.z-h)*smoothstep(.0,.08,edge);
    }
    // First crossing of the depth surface with finite thickness. Reject silhouette jumps.
    float trace(vec3 start,vec3 stepRay,float thickness,out vec2 hit){
      hit=vec2(.5);
      for(int k=1;k<=${coarse?4:6};k++){
        float j=float(k);
        vec3 s=start+stepRay*(j*(.32+.114*j));
        if(s.z>=-.12)break;
        vec2 u=vec2(projection[0][0],projection[1][1])*s.xy/(-s.z)*.5+.5;
        float border=min(min(u.x,u.y),min(1.-u.x,1.-u.y));
        if(border<=.001)break;
        float gap=-s.z-depthAt(u);
        if(gap>0.){
          float confidence=1.-smoothstep(thickness*.48,thickness*(.82+.22*j),gap);
          if(confidence>0.){hit=u;return confidence*smoothstep(.0,.046,border)*(1.-.109*j);}
        }
      }
      return 0.;
    }
    void main(){
      vec3 p=positionAt(uv0);
      vec3 eye=eyeMatrix[3].xyz,ray=normalize(mat3(eyeMatrix)*p);
      float path=length(p);
      vec3 dx=dFdx(p),dy=dFdy(p);
      vec3 n=normalize(cross(dx,dy)+vec3(.0,.0,1.e-9));
      n=faceforward(n,normalize(p),n);
      vec3 bounce=vec3(0.);
      float transmission=1.;
      if(path<82.){
        vec3 sunVS=viewRotation*parkSun;
        vec2 hit;float bias=.006+.0028*path;
        float reach=clamp(.24+path*.055,.25,2.4);
        vec3 surface=p+n*bias*1.38;
        float contact=trace(surface,sunVS*reach*.24,.075+.020*path,hit);
        float fall=1.-smoothstep(45.,82.,path);
        transmission-=effect.x*fall*contact*.49*smoothstep(.06,.48,dot(n,sunVS));
        // Cosine-weighted hemisphere quadrature, without frame jitter or colour history.
        vec3 side=normalize(cross(n,abs(n.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.)));
        vec3 along=cross(n,side);
        vec3 indirect=vec3(0.);float cover=0.;
        for(int k=0;k<${coarse?3:5};k++){
          float phi=float(k)*${coarse?'2.094395':'1.256637'}+.37;
          vec3 omega=.53*n+.848*(side*cos(phi)+along*sin(phi));
          float f=trace(surface,omega*reach*.31,.105+path*.036,hit);
          if(f>0.){
            vec3 incoming=min(vec3(1.7),cleanLight(texture2D(picture,hit).rgb));
            indirect+=f*incoming;cover+=f;
          }
        }
        vec3 albedo=clamp(cleanLight(texture2D(picture,uv0).rgb)*2.3+.085,.085,.9);
        bounce+=indirect*albedo*(${coarse?'.28':'.17'}*fall*effect.y);
        transmission*=1.-min(.27,cover*${coarse?'.115':'.075'})*fall*effect.y;
      }
      // Low rain haze. Integrate single scattering up to the actual depth of the pixel.
      vec3 glow=vec3(0.);
      if(path>1.35){
        float len=min(path,175.);
        float cosSun=max(0.,dot(ray,parkSun));
        float phi=.35+pow(cosSun,5.)*1.27+pow(cosSun,45.)*2.75;
        float trans=1.,light=0.,mist=0.;
        vec3 shadowStart=(lightSpace*vec4(eye,1.)).xyz;
        vec3 shadowStep=mat3(lightSpace)*ray;
        vec3 farStart=(parkDistanceVP*vec4(eye,1.)).xyz;
        vec3 farStep=mat3(parkDistanceVP)*ray;
        float count=${coarse?'8.':'16.'};
        for(int i=0;i<${coarse?8:16};i++){
          float f=(float(i)+.5)/count;
          float travel=(.38+.62*f)*f*len;
          float ds=(.38+1.24*f)*len/count;
          vec3 samplePoint=eye+ray*travel;
          float height=max(.0,samplePoint.y);
          float low=exp(-height*.31);
          vec2 moving=samplePoint.xz*vec2(.012,.020)+parkWind*vec2(.0073,-.0031);
          float wisp=texture2D(parkCloud,moving).g;
          float rho=(.00086+.0048*low*smoothstep(.24,.75,wisp))*exp(-height*.026);
          float density=rho*ds*smoothstep(.75,3.25,travel);
          float cloud=sunBreak(cloudUV(samplePoint));
          float visible=shadowAt(shadowStart+shadowStep*travel);
          vec3 farPoint=farStart+farStep*travel;
          if(travel>24.&&parkDistanceGain>.01&&min(farPoint.x,farPoint.y)>.0&&max(farPoint.x,farPoint.y)<1.){
            visible*=1.-parkDistanceGain*distantShade(farPoint.xy,farPoint.z)*smoothstep(24.,42.,travel);
          }
          float energy=trans*(1.-exp(-density));
          light+=energy*visible*cloud*cloud;
          mist+=energy;
          trans-=energy;
        }
        float weather=1.-smoothstep(160.,470.,path)*.57;
        transmission*=1.-effect.z*mist*weather;
        glow=(vec3(.133,.174,.20)*mist+vec3(.91,.737,.50)*light*phi)*weather;
        for(int i=0;i<2;i++){
          vec3 toLamp=parkLamp[i]-eye;
          float alongRay=clamp(dot(toLamp,ray),0.,len);
          vec3 delta=ray*alongRay-toLamp;
          float halo=exp(-dot(delta,delta)*1.15)*smoothstep(.1,1.6,alongRay)*(1.-smoothstep(25.,56.,alongRay));
          glow+=vec3(.23,.102,.033)*halo;
        }
      }
      gl_FragColor=vec4(cleanLight(bounce+glow*effect.z),transmission);
    }
  `);
  return {target,size,controls,
    resize(w,h){size.value.set(w,h);target.setSize(w,h);},
    render(draw){
      pass.uniforms.lightDepth.value=environment.sun.shadow.map?.texture||null;
      draw(pass,target);
    }
  };
};
