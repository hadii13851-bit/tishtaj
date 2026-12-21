import {getClient} from './client.js';
export async function membership(session) {
  if (!session) return 'guest';
  const client=getClient();
  const {data:identity,error:identityError}=await client.auth.getUser();
  if (identityError) {
    if(identityError.status===401 || identityError.status===403) return 'guest';
    throw new Error('تأیید نشست ممکن نشد. اتصال را بررسی کنید.');
  }
  if(!identity.user || identity.user.id!==session.user.id) return 'guest';
  const {data,error}=await client.rpc('tj_manager');
  if(error) throw new Error('بررسی دسترسی مدیر ممکن نشد.');
  return data?'admin':'denied';
}
export async function login(email,password) {
  const {error}=await getClient().auth.signInWithPassword({email:email.trim(),password});
  if(error) {
    if(error.status===429) throw new Error('تلاش‌های ورود زیاد است. چند دقیقه بعد دوباره امتحان کنید.');
    if(!error.status || error.status>=500) throw new Error('اتصال به سرویس ورود ممکن نشد.');
    throw new Error('ایمیل یا رمز عبور درست نیست یا حساب تأیید نشده است.');
  }
}
export async function logout() {
  const {error}=await getClient().auth.signOut({scope:'local'});
  if(error) throw new Error('خروج کامل نشد. اتصال را بررسی و دوباره تلاش کنید.');
}
