export const RELOADS_KEY = "reloads";
/** How long to wait before each reload, in milliseconds. After the last one the page stays as it is. */
export const WAITS = [2000, 10000, 30000];

/**
 * Runs in <head>. Reloads the page when one of its own scripts or style sheets is missing.
 *
 * After a deploy, a visitor can get the new page from one place and be sent to another for its files, where the old
 * version still runs and answers 404. It did so for about 40 seconds when measured, which the waits cover. Failures after the page has loaded are left alone, so nobody loses
 * their place. This script waits for the style sheets above it, so it also looks back at what failed before it ran.
 */
export const FRESH_FILES_SCRIPT = `(function(){
var ours="/_next/static/",waits=${JSON.stringify(WAITS)},done=false;
function reload(){
if(done||navigator.onLine===false)return;
done=true;
try{
var now=Date.now(),last=JSON.parse(sessionStorage.getItem("${RELOADS_KEY}"))||{count:0,time:0};
var count=now-last.time<60000?last.count:0;
if(count>=waits.length)return;
sessionStorage.setItem("${RELOADS_KEY}",JSON.stringify({count:count+1,time:now+waits[count]}));
setTimeout(function(){location.reload()},waits[count]);
}catch(e){}
}
function onError(event){
var file=event.target.src||event.target.href;
if(typeof file==="string"&&file.indexOf(ours)>0)reload();
}
addEventListener("error",onError,true);
addEventListener("load",function(){
removeEventListener("error",onError,true);
var missing=performance.getEntriesByType("resource").some(function(file){return file.name.indexOf(ours)>0&&file.responseStatus>=400});
var unstyled=[].some.call(document.querySelectorAll('link[rel="stylesheet"][href*="'+ours+'"]'),function(link){try{return !link.sheet.cssRules}catch(e){return true}});
if(missing||unstyled)reload();
});
})()`;
