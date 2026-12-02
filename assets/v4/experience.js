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
function eligible(){return inView&&!paused&&!inside&&!focused&&!d.hidden&&!reduced.matches}
function schedule(){clear();if(!eligible())return;root.classList.add('v4-running');timer=setTimeout(function(){show((i+1)%tabs.length,false)},interval)}
function show(n,manual){i=n;clear();tabs.forEach(function(b,k){b.setAttribute('aria-pressed',String(k===i));b.classList.toggle('v4-active',k===i)});panels.forEach(function(p,k){p.hidden=k!==i;if(k===i){p.classList.remove('v4-enter');void p.offsetWidth;p.classList.add('v4-enter')}});if(manual){paused=true;event('v4_workflow_step',{step:i+1});}if(play)play.textContent=paused?'Play walkthrough':'Pause walkthrough';schedule()}
tabs.forEach(function(b,k){b.addEventListener('click',function(){show(k,true)})});
if(next)next.addEventListener('click',function(){show((i+1)%tabs.length,true)});
if(play){play.hidden=false;play.addEventListener('click',function(){paused=!paused;play.textContent=paused?'Play walkthrough':'Pause walkthrough';schedule()})}
root.addEventListener('mouseenter',function(){inside=true;clear()});root.addEventListener('mouseleave',function(){inside=false;schedule()});
root.addEventListener('focusin',function(){focused=true;clear()});root.addEventListener('focusout',function(e){if(!root.contains(e.relatedTarget)){focused=false;schedule()}});
d.addEventListener('visibilitychange',schedule);
if(reduced.addEventListener)reduced.addEventListener('change',function(){if(reduced.matches){paused=true;if(play)play.textContent='Play walkthrough'}schedule()});
if('IntersectionObserver' in window)new IntersectionObserver(function(e){inView=e[0].isIntersecting;schedule()},{threshold:.35}).observe(root);
show(0,false);
});
feature('chain replay',function(){var chain=$('[data-chain]'),btn=$('[data-v4-replay]');if(!chain||!btn||reduced.matches)return;btn.hidden=false;var timer;btn.addEventListener('click',function(){clearTimeout(timer);chain.classList.remove('is-play');chain.classList.add('is-armed');void chain.offsetWidth;requestAnimationFrame(function(){chain.classList.add('is-play')});event('v4_chain_replay',{});timer=setTimeout(function(){chain.classList.remove('is-armed')},3400)})});
feature('pricing fallback',function(){var plans=$('[data-plans]');if(!plans||plans.querySelector('.plan'))return;var config=window.EVISOR_CONFIG;if(!config||!config.plans)return;var list=d.createElement('div');list.className='plans-fallback';config.plans.forEach(function(p){var item=d.createElement('p');item.textContent=p.name+' — $'+p.price.monthly+'/mo'+(p.price.monthly?' or $'+p.price.annualTotal+'/year':'')+'. '+p.features.slice(0,3).map(function(f){return f.text.replace(/<[^>]*>/g,'')}).join('; ');list.append(item)});plans.append(list)});
d.documentElement.setAttribute('data-v4-experience','ready');
})();