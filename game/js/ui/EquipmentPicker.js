import { Loadout } from '../systems/Loadout.js';
export class EquipmentPicker{
 constructor(root,audio){this.root=root;this.audio=audio;this.offer=null;this.hero=null;this.onPick=null;window.addEventListener('keydown',e=>{if(!this.offer||e.repeat)return;const n=Number(e.code.replace('Digit',''));if(n>=1&&n<=3){e.preventDefault();this.pick(n-1);}});}
 isOpen(){return !!this.offer;}
 show(hero,offer,onPick){this.hero=hero;this.offer=offer;this.onPick=onPick;const options=Loadout.options(hero,offer.id);this.root.innerHTML=`<div class="equipment-offer"><div class="equipment-offer-title"><span>МОДУЛЬ <b>${offer.id}</b> · КОМАНДНЫЙ УРОВЕНЬ ${offer.level}</span><small>ВЫБЕРИТЕ ОДНО УСИЛЕНИЕ</small></div><div class="equipment-offer-cards">${options.map((item,i)=>`<button data-equip="${i}"><kbd>${i+1}</kbd>${Loadout.icon(item.category)}<strong>${this.esc(item.name)}</strong><span>${this.esc(item.description)}</span></button>`).join('')}</div><p>Выбор сохраняется до конца матча. Матч продолжается. WASD остаётся доступным.</p><button class="choice-defer">ПОЗЖЕ</button></div>`;this.root.querySelector('.choice-defer').onclick=()=>{hero.deferChoices=true;this.hide();};this.root.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>this.pick(Number(b.dataset.equip)));this.root.classList.remove('hidden');}
 pick(index){const hero=this.hero,offer=this.offer;if(!offer||hero.isDead)return;const item=Loadout.options(hero,offer.id)[index];if(item&&Loadout.equip(hero,offer.id,item.id)){const cb=this.onPick;this.hide();this.audio?.playUIClick();cb?.(item);}}
 hide(){this.offer=null;this.root.classList.add('hidden');this.root.innerHTML='';this.onPick=null;}
 esc(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
}
