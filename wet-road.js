/* A single measured pavement mask drives both the PBR surface and screen-space reflection. */
window.ParkWetRoad = (() => {
  const sampling=`
    uniform sampler2D roadHydrology;
    float roadWater(vec2 t) {
      vec2 uv=vec2(t.x*1.60,t.y*.82);
      float wetPatch=texture2D(roadHydrology,uv).r;
      float large=texture2D(roadHydrology,uv*.237+vec2(.41,.69)).r;
      float lanes=abs(fract(t.x*2.)-.5);
      float track=1.-smoothstep(.035,.17,abs(lanes-.236));
      return smoothstep(.29,.78,wetPatch*.60+large*.23+track*.17);
    }`;
  function material(T,albedo,normal,wetness) {
    const road=new T.MeshPhysicalMaterial({color:0xc8c7c5,map:albedo,normalMap:normal,
      normalScale:new T.Vector2(.41,.41),roughness:.82,metalness:0,clearcoat:1,clearcoatRoughness:.13,ior:1.38,
      envMapIntensity:.80,side:T.DoubleSide});
    road.onBeforeCompile=shader=>{
      shader.uniforms.roadHydrology={value:wetness};
      shader.fragmentShader=sampling+'\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\nfloat filmDepth=roadWater(vMapUv);diffuseColor.rgb*=mix(.95,.56,filmDepth);');
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=mix(.91,.17,filmDepth);');
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,.88*filmDepth));');
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\nmaterial.clearcoat=.11+.84*filmDepth;material.clearcoatRoughness=mix(.43,.067,filmDepth);');
    };
    return road;
  }
  return {sampling,material};
})();
