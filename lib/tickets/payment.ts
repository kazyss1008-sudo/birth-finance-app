import { TicketError } from './domain';
export type PaymentChoice = {id:string;sortOrder?:number;name:string;castAllowed:boolean;zeroAmount:boolean;prepaid:boolean;active:boolean};
type PaymentSnapshot = {paymentMethodId:string|null;paymentMethodName:string;paymentZero:boolean;paymentPrepaid:boolean};
export const defaultPayment:PaymentSnapshot={paymentMethodId:null,paymentMethodName:'当日精算',paymentZero:false,paymentPrepaid:false};
export function resolvePayment(actor:'admin'|'cast'|'public', selected:string|null|undefined, old:PaymentSnapshot|null, methods:PaymentChoice[]=[]):PaymentSnapshot {
 if(actor==='public')return {...defaultPayment};
 // Retain the booked terms when editing/cancelling, even if the master has since changed.
 if(old&&(selected===undefined||selected===old.paymentMethodId))return {paymentMethodId:old.paymentMethodId,paymentMethodName:old.paymentMethodName,paymentZero:old.paymentZero,paymentPrepaid:old.paymentPrepaid};
 if(!selected)return {...defaultPayment};
 const method=methods.find(m=>m.id===selected&&m.active);
 if(!method||(actor==='cast'&&!method.castAllowed))throw new TicketError('この支払方法は選択できません',403);
 return {paymentMethodId:method.id,paymentMethodName:method.name,paymentZero:method.zeroAmount,paymentPrepaid:method.prepaid};
}

export function receptionAmount(sale:{salesAmount:number;paymentZero?:boolean;paymentPrepaid?:boolean|null;paymentMethod?:string|null;ticketType?:string|null}){
 const legacyFree=sale.paymentPrepaid==null&&((sale.paymentMethod??'').includes('代済')||(sale.paymentMethod??'').includes('招待')||(sale.ticketType??'').includes('招待'));
 return sale.paymentZero||sale.paymentPrepaid||legacyFree?0:sale.salesAmount;
}
