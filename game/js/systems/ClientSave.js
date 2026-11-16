const KEYS=['ashveil_local_operations_v1','ashveil_tier_loadouts_v1','ashveil_save_v1','ashveil_audio_v1','ashveil_quality_v1','ashveil_training_v1','ashveil_frame_limit_v1','ashveil_hud_scale_v1'];
export class ClientSave {
 static export(storage=localStorage){return{format:'ash-veil-save',version:1,date:new Date().toISOString(),values:Object.fromEntries(KEYS.map(k=>[k,storage.getItem(k)]).filter(([,v])=>v!==null))};}
 static import(text,storage=localStorage){
  if(typeof text!=='string'||text.length>1024*1024)throw Error('Слишком большой файл сохранения.');
  const data=JSON.parse(text);if(data?.format!=='ash-veil-save'||data.version!==1||!data.values||Array.isArray(data.values)||typeof data.values!=='object')throw Error('Это не копия сохранения Ash Veil.');
  const entries=Object.entries(data.values);if(entries.some(([key,value])=>!KEYS.includes(key)||typeof value!=='string'||value.length>500000))throw Error('Недопустимые данные в сохранении.');
  const scalars={ashveil_quality_v1:['low','medium','high'],ashveil_frame_limit_v1:['30','60'],ashveil_hud_scale_v1:['.9','1','1.1']};
  for(const[key,value]of entries){if(scalars[key]){if(!scalars[key].includes(value))throw Error('Недопустимая настройка');}else JSON.parse(value);}
  const previous=KEYS.map(k=>[k,storage.getItem(k)]);
  try{for(const k of KEYS)storage.removeItem(k);for(const[k,v]of entries)storage.setItem(k,v);}catch(e){for(const[k,v]of previous){if(v===null)storage.removeItem(k);else storage.setItem(k,v);}throw e;}
  return entries.length;
 }
 static download(){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(this.export(),null,2)],{type:'application/json'}));a.href=url;a.download='ASH_VEIL_SAVE.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
}
