// Mock adapter: replace these methods with credentialed Axios requests later.
import admin from '../DATA/admin.json';
import users from '../DATA/users.json';
import products from '../DATA/products.json';
import categories from '../DATA/categories.json';
import attributes from '../DATA/attributes.json';
import brands from '../DATA/brands.json';
import inventory from '../DATA/inventory.json';
const db=structuredClone({users:users.data,products:products.data,categories:categories.data,attributes:attributes.data,brands:brands.data,inventory:inventory.data});
let session=null; const copy=structuredClone; const ok=data=>({success:true,data:copy(data)});
export const roles=['Admin','SubAdmin','UserManager','ProductManager','Financial','OrderManager','DistributorManager','SupportManager'];
export const uid=()=>crypto.randomUUID().replaceAll('-','').slice(0,24);
export const adminService={
 async login({userEmail,userPassword}){if(userEmail!==admin.data.userEmail||userPassword!=='Admin@123')throw Error('Invalid credentials');session=copy(admin.data);return ok(session)},
 async me(){return ok(session)},async logout(){session=null;return ok(null)},
 async list(module){return ok(db[module])},
 async get(module,id){return ok(db[module].find(x=>x._id===id)||null)},
 async save(module,id,patch){const rows=db[module];if(id){const i=rows.findIndex(x=>x._id===id);if(i<0)throw Error('Record not found');rows[i]={...rows[i],...copy(patch)};return ok(rows[i])}const record={_id:uid(),...copy(patch)};rows.unshift(record);return ok(record)},
 async adjustStock(productId,variantId,stockChange,reason){const p=db.products.find(x=>x._id===productId),v=p.variants.find(x=>x._id===variantId);if(!Number.isSafeInteger(stockChange)||!stockChange||v.variantStock+stockChange<v.variantReservedStock||!reason.trim())throw Error('Invalid adjustment or insufficient stock');const previousStock=v.variantStock;v.variantStock+=stockChange;db.inventory.unshift({_id:uid(),productId,variantId,variantSKU:v.variantSKU,transactionType:'ManualAdjustment',stockChange,quantity:Math.abs(stockChange),previousStock,newStock:v.variantStock,transactionReason:reason,createdAt:new Date().toISOString()});return ok(v)}
};
