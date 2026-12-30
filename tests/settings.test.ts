import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Preferences} from '../src/settings'

test('settings are per device and an unset motion switch keeps following the OS',()=>{
 let saved=''
 const store={getItem:()=>saved,setItem:(_k:string,s:string)=>{saved=s}}
 const prefs=new Preferences(store)
 prefs.set({muted:true,detail:'cinematic',rumble:false,sensitivity:.85})
 const next=new Preferences(store)
 assert.equal(next.values.calm,undefined)
 assert.deepEqual(next.values,prefs.values)
 next.set({calm:false})
 const last=new Preferences(store)
 assert.equal(last.values.calm,false)
 assert.equal(last.values.rumble,false)
 assert.equal(last.values.sensitivity,.85)
})
test('damaged or blocked preferences do not create invalid graphics or flight settings',()=>{
 for(const text of ['{','null','[{}]','true','x'.repeat(2000),'{"detail":"none","calm":"true","sensitivity":0,"rumble":1}','{"sensitivity":225}']){
  const store={getItem:()=>text,setItem:()=>{throw Error('denied')}}
  const prefs=new Preferences(store)
  assert.deepEqual(prefs.values,{})
  prefs.set({calm:true})
  assert.equal(prefs.values.calm,true)
 }
})
