// Движение интерфейса. Отключается системной настройкой уменьшения движения.
(function(K){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const ease='cubic-bezier(.21,.8,.24,1)';
  function reveal(el,distance=8){
    if(el&&!reduced.matches)el.animate([{opacity:0,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],{duration:290,easing:ease});
  }
  function show(dialog){
    if(!dialog.open){dialog.showModal();dialog.classList.remove('out')}
    dialog.scrollTop=0;
    dialog.setAttribute('aria-label',dialog.querySelector('h2')?.textContent||'Карточка человека');
    reveal(dialog.firstElementChild);
  }
  function hide(dialog,callback){
    if(!dialog.open)return;
    const finish=()=>{dialog.close();dialog.classList.remove('out');dialog.replaceChildren();callback?.()};
    if(reduced.matches||dialog.classList.contains('out')){finish();return}
    dialog.classList.add('out');
    const anim=dialog.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.985)'}],{duration:145,easing:'ease-in'});
    anim.onfinish=finish;
  }
  function cards(root){
    if(reduced.matches)return;
    if(root.querySelector('svg.wires')){
      // Все части схемы входят вместе, сохраняя совмещение линий и карточек.
      root.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:330,easing:ease});
      return;
    }
    root.querySelectorAll('.directory-item').forEach((el,index)=>{
      el.animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:370,delay:Math.min(index,12)*21,easing:ease,fill:'backwards'});
    });
  }
  K.fx={show,hide,cards,reveal};
})(window.Kin);
