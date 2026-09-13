import {sourceFetch} from '../sources/http';
// Validators are committed only after successful ingestion. A failed parse never hides the next retry behind a 304.
const validators=new Map<string,{etag:string|null;modified:string|null}>();
export async function conditional(url:string){const v=validators.get(url);const response=await sourceFetch(url,{headers:{...(v?.etag?{'If-None-Match':v.etag}:{}),...(v?.modified?{'If-Modified-Since':v.modified}:{})},signal:AbortSignal.timeout(20_000)});return {response,commit:()=>validators.set(url,{etag:response.headers.get('etag'),modified:response.headers.get('last-modified')})};}
