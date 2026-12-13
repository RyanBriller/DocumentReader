(() => {
  'use strict';
  const normalize=text=>String(text||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const visible=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const definitions={
    photo_id:{title:/photo\s*id/i,fields:{id_type:['Type'],document_number:['ID Number'],expiration_date:['Expiration','Expiration Date','Expires On']}},
    pilot_certificate:{title:/pilot\s*certificate/i,fields:{pilot_certificate_level:['Certificate Type'],document_number:['Certificate #','Certificate Number'],issue_date:['Issued On','Date of Issue'],ratings:['Category / Class'],limitations:['Restrictions / Limitations']}},
    instructor_certificate:{title:/flight\s*instructor\s*certificate/i,fields:{document_number:['Certificate #','Certificate Number'],issue_date:['Issued On'],expiration_date:['Expires','Expires On'],ratings:['Instruction Category / Class'],limitations:['Restrictions / Limitations']}},
    rental_insurance:{title:/aircraft\s*rental\s*insurance/i,fields:{insurance_provider:['Provider'],document_number:['Policy #','Policy Number'],expiration_date:['Expires On']}},
    medical_certificate:{title:/medical\s*certificate|basicmed/i,fields:{medical_class:['Class/BasicMed','Class','Medical Class','Certificate Class'],date_of_birth:['Date of Birth'],examination_date:['Examination Date','Date of Examination','Exam Date','Medical Exam Date','Issued On'],limitations:['Restrictions / Limitations','Limitations']}}
  };
  function findTarget(kind){
    const definition=definitions[kind];if(!definition)return null;
    const candidates=[...document.querySelectorAll('[role="dialog"],.modal-content')].filter(visible).filter(e=>{
      const heading=e.querySelector('.modal-header,h1,h2,h3,h4');return heading&&definition.title.test(heading.textContent);
    });
    // Prefer the smallest nested modal containing its own upload controls.
    return candidates.reverse().find(e=>e.querySelector('form'))||null;
  }
  function control(root,aliases){
    const names=aliases.map(normalize),groups=[...root.querySelectorAll('.form-group')];
    const group=groups.find(g=>g.getAttribute?.('aria-hidden')!=='true'&&names.includes(normalize(g.querySelector('label')?.textContent)));
    if(!group)return null;
    return [...group.querySelectorAll('input,select,textarea,[role="switch"]')].find(e=>!['file','hidden','button','submit'].includes(e.type)&&!e.disabled&&e.getAttribute?.('aria-disabled')!=='true')||null;
  }
  function dateValue(value,iso){
    let parts;
    if((parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value)))parts=[+parts[1],+parts[2],+parts[3]];
    else if((parts=/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})$/.exec(value))){const month=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(parts[2].slice(0,3).toLowerCase())+1;parts=[+parts[3],month,+parts[1]];}
    else if((parts=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value))){parts=[+parts[3],+parts[1],+parts[2]];}
    else return null;
    const [y,m,d]=parts,date=new Date(Date.UTC(y,m-1,d));if(date.getUTCFullYear()!==y||date.getUTCMonth()+1!==m||date.getUTCDate()!==d)return null;
    return iso?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`:`${m}/${d}/${y}`;
  }
  function setValue(input,value){
    const proto=input.tagName==='SELECT'?HTMLSelectElement.prototype:input.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto,'value').set.call(input,value);
    input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));input.dispatchEvent(new Event('blur',{bubbles:true}));
  }
  function optionMatch(select,value,key){
    const canonical=text=>{
      const normalized=normalize(text);
      if(key==='pilot_certificate_level'){
        const aliases={studentpilot:'student',sportpilot:'sport',recreationalpilot:'recreational',commercialpilot:'commercial',airlinetransportpilot:'atp'};if(aliases[normalized])return aliases[normalized];
      }
      if(key==='medical_class'){
        for(const [label,variants] of Object.entries({first:['first','firstclass','class1','classi','1st','1stclass','1'],second:['second','secondclass','class2','classii','2nd','2ndclass','2'],third:['third','thirdclass','class3','classiii','3rd','3rdclass','3']})){if(variants.includes(normalized))return label;}
      }
      return ['driverlicense','driverslicense','drivinglicense','driverslicence','driverlicence'].includes(normalized)?'driverslicense':normalized;
    };
    const wanted=canonical(value);
    return [...select.options].find(option=>canonical(option.textContent)===wanted&&!option.disabled);
  }
  async function fillPilotSelections(target,value,overwrite,kind){
    const filled=[],skipped=[],terms=value.split(/;|\n/).map(term=>term.trim()).filter(Boolean);
    const prefix=kind==='instructor_certificate'?'Instruction ':'';
    const widgets=[['#s2id_categories',prefix+'Category / Class'],['#s2id_ratings',prefix+'Ratings / Endorsements']];
    const initiallyOccupied=new Set(widgets.filter(([selector])=>target.querySelector(selector)?.querySelectorAll('.select2-search-choice > div').length).map(([selector])=>selector));
    for(const term of terms){
      let selected=false;
      for(const [selector,label] of widgets){
        if(!target.isConnected||findTarget(kind)!==target)throw new Error('The certificate form changed. Reopen Document Reader.');
        const widget=target.querySelector(selector),search=widget?.querySelector('input.select2-input');
        if(!widget||!search||search.disabled)continue;
        const tokens=()=>[...widget.querySelectorAll('.select2-search-choice > div')].map(node=>normalize(node.textContent));
        if(tokens().includes(normalize(term))){selected=true;break;}
        if(initiallyOccupied.has(selector)&&!overwrite)continue;
        widget.querySelector('.select2-choices')?.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));
        search.focus();search.click();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,term);
        search.dispatchEvent(new Event('input',{bubbles:true}));
        search.dispatchEvent(new KeyboardEvent('keyup',{key:'a',keyCode:65,which:65,bubbles:true}));
        let match=null;
        for(let attempt=0;attempt<12;attempt++){
          const options=[...document.querySelectorAll('.select2-drop-active .select2-result-selectable .select2-result-label')].filter(visible).filter(node=>normalize(node.textContent)===normalize(term));
          if(options.length===1){match=options[0];break;}
          await new Promise(resolve=>setTimeout(resolve,100));
        }
        if(match){
          match.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
          await new Promise(resolve=>setTimeout(resolve,50));
          if(tokens().includes(normalize(term))){filled.push(`${label}: ${term}`);selected=true;}
        }
        setValue(search,'');search.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',keyCode:27,which:27,bubbles:true}));
        if(selected)break;
      }
      if(!selected)skipped.push(`Category/ratings: select ${term} manually (no unique matching option, or existing selection kept)`);
    }
    return {filled,skipped};
  }
  const associatedUploads=new WeakMap();
  function uploadInputs(target){
    const cached=associatedUploads.get(target);
    if(cached?.isConnected&&!cached.disabled)return [cached];
    const local=[...target.querySelectorAll('input[type="file"]')].filter(e=>!e.disabled);
    if(local.length)return local;
    const buttons=[...target.querySelectorAll('fileuploader button[ngf-select]')].filter(e=>!e.disabled&&e.getAttribute('aria-hidden')!=='true');
    if(buttons.length!==1)return [];
    const button=buttons[0];let selected=null;
    // Use FSP's own button-to-input association. Suppress the native chooser,
    // then deliver the original file through that input's normal change event.
    // Capture only synchronous programmatic clicks caused by this button.
    const capture=event=>{
      const input=event.target;
      if(!event.isTrusted&&input?.tagName==='INPUT'&&input.type==='file'){
        event.preventDefault();selected=input;
      }
    };
    const noSubmit=event=>event.preventDefault();
    document.addEventListener('click',capture,true);
    button.addEventListener('click',noSubmit,true);
    try{button.click();}
    finally{document.removeEventListener('click',capture,true);button.removeEventListener('click',noSubmit,true);}
    if(!selected||selected.disabled)return [];
    associatedUploads.set(target,selected);return [selected];
  }
  async function fill(target,request){
    const definition=definitions[request.kind];
    if(!definition||!target?.isConnected||findTarget(request.kind)!==target)throw new Error('Open the matching FSP document form, then reopen Document Reader.');
    if(!request.fields||typeof request.fields!=='object')throw new Error('Read and review a document first.');
    const filled=[],skipped=[];
    let expirationReady=true;
    if(request.kind==='photo_id'&&request.fields.expiration_date&&dateValue(request.fields.expiration_date.trim(),true)){
      const toggle=control(target,['Has Expiration']);
      const isOn=()=>toggle?.type==='checkbox'?toggle.checked:toggle?.getAttribute('aria-checked')==='true';
      if(toggle&&!isOn()){
        toggle.click();
        for(let attempt=0;attempt<10&&!isOn();attempt++)await new Promise(resolve=>setTimeout(resolve,30));
      }
      expirationReady=!!toggle&&isOn();
    }
    for(const [key,aliases] of Object.entries(definition.fields)){
      let value=request.fields[key];if(typeof value!=='string'||!value.trim())continue;value=value.trim();
      if(['pilot_certificate','instructor_certificate'].includes(request.kind)&&key==='ratings'&&target.querySelector('#s2id_categories')){
        const selection=await fillPilotSelections(target,value,request.overwrite,request.kind);filled.push(...selection.filled);skipped.push(...selection.skipped);continue;
      }
      if(key==='expiration_date'&&!expirationReady){skipped.push('Expires On: enable Has Expiration manually');continue;}
      const input=control(target,aliases);if(!input||input.readOnly){skipped.push(`${aliases[0]}: control unavailable`);continue;}
      const existing=input.tagName==='SELECT'?input.selectedOptions?.[0]?.textContent:input.value;
      if(existing?.trim()&&!/please select|^select$|^--/.test(existing.trim().toLowerCase())&&!request.overwrite){skipped.push(key==='id_type'?`Type kept as ${existing}. To change it to ${value}, check Replace existing field values / file selection and click Fill all again.`:`${aliases[0]}: existing value kept`);continue;}
      if(key.endsWith('_date')||key==='date_of_birth'){value=dateValue(value,input.type==='date');if(!value){skipped.push(`${aliases[0]}: review date format`);continue;}}
      if(input.tagName==='SELECT'){
        const values=input.multiple?value.split(/;|\n/).map(v=>v.trim()).filter(Boolean):[value];
        const matches=values.map(v=>optionMatch(input,v,key));
        if(matches.some(v=>!v)){skipped.push(`${aliases[0]}: choose an option manually`);continue;}
        if(input.multiple){for(const option of input.options)option.selected=matches.includes(option);input.dispatchEvent(new Event('change',{bubbles:true}));}
        else setValue(input,matches[0].value);
      }else if(['text','date','tel','number',''].includes(input.type)||input.tagName==='TEXTAREA'){
        if(input.maxLength>0&&value.length>input.maxLength){skipped.push(`${aliases[0]}: value exceeds field limit`);continue;}setValue(input,value);
      }else{skipped.push(`${aliases[0]}: choose manually`);continue;}
      filled.push(aliases[0]);
    }
    if(request.kind==='medical_certificate'){
      const cls=control(target,definition.fields.medical_class),dob=control(target,['Date of Birth']),exam=control(target,definition.fields.examination_date);
      const level=normalize(cls?.selectedOptions?.[0]?.textContent);
      const levels={first:['1st Class Expires','2nd Class Expires','3rd Class Expires'],second:['2nd Class Expires','3rd Class Expires'],third:['3rd Class Expires']};
      const labels=levels[level];
      if(labels){
        const expirations=labels.map(label=>control(target,[label]));
        const existing=expirations.some(input=>input?.value?.trim());
        const calculator=[...target.querySelectorAll('button')].find(button=>normalize(button.textContent)==='calculateexpirationdates'&&!button.disabled&&visible(button));
        const prerequisites=dob?.value&&exam?.value&&dateValue(dob.value,true)&&dateValue(exam.value,true);
        const preservedPrerequisite=skipped.some(message=>['Class/BasicMed:','Date of Birth:','Examination Date:'].some(label=>message.startsWith(label)));
        if(existing&&!request.overwrite)skipped.push('Expiration dates: existing values kept');
        else if(prerequisites&&calculator&&!preservedPrerequisite){
          calculator.click();await new Promise(resolve=>setTimeout(resolve,50));
          for(let i=0;i<labels.length;i++){
            const input=control(target,[labels[i]]);
            if(input?.value&&input.getAttribute?.('aria-invalid')!=='true')filled.push(`${labels[i]} (calculated by FSP)`);
            else skipped.push(`${labels[i]}: review FSP calculation`);
          }
        }else skipped.push('Expiration dates: review class, birth date and exam date, then use FSP Calculate Expiration Dates');
      }
    }
    let attachment='Not requested';
    if(request.attach){
      const file=request.file;
      const queued=[...target.querySelectorAll('fileuploader .files-list')].some(e=>e.textContent.trim());
      if(!(file instanceof File)||!file.size)attachment='No original file available';
      else if(queued)attachment='Existing attachment kept. Remove it in FSP before attaching a replacement';
      else {
      const inputs=uploadInputs(target);
      if(inputs.length!==1)attachment='Use FSP Select File manually: upload control unavailable or ambiguous';
      else{
        const input=inputs[0];
        if(input.files?.length&&!request.overwrite)attachment='Existing file selection kept';
        else{const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));attachment=`Selected ${file.name} for FSP upload. Check the uploaded-file status before saving.`;}
      }
    }
    }
    return {filled,skipped,attachment,message:'Form left unsaved. Review all fields and the attachment, then use FSP Save.'};
  }
  globalThis.RMFSFormFill={findTarget,fill,dateValue};
})();
