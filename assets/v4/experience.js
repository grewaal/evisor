/* Independent V4 experience layer: isolated from core landing initialization. */
(function(){
'use strict';
var d=document, reduced=matchMedia('(prefers-reduced-motion: reduce)'), $=function(s,r){return (r||d).querySelector(s)}, all=function(s,r){return Array.from((r||d).querySelectorAll(s))};
function feature(name,fn){try{fn()}catch(e){console.error('Evisor V4 '+name,e)}}
function event(n,p){if(window.EvisorConsent && window.EvisorConsent.get()==='granted' && typeof window.gtag==='function')window.gtag('event',n,Object.assign({landing_edition:'v4_preview'},p))}
feature('nav fallback',function(){var nav=$('[data-nav]');if(!nav)return;function update(){if(!window.__evLandingReady)nav.classList.toggle('is-scrolled',scrollY>24)};update();addEventListener('scroll',update,{passive:true})});
feature('persona',function(){
var root=$('[data-v4-persona]');if(!root)return;var buttons=all('[data-v4-persona-pick]',root),panels=all('[data-v4-persona-panel]',root);
function pick(i,report){buttons.forEach(function(b,k){b.setAttribute('aria-pressed',String(k===i))});panels.forEach(function(p,k){p.hidden=k!==i;if(k===i){p.classList.remove('v4-enter');void p.offsetWidth;p.classList.add('v4-enter')}});if(report)event('v4_persona',{persona:['new','referrals','book','firm'][i]})}
buttons.forEach(function(b,i){b.addEventListener('click',function(){pick(i,true)})});var angle=new URLSearchParams(location.search).get('angle');var start=['new','referrals','book','firm'].indexOf(angle);pick(start<0?0:start,false);
});
feature('workflow',function(){
var root=$('[data-v4-tour]');if(!root)return;
var tabs=all('[data-v4-stage]',root),panels=all('[data-v4-panel]',root),play=$('[data-v4-play]',root),next=$('[data-v4-next]',root),i=0,timer=null,inView=false,paused=reduced.matches,inside=false,focused=false,interval=5200;
function clear(){if(timer!==null){clearTimeout(timer);timer=null}root.classList.remove('v4-running')}
function eligible(){return !d.documentElement.classList.contains('ev-motion-off')&&inView&&!paused&&(!inside||d.activeElement===play)&&(!focused||d.activeElement===play)&&!d.hidden&&!reduced.matches}
function schedule(){clear();if(!eligible())return;root.classList.add('v4-running');timer=setTimeout(function(){show((i+1)%tabs.length,false)},interval)}
function show(n,manual){i=n;clear();tabs.forEach(function(b,k){b.setAttribute('aria-pressed',String(k===i));b.classList.toggle('v4-active',k===i)});panels.forEach(function(p,k){p.hidden=k!==i;if(k===i){p.classList.remove('v4-enter');void p.offsetWidth;p.classList.add('v4-enter')}});if(manual){paused=true;event('v4_workflow_step',{step:i+1});}if(play)play.textContent=paused?'Play walkthrough':'Pause walkthrough';schedule()}
tabs.forEach(function(b,k){b.addEventListener('click',function(){show(k,true)})});
if(next)next.addEventListener('click',function(){show((i+1)%tabs.length,true)});
if(play){play.hidden=reduced.matches;play.addEventListener('click',function(){paused=!paused;play.textContent=paused?'Play walkthrough':'Pause walkthrough';schedule()})}
root.addEventListener('mouseenter',function(){inside=true;clear()});root.addEventListener('mouseleave',function(){inside=false;schedule()});
root.addEventListener('focusin',function(){focused=true;clear()});root.addEventListener('focusout',function(e){if(!root.contains(e.relatedTarget)){focused=false;schedule()}});
d.addEventListener('visibilitychange',schedule);
if(reduced.addEventListener)reduced.addEventListener('change',function(){if(play)play.hidden=reduced.matches;if(reduced.matches){paused=true;if(play)play.textContent='Play walkthrough'}schedule()});
if('IntersectionObserver' in window)new IntersectionObserver(function(e){inView=e[0].isIntersecting;schedule()},{threshold:.35}).observe(root);
show(0,false);
});
feature('hero loop',function(){
var chain=$('[data-chain]'),rail=$('[data-chain-rail]'),setting=$('[data-motion-setting]'),hero=$('.hero');if(!chain||!rail||!hero)return;
var visible=false,focused=false,hover=false,started=false,frame=0,fee=$('[data-count]',chain),card=$('.chain-card',chain),feeMax=fee?Number(fee.dataset.count):1180,fmt=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}),animation=null,disabled=false;
try{disabled=localStorage.getItem('evisor_reduce_motion')==='1'}catch(e){}
function geometry(){var w=chain.clientWidth,h=chain.clientHeight,cards=all('.chain-card',chain),groups=all('[data-flow-segment]',rail);if(!w||!h||cards.length!==3||groups.length!==2)return;var wide=matchMedia('(min-width: 900px)').matches;rail.setAttribute('viewBox','0 0 '+w+' '+h);rail.dataset.orientation=wide?'horizontal':'vertical';function point(c,exit){return wide?[c.offsetLeft+(exit?c.offsetWidth:0),c.offsetTop+c.offsetHeight*(exit?.38:.64)]:[c.offsetLeft+c.offsetWidth*(exit?.68:.32),c.offsetTop+(exit?c.offsetHeight:0)]}groups.forEach(function(g,i){var a=point(cards[i],true),b=point(cards[i+1],false),dx=b[0]-a[0],dy=b[1]-a[1],p=wide?'M'+a.join(' ')+' C'+(a[0]+dx*.65)+' '+a[1]+', '+(b[0]-dx*.65)+' '+b[1]+', '+b.join(' '):'M'+a.join(' ')+' C'+a[0]+' '+(a[1]+dy*.7)+', '+b[0]+' '+(b[1]-dy*.7)+', '+b.join(' ');all('path',g).forEach(function(el){el.setAttribute('d',p)});var nodes=$('[data-rail-nodes]',g);nodes.replaceChildren();[a,b].forEach(function(v){var n=d.createElementNS('http://www.w3.org/2000/svg','circle');n.setAttribute('cx',v[0]);n.setAttribute('cy',v[1]);n.setAttribute('r','4');nodes.appendChild(n)})})}
function draw(){frame=0;if(!chain.classList.contains('hero-loop-running'))return;if(!animation&&card&&card.getAnimations)animation=card.getAnimations().find(function(a){return a.animationName==='hero-flow-focus-1'});if(animation&&typeof animation.currentTime==='number'&&fee){var t=(animation.currentTime%10000)/10000,k=Math.max(0,Math.min(1,(t-.24)/.15)),value=t<.24?feeMax:Math.round(feeMax*(1-Math.pow(1-k,3))/10)*10,label=fmt.format(value);if(fee.textContent!==label)fee.textContent=label}frame=requestAnimationFrame(draw)}
function sync(){var off=reduced.matches||disabled;if(off)started=false;else if(visible)started=true;chain.classList.toggle('hero-loop',started);var play=started&&visible&&!d.hidden&&!focused&&!hover&&!off;chain.classList.toggle('hero-loop-running',play);hero.classList.toggle('hero-ambient-running',play);d.documentElement.classList.toggle('ev-motion-off',off);if(setting){setting.setAttribute('aria-pressed',String(disabled));setting.textContent=disabled?'Enable motion':'Reduce motion'}if(play&&!frame)frame=requestAnimationFrame(draw);if(!play&&frame){cancelAnimationFrame(frame);frame=0}if(off){animation=null;if(fee)fee.textContent=fmt.format(feeMax)}}
if(setting)setting.addEventListener('click',function(){disabled=!disabled;try{localStorage.setItem('evisor_reduce_motion',disabled?'1':'0')}catch(e){}sync()});
chain.addEventListener('focusin',function(){focused=true;sync()});chain.addEventListener('focusout',function(e){if(!chain.contains(e.relatedTarget)){focused=false;sync()}});chain.addEventListener('mouseenter',function(){hover=true;sync()});chain.addEventListener('mouseleave',function(){hover=false;sync()});
d.addEventListener('visibilitychange',sync);if(reduced.addEventListener)reduced.addEventListener('change',sync);if('IntersectionObserver' in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting;sync()},{threshold:.18}).observe(chain);else visible=true;
var queued=false;function resize(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;geometry()})}if('ResizeObserver' in window){var ro=new ResizeObserver(resize);ro.observe(chain);all('.chain-card',chain).forEach(function(c){ro.observe(c)})}addEventListener('resize',resize,{passive:true});geometry();
chain.addEventListener('animationiteration',function(e){if(e.animationName==='hero-flow-focus-1'){chain.dataset.cycles=String(Number(chain.dataset.cycles||0)+1)}});sync();
});
feature('market messaging',function(){
var title=$('[data-hero-h1]'),sub=$('[data-hero-sub]'),more=$('[data-hero-more]'),kicker=$('[data-hero-kicker]'),select=$('[data-coverage-select]');if(!title||!sub||!select)return;
var initial={title:title.innerHTML,sub:sub.textContent,kicker:kicker.textContent,more:more.getAttribute('href'),moreText:more.textContent};var selected=Array.from((window.EVISOR_CONFIG.coverage||{}).live||[]);
function update(code,covered){if(!code){title.innerHTML=initial.title;sub.textContent=initial.sub;kicker.textContent=initial.kicker;more.setAttribute('href',initial.more);more.textContent=initial.moreText;delete d.documentElement.dataset.marketMode;return}
title.replaceChildren();var lines=covered?['Find your first or next client.','Price the work. Get it signed.']:['Charge for the work you do.','Get it in writing.'];
lines.forEach(function(t,i){var span=d.createElement('span');span.className=i?'ln hero-em':'ln';span.textContent=t;title.appendChild(span);if(i===0)title.appendChild(d.createTextNode(' '));});
kicker.textContent=covered?'Client discovery, fee and agreement software for US bookkeepers':'Fee and agreement software for US bookkeepers';
sub.textContent=covered?'Build a list of businesses worth approaching in your state, price the work so your time is paid fairly, and send agreements clients can sign on their phone.':'Set fees around the actual work, send professional agreements, and review renewals. You can do all of this without business discovery.';
more.setAttribute('href',covered?'#journey':'#fee-calculator');more.textContent=covered?'Watch the workflow ↓':'Try the fee calculator ↓';d.documentElement.dataset.marketMode=covered?'covered':'fee-first';
}
d.addEventListener('evisor:market',function(e){update(e.detail.code,e.detail.covered)});if(select.value)update(select.value,selected.some(function(v){return v.code===select.value}));
});
feature('pricing fallback',function(){var plans=$('[data-plans]');if(!plans||plans.querySelector('.plan'))return;var config=window.EVISOR_CONFIG;if(!config||!config.plans)return;var list=d.createElement('div');list.className='plans-fallback';config.plans.forEach(function(p){var item=d.createElement('p');item.textContent=p.name+' — $'+p.price.monthly+'/mo'+(p.price.monthly?' or $'+p.price.annualTotal+'/year':'')+'. '+p.features.slice(0,3).map(function(f){return f.text.replace(/<[^>]*>/g,'')}).join('; ');list.append(item)});plans.append(list)});
feature('onboarding example',function(){
var list=$('[data-onb-list]'),bar=$('[data-onb-bar]'),count=$('[data-onb-count]'),nextText=$('[data-onb-next]'),status=$('[data-v4-onb-status]'),next=$('[data-v4-onb-next]'),reset=$('[data-v4-onb-reset]');
if(!list||!bar||!count||!nextText||!status||!next||!reset)return;
var rows=all('li',list),n=2,original=rows.map(function(r){return $('em',r).textContent});
function paint(){rows.forEach(function(r,i){var done=i<n;r.classList.toggle('is-done',done);$('em',r).textContent=done?(i<2?original[i]:'Done · example'):'Still to do'});bar.style.setProperty('--w',(n/rows.length*100)+'%');count.textContent=n+' of '+rows.length+' done';nextText.textContent=n===rows.length?'Checklist complete.':('Next: '+Array.from(rows[n].childNodes).filter(function(x){return x.nodeType===3}).map(function(x){return x.textContent.trim()}).join(' '));status.textContent=n===rows.length?'All five example items are complete.':n+' of '+rows.length+' items complete. The next task is ready.';next.disabled=n===rows.length}
next.addEventListener('click',function(){if(n<rows.length){n++;paint();event('v4_onboarding_demo',{completed:n})}});reset.addEventListener('click',function(){n=2;paint()});paint();
});
feature('renewal example',function(){
var range=$('[data-v4-ren-rate]'),label=$('[data-v4-ren-rate-out]'),mock=$('[data-v4-ren-mock-rate]'),out=$('[data-v4-ren-result]'),rows=all('[data-ren]');
if(!range||!label||!mock||!out||!rows.length)return;
function money(n){return '$'+n.toLocaleString('en-US')}
function update(report){var rate=Number(range.value),delta=0;rows.forEach(function(row){var old=Number(row.getAttribute('data-ren')),val=Math.round(old*(1+rate/100));row.textContent=money(val)+'/mo';delta+=val-old;row.classList.remove('v4-fee-flash');if(!reduced.matches){void row.offsetWidth;row.classList.add('v4-fee-flash')}});label.textContent=rate+'%';mock.textContent=rate+'%';out.textContent=money(delta*12);range.style.setProperty('--pct',(rate/15*100)+'%');if(report)event('v4_renewal_demo',{fee_change_percent:rate})}
range.addEventListener('input',function(){update(false)});range.addEventListener('change',function(){update(true)});update(false);
});
feature('practice scenario',function(){
var root=$('[data-practice-lab]');if(!root)return;
var fields=['clients','fee','new','adjust','margin'],defaults=[10,400,3,5,60],name=$('#lab-name'),input=fields.map(function(k){return $('#lab-'+k)}),money=function(n){return '$'+Math.round(n).toLocaleString('en-US')};
function out(sel,v){var e=$(sel,root);if(e)e.textContent=v}
function bar(sel,v){var e=$(sel,root);if(e)e.style.width=Math.max(0,Math.min(100,v))+'%'}
function paint(){var vals=input.map(function(e){return Number(e.value)}),n=vals[0],fee=vals[1],added=vals[2],rate=vals[3],margin=vals[4],base=n*fee*12,adj=base*rate/100,more=added*fee*12,delta=adj+more,total=base+delta,den=Math.max(1,total);out('[data-lab-name]',name.value.trim()||'Your practice');fields.forEach(function(k,i){out('[data-lab-value="'+k+'"]',i===1?money(vals[i]):i>=3?vals[i]+'%':String(vals[i]));var e=input[i];e.style.setProperty('--pct',((vals[i]-Number(e.min))/(Number(e.max)-Number(e.min))*100)+'%')});out('[data-lab-delta]','+'+money(delta));out('[data-lab-month]','+'+money(delta/12)+' per month');out('[data-lab-current]',money(base));out('[data-lab-total]',money(total));out('[data-lab-fee-delta]',money(adj));out('[data-lab-new-delta]',money(more));out('[data-lab-contribution]',money(delta*margin/100));bar('[data-lab-current-bar]',base/den*100);bar('[data-lab-base]',base/den*100);bar('[data-lab-fee-bar]',adj/den*100);bar('[data-lab-new-bar]',more/den*100)}
input.forEach(function(e){e.addEventListener('input',paint);e.addEventListener('change',function(){event('practice_scenario_changed',{})})});name.addEventListener('input',paint);all('[data-lab-underquote]').forEach(function(link){link.addEventListener('click',function(){[10,400,0,25,60].forEach(function(v,i){input[i].value=v});paint()})});$('[data-lab-reset]',root).addEventListener('click',function(){name.value='';input.forEach(function(e,i){e.value=defaults[i]});paint()});paint();
});
feature('reading progress',function(){var nav=$('[data-nav] .nav-inner');if(!nav)return;var el=d.createElement('span');el.className='reading-progress';el.setAttribute('aria-hidden','true');nav.appendChild(el);var pending=false;function update(){pending=false;var max=d.documentElement.scrollHeight-innerHeight;el.style.transform='scaleX('+Math.max(0,Math.min(1,max>0?scrollY/max:0))+')'}addEventListener('scroll',function(){if(!pending){pending=true;requestAnimationFrame(update)}},{passive:true});addEventListener('resize',update);update()});
feature('public fee calculator',function(){
var root=$('[data-fee-lab]');if(!root)return;var a=$('#fee-hours'),b=$('#fee-rate'),c=$('#fee-buffer'),m=function(n){return '$'+Math.round(n).toLocaleString('en-US')};function update(){var h=Number(a.value),r=Number(b.value),p=Number(c.value);$('[data-fee-hours-out]',root).textContent=h;$('[data-fee-rate-out]',root).textContent=m(r);$('[data-fee-buffer-out]',root).textContent=p+'%';$('[data-fee-total]',root).textContent=m(h*r*(1+p/100));$('[data-fee-formula]',root).textContent=h+' × '+m(r)+' × '+(1+p/100).toFixed(2);}[a,b,c].forEach(function(el){el.addEventListener('input',update)});update();
});
d.documentElement.setAttribute('data-v4-experience','ready');
})();