export class ApiError extends Error {constructor(message,status,code){super(message);this.status=status;this.code=code;}}
export async function request(path,{method='GET',body,timeout=20000}={}){
  let response;
  try{response=await fetch(path,{method,credentials:'same-origin',headers:{Accept:'application/json',...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(timeout),redirect:'error'});}catch{throw new ApiError(method==='GET'?'Could not reach your workspace. Check your connection and refresh.':'The request did not finish. Check your library before trying again; it was not automatically replayed.',0,'NETWORK_ERROR');}
  let data;try{data=await response.json();}catch{throw new ApiError('The studio returned an unreadable response. Please try again manually.',response.status,'INVALID_RESPONSE');}
  if(!response.ok)throw new ApiError(data.error||'The request could not be completed.',response.status,data.code||'REQUEST_FAILED');return data;
}
