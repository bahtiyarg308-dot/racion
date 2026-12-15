"use strict";
const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('./core.js');
const day='2026-12-15', base={...D.base[0],id:'u1',day,meal:0,qty:125.5};
test('decimals, per 100 g/ml, per portion, zero and missing macros',()=>{
  assert.equal(D.parse('125,50'),125.5);
  for(const s of ['1,001','2e3','1.2.3','-1',''])assert(Number.isNaN(D.parse(s)));
  for(const unit of ['g','ml'])assert.equal(D.sum([D.entry({...base,unit})]).k,464.35);
  const x={...base,unit:'portion',qty:1.75,k:124.55,p:23,f:0,c:null};
  const sum=D.sum([D.entry(x)]);
  assert.equal(sum.k,217.9625);assert.equal(sum.p,40.25);assert.equal(sum.f,0);
  assert.deepEqual(sum.missing,{p:0,f:0,c:1});
  assert.equal(D.sum([{...x,c:0}]).missing.c,0);
  assert.equal(D.sum([x,{...x,estimated:false},x]).k,653.8875);
});
test('calendar is civil and portable across timezones',()=>{
  assert.deepEqual(D.week('2026-12-15'),['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20']);
  assert.equal(D.shift('2028-03-01',-1),'2028-02-29');
  assert.equal(D.shift('2011-12-29',1),'2011-12-30'); // Dateline change in Samoa
  assert(D.validDay('2011-12-30'));assert(!D.validDay('2026-02-29'));
  for(const s of ['9999-12-32','2026-12-32','2026-12-15<script>','1899-12-31','10000-01-01']) assert(!D.validDay(s));
});
test('schema and v1 backup without optional approximation field',()=>{
  const data={...D.fresh(),entries:[base]};
  assert.deepEqual(D.validate(JSON.parse(JSON.stringify(data))),data);
  const {estimated,...old}=base;
  assert.equal(D.validate({...data,entries:[old]}).entries[0].estimated,false);
  for(const bad of [{entries:[...data.entries,base]},{entries:[{...base,qty:0}]},{entries:[{...base,p:"0"}]},{entries:[{...base,id:"<svg>"}]},{products:[null]},{entries:[null]},{version:2},{goal:-1}]){
    assert.throws(()=>D.validate({...data,...bad}));
  }
});
