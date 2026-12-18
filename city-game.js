(() => {
    const canvas=document.getElementById('city-canvas');
    if(!canvas) return;
    const ctx=canvas.getContext('2d'), hud=document.getElementById('city-status');
    const start=document.getElementById('city-start'), interact=document.getElementById('city-interact');
    const W=canvas.width, H=canvas.height, size=220, road=64, world=2200;
    const keys=new Set();
    let active=false, frame=0, last=0, driving=false, deliveries=0, target=0;
    let notice='', noticeUntil=0;
    let player={x:32,y:32}, vehicle={x:95,y:32}, angle=0;
    const stops=[{x:692,y:472},{x:1352,y:912},{x:1792,y:1352},{x:472,y:1792}];
    const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
    function street(x,y) { return x%size<road || y%size<road; }
    function valid(x,y) { return x>10 && y>10 && x<world-10 && y<world-10 && street(x,y); }
    function move(obj,dx,dy) {
        if(valid(obj.x+dx,obj.y)) obj.x+=dx;
        if(valid(obj.x,obj.y+dy)) obj.y+=dy;
    }
    function draw() {
        const p=driving?vehicle:player;
        const ox=clamp(p.x-W/2,0,world-W), oy=clamp(p.y-H/2,0,world-H);
        ctx.fillStyle='#344b40'; ctx.fillRect(0,0,W,H);
        ctx.save(); ctx.translate(-ox,-oy);
        const x0=Math.max(0,Math.floor(ox/size)*size), y0=Math.max(0,Math.floor(oy/size)*size);
        for(let x=x0;x<ox+W+size && x<world;x+=size) {
            ctx.fillStyle='#394252'; ctx.fillRect(x,0,road,world);
            ctx.strokeStyle='#e5c76a'; ctx.lineWidth=2; ctx.setLineDash([12,13]);
            ctx.beginPath(); ctx.moveTo(x+road/2,0); ctx.lineTo(x+road/2,world); ctx.stroke(); ctx.setLineDash([]);
        }
        for(let y=y0;y<oy+H+size && y<world;y+=size) {
            ctx.fillStyle='#394252'; ctx.fillRect(0,y,world,road);
            ctx.strokeStyle='#e5c76a'; ctx.setLineDash([12,13]);
            ctx.beginPath(); ctx.moveTo(0,y+road/2); ctx.lineTo(world,y+road/2); ctx.stroke(); ctx.setLineDash([]);
        }
        for(let x=x0;x<ox+W+size && x<world;x+=size) for(let y=y0;y<oy+H+size && y<world;y+=size) {
            ctx.fillStyle='#83909b'; ctx.fillRect(x+road,y+road,size-road,size-road);
            const park=(Math.round(x/size)+Math.round(y/size)*3)%5===0;
            ctx.fillStyle=park?'#28734c':['#526579','#65566a','#465c72'][(Math.round(x/size)+Math.round(y/size))%3];
            ctx.fillRect(x+road+10,y+road+10,size-road-20,size-road-20);
            if(park) {
                for(let i=0;i<6;i++) {
                    ctx.fillStyle='#69ad66'; ctx.beginPath();
                    ctx.arc(x+road+27+(i%3)*42,y+road+32+Math.floor(i/3)*62,13,0,Math.PI*2); ctx.fill();
                }
            } else {
                ctx.fillStyle='#90a9b8';
                for(let i=0;i<3;i++) for(let j=0;j<3;j++) ctx.fillRect(x+road+22+i*40,y+road+22+j*40,20,13);
            }
        }
        const goal=stops[target];
        ctx.strokeStyle='#facc15'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(goal.x,goal.y,17,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle='#facc15'; ctx.font='bold 15px sans-serif'; ctx.fillText('Mission',goal.x-28,goal.y-24);
        if(!driving) {
            ctx.save(); ctx.translate(vehicle.x,vehicle.y); ctx.rotate(angle);
            ctx.fillStyle='#fb923c'; ctx.fillRect(-15,-8,30,16);
            ctx.fillStyle='#253747'; ctx.fillRect(-5,-6,12,12); ctx.restore();
            ctx.fillStyle='#38bdf8'; ctx.beginPath(); ctx.arc(player.x,player.y,8,0,Math.PI*2); ctx.fill();
        } else {
            ctx.save(); ctx.translate(vehicle.x,vehicle.y); ctx.rotate(angle);
            ctx.fillStyle='#fb923c'; ctx.fillRect(-15,-8,30,16);
            ctx.fillStyle='#253747'; ctx.fillRect(-5,-6,12,12); ctx.restore();
        }
        ctx.restore();
        ctx.fillStyle='rgba(0,0,0,.65)'; ctx.fillRect(10,10,125,125);
        ctx.strokeStyle='#64748b'; ctx.strokeRect(10,10,125,125);
        const dot=(pos,color)=>{ctx.fillStyle=color; ctx.beginPath(); ctx.arc(10+pos.x/world*125,10+pos.y/world*125,3,0,Math.PI*2); ctx.fill();};
        dot(goal,'#facc15'); dot(p,'#38bdf8');
        hud.textContent=Date.now()<noticeUntil ? notice : `${driving?'En voiture':'À pied'} · Livraisons ${deliveries} · Mission à ${Math.round(Math.hypot(p.x-goal.x,p.y-goal.y))} m`;
    }
    function loop(t) {
        if(!active) return;
        const dt=last?Math.min((t-last)/1000,.05):0; last=t;
        let dx=(keys.has('right')?1:0)-(keys.has('left')?1:0);
        let dy=(keys.has('down')?1:0)-(keys.has('up')?1:0);
        const len=Math.hypot(dx,dy);
        if(len) {
            const speed=driving?240:105;
            dx=dx/len*speed*dt; dy=dy/len*speed*dt;
            move(driving?vehicle:player,dx,dy);
            if(driving) angle=Math.atan2(dy,dx);
        }
        draw(); frame=requestAnimationFrame(loop);
    }
    function action() {
        if(!active) return;
        const p=driving?vehicle:player, goal=stops[target];
        if(Math.hypot(p.x-goal.x,p.y-goal.y)<32) {
            deliveries++; target=(target+1)%stops.length; draw(); return;
        }
        if(driving) {
            player={x:vehicle.x,y:vehicle.y}; driving=false;
        } else if(Math.hypot(player.x-vehicle.x,player.y-vehicle.y)<38) driving=true;
        else { notice='Approchez la voiture orange ou le repère de mission.'; noticeUntil=Date.now()+2500; return; }
        draw();
    }
    function stop() {
        active=false; keys.clear(); cancelAnimationFrame(frame); last=0; start.textContent='Reprendre';
    }
    start.addEventListener('click',()=>{
        if(active) return stop();
        window.dispatchEvent(new Event('city-game-started'));
        active=true; last=0; start.textContent='Pause'; canvas.focus(); frame=requestAnimationFrame(loop);
    });
    document.getElementById('city-reset').addEventListener('click',()=>{
        stop(); player={x:32,y:32}; vehicle={x:95,y:32}; driving=false; deliveries=0; target=0; angle=0;
        start.textContent='Démarrer'; draw();
    });
    interact.addEventListener('click',()=>{action(); if(active) canvas.focus();});
    const map={ArrowUp:'up',z:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',q:'left',a:'left',ArrowRight:'right',d:'right'};
    function handle(e,down) {
        if(!active || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
        const key=e.key.length===1?e.key.toLowerCase():e.key;
        if(key==='e' && down && !e.repeat) {e.preventDefault(); action(); return;}
        if(map[key]) {e.preventDefault(); down?keys.add(map[key]):keys.delete(map[key]);}
    }
    window.addEventListener('keydown',e=>handle(e,true));
    window.addEventListener('keyup',e=>handle(e,false));
    document.querySelectorAll('[data-city-key]').forEach(btn=>{
        const key=btn.dataset.cityKey;
        btn.addEventListener('pointerdown',e=>{e.preventDefault(); if(active){btn.setPointerCapture(e.pointerId); keys.add(key);}});
        for(const event of ['pointerup','pointercancel','lostpointercapture']) btn.addEventListener(event,()=>keys.delete(key));
    });
    window.addEventListener('blur',()=>{if(active) stop();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden && active) stop();});
    draw();
})();
