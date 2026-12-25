;(() => {
  if (!window.Native) return
  const finish = () => {
    document.body.classList.remove('starting')
    window.dispatchEvent(new Event('self-intro-finished'))
    delete window.selfIntro
  }
  if (typeof Native.introReady === 'function') {
    document.body.classList.add('starting')
    let pending
    window.selfIntro = {
      reveal() {
        if (!pending) pending = new Promise(resolve => {
          window.selfNativeIntroFinished = () => {
            delete window.selfNativeIntroFinished
            finish()
            resolve()
          }
          Native.introReady()
        })
        return pending
      },
    }
    return
  }
  const canvas = document.createElement('canvas')
  canvas.id = 'self-intro'
  canvas.setAttribute('aria-hidden','true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  document.body.append(canvas)
  document.body.classList.add('starting')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const paths = [['s','#8436EF',new Path2D('M187 628 C189 556 272 515 349 527 C391 534 442 555 438 590 C434 625 404 641 371 619 C346 602 299 601 294 627 C290 645 331 654 366 676 C414 705 440 735 429 782 C411 857 341 893 271 882 C213 877 150 839 149 797 C149 752 182 730 215 745 C235 757 244 774 269 777 C306 781 334 752 311 735 C291 721 236 707 208 680 C192 665 183 646 187 628 Z')],['e','#8436EF',new Path2D('M444 699 C450 601 526 505 613 503 C688 501 726 550 712 606 C698 668 623 699 544 709 C552 737 582 751 609 737 C636 725 651 696 672 708 C715 727 697 779 659 811 C619 848 555 856 508 829 C465 804 441 756 444 699 Z M544 647 C578 641 614 628 625 604 C636 580 607 570 588 583 C568 595 552 617 544 647 Z')],['i','#FF5845',new Path2D('M801 481 C846 479 870 509 862 549 L824 813 C817 853 787 880 752 866 C720 854 707 833 714 795 L746 535 C750 505 772 483 801 481 Z')],['dot','#FF5845',new Path2D('M825 336 A62 62 0 1 1 825 460 A62 62 0 1 1 825 336 Z')],['f','#8436EF',new Path2D('M938 546 C953 475 994 409 1050 390 C1102 372 1160 394 1166 436 C1170 473 1137 503 1107 484 C1071 462 1050 496 1041 542 L1082 540 C1133 537 1131 592 1100 616 C1082 630 1059 631 1034 632 L1016 813 C1011 851 985 886 949 881 C902 874 879 849 889 806 L923 631 C884 622 879 580 904 558 C913 550 926 547 938 546 Z')]]
  const revealDuration = 680
  const ease = (x) => {x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
  const start = performance.now()
  let frame=0
  function draw(now) {
    const t = reduced ? 1000 : now-start
    const w=innerWidth,h=innerHeight, ratio=Math.min(devicePixelRatio,2)
    if (canvas.width !== Math.round(w*ratio) || canvas.height !== Math.round(h*ratio)) {
      canvas.width = Math.round(w*ratio)
      canvas.height = Math.round(h*ratio)
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
    const scale=Math.min(w*.67/1020,h*.24/550)
    ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-657,-610)
    for(const [name,color,path] of paths){
      const progress=name==='dot'?ease(t/120):name==='i'?ease((t-80)/180):ease((t-180)/220)
      ctx.save();ctx.globalAlpha=progress;ctx.fillStyle=color
      if(name==='dot')ctx.translate(0,-75*(1-progress))
      else if(name==='i'){ctx.translate(0,870);ctx.scale(1,Math.max(.01,progress));ctx.translate(0,-870)}
      else ctx.translate(0,45*(1-progress))
      ctx.fill(path,'evenodd');ctx.restore()
    }
    if(t<400)frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  let pending
  window.selfIntro={
    reveal(){
      if (!pending) pending = (async () => {
        if (!reduced) {
          await new Promise(resolve => setTimeout(resolve, Math.max(0, 500-(performance.now()-start))))
          cancelAnimationFrame(frame)
          draw(start+500)
          const w=innerWidth,h=innerHeight
          const scale=Math.min(w*.67/1020,h*.24/550)
          const x=w/2+(825-657)*scale,y=h/2+(398-610)*scale
          const maxRadius=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))+2
          await new Promise(resolve => {
            let began
            function expand(now) {
              if (began === undefined) began = now
              draw(start+500)
              ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
              ctx.globalCompositeOperation='destination-out'
              ctx.beginPath()
              ctx.arc(x,y, maxRadius*ease((now-began)/revealDuration),0,Math.PI*2)
              ctx.fill()
              ctx.globalCompositeOperation='source-over'
              if(now-began<revealDuration) requestAnimationFrame(expand)
              else resolve()
            }
            requestAnimationFrame(expand)
          })
        }
        cancelAnimationFrame(frame)
        canvas.remove()
        finish()
      })()
      return pending
    }
  }
})()
