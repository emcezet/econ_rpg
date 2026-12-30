(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var e=`village_id,name,food,fuel,tools,weapons,trade_goods,medicine,manpower,gold,food_rate,fuel_rate,tools_rate,weapons_rate,trade_goods_rate,medicine_rate,manpower_rate,gold_rate\r
greenfield,Greenfield,80,20,10,0,0,0,45,30,8,-1,0,0,0,0,1,-0.5\r
ironhold,Ironhold,35,30,15,8,0,0,60,40,-3,-2,2,1,0,0,-1,0\r
pinewatch,Pinewatch,50,25,0,0,12,0,30,18,-1,5,0,0,1.5,0,0,0.5\r
rivermarket,Rivermarket,40,15,0,0,35,6,55,100,-2,0,0,0,-1,0.5,1,3\r
hearthrest,Hearthrest,55,18,5,0,0,20,25,22,-1.5,-0.5,-0.2,0,0,2,1,0\r
`,t=[`food`,`fuel`,`tools`,`weapons`,`trade_goods`,`medicine`,`manpower`,`gold`];function n(e){return t.some(t=>t===e)}function r(){return{food:0,fuel:0,tools:0,weapons:0,trade_goods:0,medicine:0,manpower:0,gold:0}}function i(e){return{...e}}function a(e,t){return{tick:e,villages:t.map(e=>({id:e.id,name:e.name,resources:i(e.resources)}))}}function o(e,t=0){let n={tick:t,villages:e.map(e=>({...e,resources:i(e.resources),rates:i(e.rates)})),history:[]};return n.history.push(a(t,n.villages)),n}function s(e,n){let r=e.villages.map(e=>{let r=n.get(e.id);if(!r)throw Error(`Missing rates for village "${e.name}".`);let a=i(e.resources);for(let n of t){let t=r[n];if(!Number.isFinite(t))throw Error(`Rate for ${n} in ${e.name} must be finite.`);if(n===`manpower`&&!Number.isInteger(t))throw Error(`Manpower rate for ${e.name} must be an integer.`);a[n]+=t}return{...e,resources:a,rates:i(r)}}),o=e.tick+1;return{tick:o,villages:r,history:[...e.history,a(o,r)]}}function c(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function l(e,n){if(!c(e))throw Error(`${n} must be an object.`);let i=r();for(let r of t){let t=e[r];if(typeof t!=`number`||!Number.isFinite(t))throw Error(`${n}.${r} must be a finite number.`);if(r===`manpower`&&!Number.isInteger(t))throw Error(`${n}.manpower must be an integer.`);i[r]=t}return i}function u(e,t){if(typeof e!=`number`||!Number.isSafeInteger(e)||e<0)throw Error(`${t} must be a non-negative integer.`);return e}function d(e){if(!c(e)||!Array.isArray(e.villages)||!Array.isArray(e.history))throw Error(`Saved simulation data has an invalid structure.`);let t=u(e.tick,`Saved tick`),n=e.villages.map((e,t)=>{if(!c(e)||typeof e.id!=`string`||typeof e.name!=`string`)throw Error(`Saved village ${t+1} has invalid identity fields.`);if(!e.id.trim()||!e.name.trim())throw Error(`Saved village ${t+1} has an empty ID or name.`);return{id:e.id,name:e.name,resources:l(e.resources,`Village ${e.name} resources`),rates:l(e.rates,`Village ${e.name} rates`)}}),r=new Set;for(let e of n){if(r.has(e.id))throw Error(`Saved data contains duplicate village ID "${e.id}".`);r.add(e.id)}let i=e.history.map((e,t)=>{if(!c(e)||!Array.isArray(e.villages))throw Error(`Saved history entry ${t+1} is invalid.`);return{tick:u(e.tick,`History entry ${t+1} tick`),villages:e.villages.map((e,n)=>{if(!c(e)||typeof e.id!=`string`||typeof e.name!=`string`)throw Error(`History entry ${t+1}, village ${n+1} is invalid.`);return{id:e.id,name:e.name,resources:l(e.resources,`History entry ${t+1}, village ${e.name} resources`)}})}});if(i.length===0||i[i.length-1].tick!==t)throw Error(`Saved history does not end at the current tick.`);return{tick:t,villages:n,history:i}}var f=t.map(e=>`${e}_rate`);function p(e,t,n){let r=e.trim();if(!r)throw Error(`CSV row ${n}: "${t}" cannot be empty.`);let i=Number(r);if(!Number.isFinite(i))throw Error(`CSV row ${n}: "${t}" must be finite.`);if((t===`manpower`||t===`manpower_rate`)&&!Number.isInteger(i))throw Error(`CSV row ${n}: "${t}" must be an integer.`);return i}function m(e){let t=String(e);return/[",\r\n]/.test(t)?`"${t.replace(/"/g,`""`)}"`:t}function h(e){let n=function(e){let n=function(e){let t=[],n=[],r=``,i=!1;for(let a=0;a<e.length;a+=1){let o=e[a];if(i)o===`"`?e[a+1]===`"`?(r+=`"`,a+=1):i=!1:r+=o;else if(o===`"`){if(r.length>0)throw Error(`CSV has a quote inside an unquoted field.`);i=!0}else o===`,`?(n.push(r),r=``):o===`
`||o===`\r`?(n.push(r),n.some(e=>e.length>0)&&t.push(n),n=[],r=``,o===`\r`&&e[a+1]===`
`&&(a+=1)):r+=o}if(i)throw Error(`CSV contains an unterminated quoted field.`);return(r.length>0||n.length>0)&&(n.push(r),n.some(e=>e.length>0)&&t.push(n)),t}(e.replace(/^\uFEFF/,``));if(n.length<2)throw Error(`CSV must contain a header and at least one village.`);let i=n[0].map(e=>e.trim());if(new Set(i).size!==i.length)throw Error(`CSV header contains duplicate columns.`);let a=[`village_id`,`name`,...t,...f],o=a.filter(e=>!i.includes(e));if(o.length>0)throw Error(`CSV is missing columns: ${o.join(`, `)}.`);let s=new Set([...a,`tick`]),c=i.filter(e=>!s.has(e));if(c.length>0)throw Error(`CSV contains unsupported columns: ${c.join(`, `)}.`);let l=new Map(i.map((e,t)=>[e,t])),u=l.get(`tick`),d=[],m=new Set,h=0;for(let[e,a]of n.slice(1).entries()){let n=e+2;if(a.length!==i.length)throw Error(`CSV row ${n} has ${a.length} values; expected ${i.length}.`);let o=a[l.get(`village_id`)].trim(),s=a[l.get(`name`)].trim();if(!o||!s)throw Error(`CSV row ${n}: village ID and name are required.`);if(m.has(o))throw Error(`CSV row ${n}: duplicate village ID "${o}".`);m.add(o);let c=r(),f=r();for(let e of t)c[e]=p(a[l.get(e)],e,n),f[e]=p(a[l.get(`${e}_rate`)],`${e}_rate`,n);if(d.push({id:o,name:s,resources:c,rates:f}),u!==void 0){let t=p(a[u],`tick`,n);if(!Number.isSafeInteger(t)||t<0)throw Error(`CSV row ${n}: tick must be a non-negative integer.`);if(e===0)h=t;else if(t!==h)throw Error(`All CSV rows must have the same tick.`)}}return{tick:h,villages:d}}(e);return o(n.villages,n.tick)}var g=`village-economy-state-v1`,_=document.querySelector(`#app`);if(!_)throw Error(`App root element is missing.`);var v=_;function y(e){return e instanceof Error?e.message:String(e)}var{state:b,warning:x}=function(){try{let e=localStorage.getItem(g);if(e!==null)return{state:d(JSON.parse(e)),warning:``}}catch(t){return{state:h(e),warning:`Could not restore saved browser data: ${y(t)}. Loaded the sample instead.`}}return{state:h(e),warning:``}}();function S(e){return e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e])}function C(e,t){return t===`manpower`?String(e):new Intl.NumberFormat(void 0,{maximumFractionDigits:2}).format(e)}function w(){return t.map(e=>`<th scope="col">${S(e.replace(`_`,` `))}</th>`).join(``)}function T(n=x,r=`info`){x=``,v.innerHTML=`
    <header class="page-header">
      <div>
        <p class="eyebrow">Village simulation</p>
        <h1>Economy tracker</h1>
        <p class="subtitle">Adjust per-tick resource rates, then commit them to the stockpiles.</p>
      </div>
      <div class="toolbar">
        <label class="button secondary" for="csv-file">Load CSV</label>
        <input id="csv-file" class="file-input" type="file" accept=".csv,text/csv" />
        <button id="export-csv" class="secondary" type="button">Export CSV</button>
        <button id="reset" class="quiet" type="button">Reset sample</button>
      </div>
    </header>

    <p id="status" class="status ${r}" role="status" aria-live="polite">${S(n)}</p>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Tick ${b.tick}</p>
          <h2>Current stockpiles</h2>
        </div>
        <span class="muted">${b.villages.length} villages</span>
      </div>
      <div class="table-scroll">
        <table>
          <thead><tr><th scope="col">Village</th>${w()}</tr></thead>
          <tbody>${b.villages.map(e=>`
        <tr>
          <th scope="row">${S(e.name)}</th>
          ${t.map(t=>`<td>${C(e.resources[t],t)}</td>`).join(``)}
        </tr>`).join(``)}</tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Manual update</p>
          <h2>Rates for the next tick</h2>
        </div>
        <p class="muted">Positive adds stock; negative consumes it. Manpower rates are whole people.</p>
      </div>
      <form id="rates-form">
        <div class="table-scroll">
          <table class="rates-table">
            <thead><tr><th scope="col">Village</th>${w()}</tr></thead>
            <tbody>${b.villages.map(e=>`
        <tr>
          <th scope="row">${S(e.name)}</th>
          ${t.map(t=>`
              <td>
                <label class="sr-only" for="rate-${S(e.id)}-${t}">
                  ${S(e.name)} ${S(t.replace(`_`,` `))} rate
                </label>
                <input
                  id="rate-${S(e.id)}-${t}"
                  data-village-id="${S(e.id)}"
                  data-resource="${t}"
                  type="number"
                  step="${t===`manpower`?`1`:`any`}"
                  value="${e.rates[t]}"
                  required
                />
              </td>`).join(``)}
        </tr>`).join(``)}</tbody>
          </table>
        </div>
        <div class="form-footer">
          <span class="muted">Rates are applied once per committed tick.</span>
          <button type="submit">Commit tick ${b.tick+1}</button>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Timeline</p>
          <h2>Resource history</h2>
        </div>
        <span class="muted">${b.history.length} snapshots</span>
      </div>
      <div class="table-scroll history-scroll">
        <table>
          <thead><tr><th scope="col">Tick</th><th scope="col">Village</th>${w()}</tr></thead>
          <tbody>${b.history.map(e=>e.villages.map((n,r)=>`
              <tr${r===0?` class="tick-start"`:``}>
                <td>${e.tick}</td>
                <th scope="row">${S(n.name)}</th>
                ${t.map(e=>`<td>${C(n.resources[e],e)}</td>`).join(``)}
              </tr>`).join(``)).join(``)}</tbody>
        </table>
      </div>
    </section>
    <footer>Simulation data is saved in this browser. Export CSV to keep a portable copy.</footer>
  `,function(){let n=document.querySelector(`#rates-form`);n?.addEventListener(`submit`,e=>{e.preventDefault();try{let e=k(n);b=s(b,e),T(`Tick ${b.tick} committed and saved.`,`success`),O(`Tick ${b.tick} committed.`)}catch(e){E(y(e),`error`)}}),n?.addEventListener(`change`,()=>{try{let e=k(n);b={...b,villages:b.villages.map(t=>{let n=e.get(t.id);if(!n)throw Error(`Missing rates for village "${t.name}".`);return{...t,rates:n}})},O(`Rate edits saved locally; stockpiles change only when you commit a tick.`)}catch(e){E(y(e),`error`)}}),document.querySelector(`#csv-file`)?.addEventListener(`change`,async e=>{let t=e.currentTarget,n=t.files?.[0];if(n)try{b=h(await n.text()),T(`Loaded ${b.villages.length} villages from ${n.name}.`,`success`),O(`Loaded ${b.villages.length} villages from ${n.name}.`)}catch(e){E(`Could not load CSV: ${y(e)}`,`error`)}finally{t.value=``}}),document.querySelector(`#export-csv`)?.addEventListener(`click`,()=>{(function(){let e=new Blob([function(e){return[[`village_id`,`name`,`tick`,...t,...f],...e.villages.map(n=>[n.id,n.name,e.tick,...t.map(e=>n.resources[e]),...t.map(e=>n.rates[e])])].map(e=>e.map(m).join(`,`)).join(`\r
`)+`\r
`}(b)],{type:`text/csv;charset=utf-8`}),n=URL.createObjectURL(e),r=document.createElement(`a`);r.href=n,r.download=`village-economy-tick-${b.tick}.csv`,document.body.append(r),r.click(),r.remove(),window.setTimeout(()=>URL.revokeObjectURL(n),1e3)})(),E(`Tick ${b.tick} exported as CSV.`,`success`)}),document.querySelector(`#reset`)?.addEventListener(`click`,()=>{if(window.confirm(`Reset the simulation to the sample villages? Current browser data will be replaced.`))try{b=h(e),T(`Reset to the sample villages.`,`success`),O(`Reset to the sample villages.`)}catch(e){E(y(e),`error`)}})}()}function E(e,t=`info`){let n=document.querySelector(`#status`);n&&(n.textContent=e,n.className=`status ${t}`)}function D(){localStorage.setItem(g,JSON.stringify(b))}function O(e){try{D(),E(e,`success`)}catch(e){E(`Changes are active for this page but could not be saved in the browser: ${y(e)}`,`error`)}}function k(e){let t=new Map;for(let e of b.villages)t.set(e.id,r());for(let r of e.querySelectorAll(`input[data-village-id][data-resource]`)){let e=r.dataset.villageId,i=r.dataset.resource;if(!e||!i||!n(i))throw Error(`A rate input is missing its village or resource.`);let a=t.get(e);if(!a)throw Error(`Rate input refers to unknown village "${e}".`);if(!r.value.trim())throw Error(`${i} rate cannot be empty.`);let o=Number(r.value);if(!Number.isFinite(o))throw Error(`${i} rate must be a finite number.`);if(i===`manpower`&&!Number.isInteger(o))throw Error(`Manpower rates must be whole numbers.`);a[i]=o}return t}T();