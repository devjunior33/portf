(() => {
    const PI=Math.PI, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
    const sub=(a,b)=>a.map((v,i)=>v-b[i]);
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const norm=a=>{const l=Math.hypot(...a)||1; return a.map(v=>v/l);};
    const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
    function cameraMatrix(eye,at,aspect) {
        const z=norm(sub(eye,at)), x=norm(cross([0,1,0],z)), y=cross(z,x);
        const view=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
        const f=1/Math.tan(65*PI/360), near=.2, far=850;
        const proj=[f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];
        const out=new Float32Array(16);
        for(let c=0;c<4;c++) for(let r=0;r<4;r++) for(let k=0;k<4;k++) out[c*4+r]+=proj[k*4+r]*view[c*4+k];
        return out;
    }
    const colors=new Map();
    function rgb(hex) {
        if(!colors.has(hex)) colors.set(hex,[((hex>>16)&255)/255,((hex>>8)&255)/255,(hex&255)/255]);
        return colors.get(hex);
    }
    function triangle(arr,a,b,c,color,shade=1) {
        const col=rgb(color).map(v=>v*shade);
        for(const p of [a,b,c]) arr.push(...p,...col);
    }
    function quad(arr,a,b,c,d,col,shade=1) {
        triangle(arr,a,b,c,col,shade); triangle(arr,a,c,d,col,shade);
    }
    function box(arr,x,y,z,w,h,d,col,angle=0) {
        const co=Math.cos(angle),si=Math.sin(angle);
        const p=(a,b,c)=>[x+a*co+c*si,y+b,z-a*si+c*co];
        const a=p(-w/2,0,-d/2), b=p(w/2,0,-d/2), c=p(w/2,0,d/2), e=p(-w/2,0,d/2);
        const A=p(-w/2,h,-d/2), B=p(w/2,h,-d/2), C=p(w/2,h,d/2), E=p(-w/2,h,d/2);
        quad(arr,A,B,C,E,col,1); quad(arr,a,b,B,A,col,.72); quad(arr,b,c,C,B,col,.84);
        quad(arr,c,e,E,C,col,.8); quad(arr,e,a,A,E,col,.62);
    }
    function car(arr,x,z,angle,col) {
        const co=Math.cos(angle),si=Math.sin(angle);
        const part=(lx,y,lz,w,h,d,c)=>box(arr,x+lx*co+lz*si,y,z-lx*si+lz*co,w,h,d,c,angle);
        part(0,.32,0,1.9,.65,4,col);
        part(0,.97,-.3,1.55,.58,1.9,0x24465d);
        part(0,1.53,-.3,1.5,.12,1.75,col);
        for(const x1 of [-1,1]) for(const z1 of [-1.25,1.25]) part(x1,.12,z1,.3,.6,.65,0x18202b);
        for(const x1 of [-.62,.62]) {
            part(x1,.64,2,.46,.22,.08,0xffe9a3);
            part(x1,.65,-2,.48,.2,.08,0xf43f5e);
        }
    }
    function createRenderer(canvas) {
        const gl=canvas.getContext('webgl',{antialias:true,alpha:false});
        if(!gl) return null;
        function shader(type,src) {
            const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s);
            if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
            return s;
        }
        const prog=gl.createProgram();
        gl.attachShader(prog,shader(gl.VERTEX_SHADER,`
            attribute vec3 pos; attribute vec3 color;
            uniform mat4 vp; uniform vec3 eye;
            varying vec3 tint; varying float dist;
            void main(){ tint=color; dist=distance(pos,eye); gl_Position=vp*vec4(pos,1.0); }`));
        gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`
            precision mediump float; varying vec3 tint; varying float dist;
            void main(){ float fog=smoothstep(110.0,420.0,dist);
            gl_FragColor=vec4(mix(tint,vec3(0.62,0.79,0.88),fog),1.0); }`));
        gl.linkProgram(prog);
        if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        const pos=gl.getAttribLocation(prog,'pos'), color=gl.getAttribLocation(prog,'color');
        const vp=gl.getUniformLocation(prog,'vp'), eye=gl.getUniformLocation(prog,'eye');
        const fixed=gl.createBuffer(), moving=gl.createBuffer();
        let count=0;
        gl.enable(gl.DEPTH_TEST);
        function bind(buf) {
            gl.bindBuffer(gl.ARRAY_BUFFER,buf);
            gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
            gl.enableVertexAttribArray(color); gl.vertexAttribPointer(color,3,gl.FLOAT,false,24,12);
        }
        return {
            load(data) {gl.bindBuffer(gl.ARRAY_BUFFER,fixed); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW); count=data.length/6;},
            render(data,cam,at) {
                const ratio=Math.min(devicePixelRatio||1,1.5);
                const w=Math.max(1,Math.round(canvas.clientWidth*ratio)), h=Math.max(1,Math.round(canvas.clientHeight*ratio));
                if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
                gl.viewport(0,0,w,h); gl.clearColor(.62,.79,.88,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
                gl.useProgram(prog); gl.uniformMatrix4fv(vp,false,cameraMatrix(cam,at,w/h)); gl.uniform3fv(eye,cam);
                bind(fixed); gl.drawArrays(gl.TRIANGLES,0,count);
                bind(moving); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
                gl.drawArrays(gl.TRIANGLES,0,data.length/6);
            }
        };
    }
    function setup(kind) {
        const city=kind==='city', prefix=city?'city':'drive';
        const canvas=document.getElementById(prefix+'-canvas');
        if(!canvas) return;
        const status=document.getElementById(prefix+'-status');
        const start=document.getElementById(prefix+'-start');
        const reset=document.getElementById(prefix+'-reset');
        const mode=document.getElementById('drive-mode');
        let renderer;
        try {renderer=createRenderer(canvas);} catch(e) {console.error(e);}
        if(!renderer) {status.textContent='WebGL indisponible. Activez l’accélération graphique dans votre navigateur.'; start.disabled=true; return;}
        const staticData=[], obstacles=[];
        let seed=417;
        function rand(){seed=(seed*16807)%2147483647; return (seed-1)/2147483646;}
        function cityWorld() {
            box(staticData,0,-1,0,700,1,700,0x758e72);
            for(let x=-300;x<=300;x+=50) {
                box(staticData,x,0,0,13,.03,630,0x384252);
                box(staticData,0,0,x,630,.04,13,0x384252);
                for(let z=-310;z<315;z+=5) {
                    if(Math.abs(z-Math.round(z/50)*50)>9) {
                        box(staticData,x,.045,z,.16,.015,2.4,0xe9c977);
                        box(staticData,z,.05,x,2.4,.015,.16,0xe9c977);
                    }
                }
            }
            for(let x=-300;x<300;x+=50) for(let z=-300;z<300;z+=50) {
                const bx=x+25,bz=z+25;
                box(staticData,bx,.04,bz,36,.16,36,0x9ba7aa);
                if(rand()<.2) {
                    box(staticData,bx,.21,bz,33,.08,33,0x508b59);
                    for(let i=0;i<5;i++) {
                        const tx=bx+(rand()-.5)*25,tz=bz+(rand()-.5)*25;
                        box(staticData,tx,.3,tz,.65,2,.65,0x785037);
                        box(staticData,tx,2,tz,3,3.2,3,0x38874b);
                    }
                } else {
                    const h=7+rand()*32, col=[0x688399,0x907f87,0x708c85,0xa08e78][Math.floor(rand()*4)];
                    box(staticData,bx,.2,bz,29,h,29,col);
                    obstacles.push({x:bx,z:bz,w:29,d:29});
                    box(staticData,bx,h+.2,bz,30,.5,30,0x485a6b);
                    for(let y=2;y<h-1;y+=3.2) for(let v=-11;v<=11;v+=5.5) {
                        box(staticData,bx+v,y,bz-14.55,2.6,1.4,.12,0xa6cfdf);
                        box(staticData,bx+v,y,bz+14.55,2.6,1.4,.12,0xa6cfdf);
                        box(staticData,bx-14.55,y,bz+v,.12,1.4,2.6,0x93b4c8);
                        box(staticData,bx+14.55,y,bz+v,.12,1.4,2.6,0x93b4c8);
                    }
                }
            }
        }
        const rx=95, rz=145, roadWidth=14;
        function trackPoint(t,offset=0) {
            const x=rx*Math.cos(t), z=rz*Math.sin(t);
            const nx=Math.cos(t)/rx,nz=Math.sin(t)/rz,l=Math.hypot(nx,nz);
            return [x+offset*nx/l,z+offset*nz/l];
        }
        function raceWorld() {
            box(staticData,0,-1,0,900,1,900,0x598451);
            const pt=(t,o,y)=>{const [x,z]=trackPoint(t,o);return [x,y,z];};
            for(let i=0;i<240;i++) {
                const t=i*2*PI/240,u=(i+1)*2*PI/240;
                quad(staticData,pt(t,-roadWidth,.05),pt(u,-roadWidth,.05),pt(u,roadWidth,.05),pt(t,roadWidth,.05),0x37404d);
                for(const side of [-1,1]) {
                    quad(staticData,pt(t,side*roadWidth,.08),pt(u,side*roadWidth,.08),pt(u,side*(roadWidth+1),.08),pt(t,side*(roadWidth+1),.08),i%8<4?0xf1f5f9:0xe34c42);
                }
                if(i%6<3) quad(staticData,pt(t,-.12,.09),pt(u,-.12,.09),pt(u,.12,.09),pt(t,.12,.09),0xe9dca7);
            }
            for(let i=0;i<180;i++) {
                const x=(rand()-.5)*660,z=(rand()-.5)*660;
                const q=Math.sqrt((x/rx)**2+(z/rz)**2);
                if(Math.abs(q-1)<.26) continue;
                box(staticData,x,0,z,.9,2.5,.9,0x74533d);
                box(staticData,x,2,z,4,5,4,0x387b48);
            }
            for(let i=-5;i<=5;i++) box(staticData,rx+i*2,.1,0,2,.02,2,i%2?0xffffff:0x151b25);
            for(let i=0;i<4;i++) {
                const t=(i+1)*PI/2, a=trackPoint(t,-roadWidth-1), b=trackPoint(t,roadWidth+1);
                box(staticData,a[0],0,a[1],1,7,1,0x239bc4);
                box(staticData,b[0],0,b[1],1,7,1,0x239bc4);
                const dx=b[0]-a[0],dz=b[1]-a[1];
                box(staticData,(a[0]+b[0])/2,6.5,(a[1]+b[1])/2,Math.hypot(dx,dz)+1,1,1,0x23b5db,Math.atan2(-dz,dx));
            }
        }
        city?cityWorld():raceWorld();
        renderer.load(staticData);
        let running=false, frame=0,last=0, angle=0, speed=0, driving=false, x=0,z=0, carX=0,carZ=0,carAngle=0;
        let boost=100, lap=0, nextGate=0, ai=[], mission=0, completed=0, notice='',until=0;
        const keys=new Set(), goals=[[100,100],[-150,50],[200,-150],[-50,-200]];
        function resetState() {
            speed=0;boost=100;lap=0;nextGate=0;mission=0;completed=0;notice='';driving=!city;
            if(city){x=0;z=0;angle=0;carX=0;carZ=8;carAngle=0;}
            else {const p=trackPoint(.05);x=p[0];z=p[1];angle=Math.atan2(-rx*Math.sin(.05),rz*Math.cos(.05));}
            ai=[1.2,2.5,4.2,5.3]; keys.clear();
        }
        function blocked(nx,nz) {
            if(Math.abs(nx)>310||Math.abs(nz)>310) return true;
            return obstacles.some(o=>Math.abs(nx-o.x)<o.w/2+1 && Math.abs(nz-o.z)<o.d/2+1);
        }
        function say(msg){notice=msg;until=Date.now()+2500;}
        function action() {
            if(!city) return;
            if(Math.hypot(x-goals[mission][0],z-goals[mission][1])<9) {
                completed++;mission=(mission+1)%goals.length;say('Livraison terminée !');return;
            }
            if(driving) {driving=false;speed=0;carX=x;carZ=z;carAngle=angle;say('À pied');}
            else if(Math.hypot(x-carX,z-carZ)<7) {driving=true;angle=carAngle;say('En voiture');}
            else say('Approchez la voiture ou le repère jaune.');
        }
        function update(dt) {
            const forward=keys.has('up')?1:0,back=keys.has('down')?1:0;
            const steer=(keys.has('right')?1:0)-(keys.has('left')?1:0);
            if(driving) {
                const turbo=keys.has('boost') && boost>0 && speed>5;
                const max=turbo?52:city?24:37;
                speed=clamp(speed+(forward*15-back*23-(forward||back?0:4)+(turbo?13:0))*dt,-8,max);
                boost=clamp(boost+(turbo?-30:9)*dt,0,100);
                angle+=steer*clamp(speed/12,-1,1)*1.8*dt;
                const nx=x+Math.sin(angle)*speed*dt,nz=z+Math.cos(angle)*speed*dt;
                if(city && blocked(nx,nz)) speed*=-.25;
                else {x=nx;z=nz;}
                if(!city) {
                    const q=Math.sqrt((x/rx)**2+(z/rz)**2);
                    if(Math.abs(q-1)>.105) speed*=Math.pow(.96,dt*60);
                    if(q>1.7 || q<.35){const t=Math.atan2(z/rz,x/rx);[x,z]=trackPoint(t);speed=0;}
                    const t=(nextGate+1)*PI/2;
                    const gate=trackPoint(t);
                    if(Math.hypot(x-gate[0],z-gate[1])<16) {nextGate=(nextGate+1)%4;if(nextGate===0) lap++;}
                    ai=ai.map((v,i)=>(v+dt*(.19+i*.012))%(2*PI));
                    for(const t1 of ai) {
                        const p=trackPoint(t1,3);
                        if(Math.hypot(x-p[0],z-p[1])<3.5) speed*=.94;
                    }
                }
            } else {
                angle+=steer*2.1*dt;
                if(forward||back) {
                    const step=(forward-back)*7*dt;
                    const nx=x+Math.sin(angle)*step,nz=z+Math.cos(angle)*step;
                    if(!blocked(nx,z)) x=nx;
                    if(!blocked(x,nz)) z=nz;
                }
            }
        }
        function render() {
            const data=[];
            if(city) {
                if(!driving) car(data,carX,carZ,carAngle,0xf58935);
                const [gx,gz]=goals[mission];
                box(data,gx,.2,gz,3,.15,3,0xfacc15);
                box(data,gx,1,gz,.35,5,.35,0xfacc15);
                if(!driving) {
                    box(data,x,.15,z,.65,1.25,.55,0x249de0,angle);
                    box(data,x,1.4,z,.55,.5,.55,0xe4ad85,angle);
                }
            } else {
                ai.forEach((t,i)=>{
                    const [ax,az]=trackPoint(t,3);
                    const a=Math.atan2(-rx*Math.sin(t),rz*Math.cos(t));
                    car(data,ax,az,a,[0xf97316,0xe44961,0x9b70e8,0xe8ba36][i]);
                });
            }
            if(driving) car(data,x,z,angle,city?0xf58935:0x23baf2);
            const dist=driving?9:6, height=driving?5:3.5;
            let cam=[x-Math.sin(angle)*dist,height,z-Math.cos(angle)*dist];
            if(city) {
                const focus=[x,1.5,z];
                for(let i=1;i<=12;i++) {
                    const f=i/12, cx=x+(cam[0]-x)*f, cz=z+(cam[2]-z)*f;
                    if(obstacles.some(o=>Math.abs(cx-o.x)<o.w/2+1 && Math.abs(cz-o.z)<o.d/2+1)) {
                        const safe=Math.max(0,(i-2)/12);
                        cam=[x+(cam[0]-x)*safe,1.5+(cam[1]-1.5)*safe,z+(cam[2]-z)*safe];
                        break;
                    }
                }
            }
            const at=[x+Math.sin(angle)*4,1.1,z+Math.cos(angle)*4];
            renderer.render(data,cam,at);
            status.textContent=Date.now()<until?notice:city?
                `${driving?'En voiture':'À pied'} · ${Math.round(Math.abs(speed)*3.6)} km/h · Livraisons ${completed} · Objectif ${Math.round(Math.hypot(x-goals[mission][0],z-goals[mission][1]))} m`:
                `${Math.round(Math.abs(speed)*3.6)} km/h · Tours ${lap} · Points de passage ${nextGate}/4 · Nitro ${Math.round(boost)} %`;
        }
        function loop(t) {
            if(!running) return;
            const dt=last?Math.min((t-last)/1000,.04):0;last=t;
            update(dt);render();frame=requestAnimationFrame(loop);
        }
        function stop() {
            running=false;cancelAnimationFrame(frame);last=0;keys.clear();start.textContent='Reprendre';
        }
        window.addEventListener('game3d-start',e=>{if(e.detail!==kind && running) stop();});
        start.addEventListener('click',()=>{
            if(running){stop();return;}
            window.dispatchEvent(new CustomEvent('game3d-start',{detail:kind}));
            running=true;last=0;start.textContent='Pause';canvas.focus();frame=requestAnimationFrame(loop);
        });
        reset.addEventListener('click',()=>{stop();resetState();start.textContent='Démarrer';render();});
        const fullscreen=document.getElementById(prefix+'-fullscreen');
        if(fullscreen) fullscreen.addEventListener('click',async()=>{
            try {
                if(document.fullscreenElement) await document.exitFullscreen();
                else if(canvas.requestFullscreen) await canvas.requestFullscreen();
            } catch(e) {say('Plein écran indisponible dans ce navigateur.');}
        });
        const map={ArrowUp:'up',z:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',q:'left',a:'left',ArrowRight:'right',d:'right',' ':'boost',Shift:'boost'};
        function key(e,down) {
            const k=e.key.length===1?e.key.toLowerCase():e.key;
            if(!down && map[k]) keys.delete(map[k]);
            if(!running || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
            if(k==='e' && down && !e.repeat){e.preventDefault();action();return;}
            if(map[k]) {e.preventDefault();down?keys.add(map[k]):keys.delete(map[k]);}
        }
        window.addEventListener('keydown',e=>key(e,true));
        window.addEventListener('keyup',e=>key(e,false));
        if(city) document.getElementById('city-interact').addEventListener('click',()=>{if(running){action();canvas.focus();}});
        const attr=city?'data-city-key':'data-drive-key';
        document.querySelectorAll('['+attr+']').forEach(btn=>{
            const raw=btn.getAttribute(attr), k=({gas:'up',brake:'down'})[raw]||raw;
            btn.addEventListener('pointerdown',e=>{e.preventDefault();if(running){btn.setPointerCapture(e.pointerId);keys.add(k);}});
            for(const ev of ['pointerup','pointercancel','lostpointercapture']) btn.addEventListener(ev,()=>keys.delete(k));
        });
        window.addEventListener('blur',()=>{if(running) stop();});
        document.addEventListener('visibilitychange',()=>{if(document.hidden && running) stop();});
        resetState();render();
        new ResizeObserver(()=>{if(!running) render();}).observe(canvas);
    }
    setup('drive'); setup('city');
})();
