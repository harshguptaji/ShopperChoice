import {createContext,useContext,useEffect,useState} from 'react';
import {Navigate,Outlet} from 'react-router';
import {adminService,roles} from '../services/adminService';
const Auth=createContext(null);
export const useAdmin=()=>useContext(Auth);
export function AdminProvider({children}){const [admin,setAdmin]=useState(null),[loading,setLoading]=useState(true);useEffect(()=>{adminService.me().then(r=>setAdmin(r.data)).finally(()=>setLoading(false))},[]);return <Auth.Provider value={{admin,loading,login:async body=>{const r=await adminService.login(body);setAdmin(r.data)},logout:async()=>{await adminService.logout();setAdmin(null)}}}>{children}</Auth.Provider>}
export function AdminProtectedRoute(){const {admin,loading}=useAdmin();if(loading)return <div className="ad-center">Loading…</div>;return admin?.userStatus==='Active'&&admin.userRole.some(r=>roles.includes(r))?<Outlet/>:<Navigate to="/admin/login" replace/>}
export function RoleGuard({allowed,children}){const {admin}=useAdmin();return admin?.userRole.some(r=>allowed.includes(r))?children:<div className="ad-card">Access denied.</div>}
