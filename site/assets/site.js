const root=document.documentElement;
document.querySelector('#theme').onclick=()=>{const d=root.dataset.theme==='dark'?'light':'dark';root.dataset.theme=d;try{localStorage.theme=d}catch{}dispatchEvent(new Event('theme'))};
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-copy]');if(!b)return;
  const t=b.dataset.copy?document.querySelector(b.dataset.copy).innerText:b.parentElement.querySelector('code').innerText;
  try{await navigator.clipboard.writeText(t.trim());b.textContent='Copied'}catch{b.textContent='Press Ctrl+C'}
  setTimeout(()=>b.textContent='Copy',1600);
});
document.querySelectorAll('[role=tablist]').forEach(l=>{
  const tabs=[...l.children],show=t=>{tabs.forEach(x=>{const on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;document.getElementById(x.getAttribute('aria-controls')).hidden=!on})};
  tabs.forEach((t,i)=>{t.onclick=()=>show(t);t.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){const n=tabs[(i+d+tabs.length)%tabs.length];show(n);n.focus()}}});
});
if(document.querySelector('[data-vote]'))fetch('https://api.github.com/repos/roadgnar/openstreet3d/issues?labels=city-vote&per_page=100').then(r=>r.ok?r.json():[]).then(is=>{
  const v=new Map(is.map(i=>[String(i.number),i.reactions['+1']]));
  document.querySelectorAll('[data-vote]').forEach(a=>{const n=v.get(a.dataset.vote);if(n)a.textContent=`Vote ${n}`});
}).catch(()=>{});
