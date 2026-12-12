/* A convex saloon mirror reflects each passenger's viewing ray into the live rear-facing capture. */
window.ParkMirror=function(T,renderer,scene,bus,people,screen){
  const target=new T.WebGLRenderTarget(384,196,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
  target.texture.colorSpace=T.SRGBColorSpace;
  const camera=new T.PerspectiveCamera(86,1.96,.08,95);
  camera.position.set(-.31,1.86,-4.738);camera.rotation.set(-.11,Math.PI+.032,0,'YXZ');camera.userData.parkWaterReflection=true;
  bus.add(camera);
  const viewBasis=new T.Matrix3();
  const mat=new T.ShaderMaterial({uniforms:{live:{value:target.texture},rearView:{value:viewBasis},lens:{value:camera.projectionMatrix}},
    vertexShader:`varying vec3 wp,nrm;varying vec2 uv0;void main(){
      vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;uv0=uv;
      vec3 convex=normalize(vec3((uv.x-.5)*.58,(uv.y-.5)*.25,1.));nrm=normalize(mat3(modelMatrix)*convex);
      gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform sampler2D live;uniform mat3 rearView;uniform mat4 lens;varying vec3 wp,nrm;varying vec2 uv0;
      void main(){vec3 ray=reflect(normalize(wp-cameraPosition),normalize(nrm));vec4 p=lens*vec4(rearView*ray,0.);
        vec2 u=p.xy/max(.001,p.w)*.5+.5;float a=smoothstep(-.05,.018,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));
        vec3 image=texture2D(live,clamp(u,.002,.998)).rgb;
        float edge=min(min(uv0.x,1.-uv0.x),min(uv0.y,1.-uv0.y));
        gl_FragColor=vec4(mix(vec3(.044,.052,.046),image*vec3(.82,.85,.79),a)*(.78+.22*smoothstep(0.,.033,edge)),1.);
        #include <colorspace_fragment>
      }`});
  const pane=new T.Mesh(new T.PlaneGeometry(.338,.128),mat);pane.position.set(-.309,1.864,-4.769);
  pane.rotation.set(.155,.05,0,'YXZ');bus.add(pane);
  const neverInAisle=people.make('stranger',1,{umbrella:false});neverInAisle.position.set(.005,0,2.79);
  neverInAisle.rotation.y=Math.PI;neverInAisle.visible=false;bus.add(neverInAisle);
  // The group portrait starts as an exposure inside this bus. Its extra sitter only appears in the print.
  const blankScreen=screen.map;
  const print=new T.WebGLRenderTarget(768,432,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  print.texture.colorSpace=T.SRGBColorSpace;
  const portraitCamera=new T.PerspectiveCamera(38,16/9,.07,18);
  portraitCamera.position.set(0,1.48,-3.35);portraitCamera.rotation.set(-.043,Math.PI,0,'YXZ');
  portraitCamera.userData.parkWaterReflection=true;bus.add(portraitCamera);
  const paper=new T.MeshBasicMaterial({map:new T.TextureLoader().load('assets/late-rituals/mask-family.webp'),alphaTest:.5,color:0xb5b4a6,side:T.DoubleSide});
  const maskShape=new T.PlaneGeometry(.196,.243,18,8);
  const coords=maskShape.getAttribute('position');
  for(let i=0;i<coords.count;i++)coords.setZ(i,-.038*(coords.getX(i)/.098)**2);
  const masks=[];
  let expose=false;
  function capturePortrait(){
    if(!masks.length){
      for(const actor of bus.children){
        if(!['riderF','riderM','riderRear'].includes(actor.userData.characterKind)&&actor!==neverInAisle)continue;
        const head=actor.getObjectByName('实景摄影头部');if(!head)continue;
        const mask=new T.Mesh(maskShape,paper);mask.position.set(0,-.016,.053);
        actor.userData.head.add(mask);
        mask.position.applyQuaternion(head.quaternion).add(head.position);
        mask.quaternion.copy(head.quaternion);
        masks.push(mask);
      }
    }
    const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate;
    const seat=neverInAisle.position.clone();
    neverInAisle.position.set(.015,.005,-2.21);neverInAisle.visible=true;
    for(const mask of masks)mask.visible=true;
    renderer.shadowMap.needsUpdate=false;
    try{renderer.setRenderTarget(print);renderer.clear();renderer.render(scene,portraitCamera);}
    finally{
      renderer.setRenderTarget(previous);renderer.shadowMap.needsUpdate=shadow;
      for(const mask of masks)mask.visible=false;
      neverInAisle.position.copy(seat);neverInAisle.visible=false;
    }
    screen.map=print.texture;screen.color.setRGB(1.05,1.04,.97);
    expose=false;
  }
  const center=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),size=new T.Vector2();
  let last=-100;
  return {
    shutter(){expose=true;},
    reset(){expose=false;screen.map=blankScreen;screen.color.setRGB(1,1,1);last=-100;},
    render(main,t,d){
    if(expose)capturePortrait();
    if(t<last)last=-100;
    pane.getWorldPosition(center);center.project(main);
    if(center.z<=0||center.z>1||Math.abs(center.x)>1.12||Math.abs(center.y)>1.12)return;
    renderer.getDrawingBufferSize(size);
    a.set(-.169,0,0).applyMatrix4(pane.matrixWorld).project(main);b.set(.169,0,0).applyMatrix4(pane.matrixWorld).project(main);
    const pixels=Math.abs(a.x-b.x)*.5*size.x;
    if(t-last<(pixels>110?.035:.095))return;last=t;
    const width=T.MathUtils.clamp(T.MathUtils.ceilPowerOfTwo(pixels*1.55),256,1024);
    target.setSize(width,Math.round(width/1.96));
    camera.updateWorldMatrix(true,false);viewBasis.setFromMatrix4(camera.matrixWorldInverse);
    const previous=renderer.getRenderTarget(),saved=renderer.shadowMap.needsUpdate;
    pane.visible=false;renderer.shadowMap.needsUpdate=false;neverInAisle.visible=(d>1022&&d<1232)||(d>2023&&d<2177);
    try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);}
    finally{renderer.setRenderTarget(previous);renderer.shadowMap.needsUpdate=saved;pane.visible=true;neverInAisle.visible=false;}
  }};
};
