// Adaptation de la formule ShapeProcessor de WebDirt / SuperDough 1.0.1.
// GPL-3.0 : https://github.com/dktr0/WebDirt/blob/5ce3d698362c54d6e1b68acc47eb2955ac62c793/dist/AudioWorklets.js
export function shapeCurve(value){
 const amount=Number(value);
 if(!Number.isFinite(amount)||amount<0||amount>=1)throw Error('Shape : valeur attendue entre 0 et 1 exclu');
 const k=2*amount/(1-amount), curve=new Float32Array(4097);
 for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1;curve[i]=(1+k)*x/(1+k*Math.abs(x));}
 return curve;
}
export function createShapeNode(ac,value){
 const node=ac.createWaveShaper();node.curve=shapeCurve(value);return node;
}
