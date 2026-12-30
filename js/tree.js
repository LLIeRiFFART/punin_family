// Отображение схемы, масштаб, перетаскивание и жесты.
(function(K){
  K.initTree=function(){
    const {q,icon,esc,face,short,years}=K;
    const stage=q('#board'),map=q('#map');
    let compact,plan,fit=1,view={x:0,y:0,z:1},moved=false;
    const points=new Map();
    function place(pos,smooth=false){
      view=pos;map.classList.toggle('overview-scale',pos.z<.63);
      map.classList.toggle('ease-map',smooth);
      map.style.transform='translate('+Math.round(pos.x)+'px,'+Math.round(pos.y)+'px) scale('+pos.z+')';
      q('#scale').textContent=Math.round(pos.z*100)+'%';
    }
    function zoom(ratio,x=0,y=0,smooth=true){
      const v=view,z=Math.min(2.6,Math.max(Math.min(.19,fit),v.z*ratio));
      const k=z/v.z;
      place({x:x+(v.x-x)*k,y:y+(v.y-y)*k,z},smooth);
    }
    function reset(smooth=true,initial=false){
      const w=stage.clientWidth,h=stage.clientHeight;
      if(!w||!h||!plan)return;
      const scaleY=(h-(h<540?16:30))/plan.height;
      fit=Math.max(.01,Math.min(1.13,(w-(w<760?24:64))/plan.width,scaleY));
      if(Math.abs(1-fit)<.012)fit=1;
      let z=fit,x=0,y=0;
      if(initial){
        // В узком окне ветви можно сдвигать, а «Вписать» показывает весь холст.
        if(w<960&&fit<.64){
          if(!K.side)z=Math.max(fit,Math.min(.8,Math.max(.47,scaleY)));
          else if(w>=550)z=fit;
          else z=Math.max(fit,Math.min(.53,scaleY));
        }
        if(K.located)z=Math.max(1,z);
        if(K.located||z>fit){
          const move=(coord,size,side)=>-Math.sign(coord)*Math.min(Math.abs(coord*z),Math.max(0,(size*z-side)/2+24));
          x=move(plan.center.x-(plan.shiftX||0),plan.width,w);y=move(plan.center.y-(plan.shiftY||0),plan.height,h);
        }
      }
      place({x,y,z},smooth);
    }
    const narrow=()=>stage.clientHeight<770||stage.clientWidth<860;
    function draw(animate=true){
      if(!stage.clientWidth)return;
      compact=narrow();
      const {family:f,focus,side,scope}=K;
      plan=K.graph(scope,focus,side,compact);
      map.classList.toggle('dense',compact);
      const {all,lines,badges}=plan;
      const seats=all.sort((a,b)=>a.y-b.y||a.x-b.x).map(({id,p,x,y,w,h,small})=>{
        const selected=id===focus?' selected':'';
        const style='width:'+w+'px;height:'+h+'px;left:'+(x-w/2)+'px;top:'+(y-h/2)+'px';
        if(p.empty){
          const title=esc(K.slotTitle(f,id)),[role,who]=K.slotText(f,id);
          return '<div class="seat vacancy" style="'+style+'"><button class="ancestor-place" data-slot="'+id+'" aria-label="'+title+'" title="'+title+'">'+
            '<strong>'+esc(role)+'</strong><span>'+esc(who)+'</span></button></div>';
        }
        const title=short(p);
        const candidate=!!p.candidateFor;
        const hasFile=p.gallery.some(g=>g.kind==='document');
        const attach=hasFile?'<span class="clip" title="Документы">'+icon('Paperclip',16)+'</span>':'';
        const name=p.first&&p.last?esc(p.first)+'<br>'+esc(p.last):esc(title);
        const extra=candidate&&p.middle?'<span class="candidate-patronymic">'+esc(p.middle)+'</span>':'';
        const maiden=p.maiden?'<span class="maiden">('+esc(p.maiden)+')</span>':'';
        const date=years(p);
        const dates=p.born&&p.died?'<span class="date-first">'+esc(p.born)+' -</span><span>'+esc(p.died)+'</span>':esc(date);
        return '<div class="seat'+selected+(small?' child-seat':'')+(candidate?' research-seat':'')+'" style="'+style+'">'+
          '<button class="person" aria-current="'+(id===focus)+'" data-person="'+id+'" aria-label="'+esc([title,date].filter(Boolean).join(' '))+'">'+attach+face(p)+
          '<strong class="'+(title.length>19?'long':'')+'">'+name+'</strong>' +extra+maiden+(dates?'<span class="years">'+dates+'</span>':'')+'</button></div>';
      }).join('');
      const tags=badges.map(b=>{
        if(b.kind==='question')return '<span class="knot question" data-left="'+b.a+'" data-right="'+b.b+'" style="top:'+b.y+'px;left:'+b.x+'px" title="'+esc(b.caption||'Связь не установлена')+'" aria-label="Связь не установлена">?</span>';
        const title=esc(b.marriage?b.marriage+'-й брак':b.caption||{parents:'Родители',sibling:'Брат или сестра',partner:'Супруги',kin:'Родственники'}[b.kind]);
        const link=b.kind==='sibling'||b.kind==='kin';
        const glyph=link?'UsersRound':'Heart';
        return '<span class="knot '+(link?'same':'couple')+'" data-left="'+b.a+'" data-right="'+b.b+'" style="top:'+b.y+'px;left:'+b.x+'px" title="'+title+'">'+icon(glyph,16)+(b.marriage?'<span class="marriage-number">'+b.marriage+'</span>':'')+'</span>';
      }).join('');
      map.innerHTML='<div class="graph-content" style="transform:translate('+(-plan.shiftX)+'px,'+(-plan.shiftY)+'px)"><svg class="wires" aria-hidden="true">'+lines.map(l=>'<path class="'+l.type+'" d="'+l.d+'"'+(l.dash?' stroke-dasharray="5 6"':'')+'/>').join('')+'</svg>'+tags+seats+'</div>';
      reset(false,true);
      if(animate)K.fx.cards(map);
    }
    K.selectTreeFocus=id=>{
      const chosen=plan?.all.find(n=>n.id===id);
      if(chosen)plan.center=chosen;
      map.querySelectorAll('.seat .person').forEach(el=>{
        const selected=el.dataset.person===id;
        el.closest('.seat').classList.toggle('selected',selected);
        el.setAttribute('aria-current',String(selected));
      });
    };
    K.drawTree=draw;
    K.zoomAction=op=>{
      if(!plan)return;
      if(op==='fit')reset();
      else if(op==='center'){
        const z=Math.max(1,fit);
        place({x:-(plan.center.x-(plan.shiftX||0))*z,y:-(plan.center.y-(plan.shiftY||0))*z,z},true);
      }else zoom(op==='plus'?1.18:op==='minus'?1/1.18:1/view.z);
    };
    stage.addEventListener('wheel',e=>{
      e.preventDefault();
      const b=stage.getBoundingClientRect();
      zoom(Math.exp(-Math.max(-160,Math.min(160,e.deltaY))*.00185),e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2,false);
    },{passive:false});
    stage.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      if(!points.size)moved=false;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    });
    stage.addEventListener('pointermove',e=>{
      const a=points.get(e.pointerId);
      if(!a)return;
      const dx=e.clientX-a.x,dy=e.clientY-a.y;
      if(!moved&&Math.hypot(dx,dy)<5)return;
      moved=true;stage.classList.add('panning');
      if(!stage.hasPointerCapture(e.pointerId))try{stage.setPointerCapture(e.pointerId)}catch{}
      const c=[...points.entries()].find(([id])=>id!==e.pointerId)?.[1];
      if(c){
        const r=stage.getBoundingClientRect();
        zoom(Math.hypot(e.clientX-c.x,e.clientY-c.y)/Math.max(1,Math.hypot(a.x-c.x,a.y-c.y)),c.x-r.left-r.width/2,c.y-r.top-r.height/2,false);
      }else place({x:view.x+dx,y:view.y+dy,z:view.z});
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    });
    ['pointerup','pointerleave','pointercancel'].forEach(type=>stage.addEventListener(type,e=>{
      points.delete(e.pointerId);
      if(!points.size)stage.classList.remove('panning');
    }));
    stage.addEventListener('click',e=>{if(moved&&e.detail){e.stopPropagation();e.preventDefault()}},true);
    map.addEventListener('focusin',e=>{
      if(!e.target.matches(':focus-visible'))return;
      const r=e.target.getBoundingClientRect(),b=stage.getBoundingClientRect();
      if(r.x<b.x||r.right>b.right||r.y<b.y||r.bottom>b.bottom){
        place({x:view.x+(b.x+b.right-r.x-r.right)/2,y:view.y+(b.y+b.bottom-r.y-r.bottom)/2,z:view.z});
      }
    });
    new ResizeObserver(()=>{
      if(!stage.clientWidth)return;
      if(!plan||compact!==narrow())draw(false);
      else reset(false,true);
    }).observe(stage);
  };
})(window.Kin);
