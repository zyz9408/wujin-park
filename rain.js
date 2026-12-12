window.ParkRain = function(T,scene) {
  const count=720,seeds=[],corners=[];
  let seed=419721;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<count;i++){
    const a=[rnd(),rnd(),rnd()];seeds.push(...a,...a);corners.push(0,1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(seeds,3));g.setAttribute('tip',new T.Float32BufferAttribute(corners,1));
  const u={t:{value:0},busXZ:{value:new T.Vector2()},axis:{value:new T.Vector2(1,0)}};
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,
    vertexShader:`attribute float tip;uniform float t;uniform vec2 busXZ,axis;varying float alpha;
      void main(){
        float travel=t*(3.8+position.x*2.7);
        vec2 xz=mod(position.xz*54.+vec2(t*.49,t*.17)-busXZ+27.,54.)-27.+busXZ;
        float y=mod(position.y*12.-travel,12.);
        vec2 rel=xz-busXZ;float lateral=dot(rel,axis),along=dot(rel,vec2(-axis.y,axis.x));
        float inside=(1.-step(1.43,abs(lateral)))*(1.-step(5.58,abs(along)));
        alpha=(1.-inside)*(.045+.11*position.z)*(1.-smoothstep(17.,27.,length(rel)))*smoothstep(0.,.28,y);
        vec3 p=vec3(xz.x-tip*.042,y+tip*(.12+.14*position.x),xz.y-tip*.019);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.52,.61,.61,alpha);
      #include <colorspace_fragment>
    }`});
  const rain=new T.LineSegments(g,mat);rain.frustumCulled=false;rain.renderOrder=2;scene.add(rain);
  return {update(t,bus,p){u.t.value=t;u.busXZ.value.set(bus.position.x,bus.position.z);u.axis.value.set(p.rx,p.rz);}};
};
