(() => {
  const root = document.documentElement;
  const board = document.querySelector('.system-board');
  const motionButton = document.getElementById('motion-toggle');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'voice';
  let paused = preference.matches;
  let savedMotion = null;
  try { savedMotion = localStorage.getItem('annie-motion'); if (savedMotion !== null) paused = savedMotion === 'paused'; } catch {}
  const copy = () => translations[document.body.dataset.language || 'zh'];
  const modes = {
    voice: {core:'AI Voice',label:'CONVERSATION ENGINE',nodes:['SIP / Phone','ElevenLabs','ERP / Kintone','Notifications'],prefix:'voice',description:'systemVoiceDesc',code:'SYS / 01'},
    automation: {core:'Workflow',label:'CREATIVE AUTOMATION',nodes:['One idea','Generative AI','RAS / n8n','Social channels'],prefix:'auto',description:'systemAutomationDesc',code:'SYS / 02'},
    infra: {core:'Systems',label:'SELF-HOSTED FOUNDATION',nodes:['Proxmox VE','Tailscale / CF','Docker','NAS / Backup'],prefix:'infra',description:'systemInfraDesc',code:'SYS / 03'}
  };
  function renderSystem() {
    const configuration = modes[mode];
    board.dataset.mode = mode;
    document.getElementById('system-core-title').textContent = configuration.core;
    document.getElementById('system-core-label').textContent = configuration.label;
    document.querySelector('.board-code').textContent = configuration.code;
    ['a','b','c','d'].forEach((letter,index) => {
      document.getElementById('node-'+letter).textContent = configuration.nodes[index];
      document.getElementById('node-'+letter+'-sub').textContent = copy()[configuration.prefix+'Node'+letter.toUpperCase()];
    });
    document.getElementById('system-description').textContent = copy()[configuration.description];
    document.querySelector('.system-diagram').setAttribute('aria-label', copy()[configuration.description]);
    document.querySelector('.system-tabs').setAttribute('aria-label',copy().systemTitle);
    document.querySelectorAll('[data-system]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.system === mode)));
  }
  document.querySelectorAll('[data-system]').forEach(button => {
    button.addEventListener('click',() => {mode = button.dataset.system;renderSystem();});
    button.addEventListener('keydown',event => {
      const options = [...document.querySelectorAll('[data-system]')];
      let index = options.indexOf(button);
      if (event.key === 'ArrowRight') index = (index+1)%options.length;
      else if (event.key === 'ArrowLeft') index = (index+options.length-1)%options.length;
      else return;
      event.preventDefault();options[index].focus();options[index].click();
    });
  });
  function renderMotion() {
    root.classList.toggle('motion-off',paused);
    motionButton.textContent = paused ? copy().resumeMotion : copy().pauseMotion;
    motionButton.setAttribute('aria-pressed',String(paused));
  }
  motionButton.addEventListener('click',() => {
    paused = !paused;renderMotion();savedMotion = paused ? 'paused' : 'playing';
    try {localStorage.setItem('annie-motion',savedMotion);} catch {}
  });
  preference.addEventListener('change',event => {if(savedMotion === null){paused=event.matches;renderMotion();}});
  document.addEventListener('languagechange',() => {renderSystem();renderMotion();document.getElementById('copy-status').textContent='';});
  renderSystem();renderMotion();

  document.getElementById('copy-email').addEventListener('click',async () => {
    try {
      await navigator.clipboard.writeText('mushanni@gmail.com');
      document.getElementById('copy-status').textContent=copy().copiedEmail;
    } catch {
      document.getElementById('copy-status').textContent=copy().copyFailed;
    }
  });

  if ('IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if(entry.isIntersecting){entry.target.classList.remove('awaiting-reveal');reveal.unobserve(entry.target);}
      });
    },{threshold:0.04,rootMargin:'0px 0px -25px 0px'});
    const candidates = document.querySelectorAll('.section-heading,.work-section .project,.lab-grid,.expertise-row,.process-grid article,.about-heading,.about-grid,.contact-section h2');
    candidates.forEach(element => {
      element.dataset.reveal='';
      if(element.getBoundingClientRect().top > window.innerHeight){element.classList.add('awaiting-reveal');reveal.observe(element);}
    });
    root.classList.add('motion-ready');
  }
  const progress = document.createElement('div');
  progress.className='scroll-progress';progress.setAttribute('aria-hidden','true');document.body.prepend(progress);
  const links=[...document.querySelectorAll('.site-header nav a')];
  const sections=links.map(link=>document.querySelector(link.getAttribute('href')));
  let scheduled=false;
  function updateScroll(){
    scheduled=false;
    const available=root.scrollHeight-window.innerHeight;
    progress.style.transform='scaleX('+(available>0?Math.min(1,Math.max(0,window.scrollY/available)):0)+')';
    let current=-1;
    sections.forEach((section,index)=>{if(section.getBoundingClientRect().top<window.innerHeight*.38)current=index;});
    links.forEach((link,index)=>{
      link.classList.toggle('current',index===current);
      if(index===current)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
    });
  }
  function queueScroll(){if(!scheduled){scheduled=true;requestAnimationFrame(updateScroll);}}
  window.addEventListener('scroll',queueScroll,{passive:true});
  window.addEventListener('resize',queueScroll,{passive:true});
  document.addEventListener('languagechange',queueScroll);updateScroll();
  const hero = document.querySelector('.hero');
  if(window.matchMedia('(pointer:fine)').matches){
    hero.addEventListener('pointermove',event=>{
      if(paused)return;
      const box=hero.getBoundingClientRect();
      hero.style.setProperty('--spot-x',((event.clientX-box.left)/box.width*100)+'%');
      hero.style.setProperty('--spot-y',((event.clientY-box.top)/box.height*100)+'%');
    },{passive:true});
  }
})();
