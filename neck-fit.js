/* Continue the head's existing rings into the shirt, in the coordinate system of the clothed body.
   One set of triangles and one continuous skin chart cross the jaw. The collar end follows Spine2. */
window.ParkNeckFit=(()=>{
  const fitted=new WeakMap();
  const smooth=(lo,hi,x)=>{
    const a=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));
    return a*a*(3-2*a);
  };
  // Vertical offset from the base of the neck, lateral radius, front, nape, in metres.
  const profiles={
    openMan:[
      [-.090,.059,.080,-.039],[-.055,.071,.075,-.042],[-.035,.071,.071,-.043],
      [-.012,.068,.068,-.048],[.009,.062,.066,-.053],[.030,.060,.067,-.052],[.052,.059,.068,-.048]],
    jacket:[
      [-.088,.071,.074,-.053],[-.057,.071,.068,-.055],[-.032,.067,.061,-.056],
      [-.011,.062,.060,-.059],[.009,.056,.064,-.058],[.030,.055,.063,-.052],[.052,.054,.065,-.045]],
    openWoman:[
      [-.146,.072,.119,-.034],[-.107,.085,.109,-.036],[-.075,.085,.096,-.038],[-.050,.078,.077,-.039],
      [-.023,.066,.061,-.043],[0,.058,.051,-.043],[.024,.051,.047,-.043],[.052,.051,.048,-.044]],
    lowNeck:[
      [-.139,.072,.108,-.033],[-.105,.085,.094,-.034],[-.076,.083,.082,-.035],
      [-.042,.077,.068,-.037],[-.014,.068,.057,-.039],[.008,.055,.050,-.040],[.040,.051,.048,-.043]],
    crewTee:[
      [-.100,.070,.081,-.027],[-.064,.079,.071,-.031],[-.044,.078,.066,-.033],
      [-.015,.072,.063,-.041],[.009,.058,.061,-.039],[.030,.055,.061,-.042],[.052,.055,.065,-.043]]
  };
  function dimensions(rows,y){
    let b=1;
    while(b<rows.length-1&&y>rows[b][0])b++;
    const a=rows[b-1],c=rows[b],t=Math.max(0,Math.min(1,(y-a[0])/(c[0]-a[0])));
    return [1,2,3].map(k=>a[k]+(c[k]-a[k])*t);
  }
  function refit(T,data,portrait,rest){
    const shirt=data.parts.find(part=>/^(Outfit|Top_)/.test(part.mat.name))?.mat.name;
    const woman=['mei','yun','lan'].includes(data.photo);
    let profile=woman?profiles.openWoman:profiles.openMan;
    if(shirt==='Top_tee')profile=woman?profiles.lowNeck:profiles.crewTee;
    if(!woman&&(shirt?.startsWith('Outfit')||data.photo==='zhou'))profile=profiles.jacket;
    const neck=new T.Vector3(...data.joints.Neck),toFace=rest.clone().invert();
    const source=portrait.levels[0],pos=source.attributes.position.clone();
    const weights=new Float32Array(pos.count),p=new T.Vector3(),target=new T.Vector3();
    const w=portrait.columns,h=portrait.rows;
    const right=new T.Vector3(1,0,0).transformDirection(rest);
    const forward=new T.Vector3(0,0,1).transformDirection(rest);
    const rawY=portrait.bottom,span=portrait.top-rawY;
    const shoulderRow=16;const spread=profile[0][0];
    // Finish the blend at every column, including the higher hairline on the nape.
    // A fixed row cut-off can leave adjacent rings at different radii on tall heads.
    for(let j=0;j<=h&&rawY+span*j/h<portrait.chin+.056;j++){
      for(let i=0;i<=w;i++){
        const k=j*(w+1)+i,angle=(i/w-.5)*Math.PI*2;
        p.fromBufferAttribute(pos,k).applyMatrix4(rest).sub(neck);
        const side=Math.sin(angle),front=Math.cos(angle),back=1-smooth(-.88,.27,front);
        const cut=portrait.chin+back*.051,originalY=rawY+span*j/h;
        const fit=1-smooth(cut-.027,cut+.005,originalY);
        if(fit<=0)continue;
        // The first ring sits below the deepest visible V of the specific outfit.
        const y=p.y+Math.min(0,spread-(rawY+rest.elements[13]-neck.y))*(1-smooth(0,shoulderRow,j));
        const [rx,zFront,zBack]=dimensions(profile,y);
        const sterno=.0025*Math.exp(-Math.pow((Math.abs(side)-.62)/.17,2))*Math.max(0,front);
        const rotation=1-smooth(.006,.074,y);
        const u=side*rx,v=front*(zFront-zBack)*.5;
        const x=T.MathUtils.lerp(u*right.x+v*forward.x,u,rotation);
        const z=T.MathUtils.lerp(u*right.z+v*forward.z,v,rotation)+(zFront+zBack)*.5+sterno;
        target.set(x,y,z);p.lerp(target,fit);
        const pin=1-smooth(-.012,.063,p.y);
        weights[k]=pin*(1-smooth(.025,.077,p.y)*Math.max(0,front));
        p.add(neck).applyMatrix4(toFace);pos.setXYZ(k,p.x,p.y,p.z);
      }
    }
    const positions=new T.BufferGeometry();positions.setIndex(source.index);positions.setAttribute('position',pos);
    positions.computeVertexNormals();
    const n=positions.attributes.normal,vec=new T.Vector3(),v=new T.Vector3();
    for(let j=0;j<=h;j++){
      const k=j*(w+1),last=k+w;
      vec.fromBufferAttribute(n,k).add(v.fromBufferAttribute(n,last)).normalize();
      for(const a of [k,last])n.setXYZ(a,vec.x,vec.y,vec.z);
    }
    const pin=new T.BufferAttribute(weights,1);
    return portrait.levels.map(level=>{
      const g=new T.BufferGeometry();
      for(const [name,attr] of Object.entries(level.attributes))g.setAttribute(name,attr);
      g.setAttribute('position',pos);g.setAttribute('normal',n);g.setAttribute('collarPin',pin);
      g.setIndex(level.index);g.computeBoundingSphere();g.boundingSphere.radius+=.07;
      return g;
    });
  }
  function attach(T,actor,head,data,portrait,skeleton){
    const lod=head.children.find(c=>c.isLOD);
    const rest=new T.Matrix4().compose(new T.Vector3(...data.head).add(lod.position),lod.quaternion,new T.Vector3(1,1,1));
    if(!fitted.has(data))fitted.set(data,refit(T,data,portrait,rest));
    const levels=fitted.get(data);
    lod.levels.forEach(({object},i)=>{object.geometry=levels[i];});
    const skin=lod.levels[0].object.material;
    const delta=skin.uniforms.collarDelta.value,spinePose=new T.Matrix4(),pose=new T.Matrix4();
    const shoulder=skeleton?.bones[1],hip=skeleton?.bones[0],bind=skeleton?.boneInverses[1];
    const sync=()=>{
      if(!actor.visible||!actor.parent?.visible)return;
      head.updateMatrix();lod.updateMatrix();
      pose.multiplyMatrices(head.matrix,lod.matrix);
      delta.copy(pose).invert();
      if(shoulder){hip.updateMatrix();shoulder.updateMatrix();spinePose.multiplyMatrices(hip.matrix,shoulder.matrix).multiply(bind);delta.multiply(spinePose);}
      delta.multiply(rest);
    };
    actor.userData.syncNeck=sync;sync();
  }
  return {attach};
})();
