/* Completes the site: saved data, application form, live dashboards, safe output */
const KEY='arg-data-v1';
let db={requirements:[],candidates:[],applications:[],partners:[],profile:null};
try{db={...db,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){toast('Could not save in this browser')}refresh()}
const $=s=>document.querySelector(s);
const val=id=>document.getElementById(id).value.trim();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pill=(label,cls='status-review')=>`<span class="status-pill ${cls}">${esc(label)}</span>`;
const row=cells=>`<tr>${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`;
const empty=(n,msg)=>`<tr><td colspan="${n}">${msg}</td></tr>`;
const STATUSES=['Pending Review','Sourcing','Interviewing','Filled','Closed'];

/* Jobs */
jobCard=j=>`<div class="job-card">
  <div><h4>${esc(j.position)}</h4><div class="co">${esc(j.company)}</div>
  <a href="${esc(j.website)}" target="_blank" rel="noopener">Visit website</a></div>
  <div class="job-tags"><span class="tag">${esc(j.country)}</span><span class="tag gold">${esc(j.type)}</span></div>
  <div class="job-meta"><span><b>Salary:</b> ${esc(j.currency||'$')} ${j.salary}/month</span><span><b>Requirements:</b> ${esc(j.req)}</span></div>
  <button class="btn btn-primary btn-sm btn-block" onclick="openApply(${jobs.indexOf(j)})">Apply Now</button></div>`;
const usd=j=>j.currency==='PKR'?j.salary/280:j.salary; // approximate rate
renderJobs=()=>{
  const c=val('filterCountry'),t=val('filterType'),min=+val('filterSalary')||0;
  const list=jobs.filter(j=>(!c||j.country===c)&&(!t||j.type===t)&&usd(j)>=min);
  $('#jobsGrid').innerHTML=list.length?list.map(jobCard).join(''):'<p>No jobs match these filters. Clear a filter to see more.</p>';
};

/* Application dialog */
document.body.insertAdjacentHTML('beforeend',`<dialog id="applyDlg" style="margin:auto;border:0;border-radius:14px;padding:0;width:min(440px,92vw)">
<form class="card" id="applyForm"><h4 id="applyTitle"></h4>
<div class="field"><label>Full Name</label><input name="name" required></div>
<div class="field"><label>Email</label><input name="email" type="email" required></div>
<div class="field"><label>Phone</label><input name="phone" type="tel"></div>
<button class="btn btn-primary btn-block">Save application</button>
<button type="button" class="btn btn-ghost btn-block" onclick="applyDlg.close()">Cancel</button></form></dialog>`);
let applying;
openApply=i=>{applying=jobs[i];$('#applyTitle').textContent=`Apply for ${applying.position} at ${applying.company}`;$('#applyDlg').showModal()};

/* Forms (cloning drops the old listeners) */
function bind(id,handler){
  const old=document.getElementById(id),f=old.cloneNode(true);old.replaceWith(f);
  f.addEventListener('submit',e=>{e.preventDefault();handler(f)});
}
bind('applyForm',f=>{
  if(db.applications.some(a=>a.email===f.email.value&&a.position===applying.position&&a.company===applying.company))return toast('You already applied for this job');
  db.applications.unshift({name:f.elements.name.value,email:f.email.value,phone:f.phone.value,position:applying.position,company:applying.company,country:applying.country,date:new Date().toLocaleDateString('en-GB')});
  save();f.reset();$('#applyDlg').close();toast('Application saved');
});
bind('companyForm',f=>{
  const min=+val('cf-smin'),max=+val('cf-smax');
  if(min&&max&&min>max)return toast('Minimum salary is higher than maximum');
  db.requirements.unshift({company:f.querySelector('input').value,position:val('cf-position'),headcount:val('cf-headcount'),country:val('cf-country'),duration:val('cf-duration'),salary:`${min||'—'}-${max||'—'} ${val('cf-currency')}`,status:STATUSES[0]});
  save();f.reset();toast('Requirement saved');
});
bind('employeeForm',f=>{
  db.profile={Name:f.querySelector('input').value,'Desired position':val('ef-position'),'Desired country':val('ef-country')||'Open to any',Experience:(val('ef-exp')||0)+' years',Skills:val('ef-skills'),CV:f.querySelector('[type=file]').files[0]?.name||''};
  save();toast('Profile saved');
});
bind('partnerForm',f=>{
  const [name,contact,region,email]=[...f.querySelectorAll('input')].map(i=>i.value.trim());
  db.partners.unshift({name,contact,region,email});save();f.reset();toast('Partner saved');
});
bind('candidateForm',f=>{
  db.candidates.unshift({name:val('pc-name'),skill:val('pc-skill'),exp:val('pc-exp')||0,avail:val('pc-avail')});
  save();f.reset();toast('Candidate added');
});

/* Tables and dashboards: saved rows go above the sample rows */
function prepend(tbody,rows){
  tbody.querySelectorAll('[data-live]').forEach(r=>r.remove());
  tbody.insertAdjacentHTML('afterbegin',rows.join('').replaceAll('<tr>','<tr data-live>'));
}
const admin=document.querySelectorAll('#dash-admin tbody');
const openKpi=$('#dash-company .kpi .n'),openBase=+openKpi.textContent;
function refresh(){
  $('#requirementsTable').innerHTML=db.requirements.map(r=>row([esc(r.position),esc(r.country),esc(r.headcount),esc(r.salary),esc(r.duration),pill(r.status)])).join('')||empty(6,'No requirements submitted yet.');
  $('#partnerCandidatesTable').innerHTML=db.candidates.map(c=>row([esc(c.name),esc(c.skill),esc(c.exp)+' yrs',esc(c.avail),pill('Available','status-open')])).join('')||empty(5,'No candidates added yet.');
  prepend($('#dash-employee tbody'),db.applications.map(a=>row([esc(a.position),esc(a.company+' / '+a.country),esc(a.date),pill('Not scheduled'),pill('Applied')])));
  prepend(admin[0],db.requirements.map((r,i)=>row([esc(r.company),esc(r.position),esc(r.country),esc(r.headcount),`<select aria-label="Status" onchange="setStatus(${i},this.value)">${STATUSES.map(s=>`<option${s===r.status?' selected':''}>${s}</option>`).join('')}</select>`])));
  prepend(admin[admin.length-1],db.partners.map(p=>row([esc(p.name),esc(p.region||'—'),'0','0','$0'])));
  openKpi.textContent=openBase+db.requirements.filter(r=>!['Filled','Closed'].includes(r.status)).length;
  if(db.profile){
    $('#employeePreview').style.display='block';
    $('#employeePreviewBody').innerHTML=Object.entries(db.profile).map(([k,v])=>`<b>${k}:</b> ${esc(v||'—')}`).join('<br>');
  }
}
function setStatus(i,s){db.requirements[i].status=s;save();toast('Status updated')}
refresh();renderJobs();renderHomePreview();
