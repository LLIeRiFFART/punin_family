// Схема дерева. Координаты подписей, значков и линий используют одну систему.
(function(K){
  'use strict';
  const other=(e,id)=>e.a===id?e.b:e.a;
  const vertical=e=>e.kind==='parent'||e.kind==='grand';
  function distances({edges},start){
    const steps=new Map([[start,0]]);
    for(const [id,level] of steps)for(const e of edges){
      if(id!==e.a&&id!==e.b)continue;
      const to=other(e,id),dy=e.kind==='parent'?1:e.kind==='grand'?2:0;
      if(!steps.has(to))steps.set(to,level+(id===e.a?dy:-dy));
    }
    return steps;
  }

  const left=n=>n.x-n.w/2, right=n=>n.x+n.w/2, top=n=>n.y-n.h/2;
  // Важна середина видимого отрезка, в том числе для карточек разной ширины.
  const joint=(a,b)=>a.x<b.x?(right(a)+left(b))/2:(right(b)+left(a))/2;
  const key=nodes=>nodes.map(n=>n.id).sort().join('|');
  const middle=nodes=>{
    const xs=nodes.map(n=>n.x);
    return (Math.min(...xs)+Math.max(...xs))/2;
  };
  const order=['sergey','lyalya','valentin_protopopov','vera_shnurov','georgiy','gala','vlad','as','adel','victor','vs','vsh'];
  const priority=id=>order.includes(id)?order.indexOf(id):order.length;

  // Если нескольким семьям тесно, разводим их симметрично.
  function spaceOut(items,margin){
    const packs=[];
    let offset=0;
    items.forEach((v,i)=>{
      if(i)offset+=items[i-1].after+margin+v.before;
      v.offset=offset;
      packs.push({items:[v],mean:v.x-offset});
      while(packs.length>1&&packs.at(-2).mean>packs.at(-1).mean){
        const b=packs.pop(),a=packs.pop();
        const merged=a.items.concat(b.items);
        packs.push({items:merged,mean:(a.mean*a.items.length+b.mean*b.items.length)/merged.length});
      }
    });
    for(const p of packs)for(const v of p.items)v.x=v.offset+p.mean;
  }

  function graph(scope,focus,side,dense=false){
    const {edges,people,levels}=scope;
    const W=146, H=dense?130:148, gap=40, step=W+gap, rowGap=dense?36:46;
    const rows=new Map(),nodes=new Map(),lines=[],badges=[];
    const pivot=levels.get(side||order.find(id=>levels.has(id))||focus)||0;
    for(const p of people){
      const level=levels.get(p.id)-pivot;
      const small=!p.empty&&p.id!=='twins'&&p.sex==='u'&&!p.first&&!p.last&&!p.nick&&!p.born&&!p.gallery?.length;
      const n={id:p.id,p,level,x:0,y:0,w:p.empty?116:W,h:p.empty?64:small?72:H,small};
      n.before=n.after=n.w/2;
      if(!rows.has(level))rows.set(level,[]);
      rows.get(level).push(n);nodes.set(n.id,n);
    }
    const all=[...nodes.values()];
    const low=Math.min(...rows.keys()),high=Math.max(...rows.keys());
    const row=i=>rows.get(i)||[];
    const up=n=>edges.filter(e=>vertical(e)&&e.b===n.id);
    const above=n=>up(n).map(e=>nodes.get(e.a));
    const lateral=edges.filter(e=>!vertical(e));
    const relation=(a,b)=>lateral.find(e=>e.a===a.id&&e.b===b.id||e.b===a.id&&e.a===b.id);
    const families=new Map();
    for(const n of all){
      const parents=above(n);
      if(!parents.length)continue;
      const k=key(parents);
      if(!families.has(k))families.set(k,{parents,children:[]});
      families.get(k).children.push(n);
    }
    const familiesAt=i=>[...families.values()].filter(g=>g.parents[0].level===i);
    const parentCenter=ps=>ps.length===2?joint(...ps):middle(ps);
    const base=row(0).sort((a,b)=>priority(a.id)-priority(b.id));
    base.forEach((n,i)=>n.x=(i-(base.length-1)/2)*step);

    // Предки образуют неделимые пары. Единая длина линии сохраняется
    // при переходе от общего вида к любой из четырёх ветвей.
    const upperPitch=2*Math.max(116,...row(-2).map(n=>n.w))+gap+20;
    for(let i=-1;i>=low;i--){
      const familyGroups=familiesAt(i);
      // Общая мать может быть известна у двух детей с разным набором известных родителей.
      // Для позиционирования используем одну карточку, связи с каждым ребёнком рисуем отдельно.
      let groups=familyGroups.filter(g=>!familyGroups.some(h=>h.parents.length>g.parents.length&&g.parents.every(n=>h.parents.includes(n)))).map(({parents,children})=>{
        const pair=parents.slice().sort((a,b)=>({m:0,u:1,f:2})[a.p.sex]-({m:0,u:1,f:2})[b.p.sex]);
        if(pair.some(n=>n.id==='slot_gala_f'))pair.sort((a,b)=>+(b.id==='slot_gala_f')-+(a.id==='slot_gala_f'));
        const before=pair.length===1?pair[0].w/2:pair[0].w+gap/2;
        const after=pair.length===1?before:pair.at(-1).w+gap/2;
        return {pair,before,after,x:middle(children)};
      }).sort((a,b)=>a.x-b.x);
      // Два брака с общим супругом: единая плашка Зои между её мужьями.
      const sh=groups.filter(g=>g.pair.some(n=>n.id==='slot_gala_f'));
      if(sh.length===2&&sh.every(g=>g.pair.length===2)){
        const pair=['bazhenov','slot_gala_f','kostya'].map(id=>nodes.get(id));
        if(pair.every(Boolean)){
          const [a,b,c]=pair;
          const before=b.w/2+gap+a.w,after=b.w/2+gap+c.w;
          const leftGroup=sh.find(g=>g.pair.includes(a)),rightGroup=sh.find(g=>g.pair.includes(c));
          const x=(leftGroup.x+(b.w+gap)/2+rightGroup.x-(b.w+gap)/2)/2;
          groups=groups.filter(g=>!sh.includes(g)).concat({pair,before,after,x,shared:true}).sort((a,b)=>a.x-b.x);
        }
      }
      if(!side&&i===-1&&groups.length===4){
        const outer=2*upperPitch+step/2;
        // Центральная пара остаётся ровно над двумя дочерьми.
        const origin=groups[2].x-step;
        groups.forEach((g,j)=>g.x=j===3&&g.pair.some(n=>n.id==='slot_victor_m')?g.x:origin+[-outer,-step,step,outer][j]);
      }
      if(i===-2&&side){
        const origin=middle(row(-1));
        groups.forEach((g,j)=>g.x=origin+(j-(groups.length-1)/2)*upperPitch);
      }
      spaceOut(groups,i===-1?32:20);
      if(i===-3&&!side&&groups.length&&row(-2).length){
        // Дальний ряд помещается в границы основного, если хватает места.
        const start=Math.min(...row(-2).map(left)),end=Math.max(...row(-2).map(right));
        const available=end-start,required=groups.at(-1).offset+groups[0].before+groups.at(-1).after;
        if(required<=available){
          let cursor=start;
          for(const g of groups){g.x=Math.max(cursor+g.before,g.x);cursor=g.x+g.after+20}
          cursor=end;
          for(const g of groups.slice().reverse()){g.x=Math.min(cursor-g.after,g.x);cursor=g.x-g.before-20}
        }
      }
      // Ось родителей Андрея совпадает с центром его карточки.
      // Сдвигаем ряд целиком, чтобы не нарушить интервалы между парами.
      const centered=groups.find(g=>g.pair.some(n=>n.id==='slot_adel_m_m')&&g.pair.some(n=>n.id==='slot_adel_m_f'));
      if(centered&&nodes.has('andrei')){
        const delta=nodes.get('andrei').x-centered.x;
        groups.forEach(g=>g.x+=delta);
      }
      for(const {pair,x,shared} of groups){
        if(shared){
          const [a,b,c]=pair;b.x=x;a.x=x-(a.w+b.w)/2-gap;c.x=x+(b.w+c.w)/2+gap;
          continue;
        }
        if(pair.length===1)pair[0].x=x;
        else if(pair.length===2){
          pair[0].x=x-(gap+pair[0].w)/2;
          pair[1].x=x+(gap+pair[1].w)/2;
        }else pair.forEach((n,j)=>n.x=x+(j-(pair.length-1)/2)*step);
      }
      const spare=row(i).filter(n=>!groups.some(g=>g.pair.includes(n)));
      const end=Math.max(0,...row(i).map(n=>n.x));
      spare.forEach((n,j)=>n.x=end+step*(j+1));
    }

    // Потомки одной пары располагаются по обе стороны её оси.
    for(let i=1;i<=high;i++){
      const current=row(i),placed=new Set();
      for(const {parents,children} of familiesAt(i-1)){
        const center=parentCenter(parents);
        const rank=n=>({twins:-1,anna:-1,vsd:-1,brother:-1,father:1,vsson:1,artem:1})[n.id]||0;
        const sibs=children.slice().sort((a,b)=>rank(a)-rank(b));
        sibs.forEach((n,j)=>{
          n.x=center+(j-(sibs.length-1)/2)*step;placed.add(n.id);
        });
      }
      const dad=nodes.get('father'),mom=nodes.get('mother'),home=nodes.get('artem');
      if(i===1&&dad&&mom&&home&&above(home).includes(dad)&&above(home).includes(mom)){
        mom.x=dad.x+step;
      }
      for(let j=0;j<current.length;j++){
        let moved=false;
        for(const n of current){
          if(placed.has(n.id))continue;
          const e=lateral.find(e=>(e.a===n.id||e.b===n.id)&&placed.has(other(e,n.id)));
          if(!e)continue;
          n.x=nodes.get(other(e,n.id)).x+(e.kind==='sibling'?-1:1)*step;
          placed.add(n.id);moved=true;
        }
        if(!moved)break;
      }
      let end=Math.max(0,...current.map(n=>n.x));
      for(const n of current)if(!placed.has(n.id))n.x=(end+=step);
      current.sort((a,b)=>a.x-b.x);
      spaceOut(current,gap);
    }

    let height=0;
    const bounds=new Map();
    for(let i=low;i<=high;i++){
      const h=Math.max(0,...row(i).map(n=>n.h))||H;
      bounds.set(i,{top:height,height:h});
      row(i).forEach(n=>n.y=height+h/2);
      height+=h+(i===high?0:rowGap);
    }
    const x1=Math.min(...all.map(left)),x2=Math.max(...all.map(right));
    // Заполнение одной плашки у края не должно уводить с оси всю семью.
    const parents=nodes.has('father')&&nodes.has('mother')?joint(nodes.get('father'),nodes.get('mother')):nodes.get('artem')?.x;
    const axis=side?(x1+x2)/2:(parents??(x1+x2)/2);
    const width=2*Math.max(axis-x1,x2-axis);
    for(const n of all){n.x-=axis;n.y-=height/2}
    const line=(d,type='',dash=false)=>lines.push({d,type,dash});
    const pairs=new Set();
    function bridge(a,b,kind,caption='',dash=false,marriage){
      const k=key([a,b]);
      if(pairs.has(k))return;
      pairs.add(k);
      if(a.x>b.x)[a,b]=[b,a];
      const x=joint(a,b),y=a.y;
      const type=['sibling','kin'].includes(kind)?'lateral':'';
      const between=row(a.level).filter(n=>a.x<n.x&&n.x<b.x).sort((a,b)=>a.x-b.x);
      if(between.length){
        // У нескольких братьев и сестёр одна общая иконка.
        const u=joint(between.at(-1),b),v=bounds.get(a.level).top-height/2-rowGap/4;
        const r=7;
        line('M'+a.x+' '+top(a)+'V'+(v+r)+'Q'+a.x+' '+v+' '+(a.x+r)+' '+v+'H'+(u-r)+'Q'+u+' '+v+' '+u+' '+(v+r)+'V'+y+'H'+left(b),type,dash);
        return;
      }
      line('M'+right(a)+' '+y+'H'+left(b),type,dash);
      badges.push({x,y,kind,caption,a:a.id,b:b.id,...(marriage?{marriage}:{})});
    }
    function elbow(x,y,u,v,mid,type,dash){
      if(x===u){line('M'+x+' '+y+'V'+v,type,dash);return}
      const r=Math.max(0,Math.min(10,Math.abs(u-x)/2,(mid-y)/2,(v-mid)/2));
      const s=Math.sign(u-x);
      line('M'+x+' '+y+'V'+(mid-r)+'Q'+x+' '+mid+' '+(x+s*r)+' '+mid+'H'+(u-s*r)+'Q'+u+' '+mid+' '+u+' '+(mid+r)+'V'+v,type,dash);
    }
    const branches=[];
    for(const {parents,children} of families.values()){
      const [a,b]=parents;
      const rel=b&&relation(a,b);
      if(b)bridge(a,b,rel?.kind==='partner'?'partner':'parents',rel?.note||'',false,rel?.marriage);
      const x=parentCenter(parents),y=b?a.y:a.y+a.h/2;
      const mid=bounds.get(children[0].level).top-height/2-rowGap/2;
      const type=parents.some(n=>n.p.empty)?'vacant':'';
      const dash=children.some(n=>up(n).some(e=>e.uncertain));
      const kids=children.slice().sort((a,b)=>a.x-b.x);
      branches.push({x,y,mid,from:parents.map(p=>p.id),to:kids.map(p=>p.id)});
      if(kids.length===1){
        elbow(x,y,kids[0].x,top(kids[0]),mid,type,dash);
        continue;
      }
      // Один общий ствол и симметричная развилка вместо отдельных пересекающихся линий.
      const l=kids[0],r=kids.at(-1),cx=middle(kids);
      const radius=Math.min(10,rowGap/4,(r.x-l.x)/4);
      elbow(x,y,cx,mid,mid-rowGap/4,type,dash);
      line('M'+l.x+' '+top(l)+'V'+(mid+radius)+'Q'+l.x+' '+mid+' '+(l.x+radius)+' '+mid+
        'H'+(r.x-radius)+'Q'+r.x+' '+mid+' '+r.x+' '+(mid+radius)+'V'+top(r),type,dash);
      for(const n of kids.slice(1,-1))line('M'+n.x+' '+mid+'V'+top(n),type,dash);
    }
    for(const e of lateral){
      const a=nodes.get(e.a),b=nodes.get(e.b);
      if(e.kind==='sibling'&&above(a).some(n=>above(b).includes(n)))continue;
      bridge(a,b,e.kind,e.note,e.uncertain,e.marriage);
    }
    return {all,lines,badges,branches,width,height,center:nodes.get(focus)||all[0]};
  }
  Object.assign(K,{graph,distances});
})(window.Kin);
