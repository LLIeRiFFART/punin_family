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
  // Четыре линии располагаются слева направо. Супруги на стыке соседних линий.
  // Сама принадлежность вычисляется по связям, а не по фамилии.
  const branchOrder=['gala','vlad','victor','adel'];
  const order=['sergey','lyalya','valentin_protopopov','valeriy_shnurov','vera_shnurov','georgiy','gala','vlad','vasiliy_vlad_brother','shura_vlad_sister','vsh','vs','victor','adel','as','alexander_petrovich'];
  const upperOrder=['olga_adrianovna_gerasimenko','bazhenov','slot_gala_f','kostya','valentin_shnurov','alexander_shnurov','sister_kostya','slot_vlad_m','slot_vlad_f','slot_victor_m','slot_victor_f','olga','andrei','evdokia_il','antonina_il','alexander_il','petr_kleymenov'];
  const rank=(ids,id)=>ids.includes(id)?ids.indexOf(id):Infinity;
  const priority=id=>rank(order,id);

  function branchOwners(nodes,edges,side){
    if(side)return new Map([...nodes.keys()].map(id=>[id,side]));
    const roots=branchOrder.filter(id=>nodes.has(id)), owners=new Map(), ancestry=new Map();
    // Общие потомки двух линий — центральная семья, а не принадлежащие
    // одной из четырёх боковых веток. Не используем их как мост между ветвями.
    for(const root of roots){
      const seen=new Set([root]);
      for(const id of seen){
        if(!ancestry.has(id))ancestry.set(id,new Set());
        ancestry.get(id).add(root);
        for(const e of edges)if(vertical(e)&&e.a===id)seen.add(e.b);
      }
    }
    const shared=new Set([...ancestry].filter(([,roots])=>roots.size>1).map(([id])=>id));
    for(const id of shared)for(const e of edges){
      if(!vertical(e)&&[e.a,e.b].includes(id)&&!roots.includes(other(e,id)))shared.add(other(e,id));
    }
    const queue=roots.slice();roots.forEach(id=>owners.set(id,id));
    for(const id of queue)for(const e of edges){
      if(![e.a,e.b].includes(id))continue;
      const n=other(e,id);
      if(!nodes.has(n)||shared.has(n)||owners.has(n))continue;
      owners.set(n,owners.get(id));queue.push(n);
    }
    shared.forEach(id=>owners.set(id,'center'));
    // Редкие отдельные записи без генеалогического пути не меняют
    // координаты известных ветвей.
    for(const id of nodes.keys())if(!owners.has(id))owners.set(id,'center');
    return owners;
  }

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
    const {levels}=scope;
    const hypotheses=scope.edges.filter(e=>e.kind==='hypothesis');
    const associations=scope.edges.filter(e=>e.kind==='association');
    const people=scope.people.filter(p=>!p.candidateFor);
    const coreIds=new Set(people.map(p=>p.id));
    const edges=scope.edges.filter(e=>!['hypothesis','association'].includes(e.kind)&&coreIds.has(e.a)&&coreIds.has(e.b));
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
    const owners=branchOwners(nodes,edges,side);
    const rowFor=(i,id)=>row(i).filter(n=>owners.get(n.id)===id);
    const localWidth=ns=>ns.reduce((sum,n)=>sum+n.w,0)+Math.max(0,ns.length-1)*gap;
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

    // Подготовим исследовательские карточки заранее: в своей ветви для них
    // тоже резервируется место. Они больше не выталкивают соседние семьи.
    const groups=new Map();
    for(const e of hypotheses){
      if(!nodes.has(e.a))continue;
      const p=scope.people.find(p=>p.id===e.b);
      if(!p)continue;
      if(!groups.has(e.a))groups.set(e.a,{anchor:nodes.get(e.a),entries:[]});
      groups.get(e.a).entries.push({p,e});
    }
    const list=[...groups.values()];
    const cw=140,ch=dense?112:132,cg=24,rg=64,fg=48;
    // Если архивный документ подтверждает родителей и ребёнка внутри
    // гипотетической ветви, показываем их как семью. ? остаётся на
    // внешней связи, а не на документально подтверждённом родительстве.
    const candidates=new Map(scope.people.filter(p=>p.candidateFor).map(p=>[p.id,p]));
    for(const g of list){
      const direct=new Set(g.entries.map(v=>v.p.id)),used=new Set();
      for(const entry of g.entries){
        const children=scope.edges.filter(e=>e.kind==='parent'&&!e.uncertain&&e.a===entry.p.id&&candidates.has(e.b)&&!direct.has(e.b)&&!used.has(e.b));
        if(children.length!==1)continue;
        const child=candidates.get(children[0].b);
        const parents=scope.edges.filter(e=>e.kind==='parent'&&!e.uncertain&&e.b===child.id&&e.a!==entry.p.id&&candidates.has(e.a)&&!direct.has(e.a)&&!used.has(e.a));
        if(parents.length!==1)continue;
        const coparent=candidates.get(parents[0].a);
        entry.family={child,coparent};
        used.add(child.id);used.add(coparent.id);
      }
      if(g.entries.some(v=>v.family)){
        g.family=true;g.rows=1;
        g.w=g.entries.reduce((a,v)=>a+(v.family?2*cw+fg:cw),0)+(g.entries.length-1)*cg+38;
        g.before=g.after=g.w/2;
        continue;
      }
      g.cols=Math.min(g.entries.length,g.entries.length>=10?4:g.entries.length>=5?3:Math.min(3,g.entries.length));
      g.rows=Math.ceil(g.entries.length/g.cols);
      g.w=g.cols*cw+(g.cols-1)*cg+38;
      g.before=g.after=g.w/2;
    }

    const bandKeys=side?[side]:branchOrder.filter(id=>nodes.has(id));
    if(!bandKeys.length)bandKeys.push('center');
    const bands=new Map();
    let cursor=0;
    for(const id of bandKeys){
      const ownedCandidates=list.filter(g=>owners.get(g.anchor.id)===id);
      for(const g of ownedCandidates)g.height=g.family?2*ch+rg+34:g.rows*ch+(g.rows-1)*rg+34;
      const columns=[],stackGap=36;
      const maxHeight=Math.max(0,...ownedCandidates.map(g=>g.height))+48;
      for(const g of ownedCandidates.slice().sort((a,b)=>b.height-a.height)){
        let col=columns.find(c=>c.height+stackGap+g.height<=maxHeight);
        if(!col){col={entries:[],height:0,w:0};columns.push(col);}
        col.height+=(col.entries.length?stackGap:0)+g.height;col.entries.push(g);
        col.w=Math.max(...col.entries.map(x=>x.w))+10*(col.entries.length-1);
        col.before=col.after=col.w/2;
      }
      const candidateWidth=columns.reduce((sum,c)=>sum+c.w,0)+Math.max(0,columns.length-1)*45;
      const w=Math.max(146,candidateWidth,...[...rows.keys()].map(i=>localWidth(rowFor(i,id))));
      bands.set(id,{start:cursor,end:cursor+w,w,columns,stackGap});
      cursor+=w+gap;
    }
    const coreCenter=(cursor-gap)/2;
    function pack(items,margin,start=-Infinity,end=Infinity){
      if(!items.length)return;
      spaceOut(items,margin);
      const lo=items[0].x-items[0].before,hi=items.at(-1).x+items.at(-1).after;
      const shift=clamp(0,start-lo,end-hi);
      for(const item of items)item.x+=shift;
    }
    function baseRow(ns,start,end,align='center'){
      const sorted=ns.slice().sort((a,b)=>priority(a.id)-priority(b.id));
      const w=localWidth(sorted);
      let x=align==='left'?start:align==='right'?end-w:(start+end-w)/2;
      for(const n of sorted){n.x=x+n.w/2;x+=n.w+gap;}
    }
    for(const [id,b] of bands){
      const align=side?'center':['gala','victor'].includes(id)?'right':'left';
      baseRow(rowFor(0,id),b.start,b.end,align);
    }
    if(!bands.has('center'))baseRow(rowFor(0,'center'),0,2*coreCenter);

    // Пары родителей и супруги — неделимые блоки. Два брака Зои
    // образуют один блок Баженов — Зоя — Константин.
    function units(ns,compare){
      const ids=new Set(ns.map(n=>n.id)),adj=new Map(ns.map(n=>[n.id,new Set()]));
      function connect(a,b){if(a!==b&&ids.has(a)&&ids.has(b)){adj.get(a).add(b);adj.get(b).add(a);}}
      for(const e of lateral)if(e.kind==='partner')connect(e.a,e.b);
      for(const g of families.values())for(const a of g.parents)for(const b of g.parents)connect(a.id,b.id);
      const done=new Set(),out=[];
      for(const n of ns){
        if(done.has(n.id))continue;
        const component=new Set([n.id]);
        for(const id of component)for(const next of adj.get(id))component.add(next);
        component.forEach(id=>done.add(id));
        const members=[...component].map(id=>nodes.get(id)).sort(compare);
        const w=localWidth(members),offsets=new Map();
        let x=-w/2;
        for(const m of members){offsets.set(m.id,x+m.w/2);x+=m.w+gap;}
        out.push({members,offsets,before:w/2,after:w/2,x:0});
      }
      return out;
    }
    const avg=xs=>xs.reduce((s,x)=>s+x,0)/xs.length;
    const sexRank=n=>({m:0,u:1,f:2})[n.p.sex]??1;
    const unitRank=u=>Math.min(...u.members.map(n=>rank(upperOrder,n.id)));
    const memberRank=(a,b)=>rank(upperOrder,a.id)-rank(upperOrder,b.id)||sexRank(a)-sexRank(b);
    function childTargets(group){
      const children=[];
      for(const family of families.values()){
        const ps=family.parents.filter(n=>group.offsets.has(n.id));
        if(!ps.length||!family.children.length||family.children[0].level<=ps[0].level)continue;
        const projected=ps.map(n=>({...n,x:group.offsets.get(n.id)}));
        children.push(middle(family.children)-parentCenter(projected));
      }
      return children;
    }
    // В каждом поколении остаются ВСЕ родственники этой линии,
    // даже без потомков. Родительские блоки ориентируются на своих детей,
    // а не на край общего ряда.
    for(let i=-1;i>=low;i--){
      for(const [id,b] of [...bands,...(!bands.has('center')?[['center',{start:-Infinity,end:Infinity,w:cursor-gap}]]:[])]){
        const ns=rowFor(i,id);
        if(!ns.length)continue;
        const us=units(ns,i===-1?memberRank:(a,b)=>sexRank(a)-sexRank(b));
        const desired=new Map();
        for(const u of us){const targets=childTargets(u);if(targets.length)desired.set(u,avg(targets));}
        for(const u of us){
          if(desired.has(u))continue;
          const relatives=us.filter(v=>desired.has(v)&&u.members.some(a=>v.members.some(b=>
            lateral.some(e=>['sibling','kin'].includes(e.kind)&&[e.a,e.b].includes(a.id)&&[e.a,e.b].includes(b.id))||
            above(a).some(p=>above(b).includes(p))
          )));
          if(relatives.length)desired.set(u,avg(relatives.map(v=>desired.get(v))));
        }
        const fallback=Number.isFinite(b.start)?(b.start+b.end)/2:coreCenter;
        for(const u of us)u.x=desired.get(u)??fallback;
        us.sort((a,b)=>(i===-1?unitRank(a)-unitRank(b):0)||a.x-b.x);
        pack(us,gap,b.start,b.end);
        for(const u of us)for(const n of u.members)n.x=u.x+u.offsets.get(n.id);
      }
    }

    // Если у пары каждого из супругов известны собственные родители
    // (или оставлены пустые места), выравниваем каждую из двух осей
    // отдельно. Это особенно важно для Игната и Евдокии.
    for(const id of bandKeys){
      const pair=rowFor(-1,id);
      if(pair.length!==2||pair.some(n=>above(n).length!==2))continue;
      const centers=pair.map(n=>parentCenter(above(n)));
      if(Math.abs(centers[1]-centers[0])<(pair[0].w+pair[1].w)/2+gap)continue;
      pair.forEach((n,j)=>n.x=centers[j]);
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
        const x=(dad.x+mom.x)/2;dad.x=x-step/2;mom.x=x+step/2;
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
      const blocks=units(current,(a,b)=>a.x-b.x);
      for(const block of blocks)block.x=avg(block.members.map(n=>n.x-block.offsets.get(n.id)));
      blocks.sort((a,b)=>a.x-b.x);
      pack(blocks,gap);
      for(const block of blocks)for(const n of block.members)n.x=block.x+block.offsets.get(n.id);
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
    const familyTracks=new Map(),layers=new Map();
    for(const f of families.values()){
      const level=f.children[0].level, xs=[parentCenter(f.parents),...f.children.map(n=>n.x)];
      if(!layers.has(level))layers.set(level,[]);
      layers.get(level).push({f,start:Math.min(...xs),end:Math.max(...xs)});
    }
    for(const [level,items] of layers){
      const ends=[];
      for(const item of items.sort((a,b)=>a.start-b.start||a.end-b.end)){
        let lane=ends.findIndex(end=>end+8<=item.start);
        if(lane<0){lane=ends.length;ends.push(item.end);}else ends[lane]=item.end;
        item.lane=lane;
      }
      const topY=bounds.get(level).top-height/2-rowGap;
      for(const item of items)familyTracks.set(item.f,topY+rowGap*(item.lane+1)/(ends.length+1));
    }
    for(const family of families.values()){
      const {parents,children}=family;
      const [a,b]=parents;
      const rel=b&&relation(a,b);
      if(b)bridge(a,b,rel?.kind==='partner'?'partner':'parents',rel?.note||'',false,rel?.marriage);
      const x=parentCenter(parents),y=b?a.y:a.y+a.h/2;
      const mid=familyTracks.get(family);
      const type=parents.some(n=>n.p.empty)?'vacant':'';
      const dash=children.some(n=>up(n).some(e=>e.uncertain));
      const kids=children.slice().sort((a,b)=>a.x-b.x);
      branches.push({x,y,mid,from:parents.map(p=>p.id),to:kids.map(p=>p.id)});
      if(kids.length===1){
        elbow(x,y,kids[0].x,top(kids[0]),mid,dash?'hypothesis':type,dash);
        if(dash)badges.push({x:(x+kids[0].x)/2,y:x===kids[0].x?(y+top(kids[0]))/2:mid,kind:'question',caption:up(kids[0]).find(e=>e.uncertain)?.note||'Родство требует проверки',a:a.id,b:kids[0].id});
        continue;
      }
      // Развилка имеет один горизонтальный уровень на семью.
      // Неуверенность принадлежит конкретной связи, а не всем братьям и сёстрам.
      const allDoubt=kids.every(n=>up(n).some(e=>e.uncertain));
      const l=Math.min(x,kids[0].x),r=Math.max(x,kids.at(-1).x);
      line('M'+x+' '+y+'V'+mid,allDoubt?'hypothesis':type,allDoubt);
      line('M'+l+' '+mid+'H'+r,allDoubt?'hypothesis':type,allDoubt);
      for(const n of kids){
        const doubt=up(n).find(e=>e.uncertain);
        line('M'+n.x+' '+mid+'V'+top(n),doubt?'hypothesis':type,!!doubt);
        if(doubt)badges.push({x:n.x,y:(mid+top(n))/2,kind:'question',caption:doubt.note||'Родство требует проверки',a:a.id,b:n.id});
      }
    }
    for(const e of lateral){
      const a=nodes.get(e.a),b=nodes.get(e.b);
      if(e.kind==='sibling'&&above(a).some(n=>above(b).includes(n)))continue;
      bridge(a,b,e.kind,e.note,e.uncertain,e.marriage);
    }
    // Кандидаты не занимают поколения: отдельные группы над основным деревом.
    const coreMinY=Math.min(...all.map(top));
    // Гипотезы над своей линией, с теми же границами и интервалами,
    // что у основной схемы. Положения не зависят от числа карточек других ветвей.
    for(const [id,b] of bands){
      for(const col of b.columns)col.x=avg(col.entries.map(g=>g.anchor.x));
      const cols=b.columns.slice().sort((a,b)=>a.x-b.x);
      pack(cols,45,b.start-axis,b.end-axis);
      let track=0;
      for(const col of cols){
        let bottom=coreMinY-94;
        // Верхний блок имеет свою дорожку левее нижнего, поэтому ни одна
        // гипотеза не проходит сквозь другую карточку на этой колонке.
        const stack=col.entries.slice().sort((a,b)=>a.anchor.x-b.anchor.x);
        stack.forEach((g,j)=>{
          const start=col.x-col.w/2+10*(stack.length-1-j);
          g.x=start+g.w/2;g.railBottom=bottom;g.roofTrack=track++;
          bottom-=g.height+b.stackGap;
        });
      }
    }
    const remaining=list.filter(g=>!bands.has(owners.get(g.anchor.id))).sort((a,b)=>a.anchor.x-b.anchor.x);
    remaining.forEach((g,j)=>{g.x=g.anchor.x;g.railBottom=coreMinY-94;g.roofTrack=j;});
    if(remaining.length)pack(remaining,45);
    list.sort((a,b)=>a.x-b.x);
    function roofLink(anchor,targetX,targetY,track=0){
      const sameRow=row(anchor.level);
      const turn=Math.min(...sameRow.map(top))-rowGap/2;
      const upper=all.filter(n=>!n.p.candidateFor&&n.y<anchor.y);
      const choices=[anchor.x,...upper.flatMap(n=>[left(n)-12,right(n)+12])].filter(x=>!upper.some(n=>x>left(n)-8&&x<right(n)+8));
      const lane=choices.sort((x,y)=>Math.abs(x-anchor.x)+.18*Math.abs(x-targetX)-Math.abs(y-anchor.x)-.18*Math.abs(y-targetX))[0]??anchor.x;
      const roof=coreMinY-22-(track%5)*12;
      line('M'+anchor.x+' '+top(anchor)+'V'+turn+'H'+lane+'V'+roof+'H'+targetX+'V'+targetY,'hypothesis',true);
    }
    for(const g of list){
      const railX=g.x-g.w/2+9, railBottom=g.railBottom;
      roofLink(g.anchor,railX,railBottom,g.roofTrack);
      if(g.family){
        let start=railX+34;
        const lowerY=railBottom-34-ch/2;
        const add=(p,x,y)=>{
          const n={id:p.id,p,level:null,x,y,w:cw,h:ch,small:false};
          all.push(n);nodes.set(n.id,n);return n;
        };
        for(const {p,e,family} of g.entries){
          const x=start+cw/2,y=family?lowerY-ch-rg:lowerY;
          const n=add(p,x,y);
          line('M'+railX+' '+railBottom+'H'+x+'V'+(y+ch/2),'hypothesis',true);
          badges.push({x,y:railBottom-17,kind:'question',caption:e.note||'Возможная связь',a:e.a,b:e.b});
          if(family){
            const mate=add(family.coparent,x+cw+fg,y);
            const kid=add(family.child,joint(n,mate),lowerY);
            // Нет значка брака: акт о рождении подтверждает родителей,
            // но не подтверждает регистрацию их брака.
            line('M'+right(n)+' '+y+'H'+left(mate));
            line('M'+kid.x+' '+y+'V'+top(kid));
            branches.push({x:kid.x,y,mid:(y+top(kid))/2,from:[n.id,mate.id],to:[kid.id]});
            start+=2*cw+fg+cg;
          }else start+=cw+cg;
        }
        continue;
      }
      const railTop=railBottom-(g.rows-1)*(ch+rg);
      if(g.rows>1)line('M'+railX+' '+railBottom+'V'+railTop,'hypothesis',true);
      for(let i=0;i<g.entries.length;i++){
        const {p,e}=g.entries[i],r=Math.floor(i/g.cols),c=i%g.cols;
        const railY=railTop+r*(ch+rg);
        const x=railX+34+cw/2+c*(cw+cg),y=railY-34-ch/2;
        const n={id:p.id,p,level:null,x,y,w:cw,h:ch,small:false};
        all.push(n);nodes.set(n.id,n);
        line('M'+railX+' '+railY+'H'+x+'V'+(y+ch/2),'hypothesis',true);
        badges.push({x,y:railY-17,kind:'question',caption:e.note||'Возможная связь',a:e.a,b:e.b});
      }
    }
    for(const e of associations){
      let a=nodes.get(e.a),b=nodes.get(e.b);if(!a||!b)continue;
      const type=e.uncertain?'hypothesis':'known-association';
      let badgeX,badgeY;
      if(Math.abs(a.y-b.y)<1){
        const y=Math.min(...all.filter(n=>Math.abs(n.y-a.y)<1).map(top))-rowGap/4;
        line('M'+a.x+' '+top(a)+'V'+y+'H'+b.x+'V'+top(b),type,true);
        badgeX=(a.x+b.x)/2;badgeY=y;
      }else{
        if(a.y>b.y)[a,b]=[b,a];
        const from=a.y+a.h/2,to=top(b);
        const buffer=Math.min(rowGap/3,Math.max(0,(to-from)/3));
        const y=from+buffer,v=to-buffer;
        // Выбираем вертикальный коридор среди свободных краёв карточек
        // на всех промежуточных поколениях.
        const obstacles=all.filter(n=>n!==a&&n!==b&&top(n)<v&&n.y+n.h/2>y);
        const lanes=[a.x,b.x,...obstacles.flatMap(n=>[left(n)-12,right(n)+12])].filter(x=>
          !obstacles.some(n=>x>left(n)-7&&x<right(n)+7));
        const lane=lanes.sort((x,u)=>Math.abs(x-a.x)+Math.abs(x-b.x)-Math.abs(u-a.x)-Math.abs(u-b.x))[0]??a.x;
        line('M'+a.x+' '+from+'V'+y+'H'+lane+'V'+v+'H'+b.x+'V'+to,type,true);
        badgeX=lane;badgeY=(y+v)/2;
      }
      if(e.uncertain)badges.push({x:badgeX,y:badgeY,kind:'question',caption:e.note,a:e.a,b:e.b});
    }
    const minX=Math.min(...all.map(left)),maxX=Math.max(...all.map(right)),minY=Math.min(...all.map(top)),maxY=Math.max(...all.map(n=>n.y+n.h/2));
    const shiftX=(maxX+minX)/2,shiftY=(maxY+minY)/2;
    return {all,lines,badges,branches,width:maxX-minX+24,height:maxY-minY+24,shiftX,shiftY,center:nodes.get(focus)||all[0]};
  }
  Object.assign(K,{graph,distances});
})(window.Kin);
