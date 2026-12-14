import { state } from './state.js';
import { setCurl } from './animation.js';
import { $ } from './controls.js';
import { hudAmmo, hudTally } from './hud.js';

export function combatReset(){for(const k in state.inv)state.inv[k]=null;state.cur=null;state.reloadT=state.recoil=state.fireCd=state.meleeCd=state.meleeT=0;state.kills=state.pts=0;state.firing=false;state.taken.clear();state.hold.visible=false;setCurl(false);hudAmmo();hudTally();const f=$('feed');if(f)f.innerHTML=''}
