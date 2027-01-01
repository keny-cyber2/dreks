(function(){
    let userScrolledUp=false, ignoreUntil=0, init=false;
    function isNearBottom(el){return el.scrollHeight-el.scrollTop-el.clientHeight<80;}
    function initScrollListener(){if(init)return; const box=document.getElementById("chatBox"); if(!box)return; const onIntent=()=>{userScrolledUp=true; ignoreUntil=performance.now()+120;}; ["wheel","touchstart","touchmove","pointerdown"].forEach(ev=>box.addEventListener(ev,onIntent,{passive:true})); box.addEventListener("scroll",()=>{if(performance.now()<ignoreUntil)return; userScrolledUp=!isNearBottom(box); const b=document.getElementById('scrollToBottomBtn'); if(b) b.classList.toggle('show', userScrolledUp);},{passive:true}); init=true;}
    function smartScroll(el){if(!el||userScrolledUp)return; const target=el.scrollHeight-el.clientHeight; if(Math.abs(el.scrollTop-target)<4)return; el.scrollTop=target;}
    function forceScrollBottom(el){if(!el)return; el.scrollTop=el.scrollHeight; userScrolledUp=false; const b=document.getElementById('scrollToBottomBtn'); if(b)b.classList.remove('show');}
    window.DreksScroll={init:initScrollListener,smartScroll,forceScrollBottom,isUserScrolledUp:()=>userScrolledUp,isNearBottom};
})();
