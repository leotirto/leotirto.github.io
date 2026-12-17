/* Four actual metal-pad displacement sensors read by one FDC1004.
 * Ideal parallel-plate + illustrative calibration/diagnostics model.
 * This is not a hardware emulator, PCB field solver or verified accuracy claim.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CapacitiveSensors=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const EPSILON0=8.8541878128e-12;
 const defaults=Object.freeze({area_mm2:25,relativePermittivity:1,initialGap_mm:.4,travel_mm:.3,
   offsets_pF:[2,2,2,2],gains:[1,1,1,1],contactThreshold_mm:.10,contactReleaseThreshold_mm:.08,
   nearSeatThreshold_mm:.25,releaseThreshold_mm:.23,guardBand_mm:.02,
   emptyTolerance_mm:.03,plausibilityMargin_mm:.05,inputRange_pF:15,maxOffset_pF:100,
   noiseAmplitude_fF:0,measurementBias_pF:[0,0,0,0],requireEmptyTest:true});
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const four=(v,fallback,name)=>{const a=v===undefined?fallback:(Array.isArray(v)?v:Array(4).fill(v));if(a.length!==4||a.some(x=>!Number.isFinite(x)))throw Error(name+' must contain four finite numbers');return a.slice();};
 const finite=(v,name,minimum=0)=>{if(!Number.isFinite(v)||v<minimum)throw Error(name+' must be finite and at least '+minimum);return v;};
 function capacitance_pF(area_mm2,gap_mm,relativePermittivity=1){if(!(area_mm2>0&&gap_mm>0&&relativePermittivity>0))return NaN;return EPSILON0*1e9*relativePermittivity*area_mm2/gap_mm;}
 function evaluate(input={}){
  try{
   const s={...defaults,...input.settings};
   ['area_mm2','relativePermittivity','initialGap_mm','inputRange_pF','maxOffset_pF'].forEach(k=>finite(+s[k],k,Number.MIN_VALUE));
   ['travel_mm','contactThreshold_mm','contactReleaseThreshold_mm','nearSeatThreshold_mm','releaseThreshold_mm','guardBand_mm','emptyTolerance_mm','plausibilityMargin_mm','noiseAmplitude_fF'].forEach(k=>finite(+s[k],k));
   if(s.initialGap_mm<=s.travel_mm)throw Error('initialGap_mm must exceed travel_mm so the target cannot short to the electrode');
   if(s.contactReleaseThreshold_mm>s.contactThreshold_mm)throw Error('contact release threshold must not exceed contact threshold');
   if(s.releaseThreshold_mm>s.nearSeatThreshold_mm)throw Error('near-seat release threshold must not exceed near-seat threshold');
   if(s.nearSeatThreshold_mm+s.guardBand_mm>s.travel_mm+1e-12)throw Error('near-seat threshold plus guard band exceeds physical travel');
   if(s.contactThreshold_mm>s.travel_mm)throw Error('contact threshold exceeds physical travel');
   const physical=four(input.deflections_mm,[0,0,0,0],'deflections_mm'),offset=four(s.offsets_pF,defaults.offsets_pF,'offsets_pF'),gain=four(s.gains,defaults.gains,'gains');
   const calOffset=four(s.calibrationOffsets_pF,offset,'calibrationOffsets_pF'),calGain=four(s.calibrationGains,s.gains===undefined?defaults.gains:gain,'calibrationGains'),capdac=four(s.capdac_pF,offset,'capdac_pF'),bias=four(s.measurementBias_pF,defaults.measurementBias_pF,'measurementBias_pF');
   if(gain.some(x=>x<=0)||calGain.some(x=>x<=0))throw Error('gains must be positive');
   const forces=input.forces_N===undefined?null:four(input.forces_N,[0,0,0,0],'forces_N');
   const phase=input.phase||'load';if(!['load','empty'].includes(phase))throw Error('phase must be load or empty');
   const faults=input.faults||['none','none','none','none'];if(!Array.isArray(faults)||faults.length!==4)throw Error('faults must have four entries');
   const previous=input.state||{},prevChannels=Array.isArray(previous.channels)?previous.channels:[],sampleIndex=Number.isFinite(input.sampleIndex)?input.sampleIndex:0;
   const channels=physical.map((raw,i)=>{
    const fault=typeof faults[i]==='string'?{type:faults[i]}:(faults[i]||{type:'none'}),type=fault.type||'none';
    if(!['none','disconnected','shorted','stuckDown','drift'].includes(type))throw Error('Unknown channel fault: '+type);
    let deflection=clamp(raw,0,s.travel_mm);if(type==='stuckDown')deflection=s.travel_mm;
    const gap=s.initialGap_mm-deflection,ideal=capacitance_pF(s.area_mm2,gap,s.relativePermittivity),noise=s.noiseAmplitude_fF/1000*Math.sin((sampleIndex+1)*12.9898+(i+1)*78.233);
    let measured=offset[i]+gain[i]*ideal+bias[i]+noise;
    if(type==='drift')measured+=Number.isFinite(fault.bias_pF)?fault.bias_pF:.25;
    if(type==='disconnected')measured=null; // Explicit missing/stale data demo, not a universal open-wire signature.
    if(type==='shorted')measured=capdac[i]+s.inputRange_pF+1; // Explicit over-range demo.
    let diagnosticOK=true,reasons=[],estimated=null;
    if(measured===null||!Number.isFinite(measured)){diagnosticOK=false;reasons.push('No valid channel sample');}
    if(Math.abs(capdac[i])>s.maxOffset_pF){diagnosticOK=false;reasons.push('Configured offset exceeds device compensation range');}
    if(measured!==null&&Math.abs(measured-capdac[i])>s.inputRange_pF){diagnosticOK=false;reasons.push('Measurement outside configured FDC input range');}
    const decoded=measured===null?null:(measured-calOffset[i])/calGain[i];
    if(decoded!==null&&decoded>0){estimated=s.initialGap_mm-EPSILON0*1e9*s.relativePermittivity*s.area_mm2/decoded;
      if(estimated < -s.plausibilityMargin_mm || estimated>s.travel_mm+s.plausibilityMargin_mm){diagnosticOK=false;reasons.push('Capacitance inconsistent with permitted pad travel');}}
    else if(measured!==null){diagnosticOK=false;reasons.push('Invalid calibrated capacitance');}
    // An explicit empty test is the only place a normal-looking stuck-down pad
    // can be distinguished from a genuinely loaded pad in this model.
    if(phase==='empty'&&(estimated===null||Math.abs(estimated)>s.emptyTolerance_mm)){diagnosticOK=false;reasons.push('Pad did not return to the calibrated empty region');}
    const prior=prevChannels[i]||{},emptyTestPassed=phase==='empty'?diagnosticOK:(prior.emptyTestPassed===true&&diagnosticOK);
    const contactWitness=diagnosticOK&&estimated!==null&&estimated>=s.contactThreshold_mm-1e-12;
    const contactLatched=diagnosticOK&&estimated!==null&&estimated>=(prior.contactLatched?s.contactReleaseThreshold_mm:s.contactThreshold_mm)-1e-12;
    // Final-seat acceptance NEVER inherits the looser hysteretic release limit.
    const nearSeat=diagnosticOK&&estimated!==null&&estimated-s.guardBand_mm>=s.nearSeatThreshold_mm-1e-12;
    const nearSeatLatched=diagnosticOK&&estimated!==null&&estimated>=(prior.nearSeatLatched?s.releaseThreshold_mm:s.nearSeatThreshold_mm)+s.guardBand_mm-1e-12;
    let status=!diagnosticOK?'fault':nearSeat?'near-seat':contactWitness?'contact':estimated> s.emptyTolerance_mm?'approaching':'empty';
    if(diagnosticOK&&phase==='load'&&s.requireEmptyTest&&!emptyTestPassed)reasons.push('Run an explicit unloaded return test before accepting a load');
    return{id:'C'+(i+1),rawDeflection_mm:raw,deflection_mm:deflection,gap_mm:gap,residualStopTravel_mm:Math.max(0,s.travel_mm-deflection),
      idealCapacitance_pF:ideal,measuredCapacitance_pF:measured,calibratedCapacitance_pF:decoded,estimatedDeflection_mm:estimated,
      contactWitness,contactLatched,nearSeat,nearSeatLatched,diagnosticOK,emptyTestPassed,status,reason:reasons.join('; ')||'Within illustrative calibrated travel range',
      force_N:forces?forces[i]:null,simulatedFault:type,
      strictNearSeatMeasuredThreshold_pF:calOffset[i]+calGain[i]*capacitance_pF(s.area_mm2,s.initialGap_mm-(s.nearSeatThreshold_mm+s.guardBand_mm),s.relativePermittivity)};
   });
   const allContact=channels.every(c=>c.contactWitness),allNearSeat=channels.every(c=>c.nearSeat),diagnosticsOK=channels.every(c=>c.diagnosticOK),emptyTestPassed=channels.every(c=>c.emptyTestPassed);
   const ready=phase==='load'&&allNearSeat&&diagnosticsOK&&(!s.requireEmptyTest||emptyTestPassed);
   const state={schema:1,channels:channels.map(c=>({emptyTestPassed:c.emptyTestPassed,contactLatched:c.contactLatched,nearSeatLatched:c.nearSeatLatched})),lastPhase:phase};
   return{valid:true,phase,settings:s,channels,allContact,allNearSeat,diagnosticsOK,emptyTestPassed,ready,state,
     thresholds:{contact_mm:s.contactThreshold_mm,nearSeatTrueMinimum_mm:s.nearSeatThreshold_mm,guardBand_mm:s.guardBand_mm,nearSeatMeasuredOn_mm:s.nearSeatThreshold_mm+s.guardBand_mm,indicatorMeasuredOff_mm:s.releaseThreshold_mm+s.guardBand_mm},
     message:phase==='empty'?(diagnosticsOK?'All pads returned to empty; load cycle enabled':'Empty return test failed'):ready?'Four channels meet the guarded near-seat criterion':!diagnosticsOK?'Sensor diagnostic failure':s.requireEmptyTest&&!emptyTestPassed?'Empty return test required':!allContact?'One or more pads lack contact witness':'One or more pads outside guarded near-seat band',
     limitations:['Ideal parallel-plate capacitance; fringing and real PCB stack are omitted','Offsets/gains/noise/error guard are illustrative calibration assumptions, not a measured device result','Ready confirms modeled pad proximity only; root controller must separately apply release, dwell, stop and mechanical seating requirements','A newly stuck-down pad can look loaded until an explicit empty-return test; debris and all wiring faults are not intrinsically distinguishable','FDC published capacitance resolution is not displacement accuracy']};
  }catch(e){return{valid:false,ready:false,allContact:false,allNearSeat:false,diagnosticsOK:false,errors:[e.message],channels:[],state:input.state||null};}
 }
 return{EPSILON0,defaults,capacitance_pF,evaluate};
});
