import { state } from './state.js';


export function bootConfig() {
state.home=true;
state.CFG={gfx:'auto',res:'1',road:'two',type:3,cab:'#d91f26',body:'#f2f4f7',name:'Zombie Village',ctl:'btn',sky:'day',world:'highway'};
try{Object.assign(state.CFG,JSON.parse(localStorage.getItem('itg_truck')))}catch(e){}
state.CFG.world='open';
if(state.CFG.hero!=='old')state.CFG.hero='new';
if(!['army','gmc','jeep','sedan','bike'].includes(state.CFG.veh))state.CFG.veh='army';
state.CFG.type=2; // one truck only: the tanker
state.CFG.name='Zombie Village';
if(!/^#[0-9a-f]{6}$/i.test(state.CFG.cab))state.CFG.cab='#d91f26';
if(!/^#[0-9a-f]{6}$/i.test(state.CFG.body))state.CFG.body='#f2f4f7';
if(state.CFG.name==='iTransport')state.CFG.name='Zombie Village';
state.turn=0;
}
