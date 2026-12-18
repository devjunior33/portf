(() => {
    const canvas = document.getElementById('drive-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const status = document.getElementById('drive-status');
    const mode = document.getElementById('drive-mode');
    const start = document.getElementById('drive-start');
    const keys = new Set();
    let running = false, frame = 0, last = 0, speed = 0, lane = 0, distance = 0;
    let boost = 100, traffic = [], spawn = 0, elapsed = 0, hits = 0;
    const W = 900, H = 440, horizon = 145;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function road(z) {
        return { y: horizon + (H - horizon) * z * z, half: 38 + 300 * z,
            center: W / 2 + Math.sin(distance / 450 + (1 - z) * 1.8) * 42 * (1 - z) };
    }
    function polygon(points, color) {
        ctx.fillStyle = color; ctx.beginPath();
        points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
        ctx.closePath(); ctx.fill();
    }
    function car(x, y, size, color) {
        const w = size, h = size * .58;
        ctx.fillStyle = '#111827';
        ctx.fillRect(x-w*.52,y-h*.35,w*.17,h*.45);
        ctx.fillRect(x+w*.35,y-h*.35,w*.17,h*.45);
        polygon([[x-w*.48,y],[x-w*.43,y-h*.55],[x-w*.25,y-h],[x+w*.25,y-h],[x+w*.43,y-h*.55],[x+w*.48,y]],color);
        polygon([[x-w*.27,y-h*.6],[x-w*.18,y-h*.91],[x+w*.18,y-h*.91],[x+w*.27,y-h*.6]],'#17334b');
        ctx.fillStyle = '#ffdf80';
        ctx.fillRect(x-w*.39,y-h*.38,w*.17,h*.12);
        ctx.fillRect(x+w*.22,y-h*.38,w*.17,h*.12);
    }
    function draw() {
        const city = mode.value === 'city';
        const sky = ctx.createLinearGradient(0,0,0,horizon+30);
        sky.addColorStop(0,city?'#172554':'#075985'); sky.addColorStop(1,city?'#fb923c':'#bae6fd');
        ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(735,55,25,0,Math.PI*2); ctx.fill();
        for (let i=0;i<32;i++) {
            const x = i*32-25 - (distance*.07 % 32);
            const h = city ? 20 + ((i*47)%75) : 8 + ((i*31)%29);
            ctx.fillStyle = city ? '#263348' : '#34706a';
            ctx.fillRect(x,horizon-h,27,h+4);
            if (city) {
                ctx.fillStyle='#fcd34d';
                for(let j=0;j<3;j++) ctx.fillRect(x+4+j*7,horizon-h+7,3,4);
            }
        }
        ctx.fillStyle = city?'#64748b':'#427c46'; ctx.fillRect(0,horizon,W,H-horizon);
        for (let i=0;i<80;i++) {
            const a=road(i/80), b=road((i+1)/80);
            const stripe = (Math.floor(i/4 + distance/14)%2)===0;
            polygon([[a.center-a.half*1.05,a.y],[a.center+a.half*1.05,a.y],[b.center+b.half*1.05,b.y],[b.center-b.half*1.05,b.y]],stripe?'#e2e8f0':'#ef4444');
            polygon([[a.center-a.half,a.y],[a.center+a.half,a.y],[b.center+b.half,b.y],[b.center-b.half,b.y]],stripe?'#303744':'#353d49');
            if (stripe) for (const f of [-1/3,1/3]) {
                polygon([[a.center+a.half*f-1,a.y],[a.center+a.half*f+1,a.y],[b.center+b.half*f+2,b.y],[b.center+b.half*f-2,b.y]],'#cbd5e1');
            }
        }
        for (const t of [...traffic].sort((a,b)=>a.z-b.z)) {
            const r=road(t.z);
            car(r.center+t.lane*r.half*.68,r.y,12+75*t.z,t.color);
        }
        const r=road(.91);
        car(r.center+lane*r.half*.78,r.y+20,112,'#38bdf8');
        if (running && keys.has('boost') && boost>0) {
            ctx.strokeStyle='#67e8f9'; ctx.lineWidth=4;
            for(let i=0;i<8;i++) {
                const x=(i*137+elapsed*350)%W;
                ctx.beginPath(); ctx.moveTo(x,390); ctx.lineTo(x-18,435); ctx.stroke();
            }
        }
    }
    function hud() {
        status.textContent = `Vitesse ${Math.round(speed)} km/h · Distance ${(distance/1000).toFixed(2)} km · Turbo ${Math.round(boost)} % · Chocs ${hits}`;
    }
    function loop(time) {
        if (!running) return;
        const dt = last ? Math.min((time-last)/1000,.05) : 0;
        last=time; elapsed+=dt;
        const turbo=keys.has('boost') && boost>0 && speed>50;
        speed=clamp(speed + (keys.has('gas') ? 65 : -22)*dt - (keys.has('brake')?105*dt:0) + (turbo?65*dt:0),0,turbo?300:220);
        boost=clamp(boost+(turbo?-30:8)*dt,0,100);
        lane=clamp(lane+((keys.has('right')?1:0)-(keys.has('left')?1:0))*dt*1.25,-1,1);
        distance+=speed/3.6*dt;
        spawn-=dt;
        if(spawn<=0 && speed>35) {
            const colors=['#f97316','#ef4444','#a78bfa','#eab308'];
            traffic.push({lane:[-1,0,1][Math.floor(Math.random()*3)],z:0,color:colors[Math.floor(Math.random()*4)]});
            spawn=1.25;
        }
        for(const t of traffic) {
            t.z+=dt*speed/180;
            if(t.z>.84 && t.z<1.02 && Math.abs(t.lane*.68-lane*.78)<.28) {
                hits++; speed*=.42; t.z=2;
            }
        }
        traffic=traffic.filter(t=>t.z<1.12);
        draw(); hud(); frame=requestAnimationFrame(loop);
    }
    function stop() {
        running=false; cancelAnimationFrame(frame); keys.clear(); last=0;
        start.textContent='Reprendre'; mode.disabled=false;
    }
    function reset() {
        stop(); speed=0; lane=0; distance=0; boost=100; traffic=[]; spawn=0; elapsed=0; hits=0;
        start.textContent='Démarrer'; draw(); hud();
    }
    start.addEventListener('click',()=>{
        if(running) { stop(); return; }
        window.dispatchEvent(new Event('driving-game-started'));
        running=true; last=0; mode.disabled=true; start.textContent='Pause';
        canvas.focus(); frame=requestAnimationFrame(loop);
    });
    window.addEventListener('city-game-started',()=>{if(running) stop();});
    document.getElementById('drive-reset').addEventListener('click',reset);
    mode.addEventListener('change',reset);
    const mapping={ArrowUp:'gas',w:'gas',z:'gas',ArrowDown:'brake',s:'brake',ArrowLeft:'left',a:'left',q:'left',ArrowRight:'right',d:'right',' ':'boost'};
    function key(e,down) {
        const action=mapping[e.key.length===1?e.key.toLowerCase():e.key];
        if(!action || !running || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
        e.preventDefault(); down?keys.add(action):keys.delete(action);
    }
    window.addEventListener('keydown',e=>key(e,true));
    window.addEventListener('keyup',e=>key(e,false));
    document.querySelectorAll('[data-drive-key]').forEach(btn=>{
        const action=btn.dataset.driveKey;
        btn.addEventListener('pointerdown',e=>{e.preventDefault(); if(running){btn.setPointerCapture(e.pointerId); keys.add(action);}});
        for(const event of ['pointerup','pointercancel','lostpointercapture']) btn.addEventListener(event,()=>keys.delete(action));
    });
    window.addEventListener('blur',()=>{if(running) stop();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden && running) stop();});
    canvas.width=W; canvas.height=H; reset();
})();
