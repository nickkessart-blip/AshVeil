const KEY='ashveil_local_operations_v1';
export class ClientProfile{
 static read(){let data;try{data=JSON.parse(localStorage.getItem(KEY));}catch{}return {totalMatches:Math.max(0,Number(data?.totalMatches)||0),wins:Math.max(0,Number(data?.wins)||0),history:Array.isArray(data?.history)?data.history.slice(0,20):[]};}
 static record(match){const data=this.read();data.totalMatches++;if(match.win)data.wins++;data.history.unshift({...match,date:new Date().toISOString()});data.history=data.history.slice(0,20);try{localStorage.setItem(KEY,JSON.stringify(data));}catch{}return data;}
}
