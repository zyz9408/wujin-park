/* Live interior reflection in the side pane. Express the reflection in coach
   coordinates so it remains fixed to the vehicle while passing the scenery. */
window.ParkWindowLight=function(T,renderer,main,coarse,hdr){
  const cabin=main.parent;
  const target=new T.WebGLRenderTarget(4,4,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  target.texture.colorSpace=hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace;
  const cam=new T.PerspectiveCamera(),VP=new T.Matrix4(),eye=new T.Vector3(),up=new T.Vector3();
  cam.userData.parkWaterReflection=true;
  const gaze=new T.Vector3(),origin=new T.Vector3(),aim=new T.Vector3(),normal=new T.Vector3();
  const prevEye=new T.Vector3(),prevRay=new T.Vector3(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
  const color=new T.Color(),size=new T.Vector2(),texel=new T.Vector2();
  const side={value:0},hidden=[];
  let stamp=-1000,last=0;
  function capture(scene,t){
    gaze.set(0,0,-1).applyQuaternion(main.quaternion);
    const s=Math.sign(gaze.x);
    if(Math.abs(gaze.x)<.15){side.value=0;return;}
    const moved=prevEye.distanceToSquared(main.position)>.00025||prevRay.distanceToSquared(gaze)>.00064;
    const interval=moved?(coarse?.063:.032):(coarse?.16:.093);
    if(last===s&&t>=stamp&&t-stamp<interval){side.value=s;return;}
    last=s;stamp=t;prevEye.copy(main.position);prevRay.copy(gaze);side.value=s;
    renderer.getDrawingBufferSize(size);
    const ratio=Math.min(coarse?.32:.46,(coarse?530:830)/size.x);
    target.setSize(Math.ceil(size.x*ratio),Math.ceil(size.y*ratio));
    texel.set(1/target.width,1/target.height);
    eye.copy(main.position);eye.x=2*s*1.226-eye.x;eye.applyMatrix4(cabin.matrixWorld);
    gaze.x*=-1;gaze.transformDirection(cabin.matrixWorld);
    up.set(0,1,0).applyQuaternion(main.quaternion);up.x*=-1;up.transformDirection(cabin.matrixWorld);
    cam.position.copy(eye);cam.up.copy(up);cam.lookAt(aim.copy(eye).add(gaze));cam.updateMatrixWorld();
    cam.projectionMatrix.copy(main.projectionMatrix);
    normal.set(-s,0,0).transformDirection(cabin.matrixWorld);
    origin.set(1.19*s,1.5,0).applyMatrix4(cabin.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal,origin).applyMatrix4(cam.matrixWorldInverse);
    const m=cam.projectionMatrix.elements;m[0]*=.91;m[5]*=.91;
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    clip.multiplyScalar(2/clip.dot(q));m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    VP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(cabin.matrixWorld);
    const original=renderer.getRenderTarget(),bg=scene.background,alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.needsUpdate;
    renderer.getClearColor(color);
    for(const o of scene.children)if(o!==cabin&&!o.isLight&&o.visible){hidden.push(o);o.visible=false;}
    try{
      scene.background=null;renderer.setClearColor(0,0);renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(target);renderer.render(scene,cam);
    }finally{
      renderer.setRenderTarget(original);renderer.setClearColor(color,alpha);scene.background=bg;
      for(const o of hidden)o.visible=true;
      hidden.length=0;renderer.shadowMap.needsUpdate=shadow;
    }
  }
  return {capture,uniforms:{paneVP:{value:VP},saloon:{value:target.texture},paneSide:side,panePixel:{value:texel}}};
};
