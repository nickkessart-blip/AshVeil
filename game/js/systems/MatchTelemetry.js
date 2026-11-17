export class MatchTelemetry {
 constructor(seed,limit=2000){this.seed=seed;this.limit=limit;this.time=0;this.events=[];this.counts={};this.result=null;}
 record(type,details={}){this.counts[type]=(this.counts[type]||0)+1;if(this.events.length<this.limit)this.events.push({time:Number(this.time.toFixed(3)),type,...details});}
 snapshot(){return{seed:this.seed,time:Number(this.time.toFixed(3)),counts:{...this.counts},result:this.result,events:this.events.slice()};}
}
