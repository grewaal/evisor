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
function eligible(){return inView&&!paused&&(!inside||d.activeElement===play)&&(!focused||d.activeElement===play)&&!d.hidden&&!reduced.matches}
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
feature('chain replay',function(){var chain=$('[data-chain]'),btn=$('[data-v4-replay]');if(!chain||!btn||reduced.matches)return;btn.hidden=false;var timer;btn.addEventListener('click',function(){clearTimeout(timer);chain.classList.remove('is-play');chain.classList.add('is-armed');void chain.offsetWidth;requestAnimationFrame(function(){chain.classList.add('is-play')});event('v4_chain_replay',{});timer=setTimeout(function(){chain.classList.remove('is-armed')},3400)})});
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
d.documentElement.setAttribute('data-v4-experience','ready');
})();