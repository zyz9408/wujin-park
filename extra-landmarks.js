/* Facilities shared by the last five stops. Coordinates are measured from each landmark, facing the road. */
window.ParkExtra=(()=>{
  'use strict';
  const plates=[
    {x:5.65,z:29.7,base:.81,width:3.12,ink:'#39352c',rule:'参拜处　　请在白线外等候'},
    {x:-9.3,z:26.6,base:.62,width:2.89,ink:'#e4ddbf',rule:'渡船停航期间　严禁下水'},
    {x:-4.8,z:16.2,base:.66,width:2.67,ink:'#5a3329',rule:'桑场重地　　请勿触摸'},
    {x:-7.49,z:16.74,base:.67,width:2.13,ink:'#f0dfbe',rule:'本处合照　　次日取件'},
    {x:7.4,z:24.8,base:.78,width:3.43,ink:'#35362d',rule:'南门方向　　请勿折返'}
  ];
  function printedPanel(T,image,i,stop){
    const sourceW=image.width/2,sourceH=image.height/3;
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=532;
    const c=canvas.getContext('2d'),left=(i%2)*sourceW,top=Math.floor(i/2)*sourceH;
    c.drawImage(image,left+2,top+2,sourceW-4,sourceH-4,0,0,canvas.width,canvas.height);
    c.fillStyle=plates[i].ink;c.textBaseline='middle';c.textAlign='center';
    c.font='600 40px "Noto Serif SC",SimSun,serif';c.fillText('雾 津 公 园　·　名 胜 区',480,103);
    c.font='800 184px "Noto Serif SC","Songti SC",SimSun,serif';
    Array.from(stop.name).forEach((glyph,k)=>c.fillText(glyph,480+(k-1)*238,265));
    c.font='600 39px "Noto Serif SC",SimSun,serif';c.fillText(plates[i].rule,480,433,820);
    c.globalAlpha=.20;
    c.drawImage(image,left+2,top+2,sourceW-4,sourceH-4,0,0,canvas.width,canvas.height);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=6;
    return texture;
  }
  function addSigns(T,groups,stops){
    const plank=new T.BoxGeometry(1,1,1),flat=new T.PlaneGeometry(1,1);
    const iron=new T.MeshStandardMaterial({color:0x705e4d,metalness:.36,roughness:.62});
    const wood=new T.MeshStandardMaterial({color:0x93826b,roughness:.84});
    const foot=new T.MeshStandardMaterial({color:0x726f62,roughness:.98});
    const printed=[];
    function part(group,geometry,material,x,y,z,w,h,d){
      const item=new T.Mesh(geometry,material);item.position.set(x,y,z);item.scale.set(w,h,d);
      group.add(item);return item;
    }
    for(const [i,definition] of plates.entries()){
      const {x,z,width,base}=definition;
      const root=new T.Group(),h=width*.50;
      root.name=stops[i+4].name+' · 旧园牌';root.position.set(x,0,z);
      root.rotation.y=-Math.atan2(x,stops[i+4].gap-z)*.60;
      groups[i].add(root);
      for(const side of [-1,1]){
        const px=side*width*.36;
        part(root,plank,foot,px,.012,0,.28,.36,.26);
        part(root,plank,i%2?iron:wood,px,(base+h-.1)*.5,-.06,.113,base+h-.04,.117);
        part(root,plank,iron,px,base-.026,.005,.145,.052,.155);
      }
      part(root,plank,wood,0,base+h*.5,.045,width+.062,h+.058,.113);
      const enamel=new T.MeshBasicMaterial({color:0xc2c0b5});
      const front=part(root,flat,enamel,0,base+h*.5,.104,width,h,1);
      front.name=root.name+'正面';printed.push(enamel);
    }
    return new Promise((resolve,reject)=>{
      new T.ImageLoader().load('assets/late-tour/enamel.webp',image=>{
        const panel=document.createElement('canvas');panel.width=600;panel.height=392;
        panel.getContext('2d').drawImage(image,image.width/2+3,image.height*2/3+3,image.width/2-6,image.height/3-6,0,0,600,392);
        wood.map=new T.CanvasTexture(panel);wood.map.colorSpace=T.SRGBColorSpace;wood.needsUpdate=true;
        printed.forEach((m,i)=>{m.map=printedPanel(T,image,i,stops[i+4]);m.needsUpdate=true;});
        resolve();
      },undefined,reject);
    });
  }
  function addForecourts(T,groups,people){
    const loader=new T.TextureLoader(),assets=[];
    function photo(name,count=1){
      let loaded,failed;assets.push(new Promise((a,b)=>{loaded=a;failed=b;}));
      const map=loader.load('assets/landmarks/'+name+'.webp',loaded,undefined,failed);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      if(count!==1){map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1,count);}
      return map;
    }
    const make=(color,map=null,metalness=.05,roughness=.87)=>new T.MeshStandardMaterial({color,map,metalness,roughness,side:T.DoubleSide});
    const wood=make(0x938677,photo('timber')),rim=make(0x958c7c,photo('concrete')),
      pitch=make(0x5c635e,null,.61,.40),paving=make(0xc7c4b2,photo('paving',8)),
      ochre=make(0x934733),buff=make(0xb3a58a),rope=make(0x8d775b),iron=make(0x6e726a,null,.24,.62);
    const plant=photo('rushes'),shrub=photo('azalea');
    const bank=new T.MeshBasicMaterial({map:photo('reedy-bank'),alphaTest:.42,color:0xa6af98,side:T.DoubleSide});
    const grass=[plant,shrub].map((map,i)=>new T.MeshBasicMaterial({map,alphaTest:.36,color:i?0x9faaa0:0x9a9f82,side:T.DoubleSide}));
    const tube=new T.CylinderGeometry(1,1,1,10),cube=new T.BoxGeometry(1,1,1),quad=new T.PlaneGeometry(1,1);
    const ovoid=new T.SphereGeometry(1,12,8),rimShape=new T.TorusGeometry(1,.093,9,26);
    const dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
    let seed=17333;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const streamers=[],visitors=[],motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const paper=document.createElement('canvas');paper.width=112;paper.height=250;
    const c=paper.getContext('2d');c.fillStyle='#d4c399';c.fillRect(0,0,112,250);
    c.strokeStyle='#965446';c.lineWidth=3;c.strokeRect(6,7,100,234);
    c.fillStyle='#342a21';c.font='bold 57px SimSun,serif';c.textAlign='center';c.fillText('还',57,118);c.fillText('愿',57,185);
    c.strokeStyle='#923b31';c.strokeRect(58,191,33,32);c.fillStyle='#4a3c32';c.beginPath();c.arc(56,24,6,0,Math.PI*2);c.fill();
    const tagMap=new T.CanvasTexture(paper);tagMap.colorSpace=T.SRGBColorSpace;
    const tags=make(0xd7c8aa,tagMap);
    for(const [i,root] of groups.entries()){
      const batches=new Map();
      function put(g,m,x,y,z,a,b,d,rx=0,ry=0,rz=0){
        dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(a,b,d);dummy.updateMatrix();
        const key=g.id+'-'+m.id;
        if(!batches.has(key))batches.set(key,{g,m,matrices:[]});
        batches.get(key).matrices.push(dummy.matrix.clone());
      }
      const box=(m,x,y,z,w,h,d,yaw=0)=>put(cube,m,x,y,z,w,h,d,0,yaw);
      const rod=(m,x,z,r,h,y=-.13)=>put(tube,m,x,y+h*.5,z,r,h,r);
      function bind(a,b,r,m){
        const origin=new T.Vector3(...a),dir=new T.Vector3(...b).sub(origin);
        dummy.quaternion.setFromUnitVectors(up,dir.clone().normalize());
        const q=dummy.rotation.clone();origin.addScaledVector(dir,.5);
        put(tube,m,origin.x,origin.y,origin.z,r,dir.length(),r,q.x,q.y,q.z);
      }
      function visitor(x,y,z,id,angle,look,umbrella=false){
        const actor=people.make('local',id,{umbrella});actor.position.set(x,y,z);actor.rotation.y=angle;
        root.add(actor);visitors.push({actor,look});
      }
      function weeds(x,z,count,spread,width){
        for(let k=0;k<count;k++){
          const px=x+(rand()-.5)*spread,pz=z+(rand()-.5)*width,type=k%7===0?1:0;
          const h=(type?.47:.27)+rand()*(type?.58:.50),w=h*(type?1.59:1.33),rot=rand()*3.14;
          put(quad,grass[type],px,h*.5-.151,pz,w,h,1,0,rot);
          put(quad,grass[type],px,h*.47-.134,pz+.048,w*.79,h*.95,1,0,rot+1.15);
        }
      }
      function reeds(x,z,w,h,angle){
        put(quad,bank,x,h*.5-.18,z,w,h,1,0,angle);
        put(quad,bank,x-w*.04,h*.40-.19,z+.41,w*.72,h*.84,1,.05,angle+.65);
      }
      function prayerRail(x,z,span){
        for(const shift of [-span*.5,0,span*.5]){
          box(wood,x+shift,.70,z,.085,1.70,.085);
          box(rim,x+shift,.005,z,.234,.29,.25);
          box(pitch,x+shift,1.55,z,.119,.055,.119);
        }
        for(const level of [.78,1.36]){
          for(const side of [-1,1]){
            const edge=x+side*span*.5,mid=(x+edge)/2;
            bind([x,level,z],[mid,level-.09,z],.011,rope);bind([mid,level-.09,z],[edge,level,z],.011,rope);
          }
          const n=Math.round(span/.158);
          for(let k=0;k<n;k++){
            if(rand()<.18)continue;
            const shift=span*((k+.52)/n-.5),u=Math.abs(shift)*2/span;
            const h=.194+rand()*.110,y=level-.18*Math.min(u,1-u);
            const p={x:x+shift,y,z:z+.022,h,theta:rand()*6.28,lean:(rand()-.5)*.49};
            const k0=quad.id+'-'+tags.id;
            put(quad,tags,p.x,p.y-h*.5,p.z,.110,h,1,.02,p.lean,0);
            p.index=batches.get(k0).matrices.length-1;streamers.push(p);
            if(k%5===3)put(cube,ochre,p.x,y+.015,z,.073,.03,.055);
          }
        }
      }
      if(i===0){
        // Wet approach from the shoulder all the way to the existing four steps.
        box(paving,0,-.07,24.95,3.03,.203,25.42);
        for(const s of [-1,1]){
          box(rim,s*1.54,.018,24.95,.108,.123,25.5);
          prayerRail(s*4.40,19.5,4.6);
          for(let k=0;k<6;k++)weeds(s*(3.6+rand()*1.5),15.7+k*3.58,8,4.3,2.3);
          for(let k=0;k<9;k++)reeds(s*(8.8+rand()*9.5),13.9+k*2.34,3.7+rand()*2.8,.74+rand()*.82,(rand()-.5)*1.7);
          for(let k=0;k<4;k++){const z=15.5+5.5*k;
            box(rim,1.98*s,.33,z,.25,.94,.26);box(wood,1.98*s,.89,z,.33,.24,.31);
            box(rim,1.98*s,1.04,z,.405,.104,.38);box(iron,1.98*s,1.14,z,.13,.09,.12);
          }
        }
        box(buff,0,.036,23.1,2.83,.009,.09);
        visitor(-.64,.038,17.1,5,Math.PI-.13,.10);visitor(.64,.038,26.6,4,Math.PI+.05,-.06,true);
        visitor(-.36,.038,27.5,1,Math.PI-.09,.08);
      }else if(i===1){
        for(const s of [-1,1]){
          const x=s<0?-11.8:13.9;
          box(wood,x,.77,22.8,.16,1.84,.17);
          put(rimShape,ochre,x,.97,22.99,.44,.44,.52,.0,.0,-.06);
          for(const a of [0,1.57,3.14,4.71])bind([x+Math.cos(a-.19)*.44,.97+Math.sin(a-.19)*.44,23.0],[x+Math.cos(a+.19)*.44,.97+Math.sin(a+.19)*.44,23.0],.049,buff);
          for(let k=0;k<7;k++){
            const x=s*(12.3+k*1.7);
            weeds(x,24.6+rand()*3,10,4.5,3.7);
            reeds(x,22.2+rand()*6.6,4.1+rand()*2.7,.85+rand()*.81,rand()-.47);
          }
        }
        for(let k=0;k<6;k++){
          const x=-21+k*2.50,z=21.5+.65*Math.sin(k*.74);
          rod(wood,x,z,.054,1.05);
          if(k>0)bind([x-2.5,.71,21.5+.65*Math.sin((k-1)*.74)],[x,.71,z],.013,rope);
        }
        visitor(10.03,.773,15.17,1,Math.PI+.23,-.04);
        visitor(-9.64,-.105,23.48,3,Math.PI-.19,.17,true);
        for(const side of [-1,1]){
          for(let k=0;k<4;k++)reeds(side*(7.6+rand()*2.3),28.4+k*1.52,2.4,.61+rand()*.23,rand()*.94);
        }
      }else if(i===2){
        for(const x of [5.30,7.40,9.5]){
          const z=15.35+rand()*.28;
          for(const dx of [-.61,.61])box(wood,x+dx,.29,z,.093,.81,.65);
          box(wood,x,.725,z,1.53,.095,.86);
          for(const dx of [-.4,.33]){
            rod(rope,x+dx,z,.316,.132,.77);put(rimShape,buff,x+dx,.91,z,.312,.312,.18,Math.PI*.5);
            for(let k=0;k<22;k++){const a=rand()*Math.PI*2,r=Math.sqrt(rand())*.24;
              put(ovoid,buff,x+dx+r*Math.cos(a),.903+rand()*.052,z+r*Math.sin(a),.032,.039,.052,rand(),rand(),rand());}
          }
        }
        visitor(6.87,-.10,16.76,4,Math.PI-.38,.32);
        for(const s of [-1,1])for(let lane=0;lane<5;lane++)weeds(s*(4.99+lane*1.86),19+rand()*.64,9,2.05,3.4);
        for(let j=0;j<5;j++){reeds(-12.6,11.2+j*2.2,4.82,.95+rand()*.50,(rand()-.5)*1.53);reeds(12.45,11+j*2.25,3.71,.89+rand()*.45,-.4);}
      }else if(i===3){
        // Racks of numbered print envelopes outside the photographic platform.
        const cx=8.28,cz=16.48;
        box(wood,cx,.96,cz,2.21,2.04,.19);box(iron,cx,2.05,cz,2.36,.117,.44);
        for(let row=0;row<4;row++)for(let col=0;col<6;col++){
          const x=cx+(col-2.5)*.333,y=.43+row*.397;
          box(wood,x,y-.18,cz+.146,.319,.036,.162);
          if((row+col)%5!==0)put(cube,buff,x,y,cz+.118,.225,.296,.038,.036,0,(rand()-.5)*.15);
          box(pitch,x,y+.14,cz+.155,.082,.039,.032);
        }
        visitor(8.92,-.10,17.53,5,Math.PI-.36,.26);
      }
      for(const {g,m,matrices} of batches.values()){
        const mesh=new T.InstancedMesh(g,m,matrices.length);
        matrices.forEach((mx,i)=>mesh.setMatrixAt(i,mx));mesh.computeBoundingSphere();
        if(m===tags){
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
          for(const ribbon of streamers)ribbon.mesh=mesh;
        }
        root.add(mesh);
      }
    }
    return {ready:Promise.all(assets),update(t,stops,distance){
      const sway=motion.matches?.18:1;
      if(Math.abs(distance-stops[4].distance)<110){
        for(const p of streamers){
          const pitch=sway*(.28+.20*Math.sin(t*2.51+p.theta)+.18*Math.sin(t*1.68+p.x));
          dummy.rotation.set(pitch,p.lean,.076*Math.sin(t*.86+p.theta),'YXZ');
          dummy.position.set(0,-p.h*.5,0).applyQuaternion(dummy.quaternion);
          dummy.position.x+=p.x;dummy.position.y+=p.y;dummy.position.z+=p.z;
          dummy.scale.set(.11,p.h,1);dummy.updateMatrix();p.mesh.setMatrixAt(p.index,dummy.matrix);
        }
        if(streamers.length)streamers[0].mesh.instanceMatrix.needsUpdate=true;
      }
      for(const {actor,look} of visitors)if(actor.parent.visible)actor.userData.lookAtLocal?.(look,.06);
    }};
  }
  function build(T,scene,stops,helpers){
    const organic=ParkOrganic.build(T,scene,stops,helpers);
    const rituals=ParkRituals.build(T,scene,stops,helpers);
    const groups=organic.groups.concat(rituals.groups);
    const signs=addSigns(T,groups,stops);
    const forecourts=addForecourts(T,groups,helpers.people);
    const ready=Promise.all([organic.ready,rituals.ready,signs,forecourts.ready]);
    return {groups,ready,
      get errors(){return [...(organic.errors||[]),...(rituals.errors||[])];},
      update(t,dt,distance){
        organic.update(t,dt,distance);
        rituals.update(t,dt,distance);
        forecourts.update(t,stops,distance);
      }
    };
  }
  return {build};
})();
