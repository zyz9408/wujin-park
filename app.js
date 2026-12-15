(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const media = path => window.ParkMedia ? window.ParkMedia(path) : path;
  const {stops,length,pose}=ParkWorld;
  const {t,choose,stopNote}=ParkI18n;
  const endIndex=stops.length-1;
  const pad = n => String(n).padStart(2,'0');
  const icon = id => '<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  const km = value => (value/1000).toFixed(2);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root=$('park'), viewport=$('viewport');
  let mode='boarding', selected=0, album=0, starting=false;
  let renderer,scene,camera,bus,exterior,environment,monuments,extra,corridor,people,stories,siteWorks,streetLife,puddles,rain,mirror,optics,ready,choir,verges;
  const keys=new Set(), stick={x:0,y:0};
  const player={x:.55,z:1.10,yaw:0,pitch:0,auto:true,steps:0};
  const ride={d:0,speed:0,next:0,dwell:0,last:-1,paused:false,visited:[],t:0};
  let lastFrame=0,uiTime=0,drag=null,stickContact=null,notification=null;
  const cameraWorld=new THREE.Vector3();
  let nextIncident=0,stripPage=0,framing=false;
  const fieldNames=['phone','ferry','knock','relay','silk','shutter'];

  const sound={
    enabled:true, ctx:null, all:null, master:null, ambience:null, voice:null, chime:null, active:-1, startAt:0,
    tickets:0, track:null, voices:new Map(),
    async decode(path){
      const res=await fetch(media(path));
      if(!res.ok)throw Error(t('音频未能载入，请重新上车。'));
      return this.ctx.decodeAudioData(await res.arrayBuffer());
    },
    loadVoice(track){
      const path=track.file;
      if(!this.voices.has(path)){
        // Keep only the current and next stops decoded, even after switching languages.
        if(this.voices.size>=2)this.voices.delete(this.voices.keys().next().value);
        const pending=this.decode(path).catch(()=>{
          if(this.voices.get(path)===pending)this.voices.delete(path);
          return null;
        });
        this.voices.set(path,pending);
      }
      return this.voices.get(path);
    },
    async init(first) {
      if(!this.ctx) {
        const Context=window.AudioContext||window.webkitAudioContext;
        if(!Context) throw Error(t('浏览器未提供音频播放功能。'));
        this.ctx=new Context();this.master=this.ctx.createGain();this.master.gain.value=this.enabled?1:0;this.master.connect(this.ctx.destination);
      }
      await this.ctx.resume();
      if(!this.all) {
        const paths=[ParkAudio.ambience,ParkAudio.chime,...fieldNames.map(x=>'assets/audio/field-'+x+'.mp3'),'assets/audio/prayer-choir.mp3'];
        this.all=Promise.all(paths.map(path=>this.decode(path))).catch(error=>{this.all=null;throw error;});
      }
      this.buffers=await this.all;
      this.loadVoice(ParkI18n.track(first));
    },
    source(buffer,gain,at,loop=false,pan=0) {
      const s=this.ctx.createBufferSource(),v=this.ctx.createGain();
      s.buffer=buffer;s.loop=loop;v.gain.value=gain;
      const stereo=pan&&this.ctx.createStereoPanner?this.ctx.createStereoPanner():null;
      s.connect(v);if(stereo){stereo.pan.value=pan;v.connect(stereo);stereo.connect(this.master);}else v.connect(this.master);
      s.start(at);s.onended=()=>{s.disconnect();v.disconnect();stereo?.disconnect();};return s;
    },
    stopNode(node){if(node){try{node.stop();}catch{}}},
    closeChoir(){
      if(!this.pool)return;
      this.stopNode(this.pool.source);this.pool=null;
    },
    poolPhase(time) {
      const distance=Math.abs(ride.d-stops[2].distance);
      if(mode!=='ride'||!this.buffers||distance>=65){
        this.closeChoir();return time%PrayerScore.duration;
      }
      const ctx=this.ctx,now=ctx.currentTime;
      if(!this.pool){
        const source=ctx.createBufferSource(),volume=ctx.createGain();
        const pan=ctx.createStereoPanner?.(),filter=ctx.createBiquadFilter();
        source.buffer=this.buffers[this.buffers.length-1];source.loop=true;
        filter.type='lowpass';filter.frequency.value=1700;filter.Q.value=.35;
        volume.gain.value=0;source.connect(filter);filter.connect(volume);
        if(pan){volume.connect(pan);pan.connect(this.master);}else volume.connect(this.master);
        source.onended=()=>{source.disconnect();filter.disconnect();volume.disconnect();pan?.disconnect();};
        this.pool={source,volume,filter,pan,start:now};
        source.start(now);
      }
      const s=this.pool;
      const proximity=1-THREE.MathUtils.smoothstep(distance,1.5,54);
      const line=this.active===2&&this.track&&now-this.startAt<this.track.duration+.4;
      const strength=proximity*(line?.225:.445);
      s.volume.gain.setTargetAtTime(strength,now,.27);
      s.filter.frequency.setTargetAtTime(1450+proximity*5700,now,.22);
      if(s.pan)s.pan.pan.setTargetAtTime(choir.bearing(camera)*.53,now,.19);
      return ((now-s.start)%s.source.buffer.duration)*PrayerScore.duration/s.source.buffer.duration;
    },
    engine() {
      this.stopNode(this.ambience);this.active=-1;
      this.ambience=this.source(this.buffers[0],.56,this.ctx.currentTime,true);
    },
    async announce(i,ring=true) {
      if(!this.buffers)return;
      const ticket=++this.tickets;
      this.stopNode(this.voice);this.stopNode(this.chime);
      this.active=i;this.track=null;
      const track=ParkI18n.track(i);
      const buffer=await this.loadVoice(track);
      if(ticket!==this.tickets)return;
      this.track=track;
      this.startAt=this.ctx.currentTime+(ring?.68:0);
      if(ring)this.chime=this.source(this.buffers[1],.65,this.ctx.currentTime);
      if(buffer)this.voice=this.source(buffer,.98,this.startAt);
      else notify(t('语音不可用，继续显示字幕。'));
      if(i<endIndex)this.loadVoice(ParkI18n.track(i+1));
    },
    switchLanguage(){
      if(this.active<0)return;
      if(!this.track||this.ctx.currentTime-this.startAt<this.track.duration){
        this.announce(this.active,false);
      }
    },
    incident(event){
      const index=fieldNames.indexOf(event.type);if(index<0||!this.buffers)return;
      this.stopNode(this.field);
      this.field=this.source(this.buffers[2+index],event.gain??.18,this.ctx.currentTime,false,event.side*.72);
    },
    subtitle() {
      if(this.active<0)return null;
      const elapsed=this.ctx.currentTime-this.startAt;
      const line=this.track?.cues.find(l=>elapsed>=l.start&&elapsed<l.end);
      if(line)return {text:line.text,sung:false};
      if(this.pool&&Math.abs(ride.d-stops[2].distance)<22){
        const cursor=(this.ctx.currentTime-this.pool.start)%this.pool.source.buffer.duration;
        const phrase=PrayerScore.cues.find(c=>cursor>=c.start&&cursor<c.end);
        if(phrase)return {text:t(phrase.text),sung:true};
      }
      return null;
    },
    toggle() {
      this.enabled=!this.enabled;
      if(this.master){this.master.gain.setTargetAtTime(this.enabled?1:0,this.ctx.currentTime,.045);}
      this.renderButton();
    },
    renderButton(){
      $('sound').setAttribute('aria-pressed',String(this.enabled));
      $('sound').innerHTML=icon(this.enabled?'on':'off')+'<span>'+(this.enabled?t('声音已开'):t('已静音'))+'</span>';
    },
    silence(){this.tickets++;this.track=null;this.closeChoir();this.stopNode(this.voice);this.stopNode(this.chime);this.stopNode(this.ambience);this.stopNode(this.field);this.active=-1;}
  };

  function setMode(m) {
    mode=m;root.dataset.mode=m;
    $('ride-hud').hidden=m!=='ride';$('arrival').hidden=m!=='arrival';
  }
  function boardingPlate(i) {
    selected=i;const s=stops[i];
    $('cover-image').src=media(i===0?'assets/plates/boarding-rain.webp':s.photo);$('plate-name').textContent=t(s.name);$('plate-count').textContent=pad(i+1)+' / '+pad(stops.length);
    document.querySelectorAll('.station-tab').forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
  }
  function showAlbum(i) {
    album=i;const s=stops[i];$('field-photo').src=media(s.photo);$('field-photo').alt=choose(s.name+'的车窗影像','Window view of '+t(s.name),t(s.name)+'の車窓風景',t(s.name)+' 차창 풍경');
    $('start-here').hidden=mode==='ride'||starting;
    $('field-no').textContent='STOP '+pad(i+1)+' / '+pad(stops.length)+' · '+t(s.direction);
    $('field-name').textContent=t(s.name);$('field-note').textContent=stopNote(i,s.note);
    document.querySelectorAll('#guide-list button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    drawMap();
  }
  function drawMap() {
    const project=p=>[(-p.z*.91+p.x*.41),(p.z*.41+p.x*.91)];
    const pp=Array.from({length:110},(_,i)=>project(pose(length*i/109)));
    const lx=Math.min(...pp.map(p=>p[0])),hx=Math.max(...pp.map(p=>p[0])),lz=Math.min(...pp.map(p=>p[1])),hz=Math.max(...pp.map(p=>p[1]));
    const scale=Math.min(190/(hx-lx),101/(hz-lz));
    const point=a=>[(a[0]-(lx+hx)/2)*scale+120,(a[1]-(lz+hz)/2)*scale+74];
    const line=pp.map(a=>point(a).map(n=>n.toFixed(1)).join(',')).join(' ');
    let content='<path d="M14 31H225M14 73H225M14 115H225M54 14v121m55-121v121m55-121v121m55-121v121" stroke="#d4d5b5" stroke-opacity=".10"/><polyline points="'+line+'" fill="none" stroke="#ddbc8a" stroke-width="2.2" stroke-linejoin="round"/>';
    for(let i=0;i<stops.length;i++) {
      const [x,y]=point(project(pose(stops[i].distance)));
      content+='<circle cx="'+x+'" cy="'+y+'" r="'+(album===i?'5':'3.3')+'" fill="'+(album===i?'#ecc58d':'#293b2f')+'" stroke="#e4c18c" stroke-width="1.4"/><text x="'+x+'" y="'+(y+(i%2?14:-9))+'" fill="#efe4c9" font-family="monospace" font-size="10" text-anchor="middle">'+pad(i+1)+'</text>';
    }
    if(mode==='ride'){const [x,y]=point(project(pose(ride.d)));content+='<circle cx="'+x+'" cy="'+y+'" r="2.8" fill="#fff"/>';}
    $('route-map').innerHTML=content;
  }
  function anyDialog(){return Boolean(document.querySelector('dialog[open]'));}
  function syncAudio() {
    keys.clear();stick.x=stick.y=0;drag=null;
    if(!sound.ctx||!mode||mode==='boarding')return;
    if(document.hidden||anyDialog())sound.ctx.suspend().catch(()=>{});
    else sound.ctx.resume().catch(()=>{});
  }
  function openGuide(i) {showAlbum(i);$('guide').showModal();syncAudio();}
  function notify(text,duration=4500) {
    $('ride-hint').textContent=text;clearTimeout(notification);
    notification=setTimeout(()=>{$('ride-hint').textContent='';},duration);
  }
  function initGraphics() {
    if(ready)return ready;
    ready=(async()=>{
      const T=THREE, assetErrors=[];
      if(window.ParkMedia)T.DefaultLoadingManager.setURLModifier(media);
      let resolveLoad;
      const loaded=new Promise(resolve=>{resolveLoad=resolve;});
      T.DefaultLoadingManager.onLoad=()=>resolveLoad();
      T.DefaultLoadingManager.onError=url=>assetErrors.push(String(url).slice(0,140));
      if(!window.ParkLandmarks||!window.ParkBus||!window.ParkExtra||!window.ParkPeople||!window.ParkCorridor)throw Error(t('车厢或景点资源尚未就绪。'));
      try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}
      catch{throw Error(t('当前浏览器无法启动 3D 画面。请用启用图形加速的 Edge 或 Chrome 打开，还可以先看路线手册。'));}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
      viewport.replaceChildren(renderer.domElement);renderer.domElement.setAttribute('aria-label',t('实时三维车窗'));
      scene=new T.Scene();camera=new T.PerspectiveCamera(63,1,.106,1430);
      camera.rotation.order='YXZ';
      environment=ParkWorld.build(scene,renderer);
      people=ParkPeople.create(T);
      bus=ParkBus.build(T,{people});scene.add(bus.group);bus.group.add(camera);
      exterior=ParkCoachExterior(T,bus.group);
      for(const [z,intensity] of [[-3.58,1.47],[.25,1.22],[3.48,.97]]){
        const fluorescent=new T.SpotLight(0xffe1b9,intensity,5.35,1.16,.77,2);
        fluorescent.position.set(-.07,2.04,z);fluorescent.target.position.set(.04,.34,z-.07);
        bus.group.add(fluorescent,fluorescent.target);
      }
      const helpers={renderer,people,onShutter:()=>{
        if(mode==='ride'&&ride.last===7&&ride.dwell>0){
          sound.incident({type:'shutter',side:-1,gain:.33});mirror.shutter();
        }
      }};
      monuments=ParkLandmarks.build(T,scene,[...stops.slice(0,4),stops[endIndex]],helpers);
      extra=ParkExtra.build(T,scene,stops,helpers);
      corridor=ParkCorridor.build(T,scene,ParkWorld,helpers);
      siteWorks=ParkPlaceDetail.build(T,scene,ParkWorld,helpers);
      streetLife=ParkStreetLife.build(T,renderer,scene,ParkWorld,corridor,siteWorks,people);
      puddles=ParkPuddles(T,renderer,scene,ParkWorld,corridor,streetLife);environment.puddles=puddles;
      stories=ParkRoadStories.build(T,scene,ParkWorld,people);
      rain=ParkRain(T,scene);
      mirror=ParkMirror(T,renderer,scene,bus.group,people,bus.screen);
      optics=ParkOptics(renderer,camera,environment);
      await Promise.all([loaded,people.ready,bus.peopleReady,monuments.ready,extra.ready,corridor.ready,stories.ready,siteWorks.ready,streetLife.ready,optics?.ready]);
      if(assetErrors.length||[monuments,extra,corridor,siteWorks].some(part=>part.errors?.length))throw Error(t('部分景点资源未载入，请刷新后重新上车。'));
      choir=ParkPondChoir(T,monuments.groups[2],PrayerScore);
      verges=ParkRainGarden(T,scene,ParkWorld,monuments.groups,extra.groups,corridor,environment.skyLight);
      environment.applyAtmosphere(verges.group);
      [...monuments.groups,...extra.groups,...stories.groups,...siteWorks.groups,corridor.group,streetLife.group].forEach(group=>environment.applyAtmosphere(group));
      environment.prepareLighting();
      resize();resetRide();updateActors(0,0);renderer.compile(scene,camera);
    })().catch(error=>{ready=null;renderer?.dispose();viewport.replaceChildren();renderer=null;throw error;});
    return ready;
  }
  let resolution=1,frameSamples=0,frameElapsed=0;
  function resize() {
    if(!renderer||!camera)return;
    const w=viewport.clientWidth,h=viewport.clientHeight;
    const scale=Math.min(window.devicePixelRatio||1,1.55,Math.sqrt(2050000/Math.max(1,w*h)))*resolution;
    renderer.setPixelRatio(scale);renderer.setSize(w,h,false);renderer.domElement.style.width='100%';renderer.domElement.style.height='100%';
    camera.aspect=w/h;camera.fov=w/h<.84?72:63;camera.updateProjectionMatrix();
    optics?.resize();
  }
  function resetRide(first=0) {
    // Every boarding point starts on the approach, before the bus reaches the viewing position.
    const stop=stops[first],start=Math.max(0,stop.distance-stop.callAhead);
    Object.assign(ride,{d:start,speed:0,next:first,dwell:0,last:-1,paused:false,visited:[],t:0});
    Object.assign(player,{x:stop.bay[0],z:stop.bay[1],auto:true,steps:0});
    nextIncident=stories.events.filter(e=>e.d<start).length;
    framing=false;root.classList.remove('viewfinder');$('rec').setAttribute('aria-pressed','false');
    optics?.reset();mirror.reset();
    keys.clear();stick.x=stick.y=0;
    const gaze=targetAngles(pose(start),first);player.yaw=gaze.yaw;player.pitch=gaze.pitch;
    uiTime=0;frameSamples=frameElapsed=0;
    $('subtitles').hidden=true;$('subtitle-text').textContent='';
  }
  function renderView(){
    mirror.render(camera,ride.t,ride.d);
    streetLife.capture(ride.t,ride.d);
    puddles.capture(camera,ride.t,ride.d);
    if(optics)optics.render(scene,ride.t);else renderer.render(scene,camera);
  }
  async function prepareView(){
    // compile() does not draw water, depth and postprocessing variants. Queue the
    // actual boarding view behind the cover before starting any clock or voice.
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    updateActors(0,0);renderView();
    const gl=renderer.getContext();
    if(renderer.capabilities.isWebGL2){
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(fence){
        gl.flush();
        try{
          while(!gl.isContextLost()&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
            await new Promise(done=>setTimeout(done,16));
          }
        }finally{gl.deleteSync(fence);}
      }
    }
    if(gl.isContextLost())throw Error(t('图形设备已断开，请刷新页面。'));
    updateActors(0,0);renderView();
    await new Promise(done=>requestAnimationFrame(done));
  }
  async function depart(first=0,fromAisle=false) {
    if(starting)return;starting=true;$('language').disabled=true;
    const button=$('depart');button.disabled=true;button.querySelector('span').textContent=t('车辆准备中');
    $('load-status').hidden=true;
    try{
      await Promise.all([sound.init(first),initGraphics()]);
      resetRide(first);
      // The optional aisle link starts at a reachable spot in front of the first row.
      // Only the player's starting pose changes. The ride and the passengers run as usual.
      if(fromAisle&&bus.canStand(-.222,-2.527)){
        Object.assign(player,{x:-.222,z:-2.527,yaw:2.81,pitch:-.224,auto:false});
      }
        button.querySelector('span').textContent=t('正在准备车窗光影');
        await prepareView();
        lastFrame=performance.now();
        setMode('ride');sound.engine();sound.announce(first);announced=first;syncAudio();
      updateActors(0,0);updateUI();viewport.focus({preventScroll:true});
      notify(matchMedia('(pointer:coarse)').matches?t('左下摇杆走动，拖动画面环顾'):t('WASD 走动　·　拖动画面环顾　·　F 跟随导览'),6000);
    }catch(e){setMode('boarding');$('load-status').hidden=false;$('load-status').textContent=t(e.message||'车辆未能就绪，请重新上车。');console.error(e);}
    finally{$('language').disabled=false;button.disabled=false;button.querySelector('span').textContent=t('上车出发');starting=false;}
  }
  let announced=-1;
  function targetIndex() {
    if(ride.dwell>0)return ride.last;
    if(ride.next<stops.length&&stops[ride.next].distance-ride.d<=stops[ride.next].entry)return ride.next;
    if(ride.last>=0&&ride.d-stops[ride.last].distance<=stops[ride.last].exit)return ride.last;
    return -1;
  }
  function activeIndex() {
    const t=targetIndex();return t<0?Math.min(endIndex,ride.next):t;
  }
  function targetAngles(p,index) {
    const xyz=index>=0?stops[index].look:(stories?.glimpse(ride.d)||streetLife?.glimpse(ride.d));
    if(!xyz) {
      const later=pose(Math.min(length,ride.d+43));
      const turn=Math.atan2(Math.sin(later.heading-p.heading),Math.cos(later.heading-p.heading));
      return {yaw:turn*.39,pitch:.018};
    }
    const x=p.x+p.rx*(1.55+player.x)-p.dx*player.z,z=p.z+p.rz*(1.55+player.x)-p.dz*player.z;
    const dx=xyz.x-x,dz=xyz.z-z,lx=dx*p.rx+dz*p.rz,lz=-(dx*p.dx+dz*p.dz);
    const w=xyz.weight??1;return {yaw:Math.atan2(-lx,-lz)*w,pitch:Math.atan2(xyz.y-2.57,Math.hypot(lx,lz))*w};
  }
  function follow(){player.auto=true;notify(t('已跟随导览，将沿过道前往观景位。'));updateUI();}
  function pausedToggle() {
    if(mode!=='ride')return;ride.paused=!ride.paused;updateUI();viewport.focus({preventScroll:true});
  }
  function move(dt) {
    const rot=1.38*dt;
    if(keys.has('ArrowLeft')){player.yaw+=rot;player.auto=false;}
    if(keys.has('ArrowRight')){player.yaw-=rot;player.auto=false;}
    if(keys.has('ArrowUp')){player.pitch=Math.min(1.38,player.pitch+rot*.7);player.auto=false;}
    if(keys.has('ArrowDown')){player.pitch=Math.max(-1.40,player.pitch-rot*.7);player.auto=false;}
    const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+stick.y;
    const r=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.x;
    if(!f&&!r)return;
    player.auto=false;
    const mag=Math.max(1,Math.hypot(f,r)),s=Math.sin(player.yaw),c=Math.cos(player.yaw);
    const vx=(r*c-f*s)/mag*.99,vz=(-r*s-f*c)/mag*.99;
    const sub=Math.max(1,Math.ceil(dt/.025));
    for(let i=0;i<sub;i++){
      const x=player.x+vx*dt/sub,z=player.z+vz*dt/sub,bx=player.x,bz=player.z;
      if(bus.canStand(x,player.z))player.x=x;if(bus.canStand(player.x,z))player.z=z;
      player.steps+=Math.hypot(player.x-bx,player.z-bz);
    }
  }
  function walkToWindow(dt) {
    const nearLast=ride.last>=0&&ride.d-stops[ride.last].distance<stops[ride.last].exit;
    const id=ride.dwell>0||nearLast?ride.last:Math.min(endIndex,ride.next);
    const [bayX,bayZ]=stops[Math.max(0,id)].bay;
    if(Math.abs(player.x-bayX)+Math.abs(player.z-bayZ)<.004)return;
    // From any seating bay, reach the aisle before travelling longitudinally.
    const align=Math.abs(player.z-bayZ)>.003;
    let tx=bayX,tz=bayZ;
    if(align&&Math.abs(player.x)>.004){tx=0;tz=player.z;}
    else if(align){tx=0;}
    const dx=tx-player.x,dz=tz-player.z,dist=Math.hypot(dx,dz);
    if(dist<.0001)return;
    const step=Math.min(dt*.70,dist);
    const x=player.x+dx/dist*step,z=player.z+dz/dist*step;
    if(bus.canStand(x,z)){player.x=x;player.z=z;player.steps+=step;}
  }
  function drive(dt) {
    if(ride.paused)return;
    if(ride.dwell>0){ride.dwell=Math.max(0,ride.dwell-dt);return;}
    const hasStop=ride.next<stops.length,dest=hasStop?stops[ride.next].distance:length;
    const remaining=Math.max(0,dest-ride.d);
    let maxSpeed=6.55;
    if(hasStop&&remaining<74)maxSpeed=4.0;
    if(hasStop&&remaining<31)maxSpeed=2.38;
    const desired=Math.min(maxSpeed,Math.max(.26,Math.sqrt(2*.60*remaining)));
    const change=(desired<ride.speed?.85:.61)*dt;
    ride.speed+=THREE.MathUtils.clamp(desired-ride.speed,-change,change);
    ride.d=Math.min(dest,ride.d+ride.speed*dt);
    if(ride.d>=dest-.012){
      ride.d=dest;ride.speed=0;
      if(hasStop){ride.last=ride.next;ride.visited.push(ride.next);ride.dwell=stops[ride.next++].dwell;}
      else{setMode('arrival');sound.silence();$('restart').focus({preventScroll:true});return;}
    }
    if(hasStop&&announced<ride.next&&ride.next<stops.length&&stops[ride.next].distance-ride.d<stops[ride.next].callAhead){announced=ride.next;sound.announce(ride.next);}
    if(nextIncident<stories.events.length&&ride.d>=stories.events[nextIncident].d)sound.incident(stories.events[nextIncident++]);
  }
  function updateActors(dt,t) {
    const p=pose(ride.d),v=ride.paused?0:ride.speed;
    bus.group.position.set(p.x+p.rx*1.55,1.06,p.z+p.rz*1.55);
    bus.group.rotation.set(0,p.heading,0);
    if(player.auto){
      if(mode==='ride'&&!ride.paused)walkToWindow(dt);
      const a=targetAngles(p,targetIndex()),w=1-Math.exp(-dt*1.36);
      const gap=Math.atan2(Math.sin(a.yaw-player.yaw),Math.cos(a.yaw-player.yaw));
      player.yaw+=gap*w;player.pitch+=(a.pitch-player.pitch)*w;
    }
    const sway=reduced?0:Math.min(1,v/5),bounce=sway*(Math.sin(ride.d*1.23)*.004+Math.sin(ride.d*.37)*.004);
    camera.position.set(player.x,1.51+bounce+(reduced?0:Math.sin(player.steps*8.6)*.009),player.z);
    camera.rotation.set(player.pitch,player.yaw,reduced?0:Math.sin(ride.d*.26)*sway*.0019,'YXZ');
    camera.getWorldPosition(cameraWorld);environment.update(cameraWorld,t,p.heading);
    let focalDistance=-1;
    if(player.auto){
      const subject=targetIndex();
      if(subject===2){
        const st=stops[2],cross=pose(st.distance);
        focalDistance=Math.hypot(st.x+cross.rx*6.15-cameraWorld.x,st.z+cross.rz*6.15-cameraWorld.z);
      }else if(subject>=0){
        const look=stops[subject].look;focalDistance=Math.hypot(look.x-cameraWorld.x,look.y-cameraWorld.y,look.z-cameraWorld.z);
      }else{
        const passing=stories.glimpse(ride.d)||streetLife.glimpse(ride.d);focalDistance=passing?Math.hypot(passing.x-cameraWorld.x,passing.z-cameraWorld.z):38;
      }
    }
    optics?.guideFocus(focalDistance);
    bus.update(t,dt,v);
    exterior.update(ride.d);
    for(let i=0;i<monuments.groups.length;i++){const s=stops[i===4?endIndex:i];monuments.groups[i].visible=Math.abs(ride.d-s.distance)<(i===0?515:355);}
    for(let i=0;i<extra.groups.length;i++)extra.groups[i].visible=Math.abs(ride.d-stops[4+i].distance)<355;
    monuments.update(t,dt,ride.d);extra.update?.(t,dt,ride.d);corridor.update?.(t,dt,ride.d);stories.update(t,dt,ride.d);
    siteWorks.update(t,dt,ride.d);
    streetLife.update(t,dt,ride.d);
    choir?.update(t,sound.poolPhase(t));people.update(t,dt);
    puddles.update(t,ride.d);
    verges.update(ride.d);
    rain.update(t,bus.group,p);
  }
  function updateUI() {
    const id=activeIndex(),s=stops[id],atStop=ride.dwell>0;
    $('drive-state').textContent=ride.paused?t('行车已暂停'):atStop?t('到站留观'):ride.next>=stops.length?t('驶往南门外'):t('正在行驶');
    $('drive-km').textContent=km(ride.d)+' km';
    $('live-title').textContent=t(s.name);
    const dist=stops[id].distance-ride.d;
    const n=pad(id+1),metres=Math.round(dist);
    const label=choose('第 '+n+' 站','Stop '+n,'第'+n+'停留所',n+'번 정류장');
    const ahead=choose('前方 '+metres+' 米',metres+' m ahead',metres+' m 先',metres+' m 앞');
    $('look-side').textContent=label+' · '+t(s.direction)+(dist>85?' · '+ahead:'');
    const tc=Math.floor(ride.t);$('counter').textContent=pad(Math.floor(tc/3600))+':'+pad(Math.floor(tc/60)%60)+':'+pad(tc%60);
    $('hold').innerHTML=icon(ride.paused?'play':'pause')+'<span>'+(ride.paused?t('继续行车'):t('暂停行车'))+'</span>';
    $('hold').setAttribute('aria-pressed',String(ride.paused));
    $('focus').setAttribute('aria-pressed',String(player.auto));
    $('ride-progress').querySelector('.meter-fill').style.width=(100*ride.d/length)+'%';
    $('ride-progress').querySelectorAll('.meter-mark').forEach((mark,i)=>{mark.classList.toggle('past',ride.visited.includes(i));mark.classList.toggle('current',i===id);});
    const caption=sound.subtitle();
    $('subtitles').firstElementChild.textContent=t(caption?.sung?'池畔诵唱':'车内广播');
    $('subtitle-text').textContent=caption?.text??'';$('subtitles').hidden=!caption;
    Object.assign(viewport.dataset,{distance:ride.d.toFixed(2),position:player.x.toFixed(3)+','+player.z.toFixed(3),view:player.yaw.toFixed(3)+','+player.pitch.toFixed(3),visited:ride.visited.map(n=>n+1).join(','),following:String(player.auto)});
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed=lastFrame?(now-lastFrame)/1000:0;lastFrame=now;
    if(!renderer||!bus||!monuments||mode==='boarding'||starting||document.hidden||anyDialog())return;
    const dt=Math.min(.38,elapsed);
    if(mode==='ride'){move(dt);drive(dt);ride.t+=dt;}
    updateActors(dt,ride.t);
    renderView();
    uiTime-=dt;if(uiTime<=0){uiTime=.12;updateUI();}
    if(mode==='ride'&&elapsed<.45&&elapsed>0){
      frameElapsed+=elapsed;frameSamples++;
      if(frameSamples>=75){if(frameElapsed/frameSamples>.049&&resolution>.70){resolution=Math.max(.68,resolution-.12);resize();}frameSamples=frameElapsed=0;}
    }
  }

  stops.forEach((s,i)=>{
    const tab=document.createElement('button');tab.className='station-tab';
    const thumb=document.createElement('img');thumb.alt='';thumb.src=media(s.thumb);
    tab.appendChild(thumb);
    const label=document.createElement('span');label.innerHTML='<small>STOP '+pad(i+1)+'</small><b></b>';tab.appendChild(label);
    tab.onclick=()=>boardingPlate(i);$('strip-stops').appendChild(tab);
    const item=document.createElement('button');item.innerHTML='<span>'+pad(i+1)+'</span><b></b>';
    item.onclick=()=>showAlbum(i);$('guide-list').appendChild(item);
  });
  $('ride-progress').innerHTML='<i class="meter-line"></i><i class="meter-fill"></i>'+stops.map(s=>'<i class="meter-mark" style="left:'+(100*s.distance/length)+'%"></i>').join('');
  function renderLanguage(){
    const tabs=$('strip-stops').children,items=$('guide-list').children;
    const marks=$('ride-progress').querySelectorAll('.meter-mark');
    stops.forEach((s,i)=>{
      const name=t(s.name),n=i+1;
      tabs[i].setAttribute('aria-label',choose('查看第'+n+'站'+name+'的车窗影像','View stop '+n+': '+name,'第'+n+'停留所「'+name+'」の車窓風景を見る',n+'번 정류장 '+name+' 차창 풍경 보기'));
      tabs[i].querySelector('b').textContent=name;
      items[i].querySelector('b').textContent=name;
      marks[i].title=name;
    });
    const count=stops.length;
    $('route-length').textContent=km(length)+choose(' 公里 / 约 12 分半 / '+count+' 站',' km / ~12½ min / '+count+' stops',' km / 約12分半 / 全'+count+'駅',' km / 약 12분 30초 / '+count+'곳');
    $('plate-name').textContent=t(stops[selected].name);
    $('depart').querySelector('span').textContent=t('上车出发');
    sound.renderButton();
    if(renderer)renderer.domElement.setAttribute('aria-label',t('实时三维车窗'));
    if(mode==='ride')updateUI();
  }
  $('language').onchange=event=>{
    if(!ParkI18n.set(event.target.value))return;
    $('load-status').hidden=true;$('ride-hint').textContent='';
    sound.switchLanguage();
    renderLanguage();
    if(mode==='ride')viewport.focus({preventScroll:true});
  };
  renderLanguage();
  function pageStrip(page){
    stripPage=page;
    document.querySelectorAll('.station-tab').forEach((b,i)=>b.hidden=Math.floor(i/5)!==stripPage);
    for(const [k,b] of [$('first-five'),$('last-five')].entries())b.setAttribute('aria-pressed',String(k===page));
    boardingPlate(page*5);
  }
  $('first-five').onclick=()=>pageStrip(0);$('last-five').onclick=()=>pageStrip(1);pageStrip(0);
  $('depart').onclick=()=>depart(0,location.hash==='#aisle');$('restart').onclick=()=>depart();
  $('start-here').onclick=()=>{
    if(mode==='ride'||starting)return;
    $('guide').close();depart(album);
  };
  function linkedStop(){
    const match=/^#stop-(\d{1,2})$/.exec(location.hash);
    if(!match||mode!=='boarding'||starting||anyDialog())return;
    const i=Number(match[1])-1;
    if(i<0||i>=stops.length)return;
    pageStrip(Math.floor(i/5));boardingPlate(i);openGuide(i);
  }
  window.addEventListener('hashchange',linkedStop);
  linkedStop();
  $('sound').onclick=()=>sound.toggle();
  $('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{if(mode==='ride')notify(t('当前浏览器不支持全屏。'));else{$('load-status').hidden=false;$('load-status').textContent=t('当前浏览器不支持全屏。');}}};
  $('guide-start').onclick=()=>openGuide(selected);$('guide-ride').onclick=()=>openGuide(activeIndex());$('guide-end').onclick=()=>openGuide(endIndex);
  $('enlarge').onclick=()=>{$('full-photo').src=media(stops[album].photo);$('full-photo').alt=t(stops[album].name)+choose('原幅照片',' · Full photo','の原寸写真',' 원본 사진');$('photo-label').textContent=pad(album+1)+' / '+pad(stops.length)+'　'+t(stops[album].name);$('photo-dialog').showModal();};
  function viewfinder(){framing=!framing;root.classList.toggle('viewfinder',framing);$('rec').setAttribute('aria-pressed',String(framing));viewport.focus({preventScroll:true});}
  $('rec').onclick=viewfinder;
  $('hold').onclick=pausedToggle;$('focus').onclick=()=>{follow();viewport.focus({preventScroll:true});};
  $('help').onclick=()=>{$('instructions').showModal();syncAudio();};
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('close',syncAudio);d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();});});
  window.addEventListener('resize',resize);
  window.addEventListener('blur',()=>{keys.clear();drag=null;stick.x=stick.y=0;});
  document.addEventListener('visibilitychange',syncAudio);
  window.addEventListener('keydown',e=>{
    if(mode!=='ride'||e.target===$('language')||anyDialog()||e.altKey||e.metaKey||e.ctrlKey)return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code);return;}
    if(e.repeat)return;
    if(e.code==='Space'&&(!e.target.closest('button')||e.target===$('hold'))){e.preventDefault();pausedToggle();}
    else if(e.code==='KeyF'){e.preventDefault();follow();}
    else if(e.code==='KeyM'){e.preventDefault();openGuide(activeIndex());}
    else if(e.code==='KeyH'){e.preventDefault();$('help').click();}
    else if(e.code==='KeyV'){e.preventDefault();viewfinder();}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  viewport.addEventListener('pointerdown',e=>{
    if(mode!=='ride'||e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0};viewport.setPointerCapture(e.pointerId);viewport.focus({preventScroll:true});e.preventDefault();
  });
  viewport.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.travel+=Math.abs(dx)+Math.abs(dy);
    if(drag.travel<2)return;
    player.auto=false;
    const gain=e.pointerType==='touch'?.0046:.0035;
    player.yaw-=dx*gain;player.pitch=THREE.MathUtils.clamp(player.pitch-dy*gain,-1.4,1.38);
    $('focus').setAttribute('aria-pressed','false');
  });
  let focusTimer;
  function endDrag(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(e.type==='pointerup'&&drag.travel<5&&optics){
      const rect=viewport.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
      optics.focusAt(x,1-y);
      const mark=$('lens-mark');mark.style.left=(x*100)+'%';mark.style.top=(y*100)+'%';mark.hidden=false;
      clearTimeout(focusTimer);focusTimer=setTimeout(()=>{mark.hidden=true;},670);
    }
    drag=null;
  }
  viewport.addEventListener('pointerup',endDrag);viewport.addEventListener('pointercancel',endDrag);
  const controller=$('touch-stick');
  function updateStick(e) {
    if(e.pointerId!==stickContact)return;
    const b=controller.getBoundingClientRect(),r=b.width*.34,dx=(e.clientX-b.left-b.width/2)/r,dy=(e.clientY-b.top-b.height/2)/r;
    const m=Math.max(1,Math.hypot(dx,dy));stick.x=dx/m;stick.y=-dy/m;
    controller.firstElementChild.style.transform='translate('+stick.x*r+'px,'+(-stick.y*r)+'px)';
  }
  controller.addEventListener('pointerdown',e=>{if(stickContact!==null)return;stickContact=e.pointerId;controller.setPointerCapture(e.pointerId);updateStick(e);e.preventDefault();});
  controller.addEventListener('pointermove',updateStick);
  function endStick(e){if(e.pointerId!==stickContact)return;stickContact=null;stick.x=stick.y=0;controller.firstElementChild.style.transform='';}
  controller.addEventListener('pointerup',endStick);controller.addEventListener('pointercancel',endStick);
  requestAnimationFrame(frame);
  // Warm the metric scene behind the boarding photograph. Interaction always awaits the same load.
  window.setTimeout(()=>{if(mode==='boarding'&&window.ParkLandmarks)initGraphics().catch(()=>{});},700);
})();
