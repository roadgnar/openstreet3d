const $=s=>document.querySelector(s), get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.json()});
Promise.all([get('/map.json'),get('/assets/states.json')]).then(([data,us])=>{
  const project=d3.geoAlbersUsa().scale(1300).translate([487.5,305]);
  const cities=data.map(c=>({...c,xy:project(c.at)}));
  const svg=d3.select('.stage svg'),g=svg.select('g'),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let k=1,active=null,shown=cities,votes=new Map();
  g.selectAll('.state').data(topojson.feature(us,us.objects.states).features).join('path').attr('class','state').attr('d',d3.geoPath());
  const dots=g.selectAll('.dot').data(cities).join('circle').attr('class',c=>'dot'+(c.public_data?' ready':c.status==='coming_soon'?' soon':'')).attr('cx',c=>c.xy[0]).attr('cy',c=>c.xy[1])
    .on('pointerenter',(e,c)=>sign(c)).on('pointerleave',()=>sign(active)).on('click',(e,c)=>pick(c,false));
  const labels=g.selectAll('.name').data(cities).join('text').attr('class','name').text(c=>c.name);
  const priority=c=>['ny/new-york-city','ca/los-angeles','ca/san-francisco','ma/boston','tx/austin','tx/houston','wa/seattle','ga/atlanta','pa/pittsburgh','mi/ann-arbor','dc/washington','fl/miami','co/denver','il/chicago','ri/providence','ny/ithaca','il/urbana','hi/honolulu'].includes(c.id)?0:1;
  const px=()=>{const r=svg.node().getBoundingClientRect();return Math.min(r.width/1130,r.height/630)*k};
  function draw(){
    const u=1/px(),on=new Set(shown),taken=[];
    dots.attr('r',c=>(c===active?8:5.5)*u).attr('stroke-width',1.5*u).classed('off',c=>!on.has(c));
    const keep=new Map();
    [...shown].sort((a,b)=>priority(a)-priority(b)).forEach(c=>{
      const w=(c.name.length*7+6)*u,h=15*u;
      for(const left of [false,true]){
        const x=left?c.xy[0]-10*u-w:c.xy[0]+10*u,y=c.xy[1]-h/2,b=[x,y,x+w,y+h];
        const hit=taken.some(t=>b[0]<t[2]&&b[2]>t[0]&&b[1]<t[3]&&b[3]>t[1])||cities.some(o=>o!==c&&o.xy[0]>b[0]-6*u&&o.xy[0]<b[2]+6*u&&o.xy[1]>b[1]-4*u&&o.xy[1]<b[3]+4*u);
        if(!hit){taken.push(b);keep.set(c,left);break}
      }
    });
    labels.attr('display',c=>keep.has(c)?null:'none').attr('font-size',12.5*u).attr('stroke-width',3*u).attr('text-anchor',c=>keep.get(c)?'end':'start')
      .attr('x',c=>c.xy[0]+(keep.get(c)?-10:10)*u).attr('y',c=>c.xy[1]+4.5*u);
    sign(active);
  }
  function sign(c){
    const el=$('#sign');if(!c){el.style.visibility='hidden';return}
    el.innerHTML='<b></b><span></span>';el.children[0].textContent=`${c.name}, ${c.id.slice(0,2).toUpperCase()}`;el.children[1].textContent=c.public_data?'Open now':c.status==='coming_soon'?'Vote for it':'Next on the list';
    const p=new DOMPoint(...c.xy).matrixTransform(g.node().getScreenCTM()),m=$('.stage').getBoundingClientRect();
    const x=p.x-m.left,y=p.y-m.top;if(x<0||y<0||x>m.width||y>m.height){el.style.visibility='hidden';return}
    el.style.left=Math.max(8,Math.min(m.width-el.offsetWidth-8,x+16))+'px';
    el.style.top=(y>el.offsetHeight+24?y-el.offsetHeight-16:y+16)+'px';el.style.visibility='visible';
  }
  const zoom=d3.zoom().extent([[-85,-10],[1045,620]]).scaleExtent([1,60]).translateExtent([[-85,-10],[1045,620]]).on('zoom',e=>{k=e.transform.k;g.attr('transform',e.transform);draw()});
  svg.call(zoom);
  const move=()=>still?svg:svg.transition().duration(650);
  function pick(c,fly=true){
    active=c;document.querySelectorAll('.row').forEach(b=>{const on=b.dataset.id===c.id;b.classList.toggle('on',on);if(on)b.scrollIntoView({block:'nearest'})});
    if(fly)move().call(zoom.transform,d3.zoomIdentity.translate(480,305).scale(Math.max(k,7)).translate(-c.xy[0],-c.xy[1]));
    draw();
  }
  function list(){
    const q=$('#q').value.trim().toLowerCase();
    shown=cities.filter(c=>[c.name,c.state,...c.schools].join(' ').toLowerCase().includes(q));
    if(!shown.includes(active))active=null;
    const el=$('#list');el.replaceChildren();
    for(const [state,cs] of d3.sort(d3.group(shown,c=>c.state),d=>d[0])){
      const h=document.createElement('h2');h.textContent=state;el.append(h);
      for(const c of cs){
        const row=document.createElement('div');row.className='row'+(c===active?' on':'');row.dataset.id=c.id;
        const b=document.createElement('button');b.innerHTML='<b></b><span></span>';b.children[0].textContent=c.name;b.children[1].textContent=c.schools.join(', ');b.onclick=()=>pick(c);
        const a=document.createElement('a');
        if(c.vote){a.href=c.vote;a.target='_blank';a.rel='noopener';a.textContent=votes.get(c.vote)?`Vote ${votes.get(c.vote)}`:'Vote';a.setAttribute('aria-label',`Vote for ${c.name} on GitHub`)}
        else{a.href=`/cities/${c.id}/`;a.textContent='View';a.setAttribute('aria-label',`View ${c.name} in 3D`)}
        row.append(b,a);el.append(row)}
    }
    if(!shown.length)el.innerHTML='<div id="none">No match. Ask us to map it below.</div>';
    const soon=cities.filter(c=>c.status==='coming_soon').length;
    $('#count').textContent=q?`${shown.length} of ${cities.length} cities match`:`${cities.length} cities. ${soon} need your vote.`;
    draw();
  }
  $('#q').oninput=list;
  document.querySelectorAll('.zoom button').forEach(b=>b.onclick=()=>+b.dataset.k?move().call(zoom.scaleBy,+b.dataset.k):move().call(zoom.transform,d3.zoomIdentity));
  addEventListener('resize',draw);list();const h=cities.find(c=>c.id===location.hash.slice(1));if(h)pick(h);document.body.dataset.ready=1;
  get('https://api.github.com/repos/roadgnar/openstreet3d/issues?labels=city-vote&per_page=100').then(is=>{votes=new Map(is.map(i=>[i.html_url,i.reactions['+1']]));list()}).catch(()=>{});
}).catch(e=>{$('#count').textContent=`Could not load ${e.message}. Reload the page to try again.`});
