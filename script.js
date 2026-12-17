(() => {
  'use strict';
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  document.documentElement.classList.add('js');
  const prefers = matchMedia('(prefers-reduced-motion: reduce)');
  let noMotion = prefers.matches;
  try { const stored = localStorage.getItem('tony-motion'); if(stored !== null) noMotion = stored === 'off' || prefers.matches; } catch {}
  let animId = 0, currentProject = 0, sceneTime = 0, previousTime = 0;
  const motionToggle = $('#motionToggle');
  function applyMotion() {
    document.documentElement.classList.toggle('motion-off', noMotion);
    motionToggle.textContent = noMotion ? 'Resume motion' : 'Pause motion';
    motionToggle.setAttribute('aria-pressed', String(noMotion));
    if(noMotion) { $$('.reveal').forEach(el => el.classList.add('seen')); countStats(true); cancelAnimationFrame(animId); animId = 0; drawAll(sceneTime); }
    else if(!animId) { previousTime = 0; animId = requestAnimationFrame(update); }
  }
  motionToggle.addEventListener('click', () => {
    noMotion = !noMotion;
    try { localStorage.setItem('tony-motion', noMotion ? 'off' : 'on'); } catch {}
    applyMotion();
  });
  if (prefers.addEventListener) prefers.addEventListener('change', () => { noMotion = prefers.matches; applyMotion(); });
  const menuButton = $('.menu-toggle'), nav = $('#nav');
  function closeMenu(){menuButton.setAttribute('aria-expanded','false');nav.classList.remove('open');}
  menuButton.addEventListener('click', () => { const open = menuButton.getAttribute('aria-expanded') === 'true'; menuButton.setAttribute('aria-expanded',String(!open)); nav.classList.toggle('open', !open); });
  $$('#nav a').forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => {if(e.key==='Escape') closeMenu();});
  document.addEventListener('click', e => { if(!nav.contains(e.target) && !menuButton.contains(e.target)) closeMenu(); });
  const progress = $('#readingProgress');
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = (max > 0 ? Math.min(100, scrollY/max*100) : 0) + '%';
  }
  window.addEventListener('scroll', onScroll, {passive:true}); onScroll();
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if(entry.isIntersecting) { $$('#nav a').forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+entry.target.id)); }
    });
  }, {rootMargin:'-20% 0px -65% 0px'});
  $$('#nav a').forEach(a => { const target=$(a.getAttribute('href')); if(target) sectionObserver.observe(target); });
  let counted = false, counting = false;
  function countStats(immediate=false){
    if (counted && !immediate) return;
    const vals = $$('[data-count]');
    if (immediate) {vals.forEach(n=>n.textContent=Number(n.dataset.count).toLocaleString('en-US'));counted=true;return;}
    if(counting || counted) return;
    counting=true; const started=performance.now();
    function run(now){
      const p=noMotion?1:Math.min(1,(now-started)/1150); const smooth=1-Math.pow(1-p,3);
      vals.forEach(n=>n.textContent=Math.round(Number(n.dataset.count)*smooth).toLocaleString('en-US'));
      if(p<1) requestAnimationFrame(run);else counted=true;
    }
    requestAnimationFrame(run);
  }
  const revealObserver = new IntersectionObserver(entries => entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('seen');revealObserver.unobserve(entry.target);if(entry.target.classList.contains('stats-grid'))countStats(noMotion);}
  }),{threshold:.1});
  $$('.reveal').forEach(el=>revealObserver.observe(el));
  // Experience tabs preserve all original descriptions and support keyboard navigation.
  const roleTabs=$$('.role-button'), rolePanels=$$('.role-panel');
  function selectRole(i, focus=false){
    roleTabs.forEach((tab,idx)=>{
      tab.classList.toggle('selected',i===idx);tab.setAttribute('aria-selected',String(i===idx));tab.tabIndex=i===idx?0:-1;
      rolePanels[idx].classList.toggle('active',i===idx);rolePanels[idx].hidden=i!==idx;
    });
    if(focus)roleTabs[i].focus();
  }
  roleTabs.forEach((tab,idx)=>{
    tab.addEventListener('click',()=>selectRole(idx));
    tab.addEventListener('keydown',e=>{
      let i=idx;
      if(e.key==='ArrowDown'||e.key==='ArrowRight')i=(idx+1)%roleTabs.length;
      else if(e.key==='ArrowUp'||e.key==='ArrowLeft')i=(idx-1+roleTabs.length)%roleTabs.length;
      else if(e.key==='Home')i=0;else if(e.key==='End')i=roleTabs.length-1;else return;
      e.preventDefault();selectRole(i,true);
    });
  });
  selectRole(0);
  const slides=$$('.project-slide'), dots=$$('.project-dot'), stage=$('#projectStage');
  function showProject(index){
    currentProject=(index+slides.length)%slides.length;
    slides.forEach((slide,i)=>{slide.classList.toggle('current',i===currentProject);slide.hidden=i!==currentProject;});
    dots.forEach((dot,i)=>{dot.classList.toggle('active',i===currentProject);dot.setAttribute('aria-pressed',String(i===currentProject));});
    $('#slideCount').textContent=(currentProject+1)+' / '+slides.length;
    requestAnimationFrame(()=>{resizeScenes();drawAll(sceneTime);});
  }
  dots.forEach((dot,i)=>dot.addEventListener('click',()=>showProject(i)));
  $('#previousProject').addEventListener('click',()=>showProject(currentProject-1));
  $('#nextProject').addEventListener('click',()=>showProject(currentProject+1));
  $('.project-carousel').addEventListener('keydown',e=>{if(e.target.closest('details'))return;if(e.key==='ArrowLeft'){e.preventDefault();showProject(currentProject-1);}if(e.key==='ArrowRight'){e.preventDefault();showProject(currentProject+1);}});
  let touch=null;
  stage.addEventListener('touchstart',e=>{touch={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
  stage.addEventListener('touchend',e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)showProject(currentProject+(dx<0?1:-1));touch=null;},{passive:true});
  // Pointer-responsive portrait, deliberately subtle to keep the user photograph legible.
  const heroArt=$('#heroArt');
  heroArt.addEventListener('pointermove', e=>{if(noMotion||e.pointerType!=='mouse')return;const r=heroArt.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;heroArt.style.setProperty('--px',x*18+'px');heroArt.style.setProperty('--py',y*12+'px');heroArt.style.setProperty('--r',x*2+'deg');});
  heroArt.addEventListener('pointerleave',()=>{heroArt.style.setProperty('--px','0px');heroArt.style.setProperty('--py','0px');heroArt.style.setProperty('--r','0deg');});
  // Canvas scenes are schematic illustrations, not simulated measurements.
  const TAU=Math.PI*2, scenes={};
  function scene(id,draw) {const c=$('#'+id);scenes[id]={c,ctx:c.getContext('2d'),draw,w:0,h:0,visible:true};}
  function resizeScenes(){Object.values(scenes).forEach(s=>{
    const {width,height}=s.c.getBoundingClientRect();
    if(width>0&&height>0){const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(width*dpr),h=Math.round(height*dpr);if(s.c.width!==w||s.c.height!==h){s.c.width=w;s.c.height=h;}s.ctx.setTransform(dpr,0,0,dpr,0,0);s.w=width;s.h=height;}
  });}
  function round(ctx,x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);}
  function glowDot(ctx,x,y,r,color){ctx.save();ctx.shadowBlur=r*4;ctx.shadowColor=color;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.restore();}
  function orbit(ctx,w,h,t){
    // A pair of angled 3D-style RF orbits sweep around the image, with a shallow front arc.
    const cx=w*.5,cy=h*.55,rx=w*.44,ry=h*.17;
    for(let j=0;j<3;j++){
      const a=-.37+j*.26+Math.sin(t*.32+j)*.055;
      ctx.save();ctx.translate(cx,cy+(j-1)*h*.07);ctx.rotate(a);
      const grad=ctx.createLinearGradient(-rx,0,rx,0);grad.addColorStop(0,'rgba(211,255,114,.05)');grad.addColorStop(.22,'rgba(211,255,114,.65)');grad.addColorStop(.55,'rgba(211,255,114,.12)');grad.addColorStop(1,'rgba(211,255,114,.7)');
      ctx.strokeStyle=grad;ctx.lineWidth=j===1?1.7:1;ctx.beginPath();ctx.ellipse(0,0,rx*(1-j*.03),ry*(.9+j*.13),0,0,TAU);ctx.stroke();
      const phase=t*(.35+j*.11)+j*2.2;
      for(let i=0;i<2;i++){
        const p=phase+i*Math.PI, x=Math.cos(p)*rx*(1-j*.03),y=Math.sin(p)*ry*(.9+j*.13);
        // Keep bright nodes on the outer edges, clear of the face.
        if(Math.abs(x)>rx*.53) glowDot(ctx,x,y,3.5,'#d9fc63');
      }ctx.restore();
    }
    for(let i=0;i<26;i++){const angle=i*2.39996;const radius=.76+(i%5)*.055;const x=cx+Math.cos(angle)*rx*radius, y=h*.47+Math.sin(angle)*h*.42*radius;const opacity=.17+.22*(.5+.5*Math.sin(t*1.2+i));if(Math.abs(x-cx)>w*.27){ctx.fillStyle='rgba(216,252,136,'+opacity+')';ctx.beginPath();ctx.arc(x,y,i%7===0?2.4:1.15,0,TAU);ctx.fill();}}
  }
  function trace(ctx,p,q,bend,color,phase){
    const mx=(p.x+q.x)*.5,my=(p.y+q.y)*.5+bend;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo(mx,my,q.x,q.y);ctx.strokeStyle=color;ctx.lineWidth=1.35;ctx.setLineDash([5,7]);ctx.stroke();ctx.setLineDash([]);
    const prog=phase%1;const x=(1-prog)**2*p.x+2*(1-prog)*prog*mx+prog**2*q.x,y=(1-prog)**2*p.y+2*(1-prog)*prog*my+prog**2*q.y;
    glowDot(ctx,x,y,3.3,'#d9fc63');
  }
  function circuit(ctx,x,y,size,central,t){
    ctx.save();ctx.translate(x,y);ctx.rotate(central?-.12:-.27);
    const a=size,b=size*.63,rad=size*.1;
    // Beveled circuit board lifted off a projected shadow.
    ctx.save();ctx.shadowColor='#050f15aa';ctx.shadowBlur=20;ctx.shadowOffsetY=16;round(ctx,-a/2,-b/2+size*.055,a,b,rad);ctx.fillStyle='#102a2b';ctx.fill();ctx.restore();
    const boardGrad=ctx.createLinearGradient(-a/2,-b/2,a/2,b/2);boardGrad.addColorStop(0,central?'#b3dc75':'#70bc9a');boardGrad.addColorStop(.2,central?'#688e51':'#3b8d73');boardGrad.addColorStop(1,central?'#2a5b40':'#1c544e');round(ctx,-a/2,-b/2,a,b,rad);ctx.fillStyle=boardGrad;ctx.fill();ctx.strokeStyle='#aeebc9a6';ctx.lineWidth=1.3;ctx.stroke();
    for(let i=0;i<4;i++){const xx=-a*.33+i*a*.22;ctx.strokeStyle='#b7e7ab91';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(xx,-b*.32);ctx.lineTo(xx,-b*.2);ctx.lineTo(xx+(i%2?1:-1)*a*.055,-b*.12);ctx.lineTo(xx+(i%2?1:-1)*a*.055,b*.26);ctx.stroke();glowDot(ctx,xx,-b*.32,size*.012,'#cbf9bf');}
    round(ctx,-a*.21,-b*.21,a*.42,b*.43,size*.035);const chip=ctx.createLinearGradient(-a*.2,-b*.2,a*.3,b*.3);chip.addColorStop(0,'#536671');chip.addColorStop(.5,'#1c3038');chip.addColorStop(1,'#11232a');ctx.fillStyle=chip;ctx.fill();ctx.strokeStyle='#d2e5d590';ctx.stroke();
    for(let i=0;i<5;i++){const u=-a*.16+i*a*.08;ctx.strokeStyle='#d8e4c5';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(u,-b*.21);ctx.lineTo(u,-b*.29);ctx.moveTo(u,b*.22);ctx.lineTo(u,b*.30);ctx.stroke();}
    for(const px of [-a*.41,a*.41]) for(const py of [-b*.34,b*.34]){ctx.fillStyle='#102e39';ctx.beginPath();ctx.arc(px,py,size*.023,0,TAU);ctx.fill();ctx.strokeStyle='#c9e7b6bb';ctx.lineWidth=.8;ctx.stroke();}
    ctx.fillStyle=central?'#d9fc63':'#92d8e5';ctx.beginPath();ctx.arc(a*.32,b*.17,size*.031,0,TAU);ctx.fill();ctx.restore();
    // Pulsing RF rings around the nodes.
    const phase=(t*.44+(central?.2:.65))%1;
    for(let k=0;k<2;k++){
      let pp=(phase+k*.5)%1;
      ctx.strokeStyle='rgba(205,252,145,'+(.38*(1-pp))+')';ctx.lineWidth=1.15;ctx.beginPath();ctx.ellipse(x,y+size*.24,size*(.52+pp*.6),size*(.21+pp*.27),-.15,0,TAU);ctx.stroke();
    }
  }
  function network(ctx,w,h,t){
    const unit=Math.min(w,h),cx=w*.52,cy=h*.51,sz=unit*.25;
    const center={x:cx,y:cy}, nodes=[{x:w*.20,y:h*.31},{x:w*.77,y:h*.25},{x:w*.23,y:h*.74},{x:w*.80,y:h*.73}];
    const back=ctx.createRadialGradient(cx,cy,0,cx,cy,unit*.53);back.addColorStop(0,'#b1f7b51c');back.addColorStop(1,'#b1f7b500');ctx.fillStyle=back;ctx.fillRect(0,0,w,h);
    nodes.forEach((p,i)=>trace(ctx,p,center,(i<2?-1:1)*unit*.10,'#a5f7b4a0',t*.35+i*.19));
    nodes.forEach((p,i)=>circuit(ctx,p.x,p.y,sz*.52,false,t+i*.4));
    circuit(ctx,cx,cy,sz,true,t);
    // Antenna with visible concentric radio waves on the central receiving board.
    const ax=cx+sz*.13,ay=cy-sz*.2;ctx.strokeStyle='#d9fc63';ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax,ay-sz*.40);ctx.stroke();glowDot(ctx,ax,ay-sz*.4,3.3,'#d9fc63');
    for(let i=0;i<3;i++){const radius=sz*(.12+i*.105)+Math.sin(t*2+i)*2;ctx.strokeStyle='rgba(218,252,99,'+(.74-i*.16)+')';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(ax,ay-sz*.4,radius,-Math.PI*.84,-Math.PI*.16);ctx.stroke();}
  }
  function turbine(ctx,w,h,t){
    const u=Math.min(w,h),cx=w*.53,cy=h*.50,r=u*.26;
    // Curved streams lead into the turbine.
    for(let k=0;k<10;k++){
      const shift=(k-4.5)*u*.021;
      ctx.beginPath();ctx.moveTo(-20,cy-r*.55+shift+Math.sin(t*1.3+k)*4);
      ctx.bezierCurveTo(w*.20,cy-r*.3+shift,w*.27,cy+r*.75+shift,cx-r*.3,cy+r*.15+shift);
      ctx.strokeStyle='rgba(150,222,255,'+(.13+(k%3)*.07)+')';ctx.lineWidth=1.5;ctx.stroke();
    }
    for(let i=0;i<25;i++){let p=(t*.22+i*.047)%1;let x=p*cx*.83,y=cy-r*.44+Math.sin(p*2.8)*r*.68+(i%5-2)*u*.033;glowDot(ctx,x,y,1.1+(i%3)*.55,'#90dfff');}
    ctx.save();ctx.translate(cx,cy);ctx.rotate(-.22);ctx.scale(1,.9);
    // Dark rim and metallic bevel.
    ctx.shadowBlur=25;ctx.shadowOffsetY=12;ctx.shadowColor='#080c19c0';ctx.fillStyle='#0e2034';ctx.beginPath();ctx.arc(0,7,r+8,0,TAU);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    let metal=ctx.createLinearGradient(-r,-r,r,r);metal.addColorStop(0,'#e3eddb');metal.addColorStop(.27,'#6e90a7');metal.addColorStop(.48,'#e5f4e4');metal.addColorStop(.7,'#577891');metal.addColorStop(1,'#aac7d3');
    ctx.fillStyle=metal;ctx.beginPath();ctx.arc(0,0,r+6,0,TAU);ctx.fill();ctx.fillStyle='#16293b';ctx.beginPath();ctx.arc(0,0,r-9,0,TAU);ctx.fill();
    ctx.save();ctx.rotate(t*.78);
    for(let j=0;j<9;j++){
      ctx.save();ctx.rotate(j*TAU/9);
      const blade=ctx.createLinearGradient(0,-r,r*.85,r*.15);blade.addColorStop(0,'#edf0cf');blade.addColorStop(.42,'#94b9c8');blade.addColorStop(1,'#284b6f');
      ctx.fillStyle=blade;ctx.strokeStyle='#d8eff4a0';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(r*.12,-r*.12);ctx.bezierCurveTo(r*.28,-r*.53,r*.55,-r*.79,r*.76,-r*.40);ctx.bezierCurveTo(r*.87,-r*.18,r*.55,r*.13,r*.17,r*.15);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }ctx.restore();
    const hub=ctx.createRadialGradient(-r*.10,-r*.12,0,0,0,r*.26);hub.addColorStop(0,'#ecf7df');hub.addColorStop(.46,'#a3c9d6');hub.addColorStop(1,'#38536c');ctx.fillStyle=hub;ctx.beginPath();ctx.arc(0,0,r*.245,0,TAU);ctx.fill();ctx.strokeStyle='#e5f4f3';ctx.lineWidth=1.4;ctx.stroke();
    ctx.fillStyle='#d5e7dd';ctx.beginPath();ctx.arc(0,0,r*.067,0,TAU);ctx.fill();ctx.restore();
    // Feedback arc around the turbine illustration.
    ctx.strokeStyle='#d2f4fb90';ctx.lineWidth=1.2;ctx.setLineDash([4,7]);ctx.beginPath();ctx.ellipse(cx,cy,r*1.31,r*1.28,0,-Math.PI*.55,Math.PI*.78);ctx.stroke();ctx.setLineDash([]);
    const angle=(t*.45)%(Math.PI*1.33)-Math.PI*.55;glowDot(ctx,cx+Math.cos(angle)*r*1.31,cy+Math.sin(angle)*r*1.28,3,'#d9fc63');
    // Schematic outgoing water flow.
    for(let k=0;k<5;k++){ctx.strokeStyle='rgba(162,225,255,'+(.22-k*.025)+')';ctx.beginPath();ctx.moveTo(cx+r*.70,cy+r*.4+k*6);ctx.bezierCurveTo(cx+r*1.22,cy+r*.6+k*6,w*.83,cy+r*.14+k*6,w+6,cy+r*.52+k*6);ctx.stroke();}
  }
  function contact(ctx,w,h,t){
    const cx=w*.92,cy=h*.45,base=Math.min(w*.46,h*.7);
    for(let i=0;i<15;i++){ctx.strokeStyle='rgba(208,250,104,'+(0.13-i*.005)+')';ctx.lineWidth=1.1;ctx.beginPath();const r=base*.28+i*base*.073+Math.sin(t*.45+i*.3)*base*.02;ctx.ellipse(cx,cy,r,r*.65,-.65,0,TAU);ctx.stroke();}
  }
  scene('orbitCanvas',orbit);scene('networkCanvas',network);scene('turbineCanvas',turbine);scene('contactCanvas',contact);
  const canvasVisibility = new IntersectionObserver(entries => entries.forEach(entry => {const s=scenes[entry.target.id];if(s){s.visible=entry.isIntersecting;if(noMotion&&s.visible)drawAll(sceneTime);}}),{rootMargin:'100px 0px'});
  Object.values(scenes).forEach(s=>canvasVisibility.observe(s.c));
  function drawAll(t){Object.values(scenes).forEach(s=>{if(s.w&&s.h&&s.ctx&&s.visible&&s.c.getClientRects().length&&(!s.c.closest(".project-slide")||s.c.closest(".project-slide").classList.contains("current"))){s.ctx.clearRect(0,0,s.w,s.h);s.draw(s.ctx,s.w,s.h,t);}});}
  function update(ts){ if(noMotion){animId=0;return;} if(previousTime)sceneTime+=Math.min(.05,(ts-previousTime)/1000);previousTime=ts;drawAll(sceneTime);animId=requestAnimationFrame(update); }
  const onResize=()=>{resizeScenes();drawAll(sceneTime);};window.addEventListener('resize',onResize,{passive:true});
  if('ResizeObserver' in window){const ro=new ResizeObserver(onResize);Object.values(scenes).forEach(s=>ro.observe(s.c));}
  showProject(0);resizeScenes();applyMotion();drawAll(sceneTime);
})();
