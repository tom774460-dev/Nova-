export const AUTH_REDIRECT='https://nova-hnjz.netlify.app/';
export function authNotice(error){
 const code=String(error?.code||''),message=String(error?.message||'').toLowerCase();
 if(code==='invalid_credentials'||message.includes('invalid login credentials'))return 'Неверная почта или пароль. Если уже регистрировались, используйте восстановление пароля.';
 if(code==='email_not_confirmed')return 'Подтвердите почту или запросите письмо повторно.';
 if(code==='email_address_not_authorized'||message.includes('email address not authorized')||message.includes('email address not allowed'))return 'Почтовый сервис пока не разрешает отправку на этот адрес. Свяжитесь с Nova Cleaning.';
 if(['over_email_send_rate_limit','over_request_rate_limit'].includes(code)||error?.status===429||message.includes('rate limit'))return 'Слишком много запросов. Повторите позже.';
 if(['otp_expired','flow_state_expired','bad_code_verifier'].includes(code))return 'Ссылка устарела или уже использована. Запросите новое письмо.';
 if(code==='signup_disabled')return 'Регистрация временно отключена. Свяжитесь с Nova Cleaning.';
 if(code==='weak_password')return 'Выберите более надёжный пароль (минимум 8 символов).';
 if(['user_already_exists','email_exists'].includes(code))return 'Если вы уже зарегистрированы, войдите или восстановите пароль.';
 if(code==='email_address_invalid'||code==='validation_failed')return 'Проверьте адрес электронной почты и пароль.';
 if(message.includes('error sending')||message.includes('smtp'))return 'Не удалось отправить письмо. Свяжитесь с Nova Cleaning.';
 if(message.includes('fetch')||message.includes('network'))return 'Не удалось соединиться с сервером. Проверьте интернет и повторите.';
 return 'Не удалось выполнить запрос. Повторите позже или свяжитесь с Nova Cleaning.';
}
export function callbackError(url){const u=new URL(url),hash=new URLSearchParams(u.hash.slice(1));for(const p of [hash,u.searchParams]){if(p.has('error')||p.has('error_code'))return {code:p.get('error_code')||'',message:p.get('error_description')||''}}return null}
