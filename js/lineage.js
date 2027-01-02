// Родственные связи. Пустые места в схеме отделены от карточек людей.
window.Kin = window.Kin || {};
(function(K){
  'use strict';
  const roots=['vlad','gala','victor','adel'];
  const label=sex=>sex==='m'?'Отец':'Мать';
  const isParent=e=>e.kind==='parent'||e.kind==='grand';
  function diagram(f,side='',focus=''){
    const list=new Map([...f.people,...f.slots.map(s=>({...s,label:label(s.sex),empty:true}))].map(p=>[p.id,p]));
    const shown=new Set();
    if(!side){
      // В общем дереве показываем все связанные группы. Отдельные записи доступны в «Людях».
      for(const e of f.edges){shown.add(e.a);shown.add(e.b)}
      if(list.has(focus)&&!list.get(focus).archivedCandidate)shown.add(focus);
      shown.add(f.home);
    }else{
      // Прямые предки, братья и сёстры с их семьями, потомки выбранного человека.
      // Включаем пару лишь для выбранного человека, оставляя предков второй ветви в её фильтре.
      for(const e of f.edges)if(e.kind==='partner'&&(e.a===side||e.b===side))shown.add(e.a===side?e.b:e.a);
      const ancestors=new Set([side]),collateral=new Set(),children=new Set([side]);
      for(const id of ancestors)for(const e of f.edges){
        if(isParent(e)&&e.b===id)ancestors.add(e.a);
        if(e.kind==='sibling'&&(e.a===id||e.b===id))collateral.add(e.a===id?e.b:e.a);
      }
      for(const id of children)for(const e of f.edges)if(isParent(e)&&e.a===id)children.add(e.b);
      // Документированные дети предков — боковые родственники выбранной линии.
      // Они должны остаться в своём фильтре и после снятия candidateFor.
      for(const e of f.edges)if(e.kind==='parent'&&!e.uncertain&&ancestors.has(e.a)&&!ancestors.has(e.b)&&!children.has(e.b)&&list.get(e.b)?.status==='document')collateral.add(e.b);
      for(const id of collateral)for(const e of f.edges){
        // Показываем второго родителя в семье с общим предком, не его родословную.
        if(isParent(e)&&e.b===id&&f.edges.some(k=>isParent(k)&&k.b===id&&ancestors.has(k.a)))shown.add(e.a);
        if(isParent(e)&&e.a===id)collateral.add(e.b);
        if(e.kind==='partner'&&(e.b===id||e.a===id))shown.add(e.b===id?e.a:e.b);
      }
      for(const ids of [ancestors,collateral,children])for(const id of ids)shown.add(id);
    }
    for(const p of f.people)if(p.candidateFor&&!p.archivedCandidate&&shown.has(p.candidateFor))shown.add(p.id);
    for(const p of f.people)if(p.researchOnly)shown.delete(p.id);
    const people=[...list.values()].filter(p=>shown.has(p.id));
    const edges=f.edges.filter(e=>shown.has(e.a)&&shown.has(e.b));
    const record=people.filter(p=>!p.empty);
    const start=side||f.home;
    const genealogical=edges.filter(e=>!['hypothesis','association'].includes(e.kind));
    const levels=K.distances({edges:genealogical},start);
    for(const p of people)if(!p.candidateFor&&!levels.has(p.id)){
      for(const [id,l] of K.distances({edges:genealogical},p.id))levels.set(id,l);
    }
    const generations=new Set(record.filter(p=>!p.candidateFor).map(p=>levels.get(p.id))).size;
    return {people,edges,record,levels,generations};
  }
  // Подпись относится к ближайшему известному члену семьи.
  // Для имён без заданной формы показываем исходное написание.
  const genitive={Нионила:'Нионилы',Неонила:'Неонилы',Полина:'Полины',Олимпиада:'Олимпиады',Зоя:'Зои',Игнат:'Игната',Евдокия:'Евдокии',Андрей:'Андрея',Ольга:'Ольги',Константин:'Константина',Галина:'Галины',Владимир:'Владимира',Виктор:'Виктора',Адель:'Адель',Василий:'Василия',Илья:'Ильи',Пелагея:'Пелагеи',Макар:'Макара',Антонина:'Антонины',Омельян:'Омельяна'};
  function slotText(f,id){
    const seats=new Map(f.slots.map(s=>[s.id,s]));
    const slot=seats.get(id);
    if(!slot)return ['', ''];
    const seen=new Set([id]);
    let role=label(slot.sex),next=id;
    while(seats.has(next)){
      next=f.edges.find(e=>e.kind==='parent'&&e.a===next)?.b;
      if(!next||seen.has(next))break;
      seen.add(next);
      if(seats.has(next))role+=seats.get(next).sex==='m'?' отца':' матери';
    }
    const p=f.people.find(v=>v.id===next);
    const name=p?.first||p?.nick||p?.label||p?.last||'';
    const known=Object.hasOwn(genitive,name);
    return [role,known?genitive[name]:name,known?' ':' · '];
  }
  function slotTitle(f,id){
    const [role,name,separator]=slotText(f,id);
    return name?role+separator+name:role;
  }
  Object.assign(K,{roots,diagram,slotText,slotTitle});
})(window.Kin);
