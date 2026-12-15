/* Same horizon, solar bearing and travelling cloud field for the sky, ground and fog. */
window.ParkSkylight=function(T,horizon,sunOffset){
  const seed=new Uint8Array(256*256*4);
  let k=982013;
  function random(){k=(Math.imul(1664525,k)+1013904223)>>>0;return k/4294967296;}
  // Periodic octaves, packed once at load. No per-frame image noise or screen grain.
  const field=new Float32Array(65536);
  for(let n=4;n<=128;n*=2){
    const lattice=Float32Array.from({length:n*n},random);
    const sample=(x,y)=>lattice[(y%n)*n+x%n];
    const weight=.485*Math.pow(4/n,.80);
    for(let y=0;y<256;y++){
      const j=y*n/256,b=j|0,f=j-b,v=f*f*(3-2*f);
      for(let x=0;x<256;x++){
        const i=x*n/256,a=i|0,h=i-a,u=h*h*(3-2*h);
        const low=sample(a,b)*(1-u)+sample(a+1,b)*u;
        const high=sample(a,b+1)*(1-u)+sample(a+1,b+1)*u;
        field[256*y+x]+=weight*((1-v)*low+v*high-.5);
      }
    }
  }
  for(let j=0;j<65536;j++){
    seed[j*4]=Math.round(255*T.MathUtils.clamp(.5+field[j]*1.34,0,1));
    seed[j*4+1]=Math.round(255*T.MathUtils.clamp(.5+field[(j+33139)%65536]*1.34,0,1));
    seed[j*4+2]=seed[j*4];seed[j*4+3]=255;
  }
  const cloud=new T.DataTexture(seed,256,256);
  cloud.wrapS=cloud.wrapT=T.RepeatWrapping;cloud.generateMipmaps=true;
  cloud.minFilter=T.LinearMipmapLinearFilter;cloud.magFilter=T.LinearFilter;cloud.needsUpdate=true;
  const sun=sunOffset.clone().normalize(),clock={value:0};
  const lamps=[new T.Vector3(0,-1000,0),new T.Vector3(0,-1000,0)];
  let posts=[];
  const uniforms={parkHorizon:{value:horizon},parkWind:clock,parkCloud:{value:cloud},parkSun:{value:sun},parkLamp:{value:lamps}};
  const weather=`
    uniform sampler2D parkCloud;
    uniform float parkWind;
    uniform vec3 parkSun,parkLamp[2];
    uniform mat4 parkDistanceVP;
    uniform float parkDistanceTexel,parkDistanceGain;
    uniform sampler2D parkDistanceDepth;
    float distantShade(vec2 uv,float z){
      float d=dot(texture2D(parkDistanceDepth,uv),vec4(1./16777216.,1./65536.,1./256.,1.)*(255./256.));
      return smoothstep(.00027,.00069,z-d);
    }
    float distanceOcclusion(vec3 wp){
      if(parkDistanceGain<.001)return 0.;
      vec3 v=(parkDistanceVP*vec4(wp,1.)).xyz;
      float edge=min(min(v.x,v.y),min(1.-v.x,1.-v.y));
      if(edge<=0.||v.z<=0.||v.z>=1.)return 0.;
      vec2 o=vec2(.44,.79)*parkDistanceTexel;
      float p=distantShade(v.xy+o,v.z)+distantShade(v.xy-o,v.z)+
              distantShade(v.xy+vec2(o.y,-o.x),v.z)+distantShade(v.xy-vec2(o.y,-o.x),v.z);
      return p*.25*parkDistanceGain*smoothstep(.0,.09,edge);
    }
    vec2 cloudUV(vec3 p){
      return (p.xz-parkSun.xz*(p.y/parkSun.y)+parkWind*vec2(.52,-.31))*.0046;
    }
    float sunBreak(vec2 field){
      vec2 density=texture2D(parkCloud,field).rg;
      return smoothstep(.29,.69,density.x*.78+density.y*.22);
    }
  `;
  const sky=weather+`
    uniform sampler2D parkHorizon;
    vec3 parkHorizonColor(vec3 d){
      float lat=asin(clamp(d.y,-1.,1.));
      float u=atan(d.z,d.x)/6.2831853-.18, v=clamp(.5+lat/3.14159265,.001,.999);
      float cloudLayer=smoothstep(.13,.32,d.y);
      vec2 skyUV=vec2(u+.004*sin(parkWind*.063)*cloudLayer,v);
      // atan jumps by one turn at -X. Repeat wrapping fixes the coordinate,
      // but the mip level also needs the shortest distance across the seam.
      #if __VERSION__ >= 300
        vec2 dx=dFdx(skyUV),dy=dFdy(skyUV);
        dx.x-=floor(dx.x+.5);
        dy.x-=floor(dy.x+.5);
        vec3 c=textureGrad(parkHorizon,skyUV,dx,dy).rgb;
      #else
        // WebGL 1: sample both charts before selecting the continuous one.
        vec3 primary=texture2D(parkHorizon,skyUV).rgb;
        vec3 wrapped=texture2D(parkHorizon,vec2(fract(skyUV.x),v)).rgb;
        vec3 c=mix(primary,wrapped,step(.35,abs(u+.18)));
      #endif
      c=mix(c,texture2D(parkHorizon,vec2(.54,.978)).rgb,smoothstep(.93,.999,v));
      float value=dot(c,vec3(.213,.715,.072));
      float cosine=max(0.,dot(parkSun,d));
      float gold=pow(cosine,19.);
      float veil=smoothstep(.13,.65,value);
      float light=sunBreak(d.xz*.39+parkWind*vec2(.002,-.001));
      vec3 storm=c*vec3(.81,.96,1.08)*(.95+.35*cloudLayer*light);
      storm+=c*vec3(1.26,1.07,.86)*veil*cloudLayer*(.58+2.75*gold);
      storm+=vec3(1.,.80,.57)*pow(cosine,360.)*veil*(1.35+light*3.5);
      return mix(storm,vec3(.14,.18,.19),.13*(1.-smoothstep(.0,.092,abs(lat))));
    }
    vec3 parkLightSurface(vec3 color,vec3 wp,float photographic){
      float opening=sunBreak(cloudUV(wp));
      vec3 direct=mix(vec3(.56,.69,.80),vec3(1.26,1.14,.92),opening);
      vec3 n=normalize(cross(dFdx(wp),dFdy(wp))+vec3(0.,.0000002,0.));
      vec3 V=normalize(cameraPosition-wp);
      n=faceforward(n,-V,n);
      float nl=max(0.,dot(n,parkSun));
      vec3 incident=mix(vec3(1.),direct,.71+.21*photographic);
      incident*=1.+photographic*(nl-.38)*.48;
      float shadow=distanceOcclusion(wp)*smoothstep(22.,44.,distance(wp,cameraPosition));
      incident*=1.-shadow*(.30+.16*opening);
      float wet=pow(max(0.,dot(normalize(parkSun+V),n)),48.)*nl;
      vec3 extra=vec3(1.,.86,.64)*wet*photographic*(.018+.093*opening);
      for(int i=0;i<2;++i){
        vec3 delta=parkLamp[i]-wp;
        float r2=dot(delta,delta);
        float rolloff=1.-smoothstep(42.,210.,r2);
        incident+=vec3(1.,.55,.20)*max(0.,dot(n,delta*inversesqrt(1.+r2)))*rolloff*28./(r2+5.);
      }
      return color*incident+extra*(1.-shadow);
    }
  `;
  return {sky,weather,uniforms,sun,cloud,clock,lamps,
    setLamps(rows){posts=rows.map(p=>new T.Vector3(p[3],7.13,p[4]));},
    update(t,position){
      clock.value=t;
      let first=Infinity,second=Infinity;
      for(const p of posts){
        const gap=p.distanceToSquared(position);
        if(gap<first){second=first;first=gap;lamps[1].copy(lamps[0]);lamps[0].copy(p);}
        else if(gap<second){second=gap;lamps[1].copy(p);}
      }
    }
  };
};
