// Одна карточка — одна галерея снимков и местных документов.
(function(K){
  'use strict';
  const isPDF=m=>m.path.toLowerCase().endsWith('.pdf');
  function galleryItem(m,extra=''){
    const {esc,store,icon}=K;
    if(isPDF(m))return '<span class="pdf-view">'+icon('FileText',60)+'<b>PDF</b></span>';
    return '<img class="'+extra+'" alt="'+esc(m.title)+'" draggable="false" src="'+esc(store.url(m.path))+'">';
  }
  function unavailable(el){
    el.querySelectorAll('img').forEach(image=>{
      image.onerror=()=>{image.replaceWith(Object.assign(document.createElement('span'),{className:'missing',textContent:'Файл не найден'}))};
    });
  }
  function swipe(el,change){
    let start;
    el.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
    el.addEventListener('touchend',e=>{
      if(!start)return;
      const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
      if(Math.abs(x)>55&&Math.abs(y)<35)change(x>0?-1:1);
      start=null;
    },{passive:true});
  }
  function viewer(items,index,sync){
    const {q,esc,only,store,icon}=K,box=K.viewer;
    let zoom=1,angle=0;
    function draw(){
      const item=items[index],pdf=isPDF(item);
      box.innerHTML='<div class="viewer-inside"><div class="viewer-header"><span>'+esc(item.title)+'</span><div class="row">'+
        (pdf?'':only('zoom-out','Уменьшить','Minus')+only('zoom-in','Увеличить','Plus')+only('rotate','Повернуть','RotateCw'))+
        '<a class="icon-btn" title="Скачать" aria-label="Скачать" href="'+esc(store.url(item.path))+'" download="'+esc(item.path.split('/').pop())+'">'+icon('Download')+'</a>'+
        only('dismiss','Закрыть просмотр','X')+'</div></div><div class="viewer-stage">'+
        (pdf?'<a class="open-pdf" href="'+esc(store.url(item.path))+'" target="_blank" rel="noopener">'+galleryItem(item)+'Открыть PDF</a>':'<div class="pan">'+galleryItem(item)+'</div>')+
        '</div><div class="viewer-foot">'+(items.length>1?only('prev','Предыдущий файл','ChevronLeft')+'<span>'+(index+1)+' / '+items.length+'</span>'+only('next','Следующий файл','ChevronRight'):'')+(item.review?'<span class="review">Для сверки</span>':'')+'</div></div>';
      zoom=1;angle=0;unavailable(box);K.fx.reveal(q('.viewer-stage',box),2);
      swipe(q('.viewer-stage',box),d=>{if(zoom===1)move(d)});
      q('[data-act="dismiss"]',box).focus({preventScroll:true});
    }
    function move(d){
      index=(index+d+items.length)%items.length;draw();sync(index);
    }
    function resize(mult,turn=false){
      const img=q('.pan img',box);if(!img)return;
      const pane=q('.viewer-stage',box);
      const x=(pane.scrollLeft+pane.clientWidth/2)/pane.scrollWidth;
      const y=(pane.scrollTop+pane.clientHeight/2)/pane.scrollHeight;
      if(turn)angle=(angle+90)%360;
      zoom=Math.max(1,Math.min(5,zoom*mult));
      img.style.transform='rotate('+angle+'deg)';
      const wrap=q('.pan',box);
      wrap.style.width=zoom*100+'%';wrap.style.height=zoom*100+'%';
      img.style.width=angle%180?wrap.clientHeight+'px':'100%';img.style.height=angle%180?wrap.clientWidth+'px':'100%';
      pane.scrollTo({left:x*pane.scrollWidth-pane.clientWidth/2,top:y*pane.scrollHeight-pane.clientHeight/2});
      img.style.cursor=zoom>1?'zoom-out':'zoom-in';
    }
    const close=()=>K.fx.hide(box);
    box.oncancel=e=>{e.preventDefault();close()};
    box.onkeydown=e=>{
      if(e.key==='ArrowLeft')move(-1);
      if(e.key==='ArrowRight')move(1);
    };
    box.onclick=e=>{
      if(e.target===box)return close();
      if(e.target.matches('.pan img'))return resize(zoom>1?1/zoom:2);
      const act=e.target.closest('[data-act]')?.dataset.act;
      if(act==='dismiss')close();
      if(act==='next'||act==='prev')move(act==='next'?1:-1);
      if(act==='zoom-in'||act==='zoom-out')resize(act==='zoom-in'?1.35:1/1.35);
      if(act==='rotate')resize(1,true);
    };
    box.showModal();draw();
  }
  K.profile=function(id){
    const {q,esc,icon,only,face,full,textDate,person,store}=K;
    const slot=K.family.slots.find(s=>s.id===id);
    const p=person(id)||(slot&&{...store.blank,...slot,label:K.slotTitle(K.family,id),gallery:[]});
    if(!p)return;
    const items=p.gallery,has=items.length>0;
    const docs=items.filter(item=>item.kind==='document');
    const value=s=>s?esc(s):'<span class="unknown">—</span>';
    const line=(label,s)=>'<div class="entry"><dt>'+esc(label)+'</dt><dd>'+value(s)+'</dd></div>';
    const forms=(m,f,u)=>p.sex==='f'?f:p.sex==='m'?m:u;
    const date=K.years(p);
    const dates=date?'<p class="life-dates">'+esc(date)+'</p>':'<p class="life-dates">Рождение: '+value('')+'</p><p class="life-dates death-date">Смерть: '+value('')+'</p>';
    const locations=[p.birthplace?'Место рождения — '+p.birthplace:'',p.deathplace?'Место смерти — '+p.deathplace:''].filter(Boolean);
    const names=[
      p.nick&&full(p)!==p.nick&&p.nick.toLowerCase().replaceAll('ё','е')!==p.first.toLowerCase().replaceAll('ё','е')?'В семье — '+p.nick:''].filter(Boolean);
    const facts=[p.bio,...locations,p.places?'Места жизни — '+p.places:'',p.grave?'Захоронение — '+p.grave:''].filter(Boolean);
    const allReview=docs.length>0&&docs.every(m=>m.review);
    const links=docs.map(it=>'<a class="source-link" href="'+esc(store.url(it.path))+'" data-file="'+items.indexOf(it)+'">'+icon('FileText',18)+
      '<span>'+esc(it.title)+'</span>'+(it.review&&!allReview?'<small>Для сверки</small>':'')+'</a>').join('');
    const check=K.family.research?.[id];
    const researchPage=K.family.researchPages?.includes(id);
    const archived=K.family.profileArchive?.includes(id);
    const reportLink=researchPage?'research/index.html#'+id:archived?'research/profile-notes-v30.html#'+id:check?'research/index.html':'';
    const report=reportLink?'<a class="source-link" target="_blank" rel="noopener noreferrer" href="'+esc(reportLink)+'">'+icon('FileText',18)+'<span>Материалы исследования</span></a>':'';
    const sources='<section class="citations"><h3>Источники'+(allReview?'<small class="source-status">Для сверки</small>':'')+'</h3>'+
      ((report+links)||'<span class="unknown">—</span>')+'</section>';
    const film=items.length>1?'<div class="thumbs">'+items.map((it,i)=>'<button data-act="thumb" data-index="'+i+'" title="'+esc(it.title)+'" aria-label="'+esc(it.title)+'">'+galleryItem(it)+'</button>').join('')+'</div>':'';
    const header=only('close','Закрыть карточку','X');
    const html='<div class="profile-shell"><div class="profile-top">'+header+'</div>'+
      '<div class="gallery"><div class="showcase"></div>'+film+'</div>'+
      '<div class="about"><div class="about-scroll"><div class="identity"><h2>'+esc(full(p))+'</h2>'+
      dates+(names.length?'<p>'+esc(names.join(' · '))+'</p>':'')+'</div>'+
      '<dl class="biography">'+line(forms('Где учился','Где училась','Образование'),p.education)+
      line(forms('Кем работал','Кем работала','Работа'),p.occupation)+
      line('Факты из жизни',facts.join('\n'))+'</dl>'+sources+'</div></div></div>';
    K.modal('profile',html);
    const main=q('.showcase'),strip=q('.thumbs');
    let active=0;
    function select(i){
      if(!has){
        main.innerHTML='<div class="no-photo">'+face(p,false)+'</div>';
        return;
      }
      active=(i+items.length)%items.length;
      const media=items[active];
      main.innerHTML='<button class="main-file '+(media.kind==='photo'?'picture':'paper')+'" data-act="enlarge" aria-label="Открыть '+esc(media.title)+'">'+galleryItem(media)+(media.review?'<span class="review">Для сверки</span>':'')+'<span class="expand-file">'+icon('Maximize2',17)+'</span></button>'+
      (items.length>1?only('prev','Предыдущий файл','ChevronLeft')+only('next','Следующий файл','ChevronRight'):'');
      if(strip){
        const thumbs=[...strip.children];thumbs.forEach((b,j)=>b.classList.toggle('on',active===j));
        const target=thumbs[active];
        strip.scrollLeft=target.offsetLeft-strip.clientWidth/2+target.clientWidth/2;
      }
      unavailable(main);
      K.fx.reveal(q('.main-file',main),3);
    }
    select(0);if(strip)unavailable(strip);
    if(has)swipe(main,d=>select(active+d));
    q('.profile-shell').onkeydown=e=>{
      if(e.key==='ArrowLeft')select(active-1);if(e.key==='ArrowRight')select(active+1);
    };
    K.all('.source-link[data-file]').forEach(link=>link.onclick=e=>{
      e.preventDefault();select(+link.dataset.file);viewer(items,active,select);
    });
    K.actions={
      thumb:b=>select(+b.dataset.index),
      prev:()=>select(active-1),next:()=>select(active+1),
      enlarge:()=>viewer(items,active,select)
    };
  };
})(window.Kin);
