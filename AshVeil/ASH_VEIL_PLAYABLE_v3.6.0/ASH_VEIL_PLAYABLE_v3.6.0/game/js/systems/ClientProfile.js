const KEY='ashveil_local_operations_v1';
const number=v=>Math.max(0,Math.min(100000,Number(v)||0));
export class ClientProfile{
 static read(){let data;try{data=JSON.parse(localStorage.getItem(KEY));}catch{}
  return{totalMatches:number(data?.totalMatches),wins:number(data?.wins),trainingRuns:number(data?.trainingRuns),history:Array.isArray(data?.history)?data.history.slice(0,20).filter(m=>m&&typeof m==='object').map(m=>({...m,win:m.win===null?null:!!m.win,heroName:String(m.heroName||'Страж').slice(0,64),kills:number(m.kills),deaths:number(m.deaths),time:number(m.time)})):[]};
 }
 static record(match){const data=this.read();if(match.training){data.trainingRuns++;try{localStorage.setItem(KEY,JSON.stringify(data));}catch{}return data;}data.totalMatches++;if(match.win===true)data.wins++;data.history.unshift({...match,date:new Date().toISOString()});data.history=data.history.slice(0,20);try{localStorage.setItem(KEY,JSON.stringify(data));}catch{}return data;}
}
