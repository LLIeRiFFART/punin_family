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
  const order=['sergey','lyalya','valentin_protopopov','vera_shnurov','georgiy','gala','vlad','vasiliy_vlad_brother','shura_vlad_sister','as','adel','victor','vs','vsh'];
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
      // Братья Константина известны как братья, но общие родители не установлены.
      // Держим их рядом с его карточкой, не добавляя недоказанное родительство.
      const kostyaGroup=groups.find(g=>g.pair.some(n=>n.id==='kostya'));
      if(kostyaGroup){
        kostyaGroup.brothers=['alexander_shnurov','valentin_shnurov','sister_kostya'].map(id=>nodes.get(id)).filter(n=>n&&n.level===i&&!groups.some(g=>g.pair.includes(n)));
        kostyaGroup.after+=kostyaGroup.brothers.length*step;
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
      if(kostyaGroup?.brothers.length){
        let edge=Math.max(...kostyaGroup.pair.map(right));
        for(const n of kostyaGroup.brothers){n.x=edge+gap+n.w/2;edge=right(n);}
      }
      const spare=row(i).filter(n=>!groups.some(g=>g.pair.includes(n)||g.brothers?.includes(n)));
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
        elbow(x,y,kids[0].x,top(kids[0]),mid,dash?'hypothesis':type,dash);
        if(dash)badges.push({x:(x+kids[0].x)/2,y:x===kids[0].x?(y+top(kids[0]))/2:mid,kind:'question',caption:up(kids[0]).find(e=>e.uncertain)?.note||'Родство требует проверки',a:a.id,b:kids[0].id});
        continue;
      }
      // При разной степени уверенности не превращаем документированные связи других детей в гипотезы.
      if(dash && kids.some(n=>!up(n).some(e=>e.uncertain))){
        const l=kids[0],r=kids.at(-1),cx=middle(kids);
        elbow(x,y,cx,mid,mid-rowGap/4,type,false);
        line('M'+l.x+' '+mid+'H'+r.x,type,false);
        for(const n of kids){
          const doubt=up(n).find(e=>e.uncertain);
          line('M'+n.x+' '+mid+'V'+top(n),doubt?'hypothesis':type,!!doubt);
          if(doubt)badges.push({x:n.x,y:(mid+top(n))/2,kind:'question',caption:doubt.note||'Родство требует проверки',a:a.id,b:n.id});
        }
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
    // Кандидаты не занимают поколения: отдельные группы над основным деревом.
    const coreMinY=Math.min(...all.map(top));
    const groups=new Map();
    for(const e of hypotheses){
      if(!nodes.has(e.a))continue;
      const p=scope.people.find(p=>p.id===e.b);
      if(!p)continue;
      if(!groups.has(e.a))groups.set(e.a,{anchor:nodes.get(e.a),entries:[]});
      groups.get(e.a).entries.push({p,e});
    }
    const list=[...groups.values()].sort((a,b)=>a.anchor.x-b.anchor.x||a.anchor.y-b.anchor.y);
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
        g.x=g.anchor.x;g.before=g.after=g.w/2;
        continue;
      }
      g.cols=Math.min(g.entries.length,g.entries.length>=10?4:g.entries.length>=5?3:Math.min(3,g.entries.length));
      g.rows=Math.ceil(g.entries.length/g.cols);
      g.w=g.cols*cw+(g.cols-1)*cg+38;
      g.x=g.anchor.x;g.before=g.after=g.w/2;
    }
    spaceOut(list,45);
    function roofLink(anchor,targetX,targetY){
      const sameRow=row(anchor.level);
      const turn=Math.min(...sameRow.map(top))-rowGap/2;
      const upper=all.filter(n=>!n.p.candidateFor&&n.y<anchor.y);
      const choices=[anchor.x,...upper.flatMap(n=>[left(n)-12,right(n)+12])].filter(x=>!upper.some(n=>x>left(n)-8&&x<right(n)+8));
      const lane=choices.sort((x,y)=>Math.abs(x-anchor.x)+.18*Math.abs(x-targetX)-Math.abs(y-anchor.x)-.18*Math.abs(y-targetX))[0]??anchor.x;
      const roof=coreMinY-28;
      line('M'+anchor.x+' '+top(anchor)+'V'+turn+'H'+lane+'V'+roof+'H'+targetX+'V'+targetY,'hypothesis',true);
    }
    for(const g of list){
      const railX=g.x-g.w/2+9, railBottom=coreMinY-94;
      roofLink(g.anchor,railX,railBottom);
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
      const a=nodes.get(e.a),b=nodes.get(e.b);if(!a||!b)continue;
      const x=a.x,u=b.x,y=a.y<=b.y?a.y+a.h/2:top(a),v=a.y<=b.y?top(b):b.y+b.h/2;
      const m=(y+v)/2;
      line('M'+x+' '+y+'V'+m+'H'+u+'V'+v,e.uncertain?'hypothesis':'known-association',true);
      if(e.uncertain)badges.push({x:(x+u)/2,y:m,kind:'question',caption:e.note,a:e.a,b:e.b});
    }
    const minX=Math.min(...all.map(left)),maxX=Math.max(...all.map(right)),minY=Math.min(...all.map(top)),maxY=Math.max(...all.map(n=>n.y+n.h/2));
    const shiftX=(maxX+minX)/2,shiftY=(maxY+minY)/2;
    return {all,lines,badges,branches,width:maxX-minX+24,height:maxY-minY+24,shiftX,shiftY,center:nodes.get(focus)||all[0]};
  }
  Object.assign(K,{graph,distances});
})(window.Kin);
