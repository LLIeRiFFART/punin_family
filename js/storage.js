// Просмотр данных. В локальной версии единственный источник — data/family.js.
(function(K){
  'use strict';
  const hosted=window.FAMILY_HOST;
  const remotePath = path => /^\/api\/media\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(path);
  const localPath = path => /^(?:img\/photos|documents)\/[\p{Letter}\p{Number}._ -]{1,180}\.(?:jpg|jpeg|png|webp|pdf)$/iu.test(path);
  const blank = {id:'',first:'',last:'',middle:'',nick:'',maiden:'',label:'',sex:'u',born:'',died:'',birthplace:'',deathplace:'',places:'',grave:'',education:'',occupation:'',bio:'',question:'',source:'',status:'memory',portrait:1,photo:'',gallery:[]};
  const url=path=>localPath(path)||(hosted&&remotePath(path))?path:'';
  function load(){
    const raw=window.FAMILY_DATA;
    const f=JSON.parse(JSON.stringify(raw));
    const people=new Set(f.people.map(p=>p.id));
    // У заполненных мест остаётся тот же id и все прежние связи.
    const vacant=[];
    for(const s of f.slots||[]){
      if(people.has(s.id))continue;
      if(s.first||s.last||s.nick||s.label||s.middle||s.born||s.died||s.education||s.occupation||s.bio||s.gallery?.length){
        if(!s.first&&!s.last&&!s.nick&&!s.label)s.label=s.position||K.slotTitle(f,s.id);
        f.people.push(s);people.add(s.id);
      }else vacant.push(s);
    }
    f.slots=vacant;
    for(const p of f.people){
      const media=(p.gallery||[]).filter(m=>url(m.path));
      p.gallery=media.map(m=>({...m,title:m.title||m.path.split('/').pop()}));
      for(const [k,v] of Object.entries(blank))if(p[k]==null)p[k]=v;
    }
    validate(f);
    return f;
  }
  function validDate(value){
    if(!value)return true;
    const x=value.match(/^(?:≈\s*|около\s+|ок\.\s*)?(?:(\d{1,2})\.(\d{1,2})\.)?(\d{4})$/i);
    return !!(x&&+x[3]&&(!x[1]||(+x[2]>=1&&+x[2]<=12&&+x[1]>=1&&+x[1]<=new Date(+x[3],+x[2],0).getDate())));
  }
  function validate(f){
    const ids = new Set(f.people.map(p=>p.id)),pairs=new Set(),children=new Map();
    if(!f.title||f.title.length>80||!ids.has(f.home)||f.people.length!==ids.size)throw Error('Проверьте название и главного человека.');
    for(const s of f.slots){
      if(!/^[a-zA-Z0-9_-]{1,70}$/.test(s.id)||ids.has(s.id)||!['m','f'].includes(s.sex))throw Error('Проверьте свободные места на дереве.');
      ids.add(s.id);
    }
    for(const p of f.people){
      if(!/^[a-zA-Z0-9_-]{1,70}$/.test(p.id)||!['m','f','u'].includes(p.sex))throw Error('Проверьте данные человека.');
      if(!(p.first||p.last||p.nick||p.label))throw Error('Введите имя, фамилию, домашнее имя или родство.');
      if(!validDate(p.born)||!validDate(p.died))throw Error('Проверьте даты. Подойдут ДД.ММ.ГГГГ, год или ≈ 1933.');
      const number=(v,end=false)=>{const a=v.match(/\d+/g);return Number(a.at(-1))*10000+(a.length===3?100*Number(a[1])+Number(a[0]):end?1231:0)};
      if(p.born&&p.died&&number(p.born)>number(p.died,true))throw Error('Дата смерти раньше рождения.');
    }
    for(const e of f.edges){
      if(!ids.has(e.a)||!ids.has(e.b)||e.a===e.b||!['parent','grand','sibling','kin','partner','hypothesis','association'].includes(e.kind))throw Error('Проверьте связь с родственником.');
      const pair=[e.a,e.b].sort().join(':');
      if(pairs.has(pair))throw Error('У этих людей уже есть связь.');
      pairs.add(pair);
      if(e.kind==='parent'||e.kind==='grand')children.set(e.a,[...(children.get(e.a)||[]),e.b]);
    }
    const done=new Set(),visiting=new Set();
    function check(i){
      if(done.has(i))return;
      if(visiting.has(i))throw Error('Человек не может быть собственным предком.');
      visiting.add(i);(children.get(i)||[]).forEach(check);visiting.delete(i);done.add(i);
    }
    ids.forEach(check);
  }
  K.store={blank,load,url};
})(window.Kin);
