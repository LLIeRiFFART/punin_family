// Шапка, фильтры и список людей.
(function(K){
  'use strict';
  const q=(sel,el=document)=>el.querySelector(sel);
  const all=(sel,el=document)=>[...el.querySelectorAll(sel)];
  const esc=str=>String(str??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(name,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(FamilyIcons[name]||'')+'</svg>';
  const only=(act,label,svg)=>'<button type="button" class="icon-btn" data-act="'+act+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+icon(svg)+'</button>';
  const person=id=>K.family.people.find(p=>p.id===id);
  const surname=p=>[p.last,p.maiden?'('+p.maiden+')':''].filter(Boolean).join(' ');
  const short=p=>[p.first,surname(p)||p.middle].filter(Boolean).join(' ')||p.nick||p.label;
  const full=p=>[p.last,p.first,p.middle].filter(Boolean).join(' ')+(p.maiden?' ('+p.maiden+')':'')||p.nick||p.label;
  const diedLabel=p=>p.sex==='f'?'Умерла':p.sex==='m'?'Умер':'Смерть:';
  const years=p=>p.born&&p.died?p.born+' - '+p.died:p.died?diedLabel(p)+(/^\d{4}$/.test(p.died)?' в ':' ')+p.died:p.born;
  const textDate=d=>d.replace(/(\d{1,2})\.(\d{1,2})\.(\d{4})/,(s,a,b,y)=>Number(a)+' '+['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][+b-1]+' '+y);
  const countPeople=people=>people.length+(people.some(p=>p.id==='twins')?1:0);
  const count=(n,a,b,c)=>n+' '+(n%10===1&&n%100!==11?a:[2,3,4].includes(n%10)&&!(n%100>=12&&n%100<=14)?b:c);
  function face(p,usePhoto=true){
    const photo=usePhoto&&p.gallery.find(x=>x.kind==='photo');
    if(photo)return '<span class="avatar photo"><img alt="" src="'+esc(K.store.url(photo.path))+'"></span>';
    if(p.sex==='u'||!p.first&&!p.nick)return '<span class="avatar empty-avatar">'+icon('UserRound',32)+'</span>';
    return '<span class="avatar silhouette" style="--col:'+p.portrait+';--row:'+(p.sex==='m'?0:1)+'"></span>';
  }
  const panel=q('#panel'),viewer=q('#viewer'),tree=q('#tree'),directory=q('#people'),menu=q('#modes'),viewButton=q('[data-act="view"]');
  function closeMenus(){
    menu.hidden=true;viewButton.setAttribute('aria-expanded','false');
  }
  function directoryList(){
    const list=[...(K.side?K.scope.record:K.family.people)].filter(p=>!p.researchOnly).sort((a,b)=>full(a).localeCompare(full(b),'ru'));
    directory.innerHTML=list.map(p=>{
      const yearsText=years(p);
      return '<button type="button" class="directory-item'+(p.id===K.focus?' selected':'')+'" aria-current="'+(p.id===K.focus)+'" data-person="'+p.id+'">'+face(p)+
        '<span><strong>'+esc(full(p))+'</strong><small>'+esc([yearsText,p.archivedCandidate?'Архивный след · гипотеза снята':p.candidateFor?'? · Связь не установлена':''].filter(Boolean).join(' · '))+'</small></span></button>';
    }).join('');
    directory.scrollTop=0;
    K.fx.cards(directory);
  }
  function modeMenu(){
    if(!menu.hidden){closeMenus();return}
    const choice=(id,title)=>{
      const on=K.side===id;
      return '<button data-side="'+id+'" aria-pressed="'+on+'">'+
        (id?face(person(id)):'<span class="avatar">'+icon('Network',19)+'</span>')+
        '<span>'+esc(title)+'</span>'+(on?icon('Check',17):'')+'</button>';
    };
    const options=K.roots.filter(person).map(id=>choice(id,short(person(id)))).join('');
    menu.innerHTML=choice('','Вся семья')+(options?'<small>По линии</small>'+options:'');
    menu.hidden=false;viewButton.setAttribute('aria-expanded','true');
  }
  function render(){
    const f=K.family;
    if(!K.roots.includes(K.side)||!person(K.side))K.side='';
    if(!person(K.focus))K.focus=K.side||f.home;
    const people=K.tab==='people',scope=K.scope=K.diagram(f,K.side,K.focus);
    if(!scope.record.some(p=>p.id===K.focus))K.focus=K.side||f.home;
    const current=K.side?short(person(K.side)):'Вся семья';
    const title=K.focus!==f.home||K.side||K.located||K.explicitFocus?short(person(K.focus)):f.title;
    q('#treeTitle').textContent=people?(K.side?current:'Люди'):title;
    q('#counts').innerHTML='<span>'+count(scope.generations,'поколение','поколения','поколений')+'</span><b></b><span>'+count(countPeople((people&&!K.side?f.people:scope.record).filter(p=>!p.candidateFor&&!p.researchOnly)),'человек','человека','человек')+(scope.record.some(p=>p.candidateFor)?' · '+scope.record.filter(p=>p.candidateFor).length+' для сверки':'')+'</span>';
    q('span',viewButton).textContent=current;
    viewButton.setAttribute('aria-label','Фильтры · '+current);
    viewButton.classList.toggle('filtered',!!K.side);
    all('.nav-tab').forEach(el=>{const on=el.dataset.act===K.tab;el.classList.toggle('active',on);el.setAttribute('aria-current',on?'page':'false')});
    directory.hidden=!people;tree.hidden=people;
    if(people)directoryList();else K.drawTree();
  }
  // Выбор не перерисовывает холст и не сбрасывает масштаб или положение.
  function selectPerson(id){
    const p=person(id);
    if(!p)return;
    K.focus=id;K.explicitFocus=true;
    if(K.tab==='tree')q('#treeTitle').textContent=short(p);
    K.selectTreeFocus(id);
    all('.directory-item',directory).forEach(el=>{
      const selected=el.dataset.person===id;
      el.classList.toggle('selected',selected);
      el.setAttribute('aria-current',String(selected));
    });
  }
  function chooseLine(id=''){
    K.side=id;K.focus=id||K.family.home;K.located=false;K.explicitFocus=false;
    closeMenus();render();
  }
  function modal(type,html,close){
    K.modalType=type;K.close=close||(()=>K.fx.hide(panel));
    panel.className='dialog '+type;
    panel.innerHTML=html;K.fx.show(panel);
  }
  Object.assign(K,{q,all,esc,icon,only,person,short,full,years,textDate,face,panel,viewer,modal,render,selectPerson,actions:{},tab:'tree',located:false,side:''});
  async function start(){
    K.family=await K.store.load();K.focus=K.family.home;
    all('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
    K.initTree();render();
    document.addEventListener('keydown',e=>{
      if(panel.open||viewer.open)return;
      if(e.key==='Escape'){
        if(!menu.hidden){closeMenus();viewButton.focus()}
        return;
      }
      if(!menu.hidden&&['ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();
        const options=all('button',menu),idx=options.indexOf(document.activeElement);
        options[(idx<0?e.key==='ArrowDown'?0:options.length-1:(idx+(e.key==='ArrowDown'?1:-1)+options.length)%options.length)].focus();
        return;
      }
    });
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('.views'))closeMenus()});
    document.addEventListener('focusin',e=>{if(!e.target.closest('.views'))closeMenus()});
    panel.addEventListener('cancel',e=>{e.preventDefault();K.close()});
    document.addEventListener('click',e=>{
      if(e.target===panel){K.close();return}
      const el=e.target.closest('[data-person],[data-act],[data-side],[data-slot]');
      if(!el||viewer.open)return;
      const {act,person:id,side,slot}=el.dataset;
      if(act==='view'){modeMenu();return}
      closeMenus();
      if(side!==undefined){chooseLine(side);viewButton.focus({preventScroll:true});return}
      if(id||slot){if(id)selectPerson(id);K.profile(id||slot);return}
      if(panel.open){if(act==='close')K.close();else K.actions[act]?.(el);return}
      if(act==='home'){K.tab='tree';chooseLine();return}
      if(act==='people'||act==='tree'){K.tab=act;render()}
      if(['plus','minus','actual','fit','center'].includes(act))K.zoomAction(act);
    });
    document.addEventListener('error',e=>{
      if(e.target?.tagName==='IMG'&&e.target.closest('.photo')){
        e.target.parentNode.classList.add('empty-avatar');
        e.target.parentNode.innerHTML=icon('UserRound',32);
      }
    },true);
  }
  start().catch(e=>{q('#kin').innerHTML='<div class="load-error"><h2>Дерево не открылось</h2><p>'+esc(e.message)+'</p></div>'});
})(window.Kin);
