/* A late-1980s sightseeing coach. All interior dimensions are metres above the cabin floor. */
(function () {
  "use strict";
  const rows = [-3.24, -2.31, -1.38, -.45, .48, 1.41, 2.34, 3.27, 4.20];
  const seats = [];
  const openBay = (row, side) => side === 1 ? row === 0 || row === 4 || row === 5 : row === 6;
  for (const [row, z] of rows.entries()) {
    for (const side of [-1, 1]) {
      if (openBay(row,side)) continue;
      for (const x of [.61, 1.035]) seats.push({ x: x * side, z, row, side });
    }
  }

  function canStand(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 1.035 || z < -4.50 || z > 4.83) return false;
    if (z < -3.56 && x < -.18) return false;
    if (z < -4.11 && x > .77) return false;
    if (Math.abs(x) < .274) return true;
    return !seats.some(seat => Math.abs(x - seat.x) < .333 && z > seat.z - .462 && z < seat.z + .485);
  }

  function build(T, options = {}) {
    const group = new T.Group();
    group.name = "1986 山海观光大巴 · 旅客车厢";
    const assets = "assets/bus/";
    const texLoader = new T.TextureLoader();
    const srgb = texture => {
      if (T.SRGBColorSpace !== undefined) texture.colorSpace = T.SRGBColorSpace;
      else if (T.sRGBEncoding !== undefined) texture.encoding = T.sRGBEncoding;
      return texture;
    };
    function tiled(file, u, v) {
      const texture = srgb(texLoader.load(assets + file));
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.repeat.set(u, v);
      texture.anisotropy = 4;
      return texture;
    }
    function finish(color, roughness, metalness, map) {
      const options = { color, roughness, metalness, emissive: new T.Color(color).multiplyScalar(.052) };
      if (map) {
        options.map = map;
        options.emissiveMap = map;
        options.emissive.multiplyScalar(2.15);
      }
      return new T.MeshStandardMaterial(options);
    }
    const coated = tiled("enamel.webp",1.3,1.25);
    const roofSurface = tiled("ceiling.webp",1,7);
    const wool = tiled("moquette.webp",1.08,1.55);
    const rubberFloor = tiled("rubber.webp",2.35,9.7);
    const panel = finish(0xf0e7cc,.72,.07,coated);
    const roof = finish(0xfffcf3,.74,.045,roofSurface);
    const frame = finish(0xb5ad8d,.49,.26);
    const pillar = finish(0xfdfaf0,.50,.20,tiled("window-post.webp",1,1));
    const trim = finish(0x82857d,.39,.38);
    const steel = finish(0xb7b8a9,.29,.48);
    const dullSteel = finish(0x82857b,.46,.35);
    const bronze = finish(0x79735b,.5,.25);
    const vinyl = finish(0x41483e,.72,.09);
    const dark = finish(0x30332d,.71,.12);
    const gasket = finish(0x282b26,.86,.02);
    const wood = finish(0x645746,.68,.12);
    const cloth = finish(0xf0f6f0,.94,.012,wool);
    const shell = finish(0x2b3c50,.57,.10);
    const seatPan = finish(0xf5f4e9,.53,.085,tiled("seat-shell.webp",1,1));
    const floor = finish(0xc0c4b8,.91,.025,rubberFloor);
    const gold = finish(0xa39066,.63,.10);
    const orange = finish(0xad512a,.54,.12);
    const seatCover = finish(0xcdc6aa,.95,.01,coated);
    const ivory = finish(0xbcb495,.9,.04);
    const light = new T.MeshBasicMaterial({color:new T.Color(2.25,2.02,1.51)});
    const metalHead = finish(0xc0baa7,.4,.38);
    const uvCanvasMats = [];
    const cache = new Map();
    const batches = new Map();
    function geometry(key, factory) {
      if (!cache.has(key)) cache.set(key, factory());
      return cache.get(key);
    }
    const mat4 = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scale = new T.Vector3(), eul = new T.Euler();
    function add(geom, mat, x,y,z, sx=1,sy=1,sz=1, rx=0,ry=0,rz=0) {
      const key = geom.uuid + mat.uuid;
      if (!batches.has(key)) batches.set(key, { geom, mat, matrices:[] });
      pos.set(x,y,z); scale.set(sx,sy,sz); quat.setFromEuler(eul.set(rx,ry,rz));
      batches.get(key).matrices.push(mat4.compose(pos,quat,scale).clone());
    }
    const cube = new T.BoxGeometry(1,1,1), plane = new T.PlaneGeometry(1,1);
    const pipe = new T.CylinderGeometry(1,1,1,10,1);
    const boltDisk = new T.CylinderGeometry(1,1,1,7);
    function box(x,y,z,w,h,d,mat,rx=0,ry=0,rz=0) {
      add(cube,mat,x,y,z,w,h,d,rx,ry,rz);
    }
    function roundedGeometry(w,h,d,r) {
      return geometry("round"+[w,h,d,r],() => {
        const segments=Math.max(w,h,d)>.29?5:3;
        const geom = new T.BoxGeometry(w,h,d,segments,segments,segments);
        const points=geom.attributes.position,norms=geom.attributes.normal;
        const p = new T.Vector3(), core = new T.Vector3(), delta = new T.Vector3();
        for (let i=0; i<points.count; i++) {
          p.fromBufferAttribute(points,i);
          core.set(Math.max(-w/2+r,Math.min(w/2-r,p.x)),Math.max(-h/2+r,Math.min(h/2-r,p.y)),Math.max(-d/2+r,Math.min(d/2-r,p.z)));
          delta.copy(p).sub(core).normalize(); p.copy(core).addScaledVector(delta,r);
          points.setXYZ(i,p.x,p.y,p.z); norms.setXYZ(i,delta.x,delta.y,delta.z);
        }
        return geom;
      });
    }
    function round(x,y,z,w,h,d,r,mat,rx=0,ry=0,rz=0) {
      add(roundedGeometry(w,h,d,r),mat,x,y,z,1,1,1,rx,ry,rz);
    }
    const up = new T.Vector3(0,1,0);
    function rod(x1,y1,z1,x2,y2,z2,r,mat) {
      const a = new T.Vector3(x1,y1,z1), b = new T.Vector3(x2,y2,z2);
      const dir = b.clone().sub(a), centre = a.add(b).multiplyScalar(.5), length = dir.length();
      const rotation = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
      add(pipe,mat,centre.x,centre.y,centre.z,r,length,r,rotation.x,rotation.y,rotation.z);
    }
    function curve(name, coords, radius, mat, x=0,y=0,z=0,rx=0,ry=0,rz=0) {
      const geom=geometry("curve"+name,() => {
        const spline = new T.CatmullRomCurve3(coords.map(v=>new T.Vector3(...v)),false,"centripetal");
        return new T.TubeGeometry(spline,Math.max(10,(coords.length-1)*4),radius,7,false);
      });
      add(geom,mat,x,y,z,1,1,1,rx,ry,rz);
    }
    function ovalRing(x,y,z,rad,thick,mat,sx=1,sy=1,rx=0,ry=0) {
      const geo = geometry("ring"+[rad,thick],()=>new T.TorusGeometry(rad,thick,8,36));
      add(geo,mat,x,y,z,sx,sy,1,rx,ry);
    }
    function canvasMat(w,h,paint,params={}) {
      const canvas = document.createElement("canvas");
      canvas.width=w; canvas.height=h;
      const ctx=canvas.getContext("2d"); paint(ctx,w,h);
      const map=srgb(new T.CanvasTexture(canvas)); map.anisotropy=4;
      const mat=new T.MeshBasicMaterial(Object.assign({map,side:T.DoubleSide},params));
      uvCanvasMats.push(mat); return mat;
    }
    function sign(x,y,z,width,height,mat,ry=0,rx=0) {
      add(plane,mat,x,y,z,width,height,1,rx,ry,0);
    }
    const plaque=canvasMat(768,158,(c,w,h)=>{
      c.fillStyle="#262d28";c.fillRect(0,0,w,h);
      c.strokeStyle="#b8ac80";c.lineWidth=5;c.strokeRect(9,8,w-18,h-16);
      c.fillStyle="#e3d6a9";c.font='bold 77px "Microsoft YaHei",sans-serif';c.textAlign="center";
      c.fillText("保 持 清 洁",w/2,104);
      for (const x of [21,w-21]) for (const y of [21,h-21]) {c.fillStyle="#8d8872";c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();}
    });
    const exitPlaque=canvasMat(768,180,(c,w,h)=>{
      c.fillStyle="#36564d";c.fillRect(0,0,w,h);c.strokeStyle="#a2b3a0";c.lineWidth=3;c.strokeRect(8,8,w-16,h-16);
      c.fillStyle="#e1dcc7";c.textAlign="center";c.font='bold 72px "Microsoft YaHei",sans-serif';c.fillText("紧 急 出 口",w/2,93);
      c.font="27px Arial";c.fillText("E M E R G E N C Y   E X I T",w/2,143);
    });
    const notice=canvasMat(512,260,(c,w,h)=>{
      c.fillStyle="#c7c4a8";c.fillRect(0,0,w,h);c.fillStyle="#824a36";c.fillRect(0,0,w,58);
      c.textAlign="center";c.fillStyle="#e5dfc8";c.font='bold 37px "Microsoft YaHei",sans-serif';c.fillText("乘 车 须 知",w/2,43);
      c.fillStyle="#515746";c.font='27px "Microsoft YaHei",sans-serif';c.fillText("行车途中　请扶稳栏杆",w/2,117);c.fillText("车厢内请保持清洁",w/2,167);
      c.strokeStyle="#777760";c.strokeRect(6,6,w-12,h-12);c.beginPath();c.moveTo(31,201);c.lineTo(w-31,201);c.stroke();
    });
    const badge=canvasMat(256,128,(c,w,h)=>{
      c.fillStyle="#b4aa88";c.fillRect(0,0,w,h);c.fillStyle="#3b4034";c.font="bold 46px monospace";c.textAlign="center";c.fillText("BUS  05",w/2,65);
      c.font="16px sans-serif";c.fillText("PARK TRANSIT",w/2,101);
    });
    const vent=canvasMat(512,128,(c,w,h)=>{
      c.fillStyle="#918d78";c.fillRect(0,0,w,h);
      for(let j=0;j<10;j++) for(let i=0;i<44;i++){
        const x=7+i*11.5+(j%2)*4.5,y=6+j*12.6;
        c.fillStyle="#b3aa8b";c.beginPath();c.arc(x,y+1.2,3.2,0,Math.PI*2);c.fill();
        c.fillStyle="#48493c";c.beginPath();c.arc(x,y,2.9,0,Math.PI*2);c.fill();
      }
    });
    const mirrorGlass=canvasMat(360,185,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,"#827e70");g.addColorStop(.29,"#a3a89c");g.addColorStop(.5,"#7a8277");g.addColorStop(1,"#343c36");c.fillStyle=g;c.fillRect(0,0,w,h);
      for(let i=0;i<4;i++) { const y=77+i*12;c.fillStyle=i%2?"#4b5550":"#505b51";c.beginPath();c.roundRect(42-i*10,y,75+i*8,52,7);c.fill();c.beginPath();c.roundRect(238+i*6,y,62+i*8,52,7);c.fill();}
      c.globalAlpha=.28;c.fillStyle="#e6e8d8";c.beginPath();c.moveTo(0,0);c.lineTo(86,0);c.lineTo(35,85);c.lineTo(0,96);c.fill();
    });
    const shade=canvasMat(192,128,(c,w,h)=>{
      c.scale(w/2,h/2);
      const g=c.createRadialGradient(1,1,0,1,1,1);
      g.addColorStop(0,"rgba(23,24,21,.53)");g.addColorStop(.43,"rgba(29,32,26,.35)");g.addColorStop(.82,"rgba(29,32,26,.08)");g.addColorStop(1,"rgba(29,32,26,0)");
      c.fillStyle=g;c.fillRect(0,0,2,2);
    },{transparent:true,depthWrite:false});
    const glass=canvasMat(320,256,(c,w,h)=>{
      const edges=c.createLinearGradient(0,0,w,0);edges.addColorStop(0,"rgba(114,125,107,.135)");edges.addColorStop(.035,"rgba(125,139,116,.035)");edges.addColorStop(.15,"rgba(130,140,125,.012)");edges.addColorStop(.8,"rgba(130,140,125,.01)");edges.addColorStop(.98,"rgba(118,128,107,.032)");edges.addColorStop(1,"rgba(115,125,103,.10)");
      c.fillStyle=edges;c.fillRect(0,0,w,h);
      let state=9213;function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
      for(let i=0;i<132;i++){const x=random()*w,y=random()*h,r=.28+random()*.59;c.fillStyle="rgba(40,56,45,.08)";c.beginPath();c.ellipse(x,y,r,r*1.35,0,0,Math.PI*2);c.fill();c.fillStyle="rgba(238,244,235,.13)";c.fillRect(x-r*.5,y-r,r,.6);}
    },{transparent:true,depthWrite:false});
    function clothSeat(x,z,row,side) {
      // The facing cushion, protective rear pan and loop are separate real surfaces at close range.
      round(x,.435,z-.014,.405,.126,.422,.052,cloth,-.045);
      round(x,.389,z+.016,.403,.06,.398,.025,shell,-.045);
      round(x,.802,z+.195,.412,.648,.108,.052,cloth,.116);
      round(x,.772,z+.251,.395,.586,.048,.023,shell,.116);
      sign(x,.779,z+.279,.374,.548,seatPan,0,.116);
      curve("seat piping",[[-.178,.54,.218],[-.192,.66,.241],[-.187,.974,.277],[-.164,1.078,.280],[0,1.091,.284],[.164,1.078,.280],[.187,.974,.277],[.192,.66,.241],[.178,.54,.218]],.0061,shell,x,0,z);
      const aisleSeat=Math.abs(x)<.8;
      if(aisleSeat) {
        curve("grab loop",[[-.157,.963,.289],[-.157,1.090,.305],[-.130,1.133,.306],[-.080,1.146,.305],[.085,1.146,.305],[.139,1.132,.305],[.157,1.097,.305],[.157,.963,.289]],.012,steel,x,0,z);
      } else {
        curve("vinyl handle",[[-.116,.902,.295],[-.104,.895,.318],[-.079,.888,.329],[.078,.888,.329],[.105,.895,.317],[.116,.902,.295]],.012,gasket,x,0,z);
      }
      for(const dx of [-.156,.156]) {
        if(aisleSeat) round(x+dx,.976,z+.286,.033,.072,.021,.009,dark,.116);
        rod(x+dx,.274,z+.03,x+dx,.406,z+.13,.012,dullSteel);
      }
      if ((row===1 || row===6) && Math.abs(x) > .8) {
        round(x,1.016,z+.221,.322,.171,.123,.022,seatCover,.116);
      }
      if (Math.abs(x)<.8) {
        const outer=x-side*.202;
        curve("armrest"+side,[[0,.418,.14],[0,.555,.095],[0,.628,.034],[0,.628,-.136]],.013,dullSteel,outer,0,z);
        round(outer,.632,z-.042,.043,.047,.213,.02,dark);
      }
    }
    // Rubber flooring, kick strips, raised plinths and folded steel seat brackets.
    box(0,-.052,0,2.49,.10,10.63,floor);
    box(0,-.142,0,2.48,.085,10.62,dark);
    for(const side of [-1,1]) {
      box(side*1.158,.028,0,.115,.068,10.48,bronze);
      for(const [i,z] of rows.entries()) {
        if (openBay(i,side)) continue;
        const x=side*.83;
        round(x,.026,z,.453,.039,.242,.017,dark);
        round(x,.201,z+.043,.125,.32,.123,.031,vinyl);
        rod(x-side*.265,.35,z+.026,x+side*.27,.35,z+.026,.026,dullSteel);
        sign(x,.004,z,.996,.92,shade,0,-Math.PI/2);
        for(const dz of [-.171,.158]) add(boltDisk,metalHead,x,.050,z+dz,.020,.012,.020);
      }
    }
    for(const seat of seats) clothSeat(seat.x,seat.z,seat.row,seat.side);
    const dividers=[-5.05,-4.54,-3.11,-1.43,.22,1.92,3.58,5.05];
    function sideWindow(s,a,b,i) {
      const z=(a+b)/2, span=b-a;
      const isDoor=s>0 && i===1;
      const bottom=isDoor?.23:.722;
      if(!isDoor) {
        box(s*1.230,.355,z,.073,.709,span,panel);
        box(s*1.184,.245,z,.018,.405,span-.051,vinyl);
        box(s*1.172,.444,z,.02,.018,span-.042,bronze);
        box(s*1.176,.145,z,.014,.013,span-.065,trim);
        box(s*1.173,.094,z,.026,.086,span-.04,dark);
        box(s*1.157,.689,z,.122,.067,span+.027,wood);
        box(s*1.150,.731,z,.115,.025,span+.033,trim);
      } else {
        for(const delta of [-1,1]) {
          const p=z+delta*span*.25;
          box(s*1.236,.335,p,.044,.632,span*.495-.047,frame);
          box(s*1.209,1.20,p,.035,.045,span*.5,frame);
          box(s*1.203,1.08,p,.034,1.91,.037,gasket);
          rod(s*1.116,.78,p-.16,s*1.116,1.23,p-.16,.016,steel);
        }
        box(s*1.21,1.277,z,.038,1.28,.044,gasket);
        box(s*1.098,.041,z,.239,.072,span,trim);
        for(const dz of [-.15,0,.15]) box(s*1.027,.082,z+dz,.041,.011,.085,gold);
      }
      box(s*1.228,2.097,z,.081,.132,span+.05,panel);
      box(s*1.186,2.014,z,.093,.050,span+.01,gasket);
      box(s*1.194,bottom+.024,z,.050,.037,span-.045,gasket);
      box(s*1.187,1.971,z,.026,.018,span-.052,dullSteel);
      if(i%2===0 && span>1 && !isDoor) {
        const mid=z+span*.11;
        box(s*1.21,1.896,z,.028,.025,span-.071,gasket);
        box(s*1.194,1.900,z,.014,.011,span-.089,trim);
        box(s*1.209,1.951,mid,.028,.094,.024,trim);
        box(s*1.172,1.884,mid+.07,.041,.026,.125,bronze);
      }
      sign(s*1.23,(bottom+2.013)/2,z,span-.057,2.013-bottom,glass,-s*Math.PI/2);
    }
    for(const s of [-1,1]) {
      for(let i=0;i<dividers.length-1;i++) sideWindow(s,dividers[i],dividers[i+1],i);
      for(const p of dividers) {
        box(s*1.222,1.075,p,.098,2.117,.071,panel);
        box(s*1.177,1.361,p,.022,1.302,.117,gasket);
        box(s*1.152,1.368,p,.034,1.334,.070,pillar);
        box(s*1.132,1.366,p-.017,.014,1.306,.010,trim);
        for(const y of [.70,.82,1.26,1.936,2.05]) add(boltDisk,dullSteel,s*1.13,y,p+.012,.008,.009,.008,0,0,Math.PI/2);
        if(p<4 && p>-4) {
          round(s*1.100,1.163,p+.042,.059,.101,.072,.022,bronze);
          box(s*1.072,1.178,p+.065,.032,.038,.089,trim);
        }
      }
    }
    // Curved sheet-metal roof with shallow transverse seams, warm fluorescents and two luggage rails.
    const roofGeom=geometry("roof",()=>{
      const geom=new T.PlaneGeometry(2.50,10.51,18,1);
      geom.rotateX(Math.PI/2);
      const p=geom.attributes.position;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i);
        p.setY(i,2.136+.096*(1-(x/1.26)**2));
      }
      geom.computeVertexNormals();return geom;
    });
    roof.side=T.DoubleSide;add(roofGeom,roof,0,0,0);
    for (const z of [-4.40,-3.04,-1.48,.15,1.83,3.51,4.82]) {
      curve("ceiling seam",[[-1.23,2.134,0],[-.93,2.177,0],[0,2.227,0],[.93,2.177,0],[1.23,2.134,0]],.008,frame,0,0,z);
    }
    for(const s of [-1,1]) {
      const x=s*.839;
      rod(x,1.992,s>0?-3.65:-4.25,x,1.992,4.76,.019,steel);
      rod(s*1.09,2.035,-4.25,s*1.09,2.035,4.76,.009,dullSteel);
      for(const z of [-4.12,-2.53,-.89,.84,2.49,4.42]) {
        const bracket=s>0&&z===-4.12?-3.67:z;
        curve("rail bracket"+s,[[0,.172,0],[0,.045,0],[.015*s,.016,0],[.095*s,0,0]],.013,steel,x-.068*s,1.993,bracket);
      }
      for(const z of [-2.94,.32,3.40]) {
        round(s*.49,2.185,z,.139,.042,1.34,.018,frame);
        round(s*.49,2.156,z,.104,.024,1.224,.011,light);
        for(const d of [-.575,.575]) box(s*.49,2.15,z+d,.116,.025,.031,trim);
      }
    }
    for(const [i,z] of [-3.18,-2.15,-.22,1.52,3.17,4.12].entries()) {
      const x=i%2?-.832:.832;
      round(x,1.983,z,.051,.053,.087,.018,bronze);
      const smallLean=(i%3-1)*.043;
      rod(x,1.97,z,x+smallLean,1.845,z+.007,.011,wood);
      ovalRing(x+smallLean,1.791,z+.005,.061,.0095,ivory,.83,.94,0,Math.PI/2+.08);
    }
    // The standing bay includes a push-button and a guard rail while keeping a full open window.
    curve("bay rail",[[0,.26,-.68],[0,.571,-.68],[0,.605,-.65],[0,.605,.65],[0,.573,.68],[0,.267,.68]],.018,steel,1.099,0,1.025);
    round(1.121,1.049,1.923,.074,.122,.073,.022,ivory);
    round(1.076,1.062,1.923,.019,.061,.046,.009,orange);
    // Driver's bulkhead, windscreen and the hardware visible from the aisle.
    box(0,.322,-5.195,2.47,.625,.138,panel);
    round(0,.661,-4.999,2.34,.224,.385,.084,vinyl,-.073);
    box(0,.795,-5.126,2.41,.050,.102,gasket);
    box(0,2.077,-5.136,2.45,.189,.139,panel);
    box(0,2.183,-5.153,2.445,.104,.112,panel);
    for(const x of [-1.133,0,1.133]) {
      rod(x,.742,-5.16,x,2.014,-5.082,x===0?.024:.042,gasket);
      rod(x+.003,.743,-5.14,x+.003,2.012,-5.063,x===0?.010:.023,frame);
    }
    for(const s of [-1,1]) sign(s*.566,1.373,-5.135,1.082,1.218,glass,0,-.059);
    for(const s of [-1,1]) {
      rod(s*.628,.815,-5.133,s*.345,1.047,-5.11,.010,dark);
      rod(s*.33,1.043,-5.112,s*.96,.953,-5.11,.011,gasket);
      rod(s*.65,.813,-5.133,s*.421,1.012,-5.112,.005,trim);
    }
    round(-.631,.806,-4.919,.703,.298,.247,.065,dark,-.18);
    const dials=new T.MeshBasicMaterial({map:srgb(texLoader.load(assets+"instruments.webp")),color:0xc8c6b8});
    sign(-.629,.820,-4.775,.564,.19,dials,0,-.18);
    rod(-.655,.350,-4.622,-.655,.931,-4.693,.044,dark);
    ovalRing(-.655,.927,-4.695,.197,.016,gasket,1,1,-.834);
    for (const angle of [.29,2.64,4.69]) {
      const dx=Math.cos(angle)*.175,dy=Math.sin(angle)*.175;
      rod(-.655,.929,-4.695,-.655+dx,.929+dy*.67,-4.695-dy*.74,.010,vinyl);
    }
    round(-.655,.932,-4.692,.095,.062,.068,.025,dark,-.74);
    clothSeat(-.664,-4.245,-3,-1);
    round(-.667,.18,-4.243,.19,.324,.19,.037,dark);
    round(.60,.781,-4.964,.588,.028,.248,.012,wood);
    box(.60,.803,-4.966,.372,.012,.176,ivory,0,.06);
    for(let i=0;i<7;i++) round(-1.077+i*.036,.814,-4.875,.020,.025,.041,.008,i===1?orange:dark,-.26);
    rod(-.21,.19,-4.38,-.185,.684,-4.537,.013,steel);
    round(-.185,.704,-4.538,.056,.065,.056,.026,dark);
    // Old service mirror, central notice, driver sun visor and small front monitor.
    rod(-.302,2.064,-4.915,-.313,1.930,-4.823,.013,steel);
    round(-.311,1.864,-4.813,.371,.167,.047,.023,gasket,0,.05);
    sign(-.309,1.864,-4.786,.347,.136,mirrorGlass,.05);
    box(-.743,1.993,-4.952,.531,.146,.035,vinyl,-.173);
    sign(.516,2.063,-5.053,.487,.100,plaque);
    sign(-.023,.447,-5.106,.218,.109,badge);
    round(.835,1.971,-4.364,.407,.262,.257,.054,vinyl,-.09);
    const screen=canvasMat(320,180,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,"#414a42");g.addColorStop(.59,"#2d3430");g.addColorStop(1,"#242b27");c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    sign(.835,1.954,-4.23,.341,.197,screen,0,-.09);
    // Rear emergency window, rear wall, speaker grille and folding guard.
    box(0,.354,5.176,2.47,.705,.129,panel);
    box(0,.308,5.102,2.28,.361,.036,vinyl);
    box(0,.749,5.105,2.435,.073,.103,wood);
    box(0,2.067,5.160,2.465,.212,.125,panel);
    box(0,2.183,5.159,2.445,.104,.112,panel);
    for(const x of [-1.139,1.139]) box(x,1.368,5.142,.067,1.281,.102,gasket);
    box(0,1.983,5.139,2.34,.042,.09,gasket);
    box(0,.795,5.132,2.34,.032,.07,gasket);
    sign(0,1.382,5.148,2.232,1.159,glass,Math.PI);
    sign(0,2.057,5.088,.431,.103,exitPlaque,Math.PI);
    sign(.711,.467,5.069,.304,.162,notice,Math.PI);
    sign(-.666,.414,5.065,.561,.143,vent,Math.PI);
    for(const side of [-1,1]) {
      box(side*1.19,1.52,4.84,.045,.247,.067,ivory);
      round(side*1.163,1.525,4.84,.044,.157,.034,.016,orange);
    }
    for(const z of [-3.30,3.84]) sign(0,2.216,z,.373,.118,vent,0,Math.PI/2);
    for(const {geom,mat,matrices} of batches.values()) {
      const mesh = new T.InstancedMesh(geom,mat,matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.computeBoundingSphere) mesh.computeBoundingSphere();
      group.add(mesh);
    }
    const people=options.people || window.ParkPeople.create(T);
    const places=[
      ["driver",-.665,-4.30,0],
      ["riderF",-.61,-1.429,.026],
      ["riderM",.61,-.491,-.021],
      ["riderRear",.934,3.218,.022]
    ];
    const visitors=places.map(([kind,x,z,angle],i)=>{
      const figure=people.make(kind,i);
      figure.name=kind==="driver"?"值班司机":"观光乘客";
      figure.position.set(x,-.019,z);
      figure.rotation.y=Math.PI+angle;
      group.add(figure);
      return figure;
    });
    const peopleReady=people.ready;
    function update(t,dt,speed) {
      const movement=Math.min(1,Math.abs(speed||0)/3);
      visitors.forEach((m,i)=>{m.rotation.z=Math.sin(t*.75+i*2.09)*(.0017+movement*.0018);});
      if(!options.people)people.update(t,dt);
    }
    return {group,canStand,update,peopleReady,screen};
  }
  window.ParkBus = {build,canStand};
})();
