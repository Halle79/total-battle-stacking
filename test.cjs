// Kör med node test.cjs i den uppackade katalogen.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const api = {};
for(const file of ['guardsmen.js','troops.js','formation.js']){
  vm.runInNewContext(fs.readFileSync(__dirname+'/public/'+file,'utf8'), api);
}
const groups = vm.runInNewContext(`
  guardNames.slice(0,3).map(name=>({
    key:name,
    rows:roster['G '+name].filter(([l])=>l>=3 && l<=6).reverse()
      .map(([level,unit,strength,cost])=>({strength,cost,stock:50000}))
  }))`,api);
for(const reserved of [0,1,10000,50000,67803]){
  const cap=67804-reserved;
  for(const priority of ['Mounted','Archers','']){
    const {plans,remaining}=api.planGuards(groups,cap,priority);
    let used=reserved;
    for(const [name,plan] of plans){
      const count=plan.counts.reduce((sum,n)=>sum+n,0);
      used+=count*(name==='Mounted'?2:1);
    }
    assert.ok(used<=67804);
    assert.equal(used+remaining,67804);
  }
}
assert.equal(api.formation(groups[0].rows,67804).cost,67802);
console.log('Alla Leadership-tester godkända.');
